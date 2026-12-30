# Architecture overview

The platform is one ASP.NET Core application in one container. It serves a prerendered React site, a small analytics API and a private dashboard. It stores data in one Azure Storage account.

Three requirements shaped it:

1. The public pages must work when analytics, storage or sign-in is down.
2. The running cost must stay close to zero at portfolio traffic, so the container may stop at any moment.
3. Visits are counted without identifying anyone.

The decisions and their alternatives are in [`docs/adr`](../adr). The HTTP contract is in [analytics-contract.md](analytics-contract.md).

## Context

```mermaid
flowchart LR
    visitor["<b>Visitor</b><br/>recruiter, architect"]
    owner["<b>Owner</b><br/>administrator"]
    platform["<b>Portfolio platform</b><br/>site, CV files,<br/>analytics, dashboard"]
    entra["<b>Microsoft Entra ID</b><br/>external system"]
    github["<b>GitHub</b><br/>source, Actions, registry"]

    visitor -- "reads pages, downloads CV" --> platform
    owner -- "reads the dashboard" --> platform
    owner -- "signs in" --> entra
    platform -- "trusts ID tokens of" --> entra
    owner -- "pushes code, approves a deployment" --> github
    github -- "deploys" --> platform
```

The browser of a visitor talks to the platform only. No third party receives a request from a public page.

## Containers

```mermaid
flowchart LR
    subgraph browser["Browser"]
        pages["<b>Public pages</b><br/>prerendered HTML, React 19"]
        dashboard["<b>Dashboard</b><br/>React 19"]
    end
    subgraph aca["Azure Container Apps, 0 to 2 replicas"]
        app["<b>Portfolio.Api</b><br/>ASP.NET Core, .NET 10"]
    end
    subgraph storage["Azure Storage account"]
        table[("<b>Analytics</b><br/>table")]
        blob[("<b>dataprotection</b><br/>blob container")]
    end
    entra["<b>Microsoft Entra ID</b>"]

    pages -- "GET files, POST events" --> app
    dashboard -- "GET reports, session cookie" --> app
    app -- "events, daily counters" --> table
    app -- "keys of the session cookie" --> blob
    dashboard -- "sign-in, id_token by form_post" --> entra
    app -- "signing keys" --> entra
```

| Part | Source |
| --- | --- |
| Content model, the single source of pages and CVs | `content/` |
| CV generator (PDF, DOCX, HTML) | `cv/` |
| Site and dashboard | `src/frontend/` |
| Application | `src/backend/Portfolio.Api/` |
| Azure and Entra ID resources | `infrastructure/terraform/` |

The application reaches storage with a user-assigned managed identity. Shared keys are disabled on the account, so no connection string exists in production.

## Analytics module

```mermaid
flowchart TB
    http["POST /api/analytics/events"]
    admin["GET /api/admin/analytics/*"]

    subgraph hosting["Hosting"]
        limiter["RateLimiting"]
        guard["CrossSiteGuard"]
    end
    subgraph analytics["Analytics"]
        endpoint["AnalyticsEndpoints"]
        validator["EventValidator"]
        bots["BotFilter"]
        store["AnalyticsStore"]
        counters["DayCounters, Counter"]
        retention["RetentionService"]
    end
    subgraph adminModule["Admin"]
        auth["AdminAuthentication"]
        api["AdminApi"]
        reports["AnalyticsReports"]
        output["CsvExport, MonthlyReport"]
    end
    table[("Analytics table")]

    http --> limiter --> guard --> endpoint
    endpoint --> validator
    endpoint --> bots
    endpoint --> store
    store --> counters
    retention --> store
    admin --> auth --> api
    api --> store
    api --> reports
    api --> output
    store --> table
```

`Admin` reads through `AnalyticsStore`. `Analytics` does not know about `Admin`. Only `AnalyticsStore` touches the table.

The table has one partition per UTC day, because a Table Storage transaction covers one partition:

| Row key | Content | Kept for |
| --- | --- | --- |
| `e\|{event id}` | one raw event | 90 days |
| `c\|{dimension}\|{key}` | one daily counter | 730 days |

Reports read counters only. Raw events exist to recognise repeated deliveries and to rebuild a counter if its definition proves wrong; no tool for the rebuild exists yet.

## Event flow

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as Portfolio.Api
    participant T as Analytics table

    B->>A: sendBeacon, 1 to 20 events
    A->>A: rate limit, cross-site check, validation, bot filter
    alt refused
        A-->>B: 400, 403, 413, 415 or 429
    else known bot
        A-->>B: 202, nothing is stored
    else accepted
        loop for every 10 events
            A->>T: read the counters of the day
            A->>T: one transaction: insert events, update counters with ETag
            alt event id already exists
                T-->>A: 409, nothing was written
                A->>A: drop that event and repeat
            else another replica changed a counter
                T-->>A: 409 or 412, nothing was written
                A->>A: wait briefly and repeat
            else success
                T-->>A: committed
            end
        end
        A-->>B: 202
    end
```

- The insert of the event and its counters commit together, so a repeated delivery cannot count twice.
- The event is stored before the answer. A queue in memory would lose events when the container scales to zero.
- All attempts share a limit of 5 seconds. After it the answer is 503 and the events are lost. The client ignores every answer.
- Inside one replica writers take turns, so ETag conflicts occur only between replicas.

## Deployment

```mermaid
flowchart TB
    subgraph gh["GitHub"]
        actions["Actions: CI, then manual deploy"]
        ghcr["Container Registry<br/>public image, pulled by digest"]
    end
    subgraph rg["Azure resource group, Poland Central"]
        subgraph env["Container Apps environment, Consumption"]
            ingress["HTTPS ingress"]
            app["Container app<br/>0.25 vCPU, 0.5 GiB, 0 to 2 replicas"]
        end
        identity["User-assigned identity"]
        account[("Storage account, LRS")]
        logs["Log Analytics<br/>30 days, daily cap"]
        budget["Budget alert"]
    end
    subgraph deployment["Azure resource group for the deployment"]
        state[("State storage<br/>versioned, Entra ID only")]
        pipeline["Identity of GitHub Actions"]
    end

    actions -- "push" --> ghcr
    actions -- "OIDC token, Terraform" --> rg
    actions -- "reads and writes the state" --> state
    ghcr -- "pull, no credential" --> app
    ingress --> app
    app -- "runs as" --> identity
    identity -- "2 data roles: one table, one blob container" --> account
    app -- "console and system logs" --> logs
```

The owner creates both groups, the Container Apps environment, the content of the deployment group and the sign-in application once, with his own rights. GitHub Actions creates everything else and has no rights outside the platform group, except to its own state ([ADR 0008](../adr/0008-terraform-instead-of-bicep.md)).

There is one environment and one region. A regional outage takes the site down; the generated CVs and all sources remain in Git.

## Behaviour under failure

| Failure | Effect |
| --- | --- |
| Table Storage unavailable | Pages work. Events answer 503 and are lost. The dashboard shows an error. `/health/ready` reports `Degraded` with status 200, so the replica keeps serving. |
| Blob Storage unavailable | Pages work. Sign-in and existing admin sessions may fail. |
| Entra ID unavailable or not configured | Pages and event collection work. Nobody can sign in. |
| Replica stops | The next request starts a new one. No state is lost, because none is kept on disk. |
| JavaScript disabled | The prerendered text and CV links work. Nothing is counted. |

Probes call `/health/live`, which has no dependencies. `/health/ready` is for people and for the deployment smoke test.

## Known limits

- The first request after an idle period waits for a cold start.
- Rate limits are kept in the memory of each replica, so two replicas allow twice as much.
- The counters show interest, not people. See [privacy.md](privacy.md).

# Threat model

Scope: the running application, its Azure resources and the pipeline that deploys it. Method: STRIDE on each trust boundary. Reviewed 31 December 2026.

**Assets**, most valuable first: the deployment pipeline and the Azure subscription, the integrity of the public pages and CVs, the admin session, the analytics counters. The platform holds no visitor accounts and no confidential business data.

**Trust boundaries**: internet to ingress, ingress to application, application to storage, application to Entra ID, GitHub to Azure.

Paths below are relative to `src/backend/Portfolio.Api/` unless they start with another root folder.

## Threats

| # | Threat | STRIDE | Mitigation | Residual risk |
| --- | --- | --- | --- | --- |
| 1 | Forged events distort the statistics | Tampering | Allowlist of types, targets and paths; 8 KB and 20 events per request; bot filter; limits per client and in total (`Analytics/EventValidator.cs`, `Hosting/RateLimiting.cs`) | **Accepted.** The endpoint is anonymous, so a patient script can still fake visits. The numbers support decisions about a job search, nothing more. |
| 2 | A flood of events fills the storage | Denial of service | 120 requests per minute and client, 1,200 in total, per replica; raw rows deleted after 90 days (`Analytics/RetentionService.cs`) | One client at its limit can write about 3.5 million rows, or 3.5 GB, a day. That costs about 0.16 USD per month for each day of the flood. The budget alert reports it. |
| 3 | Invented campaign names create unlimited counters | Denial of service | At most 50 keys per dimension and day, then `other` (`Analytics/DayCounters.cs`) | An attacker can fill the 50 places, and real campaigns of that day then count as `other`. |
| 4 | A repeated delivery counts twice | Tampering | Event insert and counters share one transaction (`Analytics/AnalyticsStore.cs`) | None for the same event id. A new id is a new event, see 1. |
| 5 | A flood of page requests | Denial of service, cost | Two replicas at most; small static files | There is no web application firewall or CDN. The site can be made slow or unavailable, and egress above 100 GB is billed. A budget alert only informs; stopping the app is a manual step. |
| 6 | A client forges `X-Forwarded-For` to avoid its limit | Spoofing | Only the last entry is read, the one the ingress added (`Hosting/ContainerAppsProxy.cs`) | The application trusts whoever connects to it. That is correct only while the ingress is the single way in. Another proxy in front requires a change here. |
| 7 | Formula injection through a campaign or host name in the CSV export | Tampering | Labels are limited to `a-z0-9_-`; dangerous first characters get an apostrophe; fields are quoted (`Admin/CsvExport.cs`) | Low. |
| 8 | Script injection through the same values in the dashboard or the monthly report | Elevation of privilege | Same input rules; React escapes text; every report cell is encoded (`Admin/MonthlyReport.cs`); no inline scripts in the CSP | Low. |
| 9 | Somebody else signs in as administrator | Spoofing, elevation | One tenant, never `common`; assignment required; role or object id checked by a server policy on every `/admin` and `/api/admin` route (`Admin/AdminAuthentication.cs`) | A compromised owner account is an administrator. MFA is configured in the tenant, not here. |
| 10 | Stolen or outdated admin session | Spoofing | `__Host-` cookie, `HttpOnly`, `Secure`, `SameSite=Lax`, 8 hours without renewal | A removed role stays valid until the cookie expires. To end all sessions, delete the blob `keys.xml` and restart the app. |
| 11 | Cross-site request forgery | Tampering | `SameSite=Lax`; unsafe methods refused when `Sec-Fetch-Site` says cross-site (`Hosting/CrossSiteGuard.cs`); sign-in protected by state and nonce | A browser that does not send the header relies on `SameSite`. The only admin action that changes state is signing out. |
| 12 | Development sign-in, which accepts anyone, runs in production | Elevation of privilege | The application refuses to start with it outside Development and Testing (`Admin/AdminAuthentication.cs`); the image sets no such variable | Somebody who can change `ASPNETCORE_ENVIRONMENT` already controls the deployment. |
| 13 | Storage credentials leak | Information disclosure | None exist: shared keys disabled, managed identity, two data roles limited to one table and one container (`infrastructure/terraform/platform/storage.tf`) | The storage endpoint is reachable from the internet and depends on Entra authorization alone. A private network would cost more than the whole platform. |
| 14 | A compromised dependency or action | Tampering | Lock file, `npm audit`, NuGet audit, CodeQL, Trivy; actions pinned by commit; updates wait 7 days (`.github/`) | A malicious release that nobody has reported passes all of these. The wait reduces that risk but also delays fixes. |
| 15 | A pull request deploys or steals a credential | Elevation of privilege | Deployment starts only after CI of a push to `main`, or by hand; runs of pull requests are refused, also from a fork with a branch called `main`; the Azure token and the secrets are issued only to the `production` environment, which accepts only `main`; the CI token is read-only (`.github/workflows/`) | Whoever can push to `main` deploys without a second person. The branch rule of the environment is configured by hand, see [production.md](../deployment/production.md#2-configure-github). |
| 16 | The pipeline identity is abused | Elevation of privilege | Trusts one environment of one repository, by its immutable ID; Contributor on one resource group; may assign only the two data roles and only to service principals; may only read the settings of the other group, which contains its trust; the build, which runs code of dependencies, gets no Azure token (`infrastructure/terraform/bootstrap/github.tf`, `.github/workflows/deploy.yml`) | It can replace the application and read its data. |
| 17 | Private files end up in the public image | Information disclosure | `.dockerignore` denies everything by default; original documents are git-ignored; the image contains only what the site publishes | A private value written into `content/` would be published. Review is the only control. |
| 18 | Error messages or logs reveal internals | Information disclosure | Problem details without exception text; validation errors never repeat the value; one-word health answers; no API description in production | Stack traces are in Log Analytics, readable with access to the resource group. |
| 19 | An administrator denies an action | Repudiation | Not mitigated. There is one administrator and the dashboard is read-only. | **Accepted.** |
| 20 | The Terraform state is read, changed or lost | Information disclosure, tampering | Own storage account without shared keys and public blobs; versions and 30 days of soft delete; locked during a run; the pipeline cannot read the state of the bootstrap stack (`infrastructure/terraform/bootstrap/state.tf`) | The state contains the storage keys, which the accounts refuse, and the e-mail address for alerts. The storage endpoint is reachable from the internet, because GitHub runners have no fixed address. Who can change the state can mislead the next plan. |
| 21 | A plan in a public log discloses private values | Information disclosure | The e-mail address is `sensitive` in Terraform and a secret in GitHub; the pipeline masks the IDs and the name of the state account; the summary lists only actions and resource names; the plan file stays on the runner (`.github/workflows/deploy.yml`) | Resource names, sizes and the IDs of managed identities are visible. They give no access. |
| 22 | An automatic deployment destroys data | Denial of service | The pipeline stops before a plan that deletes or replaces a resource (`infrastructure/scripts/terraform-plan.sh`); storage accounts, table and containers have `prevent_destroy`; the saved plan is applied, and Terraform refuses it when the state has changed | An update in place is applied without a question. |
| 23 | The setup script is replaced by a harmful one | Elevation of privilege | It comes over HTTPS from `main` of this repository; it checks the SHA-256 of the Terraform it downloads, and Terraform checks the providers against the lock file (`infrastructure/scripts/bootstrap.ps1`) | Whoever can push to `main` can change it, and it runs with the rights of the owner. Read it before you run it. |

## Decisions that need an explanation

### Sign-in without a client secret

The application asks Entra ID for an ID token only, returned by `form_post`. It has to know who the administrator is, and it never calls another API. The authorization code flow is the usual recommendation, because it keeps tokens out of the browser and supports refresh tokens. Here it would add a secret or certificate that must be stored and rotated, or a federated credential, and would return the same ID token.

The cost of this choice: the ID token passes through the browser once, inside the body of a POST. It is not written to a URL, a log or browser storage. Signature, issuer, audience, expiry and nonce are validated.

This must change to the code flow as soon as the application needs an access token.

### `style-src 'unsafe-inline'`

React components set `style` attributes, for example to position the nodes of a diagram. A CSP hash or nonce does not cover style attributes. The alternatives are generated classes for every position or setting styles from script after load, which would break the prerendered page.

The remaining risk is CSS injection, which first needs an HTML injection. Scripts stay limited to `'self'`, without `'unsafe-inline'` and `'unsafe-eval'`, and images and connections to the same origin limit what injected CSS could send out.

### Compression

Compression over HTTPS can reveal secrets on pages that also reflect input (BREACH). Only public static files are compressed, and they contain no secret. Responses under `/admin` and `/api` are not compressed (`Hosting/StaticSite.cs`).

### Public storage endpoint and public image

Both follow from cost and simplicity, and neither relies on being unknown. The storage account accepts only Entra tokens. The image contains the published site and the compiled application, so a public package removes a pull credential without exposing anything new. If the repository must stay private, the compiled code in the image is still readable by anyone.

## When to review this

A new data store, a second administrator, an endpoint that changes data, a proxy or CDN in front of the ingress, or any third-party script.

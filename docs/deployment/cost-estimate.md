# Cost estimate

**Result:** at up to about 1,000 visits a month Azure costs practically nothing, because the usage fits into the free allowances. At 10,000 visits it costs about 11 USD a month, or about 4 USD with one permanent replica. The largest fixed cost is the domain, about 1 USD a month.

These are calculations, not measurements. Nothing has been deployed yet.

Region Poland Central, US dollars without tax, prices of 30 December 2026. Dollars, because the API rounds small prices in euros to zero. The model is [`cost-model.mjs`](cost-model.mjs):

```bash
node docs/deployment/cost-model.mjs            # the tables below
node docs/deployment/cost-model.mjs --check    # compares the unit prices with the Azure Retail Prices API
```

## Result per month

With the free allowances, in USD:

|  | 100 visits | 1,000 visits | 10,000 visits |
| --- | ---: | ---: | ---: |
| Compute | 0.00 | 0.00 | 11.26 |
| Requests | 0.00 | 0.00 | 0.00 |
| Egress | 0.00 | 0.00 | 0.00 |
| Table storage and operations | <0.01 | <0.01 | 0.04 |
| Logs | 0.00 | 0.00 | 0.00 |
| **Total** | **<0.01** | **<0.01** | **11.30** |

Without them, for a subscription where other workloads already use them:

|  | 100 visits | 1,000 visits | 10,000 visits |
| --- | ---: | ---: | ---: |
| Compute | 0.36 | 3.35 | 16.66 |
| Requests | <0.01 | 0.02 | 0.20 |
| Egress | 0.01 | 0.13 | 1.30 |
| Table storage and operations | <0.01 | <0.01 | 0.04 |
| Logs | 0.90 | 0.90 | 0.90 |
| **Total** | **1.28** | **4.41** | **19.10** |

## Usage

|  | 100 visits | 1,000 visits | 10,000 visits |
| --- | ---: | ---: | ---: |
| Hours awake | 13 | 124 | 617 |
| vCPU-seconds (free: 180,000) | 12,137 | 111,758 | 555,186 |
| GiB-seconds (free: 360,000) | 24,273 | 223,515 | 1,110,372 |
| HTTP requests (free: 2 million) | 5,000 | 50,000 | 500,000 |
| Egress, GB (free: 100) | 0.1 | 1.5 | 15.0 |
| Table operations | 4,000 | 40,000 | 400,000 |
| Table data, GB | 0.06 | 0.11 | 0.65 |
| Logs, GB (free: 5) | 0.3 | 0.3 | 0.3 |

Container Apps bills a replica from the moment it starts until it is removed, 300 seconds after the last request. So the hours awake decide the cost, not the number of requests. For visits that arrive independently of each other:

```text
busy per visit = 10 s start + 180 s visit + 300 s cool-down = 490 s
hours awake    = 730 h × (1 − e^(−visits × 490 s ÷ 2,628,000 s))
compute        = seconds awake × (0.25 vCPU × 0.000024 + 0.5 GiB × 0.000003)
```

## Assumptions

| Assumption | Value | Reason |
| --- | --- | --- |
| Length of a visit | 180 s | Guess. Includes reading time between requests. |
| Start of the container | 10 s | Guess. Locally the container answers after about 3.7 s with 0.25 CPU; the image is 65 MB, and Azure adds scheduling and the download. Replace it after the first deployment. |
| Requests per visit | 50 | Files of a few pages and the event requests. |
| Traffic per visit | 1.5 MB | All scripts, styles and fonts of the site are 0.8 MB compressed; the rest is pages and a CV. Nothing is cached. |
| Events per visit | 20 | Upper end: a visitor who scrolls through everything. |
| Storage operations per event | 2 | Read the counters, write one transaction. Batching needs fewer. We assume that one transaction is billed as one operation. If every row in it counted, 10,000 visits would cost less than 0.10 USD more. |
| Size of an event | 1 KB | Keys, property names and values, rounded up. |
| Logs | 0.3 GB | 10 MB a day. The daily cap is 0.1 GB, which stays below the free 5 GB even in a month of 31 days. |
| Replicas | 1 | The second one starts at more than 50 simultaneous requests. |

Left out because they are below one cent: the blob with the session keys, dashboard queries, retention deletes and the storage call of the health check.

**What the model does not know:** crawlers and scanners. They wake the app like visitors do, and every public address receives them. The next table shows how far that can go.

## When the app never sleeps

|  | With free grant | Without |
| --- | ---: | ---: |
| `minReplicas: 0`, one replica kept awake by traffic | 14.31 | 19.71 |
| `minReplicas: 1`, idle all month | 4.29 | 5.91 |
| Upper limit: two busy replicas all month | 34.02 | 39.42 |

- A permanent replica costs less than a busy one, because the idle price of a vCPU is one eighth. A replica is billed as idle when it handles no request and uses less than 0.01 vCPU. Whether this application stays below that has to be checked in Azure.
- `minReplicas: 1` becomes cheaper when the app would be awake for more than about 359 of 730 hours. It also removes most cold starts.

## Unit prices

| Meter | Price | Free per month | Source |
| --- | --- | --- | --- |
| vCPU, active / idle | 0.000024 / 0.000003 per second | 180,000 s | API |
| Memory, active / idle | 0.000003 per GiB-second | 360,000 GiB-s | API |
| Requests | 0.40 per million | 2 million | API |
| Table data, LRS | 0.045 per GB | none | API |
| Table operations | 0.00036 per 10,000 | none | API |
| Log ingestion | 2.99 per GB | 5 GB | API |
| Traffic to the internet | 0.087 per GB | 100 GB | [Price page](https://azure.microsoft.com/en-us/pricing/details/bandwidth/). The API returns no such meter for this region. |

Free amounts: [Container Apps](https://azure.microsoft.com/en-us/pricing/details/container-apps/) per subscription, [Azure Monitor](https://azure.microsoft.com/en-us/pricing/details/monitor/) per billing account. Billing rules: [Container Apps billing](https://learn.microsoft.com/en-us/azure/container-apps/billing). Health probes are not billed as requests.

## Outside the model

| Item | Cost |
| --- | --- |
| Storage of the Terraform state | Below 0.01 USD a month: 0.1 GB at 0.0196 USD and 1,000 write operations at 0.054 USD per 10,000 are 0.007 USD. A state is smaller than 1 MB. |
| Container Apps environment without an app | Free. [Only replicas and requests are billed.](https://learn.microsoft.com/en-us/azure/container-apps/billing) |
| GitHub Container Registry | [Currently free](https://docs.github.com/en/billing/concepts/product-billing/github-packages); GitHub promises one month of notice before a change. Azure Container Registry Basic would cost 0.1666 USD a day, about 5 USD a month. |
| GitHub Actions | Free for public repositories. A private one uses the included minutes of the plan. |
| Domain | `.com` 11.99 USD a year through [Azure](https://azure.microsoft.com/en-us/pricing/details/app-service/windows/); `.pl` 58.99 PLN net a year on renewal at [OVHcloud](https://www.ovhcloud.com/pl/domains/tld/). |
| TLS certificate, Entra ID sign-in, budget alert | Free |

## Region

Container Apps prices per region, from the same API:

| Region | vCPU-second, active | GiB-second | Million requests | Notes |
| --- | ---: | ---: | ---: | --- |
| **Poland Central** | 0.000024 | 0.000003 | 0.40 | Chosen: most visitors are expected in Poland |
| North Europe | 0.000024 | 0.000003 | 0.40 | Same price, farther away |
| West Europe | 0.000034 | 0.000004 | 0.56 | About 40 % more, and [closed to new customers](https://learn.microsoft.com/en-us/azure/azure-resource-manager/troubleshooting/error-region-access-policy) |

## Cost control

- Terraform creates a budget with e-mail alerts at 50 % and 100 % of the amount and for a forecast above it. A budget **informs and stops nothing**, and cost data arrives hours late.
- Compute is limited by two replicas, logs by the daily cap. Traffic and storage operations have no hard limit; the [threat model](../architecture/threat-model.md) covers abuse.
- To stop all compute at once, see [maintenance](maintenance.md#stop-the-site).

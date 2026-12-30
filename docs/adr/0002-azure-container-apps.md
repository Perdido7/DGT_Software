# 0002. Azure Container Apps

Status: accepted, December 2026

## Context

The application is one container that listens on port 8080. It needs HTTPS, a managed identity and a cost close to zero when nobody visits. The owner works with Azure and .NET.

## Options

1. **Azure Container Apps, Consumption plan.** Scales to zero, has a monthly free grant and free certificates.
2. **Azure Container Apps Express.** Generally available since September 2026 and documented as starting from zero in under a second. It has [no custom domains and no Azure Monitor logging](https://learn.microsoft.com/en-us/azure/container-apps/express-overview).
3. **App Service.** Simple, but a plan that does not sleep is billed all month.
4. **Azure Static Web Apps with Functions.** Good for the pages, but splits the application and its sign-in.
5. **Azure Kubernetes Service.** Needs nodes that run all the time and somebody to maintain the cluster.

## Decision

Option 1, with 0.25 vCPU, 0.5 GiB and zero to two replicas, in Poland Central. Most visitors are expected in Poland, and the region costs the same as North Europe. West Europe is more expensive and [closed to new customers](https://learn.microsoft.com/en-us/azure/azure-resource-manager/troubleshooting/error-region-access-policy).

Two replicas are enough to survive the loss of one under load, and they limit what a flood of requests can cost.

## Consequences

- At 1,000 visits a month the compute stays inside the free grant ([estimate](../deployment/cost-estimate.md)).
- The image runs anywhere that runs containers. Only the infrastructure templates depend on the platform.
- **Negative:** the first visitor after an idle period waits for a cold start.
- **Negative:** the process can stop at any time, so background work and memory cannot be relied on. This shaped the write path of analytics and the retention job.
- **Negative:** Microsoft [deletes environments that are idle for more than 90 days](https://learn.microsoft.com/en-us/azure/container-apps/environment).

## Revisit when

- the cold start matters more than about 4 USD a month: set `minReplicas` to 1, no other change is needed;
- the Express plan supports custom domains and logs;
- traffic keeps a replica awake for more than about half of the month, because an idle permanent replica is then cheaper.

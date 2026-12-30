# Maintenance

## Regular tasks

| When | Task |
| --- | --- |
| Weekly | Merge the Dependabot updates that passed CI. |
| Monthly | Download the CSV export and the monthly report from the dashboard. Tables have no backup, so these files are the only copy. Look at the cost in the portal. |
| Monthly | Deploy at least once, even without a change of code: only a new build picks up patches of the base image. |
| Every quarter | Sign in to the dashboard, check who has the `Analytics.Admin` role, compare prices with `node docs/deployment/cost-model.mjs --check`. |
| Yearly | Renew the domain. Review the [privacy](../architecture/privacy.md) and [threat](../architecture/threat-model.md) documents. |

Nothing has to be rotated: there are no stored credentials, and certificates and session keys renew themselves.

Azure [deletes a Container Apps environment](https://learn.microsoft.com/en-us/azure/container-apps/environment) that is idle for more than 90 days. A public site normally receives some traffic, but do not leave the platform deployed without a visit for months.

## Is it healthy?

| Check | Healthy | Meaning of anything else |
| --- | --- | --- |
| `GET /health/live` | `Healthy` | The application does not run. |
| `GET /health/ready` | `Healthy` | `Degraded`: storage cannot be reached. Pages work, analytics does not. |

```bash
infrastructure/scripts/smoke-test.sh https://<host>
```

## Logs

Live, while a replica runs:

```bash
az containerapp logs show --name ca-portfolio --resource-group rg-portfolio --follow
az containerapp logs show --name ca-portfolio --resource-group rg-portfolio --type system
```

History, in the workspace `log-portfolio`, kept for 30 days:

```kusto
ContainerAppConsoleLogs
| where TimeGenerated > ago(1d)
| where Log has_any ("Warning", "Error", "Critical")
| project TimeGenerated, RevisionName, Log
| order by TimeGenerated desc
```

When the daily cap is reached, collection stops until the next day. The live view still works.

## Problems

| Symptom | Likely cause | Action |
| --- | --- | --- |
| `/health/ready` stays `Degraded` after the first deployment | Role assignments are not active yet | Wait up to ten minutes, then restart the revision |
| Sign-in fails with `AADSTS50011` | The redirect URI does not match the host | Run `create-signin-app.sh` with **all** hosts |
| Sign-in works, but the page says that the account is not an administrator | No role and not on the list | Assign the role in **Enterprise applications → portfolio-analytics-admin → Users and groups**, then sign out and in |
| `/admin` answers 404 | Entra settings are missing | Check `ENTRA_TENANT_ID` and `ENTRA_CLIENT_ID`, deploy again |
| The new revision does not start | The image cannot be pulled, or the start fails | Read the system log, then the console log. The old revision keeps serving. |
| No events are counted | Do Not Track, a script blocker or the bot filter | Try another browser, look for `202` in its network view |
| The certificate stays pending | DNS or CAA records | Compare with [the table](production.md#custom-domain) |

Restart a revision:

```bash
revision=$(az containerapp show --name ca-portfolio --resource-group rg-portfolio --query properties.latestReadyRevisionName --output tsv)
az containerapp revision restart --name ca-portfolio --resource-group rg-portfolio --revision "$revision"
```

## End all admin sessions

Deleting the key file makes every session cookie invalid. It needs the role Storage Blob Data Contributor for your own account.

```bash
az storage blob delete --auth-mode login --account-name <storage account> --container-name dataprotection --name keys.xml
```

Then restart the revision, because a running replica still has the keys in memory.

## Stop the site

For an attack or an unexpected bill:

```bash
az containerapp ingress disable --name ca-portfolio --resource-group rg-portfolio
```

Without requests the replicas stop after about five minutes. The next deployment of the template turns the ingress on again.

## Settings

Change these in the template or its parameters, not in the portal; the next deployment overwrites manual changes.

| Setting | Where | Default |
| --- | --- | --- |
| Keep one replica running | `minReplicas` in `infrastructure/bicep/main.bicepparam` | 0 |
| Container logs | `logDestination`, `logDailyCapGb` | 30 days, 0.1 GB a day |
| Budget | `budgetAmount` | 5, in the currency of the subscription |
| Retention, bot list, limit of keys | `Analytics` in `src/backend/Portfolio.Api/appsettings.json` | 90 and 730 days, 50 keys |
| Public address, analytics on or off | `SITE_URL` and `ANALYTICS`, see [production.md](production.md#github-actions). Both need a new image. | none, on |
| Rate limits | `RateLimits__PerClientPerMinute`, `RateLimits__GlobalPerMinute` | 120 and 1,200 |

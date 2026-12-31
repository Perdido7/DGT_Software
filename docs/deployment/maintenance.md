# Maintenance

## Regular tasks

| When | Task |
| --- | --- |
| Weekly | Merge the Dependabot updates that passed CI. |
| Monthly | Download the CSV export and the monthly report from the dashboard. Tables have no backup, so these files are the only copy. Look at the cost in the portal. |
| Monthly | If nothing was pushed, start **Actions → Deploy** by hand: only a new build picks up patches of the base image. |
| Every quarter | Sign in to the dashboard, check who has the `Analytics.Admin` role, compare prices with `node docs/deployment/cost-model.mjs --check`. |
| Yearly | Renew the domain. Review the [privacy](../architecture/privacy.md) and [threat](../architecture/threat-model.md) documents. |

Nothing has to be rotated: there are no stored credentials, and certificates and session keys renew themselves.

Dependabot updates the Terraform providers and the actions, but not the version of Terraform itself. It is written in `ci.yml`, `deploy.yml` and, with its checksums, in `infrastructure/scripts/bootstrap.ps1`.

Dependabot also skips new major versions of .NET and Node in the `Dockerfile`. Change them by hand, together with `global.json`, `Directory.Build.props`, `package.json` and `ci.yml`.

Azure [deletes a Container Apps environment](https://learn.microsoft.com/en-us/azure/container-apps/environment) that is idle for more than 90 days. A public site normally receives some traffic, but do not leave the platform deployed without a visit for months. A new environment has a new address: run the [setup script](production.md#1-connect-azure) again, then deploy.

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
| Sign-in fails with `AADSTS50011` | The redirect URI does not match the host | Compare the host with the redirect URIs of the application. Set `custom_domain` in the [bootstrap stack](#change-the-bootstrap-stack) |
| Sign-in works, but the page says that the account is not an administrator | No role | Add the account to `administrator_object_ids` in the [bootstrap stack](#change-the-bootstrap-stack), then sign out and in |
| `/admin` answers 404 | Entra settings are missing | Check that the group `rg-portfolio-deployment` has the tag `signInClientId`. If not, run the [setup script](#change-the-bootstrap-stack), then deploy again |
| The new revision does not start | The image cannot be pulled, or the start fails | Read the system log, then the console log. The old revision keeps serving. |
| No events are counted | Do Not Track, a script blocker or the bot filter | Try another browser, look for `202` in its network view |
| Apply stops with `Please register the subscription with Microsoft.Insights` | The provider `microsoft.insights` is not registered. The pipeline cannot register it | Run the [setup script](production.md#1-connect-azure) again, then start **Deploy** again. The next plan creates only the missing diagnostic setting |
| GitHub cannot sign in to Azure, `AADSTS700016` | The client ID is not an application in that tenant, or the tenant ID is another directory | Confirm the secret names. Check that `id-portfolio-github` exists. Replace the secrets with the values printed by the [setup script](production.md#1-connect-azure). See [production.md](production.md#2-configure-github) |
| GitHub cannot sign in to Azure, `AADSTS700213` | The token has another subject than the trust, for example after the repository was renamed | Correct `github_repository` in `variables.tf` of the [bootstrap stack](#change-the-bootstrap-stack), push, and run the script |
| Deploy stops with "deletes or replaces" | The plan would delete something | Read the plan. To accept it, start the workflow by hand with **allow-destroy** |
| `state blob is already locked` | Another run is active, or one was interrupted | Wait for it. If none is running, use `terraform force-unlock <lock id>` with the ID from the message |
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

Without requests the replicas stop after about five minutes. The next deployment turns the ingress on again, so disable the workflow as well: **Actions → Deploy → ⋯ → Disable workflow**.

## Change the bootstrap stack

The pipeline has no rights to change this stack. After a change of its code on `main`, run the [setup script](production.md#1-connect-azure) again. It finds the existing state, applies the difference and refuses to delete anything.

Your own settings go into `portfolio-bootstrap/stack/terraform.tfvars` in your home folder. The script keeps this file:

```hcl
custom_domain            = "www.example.com"
administrator_object_ids = ["<your object ID>", "<another object ID>"]
```

A list of administrators replaces the default, which is the person who runs the script. On another computer, create the file again first; without it the script would remove these settings, and it stops instead.

## Restore the Terraform state

Every change of the state keeps the previous version. If a state is damaged, open the storage account in the resource group `rg-portfolio-deployment`, then **Containers → platform → terraform.tfstate → Versions**, and make the last good version the current one. Deleted states can be restored for 30 days. Start **Deploy** afterwards and read the plan. It stops by itself before it deletes anything.

## Settings

Change these in the code, not in the portal; the next deployment overwrites manual changes. The Terraform names are variables in `infrastructure/terraform/platform/variables.tf`.

| Setting | Where | Default |
| --- | --- | --- |
| Keep one replica running | `min_replicas` | 0 |
| Container logs | `keep_logs`, `log_daily_cap_gb` | 30 days, 0.1 GB a day |
| Budget | `budget_amount` | 5, in the currency of the subscription |
| Retention, bot list, limit of keys | `Analytics` in `src/backend/Portfolio.Api/appsettings.json` | 90 and 730 days, 50 keys |
| Analytics on or off | Variable `ANALYTICS`, see [production.md](production.md#2-configure-github). Needs a new deployment. | on |
| Rate limits | `RateLimits__PerClientPerMinute`, `RateLimits__GlobalPerMinute` | 120 and 1,200 |

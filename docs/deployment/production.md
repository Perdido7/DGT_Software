# Production deployment

The site is deployed. Its current address is the `*.azurecontainerapps.io` host of `ca-portfolio`. A custom domain is optional and is added only after the steps below.

After a setup that you do once, every push to `main` is deployed by GitHub Actions without you.

| Stack | Run by | Creates |
| --- | --- | --- |
| [`bootstrap`](../../infrastructure/terraform/bootstrap) | You, with one script | Two resource groups, the Container Apps environment, the state storage, the identity of GitHub Actions, the sign-in application |
| [`platform`](../../infrastructure/terraform/platform) | GitHub Actions | The container app, storage, logs, budget, custom domain |

The first stack needs an owner of the subscription and an administrator of Entra ID. GitHub Actions does not get these rights, because the repository is public. The reasons are in [ADR 0008](../adr/0008-terraform-instead-of-bicep.md) and [ADR 0009](../adr/0009-automatic-deployment.md).

Every Azure resource is in one of two resource groups:

| Group | Contains |
| --- | --- |
| `rg-portfolio` | Everything the site needs: Container Apps environment and app, storage, logs, identity of the app, budget |
| `rg-portfolio-deployment` | Everything the deployment needs: state storage, identity of GitHub Actions |

GitHub Actions may change the first group only. In one common group it could delete the state and change which repository it trusts. The sign-in application belongs to Entra ID and the resource providers belong to the subscription, so neither can be in a group. Role assignments belong to the resource or group that they protect. Azure adds a group of its own (`ME_...`) only for an environment in a [virtual network of the customer](https://learn.microsoft.com/en-us/azure/container-apps/custom-virtual-networks#managed-resources), which is not used here.

After the setup script, and before the first deployment:

| Group | Names |
| --- | --- |
| `rg-portfolio` | `cae-portfolio` only. That is the Container Apps environment, not the app. The portal lists it under Container Apps. |
| `rg-portfolio-deployment` | `id-portfolio-github` and one storage account whose name starts with `stportfoliotf`. Neither is a container app. |

The first deployment adds `ca-portfolio`, `id-portfolio`, one storage account, `log-portfolio` and `budget-portfolio` to `rg-portfolio`. The diagnostic setting `container-logs` is created only after `microsoft.insights` is registered. A later run reads the Terraform state and creates only what is still missing.

Resources can cost money. See the [cost estimate](cost-estimate.md).

## 1. Connect Azure

You need the role Owner on the subscription and Global Administrator or Application Administrator in Entra ID. Whoever created the tenant and the subscription has both.

In PowerShell, on a computer where the [Azure CLI](https://learn.microsoft.com/en-us/cli/azure/install-azure-cli) is signed in with `az login`:

```powershell
irm https://raw.githubusercontent.com/Perdido7/DGT_Software/main/infrastructure/scripts/bootstrap.ps1 | iex
```

This runs [`bootstrap.ps1`](../../infrastructure/scripts/bootstrap.ps1). It needs nothing else: it downloads the code and, if necessary, Terraform. The script

1. checks your roles, shows the subscription and stops if a resource group or application with our names already exists;
2. asks you to type `yes`, the only question;
3. applies the stack, registers the resource providers, moves the Terraform state into the new storage account and checks that it arrived;
4. prints the values for step 2.

If it stops, run it again after the cause is fixed. It continues where it was. Until the state is in Azure, its only copy is in the folder `portfolio-bootstrap` in your home folder, so do not delete that folder before the script has finished.

The script also registers the Azure resource providers that the platform stack needs, including `microsoft.insights`. GitHub Actions cannot do that. If a deployment stops with `Please register the subscription with Microsoft.Insights`, run this script again, then start **Deploy** again.

To use another subscription, run `az account set --subscription "<name>"` first.

Two ways that do not work:

- **`az login --use-device-code`** fails with `AADSTS530035` when the tenant uses [security defaults](https://learn.microsoft.com/en-us/entra/fundamentals/security-defaults#block-device-code-flow). Leave them on and sign in with a browser.
- **Azure Cloud Shell** has no token for the data in a storage account, which the move of the state needs. Its [documented way out](https://learn.microsoft.com/en-us/azure/cloud-shell/faq-troubleshooting) is the device code.

## 2. Configure GitHub

Open **Settings → Environments → production**. If the environment does not exist, create it with **Deployment branches and tags → Selected branches**: `main`. Azure trusts only jobs of this environment, so this rule keeps other branches out.

Under **Environment secrets** add the values that the script printed:

| Secret | Needed | Value |
| --- | --- | --- |
| `AZURE_CLIENT_ID` | yes | Printed by the script. The identity that GitHub Actions uses. |
| `AZURE_TENANT_ID` | yes | Printed by the script |
| `BUDGET_EMAIL` | no | One more address for cost alerts. Azure always informs the owners of the subscription. |

Neither ID is a password. They are secrets so that GitHub hides them in the public logs. The pipeline looks up everything else in Azure: subscription, state storage, sign-in application and the address of the site.

`AZURE_CLIENT_ID` is the client ID of `id-portfolio-github`. It is not the subscription ID, not the tenant ID, not an object ID, and not the client ID of `portfolio-analytics-admin`. The names of the secrets must be exactly `AZURE_CLIENT_ID` and `AZURE_TENANT_ID`, on the environment `production`.

If Deploy stops at `azure/login` with `AADSTS700016`, Entra ID did not find that application in that tenant. Confirm the two secret names, then run:

```bash
az identity show --resource-group rg-portfolio-deployment --name id-portfolio-github --query name --output tsv
```

The command prints `id-portfolio-github` when the identity exists. If it does, run the setup script again, replace the two secrets with the values it prints, and start Deploy again. Do not paste the values into a chat or an issue.

**Required reviewers** in the same place decide whether you are asked. While you are listed there, every deployment waits for your approval twice, before **Prepare** and before **Deploy**. A waiting run also holds back all later ones. Remove the rule for deployments without you, and approve or cancel a run that is already waiting under **Actions → Deploy**.

Optional variables:

| Variable | Where | Value |
| --- | --- | --- |
| `ANALYTICS` | **Settings → Secrets and variables → Actions → Variables** | `off` builds a site that sends no usage events. Decide this before the first deployment; see [privacy](../architecture/privacy.md). |
| `CUSTOM_DOMAIN`, `CUSTOM_DOMAIN_VALIDATION` | Environment `production` | See [custom domain](#custom-domain) |

## 3. Put the address into the CVs

The script prints the address of the site, although nothing answers there yet. Set it as `website` in `content/profile/profile.yaml`, run `npm run content && npm run build -w cv && npm run validate -w cv`, commit and push. The site itself gets its address from the pipeline.

## 4. Deploy

Every push to `main` deploys after CI has passed. To start without a push: **Actions → Deploy → Run workflow**.

| Step | What happens |
| --- | --- |
| Prepare | Lists which secrets are present. If one is missing, the run ends here without an error. Looks up the address of the site. |
| Publish image | Builds the image with that address, tests and scans it, and publishes it. |
| Plan | `terraform plan`. The summary of the run lists what changes, the log has the details. |
| Apply | Applies exactly that plan. Skipped when nothing changes. |
| Release image | Gives the app the new image and waits until its revision is ready. |
| Smoke test | Checks the public site. |

Terraform does not manage the image after the app exists. A new version of the site is therefore not a change of the infrastructure.

**If the plan deletes or replaces a resource, the run stops before Apply.** Read the plan. To accept it, start the workflow by hand and check **allow-destroy**.

**If the first run says that the image cannot be pulled,** GitHub has created the package as private. Make it public once under **your profile → Packages → dgt_software → Package settings → Change visibility**, then choose **Re-run failed jobs**. The image contains only the published site and the compiled application.

## 5. First sign-in

Open `<address>/admin/analytics` and sign in with the account that ran the script. Accept the consent request; it needs an administrator of the tenant. Then open the public site in another browser and check that the visit is counted.

To add administrators, see [the settings of the bootstrap stack](maintenance.md#change-the-bootstrap-stack).

## Custom domain

The current setup binds **one** host name. The simplest choice is `www`, for example `www.example.com`. The bare domain, for example `example.com`, also works, with other DNS records. Binding both at once is not supported.

Until you own the domain, leave this section. The site keeps answering on its `*.azurecontainerapps.io` address. DNS records, the GitHub variable and the certificate wait until the domain is yours and you can edit its DNS.

1. After you own the domain, put the host name into `portfolio-bootstrap/stack/terraform.tfvars` in your home folder, as in the [settings of the bootstrap stack](maintenance.md#change-the-bootstrap-stack). Use a lower-case host name without `https://` and without a path. Then run the [setup script](#1-connect-azure) again. This allows the sign-in on the new host. The script prints `cname_target`, `a_record` and `txt_asuid`. Those values come from Azure. Do not invent them.

2. At the DNS host of the domain, create the records for the host you chose:

   | Host | Records | Validation |
   | --- | --- | --- |
   | `www.example.com` | `CNAME www` → `cname_target`; `TXT asuid.www` → `txt_asuid` | `CNAME` |
   | `example.com` | `A @` → `a_record`; `TXT asuid` → `txt_asuid` | `HTTP` |

   The CNAME must point directly at the app, without a proxy. If the domain has CAA records, they must allow `digicert.com`. Both are [requirements of the managed certificate](https://learn.microsoft.com/en-us/azure/container-apps/custom-domains-managed-certificates). If the host already has A, AAAA or CNAME records, replace those records of the host you bind. Leave mail records such as MX and SPF. Wait until the records resolve.

3. Set the variable `CUSTOM_DOMAIN` in the environment `production` to the same host name. For an apex domain, also set `CUSTOM_DOMAIN_VALIDATION` to `HTTP`. For `www`, leave `CUSTOM_DOMAIN_VALIDATION` unset; the default is `CNAME`. Setting the variable does not deploy by itself.

4. Repeat [step 3](#3-put-the-address-into-the-cvs) with the new address, or start **Deploy** by hand. The next deploy builds the site with the new address, adds the host name and asks Azure for the managed certificate. The `*.azurecontainerapps.io` address keeps working.

Keep the DNS records. The certificate renews only while they are correct.

To remove a domain, first run `az containerapp hostname delete --name ca-portfolio --resource-group rg-portfolio --hostname <host>`, then clear the settings and deploy with **allow-destroy**. Terraform does not unbind the host itself.

## Rollback

Start **Deploy** by hand with the digest of an older image in `image`. The summary of every run shows its digest, and **Packages → dgt_software** lists all of them. Building is skipped. The next push deploys the current code again, so revert the faulty commit as well.

This returns the application, not the data or the infrastructure. For an infrastructure change, revert the commit. The table has no schema version: before releasing a change of its format, check that the previous image can read it.

## Teardown

Export the analytics first; deletion is final. Disable the workflow **Deploy** in GitHub, or the next push creates everything again. `terraform destroy` refuses, because storage accounts are protected against accidental deletion. Delete the resource groups instead:

```bash
az group delete --name rg-portfolio
az group delete --name rg-portfolio-deployment
az ad app list --display-name portfolio-analytics-admin --query "[].appId" --output tsv
az ad app delete --id "<the ID from the previous command>"
```

The second group contains both states. Then delete the DNS records, the GitHub environment and, if it is no longer wanted, the package. Remove the `asuid` and CNAME records promptly: a CNAME that points at a deleted app can be taken over by somebody else.

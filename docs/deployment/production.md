# Production deployment

These steps have not been run against Azure yet. The Bicep template and the Deploy workflow are checked for syntax and types only.

Two ways lead to the same result and use the same template and parameters: [by hand](#by-hand) or with [GitHub Actions](#github-actions). Both need the [preparation](#preparation).

## You need

- An Azure subscription where you are Owner, and the right to register applications in its Entra tenant.
- A GitHub repository with this code.
- A Bash shell with the Azure CLI and `jq`: Azure Cloud Shell, WSL, Linux or macOS. The scripts do not run in PowerShell.

Deploying creates resources that can cost money. See the [cost estimate](cost-estimate.md).

## Preparation

1. Sign in, create the resource group and register the resource providers:

   ```bash
   az login
   az account set --subscription "<subscription id>"
   az group create --name rg-portfolio --location polandcentral
   for provider in App OperationalInsights Storage ManagedIdentity Insights Consumption; do
     az provider register --namespace "Microsoft.$provider" --wait
   done
   ```

2. Register the application that signs the administrator in. It has no client secret.

   ```bash
   infrastructure/scripts/create-signin-app.sh
   ```

   Keep the two values it prints. The script assigns the `Analytics.Admin` role to you. Accept the consent request at the first sign-in; it needs an administrator of the tenant.

## By hand

1. Build and publish the image. Signing in to the registry needs a personal access token (classic) with `write:packages`.

   ```bash
   docker build --build-arg VITE_SITE_URL=https://www.example.com --tag ghcr.io/<owner>/<repository>:v1 .
   bash tests/integration/docker-smoke.sh ghcr.io/<owner>/<repository>:v1
   docker login ghcr.io --username <owner>
   docker push ghcr.io/<owner>/<repository>:v1
   ```

   `VITE_SITE_URL` is the final public address. It is written into canonical URLs, link previews and `sitemap.xml`. Leave it out while the address is unknown; the site works without it, but link previews have no image.

2. Make the package public: **GitHub → your profile → Packages → package → Package settings → Change visibility**. The image contains only the published site and the compiled application. A private package would need a stored pull credential.

3. Set the parameters. Use the digest that `docker push` printed, because a tag can move.

   ```bash
   export CONTAINER_IMAGE="ghcr.io/<owner>/<repository>@sha256:<digest>"
   export ENTRA_TENANT_ID="<from the script>"
   export ENTRA_CLIENT_ID="<from the script>"
   export BUDGET_EMAIL="<address for alerts>"
   export BUDGET_START_DATE="<first day of this month>T00:00:00Z"
   ```

   Azure does not allow changing the start date of a budget. Use the same value in later deployments.

4. Preview, then deploy:

   ```bash
   az deployment group what-if --resource-group rg-portfolio --parameters infrastructure/bicep/main.bicepparam
   az deployment group create --name portfolio --resource-group rg-portfolio \
     --parameters infrastructure/bicep/main.bicepparam --query properties.outputs
   ```

5. Allow the sign-in to return to the new host, with `defaultHostName` from the output:

   ```bash
   infrastructure/scripts/create-signin-app.sh <defaultHostName>
   ```

6. Check the site. The last check can wait up to ten minutes, because new role assignments take time to work.

   ```bash
   infrastructure/scripts/smoke-test.sh https://<defaultHostName>
   ```

7. Open `https://<defaultHostName>/admin/analytics`, sign in, and confirm that your visit is counted.

## GitHub Actions

`deploy.yml` starts only by hand. It runs the complete CI, publishes exactly the image that passed, waits for approval, previews, deploys and runs the smoke test. GitHub signs in to Azure with a short-lived OIDC token.

1. Create the identity and its trust in this repository:

   ```bash
   infrastructure/scripts/create-github-oidc.sh <owner>/<repository> rg-portfolio
   ```

   For a repository created before 15 July 2026, set `SUBJECT_FORMAT=name` first. Such repositories send [a different token subject](https://docs.github.com/en/actions/reference/security/oidc).

2. In **Settings → Environments** create `production`. Add yourself as required reviewer and allow only the `main` branch. On the Free, Pro and Team plans, required reviewers work only in public repositories. Without them, the workflow deploys without asking.

3. Add to that environment:

   | Variable | Value |
   | --- | --- |
   | `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID` | Printed by the script |
   | `AZURE_RESOURCE_GROUP` | `rg-portfolio` |
   | `ENTRA_CLIENT_ID` | Printed by `create-signin-app.sh` |
   | `BUDGET_START_DATE` | As above |
   | `CUSTOM_DOMAIN`, `CUSTOM_DOMAIN_VALIDATION` | Empty for now |

   | Secret | Value |
   | --- | --- |
   | `BUDGET_EMAIL` | Address for alerts |
   | `ADMIN_OBJECT_IDS` | Optional, comma-separated. Only for administrators without the role. |

   The two secrets are not credentials. Secrets are masked in public logs, variables are not.

   Two settings are used while the image is built, before the environment is entered. Add them under **Settings → Secrets and variables → Actions → Variables**, for the repository:

   | Variable | Value |
   | --- | --- |
   | `SITE_URL` | Final public address, such as `https://www.example.com`. Empty until it is known. |
   | `ANALYTICS` | `off` builds a site that sends no usage events. Empty means on. |

4. Run **Actions → Deploy** with mode `what-if`. The first run publishes the package and then fails with a message that it cannot be pulled. Make the package public (step 2 above) and run the failed job again.

5. Read the preview in the log. Then run the workflow with mode `deploy`. The approval comes before the preview of the same run, so the separate `what-if` run is the one to read.

6. After the first deployment, set the redirect URI as in step 5 of the manual path.

## Custom domain

This takes two deployments, because the DNS records need values that the first one creates.

1. Read `defaultHostName`, `environmentStaticIp` and `domainVerificationId` from the outputs:

   ```bash
   az deployment group list --resource-group rg-portfolio --query "[0].properties.outputs"
   ```

2. Create the DNS records:

   | Host | Records | `CUSTOM_DOMAIN_VALIDATION` |
   | --- | --- | --- |
   | `www.example.com` | `CNAME www` → `defaultHostName`; `TXT asuid.www` → `domainVerificationId` | `CNAME` |
   | `example.com` | `A @` → `environmentStaticIp`; `TXT asuid` → `domainVerificationId` | `HTTP` |

   The CNAME must point directly at the app, without a proxy. If the domain has CAA records, they must allow `digicert.com`. Both are [requirements of the managed certificate](https://learn.microsoft.com/en-us/azure/container-apps/custom-domains-managed-certificates).

3. Set `CUSTOM_DOMAIN` and `CUSTOM_DOMAIN_VALIDATION`, set the public address (`SITE_URL` in GitHub, `VITE_SITE_URL` by hand), and deploy a new image.

4. Allow both hosts for the sign-in. The script replaces the list, so name all of them:

   ```bash
   infrastructure/scripts/create-signin-app.sh <defaultHostName> www.example.com
   ```

Keep the DNS records. The certificate renews only while they are correct.

## Rollback

Deploy the previous image again. Every deployment prints its digest in the summary of the run.

- **GitHub:** run **Deploy** with mode `deploy` and the old digest in `image`. CI and publishing are skipped.
- **By hand:** set `CONTAINER_IMAGE` to the old digest and repeat step 4.

This returns the application, not the data or the template. For a template change, deploy the older commit. The table has no schema version: before releasing a change of its format, check that the previous image can read it.

## Teardown

Export the analytics first; deletion is final.

```bash
az group delete --name rg-portfolio
az ad app delete --id <ENTRA_CLIENT_ID>
az ad app delete --id <AZURE_CLIENT_ID>
```

Then delete the DNS records, the GitHub environment and, if it is no longer wanted, the package. Remove the `asuid` and CNAME records promptly: a CNAME that points at a deleted app can be taken over by somebody else.

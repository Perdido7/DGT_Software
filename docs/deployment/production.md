# Production deployment

These steps have not been run against Azure yet. The Terraform code passes validation, linting, a security scan and tests with mocked providers. A real `terraform plan` needs an Azure login, so only your first one shows whether Azure accepts everything. CI and CodeQL have run and passed on GitHub; the Deploy workflow has not run yet.

Terraform is split into two stacks:

| Stack | Run by | Creates |
| --- | --- | --- |
| [`bootstrap`](../../infrastructure/terraform/bootstrap) | You, once | Two resource groups, the Container Apps environment, the state storage, the identity of GitHub Actions, the sign-in application |
| [`platform`](../../infrastructure/terraform/platform) | GitHub Actions, or you | The container app, storage, logs, budget, custom domain |

The environment belongs to `bootstrap` because it decides the address of the site. The address is therefore known before the first build, and one deployment is enough.

Every Azure resource is in one of two resource groups:

| Group | Contains |
| --- | --- |
| `rg-portfolio` | Everything the site needs: Container Apps environment and app, storage, logs, identity of the app, budget |
| `rg-portfolio-deployment` | Everything the deployment needs: state storage, identity of GitHub Actions |

GitHub Actions may change the first group only. In one common group it could delete the state and change which repository it trusts. The sign-in application belongs to Entra ID and the resource providers belong to the subscription, so neither can be in a group. Role assignments belong to the resource or group that they protect. Azure adds a group of its own (`ME_...`) only for an environment in a [virtual network of the customer](https://learn.microsoft.com/en-us/azure/container-apps/custom-virtual-networks#managed-resources), which is not used here.

Steps 1 to 4 are always needed. Then choose [GitHub Actions](#5a-deploy-with-github-actions) or [your own computer](#5b-deploy-from-your-own-computer). Both use the same code and the same state, so you can switch at any time.

## You need

- **Azure:** the role Owner on the subscription. Contributor is not enough, because role assignments are created.
- **Entra ID:** Application Administrator or Global Administrator in the tenant of that subscription. In a tenant you created yourself, you are Global Administrator.
- **GitHub:** administrator of the repository.
- [Terraform](https://developer.hashicorp.com/terraform/install) 1.17, the [Azure CLI](https://learn.microsoft.com/en-us/cli/azure/install-azure-cli) and, for the `gh` commands, the [GitHub CLI](https://cli.github.com). [Node.js](https://nodejs.org) 24 for the CVs. Docker only for a deployment from your own computer.

Run all commands in the root of the repository. They work in PowerShell and in Bash; replace the values in `<...>`. The two commands that start with `bash` need Git Bash or WSL on Windows.

Resources can cost money. See the [cost estimate](cost-estimate.md).

## 1. Sign in to Azure

```bash
az login
az account set --subscription "<subscription id>"
az account show
```

Terraform uses this login and this subscription.

Sign in on a computer with a browser. `az login --use-device-code` fails with `AADSTS530035` when the tenant uses [security defaults](https://learn.microsoft.com/en-us/entra/fundamentals/security-defaults#block-device-code-flow), which block that way of signing in. Leave them on.

## 2. Run bootstrap

If you already have a domain, copy `terraform.tfvars.example` in `infrastructure/terraform/bootstrap` to `terraform.tfvars` and set `custom_domain`. Otherwise nothing has to be configured.

1. The storage account for the state does not exist yet, so the first run keeps its state on your computer:

   ```bash
   cp infrastructure/terraform/bootstrap/backend_override.tf.example infrastructure/terraform/bootstrap/backend_override.tf
   terraform -chdir=infrastructure/terraform/bootstrap init
   terraform -chdir=infrastructure/terraform/bootstrap apply
   ```

   Read the plan and answer `yes`. Already the plan registers the Azure resource providers in the subscription, which is free.

2. Copy the value `tf_state_storage_account` from the output. Move the state into that account:

   ```bash
   rm infrastructure/terraform/bootstrap/backend_override.tf
   terraform -chdir=infrastructure/terraform/bootstrap init -migrate-state "-backend-config=storage_account_name=<tf_state_storage_account>"
   ```

   Error 403 means that your new role on the account is not active yet. Wait up to ten minutes and repeat the second command.

3. Check that the state arrived, then delete the local copy:

   ```bash
   terraform -chdir=infrastructure/terraform/bootstrap plan
   rm infrastructure/terraform/bootstrap/terraform.tfstate*
   ```

   The plan must say `No changes`.

`terraform -chdir=infrastructure/terraform/bootstrap output` shows the values for the next steps again.

## 3. Set the address of the site

`site_url` in the output is the final address, although nothing answers there yet. It goes to two places **before** the first build, because it becomes part of static files:

1. The build: the variable `SITE_URL` in step 4, or `VITE_SITE_URL` when you build the image yourself. It is used for canonical URLs, link previews and `sitemap.xml`.
2. The website link in the CVs. It is `null` until you set it, and then no CV mentions a website. In [`content/profile/profile.yaml`](../../content/profile/profile.yaml):

   ```yaml
   contact:
     website: <site_url>
   ```

   Generate all CVs again, look at them in `cv/output`, then commit and push. The image takes them from the repository, so this has to happen before step 5.

   ```bash
   npm ci
   npm run content && npm run build -w cv && npm run validate -w cv
   ```

## 4. Configure GitHub

Skip this step if you deploy only from your own computer.

1. Create the environment `production`. In the UI: **Settings → Environments → New environment**, then **Required reviewers**: yourself, and **Deployment branches and tags → Selected branches**: `main`. With the CLI, where `23255811` is the public ID of the user `Perdido7`:

   ```bash
   gh api --method PUT repos/Perdido7/DGT_Software/environments/production -F "reviewers[][type]=User" -F "reviewers[][id]=23255811" -F "deployment_branch_policy[protected_branches]=false" -F "deployment_branch_policy[custom_branch_policies]=true"
   gh api --method POST repos/Perdido7/DGT_Software/environments/production/deployment-branch-policies -f name=main
   ```

   Do not skip the reviewer: without one, `apply` runs without asking. On the Free, Pro and Team plans, required reviewers work only in public repositories.

2. Add six secrets to that environment. In the UI: **Settings → Environments → production → Add environment secret**.

   | Secret | Value |
   | --- | --- |
   | `AZURE_CLIENT_ID` | Bootstrap output `azure_client_id` |
   | `AZURE_TENANT_ID` | Bootstrap output `azure_tenant_id` |
   | `AZURE_SUBSCRIPTION_ID` | Bootstrap output `azure_subscription_id` |
   | `TF_STATE_STORAGE_ACCOUNT` | Bootstrap output `tf_state_storage_account` |
   | `ENTRA_CLIENT_ID` | Bootstrap output `entra_client_id` |
   | `BUDGET_EMAIL` | Your address for cost alerts |

   ```bash
   gh secret set AZURE_CLIENT_ID --repo Perdido7/DGT_Software --env production --body "$(terraform -chdir=infrastructure/terraform/bootstrap output -raw azure_client_id)"
   gh secret set AZURE_TENANT_ID --repo Perdido7/DGT_Software --env production --body "$(terraform -chdir=infrastructure/terraform/bootstrap output -raw azure_tenant_id)"
   gh secret set AZURE_SUBSCRIPTION_ID --repo Perdido7/DGT_Software --env production --body "$(terraform -chdir=infrastructure/terraform/bootstrap output -raw azure_subscription_id)"
   gh secret set TF_STATE_STORAGE_ACCOUNT --repo Perdido7/DGT_Software --env production --body "$(terraform -chdir=infrastructure/terraform/bootstrap output -raw tf_state_storage_account)"
   gh secret set ENTRA_CLIENT_ID --repo Perdido7/DGT_Software --env production --body "$(terraform -chdir=infrastructure/terraform/bootstrap output -raw entra_client_id)"
   gh secret set BUDGET_EMAIL --repo Perdido7/DGT_Software --env production --body "<your address>"
   ```

   None of them is a password. They are secrets so that GitHub hides them in the public logs, and environment secrets so that no pull request and no other branch can read them.

3. Add the variables. The first two belong to the repository, because the image is built before the environment is entered: **Settings → Secrets and variables → Actions → Variables → New repository variable**. The other two belong to the environment: **Settings → Environments → production → Add environment variable**.

   | Variable | Where | Value |
   | --- | --- | --- |
   | `SITE_URL` | Repository | Bootstrap output `site_url` |
   | `ANALYTICS` | Repository, optional | `off` builds a site that sends no usage events. Missing means on. |
   | `CUSTOM_DOMAIN` | Environment, optional | See [custom domain](#custom-domain) |
   | `CUSTOM_DOMAIN_VALIDATION` | Environment, optional | `CNAME` (default) or `HTTP` |

   ```bash
   gh variable set SITE_URL --repo Perdido7/DGT_Software --body "$(terraform -chdir=infrastructure/terraform/bootstrap output -raw site_url)"
   ```

All other settings are defaults in [`variables.tf`](../../infrastructure/terraform/platform/variables.tf). Change them there with a commit.

## 5a. Deploy with GitHub Actions

`deploy.yml` starts only by hand. It runs the complete CI, publishes exactly the image that passed and plans the change. With `apply` it then waits for you and carries out that plan.

1. Start **Actions → Deploy → Run workflow** with mode `plan`, or `gh workflow run deploy.yml --repo Perdido7/DGT_Software -f mode=plan`. Approve the job **Plan**, because it reads Azure.

2. The first run publishes the package and then fails with the message that it cannot be pulled. Make the package public: **your profile → Packages → dgt_software → Package settings → Change visibility**. The image contains only the published site and the compiled application; a private package would need a stored pull credential. Then choose **Re-run failed jobs**.

3. Read the plan in the log of the step `terraform plan`. The first one only adds resources.

4. Start the workflow with mode `apply`. To use the image of the first run again and skip CI, copy its digest from the summary into `image`. Approve **Plan**, read it, and approve **Apply** only if it is what you expect. This second approval applies that saved plan and nothing else.

5. Continue with [step 6](#6-first-sign-in). The smoke test has already run.

If **Apply** says that the plan is stale, somebody changed the state after the plan was made. Start a new run.

## 5b. Deploy from your own computer

This way needs no GitHub Actions. It also runs no CI, so run the [tests](local-development.md) first.

1. Build and publish the image. The password for `docker login` is a personal access token (classic) with the scope `write:packages`.

   ```bash
   docker build --platform linux/amd64 --provenance=false --build-arg "VITE_SITE_URL=<site_url>" --label "org.opencontainers.image.source=https://github.com/Perdido7/DGT_Software" --tag ghcr.io/perdido7/dgt_software:v1 .
   bash tests/integration/docker-smoke.sh ghcr.io/perdido7/dgt_software:v1
   docker login ghcr.io --username Perdido7
   docker push ghcr.io/perdido7/dgt_software:v1
   docker inspect --format "{{index .RepoDigests 0}}" ghcr.io/perdido7/dgt_software:v1
   ```

   The last command prints the image with its digest. Use a new tag for every version.

2. Make the package public: **your profile → Packages → dgt_software → Package settings → Change visibility**.

3. Copy `terraform.tfvars.example` in `infrastructure/terraform/platform` to `terraform.tfvars` and enter the image with its digest, `entra_client_id` and your address for alerts. Git ignores the file.

4. Plan, read, apply:

   ```bash
   terraform -chdir=infrastructure/terraform/platform init "-backend-config=storage_account_name=<tf_state_storage_account>"
   terraform -chdir=infrastructure/terraform/platform plan "-out=production.tfplan"
   terraform -chdir=infrastructure/terraform/platform apply production.tfplan
   rm infrastructure/terraform/platform/production.tfplan
   ```

5. Check the site. The last check can wait up to ten minutes, because new role assignments take time to work.

   ```bash
   bash infrastructure/scripts/smoke-test.sh <site_url>
   ```

If you move to GitHub Actions later, let the workflow write to the package that you created: **Package settings → Manage Actions access → Add repository**, role **Write**.

## 6. First sign-in

Open `<site_url>/admin/analytics` and sign in with the account that ran bootstrap. Accept the consent request; it needs an administrator of the tenant. Then open the public site in another browser and check that the visit is counted.

To add administrators, set `administrator_object_ids` in `terraform.tfvars` of the bootstrap stack, including your own ID, and [apply it again](maintenance.md#change-the-bootstrap-stack).

## Custom domain

This can be part of the first deployment or follow later.

1. Set `custom_domain` in `terraform.tfvars` of the bootstrap stack and apply it. This allows the sign-in on the new host. The output `dns` contains the values for step 2.

2. Create the DNS records:

   | Host | Records | Validation |
   | --- | --- | --- |
   | `www.example.com` | `CNAME www` → `cname_target`; `TXT asuid.www` → `txt_asuid` | `CNAME` |
   | `example.com` | `A @` → `a_record`; `TXT asuid` → `txt_asuid` | `HTTP` |

   The CNAME must point directly at the app, without a proxy. If the domain has CAA records, they must allow `digicert.com`. Both are [requirements of the managed certificate](https://learn.microsoft.com/en-us/azure/container-apps/custom-domains-managed-certificates).

3. Repeat [step 3](#3-set-the-address-of-the-site) with the new address, which is now `site_url`.

4. Set `CUSTOM_DOMAIN` and, for an apex domain, `CUSTOM_DOMAIN_VALIDATION=HTTP`. From your own computer, set `custom_domain` and `custom_domain_validation` in `terraform.tfvars` of the platform stack.

5. Deploy with a **new** image, because the address is part of it.

Keep the DNS records. The certificate renews only while they are correct.

To remove a domain, first run `az containerapp hostname delete --name ca-portfolio --resource-group rg-portfolio --hostname <host>`, then clear the settings and deploy. Terraform does not unbind the host itself.

## Rollback

Deploy the previous image again. Every run of the workflow prints the digest in its summary, and **Packages → dgt_software** lists all of them.

- **GitHub Actions:** mode `apply` with the old digest in `image`. CI and publishing are skipped.
- **Own computer:** set `container_image` in `terraform.tfvars` to the image with the old digest, then plan and apply as in 5b.

This returns the application, not the data or the infrastructure. For an infrastructure change, revert the commit and deploy. The table has no schema version: before releasing a change of its format, check that the previous image can read it.

## Teardown

Export the analytics first; deletion is final. `terraform destroy` refuses, because storage accounts are protected against accidental deletion. Delete the resource groups instead:

```bash
az group delete --name rg-portfolio
az group delete --name rg-portfolio-deployment
az ad app delete --id "<entra_client_id>"
```

The second group contains both states. Then delete the DNS records, the GitHub environment and, if it is no longer wanted, the package. Remove the `asuid` and CNAME records promptly: a CNAME that points at a deleted app can be taken over by somebody else.

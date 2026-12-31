# Local development

No Azure account is needed. Azurite replaces the storage account, and a local administrator replaces Entra ID.

## You need

- Node.js 24 or later
- .NET SDK 10 (the version is in `global.json`)
- Docker, only for the container

## First start

```bash
npm ci
npm run build -w src/frontend
```

Start the storage emulator in one terminal. The folder `.azurite` is git-ignored.

```bash
npx azurite@3.38.0 --silent --skipApiVersionCheck --location .azurite
```

Start the application in another one:

```bash
dotnet run --project src/backend/Portfolio.Api
```

Open <http://127.0.0.1:5187>. The dashboard is at `/admin/analytics`; it signs you in without a password. This mode exists only in the environments Development and Testing, and the application refuses to start with it anywhere else.

Without Azurite the pages still work, and analytics answers 503.

## Everyday work

| Task | Command |
| --- | --- |
| Frontend with hot reload, on <http://127.0.0.1:5287>; `/api` goes to the running backend | `npm run dev -w src/frontend` |
| Validate the content model after editing YAML | `npm run content` |
| Generate the CVs again, then check them | `npm run build -w cv && npm run validate -w cv` |
| Fill the local dashboard with 90 days of invented visits. **Deletes the local table first.** | `dotnet run --project src/backend/tools/Portfolio.Seed` |

The CV generator renders PDFs with Chromium: `npx playwright install chromium` once. The files in `cv/output` are committed, and the frontend build copies them into the site. After changing content, rebuild the CVs before the frontend.

## Tests

```bash
npm run lint -w src/frontend
npm run typecheck -w src/frontend
npm run test -w src/frontend
npm run test -w cv
dotnet test --solution Portfolio.slnx
npm run build -w src/frontend && npm test -w tests/e2e
```

The integration and end-to-end tests start their own Azurite and application on other ports, so running ones do not disturb them. The end-to-end tests use an installed Chrome; set `CHROME_CHANNEL=chromium` after `npx playwright install chromium` to use Playwright's own browser.

## Build settings

| Variable | Effect on `npm run build -w src/frontend` |
| --- | --- |
| `VITE_SITE_URL` | Public address for canonical URLs, link previews and `sitemap.xml`. Left out when empty. |
| `VITE_ANALYTICS` | `off` builds a site that sends no usage events. |

## The production image

```bash
docker compose up --build
```

This runs the image with Azurite on <http://127.0.0.1:5187>. Stop the backend first, because both use the same port.

To check an image the way CI does, without storage and sign-in:

```bash
docker build --tag portfolio-platform:local .
bash tests/integration/docker-smoke.sh portfolio-platform:local
```

## Infrastructure

Needs Terraform 1.17, [TFLint](https://github.com/terraform-linters/tflint) and [Trivy](https://trivy.dev). For each stack, `bootstrap` and `platform`:

```bash
terraform -chdir=infrastructure/terraform/platform init -backend=false
terraform -chdir=infrastructure/terraform/platform validate
terraform -chdir=infrastructure/terraform/platform test
```

For both together, in `infrastructure/terraform`:

```bash
terraform fmt -check -recursive
tflint --init
tflint --recursive --config "$PWD/.tflint.hcl"
trivy config --severity HIGH,CRITICAL .
```

The scripts of the deployment have their own tests. The second one runs in Windows PowerShell and in PowerShell 7:

```bash
bash tests/integration/deploy-scripts.sh
pwsh tests/integration/bootstrap.ps1
```

None of this needs an Azure account: the tests mock the providers and the Azure CLI. Whether Azure accepts the resources is known after a real `plan`; see [production.md](production.md).

## What differs from production

| | Local | Production |
| --- | --- | --- |
| Storage | Azurite with its published key | Azure Storage with a managed identity |
| Sign-in | Everybody is the administrator | Entra ID |
| Client address | Direct connection | Last entry of `X-Forwarded-For` |
| OpenAPI description | `/openapi/v1.json` | Not available |

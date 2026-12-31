# Portfolio platform of Dawid Jałoszyński

A bilingual portfolio (English and Polish) for a Senior Software Engineer, with CVs generated from the same data and privacy-friendly analytics. One ASP.NET Core application in one container serves everything and is designed to scale to zero on Azure Container Apps.

**Not deployed yet.** Before publishing, answer the questions in [MISSING_INFORMATION.md](MISSING_INFORMATION.md). What is finished and what was tested is in [PROJECT_STATUS.md](PROJECT_STATUS.md).

## What is inside

| Part | Address |
| --- | --- |
| Home page, one story: who I am today, my skills as leaves, the career as a growing tree, selected systems, how I work, contact | `/`, `/pl` |
| Every role in detail, areas of practice, education | `/experience`, `/pl/experience` |
| Lab: live 3D system model, architecture playground, technology map | `/lab`, `/pl/lab` |
| One-page summary for recruiters, without 3D | `/recruiter`, `/pl/recruiter` |
| CVs: Premium and ATS, in both languages, as PDF, DOCX and HTML | `/cv/...` |
| Private analytics dashboard, signed in with Microsoft Entra ID | `/admin/analytics` |
| Privacy notice | `/privacy`, `/pl/privacy` |

## Run it

You need Node.js 24 and the .NET SDK 10. No Azure account is needed.

```bash
npm ci
npm run build -w src/frontend
npx azurite@3.38.0 --silent --skipApiVersionCheck --location .azurite    # storage emulator, in its own terminal
dotnet run --project src/backend/Portfolio.Api                           # in another terminal
```

Open <http://127.0.0.1:5187>. The dashboard at `/admin/analytics` signs you in without a password; that works only in development. To fill it with sample visits, run `dotnet run --project src/backend/tools/Portfolio.Seed`, which **clears the local table first**.

With Docker: `docker compose up --build`. Hot reload, tests and build settings are in [local-development.md](docs/deployment/local-development.md).

## Change the content

All text lives in `content/`. It is checked against a strict schema, and both the pages and the CVs are built from it.

```bash
npm run content                                  # validate
npm run build -w cv && npm run validate -w cv    # generate and check the 12 CV files
npm run build -w src/frontend                    # rebuild the site
npm run photo -w content                         # cut the portrait again from the source CV
```

When the address of the site is known, set `contact.website` in `content/profile/profile.yaml` and run these commands. The link then appears in all CVs. While it is empty, the CVs say nothing about a website.

Original documents belong in `source-materials/`, which Git and Docker ignore.

## Repository

```text
content/           profile, experience, case studies, translations and their schema
cv/                CV generator, validator, generated files in cv/output
src/frontend/      React 19, TypeScript, Vite, Tailwind, shadcn/ui, React Three Fiber
src/backend/       .NET 10 Minimal API and a tool that creates sample data
infrastructure/    Terraform for Azure and Entra ID, setup and deployment scripts
tests/             unit, integration and end-to-end tests
docs/              architecture, decisions (ADR), deployment
.github/           CI, CodeQL, deployment, Dependabot
```

Interface texts are plain JSON in `content/translations`, one file per language. `{name}` marks a value, and an object with `one`, `few`, `many`, `other` marks a plural. A missing key, a different parameter or a missing plural form stops the build. How the browser loads them is in the [architecture overview](docs/architecture/overview.md#pages-and-texts).

The frontend follows atomic design:

| Layer in `src/frontend/src` | Contains | Example |
| --- | --- | --- |
| `components/atoms` | Single controls and shapes, including the shadcn/ui primitives | `button`, `iso-node` |
| `components/molecules` | A few atoms with one purpose, no page knowledge | `iso-board`, `cv-table` |
| `components/organisms` | Complete sections with state | `roadmap`, `playground`, `analytics-dashboard` |
| `components/templates` | Page frames | `site-layout`, `admin-layout` |
| `pages` | Routes that combine organisms | `home-page`, `lab-page` |

Simulations and calculations are in `lib/` and contain no React, so they are tested without a browser.

## Documentation

- [Architecture](docs/architecture/overview.md), [threat model](docs/architecture/threat-model.md), [privacy](docs/architecture/privacy.md), [event contract](docs/architecture/analytics-contract.md)
- [Decision records](docs/adr)
- [Production deployment](docs/deployment/production.md), [cost estimate](docs/deployment/cost-estimate.md), [maintenance](docs/deployment/maintenance.md)

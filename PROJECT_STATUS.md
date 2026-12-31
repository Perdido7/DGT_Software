# Project status

Last updated: 31 December 2026.

**State:** complete and tested locally. Not deployed. Nothing in Azure or Entra ID has been created. The code is on [GitHub](https://github.com/Perdido7/DGT_Software).

To continue work, read [README.md](README.md) for the commands, then "Pending" below.

## Completed

- [x] Source analysis: one content model in `content/`, with an evidence level for every technology
- [x] CVs: Premium with the portrait and ATS without it, English and Polish, in PDF, DOCX and HTML, with a generator and a validator
- [x] Website in two languages and two themes. The home page tells one story: today, the skills, the way here, selected projects, the way of working, contact
- [x] Skills as eight leaves. Every technology has a level, drawn as a twig with five leaflets and computed from the years in roles. An owl with glasses sits on the branch and blinks
- [x] Career roadmap as a tree that is drawn by code and grows while the visitor reads
- [x] Experience page with the timeline, filters and areas of practice, and a lab with the 3D system model, the architecture playground and the technology map
- [x] Translations in one JSON file per language, with typed keys and a language switch that does not reload the page
- [x] Recruiter page without 3D or animation
- [x] First-party analytics without cookies, with a protected dashboard, CSV export, monthly report and campaign links
- [x] ASP.NET Core API: Entra ID sign-in, admin policy, rate limits, security headers, health checks
- [x] Hardened container image and Docker Compose
- [x] Terraform for Azure and Entra ID, GitHub Actions for CI, CodeQL and automatic deployment, one script for the setup
- [x] Unit, integration, browser and accessibility tests
- [x] Architecture, threat model, privacy review, nine decision records, deployment, cost and maintenance documents

## Current

Nothing is in progress. The next step belongs to the owner.

## Pending

These steps need the owner's decision or account:

1. Answer questions 2, 4 and 5 in [MISSING_INFORMATION.md](MISSING_INFORMATION.md).
2. Run the setup script and add two secrets in GitHub, steps 1 and 2 in [production.md](docs/deployment/production.md). After that every push to `main` is deployed, so decide question 4 first.
3. After the first deployment, measure the cold start and compare the first bill with [cost-estimate.md](docs/deployment/cost-estimate.md).

## Decisions

The architecture decisions are in [docs/adr](docs/adr). Smaller ones that are easy to miss:

- **Levels come from years, with one set of thresholds** in `content/schema/levels.ts`. The owner said that .NET should be almost full and React in the middle, and the computed values agree. The only stated years are the two years of the AI tools. [MISSING_INFORMATION.md](MISSING_INFORMATION.md) has the table to confirm.
- **Technologies used only in this project are not among the skills,** because without a label they would look like commercial experience. They are on the technology map in the lab.
- **The CVs have no levels.** They list the technologies in words.
- **The AI tools have no role behind them.** The owner confirmed about two years of fluent use. No client project or result is claimed.
- **The tree is part of the prerendered page.** It is complete without JavaScript and with reduced motion. It adds about 21 KB to the compressed home page.
- **"Earlier" in the Premium CV is derived, not written.** A technology is current when a role that began in July 2020 or later names it (`recentSince` in `technologies.yaml`). That date starts the senior role at intive.
- **The eight values are reviewed.** The owner left them without changes on 30 December 2026.
- **C# is marked as commercial** although the CV names only .NET. Question 15 asks for confirmation.
- **Client names are shown.** The owner confirmed that they may be public. One switch hides them all.
- **The phone number stays out of the repository.** The photo is public since 30 December 2026, by the owner's decision.
- **Client diagrams are simplified illustrations** and are labelled so on the page.
- **The dashboard is in English only.** It has one user.
- **3D starts only on wide screens with a graphics card** and without a reduced-motion preference. Everyone else gets an SVG board and a technology list with the same functions. Adding `?force3d` to the address skips the graphics card check.

## Test results

Run on 30 December 2026 on a shared Linux machine without a GPU.

| Check | Result |
| --- | --- |
| .NET unit and integration tests | 231 passed |
| Frontend unit tests | 126 passed |
| CV validation and tests | 162 checks and 24 tests passed |
| Browser tests on desktop and phone sizes, including axe in both themes | 110 passed, 3 skipped on the phone because they need a mouse or a wide screen |
| Container image: build and smoke test | passed |
| Trivy scan of the image | no HIGH or CRITICAL findings |
| `npm audit`, NuGet audit | no known vulnerabilities |
| Terraform format, validation, TFLint, Trivy (HIGH and CRITICAL), actionlint, shellcheck | clean |
| Terraform tests with mocked providers | 16 passed |
| Deployment scripts: plan decisions with real Terraform plans, release of the image with a stub of the Azure CLI | 14 checks passed |
| Setup script: real Terraform and a real move of the state, with a stand-in for Azure | 35 checks passed |

### GitHub

First runs of the workflows, 30 December 2026.

| Commit | CI | CodeQL |
| --- | --- | --- |
| `e56847f`, first push | [all 7 jobs passed](https://github.com/Perdido7/DGT_Software/actions/runs/52790678705) | [all 3 jobs passed](https://github.com/Perdido7/DGT_Software/actions/runs/52790678494) |
| `c3ee575`, Terraform | [all 7 jobs passed](https://github.com/Perdido7/DGT_Software/actions/runs/52800489327) | [all 3 jobs passed](https://github.com/Perdido7/DGT_Software/actions/runs/52800489531) |

A passed CodeQL job means that the analysis ran, not that it found nothing. The findings are visible to the owner under **Security → Code scanning**.

### Lighthouse

Version 13.9.1, at least three runs per page against the local API without a container. "Before" is the build of commit `c5dfccd`, measured in turns with the new one.

| Page | Performance | Accessibility | Best practices | SEO | Blocking time on mobile, before | after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Home, mobile and desktop | 100 | 100 | 100 | 100 | 30–40 ms | 40 ms |
| Recruiter, mobile | 100 | 100 | 100 | 100 | 20–30 ms | 20–50 ms |

On mobile the largest element of the home page appears after 1.1 s in both builds, and nothing moves (layout shift 0). Two runs, one per build, gave no result because Lighthouse did not record the start of the page; the one of the new build was repeated. The blinking owl adds about 5 ms of work on the main thread in 27 seconds. `/experience` and `/lab` reached 100 in all four categories in the build of `b2ac236` and were not measured again.

An earlier run in the container on the same machine gave 69–81 for the home page on mobile, while other work used the processor. The old build reaches 100 in this comparison too, so the difference comes from the machine and not from the change. Repeat the measurement against the deployed site.

First visit of `/pl` on a phone, compressed: 436.4 KB before, 439.7 KB after. HTML went from 39.7 to 41.1 KB, JavaScript from 169.3 to 170.5 KB and CSS from 14.7 to 15.2 KB. Above about 43.8 KB of HTML the first view takes longer, because the page needs one more round trip. The texts of one language are one file of 18.0 KB; the other language is not loaded.

### Container

65 MB compressed, 210 MB on disk. From start to the first page: about 1.4 s without a CPU limit, 3.7 s with 0.25 CPU. This excludes the scheduling and the image download that an Azure cold start adds.

## Not tested

- Azure: deployment, managed identity, scaling, custom domain, real cold start, real cost
- Sign-in with a real Entra ID tenant. The OpenID Connect flow and the policy are covered by integration tests.
- The jobs of the Deploy workflow. It starts by itself after CI and skips outdated commits, but its first job waits for the approval that the environment `production` requires. The rest needs the connection to Azure.
- Terraform and the setup script against real Azure. The custom domain, the move of the state into a storage account and the first release of an image are the least certain parts.
- `docker compose up --build` exactly as written, because containers cannot reach each other on the test machine. The same images passed on a shared network.
- DOCX files in Microsoft Word. They were checked in LibreOffice.
- 3D on real graphics hardware, and any physical phone or Safari

## Known issues

- Crawlers wake the application. The cost estimate does not include them; it gives the upper limit instead.
- A visit is one load of the site, so a reload counts again. This is the price of not storing identifiers.
- Consent: Polish law has no exemption for audience measurement. See [privacy.md](docs/architecture/privacy.md) before launch.

## Missing information

The open questions are in [MISSING_INFORMATION.md](MISSING_INFORMATION.md).

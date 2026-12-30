# Project status

Last updated: 30 December 2026.

**State:** complete and tested locally. Not deployed. Nothing in Azure or Entra ID has been created. The code is on [GitHub](https://github.com/Perdido7/DGT_Software).

To continue work, read [README.md](README.md) for the commands, then "Pending" below.

## Completed

- [x] Source analysis: one content model in `content/`, with an evidence level for every technology
- [x] CVs: Premium with the portrait and ATS without it, English and Polish, in PDF, DOCX and HTML, with a generator and a validator
- [x] Website in two languages and two themes. The home page tells one story: today, the way here, selected projects, the way of working, contact
- [x] Career roadmap as a tree that is drawn by code and grows while the visitor reads
- [x] Experience page with the timeline, filters and areas of practice, and a lab with the 3D system model, the architecture playground and the technology map
- [x] Translations in one JSON file per language, with typed keys and a language switch that does not reload the page
- [x] Recruiter page without 3D or animation
- [x] First-party analytics without cookies, with a protected dashboard, CSV export, monthly report and campaign links
- [x] ASP.NET Core API: Entra ID sign-in, admin policy, rate limits, security headers, health checks
- [x] Hardened container image and Docker Compose
- [x] Terraform for Azure and Entra ID, GitHub Actions for CI, CodeQL and deployment
- [x] Unit, integration, browser and accessibility tests
- [x] Architecture, threat model, privacy review, eight decision records, deployment, cost and maintenance documents

## Current

Nothing is in progress. The next step belongs to the owner.

## Pending

These steps need the owner's decision or account:

1. Answer questions 2, 4 and 5 in [MISSING_INFORMATION.md](MISSING_INFORMATION.md). Question 5 contains the eight values on the roadmap.
2. Approve the deployment and follow [production.md](docs/deployment/production.md).
3. After the first deployment, measure the cold start and compare the first bill with [cost-estimate.md](docs/deployment/cost-estimate.md).

## Decisions

The architecture decisions are in [docs/adr](docs/adr). Smaller ones that are easy to miss:

- **AI tools are shown as declared experience.** The owner confirmed about two years of fluent use. No client project or result is claimed.
- **The tree is part of the prerendered page.** It is complete without JavaScript and with reduced motion. It adds about 21 KB to the compressed home page.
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
| .NET unit and integration tests | 225 passed |
| Frontend unit tests | 100 passed |
| CV validation and tests | 162 checks and 23 tests passed |
| Browser tests on desktop and phone sizes, including axe in both themes | 99 passed, 3 skipped on the phone because they need a mouse or a wide screen |
| Container image: build and smoke test | passed |
| Trivy scan of the image | no HIGH or CRITICAL findings |
| `npm audit`, NuGet audit | no known vulnerabilities |
| Terraform format, validation, TFLint, Trivy (HIGH and CRITICAL), actionlint, shellcheck | clean |
| Terraform tests with mocked providers | 13 passed |

### GitHub

First runs of the workflows, 30 December 2026.

| Commit | CI | CodeQL |
| --- | --- | --- |
| `e56847f`, first push | [all 7 jobs passed](https://github.com/Perdido7/DGT_Software/actions/runs/52790678705) | [all 3 jobs passed](https://github.com/Perdido7/DGT_Software/actions/runs/52790678494) |
| `c3ee575`, Terraform | [all 7 jobs passed](https://github.com/Perdido7/DGT_Software/actions/runs/52800489327) | [all 3 jobs passed](https://github.com/Perdido7/DGT_Software/actions/runs/52800489531) |

A passed CodeQL job means that the analysis ran, not that it found nothing. The findings are visible to the owner under **Security → Code scanning**.

### Lighthouse

Version 13.9.1, three runs per page against the local API without a container. "Before" is the build of commit `c3ee575`, measured in turns with the new one.

| Page | Performance | Accessibility | Best practices | SEO | Blocking time on mobile, before | after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Home, mobile and desktop | 100 | 100 | 100 | 100 | 60–70 ms | 30–40 ms |
| Recruiter, mobile and desktop | 100 | 100 | 100 | 100 | 40–50 ms | 30–40 ms |
| Experience, mobile | 100 | 100 | 100 | 100 | | 80–90 ms |
| Lab, mobile | 100 | 100 | 100 | 100 | | 40 ms |

An earlier run in the container on the same machine gave 69–81 for the home page on mobile, while other work used the processor. The old build reaches 100 in this comparison too, so the difference comes from the machine and not from the change. Repeat the measurement against the deployed site.

First visit of `/pl`, compressed: 490.0 KB before, 469.0 KB after. JavaScript fell from 257.9 to 191.0 KB. HTML grew from 25.8 to 42.7 KB, because the tree is in it. The texts of one language are one file of 20.4 KB; the other language is not loaded.

### Container

65 MB compressed, 210 MB on disk. From start to the first page: about 1.4 s without a CPU limit, 3.7 s with 0.25 CPU. This excludes the scheduling and the image download that an Azure cold start adds.

## Not tested

- Azure: deployment, managed identity, scaling, custom domain, real cold start, real cost
- Sign-in with a real Entra ID tenant. The OpenID Connect flow and the policy are covered by integration tests.
- The Deploy workflow. `deploy.yml` has never run; it has only been checked with actionlint.
- Terraform against real Azure. Even `plan` needs a login, so only the code itself was checked. The custom domain and the first move of the state are the least certain parts.
- `docker compose up --build` exactly as written, because containers cannot reach each other on the test machine. The same images passed on a shared network.
- DOCX files in Microsoft Word. They were checked in LibreOffice.
- 3D on real graphics hardware, and any physical phone or Safari

## Known issues

- Crawlers wake the application. The cost estimate does not include them; it gives the upper limit instead.
- A visit is one load of the site, so a reload counts again. This is the price of not storing identifiers.
- Consent: Polish law has no exemption for audience measurement. See [privacy.md](docs/architecture/privacy.md) before launch.

## Missing information

16 open questions are in [MISSING_INFORMATION.md](MISSING_INFORMATION.md), together with the eight values of the roadmap that wait for confirmation.

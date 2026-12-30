# Project status

Last updated: 30 December 2026.

**State:** complete and tested locally. Not deployed. Nothing in Azure or Entra ID has been created. The code is on [GitHub](https://github.com/Perdido7/DGT_Software).

To continue work, read [README.md](README.md) for the commands, then "Pending" below.

## Completed

- [x] Source analysis: one content model in `content/`, with an evidence level for every technology
- [x] CVs: Premium and ATS, English and Polish, in PDF, DOCX and HTML, with a generator and a validator
- [x] Website in two languages and two themes: 3D system model, About, experience timeline, five case studies, architecture playground, technology map, practice sections, contact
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

1. Answer questions 2 to 5 in [MISSING_INFORMATION.md](MISSING_INFORMATION.md).
2. Approve the deployment and follow [production.md](docs/deployment/production.md).
3. After the first deployment, measure the cold start and compare the first bill with [cost-estimate.md](docs/deployment/cost-estimate.md).

## Decisions

The architecture decisions are in [docs/adr](docs/adr). Smaller ones that are easy to miss:

- **AI is shown as an interest and a direction.** The CV has no AI project, so the site claims none.
- **C# is marked as commercial** although the CV names only .NET. Question 15 asks for confirmation.
- **Client names are shown.** The owner confirmed that they may be public. One switch hides them all.
- **The phone number and the photo stay out of the repository.**
- **Client diagrams are simplified illustrations** and are labelled so on the page.
- **The dashboard is in English only.** It has one user.
- **3D starts only on wide screens with a graphics card** and without a reduced-motion preference. Everyone else gets an SVG board and a technology list with the same functions. Adding `?force3d` to the address skips the graphics card check.

## Test results

Run on 30 December 2026 on a shared Linux machine without a GPU.

| Check | Result |
| --- | --- |
| .NET unit and integration tests | 223 passed (131 and 92) |
| Frontend unit tests | 77 passed |
| CV validation and tests | 152 checks and 21 tests passed |
| Browser tests on desktop and phone sizes, including axe in both themes | 67 passed |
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

Local production container. The performance score varies strongly between runs on this machine.

| Page | Performance | Accessibility | Best practices | SEO |
| --- | --- | ---: | ---: | ---: |
| Home, desktop | 76–99 | 100 | 96 | 100 |
| Recruiter, desktop | 80–100 | 100 | 96 | 100 |
| Home, mobile | 69–81 | 100 | 96 | 100 |
| Recruiter, mobile | 69–90 | 100 | 96 | 100 |

**The goal of more than 90 for mobile performance is not reached here.** The page is painted early (1.2–1.7 s on mobile) and does not shift; JavaScript blocking time costs the points. Repeat the measurement against the deployed site, because this machine is slow. Best practices lost points only because storage was switched off in this run and the event endpoint answered 503.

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

- Mobile performance, see Lighthouse above.
- Crawlers wake the application. The cost estimate does not include them; it gives the upper limit instead.
- A visit is one load of the site, so a reload counts again. This is the price of not storing identifiers.
- Consent: Polish law has no exemption for audience measurement. See [privacy.md](docs/architecture/privacy.md) before launch.

## Missing information

17 open questions are in [MISSING_INFORMATION.md](MISSING_INFORMATION.md).

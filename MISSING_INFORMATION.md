# Missing information

What the source CV does not say, or says unclearly. Nothing here was filled in by guessing: each gap is either left out of the site and the CVs, or shown the way the last column says.

After an answer, edit the YAML file in the table and run `npm run content && npm run build -w cv && npm run build -w src/frontend`.

## Needed before publishing

| # | Question | Where to change it | Until then |
| --- | --- | --- | --- |
| 1 | Answered on 30 December 2026: the owner confirmed that the client names may be public. | `publication.discloseClientNames` in `content/profile/profile.yaml` | Names are shown. `false` replaces all of them with general descriptions. |
| 2 | Is the LinkedIn address `linkedin.com/in/dawidjaloszynski` correct? The PDF breaks it across two lines. | `contact.linkedin` in `profile.yaml` | The joined address is used. |
| 3 | What is the address of the site? It is known after the Terraform bootstrap, as the output `site_url`. | `contact.website` in `profile.yaml` for the CVs, `VITE_SITE_URL` at build time for the site; both are step 3 in [production.md](docs/deployment/production.md) | The CVs have no website link. The site has no canonical URLs, link previews or sitemap. |
| 4 | Do you accept launching analytics without a consent banner? Polish law has no exemption for audience measurement. | [privacy.md](docs/architecture/privacy.md); `VITE_ANALYTICS=off` builds the site without it | Built in and switched on. Nothing is deployed. |
| 5 | Do the statements written in your voice sound like you? The eight values are done: you reviewed them on 30 December 2026. | See "Statements written in your voice" below | Published as drafts. |

## Gaps in the career history

| # | Question | Where to change it | Until then |
| --- | --- | --- | --- |
| 6 | What have you done since March 2026, when the last role ends? | `content/experience/` | The history ends in March 2026. |
| 7 | When are you available, and at what rate or in what form? | `availability` in `profile.yaml` | Not mentioned. Only "B2B contract" is shown. |
| 8 | Answered on 30 December 2026: `github.com/Perdido7`, with this repository. | `contact.github` and `contact.repository` in `profile.yaml` | Both links are on the site and in every CV. |
| 9 | Which projects in the 2020–2024 intive role ran when? | `content/experience/` | Projects are listed without dates. |
| 10 | Are there measurable results you may publish: traffic, latency, savings, deployment frequency? | `achievements` in the role | The only number is about 90% test coverage, from the CV. |
| 11 | Who organised the web application security course of May 2019? | `content/profile/profile.yaml` | Listed without a provider. |
| 12 | Do you hold any certificates? | `content/profile/profile.yaml` | Nothing is shown. The site lists education and the course only. |
| 13 | Besides English B2, should Polish be listed as native? | `languages` in `profile.yaml` | Polish has no level. |

## Technologies

| # | Question | Until then |
| --- | --- | --- |
| 14 | In which role did you use AWS, or for how many years? It is listed without a role. | Shown at the lowest level. |
| 15 | C# is never named in the CV, only .NET and ASP.NET. | Marked commercial, because .NET backend work implies it. Please confirm. |
| 16 | Have you used PostgreSQL, Redis, Helm, Docker, TypeScript, message brokers or monitoring tools commercially? | None is claimed as commercial experience. TypeScript and Docker are used in this project, so they appear only on the technology map in the lab, not among the skills. Running AI tools in containers is stated in your words, without naming a container tool. |
| 17 | The CV writes ".NET Standard (web version)". Did it mean ASP.NET? | Written as .NET. |
| 18 | Answered on 30 December 2026: about two years of fluent work with AI tools, including Cursor, GitHub Copilot and Claude. Still open: is there a client or a project where you used them that you may name? | The tools are shown at level 2, from these two years. No client, project or number is given. |
| 19 | Have you used SQL Server, Dynamics 365, Quadient Inspire, Angular or Polymer after July 2020? The CV names them only in older roles. | The years stop in July 2020. The Premium CV lists these technologies as earlier ones; the date is `recentSince`. |
| 20 | Are the levels in the table below right? | The site shows them as computed. |

Each answer is a change of one line:

- **A role used the technology:** add its id to `technologies` of the role in `content/experience/`. If the technology is marked `declared` or `this-site`, change its `evidence` to `commercial` in `content/profile/technologies.yaml`.
- **You know the years, but no role names it:** in `technologies.yaml` set `evidence: declared, stated: { years: 3, source: "owner, date" }`.
- **The computed years are wrong:** add only `stated`. It replaces the computed value.

### Years and levels, please confirm

The skills section shows a level as a twig with up to five leaflets. The build adds up the time in the roles that name a technology. An overlap counts once and a gap does not count. The result is an **upper bound**: a role of four years that names a technology does not prove four years with it.

| Level | 1 | 2 | 3 | 4 | 5 |
| --- | --- | --- | --- | --- | --- |
| Years | under 1 | from 1 | from 3 | from 7 | from 10 |

| Technology | Years | Level |
| --- | ---: | ---: |
| .NET, C# | 9.7 | 4 |
| JavaScript | 9.5 | 4 |
| CSS / Sass / LESS | 8.3 | 4 |
| REST | 7.8 | 4 |
| Jenkins | 6.5 | 3 |
| ASP.NET MVC | 6.2 | 3 |
| React, GitHub Actions | 5.4 | 3 |
| Python 3, Java 11, Next.js, Gatsby, Terraform, GraphQL, Contentful | 4.3 | 3 |
| ASP.NET Core | 3.3 | 3 |
| Angular, Polymer 2, SQL Server | 2.2 | 2 |
| WCF, SOAP | 2.1 | 2 |
| Cursor, GitHub Copilot, Claude | 2, as you said | 2 |
| Quadient Inspire | 1.8 | 2 |
| Microsoft Azure | 1.3 | 2 |
| Dynamics 365 | 1.2 | 2 |
| Google Cloud, Kubernetes, Stryker | 1.1 | 2 |
| Webhooks, Intelledox SmartIQ, Okta | 0.3 | 1 |
| AWS | no role | 1 |

Look first at **Azure, Google Cloud and Kubernetes**. The opening text presents them as main skills, and the roles give them only level 2.

Ways of working, such as microservices or unit testing, are listed without a level.

## Values on the roadmap, reviewed

Each stage of the tree carries one value. The owner reviewed all eight on 30 December 2026 and left them without changes. They are in `content/profile/roadmap.yaml`, field `value`.

| Stage | Polish | English | What it is based on |
| --- | --- | --- | --- |
| `education` | **Wiedzieć, co jest pod spodem.** Sprzęt poznałem wcześniej niż oprogramowanie. Do dziś lubię rozumieć warstwę pod tą, na której pracuję. | **Know what is underneath.** I learned about hardware before software. I still like to understand the layer below the one I work on. | Two degrees in this order. The dates overlap with the first job. |
| `first-job` | **Zaczynać od problemu klienta.** Zaczynałem jako konsultant, więc najpierw pytałem, czego potrzebuje klient, a dopiero potem wybierałem, jak to zbudować. | **Start from the client's problem.** I started out as a consultant, so I asked what the client needed before I chose how to build it. | Consulting and technical advice for financial companies. |
| `factories` | **Odpowiadać także za to, co po kodzie.** Pisałem kod i pilnowałem jego wydania. Od tamtej pory commit nie jest dla mnie końcem pracy. | **Stay responsible after the code is written.** I wrote the code and oversaw its release. Since then, a commit has never felt like the end of the job. | Architecture of the applications and supervision of releases. |
| `intive-growth` | **Dzielić się wiedzą.** Zacząłem wspierać mniej doświadczonych programistów i pomagać testerom znajdować w kodzie przyczynę błędu. | **Share what you know.** I started mentoring less experienced developers and helping testers find the cause of a bug in the code. | Mentoring and support for testers. |
| `intive-senior` | **Zapisywać decyzje.** Zespoły produktowe pracowały w USA i Indiach, więc rozwiązania przygotowywałem jako notatki techniczne. Jasna notatka działa w każdej strefie czasowej. | **Write decisions down.** The product teams were in the USA and India, so I prepared solutions as written notes. A clear note works in every time zone. | Technical notes for product teams in the USA and India. |
| `migration` | **Zmieniać bez zakłóceń.** Procesy klienta musiały działać dalej, więc wdrożenie zaplanowałem równie starannie jak kod. | **Change without disruption.** The client's processes had to keep working, so I planned the rollout as carefully as the code. | Planned and coordinated the final deployment, keeping disruption to a minimum. |
| `clusters` | **Sprawdzać, nie zakładać.** Pokrycie testami wynosiło około 90%. Testy mutacyjne pokazywały, czy te testy zauważą błąd. | **Check, do not assume.** Test coverage was about 90%. Mutation testing showed whether those tests would notice a mistake. | About 90% coverage, checked with Stryker mutation testing. |
| `today` | **Korzystać z nowych narzędzi, zachować kontrolę.** Buduję kontekst, pilnuję zużycia tokenów i uruchamiam narzędzia w kontenerach, które ograniczają ich dostęp. | **Use new tools, keep control.** I build the context, watch the token use and run the tools in containers that limit what they can reach. | Your message of 30 December 2026. |

The titles and descriptions of the stages in the same file retell your CV and need only a quick look.

## Statements written in your voice

These texts are drafted from your CV and closing notes. The facts are yours, the wording is not. Read them before publishing:

- `content/profile/practice.yaml`: opening text, teams and interests, principles, decisions, areas of practice, AI
- `content/profile/profile.yaml`: value proposition and summary
- `content/projects/*.yaml`: case studies. Trade-off sections are general commentary, and the diagrams of client projects are simplified illustrations; the page labels both. They are not the real architecture of a client.

Two claims come directly from the source CV and are worth a second look, because an interviewer will ask about them: "over 10 years of experience" and the migration of legacy systems.

## Normalised spelling

Intelledox, Aon, SmartIQ and Okta were spelled in more than one way in the CV. One spelling is used everywhere.

## Kept out on purpose

The phone number stays in the git-ignored `source-materials/`. For a CV with a phone number run `CV_PHONE="+48 ..." npm run build -w cv`; the files go to the git-ignored `cv/output/private/`. The e-mail address and, since 30 December 2026, the photo are public on the site, in the CVs and in this repository.

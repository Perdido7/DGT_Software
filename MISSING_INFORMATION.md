# Missing information

What the source CV does not say, or says unclearly. Nothing here was filled in by guessing: each gap is either left out of the site and the CVs, or shown the way the last column says.

After an answer, edit the YAML file in the table and run `npm run content && npm run build -w cv && npm run build -w src/frontend`.

## Needed before publishing

| # | Question | Where to change it | Until then |
| --- | --- | --- | --- |
| 1 | May the client names Hitachi, Aon, BlackBerry, MARS and RL360 be public? Check your contracts. | `publication.discloseClientNames` in `content/profile/profile.yaml` | Names are shown, as in the source CV. `false` replaces all of them with general descriptions. |
| 2 | Is the LinkedIn address `linkedin.com/in/dawidjaloszynski` correct? The PDF breaks it across two lines. | `contact.linkedin` in `profile.yaml` | The joined address is used. |
| 3 | What is the domain of the site? | `VITE_SITE_URL` at build time, see [production.md](docs/deployment/production.md) | No canonical URLs, link previews or sitemap. |
| 4 | Do you accept launching analytics without a consent banner? Polish law has no exemption for audience measurement. | [privacy.md](docs/architecture/privacy.md); `VITE_ANALYTICS=off` builds the site without it | Built in and switched on. Nothing is deployed. |
| 5 | Do the statements written in your voice sound like you? | See the list below | Published as drafts. |

## Gaps in the career history

| # | Question | Where to change it | Until then |
| --- | --- | --- | --- |
| 6 | What have you done since March 2026, when the last role ends? | `content/experience/` | The history ends in March 2026. |
| 7 | When are you available, and at what rate or in what form? | `availability` in `profile.yaml` | Not mentioned. Only "B2B contract" is shown. |
| 8 | What is your GitHub address? | `contact.github` in `profile.yaml` | No GitHub link. |
| 9 | Which projects in the 2020–2024 intive role ran when? | `content/experience/` | Projects are listed without dates. |
| 10 | Are there measurable results you may publish: traffic, latency, savings, deployment frequency? | `achievements` in the role | The only number is about 90% test coverage, from the CV. |
| 11 | Who organised the web application security course of May 2019? | `content/profile/profile.yaml` | Listed without a provider. |
| 12 | Do you hold any certificates? | `content/profile/profile.yaml` | Nothing is shown. The site lists education and the course only. |
| 13 | Besides English B2, should Polish be listed as native? | `languages` in `profile.yaml` | Polish has no level. |

## Technologies

| # | Question | Until then |
| --- | --- | --- |
| 14 | In which role did you use AWS? It is listed without one. | Marked "declared", not "commercial". |
| 15 | C# is never named in the CV, only .NET and ASP.NET. | Marked commercial, because .NET backend work implies it. Please confirm. |
| 16 | Have you used PostgreSQL, Redis, Helm, Docker, TypeScript, message brokers or monitoring tools commercially? | None is claimed as commercial experience. TypeScript and Docker appear only as technologies of this site. |
| 17 | The CV writes ".NET Standard (web version)". Did it mean ASP.NET? | Written as .NET. |
| 18 | "AI Integration" is in your headline, but the CV contains no AI project. Is there one? | The site says openly that it is a direction, not commercial experience. |

Change these in `content/profile/technologies.yaml`.

## Statements written in your voice

These texts are drafted from your CV and closing notes. The facts are yours, the wording is not. Read them before publishing:

- `content/profile/practice.yaml`: About, principles, leadership, decisions, security, AI
- `content/profile/profile.yaml`: value proposition and summary
- `content/projects/*.yaml`: case studies. Trade-off sections are general commentary, and the diagrams of client projects are simplified illustrations; the page labels both. They are not the real architecture of a client.

Two claims come directly from the source CV and are worth a second look, because an interviewer will ask about them: "over 10 years of experience" and the migration of legacy systems.

## Normalised spelling

Intelledox, Aon, SmartIQ and Okta were spelled in more than one way in the CV. One spelling is used everywhere.

## Kept out on purpose

The phone number and the photo stay in the git-ignored `source-materials/`. For a CV with a phone number run `CV_PHONE="+48 ..." npm run build -w cv`; the files go to the git-ignored `cv/output/private/`. The e-mail address is public on the site, in the CVs and in this repository.

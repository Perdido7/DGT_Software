# Privacy of the analytics

This is an engineer's reasoning, not legal advice. The owner of the site is the controller and has to confirm it before launch. Sources were read on 30 December 2026.

## What happens to data

| Data | Where | Kept |
| --- | --- | --- |
| Event: type, page, language, target, campaign labels from the link, host name of the referring site, server time, random event id | `Analytics` table | 90 days |
| Daily counters | `Analytics` table | 730 days |
| IP address | Memory of the rate limiter; processed by the Azure ingress to deliver the page | Until the limiter forgets an idle client. The application never stores or logs it. |
| User-Agent | Compared with a list of bots | Only during the request |
| Colour theme, if changed | `localStorage` of the browser | Until the visitor removes it. Never sent. |
| Admin session cookie | Browser of the administrator | 8 hours |

The event id is created for one event and not saved in the browser, so it cannot connect two events. Nothing else links the events of one visit either. The page removes the campaign labels from the address bar after reading them. It sends nothing when the browser signals Do Not Track or Global Privacy Control (`src/frontend/src/lib/analytics.ts`).

Small numbers can still point to a person. If a campaign link is sent to one company, a counter for that campaign says something about that company. The dashboard cannot tell who opened the link, but campaign names should not contain names of people.

## GDPR

An IP address can be personal data, so delivering the page and limiting abuse is processing. The basis is legitimate interest, [Article 6(1)(f)](https://eur-lex.europa.eu/eli/reg/2016/679/oj): running and protecting the site.

The stored events are designed to be anonymous: no address, no identifier, no exact referrer. If one of them could be linked to a person after all, the same basis would apply, for the interest in knowing which channels work. The visitor can object with the browser signals above.

## ePrivacy: the open question

[Article 5(3) of Directive 2002/58/EC](https://eur-lex.europa.eu/eli/dir/2002/58/oj) is separate from the GDPR and also covers data that is not personal. It requires consent for storing information, or gaining access to information, on a visitor's device. The exceptions are transmission and a service the visitor explicitly requested. Poland implements it in Article 399 of the [Electronic Communications Law](https://eli.gov.pl/eli/DU/2024/1221) (Prawo komunikacji elektronicznej, in force since 10 November 2024).

Not using cookies does not settle the matter. The [EDPB Guidelines 2/2023](https://www.edpb.europa.eu/system/files/documents/2024-10/edpb_guidelines_202302_technical_scope_art_53_eprivacydirective_v2_en_0.pdf) read "gaining access" broadly:

- A script that tells the browser to send information to a server can be access (paragraph 33).
- Links with tracking parameters are discussed as a covered case (paragraphs 49 to 51).
- Information produced on the device and then sent to a server can be covered (paragraph 53).

Our script reads the page address and the referrer and sends them. On this reading it is **probably within the scope** of Article 5(3), and audience measurement is not clearly a service that the visitor requested. The guidelines define the scope and do not discuss the exceptions.

Other positions do not close the gap:

- France: the CNIL [exempts strictly limited first-party measurement](https://www.cnil.fr/fr/cookies-solutions-pour-les-outils-de-mesure-daudience). That applies in France, and measuring acquisition channels goes beyond it.
- Poland: Article 399 has no exemption for measurement. A [Polish law firm's commentary](https://techlaw.pl/zgoda-na-cookies-baner-pke-rodo/) says that the safe assumption is that analytics needs consent, even when it is self-hosted. It calls the opposite view an argument for a dispute, not a basis for launching without risk.
- European Union: the Digital Omnibus proposal of November 2025 contains an exemption for aggregated measurement. It has not been adopted.

## Why no banner is planned

This is a proposal that the owner has to accept before launch. It leaves a residual legal risk. The reasons for it:

1. No information is stored on the device and no identifier is read, so the harm that Article 5(3) addresses, following a person, cannot occur.
2. The data is minimal, first-party, not shared, and limited in time.
3. The visitor is informed on the privacy page, and browser signals are respected.
4. A banner would ask every visitor to decide about a measurement that does not identify them.

This is a position, not a certainty. Reasons 1 to 4 describe a low risk of harm; they are not an exemption in the law.

**The option without this risk** is to count on the server from requests that arrive anyway: page, CV file and `Referer` header. It would lose section views, playground use, contact clicks and navigation inside the page. Whether campaign labels in the link would still be covered is unclear. A build with `VITE_ANALYTICS=off` launches the site without any measurement until the question is settled. Another option is to ask for consent and accept that most visits are not counted.

## What would change the decision

- Advice from a lawyer, or guidance from UKE (which enforces Article 399) or UODO, that consent is needed: disable the client or ask first.
- Any identifier, cookie, fingerprint, session replay or third-party script: consent is required without further discussion.
- Adoption of the Digital Omnibus: compare its conditions with this design.
- Joining events with application records, for example "campaign 7 is company X": the events become personal data.

## To confirm before launch

- [ ] The position on Article 5(3) above.
- [ ] The privacy page (`content/translations/en.json` and `pl.json`) matches this document.
- [ ] Microsoft's [data protection addendum](https://www.microsoft.com/licensing/docs/view/Microsoft-Products-and-Services-Data-Protection-Addendum-DPA) covers the subscription used.

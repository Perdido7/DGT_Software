# 0006. Balancing performance and privacy

Status: accepted, December 2026

## Context

Three aims compete. The pages should open quickly. The site should run at almost no cost, which means that it sleeps. Visitors should not be observed more than necessary, while the owner still wants numbers. Common tools for speed and insight, such as a CDN with its own analytics, hosted fonts or real-user monitoring, send visitor data to more parties.

## Options

1. **Speed first:** a global CDN, hosted fonts and real-user monitoring.
2. **Privacy first:** no scripts beyond the page itself and no measurement.
3. **Same origin only:** everything comes from the application, and measurement is limited to anonymous counts.

## Decision

Option 3, with these rules:

| Topic | Rule |
| --- | --- |
| Third parties | None. Fonts, scripts and CVs come from the same origin. The content security policy enforces it. |
| First view | Prerendered HTML that does not wait for JavaScript, storage or sign-in. |
| Heavy features | Loaded only on the pages and at the moment they are needed. |
| Caching | Hashed files are cached for a year. HTML is revalidated on each visit. |
| Events | Sent with `sendBeacon` in small batches. The page never waits for an answer. |
| Sleep | The app scales to zero. The first visitor pays with a cold start. |

Performance is checked before a release, not measured on visitors.

## Consequences

- A public page contacts one host. This is good for privacy, and saves connections.
- **Negative:** visitors far from Poland wait longer than with a CDN.
- **Negative:** nobody sees a slow page in the field. A regression on a device that was not tested stays unknown.
- **Negative:** the first visit after idle time is the slowest one, and it may be the important one.

## Revisit when

- people outside Europe become an important audience: put a CDN in front, and update the privacy notice, the forwarded-header configuration and the threat model;
- the cold start is noticed in practice: see [0002](0002-azure-container-apps.md).

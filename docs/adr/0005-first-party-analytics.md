# 0005. First-party analytics

Status: accepted, December 2026

## Context

The owner wants to know which channel or application leads to visits, CV downloads and contact. Visitors should not be tracked for that.

## Options

1. **No analytics.** The simplest and most private option. Leaves the question open.
2. **Google Analytics.** Free and complete. Sends data to a third party, uses cookies and needs a consent banner.
3. **A privacy-focused hosted service**, such as Plausible. Little work, a monthly fee, and a third party in the page.
4. **A self-hosted product**, such as Umami. No third party, but a second application and a database to run and patch.
5. **A small module of our own.**

## Decision

Option 5. The browser sends a short list of known events to the same origin, without a cookie or an identifier. The server keeps raw events for 90 days and daily counters for two years. The rules are in the [contract](../architecture/analytics-contract.md).

A product would normally be the better answer, because analytics is not what this site is about. Two things tip the balance: the need is small and fixed, and the module is also a working example of idempotent writes, validation and access control that can be discussed in an interview.

## Consequences

- No third-party script, no processor besides the hosting provider, and no extra service.
- The definitions of a visit and of a download are known exactly.
- **Negative:** we own the code, its security and its bugs.
- **Negative:** it cannot show unique or returning visitors, paths through the site, countries or devices.
- **Negative:** bots that imitate a browser are counted, and visitors with script blockers are not.
- **Negative:** building it does not remove the legal question about consent. See [privacy.md](../architecture/privacy.md).

## Revisit when

- the dashboard needs a third request for a feature that a product already has;
- legal advice requires consent: then compare again with option 1.

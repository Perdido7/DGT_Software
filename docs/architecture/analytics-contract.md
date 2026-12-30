# Analytics contract

Shared contract between `src/frontend` and `src/backend`. All JSON is camelCase. All dates are UTC.

## Vocabulary

| Term | Definition |
| --- | --- |
| Page view | A public route was displayed, including client-side navigation. |
| Visit | One document load of the site (`visit: true` on its first page view). A reload is a new visit. It is **not** a unique visitor and **not** a correlated session. |
| Interaction | Any event other than `page_view` and `section_view`. |

## `POST /api/analytics/events`

Sent with `navigator.sendBeacon` (`Content-Type: application/json`), fallback `fetch(..., { keepalive: true })`.

```json
{
  "events": [
    {
      "id": "0b1f0a53-4b0e-4b43-9c1a-1c1c9a6b8f10",
      "type": "page_view",
      "path": "/recruiter",
      "lang": "en",
      "visit": true,
      "target": null,
      "source": "linkedin",
      "medium": "profile",
      "campaign": "application-001",
      "referrer": "www.linkedin.com"
    }
  ]
}
```

- Body limit 8 KB, 1 to 20 events.
- `id`: random UUID per event, used only for deduplication.
- `type` and its allowed `target`:

| type | target |
| --- | --- |
| `page_view` | must be null |
| `section_view` | home page: `hero`, `skills`, `roadmap`, `work`, `practice`, `contact`; `/experience`: `experience`, `areas`; `/lab`: `model`, `playground`, `technology` |
| `cv_download` | `{premium\|ats}-{en\|pl}-{pdf\|docx\|html}` |
| `contact_click` | `email` |
| `link_click` | `linkedin`, `github`, `repository` |
| `playground_interaction` | `event-driven`, `circuit-breaker`, `cache-aside`, `autoscaling`, `gateway-routing` |
| `graph_interaction` | must be null |

- `path` allowlist (language prefix removed by the client, language goes to `lang`): `/`, `/experience`, `/lab`, `/recruiter`, `/privacy`, `/work/smartiq-migration`, `/work/retail-planogram`, `/work/mach-commerce`, `/work/endpoint-security`, `/work/this-platform`. The server keeps this list in configuration.
- `lang`: `en` or `pl`.
- `source`, `medium`, `campaign`: optional, lower-cased, `^[a-z0-9][a-z0-9_-]{0,39}$`. An invalid value is dropped (the event is kept). Attribution is kept in memory by the page and repeated on every event of that visit.
- `referrer`: optional host name only. The server lower-cases it, strips `www.`, validates it as a DNS name and drops anything else. Never a URL.
- The server sets the timestamp.

Responses: `202` stored or recognised as duplicate or bot; `400` malformed; `413` too large; `415` wrong content type; `403` cross-site (`Sec-Fetch-Site` present and not `same-origin`/`none`); `429` rate limited; `503` storage unavailable. The client ignores every response.

## Admin API

Every `/api/admin/*` route requires the `AnalyticsAdmin` policy. Unauthenticated: `401`. Authenticated without the policy: `403`. Never a redirect on `/api/*`.

Common query: `from`, `to` as `YYYY-MM-DD`, inclusive, UTC, default the last 30 days, maximum 400 days, otherwise `400` problem details.

### `GET /api/admin/me`

`{ "name": "…", "authMode": "entra" | "development" }`

### `GET /api/admin/analytics/summary?from&to`

```json
{
  "from": "2026-12-01", "to": "2026-12-30",
  "totals": {
    "visits": 0, "pageViews": 0, "interactions": 0, "landingViews": 0, "recruiterViews": 0,
    "cvDownloads": 0, "contactClicks": 0, "linkClicks": 0, "playgroundInteractions": 0
  },
  "previous": { "...": "same shape, for the equally long period before `from`" },
  "quick": { "today": 0, "last7Days": 0, "last30Days": 0 },
  "pages": [{ "key": "/", "count": 0 }],
  "sections": [{ "key": "roadmap", "count": 0 }],
  "cvDownloads": [{ "key": "premium-en-pdf", "count": 0 }],
  "contacts": [{ "key": "email", "count": 0 }, { "key": "linkedin", "count": 0 }],
  "playground": [{ "key": "event-driven", "count": 0 }],
  "languages": [{ "key": "en", "count": 0 }],
  "funnel": [
    { "step": "landing", "count": 0 }, { "step": "roadmap", "count": 0 },
    { "step": "cv_download", "count": 0 }, { "step": "contact", "count": 0 }
  ]
}
```

`quick` counts visits and ignores `from`/`to`. Lists are sorted by count, descending. The funnel is approximate: it compares independent counters and does not follow one visitor.

### `GET /api/admin/analytics/timeline?from&to&interval=day|week|month`

`{ "interval": "day", "points": [{ "date": "2026-12-01", "visits": 0, "pageViews": 0, "interactions": 0 }] }`, gaps filled with zeros. A week starts on Monday.

### `GET /api/admin/analytics/sources?from&to`

`{ "sources": Row[], "mediums": Row[], "referrers": Row[] }` where `Row = { "key", "visits", "cvDownloads", "contactClicks" }`. Visits without a source or referrer appear as `direct`.

### `GET /api/admin/analytics/campaigns?from&to`

`{ "campaigns": Row[] }`

### `GET /api/admin/analytics/export?from&to`

`text/csv` attachment with columns `date,dimension,key,count`. Values that a spreadsheet could read as a formula are neutralised.

### `GET /api/admin/analytics/report?month=YYYY-MM`

Self-contained, printable HTML attachment for one month.

## Session

- `GET /admin/signin?returnUrl=/admin/analytics` starts sign-in (local `returnUrl` only).
- `POST /admin/signout` ends the session; same-origin only.
- `GET /admin/*` is itself protected on the server and sent with `X-Robots-Tag: noindex, nofollow` and `Cache-Control: no-store`.

## Limitations

Without cookies or identifiers the numbers cannot show unique visitors, returning visitors or who opened a link. A shared campaign link counts for everyone who opens it. Script blockers and disabled JavaScript lower the counts, and undetected bots raise them.

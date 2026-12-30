# 0001. Modular monolith

Status: accepted, December 2026

## Context

The platform has three parts: public pages, collection of analytics events, and a private dashboard. One person builds and runs it. Traffic is low and uneven. The pages must keep working when analytics does not.

## Options

1. **One application, modules in folders.** One process, one image, one deployment.
2. **Static hosting plus a function app for the API.** The pages never wait for the backend, and scale independently.
3. **Separate services** for the site, event collection and reporting.

## Decision

Option 1. `Hosting`, `Analytics` and `Admin` are folders in one project. `Admin` uses `Analytics`; `Analytics` does not know `Admin`; only `AnalyticsStore` touches the table.

Site, API and dashboard share one origin, so there is no CORS and the session cookie needs no exceptions. One image contains matching versions of the site and the API.

The requirement that analytics must not take the pages down is met inside the process: static files are served before routing and authentication, storage calls have short timeouts, and no probe depends on storage.

## Consequences

- One thing to build, test, deploy and roll back.
- Local development needs one backend process and a storage emulator.
- **Negative:** the pages share the cold start of the application. Option 2 would serve them immediately.
- **Negative:** a crash or a memory leak in one module affects all of them.
- **Negative:** folders do not enforce the module boundary. The compiler accepts a wrong reference; only review catches it.

## Revisit when

- the cold start of the public pages is unacceptable: move the static files to a CDN first, not the API to a service;
- one module needs its own scaling, release rhythm or owner.

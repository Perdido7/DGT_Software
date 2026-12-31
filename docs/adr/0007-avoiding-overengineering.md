# 0007. Avoiding overengineering

Status: accepted, December 2026

## Context

A portfolio of an engineer invites technology for its own sake. Every added part costs money, updates and explanations. The opposite mistake is to skip things that matter in any public system.

## Options

1. **Show as much technology as possible.**
2. **Build the minimum:** a static page without a backend.
3. **Add a part only for a present requirement,** and write down what was left out.

## Decision

Option 3. A part is added when a requirement fails without it. Skills that this platform does not need are described in the case studies, not installed here.

| Left out | Used instead | Add it when |
| --- | --- | --- |
| Message queue | A write in the request, stored before the answer | events must survive a storage outage |
| Redis or another cache | Hashed static files, browser cache | two replicas must share limits or results |
| Relational database | Table Storage ([0003](0003-azure-table-storage.md)) | reports need combinations of dimensions |
| API gateway, WAF, CDN | Container Apps ingress, limits in the application | abuse or distant visitors are a real problem |
| Private network | Entra authorization on the public endpoint | confidential data is stored |
| Key Vault | No secrets exist | the first secret appears |
| Sign-in with authorization code | ID token only ([threat model](../architecture/threat-model.md#sign-in-without-a-client-secret)) | the application calls another API |
| Staging environment | A pipeline that stops before it deletes anything, a smoke test and rollback by image digest | a second person depends on the site |
| Kubernetes, microservices | One container ([0001](0001-modular-monolith.md)) | several teams or different scaling needs |
| Repository and mediator layers | Endpoints that call the store | the same logic is needed from two places |

Not negotiable, whatever the size: server-side authorization, input validation, automated tests, reproducible infrastructure, no stored credentials, and accessibility.

## Consequences

- One person can understand, run and explain the whole system.
- **Negative:** some limits are accepted knowingly: events are lost during a storage outage, there is one region, and rate limits count per replica.
- **Negative:** the platform does not prove experience with the parts it leaves out.
- **Negative:** the analytics module itself bends the rule, because a product could replace it. [0005](0005-first-party-analytics.md) gives the reason.

## Revisit when

A condition in the third column comes true. Add that part only.

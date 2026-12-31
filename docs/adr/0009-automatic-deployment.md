# 0009. Deploy automatically after CI

Status: accepted, December 2026

## Context

The first pipeline was started by hand and asked for approval between plan and apply. The setup before it was a list of commands for the owner. He wants to push and have the rest done, with an apply only when the infrastructure changes.

## Options

For the setup, which creates the trust that the pipeline itself needs:

1. **The owner runs one script** with his own rights. It applies the whole `bootstrap` stack and moves the state.
2. **The owner creates only the identity, the pipeline does the rest.** The identity would need Owner on the subscription, to create groups and role assignments, and rights in Entra ID, to create applications and assign their roles.

For the image:

1. **Terraform manages it.** One tool, but every build is then a change and "no changes" never happens.
2. **The pipeline releases it** in its own step, and Terraform ignores the field.

## Decision

The first option for the setup. Permanent rights over the whole subscription are too much for the pipeline of a public repository, and they would be used once.

The second option for the image. `terraform plan` then answers one question: does the infrastructure change? If not, apply is skipped and only the image is released.

Nobody approves a normal deployment. Instead the pipeline stops before apply when the plan deletes or replaces a resource, and continues only after a start by hand with `allow-destroy`.

## Consequences

- One command and two values in GitHub are left for the owner. The pipeline looks up the rest.
- Plan and apply are in one job, so the plan file never leaves the runner.
- The deployment builds the image again instead of taking the one from CI, because the address of the site is part of it and only Azure knows the address. The new image passes the same smoke test and scan.
- **Negative:** whoever can push to `main` can deploy. The account of the owner and the rules for that branch are the protection.
- **Negative:** a harmful update in place, for example a wrong setting, is applied without a question. The smoke test finds it afterwards.
- **Negative:** a change of `bootstrap` still needs the owner, who runs the script again.
- **Negative:** when one push changes the infrastructure and the application, the old image runs with the new settings for a moment.

## Revisit when

- a second person can push to `main`: required reviewers in the GitHub environment then make sense;
- there is a second environment: the image should then be promoted, not built again.

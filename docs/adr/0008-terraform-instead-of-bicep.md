# 0008. Terraform instead of Bicep

Status: accepted, December 2026

## Context

The Azure resources were first described in Bicep, with two shell scripts for the parts outside Resource Manager: the sign-in application and the trust in GitHub. Nothing had been deployed. The owner works with Terraform commercially and asked for it.

## Options

1. **Keep Bicep.** No state, no extra storage, new Azure features on the first day. Entra ID needs scripts or a separate extension.
2. **Terraform.** One tool for Azure and Entra ID, a plan that can be saved and applied unchanged, built-in tests. Needs a state.
3. **Both.** Two definitions of the same resources drift apart.

## Decision

Option 2, and Bicep is removed. There are two stacks. The owner runs `bootstrap` once with his own rights. The pipeline runs `platform` with rights on one resource group. How both are started is decided in [ADR 0009](0009-automatic-deployment.md).

Two choices follow from this split:

- **The Container Apps environment is in `bootstrap`.** Its domain is part of the address of the site, which the sign-in, the build and the CVs need. In `platform` it would be known only after the first deployment, and everything would have to be deployed twice.
- **The identity of the pipeline is a managed identity in a separate resource group.** In the group that it manages it could change its own trust.

The first state has no storage account to go to. The setup script therefore writes it to the owner's computer and then moves it into the account it has just created.

## Consequences

- The plan that was checked is the plan that is applied. A Bicep what-if is a forecast, and the deployment calculates again.
- The scripts for the application and the trust are replaced by resources that a plan checks for drift.
- Limits such as the number of replicas, private blobs and the scope of roles are covered by tests that need no Azure account.
- **Negative:** the state must be protected. It contains the storage keys, even though the accounts refuse them, and the e-mail address for alerts. It has its own account without shared keys, with versions and soft delete.
- **Negative:** one more storage account, which costs [less than a cent a month](../deployment/cost-estimate.md#outside-the-model).
- **Negative:** changes in the portal are not only overwritten, they also make the state and Azure disagree until the next plan.
- **Negative:** `azurerm` follows Azure with a delay. The analytics table and the binding of the managed certificate use `azapi`, which calls Resource Manager directly.
- **Negative:** the code is not portable to another cloud. The language and the workflow are, the resources are not.

## Revisit when

- `azurerm` can create a table without access to its data and bind a managed certificate: `azapi` can then be removed;
- a second environment is needed: the stacks then become modules.

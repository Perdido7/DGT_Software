# Runs against mocked providers: no Azure account, nothing is created.

mock_provider "azurerm" {
  mock_data "azurerm_client_config" {
    defaults = {
      object_id       = "11111111-1111-1111-1111-111111111111"
      tenant_id       = "22222222-2222-2222-2222-222222222222"
      subscription_id = "00000000-0000-0000-0000-000000000000"
    }
  }

  mock_resource "azurerm_container_app_environment" {
    defaults = {
      default_domain = "happyhill-12345678.polandcentral.azurecontainerapps.io"
    }
  }

  mock_resource "azurerm_storage_account" {
    defaults = {
      id = "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg-portfolio-deployment/providers/Microsoft.Storage/storageAccounts/state"
    }
  }

  mock_resource "azurerm_user_assigned_identity" {
    defaults = {
      id           = "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg-portfolio-deployment/providers/Microsoft.ManagedIdentity/userAssignedIdentities/id-portfolio-github"
      principal_id = "33333333-3333-3333-3333-333333333333"
    }
  }
}

mock_provider "azuread" {
  mock_data "azuread_client_config" {
    defaults = {
      object_id = "11111111-1111-1111-1111-111111111111"
    }
  }

  mock_resource "azuread_application" {
    defaults = {
      client_id    = "44444444-4444-4444-4444-444444444444"
      app_role_ids = { "Analytics.Admin" = "6f0a4f0e-3f5c-4f0b-9d43-0b7a3e2f7c51" }
    }
  }

  mock_resource "azuread_service_principal" {
    defaults = {
      object_id = "55555555-5555-5555-5555-555555555555"
    }
  }
}

override_resource {
  target = azurerm_resource_group.platform
  values = {
    id = "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg-portfolio"
  }
}

override_resource {
  target = azurerm_resource_group.deployment
  values = {
    id = "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg-portfolio-deployment"
  }
}

override_resource {
  target = azurerm_storage_container.state["bootstrap"]
  values = {
    id = "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg-portfolio-deployment/providers/Microsoft.Storage/storageAccounts/state/blobServices/default/containers/bootstrap"
  }
}

override_resource {
  target = azurerm_storage_container.state["platform"]
  values = {
    id = "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg-portfolio-deployment/providers/Microsoft.Storage/storageAccounts/state/blobServices/default/containers/platform"
  }
}

run "state_is_private_and_recoverable" {
  assert {
    condition     = !azurerm_storage_account.state.shared_access_key_enabled
    error_message = "The state must not be readable with a shared key."
  }

  assert {
    condition = (
      !azurerm_storage_account.state.allow_nested_items_to_be_public &&
      alltrue([for container in azurerm_storage_container.state : container.container_access_type == "private"])
    )
    error_message = "The state must not be public."
  }

  assert {
    condition = (
      azurerm_storage_account.state.blob_properties[0].versioning_enabled &&
      azurerm_storage_account.state.blob_properties[0].delete_retention_policy[0].days == 30
    )
    error_message = "An overwritten or deleted state must be recoverable."
  }

  assert {
    condition     = can(regex("^[a-z0-9]{3,24}$", azurerm_storage_account.state.name))
    error_message = "The name of the state account breaks the rules of Azure."
  }
}

run "github_is_trusted_for_one_environment_only" {
  assert {
    condition     = azurerm_federated_identity_credential.github.subject == "repo:Perdido7@23255811/DGT_Software@1518073290:environment:production"
    error_message = "The subject must name this repository, with its IDs, and the production environment."
  }

  assert {
    condition     = azurerm_federated_identity_credential.github.issuer == "https://token.actions.githubusercontent.com"
    error_message = "Only GitHub may issue the token."
  }
}

run "github_has_least_privilege" {
  assert {
    condition = alltrue([
      for assignment in [azurerm_role_assignment.github_contributor, azurerm_role_assignment.github_access] :
      endswith(assignment.scope, "/resourceGroups/rg-portfolio")
    ])
    error_message = "The pipeline manages the platform group only."
  }

  assert {
    condition     = endswith(azurerm_role_assignment.github_state.scope, "/containers/platform")
    error_message = "The pipeline must not read the bootstrap state."
  }

  assert {
    condition     = azurerm_role_assignment.github_lookup.role_definition_name == "Reader" && endswith(azurerm_role_assignment.github_lookup.scope, "/resourceGroups/rg-portfolio-deployment")
    error_message = "In the deployment group the pipeline may only look."
  }

  assert {
    condition = toset(regexall("[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}", azurerm_role_assignment.github_access.condition)) == toset([
      "0a9a7e1f-b9d0-4cc4-a60d-0319b160aaa3",
      "ba92f5b4-2d11-453d-a403-e96b0029c9fe",
    ])
    error_message = "The pipeline may assign the table and blob data roles only."
  }

  assert {
    condition     = length(regexall("PrincipalType\\] ForAnyOfAnyValues:StringEqualsIgnoreCase \\{'ServicePrincipal'\\}", azurerm_role_assignment.github_access.condition)) == 2
    error_message = "The pipeline may give roles to service principals only, both when it creates and when it deletes an assignment."
  }
}

run "platform_stack_finds_the_sign_in" {
  assert {
    condition     = azurerm_resource_group.deployment.tags["signInClientId"] == "44444444-4444-4444-4444-444444444444"
    error_message = "The platform stack reads the client ID from this tag."
  }
}

run "sign_in_needs_no_secret_and_an_assignment" {
  assert {
    condition = (
      azuread_application.signin.web[0].implicit_grant[0].id_token_issuance_enabled &&
      !azuread_application.signin.web[0].implicit_grant[0].access_token_issuance_enabled &&
      length(azuread_application.signin.password) == 0
    )
    error_message = "The application issues ID tokens only and has no client secret."
  }

  assert {
    condition     = azuread_application.signin.sign_in_audience == "AzureADMyOrg" && azuread_service_principal.signin.app_role_assignment_required
    error_message = "Only assigned users of this tenant may sign in."
  }

  assert {
    condition     = azuread_application.signin.web[0].redirect_uris == toset(["https://ca-portfolio.happyhill-12345678.polandcentral.azurecontainerapps.io/signin-oidc"])
    error_message = "The redirect URI must be the default address of the app."
  }

  assert {
    condition     = keys(azuread_app_role_assignment.administrator) == ["11111111-1111-1111-1111-111111111111"]
    error_message = "Without a list the person who runs the stack is the administrator."
  }
}

run "custom_domain_is_added_to_the_sign_in" {
  variables {
    custom_domain = "www.example.com"
  }

  assert {
    condition     = length(azuread_application.signin.web[0].redirect_uris) == 2 && contains(azuread_application.signin.web[0].redirect_uris, "https://www.example.com/signin-oidc")
    error_message = "Both addresses must accept the sign-in."
  }

  assert {
    condition     = output.site_url == "https://www.example.com"
    error_message = "The custom domain is the public address."
  }
}

run "rejects_invalid_input" {
  command = plan

  variables {
    name_prefix   = "Portfolio"
    custom_domain = "https://www.example.com/"
  }

  expect_failures = [var.name_prefix, var.custom_domain]
}

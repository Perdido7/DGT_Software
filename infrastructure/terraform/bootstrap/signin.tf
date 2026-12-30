locals {
  administrators = coalescelist(tolist(var.administrator_object_ids), [data.azuread_client_config.current.object_id])
}

# The site only has to know who signed in. It receives an ID token by form_post and calls no API for the user,
# so there is no client secret to store or rotate.
resource "azuread_application" "signin" {
  display_name            = "${var.name_prefix}-analytics-admin"
  sign_in_audience        = "AzureADMyOrg"
  owners                  = [data.azuread_client_config.current.object_id]
  prevent_duplicate_names = true

  web {
    redirect_uris = [for host in local.hosts : "https://${host}/signin-oidc"]

    implicit_grant {
      id_token_issuance_enabled     = true
      access_token_issuance_enabled = false
    }
  }

  app_role {
    id                   = "6f0a4f0e-3f5c-4f0b-9d43-0b7a3e2f7c51" # Any fixed GUID, unique within the application.
    value                = "Analytics.Admin"
    display_name         = "Analytics administrator"
    description          = "Reads the analytics dashboard"
    allowed_member_types = ["User"]
  }
}

resource "azuread_service_principal" "signin" {
  client_id = azuread_application.signin.client_id
  owners    = [data.azuread_client_config.current.object_id]

  # Only assigned users get a token. The server still checks the role on every request.
  app_role_assignment_required = true

  # Shows the application under "Enterprise applications", where assignments are managed in the portal.
  feature_tags {
    enterprise = true
  }
}

resource "azuread_app_role_assignment" "administrator" {
  for_each = toset(local.administrators)

  app_role_id         = azuread_application.signin.app_role_ids["Analytics.Admin"]
  principal_object_id = each.key
  resource_object_id  = azuread_service_principal.signin.object_id
}

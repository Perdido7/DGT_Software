# Without a virtual network the app reaches storage over its public endpoint. Entra ID is the only way in.
#trivy:ignore:AZU-0012
resource "azurerm_storage_account" "main" {
  name                = "st${substr(replace(var.name_prefix, "-", ""), 0, 9)}${substr(sha256(data.azurerm_resource_group.main.id), 0, 13)}"
  resource_group_name = data.azurerm_resource_group.main.name
  location            = local.location
  tags                = local.tags

  account_kind             = "StorageV2"
  account_tier             = "Standard"
  account_replication_type = "LRS"
  access_tier              = "Hot"

  public_network_access            = "Enabled"
  allow_nested_items_to_be_public  = false
  cross_tenant_replication_enabled = false
  default_to_oauth_authentication  = true
  https_traffic_only_enabled       = true
  local_user_enabled               = false
  min_tls_version                  = "TLS1_2"
  shared_access_key_enabled        = false

  blob_properties {
    delete_retention_policy {
      days = 7
    }

    container_delete_retention_policy {
      days = 7
    }
  }

  # Tables have no backup.
  lifecycle {
    prevent_destroy = true
  }
}

# azurerm_storage_table calls the table endpoint, so the pipeline would need a role that reads all analytics data.
# Resource Manager creates the same table without one.
resource "azapi_resource" "analytics_table" {
  type      = "Microsoft.Storage/storageAccounts/tableServices/tables@2025-08-01"
  name      = "Analytics"
  parent_id = "${azurerm_storage_account.main.id}/tableServices/default"

  lifecycle {
    prevent_destroy = true
  }
}

resource "azurerm_storage_container" "data_protection" {
  name                  = "dataprotection"
  storage_account_id    = azurerm_storage_account.main.id
  container_access_type = "private"

  lifecycle {
    prevent_destroy = true
  }
}

# User-assigned, not system-assigned: a system-assigned identity exists only after the app does, so the
# first replica would start before its role assignments. This one is created first and survives a rebuilt app.
resource "azurerm_user_assigned_identity" "app" {
  name                = "id-${var.name_prefix}"
  resource_group_name = data.azurerm_resource_group.main.name
  location            = local.location
  tags                = local.tags
}

# The deployment identity may only create assignments that name the type of the principal.
resource "azurerm_role_assignment" "analytics_table" {
  scope                = azapi_resource.analytics_table.id
  role_definition_name = "Storage Table Data Contributor"
  principal_id         = azurerm_user_assigned_identity.app.principal_id
  principal_type       = "ServicePrincipal"
}

resource "azurerm_role_assignment" "data_protection" {
  scope                = azurerm_storage_container.data_protection.id
  role_definition_name = "Storage Blob Data Contributor"
  principal_id         = azurerm_user_assigned_identity.app.principal_id
  principal_type       = "ServicePrincipal"
}

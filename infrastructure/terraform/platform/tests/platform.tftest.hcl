# Runs against mocked providers: no Azure account, nothing is created.

mock_provider "azurerm" {
  mock_data "azurerm_client_config" {
    defaults = {
      tenant_id = "22222222-2222-2222-2222-222222222222"
    }
  }

  mock_data "azurerm_resource_group" {
    defaults = {
      id       = "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg-portfolio"
      location = "polandcentral"
    }
  }

  mock_data "azurerm_container_app_environment" {
    defaults = {
      id             = "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg-portfolio/providers/Microsoft.App/managedEnvironments/cae-portfolio"
      default_domain = "happyhill-12345678.polandcentral.azurecontainerapps.io"
    }
  }

  mock_resource "azurerm_storage_account" {
    defaults = {
      id                     = "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg-portfolio/providers/Microsoft.Storage/storageAccounts/data"
      primary_table_endpoint = "https://data.table.core.windows.net/"
      primary_blob_endpoint  = "https://data.blob.core.windows.net/"
    }
  }

  mock_resource "azurerm_storage_container" {
    defaults = {
      id = "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg-portfolio/providers/Microsoft.Storage/storageAccounts/data/blobServices/default/containers/dataprotection"
    }
  }

  mock_resource "azurerm_user_assigned_identity" {
    defaults = {
      id           = "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg-portfolio/providers/Microsoft.ManagedIdentity/userAssignedIdentities/id-portfolio"
      principal_id = "33333333-3333-3333-3333-333333333333"
      client_id    = "66666666-6666-6666-6666-666666666666"
    }
  }

  mock_resource "azurerm_log_analytics_workspace" {
    defaults = {
      id = "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg-portfolio/providers/Microsoft.OperationalInsights/workspaces/log-portfolio"
    }
  }

  mock_resource "azurerm_container_app" {
    defaults = {
      id = "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg-portfolio/providers/Microsoft.App/containerApps/ca-portfolio"
      ingress = {
        fqdn = "ca-portfolio.happyhill-12345678.polandcentral.azurecontainerapps.io"
      }
    }
  }
}

mock_provider "azapi" {
  mock_resource "azapi_resource" {
    defaults = {
      id = "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg-portfolio/providers/Microsoft.Storage/storageAccounts/data/tableServices/default/tables/Analytics"
    }
  }
}

variables {
  container_image = "ghcr.io/example/portfolio@sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
}

override_data {
  target = data.azurerm_resource_group.deployment
  values = {
    tags = { signInClientId = "44444444-4444-4444-4444-444444444444" }
  }
}

run "cost_is_limited" {
  assert {
    condition     = azurerm_container_app.main.template[0].min_replicas == 0 && azurerm_container_app.main.template[0].max_replicas == 2
    error_message = "The app must scale from 0 to 2 replicas."
  }

  assert {
    condition     = azurerm_container_app.main.template[0].container[0].cpu == 0.25 && azurerm_container_app.main.template[0].container[0].memory == "0.5Gi"
    error_message = "A replica has 0.25 vCPU and 0.5 GiB."
  }

  assert {
    condition     = azurerm_log_analytics_workspace.main[0].daily_quota_gb == 0.1 && azurerm_log_analytics_workspace.main[0].retention_in_days == 30
    error_message = "Logs need a daily cap and 30 days of retention."
  }

  assert {
    condition     = length(azurerm_consumption_budget_resource_group.main.notification) == 3 && endswith(azurerm_consumption_budget_resource_group.main.time_period[0].start_date, "-01T00:00:00Z")
    error_message = "The budget needs three alerts and must start on the first day of a month."
  }
}

run "budget_informs_the_owner_without_an_address" {
  assert {
    condition     = alltrue([for notification in azurerm_consumption_budget_resource_group.main.notification : notification.contact_roles == tolist(["Owner"])])
    error_message = "Every alert must reach the owners, because the address is optional."
  }
}

run "new_image_is_not_a_change_of_the_infrastructure" {
  variables {
    container_image = "ghcr.io/example/portfolio@sha256:fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210"
  }

  assert {
    condition     = azurerm_container_app.main.template[0].container[0].image == "ghcr.io/example/portfolio@sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
    error_message = "Terraform must leave the image of an existing app alone."
  }
}

run "storage_accepts_entra_id_only" {
  assert {
    condition     = !azurerm_storage_account.main.shared_access_key_enabled && !azurerm_storage_account.main.local_user_enabled
    error_message = "Storage must not accept a key or a local user."
  }

  assert {
    condition     = !azurerm_storage_account.main.allow_nested_items_to_be_public && azurerm_storage_container.data_protection.container_access_type == "private"
    error_message = "No blob may be public."
  }

  assert {
    condition     = azurerm_storage_account.main.https_traffic_only_enabled && azurerm_storage_account.main.min_tls_version == "TLS1_2"
    error_message = "Storage requires HTTPS with TLS 1.2."
  }

  assert {
    condition     = can(regex("^[a-z0-9]{3,24}$", azurerm_storage_account.main.name))
    error_message = "The name of the storage account breaks the rules of Azure."
  }
}

run "app_reads_one_table_and_one_container" {
  assert {
    condition     = endswith(azurerm_role_assignment.analytics_table.scope, "/tableServices/default/tables/Analytics") && azurerm_role_assignment.analytics_table.role_definition_name == "Storage Table Data Contributor"
    error_message = "The table role must be limited to the Analytics table."
  }

  assert {
    condition     = endswith(azurerm_role_assignment.data_protection.scope, "/containers/dataprotection") && azurerm_role_assignment.data_protection.role_definition_name == "Storage Blob Data Contributor"
    error_message = "The blob role must be limited to the dataprotection container."
  }
}

run "app_is_reachable_over_https_and_probed_without_storage" {
  assert {
    condition     = !azurerm_container_app.main.ingress[0].allow_insecure_connections && azurerm_container_app.main.ingress[0].target_port == 8080
    error_message = "The ingress must refuse HTTP and use port 8080."
  }

  assert {
    condition = alltrue([
      for probe in concat(
        azurerm_container_app.main.template[0].container[0].startup_probe,
        azurerm_container_app.main.template[0].container[0].readiness_probe,
        azurerm_container_app.main.template[0].container[0].liveness_probe,
      ) : probe.path == "/health/live"
    ])
    error_message = "A probe that calls storage would take the pages offline with it."
  }
}

run "without_logs_and_domain_nothing_extra_is_created" {
  variables {
    keep_logs = false
  }

  assert {
    condition     = length(azurerm_log_analytics_workspace.main) + length(azurerm_monitor_diagnostic_setting.container_logs) == 0
    error_message = "keep_logs = false must leave out the workspace."
  }

  assert {
    condition     = length(azapi_update_resource.custom_domain) + length(azurerm_container_app_environment_managed_certificate.custom_domain) == 0
    error_message = "Without a custom domain there is no certificate."
  }
}

run "custom_domain_gets_a_certificate" {
  variables {
    custom_domain = "www.example.com"
  }

  assert {
    condition     = azapi_update_resource.custom_domain[0].body.properties.configuration.ingress.customDomains[0].bindingType == "Auto"
    error_message = "The certificate must be bound automatically."
  }

  assert {
    condition     = azurerm_container_app_environment_managed_certificate.custom_domain[0].domain_control_validation == "CNAME" && output.site_url == "https://www.example.com"
    error_message = "A subdomain is validated by CNAME and becomes the address of the site."
  }
}

run "rejects_expensive_or_unsafe_input" {
  command = plan

  variables {
    container_image  = "ghcr.io/example/portfolio:latest"
    min_replicas     = 2
    log_daily_cap_gb = -1
    budget_amount    = 0
    budget_email     = "nobody"
    custom_domain    = "https://www.example.com"
  }

  expect_failures = [
    var.container_image,
    var.min_replicas,
    var.log_daily_cap_gb,
    var.budget_amount,
    var.budget_email,
    var.custom_domain,
  ]
}

locals {
  app_settings = {
    ASPNETCORE_ENVIRONMENT           = "Production"
    Storage__TableServiceUri         = azurerm_storage_account.main.primary_table_endpoint
    Storage__BlobServiceUri          = azurerm_storage_account.main.primary_blob_endpoint
    Storage__ManagedIdentityClientId = azurerm_user_assigned_identity.app.client_id
    Entra__TenantId                  = data.azurerm_client_config.current.tenant_id
    Entra__ClientId                  = data.azurerm_resource_group.deployment.tags["signInClientId"]
    Analytics__FilterBots            = tostring(var.filter_bots)
  }
}

resource "azurerm_container_app" "main" {
  name                         = "ca-${var.name_prefix}"
  resource_group_name          = data.azurerm_resource_group.main.name
  container_app_environment_id = data.azurerm_container_app_environment.main.id
  workload_profile_name        = "Consumption"
  revision_mode                = "Single"
  max_inactive_revisions       = 5
  tags                         = local.tags

  identity {
    type         = "UserAssigned"
    identity_ids = [azurerm_user_assigned_identity.app.id]
  }

  ingress {
    external_enabled           = true
    target_port                = 8080
    transport                  = "auto"
    allow_insecure_connections = false

    traffic_weight {
      latest_revision = true
      percentage      = 100
    }
  }

  template {
    min_replicas = var.min_replicas
    max_replicas = 2

    http_scale_rule {
      name                = "http"
      concurrent_requests = "50"
    }

    container {
      name   = "web"
      image  = var.container_image
      cpu    = 0.25
      memory = "0.5Gi"

      dynamic "env" {
        for_each = local.app_settings

        content {
          name  = env.key
          value = env.value
        }
      }

      # All three probes use /health/live. /health/ready also calls storage: a missing table must not take the pages
      # offline, and a visitor waiting for a cold start should not wait for that call as well.

      # Checked often, because somebody is waiting. A start may take 20 seconds.
      startup_probe {
        transport               = "HTTP"
        path                    = "/health/live"
        port                    = 8080
        interval_seconds        = 2
        timeout                 = 1
        failure_count_threshold = 10
      }

      readiness_probe {
        transport               = "HTTP"
        path                    = "/health/live"
        port                    = 8080
        interval_seconds        = 5
        timeout                 = 3
        failure_count_threshold = 3
        success_count_threshold = 1
      }

      liveness_probe {
        transport               = "HTTP"
        path                    = "/health/live"
        port                    = 8080
        interval_seconds        = 30
        timeout                 = 3
        failure_count_threshold = 3
      }
    }
  }

  # The pipeline releases images with its own step. Otherwise every build would count as a change of the infrastructure.
  lifecycle {
    ignore_changes = [template[0].container[0].image]
  }

  # The first replica needs its data roles.
  depends_on = [
    azurerm_role_assignment.analytics_table,
    azurerm_role_assignment.data_protection,
  ]
}

# The sign-in and the published links were set up with this address before the app existed.
check "default_host" {
  assert {
    condition     = azurerm_container_app.main.ingress[0].fqdn == "${azurerm_container_app.main.name}.${data.azurerm_container_app_environment.main.default_domain}"
    error_message = "Azure gave the app another host name than the bootstrap stack expected. Sign-in will fail until the redirect URI is changed."
  }
}

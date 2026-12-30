resource "azurerm_log_analytics_workspace" "main" {
  count = var.keep_logs ? 1 : 0

  name                         = "log-${var.name_prefix}"
  resource_group_name          = data.azurerm_resource_group.main.name
  location                     = local.location
  sku                          = "PerGB2018"
  retention_in_days            = 30
  daily_quota_gb               = var.log_daily_cap_gb
  local_authentication_enabled = false
  tags                         = local.tags
}

resource "azurerm_monitor_diagnostic_setting" "container_logs" {
  count = var.keep_logs ? 1 : 0

  name                       = "container-logs"
  target_resource_id         = data.azurerm_container_app_environment.main.id
  log_analytics_workspace_id = azurerm_log_analytics_workspace.main[0].id

  enabled_log {
    category = "ContainerAppConsoleLogs"
  }

  enabled_log {
    category = "ContainerAppSystemLogs"
  }
}

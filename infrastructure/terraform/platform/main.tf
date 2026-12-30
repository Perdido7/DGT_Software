data "azurerm_client_config" "current" {}

data "azurerm_resource_group" "main" {
  name = "rg-${var.name_prefix}"
}

data "azurerm_container_app_environment" "main" {
  name                = "cae-${var.name_prefix}"
  resource_group_name = data.azurerm_resource_group.main.name
}

locals {
  location = data.azurerm_resource_group.main.location

  tags = {
    application = "portfolio-platform"
    environment = "production"
    managedBy   = "terraform"
  }
}

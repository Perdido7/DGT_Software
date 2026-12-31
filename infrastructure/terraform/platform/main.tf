data "azurerm_client_config" "current" {}

data "azurerm_resource_group" "main" {
  name = "rg-${var.name_prefix}"
}

data "azurerm_resource_group" "deployment" {
  name = "rg-${var.name_prefix}-deployment"

  lifecycle {
    postcondition {
      condition     = contains(keys(self.tags), "signInClientId")
      error_message = "The tag signInClientId is missing. Run the bootstrap script again."
    }
  }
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

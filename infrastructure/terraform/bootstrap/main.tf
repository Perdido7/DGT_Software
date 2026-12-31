data "azurerm_client_config" "current" {}

data "azuread_client_config" "current" {}

locals {
  tags = {
    application = "portfolio-platform"
    environment = "production"
    managedBy   = "terraform"
  }

  # Container Apps builds the address from the name of the app and the domain of its environment.
  default_host = "ca-${var.name_prefix}.${azurerm_container_app_environment.main.default_domain}"
  hosts        = compact([local.default_host, var.custom_domain])
}

resource "azurerm_resource_group" "platform" {
  name     = "rg-${var.name_prefix}"
  location = var.location
  tags     = local.tags
}

# Separate, because the deployment identity is Contributor of the platform group. In there it could
# change its own trusted repository and delete the state.
resource "azurerm_resource_group" "deployment" {
  name     = "rg-${var.name_prefix}-deployment"
  location = var.location

  # The platform stack reads the ID from here, so nobody has to copy it to GitHub. It is public in every sign-in.
  tags = merge(local.tags, { signInClientId = azuread_application.signin.client_id })
}

# Here and not in the platform stack, because it decides the address of the site. The sign-in, the build and the
# CVs need that address before the first deployment. An environment without an app costs nothing.
resource "azurerm_container_app_environment" "main" {
  name                = "cae-${var.name_prefix}"
  resource_group_name = azurerm_resource_group.platform.name
  location            = azurerm_resource_group.platform.location
  tags                = local.tags

  # Together with a diagnostic setting this reaches the same workspace as "log-analytics", without its shared key.
  logs_destination = "azure-monitor"

  workload_profile {
    name                  = "Consumption"
    workload_profile_type = "Consumption"
  }
}

terraform {
  required_version = "~> 1.17"

  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 5.16"
    }
    azuread = {
      source  = "hashicorp/azuread"
      version = "~> 3.10"
    }
  }

  # The account is created by this stack, so the first apply uses backend_override.tf.example instead.
  backend "azurerm" {
    container_name   = "bootstrap"
    key              = "terraform.tfstate"
    use_azuread_auth = true
  }
}

provider "azurerm" {
  # Registers what both stacks use. The deployment identity has no rights on the subscription, so it could not.
  resource_providers_to_register = [
    "Microsoft.App",
    "Microsoft.Consumption",
    "Microsoft.Insights",
    "Microsoft.ManagedIdentity",
    "Microsoft.OperationalInsights",
    "Microsoft.Storage",
  ]

  features {
    # The accounts are managed through Resource Manager only, so no shared key or data role is needed for it.
    storage {
      data_plane_available = false
    }
  }
}

provider "azuread" {}

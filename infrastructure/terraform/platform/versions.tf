terraform {
  required_version = "~> 1.17"

  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 5.16"
    }
    # Only for the two things azurerm cannot do here, see storage.tf and domain.tf.
    azapi = {
      source  = "Azure/azapi"
      version = "~> 2.14"
    }
  }

  # "terraform init" gets storage_account_name from the outside. It is an output of the bootstrap stack.
  backend "azurerm" {
    container_name   = "platform"
    key              = "terraform.tfstate"
    use_azuread_auth = true
  }
}

provider "azurerm" {
  features {
    # The account is managed through Resource Manager only, so the pipeline needs no access to the data in it.
    storage {
      data_plane_available = false
    }
  }
}

provider "azapi" {}

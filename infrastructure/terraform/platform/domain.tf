# azurerm can add a host name, but binds only uploaded certificates and leaves this one unbound. "Auto" binds the
# managed certificate as soon as it is issued. Later updates of the app keep the host name.
resource "azapi_update_resource" "custom_domain" {
  count = var.custom_domain == "" ? 0 : 1

  type        = "Microsoft.App/containerApps@2025-07-01"
  resource_id = azurerm_container_app.main.id

  body = {
    properties = {
      configuration = {
        ingress = {
          customDomains = [{ name = var.custom_domain, bindingType = "Auto" }]
        }
      }
    }
  }
}

resource "azurerm_container_app_environment_managed_certificate" "custom_domain" {
  count = var.custom_domain == "" ? 0 : 1

  name                         = "cert-${replace(var.custom_domain, ".", "-")}"
  container_app_environment_id = data.azurerm_container_app_environment.main.id
  subject_name                 = var.custom_domain
  domain_control_validation    = var.custom_domain_validation
  tags                         = local.tags

  # Azure issues a certificate only for a host name that an app already uses.
  depends_on = [azapi_update_resource.custom_domain]
}

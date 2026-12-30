output "site_url" {
  description = "Public address of the site."
  value       = "https://${coalesce(var.custom_domain, azurerm_container_app.main.ingress[0].fqdn)}"
}

output "storage_account_name" {
  description = "Account with the analytics table and the session keys, used in docs/deployment/maintenance.md."
  value       = azurerm_storage_account.main.name
}

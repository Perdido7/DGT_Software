output "site_url" {
  description = "Public address of the site."
  value       = "https://${coalesce(var.custom_domain, local.default_host)}"
}

output "azure_client_id" {
  description = "Identity that GitHub Actions uses. GitHub secret AZURE_CLIENT_ID."
  value       = azurerm_user_assigned_identity.github.client_id
}

output "azure_tenant_id" {
  description = "GitHub secret AZURE_TENANT_ID."
  value       = data.azurerm_client_config.current.tenant_id
}

output "tf_state_storage_account" {
  description = "Storage account of the Terraform state."
  value       = azurerm_storage_account.state.name
}

output "trusted_subject" {
  description = "Subject that the token of GitHub must contain. Compare it with the error when a sign-in to Azure is refused."
  value       = azurerm_federated_identity_credential.github.subject
}

output "dns" {
  description = "Values for the DNS records of a custom domain."
  value = {
    cname_target = local.default_host
    a_record     = azurerm_container_app_environment.main.static_ip_address
    txt_asuid    = azurerm_container_app_environment.main.custom_domain_verification_id
  }
}

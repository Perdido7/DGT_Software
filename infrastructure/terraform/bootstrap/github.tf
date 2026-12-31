locals {
  attribute = "Microsoft.Authorization/roleAssignments"

  assignable_roles = join(", ", [
    "0a9a7e1f-b9d0-4cc4-a60d-0319b160aaa3", # Storage Table Data Contributor
    "ba92f5b4-2d11-453d-a403-e96b0029c9fe", # Storage Blob Data Contributor
  ])

  role_limit = {
    for source in ["Request", "Resource"] : source => join(" AND ", [
      "@${source}[${local.attribute}:RoleDefinitionId] ForAnyOfAnyValues:GuidEquals {${local.assignable_roles}}",
      "@${source}[${local.attribute}:PrincipalType] ForAnyOfAnyValues:StringEqualsIgnoreCase {'ServicePrincipal'}",
    ])
  }
}

resource "azurerm_user_assigned_identity" "github" {
  name                = "id-${var.name_prefix}-github"
  resource_group_name = azurerm_resource_group.deployment.name
  location            = azurerm_resource_group.deployment.location
  tags                = local.tags
}

resource "azurerm_federated_identity_credential" "github" {
  name                      = "github-${var.github_environment}"
  user_assigned_identity_id = azurerm_user_assigned_identity.github.id
  issuer                    = "https://token.actions.githubusercontent.com"
  audience                  = ["api://AzureADTokenExchange"]
  subject = format(
    "repo:%s@%d/%s@%d:environment:%s",
    var.github_repository.owner,
    var.github_repository.owner_id,
    var.github_repository.name,
    var.github_repository.id,
    var.github_environment,
  )
}

resource "azurerm_role_assignment" "github_contributor" {
  scope                = azurerm_resource_group.platform.id
  role_definition_name = "Contributor"
  principal_id         = azurerm_user_assigned_identity.github.principal_id
  principal_type       = "ServicePrincipal"
}

# The platform stack assigns two data roles, which Contributor may not do. The condition allows exactly these two and
# only for service principals, so the pipeline cannot give access to a person or make itself an owner.
resource "azurerm_role_assignment" "github_access" {
  scope                = azurerm_resource_group.platform.id
  role_definition_name = "Role Based Access Control Administrator"
  principal_id         = azurerm_user_assigned_identity.github.principal_id
  principal_type       = "ServicePrincipal"
  condition_version    = "2.0"
  condition            = <<-EOT
    (
      (!(ActionMatches{'${local.attribute}/write'}))
      OR
      (${local.role_limit["Request"]})
    )
    AND
    (
      (!(ActionMatches{'${local.attribute}/delete'}))
      OR
      (${local.role_limit["Resource"]})
    )
  EOT
}

# Lets the pipeline find the state account and the ID of the sign-in application. Reader gives no access to blobs.
resource "azurerm_role_assignment" "github_lookup" {
  scope                = azurerm_resource_group.deployment.id
  role_definition_name = "Reader"
  principal_id         = azurerm_user_assigned_identity.github.principal_id
  principal_type       = "ServicePrincipal"
}

# Not for the "bootstrap" container: that state describes the rights of this identity.
resource "azurerm_role_assignment" "github_state" {
  scope                = azurerm_storage_container.state["platform"].id
  role_definition_name = "Storage Blob Data Contributor"
  principal_id         = azurerm_user_assigned_identity.github.principal_id
  principal_type       = "ServicePrincipal"
}

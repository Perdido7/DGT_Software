#!/usr/bin/env bash
# Lets the `production` environment of one GitHub repository deploy to one resource group, without a stored credential.
#
# Usage: create-github-oidc.sh <owner/repository> <resource-group>
#
# Needs: az login as Owner of the resource group, curl, jq. Set GITHUB_TOKEN if the repository is private.
set -euo pipefail

repository="${1:?owner/repository}"
resource_group="${2:?resource group}"
environment="production"
name="${DEPLOY_APP_NAME:-portfolio-github-deploy}"

auth=()
[[ -n "${GITHUB_TOKEN:-}" ]] && auth=(--header "Authorization: Bearer $GITHUB_TOKEN")
details=$(curl --fail --silent --show-error "${auth[@]}" "https://api.github.com/repos/$repository")

# Repositories created after 15 July 2026 send an immutable subject that contains the owner and repository IDs.
# For an older repository that has not opted in, set SUBJECT_FORMAT=name.
if [[ "${SUBJECT_FORMAT:-immutable}" == "name" ]]; then
  subject=$(jq -r --arg env "$environment" '"repo:\(.full_name):environment:\($env)"' <<<"$details")
else
  subject=$(jq -r --arg env "$environment" \
    '"repo:\(.owner.login)@\(.owner.id)/\(.name)@\(.id):environment:\($env)"' <<<"$details")
fi

app_id=$(az ad app list --filter "displayName eq '$name'" --query '[0].appId' --output tsv)
if [[ -z "$app_id" ]]; then
  app_id=$(az ad app create --display-name "$name" --sign-in-audience AzureADMyOrg --query appId --output tsv)
  az ad sp create --id "$app_id" --output none
fi
sp_id=$(az ad sp show --id "$app_id" --query id --output tsv)

existing=$(az ad app federated-credential list --id "$app_id" --query "length([?subject=='$subject'])" --output tsv)
if [[ "$existing" == "0" ]]; then
  az ad app federated-credential create --id "$app_id" --output none --parameters "$(jq -n \
    --arg subject "$subject" --arg name "github-$environment-$(date +%Y%m%d%H%M%S)" \
    '{name: $name, issuer: "https://token.actions.githubusercontent.com", subject: $subject, audiences: ["api://AzureADTokenExchange"]}')"
fi

scope=$(az group show --name "$resource_group" --query id --output tsv)
az role assignment create --assignee-object-id "$sp_id" --assignee-principal-type ServicePrincipal \
  --role Contributor --scope "$scope" --output none

# The template assigns two data roles, which Contributor may not do. The condition allows exactly these two roles
# and only for service principals, so the pipeline cannot give access to a person or make itself an owner.
table_role="0a9a7e1f-b9d0-4cc4-a60d-0319b160aaa3" # Storage Table Data Contributor
blob_role="ba92f5b4-2d11-453d-a403-e96b0029c9fe"  # Storage Blob Data Contributor
attribute="Microsoft.Authorization/roleAssignments"
allowed() {
  echo "$1[$attribute:RoleDefinitionId] ForAnyOfAnyValues:GuidEquals {$table_role, $blob_role} AND $1[$attribute:PrincipalType] ForAnyOfAnyValues:StringEqualsIgnoreCase {'ServicePrincipal'}"
}
condition="((!(ActionMatches{'$attribute/write'})) OR ($(allowed @Request))) AND ((!(ActionMatches{'$attribute/delete'})) OR ($(allowed @Resource)))"
az role assignment create --assignee-object-id "$sp_id" --assignee-principal-type ServicePrincipal \
  --role "Role Based Access Control Administrator" --scope "$scope" \
  --condition "$condition" --condition-version "2.0" --output none

echo "Trusted subject: $subject"
echo "AZURE_CLIENT_ID=$app_id"
echo "AZURE_TENANT_ID=$(az account show --query tenantId --output tsv)"
echo "AZURE_SUBSCRIPTION_ID=$(az account show --query id --output tsv)"

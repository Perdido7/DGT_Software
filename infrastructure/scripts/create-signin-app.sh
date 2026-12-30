#!/usr/bin/env bash
# Creates or updates the Entra ID app registration for the admin sign-in.
#
# The app only signs people in: it receives an id_token by form_post and never calls an API on their behalf,
# so there is no client secret to store or rotate.
#
# Usage: create-signin-app.sh [host ...]
#   create-signin-app.sh                                  before the first deployment, prints the client ID
#   create-signin-app.sh app.azurecontainerapps.io ...    after it, sets one redirect URI for each host
#
# Needs: az login as a user who may register applications and consent for the tenant.
set -euo pipefail

name="${SIGNIN_APP_NAME:-portfolio-analytics-admin}"
role_id="6f0a4f0e-3f5c-4f0b-9d43-0b7a3e2f7c51" # any fixed GUID, unique within this app registration

app_ids=$(az ad app list --filter "displayName eq '$name'" --query '[].appId' --output tsv)
if [[ $(wc -w <<<"$app_ids") -gt 1 ]]; then
  echo "More than one app registration is called '$name'. Set SIGNIN_APP_NAME." >&2
  exit 1
fi

if [[ -z "$app_ids" ]]; then
  app_id=$(az ad app create \
    --display-name "$name" \
    --sign-in-audience AzureADMyOrg \
    --enable-id-token-issuance true \
    --enable-access-token-issuance false \
    --app-roles "[{\"id\":\"$role_id\",\"allowedMemberTypes\":[\"User\"],\"displayName\":\"Analytics administrator\",\"description\":\"Reads the analytics dashboard\",\"value\":\"Analytics.Admin\",\"isEnabled\":true}]" \
    --query appId --output tsv)
  az ad sp create --id "$app_id" --output none
else
  app_id="$app_ids"
fi

if [[ $# -gt 0 ]]; then
  uris=()
  for host in "$@"; do uris+=("https://$host/signin-oidc"); done
  az ad app update --id "$app_id" --web-redirect-uris "${uris[@]}" --output none
fi

# Only assigned users get a token. The server still checks the role or the object ID on every request.
sp_id=$(az ad sp show --id "$app_id" --query id --output tsv)
az ad sp update --id "$sp_id" --set appRoleAssignmentRequired=true --output none

user_id=$(az ad signed-in-user show --query id --output tsv)
assignments="https://graph.microsoft.com/v1.0/servicePrincipals/$sp_id/appRoleAssignedTo"
assigned=$(az rest --method get --url "$assignments" \
  --query "length(value[?principalId=='$user_id' && appRoleId=='$role_id'])" --output tsv)
if [[ "$assigned" == "0" ]]; then
  az rest --method post --url "$assignments" --output none \
    --body "{\"principalId\":\"$user_id\",\"resourceId\":\"$sp_id\",\"appRoleId\":\"$role_id\"}"
fi

echo "ENTRA_TENANT_ID=$(az account show --query tenantId --output tsv)"
echo "ENTRA_CLIENT_ID=$app_id"

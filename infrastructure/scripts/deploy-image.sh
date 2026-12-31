#!/usr/bin/env bash
# Releases an image to the container app and waits until its revision is ready.
#
# Usage: deploy-image.sh <resource group> <app> <image by digest>
set -euo pipefail

group="${1:?resource group}" app="${2:?app}" image="${3:?image}"

show() { az containerapp show --resource-group "$group" --name "$app" --query "$1" --output tsv; }

if [[ "$(show 'properties.template.containers[0].image')" == "$image" ]]; then
  echo "The app already uses this image."
else
  az containerapp update --resource-group "$group" --name "$app" --image "$image" --output none
fi

# While a new revision does not start, the old one keeps serving. A check of the site alone would then succeed.
for ((attempt = 1; attempt <= ${ATTEMPTS:-60}; attempt++)); do
  latest=$(show properties.latestRevisionName)
  ready=$(show properties.latestReadyRevisionName)
  if [[ -n "$latest" && "$latest" == "$ready" ]]; then
    echo "Revision $latest is ready."
    exit 0
  fi
  sleep "${INTERVAL:-10}"
done

echo "::error::Revision $latest did not become ready. ${ready:-No revision} keeps serving. See the system log of the app."
exit 1

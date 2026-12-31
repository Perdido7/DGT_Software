#!/usr/bin/env bash
# Saves a plan of the Terraform stack in the current directory and decides whether it may be applied.
#
# Usage: terraform-plan.sh <plan file>
#   ALLOW_DESTROY=true    accepts a plan that deletes or replaces resources
#   GITHUB_OUTPUT         receives changes=true|false
#   GITHUB_STEP_SUMMARY   receives a table without values, because a plan of a public repository is public
set -euo pipefail

plan="${1:?Usage: terraform-plan.sh <plan file>}"
output="${GITHUB_OUTPUT:-/dev/null}"
summary="${GITHUB_STEP_SUMMARY:-/dev/null}"

code=0
terraform plan -input=false -lock-timeout=5m -detailed-exitcode -out="$plan" || code=$?

case "$code" in
  0)
    echo "changes=false" >> "$output"
    printf '### Infrastructure\n\nNo changes. Apply is skipped.\n\n' >> "$summary"
    exit 0
    ;;
  2) ;;
  *)
    printf '### Infrastructure\n\nThe plan failed. The log has the reason.\n\n' >> "$summary"
    exit "$code"
    ;;
esac

# A replacement contains the action "delete" as well.
changes=$(terraform show -json "$plan" | jq '[.resource_changes[]?
  | select(.change.actions != ["no-op"] and .change.actions != ["read"])
  | { address, action: (.change.actions | if index("delete") and index("create") then "replace" else .[0] end) }]')
destructive=$(jq 'map(select(.action == "delete" or .action == "replace")) | length' <<< "$changes")

{
  printf '### Infrastructure\n\n'
  jq -r 'if length == 0 then "Only outputs change." else "| Action | Resource |\n| --- | --- |", (.[] | "| \(.action) | `\(.address)` |") end' <<< "$changes"
  printf '\n'
} >> "$summary"

if ((destructive > 0)) && [[ "${ALLOW_DESTROY:-false}" != true ]]; then
  printf '**Stopped before apply:** the plan deletes or replaces %s resource(s). To accept that, run the workflow by hand with **allow-destroy**.\n\n' "$destructive" >> "$summary"
  echo "::error::The plan deletes or replaces $destructive resource(s). Nothing was applied. Run the workflow by hand with allow-destroy to accept it."
  exit 3
fi

echo "changes=true" >> "$output"

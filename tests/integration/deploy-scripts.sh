#!/usr/bin/env bash
# Checks the decisions of the deployment scripts: real Terraform plans of a stack without a cloud, and a stub of the Azure CLI.
# Usage: tests/integration/deploy-scripts.sh     Needs terraform and jq.
set -euo pipefail

scripts=$(cd "$(dirname "$0")/../../infrastructure/scripts" && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cd "$work"
export TF_IN_AUTOMATION=true GITHUB_OUTPUT="$work/output" GITHUB_STEP_SUMMARY="$work/summary"

failures=0
check() { # <name> <expected> <actual>
  if [[ "$3" == "$2" ]]; then
    echo "ok    $1"
  else
    echo "FAIL  $1: expected '$2', got '$3'"
    failures=$((failures + 1))
  fi
}

# Writes the stack, plans it and prints "<exit code> <changes> <rows of the table>".
plan() { # <terraform code>
  printf '%s\n' "$1" > main.tf
  : > output
  : > summary
  local code=0
  bash "$scripts/terraform-plan.sh" test.tfplan > log 2>&1 || code=$?
  # shellcheck disable=SC2016 # The backticks belong to the Markdown.
  echo "$code $(sed -n 's/^changes=//p' output) $(sed -n 's/^| \([a-z]*\) | `\(.*\)` |$/\1:\2/p' summary | paste -sd,)"
}
apply() { terraform apply -input=false test.tfplan > /dev/null; }

# "input" is changed in place, "triggers_replace" replaces.
resource() { printf 'resource "terraform_data" "%s" {\n  input = "%s"\n  triggers_replace = "%s"\n}\n' "$@"; }

terraform init -input=false > /dev/null
check 'new resources are applied'               '0 true create:terraform_data.a,create:terraform_data.b' "$(plan "$(resource a 1 1; resource b 1 1)")"
apply
check 'no change skips apply'                   '0 false '                         "$(plan "$(resource a 1 1; resource b 1 1)")"
check 'an update is applied'                    '0 true update:terraform_data.a'   "$(plan "$(resource a 2 1; resource b 1 1)")"
check 'a replacement stops'                     '3  replace:terraform_data.a'      "$(plan "$(resource a 1 2; resource b 1 1)")"
check 'a deletion stops'                        '3  delete:terraform_data.b'       "$(plan "$(resource a 1 1)")"
check 'a deletion next to an update stops'      '3  update:terraform_data.a,delete:terraform_data.b' "$(plan "$(resource a 2 1)")"
check 'a new output is applied'                 '0 true '                          "$(plan "$(resource a 1 1; resource b 1 1; echo 'output "x" { value = 1 }')")"
check 'an invalid stack fails'                  '1  '                              "$(plan 'resource "terraform_data" "a" { unknown = 1 }')"
check 'a failed plan does not look like a stop' 1                                  "$(grep -c 'The plan failed' summary)"
check 'a deletion is applied on request'        '0 true delete:terraform_data.b'   "$(ALLOW_DESTROY=true plan "$(resource a 1 1)")"
apply
check 'only the requested resource is gone'     terraform_data.a                   "$(terraform state list)"

mkdir bin
cat > bin/az <<'STUB'
#!/usr/bin/env bash
case "$*" in
  *update*) echo "$*" >> updates ;;
  *containers*) echo registry/app@sha256:old ;;
  *latestRevisionName*) echo app--2 ;;
  *latestReadyRevisionName*) cat ready ;;
esac
STUB
chmod +x bin/az
release() { # <image>, prints "<exit code> <number of updates>"
  : > updates
  local code=0
  PATH="$work/bin:$PATH" ATTEMPTS=2 INTERVAL=0 bash "$scripts/deploy-image.sh" group app "$1" > log 2>&1 || code=$?
  echo "$code $(wc -l < updates | tr -d ' ')"
}
echo app--2 > ready
check 'a new image is released'                 '0 1' "$(release registry/app@sha256:new)"
check 'the current image is not released again' '0 0' "$(release registry/app@sha256:old)"
echo app--1 > ready
check 'a revision that does not start fails'    '1 1' "$(release registry/app@sha256:new)"

exit "$((failures > 0))"

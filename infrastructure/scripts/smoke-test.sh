#!/usr/bin/env bash
# Checks a deployed site from the outside. Reads only; sends no analytics event.
#
# Usage: smoke-test.sh https://<host>
set -euo pipefail

url="${1:?https://host}"
url="${url%/}"
failures=0

request() { curl --silent --show-error --max-time 60 "$@"; }

# Waits for a cold start, a new revision or a certificate that is still being issued.
wait_for() { # <path> <expected body> <attempts>
  local body=""
  for ((attempt = 1; attempt <= $3; attempt++)); do
    body=$(request --fail "$url$1" 2>/dev/null || true)
    [[ "$body" == "$2" ]] && { echo "ok    $1 is $2"; return; }
    sleep 10
  done
  echo "FAIL  $1 is '${body:-unreachable}', expected '$2'"
  failures=$((failures + 1))
}

expect_status() { # <expected> <path>
  local status
  status=$(request --output /dev/null --write-out '%{http_code}' "$url$2" || true)
  if [[ "$status" == "$1" ]]; then
    echo "ok    $2 answers $1"
  else
    echo "FAIL  $2 answers $status, expected $1"
    failures=$((failures + 1))
  fi
}

wait_for /health/live Healthy 30
expect_status 200 /
expect_status 200 /recruiter
expect_status 200 /privacy
expect_status 404 /does-not-exist
expect_status 401 /api/admin/me
expect_status 302 /admin/analytics

# An http:// address here means that the forwarded scheme is ignored, and then Entra ID rejects the redirect URI.
location=$(request --output /dev/null --write-out '%{redirect_url}' "$url/admin/analytics" || true)
if [[ "$location" == "$url/admin/signin?"* ]]; then
  echo "ok    /admin/analytics leads to the sign-in"
else
  echo "FAIL  /admin/analytics leads to '$location'"
  failures=$((failures + 1))
fi

headers=$(request --head "$url/" || true)
if grep -qi '^content-security-policy:' <<< "$headers"; then
  echo "ok    / sends a content security policy"
else
  echo "FAIL  / sends no content security policy"
  failures=$((failures + 1))
fi

# New role assignments can take about ten minutes to work. Until then storage is Degraded and the pages still load.
wait_for /health/ready Healthy 60

[[ "$failures" -eq 0 ]] || { echo "$failures check(s) failed"; exit 1; }

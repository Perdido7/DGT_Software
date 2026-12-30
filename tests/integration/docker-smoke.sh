#!/usr/bin/env bash
# Starts an image the way production does, without storage and without Entra ID, and checks the essentials.
# Usage: tests/integration/docker-smoke.sh <image>     Set DOCKER="sudo docker" when docker needs it.
set -euo pipefail

image="${1:?Usage: docker-smoke.sh <image>}"
read -ra docker <<< "${DOCKER:-docker}"

container=$("${docker[@]}" run --detach --read-only --tmpfs /tmp --cap-drop ALL --publish 127.0.0.1::8080 "$image")
trap '"${docker[@]}" rm --force "$container" > /dev/null' EXIT
url="http://$("${docker[@]}" port "$container" 8080/tcp)"

failures=0
check() {
  local name="$1" expected="$2" actual="$3"
  if [[ "$actual" == "$expected" ]]; then
    echo "ok    $name"
  else
    echo "FAIL  $name: expected '$expected', got '$actual'"
    failures=$((failures + 1))
  fi
}
status() { curl --silent --output /dev/null --write-out '%{http_code}' "$@"; }

for _ in $(seq 100); do
  if [[ "$(status "$url/health/live" || true)" == 200 ]]; then break; fi
  sleep 0.1
done

event='{"events":[{"id":"0b1f0a53-4b0e-4b43-9c1a-1c1c9a6b8f10","type":"page_view","path":"/","lang":"en","visit":true}]}'
browser='Mozilla/5.0 (X11; Linux x86_64) Chrome/140.0 Safari/537.36'

check 'live'                              200        "$(status "$url/health/live")"
check 'ready without storage'             'Degraded' "$(curl --silent "$url/health/ready")"
check 'home page'                         200        "$(status "$url/")"
check 'recruiter page without a redirect' 200        "$(status "$url/recruiter")"
check 'unknown page'                      404        "$(status "$url/does-not-exist")"
check 'admin page without Entra ID'       404        "$(status "$url/admin/analytics")"
check 'admin shell is not a static file'  404        "$(status "$url/admin/index.html")"
check 'admin API'                         401        "$(status "$url/api/admin/analytics/summary")"
check 'event without storage'             503        "$(status --header 'Content-Type: application/json' --user-agent "$browser" --data "$event" "$url/api/analytics/events")"
check 'no Server header'                  0          "$(curl --silent --head "$url/" | grep --ignore-case --count '^server:' || true)"
check 'policy header'                     1          "$(curl --silent --head "$url/" | grep --ignore-case --count '^content-security-policy:' || true)"

user=$("${docker[@]}" inspect --format '{{.Config.User}}' "$container")
check 'runs as a non-root user'           yes        "$([[ -n "$user" && "$user" != 0 && "$user" != root ]] && echo yes || echo "no ($user)")"

"${docker[@]}" stop --time 20 "$container" > /dev/null
check 'stops gracefully'                  0          "$("${docker[@]}" inspect --format '{{.State.ExitCode}}' "$container")"

exit "$((failures > 0))"

#!/bin/bash
set -euo pipefail
umask 022
sha=${SSH_ORIGINAL_COMMAND:-}
[[ $sha =~ ^[0-9a-f]{40}$ ]]
cd /srv/mahnyomsya
exec 9>.lock
flock -n 9
previous=$(readlink -e current)
release=$(mktemp -d "$PWD/releases/$sha.XXXXXX")
chmod 755 "$release"
tar -xzf - --no-same-owner -C "$release"
mkdir -p "$release/data"
test "$(cat "$release/dist/release.txt")" = "$sha"
test -s "$release/dist/index.html"
test -s "$release/server/main.ts"
switch_to() {
  ln -sfn "$1" next
  mv -Tf next current
  sudo -n /usr/bin/systemctl restart mahnyomsya.service
}
rollback() {
  trap - ERR HUP TERM
  echo "Restoring $previous" >&2
  switch_to "$previous"
  exit 1
}
trap rollback ERR HUP TERM
switch_to "$release"
url=https://mahnyomsya.45.10.219.78.nip.io
probe() {
  curl -s --resolve mahnyomsya.45.10.219.78.nip.io:443:127.0.0.1 --max-time 4 "$@"
}
for attempt in {1..30}; do
  if [[ $(probe -f "$url/release.txt") == "$sha" ]] &&
     probe -f "$url/new" >/dev/null &&
     [[ $(probe -o /dev/null -w '%{http_code}' "$url/api/exchanges/probe") == 403 ]]; then
    trap - ERR HUP TERM
    echo "Live $sha"
    find releases -mindepth 1 -maxdepth 1 -type d -mtime +7 ! -samefile "$previous" ! -samefile "$release" -exec rm -rf -- {} +
    exit 0
  fi
  sleep 2
done
rollback

#!/usr/bin/env bash
# Run a local script as root on the device. Script travels base64-encoded as an argument;
# stdin carries ONLY the sudo password (sudo -k forces it to be read exactly once).
#   scripts/remote-root.sh <local-script> [args...]
set -euo pipefail
cd "$(dirname "$0")/.."
host=${DAYDOCK_HOST:-daydock@daydock.local}
script=$1; shift
b64=$(base64 < "$script" | tr -d '\n')
args=$(printf '%q ' "$@")
sed -n 's/^password: //p' build/credentials.txt | ssh -i ~/.ssh/SSH-Key -o IdentitiesOnly=yes -o ServerAliveInterval=3 -o ServerAliveCountMax=3 "$host" \
  "sudo -k; sudo -S -p '' bash -c 'echo $b64 | base64 -d > /run/dd-remote.sh; bash /run/dd-remote.sh $args; rc=\$?; rm -f /run/dd-remote.sh; exit \$rc'"

#!/usr/bin/env bash
# Download a large file in N parallel HTTP range requests (archive.org throttles per connection),
# resume-safe per part, then verify the given SHA1.
#   scripts/fetch-parallel.sh <url> <outfile> <sha1> [parts=8]
set -euo pipefail
url=$1; out=$2; sha1=$3; n=${4:-8}
size=$(curl -sIL "$url" | awk 'tolower($1)=="content-length:"{v=$2} END{gsub(/\r/,"",v); print v}')
[ -n "$size" ] && [ "$size" -gt 0 ] || { echo "no content-length"; exit 1; }
chunk=$(( (size + n - 1) / n ))
for i in $(seq 0 $((n-1))); do
  s=$(( i*chunk )); e=$(( s+chunk-1 )); (( e >= size )) && e=$((size-1))
  part="$out.part$i"; have=$( [ -f "$part" ] && stat -f %z "$part" || echo 0 )
  want=$(( e-s+1 ))
  if (( have < want )); then
    curl -fsSL --retry 10 --retry-all-errors -r $((s+have))-$e "$url" >> "$part" &
  fi
done
wait
cat $(for i in $(seq 0 $((n-1))); do echo "$out.part$i"; done) > "$out"
[ "$(stat -f %z "$out")" = "$size" ] || { echo "size mismatch"; exit 1; }
echo "$sha1  $out" | shasum -a 1 -c -
rm -f "$out".part*

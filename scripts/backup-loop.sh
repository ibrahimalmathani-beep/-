#!/bin/sh
# Runs /backup.sh every night at 03:00 Asia/Riyadh (= 00:00 UTC; Riyadh has no DST).
set -eu
# "docker compose run --rm backup /backup.sh" (or any command) runs that instead of the nightly loop.
if [ "$#" -gt 0 ]; then exec "$@"; fi
while true; do
  now=$(date -u +%s)
  next=$(( (now / 86400 + 1) * 86400 ))
  sleep $(( next - now ))
  sh /backup.sh || echo "backup failed" >&2
done

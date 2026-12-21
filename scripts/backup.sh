#!/bin/sh
# One compressed dump of the Sahab database into /backups; keeps the last $KEEP_DAYS days.
set -eu
mkdir -p /backups
file="/backups/sahab-$(date -u +%Y-%m-%d-%H%M).sql.gz"
pg_dump --clean --if-exists | gzip > "$file.tmp"
mv "$file.tmp" "$file"
find /backups -name 'sahab-*.sql.gz' -mtime +"$(( ${KEEP_DAYS:-14} - 1 ))" -delete
echo "backup written: $file"

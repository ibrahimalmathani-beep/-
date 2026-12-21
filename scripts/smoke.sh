#!/usr/bin/env bash
# Smoke test for the production Docker Compose stack.
# Usage: bash scripts/smoke.sh   (needs Docker and a .env file; see README.md)
set -euo pipefail
cd "$(dirname "$0")/.."
PORT="${WEB_PORT:-3000}"

docker compose up -d --build

echo "⏳ waiting for the web app on :$PORT …"
for i in $(seq 1 90); do
  code=$(curl -s -o /dev/null -w '%{http_code}' "http://localhost:$PORT/login" || true)
  [ "$code" = "200" ] && break
  sleep 2
done
[ "$code" = "200" ] || { echo "❌ GET /login → $code"; docker compose logs --tail=50 web; exit 1; }
echo "✅ GET /login → 200"

status=$(docker compose exec -T web npx prisma migrate status 2>&1 || true)
echo "$status" | grep -q "Database schema is up to date" || { echo "❌ migrations:"; echo "$status"; exit 1; }
echo "✅ migrations up to date"

docker compose ps --status running --services | grep -qx worker || { echo "❌ worker is not running"; docker compose logs --tail=50 worker; exit 1; }
echo "✅ worker running"
echo "smoke OK"

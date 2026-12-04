#!/usr/bin/env bash
# Starts a throwaway local Postgres for development and tests, using the Postgres binaries
# installed on this machine. Safe to re-run. Prints the connection URLs to use.
set -euo pipefail

PORT="${PG_DEV_PORT:-54329}"
DIR="${PG_DEV_DIR:-/var/tmp/ygo-postgres}"
INITDB="$(command -v initdb 2>/dev/null || ls -d /usr/lib/postgresql/*/bin/initdb 2>/dev/null | sort -V | tail -1)"
if [ -z "${INITDB}" ]; then
  echo "Postgres server binaries not found. Install Postgres or set TEST_DATABASE_URL." >&2
  exit 1
fi
BIN="$(dirname "${INITDB}")"

# initdb refuses to run as root, so run the server as the postgres user in that case.
run() { if [ "$(id -u)" = 0 ]; then runuser -u postgres -- "$@"; else "$@"; fi; }

if [ ! -s "${DIR}/PG_VERSION" ]; then
  mkdir -p "${DIR}"
  if [ "$(id -u)" = 0 ]; then chown postgres "${DIR}"; fi
  run "${BIN}/initdb" -D "${DIR}" -U postgres --auth=trust >/dev/null
fi

if ! run "${BIN}/pg_ctl" -D "${DIR}" status >/dev/null 2>&1; then
  run "${BIN}/pg_ctl" -D "${DIR}" -o "-p ${PORT} -k /tmp" -l "${DIR}/server.log" -w start >/dev/null
fi

for db in ygo ygo_test ygo_e2e; do
  if ! "${BIN}/psql" -h localhost -p "${PORT}" -U postgres -tAc "select 1 from pg_database where datname = '${db}'" | grep -q 1; then
    "${BIN}/createdb" -h localhost -p "${PORT}" -U postgres "${db}"
  fi
done

echo "DATABASE_URL=postgresql://postgres@localhost:${PORT}/ygo"
echo "TEST_DATABASE_URL=postgresql://postgres@localhost:${PORT}/ygo_test"
echo "E2E_DATABASE_URL=postgresql://postgres@localhost:${PORT}/ygo_e2e"

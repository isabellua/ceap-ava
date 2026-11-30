#!/usr/bin/env bash
# Valida as migracoes em um Postgres local temporario. Nao toca em nenhum banco real.
set -euo pipefail
# initdb recusa rodar como root: reexecuta como usuario postgres.
if [ "$(id -u)" = 0 ]; then exec runuser -u postgres -- bash "$(readlink -f "$0")"; fi
BIN=$(ls -d /usr/lib/postgresql/*/bin | tail -1)
DIR=$(mktemp -d)
"$BIN/initdb" -D "$DIR" -U postgres >/dev/null
"$BIN/pg_ctl" -D "$DIR" -o "-p 54999 -k $DIR" -l "$DIR/log" start >/dev/null
trap '"$BIN/pg_ctl" -D "$DIR" stop >/dev/null; rm -rf "$DIR"' EXIT
for f in "$(dirname "$0")"/migrations/*.sql; do
  psql -h "$DIR" -p 54999 -U postgres -v ON_ERROR_STOP=1 -q -f "$f"
done
echo "migracoes OK"

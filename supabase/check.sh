#!/usr/bin/env bash
# Valida migracoes + carga de dados ficticios + testes de acesso num Postgres local TEMPORARIO.
# Nao toca em nenhum banco real. A base ficticia vem de supabase/seed/seed.sql.
set -euo pipefail
# initdb recusa rodar como root: reexecuta como usuario postgres.
if [ "$(id -u)" = 0 ]; then exec runuser -u postgres -- bash "$(readlink -f "$0")"; fi
HERE="$(cd "$(dirname "$0")" && pwd)"
BIN=$(ls -d /usr/lib/postgresql/*/bin | tail -1)
DIR=$(mktemp -d)
"$BIN/initdb" -D "$DIR" -U postgres -E UTF8 --no-locale >/dev/null
"$BIN/pg_ctl" -D "$DIR" -o "-p 54999 -k $DIR" -l "$DIR/log" start >/dev/null
trap '"$BIN/pg_ctl" -D "$DIR" stop >/dev/null; rm -rf "$DIR"' EXIT
q() { psql -h "$DIR" -p 54999 -U postgres -v ON_ERROR_STOP=1 -q "$@"; }
q -f "$HERE/test/00_pre.sql"
for f in "$HERE"/migrations/*.sql; do q -f "$f"; done
echo "migracoes OK"
q -f "$HERE/seed/seed.sql" >/dev/null
q -f "$HERE/seed/seed_atividades.sql" >/dev/null
q -f "$HERE/seed/seed_avisos.sql" >/dev/null
q -f "$HERE/seed/seed_horarios.sql" >/dev/null
echo "dados ficticios carregados:"
q -t -A -F ' ' -c "select 'perfis', count(*) from perfis union all select 'matriculas', count(*) from matriculas union all select 'notas', count(*) from notas union all select 'frequencias(faltas)', count(*) from frequencias union all select 'solicitacoes', count(*) from solicitacoes union all select 'audit_log', count(*) from audit_log"
echo "situacao dos alunos por turma:"
q -t -A -F ' ' -c "select situacao, count(*) from desempenho_aluno group by 1 order by 2 desc"
q -f "$HERE/test/rls.sql" 2>&1 | sed -e 's/^psql:[^ ]* NOTICE:  //' -e 's/^NOTICE:  //'
q -f "$HERE/test/notas.sql" 2>&1 | sed -e 's/^psql:[^ ]* NOTICE:  //' -e 's/^NOTICE:  //'

-- Endurecimento apontado pelo linter do Supabase:
--  1) funcoes auxiliares saem do schema "public" (que a API REST expoe) para "private";
--  2) anon e public perdem EXECUTE; so "authenticated" executa as auxiliares usadas pelas policies;
--  3) funcoes de trigger nao precisam de EXECUTE para ninguem;
--  4) search_path fixo em todas as funcoes.
-- Policies e triggers guardam a funcao por OID, entao continuam funcionando apos mover o schema.
create schema if not exists private;
grant usage on schema private to authenticated;

alter function public.papel_atual() set schema private;
alter function public.eh(papel[]) set schema private;
alter function public.docente_da_turma(int) set schema private;
alter function public.aluno_na_turma(int) set schema private;
alter function public.docente_ve_aluno(uuid) set schema private;
alter function public.aluno_ve_docente(uuid) set schema private;
alter function public.docente_da_aula(int) set schema private;
alter function public.docente_da_avaliacao(int) set schema private;
alter function public.docente_da_atividade(int) set schema private;
alter function public.aluno_na_atividade(int) set schema private;
alter function public.atividade_aberta(int) set schema private;
alter function public.audit_trigger() set schema private;
alter function public.solicitacoes_depois() set schema private;
alter function public.solicitacoes_antes_insert() set schema private;
alter function public.solicitacoes_antes_update() set schema private;
alter function public.notas_imutavel() set schema private;

alter function private.papel_atual() set search_path = private, public;
alter function private.eh(papel[]) set search_path = private, public;
alter function private.docente_da_turma(int) set search_path = private, public;
alter function private.aluno_na_turma(int) set search_path = private, public;
alter function private.docente_ve_aluno(uuid) set search_path = private, public;
alter function private.aluno_ve_docente(uuid) set search_path = private, public;
alter function private.docente_da_aula(int) set search_path = private, public;
alter function private.docente_da_avaliacao(int) set search_path = private, public;
alter function private.docente_da_atividade(int) set search_path = private, public;
alter function private.aluno_na_atividade(int) set search_path = private, public;
alter function private.atividade_aberta(int) set search_path = private, public;
alter function private.audit_trigger() set search_path = public;
alter function private.solicitacoes_depois() set search_path = public;
alter function private.solicitacoes_antes_insert() set search_path = private, public;
alter function private.solicitacoes_antes_update() set search_path = private, public;
alter function private.notas_imutavel() set search_path = private, public;

revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function
  private.papel_atual(), private.eh(papel[]), private.docente_da_turma(int), private.aluno_na_turma(int),
  private.docente_ve_aluno(uuid), private.aluno_ve_docente(uuid), private.docente_da_aula(int),
  private.docente_da_avaliacao(int), private.docente_da_atividade(int), private.aluno_na_atividade(int),
  private.atividade_aberta(int)
  to authenticated;

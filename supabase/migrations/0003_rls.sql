-- Regras de acesso por papel (RLS). Sem policy = sem acesso.
alter table perfis enable row level security;
alter table periodos_letivos enable row level security;
alter table cursos enable row level security;
alter table disciplinas enable row level security;
alter table salas enable row level security;
alter table turmas enable row level security;
alter table matriculas enable row level security;
alter table horarios enable row level security;
alter table aulas enable row level security;
alter table frequencias enable row level security;
alter table avaliacoes enable row level security;
alter table notas enable row level security;
alter table mensalidades enable row level security;
alter table tipos_solicitacao enable row level security;
alter table solicitacoes enable row level security;
alter table solicitacao_eventos enable row level security;
alter table atividades enable row level security;
alter table entregas enable row level security;
alter table audit_log enable row level security;
alter table client_flags enable row level security;

-- perfis
create policy perfis_select on perfis for select to authenticated using (
  id = auth.uid() or eh('secretaria','direcao','financeiro','admin')
  or docente_ve_aluno(id) or aluno_ve_docente(id));
create policy perfis_secretaria_update on perfis for update to authenticated
  using (eh('secretaria') and papel = 'aluno') with check (eh('secretaria') and papel = 'aluno');
create policy perfis_admin_all on perfis for all to authenticated
  using (eh('admin')) with check (eh('admin'));

-- estrutura academica: todos leem; secretaria e admin escrevem
create policy periodos_select on periodos_letivos for select to authenticated using (true);
create policy periodos_write on periodos_letivos for all to authenticated using (eh('secretaria','admin')) with check (eh('secretaria','admin'));
create policy cursos_select on cursos for select to authenticated using (true);
create policy cursos_write on cursos for all to authenticated using (eh('secretaria','admin')) with check (eh('secretaria','admin'));
create policy disciplinas_select on disciplinas for select to authenticated using (true);
create policy disciplinas_write on disciplinas for all to authenticated using (eh('secretaria','admin')) with check (eh('secretaria','admin'));
create policy salas_select on salas for select to authenticated using (true);
create policy salas_write on salas for all to authenticated using (eh('secretaria','admin')) with check (eh('secretaria','admin'));
create policy turmas_select on turmas for select to authenticated using (true);
create policy turmas_write on turmas for all to authenticated using (eh('secretaria','admin')) with check (eh('secretaria','admin'));
create policy horarios_select on horarios for select to authenticated using (true);
create policy horarios_write on horarios for all to authenticated using (eh('secretaria','admin')) with check (eh('secretaria','admin'));
create policy aulas_select on aulas for select to authenticated using (true);
create policy aulas_write on aulas for all to authenticated using (eh('secretaria','admin')) with check (eh('secretaria','admin'));
create policy aulas_docente on aulas for all to authenticated using (docente_da_turma(turma_id)) with check (docente_da_turma(turma_id));
create policy avaliacoes_select on avaliacoes for select to authenticated using (true);
create policy avaliacoes_write on avaliacoes for all to authenticated using (eh('secretaria','admin')) with check (eh('secretaria','admin'));
create policy avaliacoes_docente on avaliacoes for all to authenticated using (docente_da_turma(turma_id)) with check (docente_da_turma(turma_id));

-- matriculas
create policy matriculas_select on matriculas for select to authenticated using (
  aluno_id = auth.uid() or docente_da_turma(turma_id) or eh('secretaria','direcao','financeiro','admin'));
create policy matriculas_write on matriculas for all to authenticated using (eh('secretaria','admin')) with check (eh('secretaria','admin'));

-- frequencias
create policy frequencias_select on frequencias for select to authenticated using (
  aluno_id = auth.uid() or docente_da_aula(aula_id) or eh('secretaria','direcao','admin'));
create policy frequencias_docente on frequencias for all to authenticated
  using (docente_da_aula(aula_id)) with check (docente_da_aula(aula_id));
create policy frequencias_admin on frequencias for all to authenticated using (eh('admin')) with check (eh('admin'));

-- notas: docente lanca nova versao; secretaria confere; ninguem apaga
create policy notas_select on notas for select to authenticated using (
  aluno_id = auth.uid() or docente_da_avaliacao(avaliacao_id) or eh('secretaria','direcao','admin'));
create policy notas_docente_insert on notas for insert to authenticated
  with check (docente_da_avaliacao(avaliacao_id) and lancado_por = auth.uid());
create policy notas_conferencia on notas for update to authenticated
  using (eh('secretaria','admin')) with check (eh('secretaria','admin'));

-- mensalidades
create policy mensalidades_select on mensalidades for select to authenticated using (
  aluno_id = auth.uid() or eh('financeiro','secretaria','direcao','admin'));
create policy mensalidades_write on mensalidades for all to authenticated
  using (eh('financeiro','admin')) with check (eh('financeiro','admin'));

-- catalogo de taxas
create policy tipos_select on tipos_solicitacao for select to authenticated using (true);
create policy tipos_write on tipos_solicitacao for all to authenticated
  using (eh('financeiro','direcao','admin')) with check (eh('financeiro','direcao','admin'));

-- solicitacoes: cada setor so enxerga o que esta (ou passou) na sua caixa; as transicoes sao validadas pelo trigger
create policy solicitacoes_select on solicitacoes for select to authenticated using (
  aluno_id = auth.uid() or eh('secretaria','admin')
  or (eh('financeiro') and enviado_financeiro_em is not null)
  or (eh('direcao') and enviado_direcao_em is not null));
create policy solicitacoes_insert on solicitacoes for insert to authenticated
  with check (aluno_id = auth.uid() and eh('aluno'));
create policy solicitacoes_secretaria_update on solicitacoes for update to authenticated
  using (eh('secretaria','admin')) with check (eh('secretaria','admin'));
create policy solicitacoes_financeiro_update on solicitacoes for update to authenticated
  using (eh('financeiro') and status = 'aguardando_pagamento') with check (eh('financeiro'));
create policy solicitacoes_direcao_update on solicitacoes for update to authenticated
  using (eh('direcao') and status = 'aguardando_direcao') with check (eh('direcao'));
create policy solicitacoes_aluno_update on solicitacoes for update to authenticated
  using (aluno_id = auth.uid() and status in ('solicitada','pendente_aluno')) with check (aluno_id = auth.uid());
create policy eventos_select on solicitacao_eventos for select to authenticated using (
  exists (select 1 from solicitacoes s where s.id = solicitacao_id));

-- atividades e entregas
create policy atividades_select on atividades for select to authenticated using (
  docente_da_turma(turma_id) or aluno_na_turma(turma_id) or eh('secretaria','direcao','admin'));
create policy atividades_docente on atividades for all to authenticated
  using (docente_da_turma(turma_id)) with check (docente_da_turma(turma_id));
create policy entregas_select on entregas for select to authenticated using (
  aluno_id = auth.uid() or docente_da_atividade(atividade_id) or eh('secretaria','direcao','admin'));
create policy entregas_insert on entregas for insert to authenticated
  with check (aluno_id = auth.uid() and aluno_na_atividade(atividade_id));
create policy entregas_update on entregas for update to authenticated
  using (aluno_id = auth.uid() and atividade_aberta(atividade_id)) with check (aluno_id = auth.uid());

-- auditoria: so leitura para direcao e admin
create policy audit_select on audit_log for select to authenticated using (eh('direcao','admin'));

-- manutencao por cliente: qualquer um le (inclusive antes do login); so admin altera
create policy flags_select on client_flags for select to anon, authenticated using (true);
create policy flags_admin_update on client_flags for update to authenticated
  using (eh('admin')) with check (eh('admin'));

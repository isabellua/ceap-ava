-- Pagina da disciplina no portal do aluno: materiais publicados pelo professor (PDFs, links) e
-- atividades ligadas ao item de nota que elas valem (para mostrar a nota da atividade).
-- Os arquivos em si ainda nao tem armazenamento: arquivo_url guarda so o endereco.

create table materiais (
  id serial primary key,
  turma_id int not null references turmas(id),
  titulo text not null,
  tipo text not null default 'pdf' check (tipo in ('pdf','link','video','outro')),
  arquivo_url text not null,
  publicado_por uuid references perfis(id),
  publicado_em timestamptz not null default now()
);
create index materiais_turma_idx on materiais (turma_id, publicado_em desc);

alter table atividades add column avaliacao_id int references avaliacoes(id);
create unique index atividades_avaliacao_uq on atividades (avaliacao_id) where avaliacao_id is not null;
create index atividades_turma_idx on atividades (turma_id, prazo desc);

alter table materiais enable row level security;
create policy materiais_select on materiais for select to authenticated using (
  private.docente_da_turma(turma_id) or private.aluno_na_turma(turma_id) or private.eh('secretaria','direcao','admin'));
create policy materiais_docente on materiais for all to authenticated
  using (private.docente_da_turma(turma_id)) with check (private.docente_da_turma(turma_id));

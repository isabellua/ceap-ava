-- Avisos para o painel do aluno: palestras, eventos, pesquisas e comunicados curtos.
-- Todo aluno autenticado ve o que esta ativo e dentro da validade; secretaria, direcao e TI publicam.
create table avisos (
  id serial primary key,
  tipo text not null check (tipo in ('evento','palestra','pesquisa','aviso')),
  titulo text not null,
  descricao text,
  data_evento date,
  local text,
  link_url text,                                   -- ex.: endereco da pesquisa; sem link, nao ha botao
  ativo boolean not null default true,
  publicar_em timestamptz not null default now(),
  expira_em timestamptz,
  criado_por uuid references perfis(id),
  criado_em timestamptz not null default now()
);
create index avisos_validade_idx on avisos (expira_em);

alter table avisos enable row level security;
create policy avisos_select on avisos for select to authenticated using (
  ativo and publicar_em <= now() and (expira_em is null or expira_em > now()));
create policy avisos_gestao on avisos for all to authenticated
  using (private.eh('secretaria','direcao','admin')) with check (private.eh('secretaria','direcao','admin'));

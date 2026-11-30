-- Fase A: modelo de dados inicial (DADOS FICTICIOS). Revisar antes de uso real.
create type papel as enum ('aluno','docente','secretaria','direcao','financeiro','admin');
create type status_conferencia as enum ('lancado','conferido');
create type status_solicitacao as enum ('solicitada','em_processo','aguardando_pagamento','pagamento_confirmado','aguardando_direcao','assinado','entregue','pendente_aluno','recusada','cancelada');
create type status_mensalidade as enum ('aberta','paga','atrasada','cancelada');

-- Em producao Supabase, perfis.id referencia auth.users(id).
create table perfis (
  id uuid primary key,
  nome text not null,
  papel papel not null,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

create table periodos_letivos (
  codigo text primary key,              -- ex.: 20262
  inicio date not null,
  fim date not null
);

create table cursos (
  id serial primary key,
  nome text not null unique
);

create table disciplinas (
  id serial primary key,
  curso_id int not null references cursos(id),
  nome text not null
);

create table salas (
  codigo text primary key               -- ex.: A-207
);

create table turmas (
  id serial primary key,
  periodo text not null references periodos_letivos(codigo),
  disciplina_id int not null references disciplinas(id),
  codigo text not null,                 -- ex.: 5ADN
  sala text references salas(codigo),
  docente_id uuid references perfis(id)
);

create table matriculas (
  id serial primary key,
  aluno_id uuid not null references perfis(id),
  turma_id int not null references turmas(id),
  unique (aluno_id, turma_id)
);

create table horarios (
  id serial primary key,
  turma_id int not null references turmas(id),
  dia_semana smallint not null check (dia_semana between 1 and 6),
  inicio time not null,
  fim time not null
);

create table aulas (
  id serial primary key,
  turma_id int not null references turmas(id),
  data date not null
);

create table frequencias (
  aula_id int not null references aulas(id),
  aluno_id uuid not null references perfis(id),
  faltas smallint not null default 0 check (faltas >= 0),
  primary key (aula_id, aluno_id)
);

create table avaliacoes (
  id serial primary key,
  turma_id int not null references turmas(id),
  nome text not null,
  peso numeric(4,2) not null default 1
);

-- Nota nunca e sobrescrita: cada correcao e uma nova versao.
create table notas (
  id bigserial primary key,
  avaliacao_id int not null references avaliacoes(id),
  aluno_id uuid not null references perfis(id),
  versao int not null default 1,
  valor numeric(4,2) not null check (valor between 0 and 10),
  status status_conferencia not null default 'lancado',
  lancado_por uuid references perfis(id),
  lancado_em timestamptz not null default now(),
  unique (avaliacao_id, aluno_id, versao)
);

create table mensalidades (
  id serial primary key,
  aluno_id uuid not null references perfis(id),
  competencia date not null,
  valor numeric(10,2) not null,
  vencimento date not null,
  status status_mensalidade not null default 'aberta'
);

create table solicitacoes (
  id serial primary key,
  aluno_id uuid not null references perfis(id),
  tipo text not null,                   -- ex.: declaracao, segunda_via, revisao_nota
  descricao text,
  status status_solicitacao not null default 'solicitada',
  criado_em timestamptz not null default now()
);

create table solicitacao_eventos (
  id bigserial primary key,
  solicitacao_id int not null references solicitacoes(id),
  autor_id uuid references perfis(id),
  status status_solicitacao,
  comentario text,
  anexo_url text,
  criado_em timestamptz not null default now()
);

create table audit_log (
  id bigserial primary key,
  ator_id uuid,
  acao text not null,
  tabela text not null,
  registro_id text,
  antes jsonb,
  depois jsonb,
  criado_em timestamptz not null default now()
);

-- Manutencao independente por cliente.
create table client_flags (
  cliente text primary key check (cliente in ('web','mobile-aluno','mobile-docente')),
  em_manutencao boolean not null default false,
  mensagem text
);
insert into client_flags (cliente) values ('web'),('mobile-aluno'),('mobile-docente');

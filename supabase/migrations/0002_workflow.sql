-- Fase A: fluxo de solicitacoes (aluno > financeiro > secretaria > direcao), atividades e entregas,
-- funcoes auxiliares, auditoria. DADOS FICTICIOS: revisar antes de uso real.

alter table perfis add column cpf text;

-- Catalogo "Valores e Taxas" (equivale a tela aluno_valores_e_taxas.php do AVA atual).
create table tipos_solicitacao (
  id serial primary key,
  nome text not null unique,
  valor numeric(10,2) not null default 0 check (valor >= 0),
  exige_assinatura_direcao boolean not null default false,
  ativo boolean not null default true
);

alter table solicitacoes drop column tipo;
alter table solicitacoes
  add column tipo_id int not null references tipos_solicitacao(id),
  add column valor numeric(10,2) not null default 0,
  add column informacoes text,                     -- preenchido pela secretaria ao abrir o processo
  add column pagamento_confirmado_por uuid references perfis(id),
  add column pagamento_confirmado_em timestamptz,
  add column assinado_por uuid references perfis(id),
  add column assinado_em timestamptz,
  add column enviado_financeiro_em timestamptz,    -- quando entrou na caixa do financeiro
  add column enviado_direcao_em timestamptz,       -- quando entrou na caixa da direcao
  add column entregue_em timestamptz;

create table atividades (
  id serial primary key,
  turma_id int not null references turmas(id),
  titulo text not null,
  descricao text,
  prazo timestamptz not null,
  criado_por uuid references perfis(id),
  criado_em timestamptz not null default now()
);

create table entregas (
  id bigserial primary key,
  atividade_id int not null references atividades(id),
  aluno_id uuid not null references perfis(id),
  arquivo_url text not null,
  enviado_em timestamptz not null default now(),
  unique (atividade_id, aluno_id)
);

-- Ultima versao de cada nota (a tabela notas guarda todas as versoes).
create view notas_atuais with (security_invoker = true) as
  select distinct on (avaliacao_id, aluno_id) *
  from notas order by avaliacao_id, aluno_id, versao desc;

-- ---------- funcoes auxiliares (security definer evita recursao de RLS) ----------
create function papel_atual() returns papel language sql stable security definer set search_path = public as $$
  select papel from perfis where id = auth.uid() and ativo
$$;

create function eh(variadic papeis papel[]) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(papel_atual() = any(papeis), false)
$$;

create function docente_da_turma(t int) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from turmas where id = t and docente_id = auth.uid())
$$;
create function aluno_na_turma(t int) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from matriculas where turma_id = t and aluno_id = auth.uid())
$$;
create function docente_ve_aluno(a uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from matriculas m join turmas t on t.id = m.turma_id
                 where m.aluno_id = a and t.docente_id = auth.uid())
$$;
create function aluno_ve_docente(d uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from matriculas m join turmas t on t.id = m.turma_id
                 where m.aluno_id = auth.uid() and t.docente_id = d)
$$;
create function docente_da_aula(a int) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from aulas au join turmas t on t.id = au.turma_id
                 where au.id = a and t.docente_id = auth.uid())
$$;
create function docente_da_avaliacao(a int) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from avaliacoes av join turmas t on t.id = av.turma_id
                 where av.id = a and t.docente_id = auth.uid())
$$;
create function docente_da_atividade(a int) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from atividades at join turmas t on t.id = at.turma_id
                 where at.id = a and t.docente_id = auth.uid())
$$;
create function aluno_na_atividade(a int) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from atividades at join matriculas m on m.turma_id = at.turma_id
                 where at.id = a and m.aluno_id = auth.uid())
$$;
create function atividade_aberta(a int) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from atividades where id = a and now() <= prazo)
$$;

-- ---------- solicitacoes: processo/ticket que circula entre setores ----------
-- Fluxo (a secretaria e o centro):
--   solicitada > em_processo > [aguardando_pagamento > pagamento_confirmado] > [aguardando_direcao > assinado] > entregue
-- Etapas entre colchetes so existem se o tipo tem taxa (valor > 0) ou exige assinatura da direcao.
-- Obs.: quando auth.uid() e nulo (carga de dados, service role) as regras de fluxo nao se aplicam.
create function solicitacoes_antes_insert() returns trigger language plpgsql as $$
begin
  if auth.uid() is not null then
    select valor into new.valor from tipos_solicitacao where id = new.tipo_id and ativo;
    if not found then raise exception 'tipo de solicitacao invalido ou inativo'; end if;
    new.status := 'solicitada';
    new.informacoes := null;
    new.pagamento_confirmado_por := null; new.pagamento_confirmado_em := null;
    new.assinado_por := null; new.assinado_em := null; new.entregue_em := null;
    new.enviado_financeiro_em := null; new.enviado_direcao_em := null;
  end if;
  return new;
end $$;
create trigger solicitacoes_antes_insert before insert on solicitacoes
  for each row execute function solicitacoes_antes_insert();

create function solicitacoes_antes_update() returns trigger language plpgsql as $$
declare
  p papel;
  chave text;
  permitido text[];
  exige_ass boolean;
begin
  if auth.uid() is null then return new; end if;
  p := papel_atual();
  if p is null then raise exception 'usuario sem perfil ativo'; end if;

  if p <> 'admin' then
    if new.aluno_id <> old.aluno_id or new.tipo_id <> old.tipo_id or new.valor <> old.valor
       or new.criado_em <> old.criado_em
       or new.pagamento_confirmado_por is distinct from old.pagamento_confirmado_por
       or new.pagamento_confirmado_em is distinct from old.pagamento_confirmado_em
       or new.assinado_por is distinct from old.assinado_por
       or new.assinado_em is distinct from old.assinado_em
       or new.enviado_financeiro_em is distinct from old.enviado_financeiro_em
       or new.enviado_direcao_em is distinct from old.enviado_direcao_em
       or new.entregue_em is distinct from old.entregue_em then
      raise exception 'campos controlados pelo fluxo nao podem ser alterados diretamente';
    end if;
    if new.informacoes is distinct from old.informacoes and p <> 'secretaria' then
      raise exception 'apenas a secretaria preenche as informacoes do processo';
    end if;
  end if;

  if new.status is distinct from old.status then
    if p <> 'admin' then
      chave := old.status::text || '>' || new.status::text;
      permitido := case p
        when 'secretaria' then array['solicitada>em_processo','solicitada>recusada','em_processo>aguardando_pagamento',
          'em_processo>aguardando_direcao','em_processo>entregue','em_processo>pendente_aluno','em_processo>recusada',
          'pendente_aluno>em_processo','pagamento_confirmado>aguardando_direcao','pagamento_confirmado>entregue',
          'assinado>entregue']
        when 'financeiro' then array['aguardando_pagamento>pagamento_confirmado']
        when 'direcao' then array['aguardando_direcao>assinado','aguardando_direcao>recusada']
        when 'aluno' then array['pendente_aluno>em_processo','solicitada>cancelada']
        else array[]::text[] end;
      if not (chave = any(permitido)) then
        raise exception 'transicao % nao permitida para o papel %', chave, p;
      end if;
      select exige_assinatura_direcao into exige_ass from tipos_solicitacao where id = new.tipo_id;
      if chave = 'em_processo>aguardando_pagamento' and new.valor = 0 then
        raise exception 'tipo sem taxa nao passa pelo financeiro';
      end if;
      if chave in ('em_processo>aguardando_direcao','em_processo>entregue') and new.valor > 0 then
        raise exception 'tipo com taxa: encaminhe ao financeiro antes';
      end if;
      if chave in ('em_processo>aguardando_direcao','pagamento_confirmado>aguardando_direcao') and not exige_ass then
        raise exception 'este tipo nao exige assinatura da direcao';
      end if;
      if chave in ('em_processo>entregue','pagamento_confirmado>entregue') and exige_ass then
        raise exception 'este tipo exige assinatura da direcao antes da entrega';
      end if;
    end if;
    if new.status = 'aguardando_pagamento' then new.enviado_financeiro_em := now(); end if;
    if new.status = 'aguardando_direcao' then new.enviado_direcao_em := now(); end if;
    if new.status = 'pagamento_confirmado' then
      new.pagamento_confirmado_por := auth.uid(); new.pagamento_confirmado_em := now();
    end if;
    if new.status = 'assinado' then new.assinado_por := auth.uid(); new.assinado_em := now(); end if;
    if new.status = 'entregue' then new.entregue_em := now(); end if;
  end if;
  return new;
end $$;
create trigger solicitacoes_antes_update before update on solicitacoes
  for each row execute function solicitacoes_antes_update();

create function solicitacoes_depois() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into solicitacao_eventos (solicitacao_id, autor_id, status, comentario)
    values (new.id, auth.uid(), new.status, 'solicitacao criada');
  elsif new.status is distinct from old.status then
    insert into solicitacao_eventos (solicitacao_id, autor_id, status) values (new.id, auth.uid(), new.status);
  end if;
  return null;
end $$;
create trigger solicitacoes_depois after insert or update on solicitacoes
  for each row execute function solicitacoes_depois();

-- ---------- notas: valor nunca muda; so o status de conferencia ----------
create function notas_imutavel() returns trigger language plpgsql as $$
begin
  if new.valor <> old.valor or new.versao <> old.versao or new.aluno_id <> old.aluno_id
     or new.avaliacao_id <> old.avaliacao_id or new.lancado_por is distinct from old.lancado_por
     or new.lancado_em <> old.lancado_em then
    raise exception 'nota nao pode ser alterada: lance uma nova versao';
  end if;
  return new;
end $$;
create trigger notas_imutavel before update on notas
  for each row execute function notas_imutavel();

-- ---------- auditoria generica ----------
create function audit_trigger() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into audit_log (ator_id, acao, tabela, registro_id, antes, depois)
  values (auth.uid(), tg_op, tg_table_name,
          coalesce(to_jsonb(new) ->> 'id', to_jsonb(old) ->> 'id'),
          case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end,
          case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end);
  return null;
end $$;

create trigger zz_audit after insert or update or delete on perfis for each row execute function audit_trigger();
create trigger zz_audit after insert or update or delete on notas for each row execute function audit_trigger();
create trigger zz_audit after insert or update or delete on mensalidades for each row execute function audit_trigger();
create trigger zz_audit after insert or update or delete on tipos_solicitacao for each row execute function audit_trigger();
create trigger zz_audit after insert or update or delete on solicitacoes for each row execute function audit_trigger();

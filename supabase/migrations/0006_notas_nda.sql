-- Sistema de avaliacao NDA/NDF (documento do CEAP: regime semestral).
-- Cada regra fica em tabela, para ajustar quando houver outros regimes (ex.: os dois ultimos semestres de cada curso).
-- Duvidas ainda abertas estao registradas no PLANO.md (secao 13).

alter table cursos add column semestres int check (semestres > 0);
alter table disciplinas add column carga_horaria_aulas int check (carga_horaria_aulas > 0);
alter table turmas add column semestre int check (semestre > 0);

create table regimes_avaliacao (
  codigo text primary key,
  descricao text not null,
  freq_minima numeric(4,3) not null,
  soma_nda_aprovacao_direta numeric(4,1) not null,
  soma_nda_minima_ndf numeric(4,1) not null,
  total_minimo_com_ndf numeric(4,1) not null
);
insert into regimes_avaliacao values
  ('NDA_NDF', 'Duas NDAs parciais + NDF (semestres ate dois antes do ultimo do curso)', 0.75, 14, 10, 18);

-- NULL = regra ainda nao cadastrada (ex.: dois ultimos semestres do curso).
alter table turmas add column regime text references regimes_avaliacao(codigo);

-- Itens avaliativos de cada regime. Cada turma recebe uma copia (ver aplicar_modelo_avaliacao).
create table modelos_avaliacao (
  regime text not null references regimes_avaliacao(codigo),
  ordem int not null,
  nda text not null check (nda in ('NDA1','NDA2','NDF')),
  tipo text not null check (tipo in ('prova','atividade_ava','projeto_interdisciplinar','segunda_chamada')),
  nome text not null,
  pontos_max numeric(4,2) not null check (pontos_max > 0),
  primary key (regime, ordem),
  check (tipo <> 'segunda_chamada' or nda <> 'NDF')   -- nao existe 2a chamada para NDF
);
insert into modelos_avaliacao (regime, ordem, nda, tipo, nome, pontos_max) values
  ('NDA_NDF',  1, 'NDA1', 'prova',                    '1a NDA - Prova',                         7),
  ('NDA_NDF',  2, 'NDA1', 'atividade_ava',            '1a NDA - Atividade AVA 1',               1),
  ('NDA_NDF',  3, 'NDA1', 'atividade_ava',            '1a NDA - Atividade AVA 2',               1),
  ('NDA_NDF',  4, 'NDA1', 'atividade_ava',            '1a NDA - Atividade AVA 3',               1),
  ('NDA_NDF',  5, 'NDA2', 'prova',                    '2a NDA - Prova',                         5),
  ('NDA_NDF',  6, 'NDA2', 'atividade_ava',            '2a NDA - Atividade AVA 1',               1),
  ('NDA_NDF',  7, 'NDA2', 'atividade_ava',            '2a NDA - Atividade AVA 2',               1),
  ('NDA_NDF',  8, 'NDA2', 'projeto_interdisciplinar', '2a NDA - Projeto Interdisciplinar/Case', 3),
  ('NDA_NDF',  9, 'NDF',  'prova',                    'NDF - Prova final',                     10),
  ('NDA_NDF', 10, 'NDA1', 'segunda_chamada',          '1a NDA - Prova de 2a chamada',           7),
  ('NDA_NDF', 11, 'NDA2', 'segunda_chamada',          '2a NDA - Prova de 2a chamada',           5);

-- avaliacoes: agora cada item tem NDA, tipo e pontos maximos (substitui o antigo "peso").
alter table avaliacoes
  drop column peso,
  add column nda text not null check (nda in ('NDA1','NDA2','NDF')),
  add column tipo text not null check (tipo in ('prova','atividade_ava','projeto_interdisciplinar','segunda_chamada')),
  add column pontos_max numeric(4,2) not null check (pontos_max > 0),
  add check (tipo <> 'segunda_chamada' or nda <> 'NDF');

create function aplicar_modelo_avaliacao(p_turma int) returns int language plpgsql set search_path = public as $$
declare n int;
begin
  insert into avaliacoes (turma_id, nome, nda, tipo, pontos_max)
  select t.id, m.nome, m.nda, m.tipo, m.pontos_max
  from turmas t join modelos_avaliacao m on m.regime = t.regime
  where t.id = p_turma and not exists (select 1 from avaliacoes a where a.turma_id = t.id)
  order by m.ordem;
  get diagnostics n = row_count;
  return n;
end $$;

-- Nota nunca passa dos pontos maximos do item.
create function notas_valida_maximo() returns trigger language plpgsql set search_path = public as $$
declare mx numeric;
begin
  select pontos_max into mx from avaliacoes where id = new.avaliacao_id;
  if new.valor > mx then
    raise exception 'nota % maior que o maximo % deste item', new.valor, mx;
  end if;
  return new;
end $$;
create trigger notas_valida_maximo before insert on notas
  for each row execute function notas_valida_maximo();

-- Desempenho por aluno e turma, calculado a partir das regras do regime.
-- security_invoker: cada usuario ve so as linhas que as policies das tabelas base permitem.
-- Prova de cada NDA = a maior entre a prova regular e a de 2a chamada. Frequencia: faltas contam em horas-aula.
create view desempenho_aluno with (security_invoker = true) as
with ult as (
  select distinct on (avaliacao_id, aluno_id) avaliacao_id, aluno_id, valor
  from notas order by avaliacao_id, aluno_id, versao desc
), por_nda as (
  select m.aluno_id, m.turma_id, a.nda,
    coalesce(sum(u.valor) filter (where a.tipo not in ('prova','segunda_chamada')), 0)
      + greatest(coalesce(max(u.valor) filter (where a.tipo = 'prova'), 0),
                 coalesce(max(u.valor) filter (where a.tipo = 'segunda_chamada'), 0)) as pontos,
    coalesce(bool_or(u.valor is not null) filter (where a.tipo in ('prova','segunda_chamada')), false) as prova_lancada
  from matriculas m
  join avaliacoes a on a.turma_id = m.turma_id
  left join ult u on u.avaliacao_id = a.id and u.aluno_id = m.aluno_id
  group by m.aluno_id, m.turma_id, a.nda
), faltas as (
  select f.aluno_id, au.turma_id, sum(f.faltas) as faltas
  from frequencias f join aulas au on au.id = f.aula_id
  group by f.aluno_id, au.turma_id
), base as (
  select m.aluno_id, m.turma_id, t.regime, d.carga_horaria_aulas as carga,
    r.freq_minima, r.soma_nda_aprovacao_direta as soma_direta,
    r.soma_nda_minima_ndf as soma_min_ndf, r.total_minimo_com_ndf as total_min,
    max(n.pontos) filter (where n.nda = 'NDA1' and n.prova_lancada) as nda1,
    max(n.pontos) filter (where n.nda = 'NDA2' and n.prova_lancada) as nda2,
    max(n.pontos) filter (where n.nda = 'NDF'  and n.prova_lancada) as ndf,
    coalesce(max(fl.faltas), 0) as faltas
  from matriculas m
  join turmas t on t.id = m.turma_id
  join disciplinas d on d.id = t.disciplina_id
  left join regimes_avaliacao r on r.codigo = t.regime
  left join por_nda n on n.aluno_id = m.aluno_id and n.turma_id = m.turma_id
  left join faltas fl on fl.aluno_id = m.aluno_id and fl.turma_id = m.turma_id
  group by m.aluno_id, m.turma_id, t.regime, d.carga_horaria_aulas, r.codigo
), calc as (
  select *, nda1 + nda2 as soma_nda,
    (carga is null or faltas <= carga * (1 - freq_minima)) as frequencia_ok
  from base
)
select aluno_id, turma_id, regime, nda1, nda2, soma_nda, ndf, faltas,
  carga as carga_horaria_aulas,
  case when carga > 0 then round(1 - faltas::numeric / carga, 4) end as freq_pct,
  case when nda1 is not null and nda2 is not null and soma_nda >= soma_min_ndf and soma_nda < soma_direta
       then total_min - soma_nda end as nota_necessaria_ndf,
  case
    when regime is null then 'regra_a_definir'
    when not frequencia_ok then 'reprovado_frequencia'
    when nda1 is null or nda2 is null then 'em_andamento'
    when soma_nda >= soma_direta then 'aprovado_direto'
    when soma_nda >= soma_min_ndf then
      case when ndf is null then 'apto_ndf'
           when soma_nda + ndf >= total_min then 'aprovado_ndf'
           else 'reprovado_ndf' end
    else 'reprovado_nda'
  end as situacao
from calc;

-- Regras de acesso das tabelas novas: todos leem; so o admin altera.
alter table regimes_avaliacao enable row level security;
alter table modelos_avaliacao enable row level security;
create policy regimes_select on regimes_avaliacao for select to authenticated using (true);
create policy regimes_admin_write on regimes_avaliacao for all to authenticated
  using (private.eh('admin')) with check (private.eh('admin'));
create policy modelos_select on modelos_avaliacao for select to authenticated using (true);
create policy modelos_admin_write on modelos_avaliacao for all to authenticated
  using (private.eh('admin')) with check (private.eh('admin'));

-- Ajustes a partir do boletim real do AVA atual (periodo 20261) e das regras informadas pelo autor:
--  * item "Extra" (0,5) na 2a NDA;
--  * cada NDA sobe para o proximo multiplo de 0,5 e tem teto de 10;
--  * resultado final = (NDA1 + NDA2) / 2;
--  * so uma prova de 2a chamada por aluno e disciplina;
--  * faltas contam em aulas de 50 minutos e nao passam das aulas do dia.

-- 1) item "extra"
alter table modelos_avaliacao drop constraint if exists modelos_avaliacao_tipo_check;
alter table modelos_avaliacao add constraint modelos_avaliacao_tipo_check
  check (tipo in ('prova','atividade_ava','projeto_interdisciplinar','extra','segunda_chamada'));
alter table avaliacoes drop constraint if exists avaliacoes_tipo_check;
alter table avaliacoes add constraint avaliacoes_tipo_check
  check (tipo in ('prova','atividade_ava','projeto_interdisciplinar','extra','segunda_chamada'));
insert into modelos_avaliacao (regime, ordem, nda, tipo, nome, pontos_max)
  values ('NDA_NDF', 12, 'NDA2', 'extra', '2a NDA - Extra', 0.5);

-- 2) parametros do regime (media com NDF: divisor 3 e SUPOSICAO, confirmar com a instituicao)
alter table regimes_avaliacao
  add column arredondar_nda_em numeric(3,2) not null default 0.5,
  add column nda_maximo numeric(4,1) not null default 10,
  add column divisor_media_sem_ndf numeric(3,1) not null default 2,
  add column divisor_media_com_ndf numeric(3,1) not null default 3;

-- 3) aulas de 50 minutos: um dia pode ter 1 ou 2 aulas; faltas contam por aula perdida
alter table aulas add column horas_aula smallint not null default 2 check (horas_aula between 1 and 4);
create function frequencias_valida_faltas() returns trigger language plpgsql set search_path = public as $$
declare h smallint;
begin
  select horas_aula into h from aulas where id = new.aula_id;
  if new.faltas > h then
    raise exception 'faltas (%) maior que as aulas do dia (%)', new.faltas, h;
  end if;
  return new;
end $$;
create trigger frequencias_valida_faltas before insert or update on frequencias
  for each row execute function frequencias_valida_faltas();

-- 4) uma unica prova de 2a chamada por aluno e disciplina (nova versao do mesmo item pode)
create function notas_segunda_chamada_unica() returns trigger language plpgsql set search_path = public as $$
declare a record;
begin
  select turma_id, tipo into a from avaliacoes where id = new.avaliacao_id;
  if a.tipo = 'segunda_chamada' and exists (
      select 1 from notas n join avaliacoes av on av.id = n.avaliacao_id
      where n.aluno_id = new.aluno_id and av.turma_id = a.turma_id
        and av.tipo = 'segunda_chamada' and av.id <> new.avaliacao_id) then
    raise exception 'o aluno so pode fazer uma prova de 2a chamada por disciplina';
  end if;
  return new;
end $$;
create trigger notas_segunda_chamada_unica before insert on notas
  for each row execute function notas_segunda_chamada_unica();

-- 5) visao com as colunas do boletim do AVA atual
drop view desempenho_aluno;
create view desempenho_aluno with (security_invoker = true) as
with ult as (
  select distinct on (avaliacao_id, aluno_id) avaliacao_id, aluno_id, valor
  from notas order by avaliacao_id, aluno_id, versao desc
), itens as (
  select m.aluno_id, m.turma_id, a.nda,
    max(u.valor) filter (where a.tipo = 'prova') as prova,
    max(u.valor) filter (where a.tipo = 'segunda_chamada') as segunda,
    coalesce(sum(u.valor) filter (where a.tipo = 'atividade_ava'), 0) as exercicio,
    coalesce(sum(u.valor) filter (where a.tipo = 'projeto_interdisciplinar'), 0) as interdisciplinar,
    coalesce(sum(u.valor) filter (where a.tipo = 'extra'), 0) as extra
  from matriculas m
  join avaliacoes a on a.turma_id = m.turma_id
  left join ult u on u.avaliacao_id = a.id and u.aluno_id = m.aluno_id
  group by m.aluno_id, m.turma_id, a.nda
), por_nda as (
  select i.*, r.arredondar_nda_em as arred, r.nda_maximo as maximo,
    (i.prova is not null or i.segunda is not null) as prova_lancada,
    i.exercicio + i.interdisciplinar + i.extra + greatest(coalesce(i.prova, 0), coalesce(i.segunda, 0)) as bruto
  from itens i
  join turmas t on t.id = i.turma_id
  left join regimes_avaliacao r on r.codigo = t.regime
), nda_calc as (
  select *, case when nda = 'NDF' then bruto
                 else least(maximo, ceil(round(bruto, 2) / arred) * arred) end as pontos
  from por_nda
), faltas as (
  select f.aluno_id, au.turma_id, sum(f.faltas) as faltas
  from frequencias f join aulas au on au.id = f.aula_id
  group by f.aluno_id, au.turma_id
), base as (
  select m.aluno_id, m.turma_id, t.regime, d.carga_horaria_aulas as carga,
    r.freq_minima, r.soma_nda_aprovacao_direta as soma_direta,
    r.soma_nda_minima_ndf as soma_min_ndf, r.total_minimo_com_ndf as total_min,
    r.divisor_media_sem_ndf as div_sem, r.divisor_media_com_ndf as div_com,
    max(n.prova) filter (where n.nda = 'NDA1') as prova_nda1,
    max(n.exercicio) filter (where n.nda = 'NDA1') as exercicio_nda1,
    max(n.pontos) filter (where n.nda = 'NDA1' and n.prova_lancada) as nda1,
    max(n.interdisciplinar) filter (where n.nda = 'NDA2') as interdisciplinar,
    max(n.prova) filter (where n.nda = 'NDA2') as prova_nda2,
    max(n.exercicio) filter (where n.nda = 'NDA2') as exercicio_nda2,
    max(n.extra) filter (where n.nda = 'NDA2') as extra,
    max(n.pontos) filter (where n.nda = 'NDA2' and n.prova_lancada) as nda2,
    max(n.segunda) as segunda_chamada,
    max(n.pontos) filter (where n.nda = 'NDF' and n.prova_lancada) as ndf,
    coalesce(max(fl.faltas), 0) as faltas
  from matriculas m
  join turmas t on t.id = m.turma_id
  join disciplinas d on d.id = t.disciplina_id
  left join regimes_avaliacao r on r.codigo = t.regime
  left join nda_calc n on n.aluno_id = m.aluno_id and n.turma_id = m.turma_id
  left join faltas fl on fl.aluno_id = m.aluno_id and fl.turma_id = m.turma_id
  group by m.aluno_id, m.turma_id, t.regime, d.carga_horaria_aulas, r.codigo
), calc as (
  select *, nda1 + nda2 as soma_nda,
    (carga is null or faltas <= carga * (1 - freq_minima)) as frequencia_ok
  from base
), res as (
  select *,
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
  from calc
)
select aluno_id, turma_id, regime,
  prova_nda1, exercicio_nda1, nda1,
  interdisciplinar, prova_nda2, exercicio_nda2, extra, nda2,
  segunda_chamada, soma_nda, ndf,
  case when nda1 is null or nda2 is null then null
       when situacao = 'apto_ndf' then null
       when ndf is null or soma_nda >= soma_direta then round(soma_nda / div_sem, 2)
       else round((soma_nda + ndf) / div_com, 2) end as media_final,
  faltas, carga as carga_horaria_aulas, freq_pct, nota_necessaria_ndf, situacao
from res;

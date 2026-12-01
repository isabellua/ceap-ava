-- Respostas do autor:
--  * Extra (0,5) quase nunca e usado: professor ou direcao concedem em casos particulares -> exige justificativa.
--  * Projeto Interdisciplinar vale ate 3 pontos em cada disciplina; o professor define formato (apresentacao,
--    artigo) e modalidade (grupo, individual).
--  * A disciplina "Projeto de Extensao Interdisciplinar" e so o projeto: nao tem NDA proprio (so frequencia).
--  * Resultado final com NDF = (NDA1 + NDA2 + NDF) / 3: confirmado (a NDF so completa o necessario para passar).

-- 1) justificativa do ponto extra
alter table notas add column justificativa text;
create function notas_extra_exige_justificativa() returns trigger language plpgsql set search_path = public as $$
declare t text;
begin
  select tipo into t from avaliacoes where id = new.avaliacao_id;
  -- Importacoes sem usuario (auth.uid() nulo) nao tem justificativa registrada no sistema antigo.
  if t = 'extra' and auth.uid() is not null and (new.justificativa is null or btrim(new.justificativa) = '') then
    raise exception 'o ponto extra exige justificativa';
  end if;
  return new;
end $$;
create trigger notas_extra_exige_justificativa before insert on notas
  for each row execute function notas_extra_exige_justificativa();

-- A direcao tambem pode conceder extra (o professor da turma ja pode pela policy existente).
create policy notas_direcao_extra on notas for insert to authenticated
  with check (private.eh('direcao') and lancado_por = auth.uid()
              and exists (select 1 from avaliacoes a where a.id = avaliacao_id and a.tipo = 'extra'));

-- 2) formato e modalidade do projeto, a criterio do professor
alter table avaliacoes
  add column formato text check (formato in ('apresentacao','artigo','outro')),
  add column modalidade text check (modalidade in ('individual','grupo')),
  add column descricao text;

-- 3) regime sem NDA (Projeto de Extensao Interdisciplinar): so frequencia
alter table regimes_avaliacao
  add column tem_nda boolean not null default true,
  alter column soma_nda_aprovacao_direta drop not null,
  alter column soma_nda_minima_ndf drop not null,
  alter column total_minimo_com_ndf drop not null;
insert into regimes_avaliacao (codigo, descricao, freq_minima, tem_nda) values
  ('PROJETO_EXTENSAO', 'Projeto de Extensao Interdisciplinar: sem NDA proprio; ate 3 pontos lancados em cada disciplina do semestre', 0.75, false);

-- 4) visao: situacao "sem_nota_propria" para o regime sem NDA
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
    r.tem_nda, r.freq_minima, r.soma_nda_aprovacao_direta as soma_direta,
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
      when not tem_nda then 'sem_nota_propria'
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

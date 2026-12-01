-- Base FICTICIA (60 alunos, 8 docentes, equipe de 4 setores). Deterministica: mesma entrada, mesma base.
-- Nao usa dados de pessoas reais: nomes sao combinacoes aleatorias de listas e CPFs sao invalidos de proposito.
-- Rodar uma unica vez, com as migracoes ja aplicadas e as tabelas vazias.
-- Se ja existem logins de teste (secretaria, direcao, financeiro, admin, docente, aluno), eles viram o
-- primeiro de cada papel e ganham dados; os demais sao usuarios sem senha (nao conseguem entrar).
-- A frequencia guarda so as FALTAS (sem linha = presente).
do $$ begin
  if exists (select 1 from cursos) then raise exception 'a base ja esta carregada (cursos nao esta vazia)'; end if;
end $$;

create temp table _ini as select coalesce(max(id), 0) as audit_id from audit_log;

create function pg_temp.rnd(k text) returns numeric language sql immutable as $$
  select (('x' || substr(md5('ceap-ava-2026:' || k), 1, 7))::bit(28)::int)::numeric / 268435456
$$;
create function pg_temp.nome(k text) returns text language sql as $$
  select (array['Ana','Bruno','Carla','Diego','Elisa','Fabio','Gabriela','Hugo','Isabel','Joao','Karen','Lucas','Marina',
                'Nelson','Olivia','Paulo','Rafaela','Sergio','Tatiana','Vitor'])[1 + floor(pg_temp.rnd(k || 'a') * 20)::int]
    || ' ' || (array['Almeida','Barbosa','Cardoso','Dias','Esteves','Ferreira','Gomes','Henrique','Ibrahim','Junqueira',
                'Lopes','Moraes','Nogueira','Oliveira','Pereira','Queiroz','Ribeiro','Souza','Teixeira','Vieira'])[1 + floor(pg_temp.rnd(k || 'b') * 20)::int]
    || ' ' || (array['Almeida','Barbosa','Cardoso','Dias','Esteves','Ferreira','Gomes','Henrique','Ibrahim','Junqueira',
                'Lopes','Moraes','Nogueira','Oliveira','Pereira','Queiroz','Ribeiro','Souza','Teixeira','Vieira'])[1 + floor(pg_temp.rnd(k || 'c') * 20)::int]
$$;

-- ---------- estrutura academica ----------
insert into periodos_letivos values ('20262', '2026-08-03', '2026-12-18');
-- Semestres: Administracao 8 e Direito 10 (informado). Contabeis 8: SUPOSICAO, confirmar.
insert into cursos (id, nome, semestres) values (1, 'Administração', 8), (2, 'Ciências Contábeis', 8), (3, 'Direito', 10);
insert into salas values ('A-207'), ('A-213'), ('B-101');

-- carga horaria em aulas de 50 min: FICTICIA
create temp table disc_def (id int, curso_id int, nome text, carga int, semestre int);
insert into disc_def values
  (1, 1, 'Logística', 80, 5), (2, 1, 'Matemática Financeira', 40, 5), (3, 1, 'Comércio Exterior', 40, 6),
  (4, 1, 'Gestão Ambiental Empresarial', 40, 5), (5, 1, 'Planejamento Estratégico', 80, 8),
  (6, 2, 'Contabilidade Geral', 80, 5), (7, 2, 'Métodos Quantitativos Aplicados', 40, 5),
  (8, 3, 'Direito Civil III', 80, 8), (9, 3, 'Direito Processual Civil II', 80, 9), (10, 3, 'Estágio Supervisionado', 40, 10),
  (11, 1, 'Projeto de Extensão Interdisciplinar 5', 40, 5), (12, 3, 'Projeto de Extensão Interdisciplinar 7', 40, 7);
insert into disciplinas (id, curso_id, nome, carga_horaria_aulas) select id, curso_id, nome, carga from disc_def;

-- Catalogo "Valores e Taxas" copiado da tela atual do AVA. 3o campo = exige assinatura da direcao (SUPOSICAO).
insert into tipos_solicitacao (id, nome, valor, exige_assinatura_direcao) values
  (1, 'ABONO DE FALTA', 10, false), (2, 'APRESAMENTO DE DIPLOMA', 150, true), (3, 'CANCELAMENTO DE MATRICULA', 30, true),
  (4, 'CARTEIRINHA', 12, false), (5, 'CRED CEAP', 10, false), (6, 'DECLARAÇÃO DE CONCLUSÃO', 10, true),
  (7, 'DECLARAÇÃO DE CURSO', 10, true), (8, 'DECLARAÇÃO DE ESTAGIO', 10, true), (9, 'DECLARAÇÃO DE MATRÍCULA', 10, true),
  (10, 'DECLARAÇÃO DE VAGA', 10, true), (11, 'DECLARAÇÃO ENADE', 10, true), (12, 'DIPLOMA', 0, true),
  (13, 'DIPLOMA 2ª VIA', 100, true), (14, 'DISPENSA DE DISCIPLINA', 10, true), (15, 'EMENTA', 8, false),
  (16, 'GUIA DE TRANSFERÊNCIA', 60, true), (17, 'HISTORICO', 10, true), (18, 'MATRIZ CURRICULAR', 10, false),
  (19, 'NEGOCIAÇÃO', 10, false), (20, 'OUTORGA DE GRAU ESPECIAL', 400, true), (21, 'RECURSO', 20, false),
  (22, 'REDUÇÃO DE MENSALIDADE', 10, false), (23, 'RETORNO', 8, false), (24, 'REVISÃO DE PROVA', 30, false),
  (25, 'SEGUNDA VIA DE CARNÊ', 20, false), (26, 'TRANCAMENTO DE MATRICULA', 30, true),
  (27, 'TRANSFERÊNCIA DE CURSO', 30, false), (28, 'TRANSFERÊNCIA DE TURMA', 30, false), (29, 'TRANSFERÊNCIA DE TURNO', 30, false);

-- ---------- pessoas ----------
create temp table pessoas (papel papel, n int, id uuid, curso_id int);
insert into pessoas (papel, n, curso_id)
  select p, 1, null::int from unnest(array['secretaria','direcao','financeiro','admin']::papel[]) p
  union all select 'docente'::papel, g, null::int from generate_series(1, 8) g
  union all select 'aluno'::papel, g, case when g = 1 then 1 when pg_temp.rnd('curso' || g) < 0.5 then 1
                                     when pg_temp.rnd('curso' || g) < 0.75 then 2 else 3 end
            from generate_series(1, 60) g;
-- o primeiro de cada papel reaproveita o login de teste que ja existir
update pessoas p set id = coalesce(
  case when p.n = 1 then (select x.id from perfis x where x.papel = p.papel order by x.criado_em, x.id limit 1) end,
  md5('perfil:' || p.papel || ':' || p.n)::uuid);

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
                        created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
select '00000000-0000-0000-0000-000000000000', p.id, 'authenticated', 'authenticated',
       p.papel::text || p.n || '@ficticio.ceap-ava.test', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
       now(), now(), '', '', '', ''
from pessoas p where not exists (select 1 from perfis x where x.id = p.id);

insert into perfis (id, nome, papel, cpf)
select p.id, pg_temp.nome(p.papel::text || p.n), p.papel, '000.000.' || lpad(p.rn::text, 3, '0') || '-00'
from (select q.*, row_number() over (order by q.papel, q.n) as rn from pessoas q) p
where not exists (select 1 from perfis x where x.id = p.id);

-- ---------- turmas, horarios, matriculas ----------
-- Regime NDA/NDF vale ate dois semestres antes do ultimo do curso; depois disso a regra ainda nao foi cadastrada.
insert into turmas (id, periodo, disciplina_id, codigo, sala, docente_id, semestre, regime)
select d.id, '20262', d.id, d.semestre || case d.curso_id when 1 then 'ADN' when 2 then 'CCN' else 'DIN' end,
       (array['A-207','A-213','B-101'])[1 + (d.id % 3)],
       (select id from pessoas where papel = 'docente' and n = 1 + ((d.id - 1) % 8)),
       d.semestre,
       case when d.semestre <= c.semestres - 2
            then case when d.nome like 'Projeto de Extensão%' then 'PROJETO_EXTENSAO' else 'NDA_NDF' end end
from disc_def d join cursos c on c.id = d.curso_id;

-- dia da semana e numero de aulas de 50 min por encontro (1 ou 2)
create temp table t_def as
select t.id, 1 + floor(pg_temp.rnd('dia' || t.id) * 5)::int as dia,
       case when pg_temp.rnd('qtd' || t.id) < 0.8 then 2 else 1 end as qtd
from turmas t;
insert into horarios (turma_id, dia_semana, inicio, fim)
select td.id, td.dia, s.i, s.f
from t_def td
join (values (1, time '19:10', time '20:00'), (2, time '20:00', time '20:50'), (3, time '21:00', time '21:50')) s(ord, i, f)
  on s.ord <= td.qtd;

insert into matriculas (aluno_id, turma_id)
select p.id, t.id
from pessoas p
join turmas t on true
join disciplinas d on d.id = t.disciplina_id
where p.papel = 'aluno' and d.curso_id = p.curso_id
order by p.n, t.id;

-- 16 encontros semanais no dia da turma
insert into aulas (turma_id, data, horas_aula)
select td.id, date '2026-08-10' + (td.dia - 1) + 7 * k, td.qtd
from t_def td cross join generate_series(0, 15) k
order by td.id, k;

-- faltas contam por aula de 50 min perdida; ~6% dos alunos abandonam a disciplina
insert into frequencias (aula_id, aluno_id, faltas)
select au.id, m.aluno_id, f.faltas
from matriculas m
join aulas au on au.turma_id = m.turma_id
cross join lateral (
  select case
    when pg_temp.rnd('abandono:' || m.id) < 0.06 then au.horas_aula
    when pg_temp.rnd('falta:' || m.id || ':' || au.id) < 0.88 then 0
    when pg_temp.rnd('falta:' || m.id || ':' || au.id) < 0.95 then least(1, au.horas_aula)
    else least(2, au.horas_aula) end as faltas) f
where f.faltas > 0;

-- ---------- avaliacoes e notas (usa o modelo do regime) ----------
insert into avaliacoes (turma_id, nome, nda, tipo, pontos_max, formato, modalidade)
select t.id, m.nome, m.nda, m.tipo, m.pontos_max,
  case when m.tipo = 'projeto_interdisciplinar'
       then (array['apresentacao','artigo','outro'])[1 + floor(pg_temp.rnd('fmt' || t.id) * 3)::int] end,
  case when m.tipo = 'projeto_interdisciplinar'
       then (array['individual','grupo'])[1 + floor(pg_temp.rnd('mod' || t.id) * 2)::int] end
from turmas t join modelos_avaliacao m on m.regime = t.regime
where t.regime = 'NDA_NDF'
order by t.id, m.ordem;

-- NDA1 e NDA2: ~10% ainda sem notas da 2a NDA; ~10% faltaram a uma prova e fizeram a 2a chamada (so uma);
-- exercicio = 5 questoes de 0,2; extra e raro (5%) e tem justificativa.
insert into notas (avaliacao_id, aluno_id, versao, valor, status, lancado_por, justificativa)
select a.id, m.aluno_id, 1, v.valor,
  (case when pg_temp.rnd('st:' || m.id || ':' || a.id) < 0.5 then 'conferido' else 'lancado' end)::status_conferencia,
  tu.docente_id, v.justificativa
from matriculas m
join turmas tu on tu.id = m.turma_id and tu.regime = 'NDA_NDF'
join avaliacoes a on a.turma_id = tu.id and a.nda in ('NDA1', 'NDA2')
cross join lateral (select
    pg_temp.rnd('em:' || m.id) < 0.10 as andamento,
    case when pg_temp.rnd('fa:' || m.id) < 0.10
         then case when pg_temp.rnd('fn:' || m.id) < 0.5 then 'NDA1' else 'NDA2' end end as faltou,
    pg_temp.rnd('v:' || m.id || ':' || a.id) as r) pl
cross join lateral (select
    case
      when a.nda = 'NDA2' and pl.andamento then null
      when a.tipo = 'prova' then case when pl.faltou = a.nda then null
                                      else round((a.pontos_max * (0.3 + 0.7 * pl.r)) * 2) / 2 end
      when a.tipo = 'segunda_chamada' then case when pl.faltou = a.nda
                                                then round((a.pontos_max * (0.3 + 0.7 * pl.r)) * 2) / 2 end
      when a.tipo = 'atividade_ava' then 0.2 * (2 + floor(pl.r * 4))
      when a.tipo = 'projeto_interdisciplinar' then (array[3, 3, 2.5, 2])[1 + floor(pl.r * 4)::int]
      when a.tipo = 'extra' then case when pl.r < 0.05 then 0.5 end
    end as valor,
    case when a.tipo = 'extra' and pl.r < 0.05 then 'Concedido em caso particular (dado ficticio)' end as justificativa) v
where v.valor is not null
order by m.id, a.id;

-- NDF: so quem ficou "apto" (soma das NDAs entre 10 e 14, frequencia ok); ~80% ja fizeram
insert into notas (avaliacao_id, aluno_id, versao, valor, status, lancado_por)
select a.id, d.aluno_id, 1, round((2 + 8 * pg_temp.rnd('ndf:' || d.aluno_id || ':' || d.turma_id)) * 2) / 2,
       'lancado', tu.docente_id
from desempenho_aluno d
join turmas tu on tu.id = d.turma_id
join avaliacoes a on a.turma_id = d.turma_id and a.nda = 'NDF'
where d.situacao = 'apto_ndf' and pg_temp.rnd('ndf?:' || d.aluno_id || ':' || d.turma_id) < 0.8;

-- ---------- financeiro ----------
insert into mensalidades (aluno_id, competencia, valor, vencimento, status)
select p.id, make_date(2026, m, 1), 650, make_date(2026, m, 10),
  case when m <= 10 then (case when pg_temp.rnd('mens:' || p.n || ':' || m) < 0.85 then 'paga' else 'atrasada' end)::status_mensalidade
       else 'aberta'::status_mensalidade end
from pessoas p cross join generate_series(8, 12) m
where p.papel = 'aluno'
order by p.n, m;

-- ---------- solicitacoes em pontos variados do fluxo ----------
create temp table sol as
select s.n, a.id as aluno_id, t.id as tipo_id, t.valor,
  array_remove(array['solicitada', 'em_processo',
    case when t.valor > 0 then 'aguardando_pagamento' end, case when t.valor > 0 then 'pagamento_confirmado' end,
    case when t.exige_assinatura_direcao then 'aguardando_direcao' end, case when t.exige_assinatura_direcao then 'assinado' end,
    'entregue'], null) as etapas,
  0 as k
from generate_series(1, 24) s(n)
join pessoas a on a.papel = 'aluno' and a.n = ((s.n * 5) % 60) + 1
join tipos_solicitacao t on t.id = 1 + floor(pg_temp.rnd('tipo:' || s.n) * 29)::int;
update sol set k = 1 + floor(pg_temp.rnd('etapa:' || n) * array_length(etapas, 1))::int;

insert into solicitacoes (id, aluno_id, tipo_id, valor, status, descricao, informacoes, criado_em,
  enviado_financeiro_em, pagamento_confirmado_em, pagamento_confirmado_por,
  enviado_direcao_em, assinado_em, assinado_por, entregue_em)
select s.n, s.aluno_id, s.tipo_id, s.valor, s.etapas[s.k]::status_solicitacao, 'Solicitacao ficticia ' || s.n,
  case when s.k >= 2 then 'Informacoes do processo (dado ficticio)' end,
  timestamp '2026-11-10 09:00' + interval '1 day',
  case when p.pf <= s.k then timestamp '2026-11-10 09:00' + p.pf * interval '1 day' end,
  case when p.pc <= s.k then timestamp '2026-11-10 09:00' + p.pc * interval '1 day' end,
  case when p.pc <= s.k then (select id from pessoas where papel = 'financeiro') end,
  case when p.pd <= s.k then timestamp '2026-11-10 09:00' + p.pd * interval '1 day' end,
  case when p.pa <= s.k then timestamp '2026-11-10 09:00' + p.pa * interval '1 day' end,
  case when p.pa <= s.k then (select id from pessoas where papel = 'direcao') end,
  case when p.pe <= s.k then timestamp '2026-11-10 09:00' + p.pe * interval '1 day' end
from sol s
cross join lateral (select array_position(s.etapas, 'aguardando_pagamento') as pf,
                           array_position(s.etapas, 'pagamento_confirmado') as pc,
                           array_position(s.etapas, 'aguardando_direcao') as pd,
                           array_position(s.etapas, 'assinado') as pa,
                           array_position(s.etapas, 'entregue') as pe) p;

-- historico coerente com o caminho percorrido (o gatilho de insercao gerou so um evento, que e substituido)
delete from solicitacao_eventos;
insert into solicitacao_eventos (solicitacao_id, autor_id, status, comentario, criado_em)
select s.n,
  case e.stage when 'solicitada' then s.aluno_id
               when 'pagamento_confirmado' then (select id from pessoas where papel = 'financeiro')
               when 'assinado' then (select id from pessoas where papel = 'direcao')
               else (select id from pessoas where papel = 'secretaria') end,
  e.stage::status_solicitacao,
  case when e.i = 1 then 'solicitacao criada' end,
  timestamp '2026-11-10 09:00' + e.i * interval '1 day'
from sol s cross join lateral unnest(s.etapas) with ordinality as e(stage, i)
where e.i <= s.k;

-- ---------- atividades e entregas ----------
insert into atividades (turma_id, titulo, descricao, prazo, criado_por)
select t.id, 'Atividade ' || n || ' (' || d.nome || ')', 'Descricao ficticia',
       timestamptz '2026-11-15 23:59:00-03' + (n - 1) * interval '30 days', t.docente_id
from turmas t join disciplinas d on d.id = t.disciplina_id cross join generate_series(1, 2) n
order by t.id, n;
insert into entregas (atividade_id, aluno_id, arquivo_url)
select at.id, m.aluno_id, 'ficticio://entregas/' || m.id || '-' || at.id || '.pdf'
from matriculas m join atividades at on at.turma_id = m.turma_id
where pg_temp.rnd('ent:' || m.id || ':' || at.id) < 0.6;

-- ---------- fechamento ----------
select setval(pg_get_serial_sequence('public.cursos', 'id'), (select max(id) from cursos));
select setval(pg_get_serial_sequence('public.disciplinas', 'id'), (select max(id) from disciplinas));
select setval(pg_get_serial_sequence('public.tipos_solicitacao', 'id'), (select max(id) from tipos_solicitacao));
select setval(pg_get_serial_sequence('public.turmas', 'id'), (select max(id) from turmas));
select setval(pg_get_serial_sequence('public.solicitacoes', 'id'), (select max(id) from solicitacoes));
-- a carga nao deve poluir a auditoria (so acoes de usuarios)
delete from audit_log where id > (select audit_id from _ini);

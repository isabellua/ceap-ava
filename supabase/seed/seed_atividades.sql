-- Atividades, entregas e materiais FICTICIOS. Rodar depois de seed.sql.
-- Pode ser rodado de novo: apaga e recria so estas tres tabelas.
-- Disciplinas com regime NDA/NDF: uma atividade para cada exercicio do AVA (liga a nota ao item de avaliacao).
-- Demais disciplinas: 2 atividades genericas. Aluno so "entrega" o que tem nota; nas genericas, 60%.
create function pg_temp.rnd(k text) returns numeric language sql immutable as $$
  select (('x' || substr(md5('ceap-ava-2026:' || k), 1, 7))::bit(28)::int)::numeric / 268435456
$$;

delete from entregas;
delete from atividades;
delete from materiais;

insert into atividades (turma_id, titulo, descricao, prazo, criado_por, criado_em, avaliacao_id)
select a.turma_id,
       'Exercício ' || a.ordem || ' da ' || (case a.nda when 'NDA1' then '1ª' else '2ª' end) || ' NDA',
       'Exercício avaliativo com 5 questões de 0,2 ponto cada.',
       a.prazo, t.docente_id, a.prazo - interval '14 days', a.id
from (
  select av.id, av.turma_id, av.nda,
         row_number() over (partition by av.turma_id, av.nda order by av.id) as ordem,
         (case av.nda when 'NDA1' then timestamptz '2026-09-01 23:59:00-03' else timestamptz '2026-10-27 23:59:00-03' end)
           + row_number() over (partition by av.turma_id, av.nda order by av.id) * interval '7 days' as prazo
  from avaliacoes av where av.tipo = 'atividade_ava') a
join turmas t on t.id = a.turma_id
order by a.turma_id, a.id;

insert into atividades (turma_id, titulo, descricao, prazo, criado_por, criado_em)
select t.id, 'Atividade ' || n, 'Atividade da disciplina (dado fictício).',
       timestamptz '2026-11-15 23:59:00-03' + (n - 1) * interval '14 days', t.docente_id, timestamptz '2026-11-01 10:00:00-03'
from turmas t cross join generate_series(1, 2) n
where not exists (select 1 from avaliacoes a where a.turma_id = t.id)
order by t.id, n;

insert into entregas (atividade_id, aluno_id, arquivo_url, enviado_em)
select at.id, m.aluno_id, 'ficticio://entregas/' || m.id || '-' || at.id || '.pdf',
       at.prazo - (pg_temp.rnd('hent:' || m.id || ':' || at.id)::float8 * 4) * interval '1 day'
from matriculas m
join atividades at on at.turma_id = m.turma_id
where case when at.avaliacao_id is not null
           then exists (select 1 from notas n where n.avaliacao_id = at.avaliacao_id and n.aluno_id = m.aluno_id and n.valor > 0)
           else pg_temp.rnd('ent:' || m.id || ':' || at.id) < 0.6 end
order by m.id, at.id;

insert into materiais (turma_id, titulo, tipo, arquivo_url, publicado_por, publicado_em)
select t.id, m.titulo, 'pdf', 'ficticio://materiais/' || t.id || '-' || m.ord || '.pdf', t.docente_id,
       timestamptz '2026-08-10 09:00:00-03'
         + (m.ord * 18 + floor(pg_temp.rnd('mat:' || t.id || ':' || m.ord) * 6)::int) * interval '1 day'
from turmas t
cross join (values (1, 'Plano de ensino'), (2, 'Slides da Unidade I'), (3, 'Lista de leituras'),
                   (4, 'Roteiro de estudo para a prova')) m(ord, titulo)
order by t.id, m.ord;

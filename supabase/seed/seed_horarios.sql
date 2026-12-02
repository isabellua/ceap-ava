-- Horarios sem choque: dentro de cada curso (o aluno pode ter turmas de semestres diferentes), cada turma ganha um dia da semana diferente.
-- A 6a turma do grupo (se houver) usa o 3o horario (21:00) para nao bater com as outras.
-- Re-executavel: apaga e refaz todos os horarios.
delete from horarios;

with ordem as (
  select t.id, row_number() over (partition by d.curso_id order by t.id) - 1 as r
  from turmas t join disciplinas d on d.id = t.disciplina_id
),
def as (
  select id, r,
         1 + (r % 5) as dia,
         case when r >= 5 then 1 when (('x' || substr(md5('qtd' || id), 1, 6))::bit(24)::int % 10) < 8 then 2 else 1 end as qtd
  from ordem
)
insert into horarios (turma_id, dia_semana, inicio, fim)
select d.id, d.dia, s.i, s.f
from def d
join (values (1, time '19:10', time '20:00'), (2, time '20:00', time '20:50'), (3, time '21:00', time '21:50')) s(ord, i, f)
  on (d.r < 5 and s.ord <= d.qtd) or (d.r >= 5 and s.ord = 3);

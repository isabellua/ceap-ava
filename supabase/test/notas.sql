-- Testes do sistema de avaliacao NDA/NDF, com os numeros da tabela do documento do CEAP.
-- Roda como superusuario (sem RLS). Qualquer falha aborta com erro.
create function pg_temp.chk(msg text, cond boolean) returns void language plpgsql as $$
begin
  if cond is not true then raise exception 'FALHOU: %', msg; end if;
  raise notice 'ok    %', msg;
end $$;

do $$
declare
  v_curso int; v_disc int; v_turma int; v_turma_nulo int; v_n int;
  v_aluno uuid := md5('teste-notas-aluno')::uuid;
  v_doc uuid := md5('teste-notas-docente')::uuid;
  ids int[]; r record; s record; ok boolean;
begin
  insert into auth.users (id) values (v_aluno), (v_doc);
  insert into perfis (id, nome, papel) values (v_aluno, 'Aluno Notas', 'aluno'), (v_doc, 'Docente Notas', 'docente');
  insert into cursos (nome, semestres) values ('CURSO TESTE NOTAS', 8) returning id into v_curso;
  insert into disciplinas (curso_id, nome, carga_horaria_aulas) values (v_curso, 'DISC TESTE', 40) returning id into v_disc;
  insert into turmas (periodo, disciplina_id, codigo, semestre, regime, docente_id)
    values ((select codigo from periodos_letivos limit 1), v_disc, '3TST', 3, 'NDA_NDF', v_doc) returning id into v_turma;
  insert into turmas (periodo, disciplina_id, codigo, semestre, regime)
    values ((select codigo from periodos_letivos limit 1), v_disc, '8TST', 8, null) returning id into v_turma_nulo;
  insert into matriculas (aluno_id, turma_id) values (v_aluno, v_turma), (v_aluno, v_turma_nulo);

  select aplicar_modelo_avaliacao(v_turma) into v_n;
  perform pg_temp.chk('modelo cria os 11 itens da turma', v_n = 11);
  perform pg_temp.chk('modelo nao duplica se aplicado de novo', aplicar_modelo_avaliacao(v_turma) = 0);
  select array_agg(a.id order by a.id) into ids from avaliacoes a where a.turma_id = v_turma;
  -- ids: 1 prova1(7), 2-4 ativ1..3(1), 5 prova2(5), 6-7 ativ(1), 8 projeto(3), 9 NDF(10), 10 2a chamada1(7), 11 2a chamada2(5)

  -- limpa as notas e lanca um conjunto: NDA1 = 10 (7+1+1+1), NDA2 = prova informada
  create temp table cenas (soma numeric, need numeric) on commit drop;
  insert into cenas values (10.0, 8.0), (10.5, 7.5), (11.0, 7.0), (11.5, 6.5), (12.0, 6.0), (12.5, 5.5), (13.0, 5.0), (13.5, 4.5);
  for r in select * from cenas order by soma loop
    delete from notas where aluno_id = v_aluno;
    insert into notas (avaliacao_id, aluno_id, valor) values
      (ids[1], v_aluno, 7), (ids[2], v_aluno, 1), (ids[3], v_aluno, 1), (ids[4], v_aluno, 1), (ids[5], v_aluno, r.soma - 10);
    select * into s from desempenho_aluno where aluno_id = v_aluno and turma_id = v_turma;
    perform pg_temp.chk(format('soma %s: apto a NDF e precisa de %s (tabela do documento)', r.soma, r.need),
      s.situacao = 'apto_ndf' and s.nota_necessaria_ndf = r.need);
  end loop;

  -- aprovacao direta (14 a 20)
  delete from notas where aluno_id = v_aluno;
  insert into notas (avaliacao_id, aluno_id, valor) values
    (ids[1], v_aluno, 7), (ids[2], v_aluno, 1), (ids[3], v_aluno, 1), (ids[4], v_aluno, 1), (ids[5], v_aluno, 4);
  select * into s from desempenho_aluno where aluno_id = v_aluno and turma_id = v_turma;
  perform pg_temp.chk('soma 14: aprovacao direta, sem nota de NDF necessaria', s.situacao = 'aprovado_direto' and s.nota_necessaria_ndf is null);
  insert into notas (avaliacao_id, aluno_id, valor) values (ids[9], v_aluno, 0);
  select * into s from desempenho_aluno where aluno_id = v_aluno and turma_id = v_turma;
  perform pg_temp.chk('soma 14 com NDF lancada: continua aprovacao direta', s.situacao = 'aprovado_direto');

  -- NDF
  delete from notas where aluno_id = v_aluno;
  insert into notas (avaliacao_id, aluno_id, valor) values
    (ids[1], v_aluno, 7), (ids[2], v_aluno, 1), (ids[3], v_aluno, 1), (ids[4], v_aluno, 1), (ids[5], v_aluno, 3.5), (ids[9], v_aluno, 4.5);
  select * into s from desempenho_aluno where aluno_id = v_aluno and turma_id = v_turma;
  perform pg_temp.chk('13,5 + NDF 4,5 = 18: aprovado pela NDF', s.situacao = 'aprovado_ndf');
  insert into notas (avaliacao_id, aluno_id, versao, valor) values (ids[9], v_aluno, 2, 4.4);
  select * into s from desempenho_aluno where aluno_id = v_aluno and turma_id = v_turma;
  perform pg_temp.chk('13,5 + NDF 4,4 = 17,9: reprovado na NDF (usa a ultima versao da nota)', s.situacao = 'reprovado_ndf');

  -- reprovacao direta (abaixo de 10)
  delete from notas where aluno_id = v_aluno;
  insert into notas (avaliacao_id, aluno_id, valor) values
    (ids[1], v_aluno, 6.5), (ids[2], v_aluno, 1), (ids[3], v_aluno, 1), (ids[4], v_aluno, 1), (ids[5], v_aluno, 0);
  select * into s from desempenho_aluno where aluno_id = v_aluno and turma_id = v_turma;
  perform pg_temp.chk('soma 9,5: reprovacao direta', s.situacao = 'reprovado_nda');

  -- em andamento: 2a NDA ainda sem prova
  delete from notas where aluno_id = v_aluno;
  insert into notas (avaliacao_id, aluno_id, valor) values (ids[1], v_aluno, 7), (ids[2], v_aluno, 1);
  select * into s from desempenho_aluno where aluno_id = v_aluno and turma_id = v_turma;
  perform pg_temp.chk('2a NDA sem prova: em andamento', s.situacao = 'em_andamento');

  -- 2a chamada: aluno faltou na prova da 1a NDA; vale 7 pontos somados aos exercicios do AVA
  delete from notas where aluno_id = v_aluno;
  insert into notas (avaliacao_id, aluno_id, valor) values
    (ids[10], v_aluno, 6), (ids[2], v_aluno, 1), (ids[3], v_aluno, 1), (ids[4], v_aluno, 1), (ids[5], v_aluno, 4);
  select * into s from desempenho_aluno where aluno_id = v_aluno and turma_id = v_turma;
  perform pg_temp.chk('2a chamada substitui a prova faltada: NDA1 = 6 + 3 = 9', s.nda1 = 9 and s.soma_nda = 13);

  -- limites do item
  begin
    insert into notas (avaliacao_id, aluno_id, versao, valor) values (ids[1], v_aluno, 2, 7.5);
    ok := false;
  exception when others then ok := true;
  end;
  perform pg_temp.chk('nota acima do maximo do item e recusada (prova da 1a NDA vale 7)', ok);
  begin
    insert into avaliacoes (turma_id, nome, nda, tipo, pontos_max) values (v_turma, 'x', 'NDF', 'segunda_chamada', 10);
    ok := false;
  exception when others then ok := true;
  end;
  perform pg_temp.chk('nao existe 2a chamada para NDF', ok);

  -- frequencia: 75% de 40 horas-aula = no maximo 10 faltas
  delete from notas where aluno_id = v_aluno;
  insert into notas (avaliacao_id, aluno_id, valor) values
    (ids[1], v_aluno, 7), (ids[2], v_aluno, 1), (ids[3], v_aluno, 1), (ids[4], v_aluno, 1), (ids[5], v_aluno, 5), (ids[6], v_aluno, 1), (ids[7], v_aluno, 1), (ids[8], v_aluno, 3);
  insert into aulas (turma_id, data) values (v_turma, '2026-09-01');
  insert into frequencias (aula_id, aluno_id, faltas) select id, v_aluno, 10 from aulas where turma_id = v_turma;
  select * into s from desempenho_aluno where aluno_id = v_aluno and turma_id = v_turma;
  perform pg_temp.chk('10 faltas em 40 (75% exato) e nota 20: aprovado direto', s.situacao = 'aprovado_direto' and s.freq_pct = 0.75);
  update frequencias set faltas = 11 where aluno_id = v_aluno;
  select * into s from desempenho_aluno where aluno_id = v_aluno and turma_id = v_turma;
  perform pg_temp.chk('11 faltas em 40 (abaixo de 75%): reprovado por frequencia mesmo com nota 20', s.situacao = 'reprovado_frequencia');

  -- regime nao cadastrado
  select * into s from desempenho_aluno where aluno_id = v_aluno and turma_id = v_turma_nulo;
  perform pg_temp.chk('turma sem regime (ex.: ultimos semestres): regra a definir, sem inventar nota', s.situacao = 'regra_a_definir');

  -- o gerador de dados nao pode divergir do modelo
  perform pg_temp.chk('turmas da base fictícia seguem exatamente o modelo de itens',
    not exists (
      select 1 from turmas t where t.regime = 'NDA_NDF' and t.id <> v_turma and (
        exists (select nome, nda, tipo, pontos_max from avaliacoes a where a.turma_id = t.id
                except select nome, nda, tipo, pontos_max from modelos_avaliacao where regime = 'NDA_NDF')
        or exists (select nome, nda, tipo, pontos_max from modelos_avaliacao where regime = 'NDA_NDF'
                   except select nome, nda, tipo, pontos_max from avaliacoes a where a.turma_id = t.id))));
  perform pg_temp.chk('base fictícia: curso de 8 semestres usa o regime so ate o 6o; curso de 10 ate o 8o',
    not exists (
      select 1 from turmas t join disciplinas d on d.id = t.disciplina_id join cursos c on c.id = d.curso_id
      where c.nome <> 'CURSO TESTE NOTAS' and ((t.semestre <= c.semestres - 2) <> (t.regime is not null))));
  raise notice 'TODOS OS TESTES DE NOTAS PASSARAM';
end $$;

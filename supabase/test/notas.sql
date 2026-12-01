-- Testes do sistema de avaliacao NDA/NDF: tabela do documento do CEAP e boletim real do periodo 20261.
-- Roda como superusuario (sem RLS). Qualquer falha aborta com erro.
create function pg_temp.chk(msg text, cond boolean) returns void language plpgsql as $$
begin
  if cond is not true then raise exception 'FALHOU: %', msg; end if;
  raise notice 'ok    %', msg;
end $$;

do $$
declare
  v_curso int; v_disc int; v_turma int; v_nulo int; v_proj int; v_n int;
  v_aluno uuid := md5('teste-notas-aluno')::uuid;
  v_doc uuid := md5('teste-notas-docente')::uuid;
  ids int[]; r record; s record; ok boolean; v_aula int;
begin
  insert into auth.users (id) values (v_aluno), (v_doc);
  insert into perfis (id, nome, papel) values (v_aluno, 'Aluno Notas', 'aluno'), (v_doc, 'Docente Notas', 'docente');
  insert into cursos (nome, semestres) values ('CURSO TESTE NOTAS', 8) returning id into v_curso;
  insert into disciplinas (curso_id, nome, carga_horaria_aulas) values (v_curso, 'DISC TESTE', 40) returning id into v_disc;
  insert into turmas (periodo, disciplina_id, codigo, semestre, regime, docente_id)
    values ((select codigo from periodos_letivos limit 1), v_disc, '3TST', 3, 'NDA_NDF', v_doc) returning id into v_turma;
  insert into turmas (periodo, disciplina_id, codigo, semestre, regime)
    values ((select codigo from periodos_letivos limit 1), v_disc, '8TST', 8, null) returning id into v_nulo;
  insert into matriculas (aluno_id, turma_id) values (v_aluno, v_turma), (v_aluno, v_nulo);

  select aplicar_modelo_avaliacao(v_turma) into v_n;
  perform pg_temp.chk('modelo cria os 12 itens da turma', v_n = 12);
  perform pg_temp.chk('modelo nao duplica se aplicado de novo', aplicar_modelo_avaliacao(v_turma) = 0);
  select array_agg(a.id order by a.id) into ids from avaliacoes a where a.turma_id = v_turma;
  -- ids: 1 prova1(7), 2-4 exercicios(1), 5 prova2(5), 6-7 exercicios(1), 8 interdisciplinar(3), 9 NDF(10),
  --      10 2a chamada NDA1(7), 11 2a chamada NDA2(5), 12 extra(0,5)

  -- ===== tabela do documento: soma das NDAs (10 a 13,5) e nota necessaria na NDF =====
  create temp table cenas (soma numeric, need numeric) on commit drop;
  insert into cenas values (10.0, 8.0), (10.5, 7.5), (11.0, 7.0), (11.5, 6.5), (12.0, 6.0), (12.5, 5.5), (13.0, 5.0), (13.5, 4.5);
  for r in select * from cenas order by soma loop
    delete from notas where aluno_id = v_aluno;
    insert into notas (avaliacao_id, aluno_id, valor) values
      (ids[1], v_aluno, 7), (ids[2], v_aluno, 1), (ids[3], v_aluno, 1), (ids[4], v_aluno, 1), (ids[5], v_aluno, r.soma - 10);
    select * into s from desempenho_aluno where aluno_id = v_aluno and turma_id = v_turma;
    perform pg_temp.chk(format('soma %s: apto a NDF e precisa de %s (tabela do documento)', r.soma, r.need),
      s.situacao = 'apto_ndf' and s.nota_necessaria_ndf = r.need and s.media_final is null);
  end loop;

  -- ===== boletim real do 20261: arredondamento para cima de 0,5 em 0,5, teto 10, resultado = soma / 2 =====
  -- (linha: prova1, exercicios1 (3 itens), interdisciplinar, prova2, exercicios2 (2 itens), extra) -> NDA1, NDA2, parcial, final
  create temp table boletim (nome text, p1 numeric, e1a numeric, e1b numeric, e1c numeric, interd numeric,
    p2 numeric, e2a numeric, e2b numeric, extra numeric, nda1 numeric, nda2 numeric, parcial numeric, final numeric) on commit drop;
  insert into boletim values
    ('ADM SIST. INFORMACOES GERENCIAIS', 7.0, 1, 1, 0.8, 3.0, 5.0, 1, 0.8, 0.5, 10.0, 10.0, 20.0, 10.00),
    ('GESTAO DE PESSOAS',                5.0, 1, 1, 0.2, 3.0, 4.5, 1, 1.0, 0.5,  7.5, 10.0, 17.5,  8.75),
    ('MARKETING',                        7.0, 1, 1, 1.0, 3.0, 2.5, 1, 0.6, 0.5, 10.0,  8.0, 18.0,  9.00),
    ('ADM ESTRATEGICA',                  5.0, 1, 1, 0.8, 3.0, 2.5, 1, 0.8, 0.5,  8.0,  8.0, 16.0,  8.00),
    ('DIREITO TRABALHISTA',              5.0, 1, 1, 1.0, 3.0, 4.75, 1, 1.0, 0.5, 8.0, 10.0, 18.0,  9.00);
  for r in select * from boletim loop
    delete from notas where aluno_id = v_aluno;
    insert into notas (avaliacao_id, aluno_id, valor) values
      (ids[1], v_aluno, r.p1), (ids[2], v_aluno, r.e1a), (ids[3], v_aluno, r.e1b), (ids[4], v_aluno, r.e1c),
      (ids[8], v_aluno, r.interd), (ids[5], v_aluno, r.p2), (ids[6], v_aluno, r.e2a), (ids[7], v_aluno, r.e2b),
      (ids[12], v_aluno, r.extra);
    select * into s from desempenho_aluno where aluno_id = v_aluno and turma_id = v_turma;
    perform pg_temp.chk(format('boletim %s: NDA1 %s, NDA2 %s, parcial %s, resultado final %s', r.nome, r.nda1, r.nda2, r.parcial, r.final),
      s.nda1 = r.nda1 and s.nda2 = r.nda2 and s.soma_nda = r.parcial and s.media_final = r.final);
  end loop;

  -- ===== aprovacao direta e NDF =====
  delete from notas where aluno_id = v_aluno;
  insert into notas (avaliacao_id, aluno_id, valor) values
    (ids[1], v_aluno, 7), (ids[2], v_aluno, 1), (ids[3], v_aluno, 1), (ids[4], v_aluno, 1), (ids[5], v_aluno, 4);
  select * into s from desempenho_aluno where aluno_id = v_aluno and turma_id = v_turma;
  perform pg_temp.chk('soma 14: aprovacao direta, sem nota de NDF necessaria, final 7,00',
    s.situacao = 'aprovado_direto' and s.nota_necessaria_ndf is null and s.media_final = 7);
  insert into notas (avaliacao_id, aluno_id, valor) values (ids[9], v_aluno, 0);
  select * into s from desempenho_aluno where aluno_id = v_aluno and turma_id = v_turma;
  perform pg_temp.chk('soma 14 com NDF lancada: continua aprovacao direta', s.situacao = 'aprovado_direto' and s.media_final = 7);

  delete from notas where aluno_id = v_aluno;
  insert into notas (avaliacao_id, aluno_id, valor) values
    (ids[1], v_aluno, 7), (ids[2], v_aluno, 1), (ids[3], v_aluno, 1), (ids[4], v_aluno, 1), (ids[5], v_aluno, 3.5), (ids[9], v_aluno, 4.5);
  select * into s from desempenho_aluno where aluno_id = v_aluno and turma_id = v_turma;
  perform pg_temp.chk('13,5 + NDF 4,5 = 18: aprovado pela NDF', s.situacao = 'aprovado_ndf');
  perform pg_temp.chk('media com NDF = 18 / 3 = 6,00 (confirmado pelo autor)', s.media_final = 6);
  insert into notas (avaliacao_id, aluno_id, versao, valor) values (ids[9], v_aluno, 2, 10);
  select * into s from desempenho_aluno where aluno_id = v_aluno and turma_id = v_turma;
  perform pg_temp.chk('NDF so completa o necessario: 13,5 + NDF 10 da resultado 7,83, nunca 10', s.media_final = 7.83);
  delete from notas where aluno_id = v_aluno and avaliacao_id = ids[9] and versao = 2;
  insert into notas (avaliacao_id, aluno_id, versao, valor) values (ids[9], v_aluno, 2, 4.4);
  select * into s from desempenho_aluno where aluno_id = v_aluno and turma_id = v_turma;
  perform pg_temp.chk('13,5 + NDF 4,4 = 17,9: reprovado na NDF (usa a ultima versao da nota)', s.situacao = 'reprovado_ndf');

  delete from notas where aluno_id = v_aluno;
  insert into notas (avaliacao_id, aluno_id, valor) values
    (ids[1], v_aluno, 6.5), (ids[2], v_aluno, 1), (ids[3], v_aluno, 1), (ids[4], v_aluno, 1), (ids[5], v_aluno, 0);
  select * into s from desempenho_aluno where aluno_id = v_aluno and turma_id = v_turma;
  perform pg_temp.chk('soma 9,5: reprovacao direta', s.situacao = 'reprovado_nda');

  delete from notas where aluno_id = v_aluno;
  insert into notas (avaliacao_id, aluno_id, valor) values (ids[1], v_aluno, 7), (ids[2], v_aluno, 1);
  select * into s from desempenho_aluno where aluno_id = v_aluno and turma_id = v_turma;
  perform pg_temp.chk('2a NDA sem prova: em andamento, sem resultado final', s.situacao = 'em_andamento' and s.media_final is null);

  -- ===== 2a chamada: so uma por aluno e disciplina =====
  delete from notas where aluno_id = v_aluno;
  insert into notas (avaliacao_id, aluno_id, valor) values
    (ids[10], v_aluno, 6), (ids[2], v_aluno, 1), (ids[3], v_aluno, 1), (ids[4], v_aluno, 1), (ids[5], v_aluno, 4);
  select * into s from desempenho_aluno where aluno_id = v_aluno and turma_id = v_turma;
  perform pg_temp.chk('2a chamada substitui a prova faltada: NDA1 = 6 + 3 = 9 e aparece na coluna 2a Cham',
    s.nda1 = 9 and s.soma_nda = 13 and s.segunda_chamada = 6);
  begin
    insert into notas (avaliacao_id, aluno_id, valor) values (ids[11], v_aluno, 3); ok := false;
  exception when others then ok := true;
  end;
  perform pg_temp.chk('segunda prova de 2a chamada na mesma disciplina e recusada', ok);
  insert into notas (avaliacao_id, aluno_id, versao, valor) values (ids[10], v_aluno, 2, 6.5);
  perform pg_temp.chk('corrigir a nota da mesma 2a chamada (nova versao) e permitido', true);

  -- ===== limites =====
  begin
    insert into notas (avaliacao_id, aluno_id, versao, valor) values (ids[1], v_aluno, 2, 7.5); ok := false;
  exception when others then ok := true;
  end;
  perform pg_temp.chk('nota acima do maximo do item e recusada (prova da 1a NDA vale 7)', ok);
  begin
    insert into avaliacoes (turma_id, nome, nda, tipo, pontos_max) values (v_turma, 'x', 'NDF', 'segunda_chamada', 10); ok := false;
  exception when others then ok := true;
  end;
  perform pg_temp.chk('nao existe 2a chamada para NDF', ok);

  -- ===== frequencia: 75% de 40 aulas de 50 min = no maximo 10 faltas =====
  delete from notas where aluno_id = v_aluno;
  insert into notas (avaliacao_id, aluno_id, valor) values
    (ids[1], v_aluno, 7), (ids[2], v_aluno, 1), (ids[3], v_aluno, 1), (ids[4], v_aluno, 1), (ids[5], v_aluno, 5),
    (ids[6], v_aluno, 1), (ids[7], v_aluno, 1), (ids[8], v_aluno, 3);
  for r in select g from generate_series(1, 6) g loop
    insert into aulas (turma_id, data, horas_aula) values (v_turma, date '2026-09-01' + r.g * 7, 2) returning id into v_aula;
    insert into frequencias (aula_id, aluno_id, faltas) values (v_aula, v_aluno, case when r.g <= 5 then 2 else 0 end);
  end loop;
  select * into s from desempenho_aluno where aluno_id = v_aluno and turma_id = v_turma;
  perform pg_temp.chk('10 faltas em 40 (75% exato) e nota 20: aprovado direto', s.situacao = 'aprovado_direto' and s.freq_pct = 0.75);
  update frequencias set faltas = 1 where aluno_id = v_aluno and aula_id = v_aula;
  select * into s from desempenho_aluno where aluno_id = v_aluno and turma_id = v_turma;
  perform pg_temp.chk('11 faltas em 40 (abaixo de 75%): reprovado por frequencia mesmo com nota 20', s.situacao = 'reprovado_frequencia');
  begin
    update frequencias set faltas = 3 where aluno_id = v_aluno and aula_id = v_aula; ok := false;
  exception when others then ok := true;
  end;
  perform pg_temp.chk('3 faltas em um dia de 2 aulas e recusado (falta conta por aula de 50 min)', ok);
  update aulas set horas_aula = 1 where id = v_aula;
  update frequencias set faltas = 1 where aula_id = v_aula and aluno_id = v_aluno;
  perform pg_temp.chk('dia com 1 aula: no maximo 1 falta', (select faltas from frequencias where aula_id = v_aula) = 1);

  -- ===== Projeto de Extensao Interdisciplinar: sem NDA proprio, so frequencia =====
  insert into turmas (periodo, disciplina_id, codigo, semestre, regime)
    values ((select codigo from periodos_letivos limit 1), v_disc, '3PRJ', 3, 'PROJETO_EXTENSAO') returning id into v_proj;
  insert into matriculas (aluno_id, turma_id) values (v_aluno, v_proj);
  select * into s from desempenho_aluno where aluno_id = v_aluno and turma_id = v_proj;
  perform pg_temp.chk('projeto de extensao: sem nota propria (os 3 pontos entram em cada disciplina)', s.situacao = 'sem_nota_propria' and s.media_final is null);
  insert into aulas (turma_id, data, horas_aula) select v_proj, date '2026-09-01' + g * 7, 2 from generate_series(1, 6) g;
  insert into frequencias (aula_id, aluno_id, faltas) select id, v_aluno, 2 from aulas where turma_id = v_proj;
  select * into s from desempenho_aluno where aluno_id = v_aluno and turma_id = v_proj;
  perform pg_temp.chk('projeto de extensao: 12 faltas em 40 reprova por frequencia', s.situacao = 'reprovado_frequencia');
  insert into avaliacoes (turma_id, nome, nda, tipo, pontos_max, formato, modalidade)
    values (v_turma, 'Projeto em grupo', 'NDA2', 'projeto_interdisciplinar', 3, 'artigo', 'grupo');
  perform pg_temp.chk('professor define formato e modalidade do projeto', true);
  begin
    insert into avaliacoes (turma_id, nome, nda, tipo, pontos_max, formato) values (v_turma, 'x', 'NDA2', 'projeto_interdisciplinar', 3, 'video'); ok := false;
  exception when others then ok := true;
  end;
  perform pg_temp.chk('formato fora da lista (apresentacao, artigo, outro) e recusado', ok);

  -- ===== regime nao cadastrado e consistencia com o gerador de dados =====
  select * into s from desempenho_aluno where aluno_id = v_aluno and turma_id = v_nulo;
  perform pg_temp.chk('turma sem regime (ex.: ultimos semestres): regra a definir, sem inventar nota', s.situacao = 'regra_a_definir');
  perform pg_temp.chk('turmas da base ficticia seguem exatamente o modelo de itens',
    not exists (
      select 1 from turmas t where t.regime = 'NDA_NDF' and t.id <> v_turma and (
        exists (select nome, nda, tipo, pontos_max from avaliacoes a where a.turma_id = t.id
                except select nome, nda, tipo, pontos_max from modelos_avaliacao where regime = 'NDA_NDF')
        or exists (select nome, nda, tipo, pontos_max from modelos_avaliacao where regime = 'NDA_NDF'
                   except select nome, nda, tipo, pontos_max from avaliacoes a where a.turma_id = t.id))));
  perform pg_temp.chk('base ficticia: curso de 8 semestres usa o regime so ate o 6o; curso de 10 ate o 8o',
    not exists (
      select 1 from turmas t join disciplinas d on d.id = t.disciplina_id join cursos c on c.id = d.curso_id
      where c.nome <> 'CURSO TESTE NOTAS' and ((t.semestre <= c.semestres - 2) <> (t.regime is not null))));
  perform pg_temp.chk('base ficticia: nenhum aluno com duas provas de 2a chamada na mesma disciplina',
    not exists (
      select 1 from notas n join avaliacoes a on a.id = n.avaliacao_id where a.tipo = 'segunda_chamada'
      group by n.aluno_id, a.turma_id having count(distinct a.id) > 1));
  raise notice 'TODOS OS TESTES DE NOTAS PASSARAM';
end $$;

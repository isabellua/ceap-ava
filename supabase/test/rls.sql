-- Testes de regras de acesso e fluxo. Qualquer falha aborta com erro.
create schema t;
grant usage on schema t to public;
create function t.su() returns void language plpgsql as $$ begin reset role; end $$;
create function t.as(u uuid) returns void language plpgsql as $$
begin reset role; perform set_config('request.jwt.claim.sub', u::text, true); set local role authenticated; end $$;
create function t.anon() returns void language plpgsql as $$
begin reset role; perform set_config('request.jwt.claim.sub', '', true); set local role anon; end $$;
create function t.ok(msg text, cond boolean) returns void language plpgsql as $$
begin
  if cond is not true then raise exception 'FALHOU: %', msg; end if;
  raise notice 'ok    %', msg;
end $$;
create function t.fails(msg text, q text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then raise notice 'ok    % (bloqueado: %)', msg, sqlerrm; return; end;
  raise exception 'FALHOU (deveria ser bloqueado): %', msg;
end $$;
create function t.rows(q text) returns bigint language plpgsql as $$
declare n bigint; begin execute q; get diagnostics n = row_count; return n; end $$;

do $$
declare
  v_aluno uuid; v_aluno2 uuid; v_turma int; v_doc uuid; v_doc2 uuid;
  v_sec uuid; v_dir uuid; v_fin uuid; v_adm uuid;
  v_exp bigint; v_sol int; v_tp_decl int; v_t1 int; v_t2 int;
  v_av int; v_ativ int; v_nota bigint; v_status text; v_extra int; v_t_out int;
begin
  select m.aluno_id, m.turma_id into v_aluno, v_turma from matriculas m
    where exists (select 1 from avaliacoes a where a.turma_id = m.turma_id) order by m.id limit 1;
  select docente_id into v_doc from turmas where id = v_turma;
  select id into v_doc2 from perfis where papel = 'docente' and id <> v_doc order by id limit 1;
  select id into v_aluno2 from perfis p where papel = 'aluno' and id <> v_aluno
    and not exists (select 1 from matriculas m where m.aluno_id = p.id and m.turma_id = v_turma) order by id limit 1;
  select id into v_sec from perfis where papel = 'secretaria';
  select id into v_dir from perfis where papel = 'direcao';
  select id into v_fin from perfis where papel = 'financeiro';
  select id into v_adm from perfis where papel = 'admin';
  select id into v_tp_decl from tipos_solicitacao where nome = 'DECLARAÇÃO DE MATRÍCULA';
  select id into v_av from avaliacoes where turma_id = v_turma order by id limit 1;
  select id into v_nota from notas where aluno_id = v_aluno order by id limit 1;
  select count(*) into v_exp from notas where aluno_id = v_aluno;

  -- ===== ALUNO =====
  perform t.as(v_aluno);
  perform t.ok('aluno ve so o proprio perfil de aluno', (select count(*) from perfis where papel = 'aluno') = 1);
  perform t.ok('aluno ve so as proprias notas', (select count(*) from notas) = v_exp and v_exp > 0);
  perform t.ok('aluno nao ve mensalidade de outro', (select count(*) from mensalidades where aluno_id <> v_aluno) = 0);
  perform t.ok('aluno nao le audit_log', (select count(*) from audit_log) = 0);
  perform t.fails('aluno nao lanca nota', format('insert into notas (avaliacao_id, aluno_id, valor, lancado_por) values (%s, %L, 10, %L)', v_av, v_aluno, v_aluno));
  perform t.ok('aluno nao altera mensalidade', t.rows(format('update mensalidades set status = ''paga'' where aluno_id = %L', v_aluno)) = 0);

  -- ===== FLUXO COMPLETO: declaracao de matricula (taxa + assinatura da direcao) =====
  insert into solicitacoes (aluno_id, tipo_id) values (v_aluno, v_tp_decl) returning id into v_sol;
  perform t.ok('solicitacao nasce "solicitada" e copia o valor da taxa',
    (select status = 'solicitada' and valor > 0 from solicitacoes where id = v_sol));
  perform t.fails('aluno nao abre solicitacao em nome de outro', format('insert into solicitacoes (aluno_id, tipo_id) values (%L, %s)', v_aluno2, v_tp_decl));
  perform t.fails('aluno nao abre o processo no lugar da secretaria', format('update solicitacoes set status = ''em_processo'' where id = %s', v_sol));
  perform t.as(v_fin);
  perform t.ok('financeiro ainda nao ve a solicitacao', (select count(*) from solicitacoes where id = v_sol) = 0);
  perform t.as(v_dir);
  perform t.ok('direcao ainda nao ve a solicitacao', (select count(*) from solicitacoes where id = v_sol) = 0);

  perform t.as(v_sec);
  update solicitacoes set status = 'em_processo', informacoes = 'Matricula ativa, 5o periodo' where id = v_sol;
  perform t.fails('secretaria nao entrega sem pagamento', format('update solicitacoes set status = ''entregue'' where id = %s', v_sol));
  perform t.fails('secretaria nao pula para a direcao sem pagamento', format('update solicitacoes set status = ''aguardando_direcao'' where id = %s', v_sol));
  update solicitacoes set status = 'aguardando_pagamento' where id = v_sol;

  perform t.as(v_fin);
  perform t.ok('financeiro ve a solicitacao na sua caixa', (select count(*) from solicitacoes where id = v_sol) = 1);
  perform t.fails('financeiro nao edita as informacoes', format('update solicitacoes set informacoes = ''x'' where id = %s', v_sol));
  update solicitacoes set status = 'pagamento_confirmado' where id = v_sol;
  perform t.ok('financeiro confirma pagamento (com carimbo)',
    (select status = 'pagamento_confirmado' and pagamento_confirmado_por = v_fin and pagamento_confirmado_em is not null from solicitacoes where id = v_sol));
  perform t.ok('financeiro nao mexe mais depois de confirmar', t.rows(format('update solicitacoes set status = ''entregue'' where id = %s', v_sol)) = 0);

  perform t.as(v_sec);
  perform t.fails('secretaria nao entrega: tipo exige assinatura da direcao', format('update solicitacoes set status = ''entregue'' where id = %s', v_sol));
  update solicitacoes set status = 'aguardando_direcao' where id = v_sol;

  perform t.as(v_dir);
  perform t.ok('direcao ve a solicitacao para revisar', (select count(*) from solicitacoes where id = v_sol) = 1);
  perform t.as(v_sec);
  perform t.fails('secretaria nao assina no lugar da direcao', format('update solicitacoes set status = ''assinado'' where id = %s', v_sol));
  perform t.as(v_dir);
  update solicitacoes set status = 'assinado' where id = v_sol;
  perform t.ok('direcao assina (com carimbo)', (select assinado_por = v_dir and assinado_em is not null from solicitacoes where id = v_sol));
  perform t.ok('direcao nao entrega ao aluno', t.rows(format('update solicitacoes set status = ''entregue'' where id = %s', v_sol)) = 0);

  perform t.as(v_sec);
  update solicitacoes set status = 'entregue' where id = v_sol;
  perform t.as(v_aluno);
  perform t.ok('aluno ve o processo entregue e todo o historico',
    (select status = 'entregue' and entregue_em is not null from solicitacoes where id = v_sol)
    and (select count(*) from solicitacao_eventos where solicitacao_id = v_sol) >= 7);
  perform t.ok('aluno nao ve solicitacao de outro', (select count(*) from solicitacoes where aluno_id <> v_aluno) = 0);

  -- ===== CAMINHOS CURTOS (tipos de teste criados pelo financeiro) =====
  perform t.as(v_fin);
  insert into tipos_solicitacao (nome, valor, exige_assinatura_direcao) values ('TESTE ISENTO', 0, false) returning id into v_t1;
  insert into tipos_solicitacao (nome, valor, exige_assinatura_direcao) values ('TESTE ISENTO ASSINADO', 0, true) returning id into v_t2;

  perform t.as(v_aluno);
  insert into solicitacoes (aluno_id, tipo_id) values (v_aluno, v_t1) returning id into v_sol;
  perform t.as(v_sec);
  update solicitacoes set status = 'em_processo' where id = v_sol;
  perform t.fails('tipo sem taxa nao passa pelo financeiro', format('update solicitacoes set status = ''aguardando_pagamento'' where id = %s', v_sol));
  update solicitacoes set status = 'pendente_aluno' where id = v_sol;
  perform t.as(v_aluno);
  update solicitacoes set status = 'em_processo' where id = v_sol;
  perform t.ok('aluno responde pendencia e o processo volta para a secretaria', (select status = 'em_processo' from solicitacoes where id = v_sol));
  perform t.as(v_sec);
  update solicitacoes set status = 'entregue' where id = v_sol;
  perform t.ok('tipo sem taxa e sem assinatura vai direto a entrega', (select status = 'entregue' from solicitacoes where id = v_sol));

  perform t.as(v_aluno);
  insert into solicitacoes (aluno_id, tipo_id) values (v_aluno, v_t2) returning id into v_sol;
  perform t.as(v_sec);
  update solicitacoes set status = 'em_processo' where id = v_sol;
  update solicitacoes set status = 'aguardando_direcao' where id = v_sol;
  perform t.as(v_dir);
  update solicitacoes set status = 'recusada' where id = v_sol;
  perform t.ok('direcao pode recusar', (select status = 'recusada' from solicitacoes where id = v_sol));

  perform t.as(v_aluno);
  insert into solicitacoes (aluno_id, tipo_id) values (v_aluno, v_t1) returning id into v_sol;
  update solicitacoes set status = 'cancelada' where id = v_sol;
  perform t.ok('aluno cancela solicitacao que ainda nao foi aberta', (select status = 'cancelada' from solicitacoes where id = v_sol));

  -- ===== SECRETARIA: dados de aluno e conferencia =====
  perform t.as(v_sec);
  perform t.ok('secretaria altera dado de aluno', t.rows(format('update perfis set nome = nome || '' (editado)'' where id = %L', v_aluno)) = 1);
  perform t.fails('secretaria nao promove aluno a admin', format('update perfis set papel = ''admin'' where id = %L', v_aluno));
  perform t.ok('secretaria nao altera docente', t.rows(format('update perfis set nome = ''x'' where id = %L', v_doc)) = 0);
  perform t.ok('secretaria confere nota', t.rows(format('update notas set status = ''conferido'' where id = %s', v_nota)) = 1);
  perform t.fails('ninguem altera valor de nota', format('update notas set valor = case when valor > 5 then valor - 1 else valor + 1 end where id = %s', v_nota));

  -- ===== DOCENTE e atividades =====
  perform t.su();
  select count(distinct m.aluno_id) into v_exp from matriculas m join turmas t on t.id = m.turma_id where t.docente_id = v_doc;
  perform t.as(v_doc);
  perform t.ok('docente ve so alunos das proprias turmas', (select count(*) from perfis where papel = 'aluno') = v_exp);
  insert into notas (avaliacao_id, aluno_id, versao, valor, lancado_por) values (v_av, v_aluno, 2, 6.5, v_doc);
  perform t.ok('docente lanca nova versao de nota', true);
  perform t.as(v_doc2);
  perform t.fails('outro docente nao lanca nota nessa turma', format('insert into notas (avaliacao_id, aluno_id, versao, valor, lancado_por) values (%s, %L, 3, 1, %L)', v_av, v_aluno, v_doc2));
  perform t.fails('outro docente nao publica atividade nessa turma', format('insert into atividades (turma_id, titulo, prazo) values (%s, ''x'', now() + interval ''7 days'')', v_turma));
  perform t.as(v_aluno);
  perform t.ok('aluno ve a ultima versao da nota', (select valor = 6.5 from notas_atuais where avaliacao_id = v_av));

  perform t.as(v_doc);
  insert into atividades (turma_id, titulo, prazo, criado_por) values (v_turma, 'Trabalho teste', now() + interval '7 days', v_doc) returning id into v_ativ;
  perform t.as(v_aluno);
  perform t.ok('aluno matriculado ve a atividade', (select count(*) from atividades where id = v_ativ) = 1);
  insert into entregas (atividade_id, aluno_id, arquivo_url) values (v_ativ, v_aluno, 'ficticio://entregas/teste.pdf');
  perform t.as(v_aluno2);
  perform t.ok('aluno de fora nao ve a atividade', (select count(*) from atividades where id = v_ativ) = 0);
  perform t.fails('aluno de fora nao entrega', format('insert into entregas (atividade_id, aluno_id, arquivo_url) values (%s, %L, ''x'')', v_ativ, v_aluno2));
  perform t.as(v_doc);
  perform t.ok('docente ve a entrega do aluno', (select count(*) from entregas where atividade_id = v_ativ) = 1);
  perform t.as(v_doc2);
  perform t.ok('outro docente nao ve a entrega', (select count(*) from entregas where atividade_id = v_ativ) = 0);

  -- ===== PONTO EXTRA: raro, so professor da turma ou direcao, com justificativa =====
  select id into v_extra from avaliacoes where turma_id = v_turma and tipo = 'extra';
  perform t.as(v_doc);
  perform t.fails('extra sem justificativa e recusado', format(
    'insert into notas (avaliacao_id, aluno_id, versao, valor, lancado_por) values (%s, %L, (select coalesce(max(versao),0)+1 from notas where avaliacao_id = %s and aluno_id = %L), 0.5, %L)',
    v_extra, v_aluno, v_extra, v_aluno, v_doc));
  insert into notas (avaliacao_id, aluno_id, versao, valor, lancado_por, justificativa)
    values (v_extra, v_aluno, (select coalesce(max(versao),0)+1 from notas where avaliacao_id = v_extra and aluno_id = v_aluno), 0.5, v_doc, 'Caso particular');
  perform t.ok('professor da turma concede extra com justificativa', true);
  perform t.as(v_dir);
  insert into notas (avaliacao_id, aluno_id, versao, valor, lancado_por, justificativa)
    values (v_extra, v_aluno, (select coalesce(max(versao),0)+1 from notas where avaliacao_id = v_extra and aluno_id = v_aluno), 0.5, v_dir, 'Decisao da direcao');
  perform t.ok('direcao concede extra com justificativa', true);
  perform t.fails('direcao nao lanca prova, so extra', format(
    'insert into notas (avaliacao_id, aluno_id, versao, valor, lancado_por) values (%s, %L, 90, 5, %L)', v_av, v_aluno, v_dir));
  perform t.as(v_sec);
  perform t.fails('secretaria nao concede extra', format(
    'insert into notas (avaliacao_id, aluno_id, versao, valor, lancado_por, justificativa) values (%s, %L, 91, 0.5, %L, ''x'')', v_extra, v_aluno, v_sec));
  perform t.as(v_aluno);
  perform t.fails('aluno nao concede extra a si mesmo', format(
    'insert into notas (avaliacao_id, aluno_id, versao, valor, lancado_por, justificativa) values (%s, %L, 92, 0.5, %L, ''x'')', v_extra, v_aluno, v_aluno));

  -- ===== MATERIAIS e atividades ligadas a nota =====
  perform t.su();
  select id into v_t_out from turmas t2
    where not exists (select 1 from matriculas m where m.turma_id = t2.id and m.aluno_id = v_aluno) order by id limit 1;
  perform t.as(v_aluno);
  perform t.ok('aluno ve os materiais da propria disciplina', (select count(*) from materiais where turma_id = v_turma) > 0);
  perform t.ok('aluno nao ve materiais de disciplina que nao cursa', (select count(*) from materiais where turma_id = v_t_out) = 0);
  perform t.fails('aluno nao publica material', format('insert into materiais (turma_id, titulo, arquivo_url) values (%s, ''x'', ''x'')', v_turma));
  perform t.as(v_doc);
  insert into materiais (turma_id, titulo, arquivo_url, publicado_por) values (v_turma, 'Slides novos', 'ficticio://x.pdf', v_doc);
  perform t.ok('docente publica material na propria turma', true);
  perform t.as(v_doc2);
  perform t.fails('outro docente nao publica material nessa turma', format('insert into materiais (turma_id, titulo, arquivo_url) values (%s, ''x'', ''x'')', v_turma));
  perform t.su();
  perform t.ok('cada item de atividade AVA da base tem uma atividade ligada a ele',
    not exists (select 1 from avaliacoes a where a.tipo = 'atividade_ava'
                and not exists (select 1 from atividades at where at.avaliacao_id = a.id)));
  perform t.ok('so entrega quem tem nota na atividade ligada ao item',
    not exists (select 1 from entregas e join atividades at on at.id = e.atividade_id
                where at.avaliacao_id is not null
                  and not exists (select 1 from notas n where n.avaliacao_id = at.avaliacao_id and n.aluno_id = e.aluno_id and n.valor > 0)));

  -- ===== AVISOS do painel =====
  perform t.as(v_aluno);
  perform t.ok('aluno ve avisos ativos e dentro da validade', (select count(*) from avisos) >= 3);
  perform t.ok('aluno nao ve aviso expirado', (select count(*) from avisos where titulo like 'Inscrições encerradas%') = 0);
  perform t.fails('aluno nao publica aviso', 'insert into avisos (tipo, titulo) values (''aviso'', ''x'')');
  perform t.as(v_sec);
  perform t.ok('secretaria ve tambem o aviso expirado', (select count(*) from avisos where titulo like 'Inscrições encerradas%') = 1);
  insert into avisos (tipo, titulo, criado_por) values ('aviso', 'Aviso de teste', v_sec);
  perform t.ok('secretaria publica aviso', true);
  perform t.as(v_doc);
  perform t.fails('docente nao publica aviso', 'insert into avisos (tipo, titulo) values (''aviso'', ''x'')');

  -- ===== FINANCEIRO: valores =====
  perform t.as(v_fin);
  perform t.ok('financeiro atualiza valor de taxa', t.rows(format('update tipos_solicitacao set valor = valor + 1 where id = %s', v_tp_decl)) = 1);
  perform t.as(v_aluno);
  perform t.ok('aluno nao altera taxa', t.rows(format('update tipos_solicitacao set valor = 0 where id = %s', v_tp_decl)) = 0);

  -- ===== MANUTENCAO e ANON =====
  perform t.anon();
  perform t.ok('anon le flags de manutencao', (select count(*) from client_flags) = 3);
  perform t.ok('anon nao le perfis', (select count(*) from perfis) = 0);
  perform t.as(v_aluno);
  perform t.ok('aluno nao liga manutencao', t.rows('update client_flags set em_manutencao = true') = 0);
  perform t.as(v_adm);
  perform t.ok('admin liga manutencao so do app do aluno', t.rows('update client_flags set em_manutencao = true where cliente = ''mobile-aluno''') = 1);

  -- ===== AUDITORIA =====
  perform t.as(v_dir);
  perform t.ok('auditoria registra quem mudou solicitacoes', (select count(*) from audit_log where tabela = 'solicitacoes' and ator_id is not null) >= 8);
  perform t.ok('auditoria registra edicao de aluno com valor anterior',
    (select count(*) from audit_log where tabela = 'perfis' and ator_id = v_sec and antes is not null) >= 1);
  perform t.su();
  raise notice 'TODOS OS TESTES PASSARAM';
end $$;

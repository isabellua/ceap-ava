-- Avisos e banners FICTICIOS para o painel. Pode ser rodado de novo: apaga e recria so esta tabela.
-- Banner = palestra/evento/pesquisa com imagem (arquivos em apps/web/public/banners). Aviso = comunicado de texto.
-- O ultimo ja esta expirado de proposito: serve para provar que o aluno nao o ve.
delete from avisos;
insert into avisos (tipo, titulo, descricao, data_evento, local, link_url, imagem_url, imagem_alt, expira_em, publicar_em) values
  ('palestra', 'Palestra: carreiras em logística e comércio exterior',
   'Profissionais da região contam como entraram no mercado. Aberta a todos os cursos.',
   date '2026-12-09', 'Auditório principal', null, '/banners/palestra.svg',
   'Banner: palestra aberta sobre carreiras em logística e comércio exterior, 9 de dezembro, no auditório principal.',
   timestamptz '2026-12-09 22:00:00-03', timestamptz '2026-11-25 08:00:00-03'),
  ('evento', 'Semana Acadêmica de Administração',
   'Oficinas, mesas e apresentação dos projetos interdisciplinares.',
   date '2026-12-11', 'Bloco A', null, '/banners/semana-academica.svg',
   'Banner: Semana Acadêmica de Administração, 11 de dezembro, bloco A, com oficinas e projetos.',
   timestamptz '2026-12-11 22:00:00-03', timestamptz '2026-11-28 08:00:00-03'),
  ('pesquisa', 'Avaliação institucional: responda até 14/12',
   'A Comissão Própria de Avaliação (CPA) ouve os alunos sobre o semestre. Leva cerca de 10 minutos.',
   null, null, null, '/banners/avaliacao-institucional.svg',
   'Banner: avaliação institucional, responda até 14 de dezembro. Leva cerca de 10 minutos.',
   timestamptz '2026-12-14 23:59:00-03', timestamptz '2026-11-20 08:00:00-03'),
  ('aviso', 'Sem aulas na sexta, 04/12',
   'Recesso institucional. As aulas retornam na segunda, 07/12.',
   null, null, null, null, null,
   timestamptz '2026-12-04 23:59:00-03', timestamptz '2026-12-01 08:00:00-03'),
  ('aviso', 'Inscrições encerradas: monitoria 2026.2',
   'Dado de demonstração, já expirado: não deve aparecer para o aluno.',
   null, null, null, null, null,
   timestamptz '2026-11-20 23:59:00-03', timestamptz '2026-11-01 08:00:00-03');

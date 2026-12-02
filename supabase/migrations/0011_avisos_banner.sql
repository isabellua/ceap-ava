-- Banner com imagem para palestras, eventos e pesquisas. Sem imagem, o painel mostra um cartao de texto.
-- Tipo 'aviso' continua sendo comunicado de texto (ex.: nao havera aula amanha).
alter table avisos add column imagem_url text;
alter table avisos add column imagem_alt text;   -- texto alternativo da imagem (acessibilidade)

# web

Site do CEAP. Primeira entrega: **portal do aluno** (Next.js 16, Tailwind 4, Supabase, Phosphor Bold, fonte Sora).

## Rodar

```bash
cp apps/web/.env.example apps/web/.env.local   # preencha a URL e a chave publica do Supabase
npm install
npm run dev -w apps/web                        # http://localhost:3000
```

A chave usada e a **publica** (publishable). Nunca coloque a chave `service_role` no site.

Para entrar, use um login de teste do projeto Supabase (perfil de aluno). As senhas nao ficam no repositorio.

## Telas do aluno

Menu: **Painel, Disciplinas, Mensalidades, Solicitacoes.** Cada coisa vive em um lugar so.

- **Painel:** aulas de hoje e proxima aula, semana na horizontal, mensalidade, solicitacoes em andamento e, por ultimo, as disciplinas em faixa horizontal. Nao ha botao de nova solicitacao aqui.
- **Disciplinas:** por disciplina, se esta passando e quanto falta (regua do parcial: reprova, faz NDF, passa direto), frequencia e a publicacao mais recente do professor. Ao clicar: todas as notas, frequencia mes a mes com as datas das faltas, atividades com a nota atribuida e materiais.
- **Mensalidades.**
- **Solicitacoes:** lista, nova (so aqui), andamento por setor e cancelar.

Horario, notas e frequencia nao tem menu proprio; as rotas antigas redirecionam.

Todas leem o banco com a sessao do proprio usuario: as regras de acesso do banco (RLS) decidem o que cada um ve. O site nao filtra dados por conta propria.

## Identidade

Parte do guia de marca "CEAP: extensao digital", so o que carrega identidade. O guia e referencia, nao regra literal:

- Fonte unica **Sora** (800 titulos e numeros, 600 selos e botoes, 400 leitura). Titulos de pagina em caixa normal; caixa-alta so na entrada.
- Azul Royal `#0143A4` e **acento**, nao fundo: botao principal, item ativo do menu, links, barras e numeros. Superficies sao neutras (`#EFEFEF` sobre `#DDE2EA`, linha fina `#D5DCE8`).
- Amarelo `#FFF22A` so para destaque pontual (apto a NDF, "Hoje"). Verde `#11AD21` so como superficie (fio curto sob o titulo, selo "aprovado"), nunca texto.
- Raio unico de 8 px. Logo oficial direto sobre superficie clara; selo branco so se um dia entrar sobre azul.
- Arcos e fundo azul cheio ficam restritos a tela de entrada (momento de marca).
- Estado negativo em **vermelho** (extensao da paleta, a pedido do autor): fundo claro `#FADBD8` com texto `#8C1C13`, sempre com icone e texto. Verde de estado: fundo `#D7F0DA`, texto `#0B5A16`.
- Botao azul sobre claro; clique desce 1 px; foco com anel de 3 px.

Tokens em `src/app/globals.css`. Logos em `public/brand/` (gerados do PNG oficial; pedir o vetor para producao).

## Ainda nao existe

Modo escuro (o guia nao define paleta escura), Aulas/Exercicios/Atividades, Calendario, Biblioteca, telas de docente, secretaria, direcao, financeiro e TI.

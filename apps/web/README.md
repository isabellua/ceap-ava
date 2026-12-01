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

Entrar, Painel, Notas, Frequencia, Horario, Mensalidades, Solicitacoes (lista, nova, andamento, cancelar).

Todas leem o banco com a sessao do proprio usuario: as regras de acesso do banco (RLS) decidem o que cada um ve. O site nao filtra dados por conta propria.

## Identidade

Segue o guia de marca "CEAP: extensao digital" (artefato do design):

- Fonte unica **Sora**: 800 titulos, 600 selos e botoes, 400 leitura. Caixa-alta so em titulos e rotulos.
- Azul Royal `#0143A4` e Amarelo `#FFF22A` levam a voz. Verde `#11AD21` so como superficie (faixa de 14 px, selo), nunca texto.
- Raio unico de 8 px. Logo colorido sempre em selo branco sobre o azul.
- Botao amarelo sobre azul (hover branco); sobre fundo claro, botao azul. Clique desce 1 px; foco com anel de 3 px.
- Sem vermelho (nao existe na paleta): problema = selo preto com icone e texto.

Tokens em `src/app/globals.css`. Logos em `public/brand/` (gerados do PNG oficial; pedir o vetor para producao).

## Ainda nao existe

Modo escuro (o guia nao define paleta escura), Aulas/Exercicios/Atividades, Calendario, Biblioteca, telas de docente, secretaria, direcao, financeiro e TI.

# Plano: novo AVA CEAP (web + apps iOS/Android)

Legenda: **[Certo]** visto nos prints ou fato verificável. **[Provável]** inferência forte. **[Suposição]** preenchendo lacuna, validar.

Aviso: a maior parte deste plano ainda é **[Suposição]**. Falta confirmar (a) acesso ao banco do sistema atual, (b) tamanho da equipe, (c) regras de documentos oficiais.

---

## 1. Diagnóstico do AVA atual (a partir dos 5 prints)

- **[Certo]** Rodando em `ava.ceap.br`, páginas em PHP (`index.php`, `aluno_horario.php`, `aluno_frequencia.php`). Layout de painel administrativo em Bootstrap, verde.
- **[Certo]** Só vi o lado do aluno. Professor e financeiro (setor) não foram vistos.
- **[Certo]** Módulos do aluno hoje:
  1. Acadêmico: Boletim de Notas, Boletim de Frequência, Aulas, CEAP Tira-dúvidas, Atividades Complementares.
  2. Financeiro: Mensalidades, Extrato I.R., Valores e Taxas.
  3. Biblioteca: Consulta Acervo, Biblioteca Digital.
  4. Painel: Horário, Exercícios, Calendário Acadêmico, CPA.
- **[Certo]** Dados centrais: período letivo (ex.: 20262, 20261, 20252), disciplina, turma (ex.: 5ADN, 5CCN), sala (ex.: A-207), faltas por mês.
- **[Certo]** Rodapé inconsistente: "© 2032" em uma tela, "© 2025" em outra. Indício de ano fixo no código. Detalhe menor, mas mostra falta de manutenção.
- **[Provável]** Páginas por requisição completa (sem API). Sem API não há como o app reaproveitar a lógica: esse é o motivo técnico da reformulação.
- **[Suposição]** Banco provavelmente MySQL. Confirmar.

## 2. Premissa nova: tudo nasce no papel

Informado: declarações, provas e demais registros são feitos fisicamente e só depois vão ao sistema.

Consequências:

- **[Certo]** O papel é a fonte oficial. O sistema é cópia digitada/digitalizada. Isso muda o desenho: o sistema não substitui o papel (ainda), ele registra e dá consulta.
- **[Provável]** O risco deixa de ser "migrar dados antigos" e vira "divergência entre papel e sistema". Ex.: nota no papel diferente da nota digitada.
- **[Provável]** Quem lança dados (secretaria, professor) é o gargalo. Se lançar for lento, o aluno vê dado atrasado e reclama.

O sistema novo precisa de:

1. **Trilha de auditoria**: quem lançou, quando, valor anterior. Nota nunca é sobrescrita, vira nova versão.
2. **Status de conferência**: "lançado" → "conferido com o papel". Aluno vê o status.
3. **Anexo digitalizado**: foto/PDF da prova, ata ou declaração ligada ao registro.
4. **Lançamento rápido pelo professor**: frequência e notas pelo app, com modo offline (sala sem sinal).
5. **Declarações com verificação**: gerar PDF com QR de autenticidade. **[Suposição]** pode reduzir fila na secretaria. Validade legal do documento eletrônico: não tenho fonte verificada, confirmar com jurídico/secretaria antes de dispensar o papel.

## 3. Arquitetura

Princípio **[Certo]**: um backend único (banco + API) é a fonte da verdade. Site e apps são clientes independentes da mesma API.

```
 Web (Next.js)   App Aluno/Professor (Expo)
        \               /
         \             /
        API /v1 (Supabase: Postgres + Auth + RLS)
                 |
        Sistema legado (PHP) -- sincronização temporária
```

Independência entre clientes:

- Site e apps só falam com a API versionada (`/v1`).
- **Flag de manutenção por cliente** (web, iOS, Android) numa tabela de configuração. Cada cliente lê a flag ao abrir e mostra tela de manutenção sem afetar os outros.
- Tipos gerados do esquema do banco, compartilhados entre web e app, para os dois nunca divergirem.

Stack sugerida **[Suposição]**, ajustar conforme equipe:

| Camada | Escolha | Motivo |
|---|---|---|
| Banco/Auth/API | Supabase (Postgres, RLS) | Permissão por linha: aluno só vê o dele |
| Web | Next.js na Vercel | Um projeto para aluno, professor e financeiro, com rotas por papel |
| Apps | React Native + Expo | Um código para iOS e Android; compartilha tipos com a web |
| Pagamento | Gateway pronto (Asaas, Pagar.me ou similar) | Não guardar dados de cartão. Verificar taxas e boleto/PIX |
| Notificações | Push do Expo | Aviso de nota, falta, boleto |

Papéis: aluno, professor, financeiro, secretaria, admin.

## 4. Integração com o sistema atual (estratégia estrangulamento)

1. **[Suposição]** Conectar em modo somente leitura ao banco atual e sincronizar para o banco novo.
2. Novo sistema entra em produção lendo os dados sincronizados. Alunos migram módulo a módulo.
3. Ao fim de cada módulo, a escrita passa a ser no sistema novo e o módulo antigo é desligado.
4. Nunca fazer scraping das telas atuais para alimentar o novo: frágil e provavelmente contra os termos de uso. **[Provável]**

Bloqueio **[Certo]**: sem autorização da instituição e acesso ao banco legado, esta fase não anda. Precisa de patrocínio formal (direção/NTI).

## 5. Fases

Prazos **[Suposição]**, para 1 a 2 desenvolvedores. Refazer após saber a equipe.

| Fase | Entrega | Estimativa |
|---|---|---|
| 0. Descoberta | Autorização formal, acesso ao banco, telas de professor e financeiro, regras de documentos | ~1 a 2 semanas |
| 1. Fundação | Modelo de dados, login, papéis, auditoria, sincronização legado | ~4 a 6 semanas |
| 2. Aluno web | Horário, frequência, notas, calendário, mensalidades | ~4 a 6 semanas |
| 3. Professor e financeiro web | Lançar notas/frequência, anexos, cobrança, conferência | ~5 a 7 semanas |
| 4. Apps | Aluno e professor (offline para frequência), push | ~6 a 8 semanas, parcialmente paralela à fase 3 |

Marcos para piloto: fase 2 com uma turma (por exemplo, a sua) antes de abrir para todos.

## 6. Riscos

1. **Falta de patrocínio/acesso ao legado.** Mitigação: resolver na fase 0 antes de escrever código.
2. **Divergência papel × sistema.** Mitigação: auditoria + status de conferência (seção 2).
3. **LGPD**: dados de alunos (notas, financeiro, CPF). Mitigação: permissão por linha, log de acesso, base legal definida com a instituição.
4. **Lojas de app**: Apple e Google exigem conta de desenvolvedor paga e revisão. Valores e prazos: verificar nas páginas oficiais.
5. **Obrigações regulatórias (MEC/diário de classe/histórico)**: não tenho fonte verificada. Confirmar com a secretaria quais registros precisam permanecer em papel.

## 7. Perguntas abertas (responder antes da fase 1)

1. ~~Vínculo com a instituição?~~ Respondido: **projeto independente de aluno**, sem vínculo com NTI/TI (SELOG/NTI nos favoritos são do estágio, não da faculdade).
2. Quem pode autorizar acesso ao banco atual?
3. Equipe: só você, ou mais gente?
4. Telas de professor e financeiro: pode capturar prints?
5. Quais documentos podem virar digitais com validade, e quais seguem em papel?

---

## 8. Atualização: projeto independente, processos 100% físicos

Fatos informados: o projeto é independente (sem apoio da instituição). Tickets de solicitação, declarações, provas e até senhas da secretaria são físicos.

Consequências:

- **[Certo]** Sem acesso ao banco atual, não existe sincronização com o legado (seção 4 fica bloqueada até haver autorização). Dados reais de alunos não podem ser usados sem a instituição: LGPD e responsabilidade pessoal sua.
- **[Provável]** O ponto de dor maior não é o AVA do aluno (que funciona), é o **fluxo físico**: solicitações, declarações, protocolos. Esse fluxo não tem sistema legado para integrar, ou seja, é terreno livre.
- **[Provável]** Senhas físicas da secretaria são um risco de segurança real e um bom argumento de venda do projeto. Nunca registrar senhas reais neste repositório ou em conversa.

### Nova ordem das fases

| Fase | Entrega | Precisa da instituição? |
|---|---|---|
| 0a. Prova de conceito | Protótipo com **dados fictícios**: solicitação digital (ticket) do aluno, fila da secretaria, status, anexo | Não |
| 0b. Apresentação | Demo para direção/coordenação e proposta de piloto com uma turma | Sim, para aprovar |
| 1. Piloto | Módulo de solicitações em produção, só com autorização formal e termo de tratamento de dados | Sim |
| 2 em diante | Aluno web, professor, financeiro, apps (seções 3 e 5), e integração com legado se houver acesso | Sim |

Motivo **[Suposição]**: um módulo novo e sem dependência do legado é o único que um aluno consegue construir e demonstrar sozinho, e prova o valor antes de pedir acesso a dados.

### Módulo de solicitações (MVP)

1. Aluno abre solicitação (declaração, 2ª via, revisão de nota, etc.) pelo site ou app.
2. Secretaria vê fila, muda status, anexa o documento.
3. Aluno acompanha por status e recebe push.
4. Histórico completo (quem fez o quê e quando).
5. Login de secretaria com senha individual e permissão por papel, nunca senha compartilhada.

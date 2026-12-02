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

---

## 9. Atualização: sistema completo com dados fictícios primeiro

Decisão do autor: construir **tudo** com dados fictícios (integrações, divisões por papel, apps) e só depois fazer demo e transferência de dados reais. Assinatura eletrônica para substituir declarações físicas fica para o futuro.

### Quem usa o quê

| Papel | Site | App |
|---|---|---|
| Aluno | Sim **[Suposição]** | App Aluno |
| Docente | Sim **[Suposição]** | App Docente |
| Secretaria | Sim | Não |
| Direção | Sim | Não |
| Financeiro | Sim | Não |
| Admin (TI) | Sim | Não |

- Dois apps (Aluno e Docente), compartilhando o mesmo pacote de código base.
- Um único site, com telas e permissões por papel.
- Todos falam com a mesma API. Qualquer um pode ficar em manutenção sem derrubar os outros (flag por cliente).

### Estrutura do repositório **[Suposição]**

```
apps/web              site (Next.js)
apps/mobile-aluno     app do aluno (Expo)
apps/mobile-docente   app do docente (Expo)
packages/api-types    tipos compartilhados gerados do banco
packages/seed         gerador de dados fictícios
supabase/             migrações, regras de acesso (RLS), funções
```

### Dados fictícios

- Fiel ao que se viu no AVA atual: período letivo (ex.: 20262), turma (ex.: 5ADN), sala (ex.: A-207), disciplinas, faltas por mês, mensalidades.
- Gerador com semente fixa: mesmo comando gera sempre a mesma base, para testar e demonstrar.
- **Regra:** nunca usar nome, CPF, e-mail ou foto de pessoa real. CPFs fictícios devem ser marcados como inválidos de propósito.
- Esquema do legado é desconhecido **[Certo]**. Importar dados reais depois exigirá mapeamento do esquema antigo para o novo.

### Fases (solo, estimativas **[Suposição]**)

| Fase | Entrega | Estimativa |
|---|---|---|
| A | Modelo de dados, papéis, auditoria, gerador de dados fictícios | ~2 a 3 semanas |
| B | Regras e API: acadêmico, frequência, notas, financeiro, solicitações | ~4 a 6 semanas |
| C | Site por papel (aluno, docente, secretaria, direção, financeiro) | ~8 a 10 semanas |
| D | App Aluno e App Docente (frequência offline) | ~6 a 8 semanas |
| E | Demo com a instituição e importador de dados reais | depende da autorização |
| F (futuro) | Assinatura eletrônica de declarações | validade legal: não tenho fonte verificada |

Total até a fase D: aproximadamente 5 a 7 meses, solo. Aproximadamente, e depende de horas por semana.

### Risco desta ordem

Só aparece feedback real da instituição na fase E, depois de meses de trabalho. Mitigação **[Provável]**: mostrar uma demo curta (a fatia mínima de solicitações, ou aluno + secretaria) por volta do fim da fase B, sem esperar o resto.

---

## 10. Fluxo real das solicitações (implementado e testado no banco)

Exemplo dado pelo autor: declaração de matrícula. A **secretaria é o centro**; o processo circula como ticket entre setores.

```
aluno solicita > secretaria abre o processo e preenche informações
  > financeiro (aluno paga; financeiro confirma) > volta para a secretaria
  > direção revisa e assina > volta para a secretaria > secretaria entrega ao aluno
```

Status: `solicitada`, `em_processo`, `aguardando_pagamento`, `pagamento_confirmado`, `aguardando_direcao`, `assinado`, `entregue`, mais `pendente_aluno`, `recusada` e `cancelada`.

Regras (valem para site e apps, porque ficam no banco):

- Etapas opcionais por tipo: sem taxa (valor 0) não passa pelo financeiro; sem assinatura da direção vai direto à entrega.
- Cada setor só faz a sua transição: financeiro só confirma pagamento, direção só assina ou recusa, secretaria encaminha e entrega, aluno só cancela ou responde pendência.
- Cada setor só enxerga o que já passou pela sua caixa. Direção e financeiro não veem solicitações que ainda não chegaram neles.
- Carimbos automáticos (quem e quando): pagamento, assinatura, entrega, envio ao financeiro e à direção. Nenhum papel consegue editá-los.
- Histórico de eventos por solicitação visível ao aluno. Auditoria geral visível só à direção e ao admin.

Catálogo "Valores e Taxas" copiado da tela atual (29 itens). **[Suposição]** A coluna "exige assinatura da direção" foi preenchida por palpite (declarações, diploma, histórico, cancelamento, trancamento etc.). A direção deve definir o real.

Pagamento: por enquanto o financeiro confirma manualmente. Boleto/PIX integrado fica para depois.

### Como rodar a verificação local

```bash
npm install
npm run db:check
```

Sobe um Postgres temporário, aplica as migrações, carrega os dados fictícios e roda ~50 testes de acesso e de fluxo. Não toca em banco real.

### Ainda não existe

- Site e apps (só pastas).
- Armazenamento dos arquivos de entregas e anexos (hoje só o endereço do arquivo, fictício).
- Regras testadas só num Postgres puro com `auth.uid()` simulado. Falta testar no Supabase de verdade.

---

## 11. Projeto Supabase criado

- Projeto `ceap-ava` na região São Paulo (`sa-east-1`), organização pessoal do autor. Referência: `aqzkdttccvtdmnvbatwj`.
- Migrações 0001 a 0004 aplicadas. Banco **vazio** (só o schema e as 3 linhas de `client_flags`).
- **As 52 verificações de acesso e fluxo passaram no Supabase de verdade**, com uma base mínima fictícia dentro de uma transação desfeita ao final. Nada ficou no banco.
- Linter de segurança do Supabase: 0 avisos (depois da migração 0004, que move as funções auxiliares para o schema `private`).
- Linter de desempenho: 3 tipos de aviso, adiados por ainda não haver dados: chaves estrangeiras sem índice (22), `auth.uid()` sem `select` nas policies (12) e várias policies permissivas na mesma tabela (25). Tratar antes de carregar volume.
- Chaves (anon, service role) **não** ficam no repositório. Quando o site existir, entram em `.env` local (já ignorado pelo git).

### Ainda falta

1. `perfis.id` ainda não referencia `auth.users`. Falta criar o vínculo e o fluxo de criação de usuário (login real).
2. Carregar a base fictícia completa na nuvem por um script do lado do cliente (o gerador já produz `packages/seed/out/seed.sql`).
3. Armazenamento de arquivos (entregas, anexos) com regras próprias.
4. Site e apps.

---

## 12. Logins de teste criados (12/2026)

Seis usuários no projeto Supabase, com e-mails fictícios `@ceap-ava.test`: `ti.admin`, `secretaria`, `financeiro`, `direcao`, `docente`, `aluno`. As senhas **não** ficam no repositório.

- Migração 0005: `perfis.id` agora referencia `auth.users(id)`. Quem se cadastra sozinho não ganha perfil, então não enxerga nada.
- Testado pela API pública (login real + consulta): admin altera as flags de manutenção, os demais não. Docente e aluno enxergam só o próprio perfil; admin, secretaria, financeiro e direção enxergam os 6.
- Os usuários foram criados por SQL direto em `auth.users`/`auth.identities`, porque a ferramenta usada não tem a API de administração. Funcionou no login, mas para usuários reais o caminho certo é o painel do Supabase ou a API de administração.

### Acesso de TI (admin)

- Conta `ti.admin` existe para manutenção. **Conta compartilhada apaga a rastreabilidade**: a auditoria registra `ator_id`, então com uma conta só não se sabe qual pessoa de TI mexeu. Para uso real, criar uma conta nominal por pessoa de TI e desativar a genérica.
- Antes de qualquer dado real: ativar MFA para admin, trocar a senha e **desligar o cadastro público** no painel do Supabase (Authentication, configuração de cadastro de novos usuários).

### Ainda falta

1. Carregar a base fictícia completa na nuvem, já ligada a estes usuários de teste.
2. Armazenamento de arquivos (entregas, anexos).
3. Site e apps.

---

## 13. Sistema de avaliação (NDA/NDF), modelado a partir do documento do CEAP

Fonte: documento enviado pelo autor (página "Sistema de Avaliação"). Vale para cada curso **até dois semestres antes do último** (Administração, 8 semestres: até o 6º; Direito, 10 semestres: até o 8º). Os regimes dos dois últimos semestres ainda estão sendo levantados: essas turmas ficam com `regime` vazio e a situação aparece como `regra_a_definir`, sem inventar nota.

**Regras do documento [Certo]:**

- 3 avaliações por disciplina, 10 pontos cada. 1ª NDA: prova 7 + 3 atividades AVA de 1,0. 2ª NDA: prova 5 + 2 atividades AVA de 1,0 + Projeto Interdisciplinar/Case 3. NDF: prova 10.
- 2ª chamada: vale 7 (1ª NDA) ou 5 (2ª NDA), somada aos pontos de AVA/Interdisciplinar. Não existe para NDF.
- Soma das NDAs ≥ 14 e frequência ≥ 75%: aprovação direta. Soma entre 10 e 14: faz NDF e precisa de 18 no total (a tabela do documento é exatamente 18 menos a soma). Soma < 10 ou frequência < 75%: reprovado.

**No banco (migração 0006):** tabelas `regimes_avaliacao` (limites 75%, 14, 10, 18) e `modelos_avaliacao` (itens de cada regime), `avaliacoes` com NDA, tipo e pontos máximos, nota nunca acima do máximo do item, e a visão `desempenho_aluno` que calcula NDA1, NDA2, soma, NDF, frequência, nota necessária na NDF e situação. Site e apps leem essa visão; a regra fica em um lugar só.

**Testado:** 24 verificações novas, incluindo todas as linhas da tabela do documento (soma 10 a 13,5) e as bordas (14, 9,5, 75% exato). Na nuvem, um teste rápido nos mesmos casos passou.

### Suposições minhas e dúvidas abertas

1. **Média final**: o campo está em branco no documento. Não calculei. Preciso da fórmula.
2. **2ª chamada nas duas NDAs ("multiplicada por 2")**: não está claro como a nota da prova única entra. Hoje não modelei o multiplicador.
3. **Frequência**: assumi faltas em horas-aula (um encontro = 2 faltas, como no AVA atual) e carga horária por disciplina (40 e 80 na base fictícia). Preciso da carga real e da unidade.
4. **Exercícios do AVA (5 questões, 1,0 ponto)**: não sei se o sistema corrige sozinho ou se o docente lança a nota. Hoje o docente lança.
5. **Cursos**: assumi 8 semestres para Ciências Contábeis. Preciso do número real, e da lista de cursos. Também não há "2ª chamada" na lista de taxas do AVA atual.
6. Quando a nota da prova ainda não foi lançada, a NDA fica "em andamento". Atividades sem nota contam zero até lançar a prova.

---

## 14. Ajustes a partir do boletim real do AVA atual (período 20261)

Fonte: prints do Boletim de Notas, Horário e Boletim de Frequência enviados pelo autor. Migração 0007.

**Regras confirmadas pelas contas do boletim [Certo]:**

- Cada NDA **sobe para o próximo múltiplo de 0,5** e tem teto de 10 (7,2 → 7,5; 7,6 e 7,8 → 8,0; 9,8 → 10; 10,3 e 10,25 → 10).
- A 2ª NDA tem um item **Extra de 0,5** que o documento não citava. A 1ª NDA não tem.
- **Parcial** = NDA1 + NDA2. **Resultado final** = Parcial / 2 (nota de 0 a 10, a entrada para o cálculo do CR). Ex.: 17,5 → 8,75.
- Exercícios do AVA valem em frações de 0,2 (5 questões por exercício).
- Só **uma** prova de 2ª chamada por aluno e disciplina, para substituir a prova perdida (informado pelo autor). O banco recusa a segunda.

**Frequência:** a falta conta por aula de 50 minutos. Um dia pode ter 1 ou 2 aulas da mesma disciplina; perder só a primeira é 1 falta, perder as duas é 2. O banco recusa mais faltas do que aulas no dia. O horário passa a ter uma linha por aula de 50 min (19:10–20:00, 20:00–20:50, 21:00–21:50).

**Visão `desempenho_aluno`** agora tem as mesmas colunas do boletim: prova, exercício, NDA1, interdisciplinar, prova, exercício, extra, NDA2, 2ª chamada, parcial, NDF, resultado final, mais faltas, frequência e situação.

**Testado:** 87 verificações no total, incluindo as 5 linhas do boletim real do autor (NDA1, NDA2, parcial e resultado final iguais aos do AVA) e as bordas de frequência. Na nuvem, as linhas Gestão de Pessoas e Marketing e as duas recusas (2ª chamada dupla, falta acima das aulas do dia) passaram.

### Dúvidas abertas

1. **Resultado final com NDF**: o divisor 3 (`(NDA1 + NDA2 + NDF) / 3`, dando 6,0 na nota mínima) é **suposição**. Falta confirmar.
2. **CR**: não confirmado pelo autor. O banco só entrega o resultado final de 0 a 10; o cálculo do CR (provavelmente ponderado por carga horária) fica para depois de confirmar.
3. **Carga horária real** de cada disciplina em aulas de 50 min (a base fictícia usa 40 e 80). Falta saber se a carga oficial é em hora-aula ou hora-relógio.
4. **Extra de 0,5**: o que é e quem concede?
5. **Projeto de Extensão Interdisciplinar**: aparece no boletim só com "Parcial 0,00", sem NDAs. Como é avaliado?
6. **2ª chamada nas duas NDAs ("multiplicada por 2")**: com uma única prova, como a nota entra? Ainda não modelado.
7. Número de semestres de Ciências Contábeis (a base usa 8, suposição).

---

## 15. Respostas do autor às dúvidas da seção 14 (migração 0008)

- **Resultado final com NDF = (NDA1 + NDA2 + NDF) / 3: confirmado.** A NDF só completa o necessário para passar, então nunca dá 10 (máximo possível com NDAs somando 13,5 e NDF 10: 7,83). Teste cobre esse caso.
- **Carga horária:** em hora-aula (50 min). Os valores reais de cada disciplina ainda faltam (a base fictícia usa 40 e 80).
- **Extra de 0,5:** quase nunca é usado; professor ou direção concedem em casos muito particulares. No banco: só o professor da turma ou a direção lançam, e **a justificativa é obrigatória**. Secretaria e aluno não conseguem. Importações do sistema antigo (sem usuário) ficam isentas da justificativa, porque lá ela não existe.
- **Projeto Interdisciplinar:** vale até 3 pontos em todas as disciplinas, e o **professor de cada disciplina escolhe** o formato (apresentação, artigo ou outro) e a modalidade (individual ou grupo). Campos `formato`, `modalidade` e `descricao` no item de avaliação.
- **Projeto de Extensão Interdisciplinar** (a disciplina que aparece no boletim com 0,00): é só o projeto. Regime próprio `PROJETO_EXTENSAO`: sem NDA, só frequência de 75%; a situação mostra `sem_nota_propria`.

### Ainda aberto

1. **CR**: forma de cálculo na instituição ainda não confirmada. O banco entrega o resultado final de 0 a 10.
2. **2ª chamada nas duas NDAs ("multiplicada por 2")**: como a prova única entra. Hoje só vale uma 2ª chamada por disciplina, sem o multiplicador.
3. **Carga horária real** por disciplina, em hora-aula.
4. **Ciências Contábeis**: número real de semestres (a base usa 8).
5. **Dois últimos semestres de cada curso**: regime de avaliação diferente, ainda a levantar.

Testes: 98 verificações locais passaram; na nuvem, os casos novos (NDF 10, projeto de extensão, extra com e sem justificativa por docente, direção e secretaria) passaram numa transação desfeita.

---

## 16. Base fictícia carregada na nuvem

- **Fonte única:** `supabase/seed/seed.sql`, em SQL, determinística. Substitui o gerador em JavaScript (`packages/seed`, removido), que era grande demais para passar pela ferramenta do Supabase e podia divergir do modelo. Os itens de avaliação agora vêm direto de `modelos_avaliacao`, então não há mais cópia para divergir.
- **Conteúdo:** 3 cursos, 12 disciplinas, 72 perfis (60 alunos, 8 docentes e 4 setores), 280 matrículas, 1.343 notas, 24 processos com histórico coerente, 300 mensalidades, 24 atividades, 350 entregas. Frequência guarda só as faltas (sem linha = presente).
- **Logins de teste ligados:** `aluno@` é o aluno 1 (Administração, com notas, faltas, mensalidades e 2 processos); `docente@` é o docente 1 (2 turmas); os 4 de equipe (secretaria, direção, financeiro, TI) são os primeiros de cada setor. Os demais 66 usuários são fictícios e sem senha: não conseguem entrar.
- **Verificado com os logins reais** (API pública): aluno vê 6 perfis (ele e os 5 docentes dele), 29 notas e 2 processos; docente vê 49 perfis; financeiro vê 0 notas e só os 15 processos que passaram pela caixa dele; direção vê 6 processos; só direção e TI leem a auditoria.
- **Situações geradas:** aprovado direto, aprovado e reprovado na NDF, apto à NDF, em andamento, reprovado por frequência, sem nota própria (projeto de extensão) e regra a definir (dois últimos semestres).
- **Para o site:** a API devolve no máximo 1.000 linhas por consulta; a tela precisa paginar ou filtrar por aluno e turma.
- **Rodar de novo:** o arquivo recusa rodar se já houver cursos. Para recarregar, limpar as tabelas antes.
- 98 verificações locais continuam passando.

---

## 17. Site: portal do aluno (primeira entrega)

`apps/web`: Next.js 16, Tailwind 4, Supabase (login e leitura com a sessão do usuário), Phosphor Bold e fonte Sora. Segue o guia de marca "CEAP: extensão digital" (cores, tipografia, raio de 8 px, faixa verde, logo em selo branco). Detalhes e como rodar em `apps/web/README.md`.

**Telas:** entrar, painel, notas (boletim com NDA1, NDA2, parcial, NDF e resultado final), frequência (limite de faltas e faltas por mês), horário (aulas seguidas juntas), mensalidades e solicitações (lista, nova com taxa à vista, andamento por setor, cancelar).

**Verificado no navegador, com o login `aluno@` na nuvem:** proteção de rota (sem login vai para /login), senha errada mostra erro e mantém o e-mail, login, criar solicitação, ver o andamento, cancelar, sair, nenhum erro de console. Celular e computador. Perfis que não são de aluno (secretaria, TI) veem um aviso em vez do portal.

**Decisões:**
- Sem vermelho: a paleta não tem. Problema aparece como selo preto com ícone e texto; bom em verde; atenção em amarelo.
- Sem modo escuro: o guia não define paleta escura, e inventá-la quebraria a marca. Fica como decisão aberta.
- O site não filtra dados: quem decide o que o aluno vê são as regras do banco.
- Pagamento online não existe ainda: a tela de mensalidades diz isso e orienta pagar no financeiro.

**Falta para o aluno:** Aulas, Exercícios e atividades com entrega de arquivos (depende do armazenamento), Calendário acadêmico, Biblioteca, responder pendência da secretaria, e nomes do catálogo de taxas vindos da instituição.
**Falta no site:** telas de docente, secretaria, direção, financeiro e TI.

**Observação técnica:** o servidor do site precisa de `NODE_USE_ENV_PROXY=1` apenas neste ambiente de desenvolvimento em nuvem (rede com proxy). Não vale para produção na Vercel.

### Ajuste visual (2/12/2026)

Feedback do autor: a interface estava 80% boa, mas o fundo azul com arcos aparecia demais (menu, topo do painel, resumos, barra do celular) e o guia de marca era para guiar, não para seguir à risca. Mudanças: menu e barra do celular em superfície clara com o logo oficial direto e item ativo em azul; topo do painel virou título mais resumo com números reais do aluno (disciplinas, menor frequência, próximo vencimento, solicitações); títulos sem caixa-alta, com fio verde curto como assinatura; blocos "Resultado" e "Resumo" em superfície neutra; azul só como acento. Arcos e azul cheio ficaram só na tela de entrada. Regras novas descritas em `apps/web/README.md`.

### Reestruturação do aluno (2/12/2026)

Feedback do autor: separação de menus e de funções, foco do painel e clareza das notas.

- **Menu:** Painel, Disciplinas, Mensalidades, Solicitações. O horário mora no Painel; notas e frequência viraram uma tela só, Disciplinas. Rotas antigas redirecionam.
- **Painel:** aulas de hoje e próxima aula primeiro (com Concluída, Agora e Próxima), semana na horizontal (lista por dia no celular), depois mensalidade, solicitações em andamento e as disciplinas em faixa horizontal. Sem botão de nova solicitação: ela só existe em Solicitações.
- **Disciplinas:** o destaque de cada uma é "estou passando? quanto falta?": frase direta ("Tire 6,5 na NDF para passar", "Tire 8 na 2ª NDA para passar direto") e régua do parcial com as faixas reprova, faz a NDF e passa direto. Ao clicar: todas as notas (inclusive a regra do arredondamento), frequência mês a mês com as datas das faltas, atividades com a nota que o professor deu e materiais publicados (a mais recente primeiro).
- **Cores:** vermelho para estados negativos (cancelada, reprovado, atrasada, recusada) e verde-claro com texto escuro para estados bons, corrigindo a leitura ruim de "Assinado".
- **Banco (migração 0009):** tabela `materiais` e ligação `atividades.avaliacao_id` (para mostrar a nota de cada atividade). `supabase/seed/seed_atividades.sql` gera atividades, entregas e materiais fictícios e já foi carregado na nuvem: 45 atividades (35 ligadas a nota), 934 entregas e 48 materiais. 105 verificações locais passam.
- **Falta:** download real dos materiais e envio de entregas pelo aluno (dependem do armazenamento de arquivos).

## Painel: grade da semana e avisos
- Painel do aluno: Hoje (aulas e proxima aula) → Sua semana em grade (horarios reais 19:10, 20:00, 21:00 nas linhas, disciplinas em blocos coloridos; no celular vira lista por dia) → faixa discreta de avisos (palestra, evento, pesquisa) → Mensalidade e Solicitacoes → Suas disciplinas.
- Avisos: tabela `avisos` (migracao 0010), visivel a todos enquanto ativo e dentro da janela; gestao por secretaria, direcao e TI. Faixa troca sozinha a cada 8 s, pausa com mouse/foco e respeita "reduzir movimento".
- Cada disciplina tem sempre a mesma cor na grade e na faixa de disciplinas.
- Seed `seed_horarios.sql`: horarios sem choque dentro de cada curso (aluno tem turmas de semestres diferentes).

## Ajuste 3 do painel
- Hierarquia do azul: royal pleno so em botao principal. Selecao do menu, "hoje" e aula atual usam azul suave (`azul-suave`/`azul-borda`) com texto royal.
- Banner de imagem (palestra, evento, pesquisa) acima do horario: `avisos.imagem_url` + `imagem_alt` (migracao 0011), proporcao fina (6,67:1 no computador). Arquivos em `apps/web/public/banners/` (hoje placeholders SVG; trocar pelas artes reais da secretaria). Aviso de texto (`tipo = 'aviso'`) fica separado, em amarelo, no topo.
- Grade: linhas de altura fixa, blocos neutros sem cor por disciplina; no celular, abas por dia (abre em hoje).
- Cabecalho: "2026.2 · 5º ADN". Selo da disciplina: "Aprovado" (sem repetir "na NDF"; a linha de baixo explica).
- Pendente: a base ficticia matricula o aluno em turmas de semestres diferentes; o cabecalho usa o codigo de turma mais comum (empate: o menor). Ideal: guardar semestre/turma do aluno no perfil.

## Ajuste 4 do painel e regra do celular
- Amarelo suavizado: avisos viram cartao claro com faixa amarela fina; selo "Faça a NDF" em amarelo palido com texto escuro.
- "Hoje": cada aula e uma linha de largura total (horario, disciplina, sala); sem espaco vazio.
- Celular: sem menu sanduiche. Topo so com logo e sair; menu fixo embaixo (Painel, Disciplinas, Mensalidades, Solicitacoes). Menu lateral so no computador. Banner no celular tem so pontos, sem barra.
- REGRA: o app do aluno (nativo) faz parte do que o site faz e completa com o que so o celular faz, por exemplo carteirinha digital com QR Code. A carteirinha entra no app, nao no site.

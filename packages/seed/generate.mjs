// Gerador de dados FICTICIOS, deterministico (mesma semente = mesma base).
// Nunca usa dados de pessoas reais. CPFs sao marcados como invalidos de proposito.
// Saidas: out/seed.json (inspecao) e out/seed.sql (carga no Postgres).
import { faker } from '@faker-js/faker/locale/pt_BR';
import { mkdirSync, writeFileSync } from 'node:fs';

const SEED = Number(process.env.SEED ?? 2026);
faker.seed(SEED);
const uuid = () => faker.string.uuid();

const N_ALUNOS = Number(process.env.ALUNOS ?? 60);
const N_DOCENTES = Number(process.env.DOCENTES ?? 8);

const cursos = [{ id: 1, nome: 'Administração' }, { id: 2, nome: 'Ciências Contábeis' }];
const nomesDisc = [
  [1, 'Logística'], [1, 'Matemática Financeira'], [1, 'Comércio Exterior'],
  [1, 'Gestão Ambiental Empresarial'], [2, 'Contabilidade Geral'], [2, 'Métodos Quantitativos Aplicados'],
];
const disciplinas = nomesDisc.map(([curso_id, nome], i) => ({ id: i + 1, curso_id, nome }));
const periodos_letivos = [{ codigo: '20262', inicio: '2026-08-03', fim: '2026-12-18' }];
const salas = ['A-207', 'A-213', 'B-101'].map((codigo) => ({ codigo }));

// Catalogo "Valores e Taxas" copiado da tela atual do AVA (nomes e valores como aparecem la).
// Terceiro campo = exige assinatura da direcao. [Suposicao] valor inicial ficticio: a direcao deve definir o real.
const CATALOGO = [
  ['ABONO DE FALTA', 10, false], ['APRESAMENTO DE DIPLOMA', 150, true], ['CANCELAMENTO DE MATRICULA', 30, true],
  ['CARTEIRINHA', 12, false], ['CRED CEAP', 10, false], ['DECLARAÇÃO DE CONCLUSÃO', 10, true],
  ['DECLARAÇÃO DE CURSO', 10, true], ['DECLARAÇÃO DE ESTAGIO', 10, true], ['DECLARAÇÃO DE MATRÍCULA', 10, true],
  ['DECLARAÇÃO DE VAGA', 10, true], ['DECLARAÇÃO ENADE', 10, true], ['DIPLOMA', 0, true],
  ['DIPLOMA 2ª VIA', 100, true], ['DISPENSA DE DISCIPLINA', 10, true], ['EMENTA', 8, false],
  ['GUIA DE TRANSFERÊNCIA', 60, true], ['HISTORICO', 10, true], ['MATRIZ CURRICULAR', 10, false],
  ['NEGOCIAÇÃO', 10, false], ['OUTORGA DE GRAU ESPECIAL', 400, true], ['RECURSO', 20, false],
  ['REDUÇÃO DE MENSALIDADE', 10, false], ['RETORNO', 8, false], ['REVISÃO DE PROVA', 30, false],
  ['SEGUNDA VIA DE CARNÊ', 20, false], ['TRANCAMENTO DE MATRICULA', 30, true],
  ['TRANSFERÊNCIA DE CURSO', 30, false], ['TRANSFERÊNCIA DE TURMA', 30, false], ['TRANSFERÊNCIA DE TURNO', 30, false],
];
const tipos_solicitacao = CATALOGO.map(([nome, valor, exige], i) => ({
  id: i + 1, nome, valor, exige_assinatura_direcao: exige, ativo: true,
}));

// CPF ficticio: 000.000.xxx-00 (invalido de proposito)
const cpfFalso = () => `000.000.${faker.string.numeric(3)}-00`;
const pessoa = (papel) => ({ id: uuid(), nome: faker.person.fullName(), papel, ativo: true, cpf: cpfFalso() });

const equipe = ['secretaria', 'direcao', 'financeiro', 'admin'].map(pessoa);
const docentes = Array.from({ length: N_DOCENTES }, () => pessoa('docente'));
const alunos = Array.from({ length: N_ALUNOS }, () => pessoa('aluno'));
const perfis = [...equipe, ...docentes, ...alunos];
const idDe = (papel) => equipe.find((e) => e.papel === papel).id;

const turmas = disciplinas.map((d, i) => ({
  id: i + 1, periodo: '20262', disciplina_id: d.id,
  codigo: `5${d.curso_id === 1 ? 'ADN' : 'CCN'}`,
  sala: faker.helpers.arrayElement(salas).codigo,
  docente_id: docentes[i % docentes.length].id,
}));

const horarios = turmas.map((t, i) => ({
  id: i + 1, turma_id: t.id, dia_semana: faker.number.int({ min: 1, max: 5 }), inicio: '19:10', fim: '20:50',
}));

const matriculas = [];
for (const a of alunos) {
  for (const t of faker.helpers.arrayElements(turmas, { min: 4, max: 5 })) {
    matriculas.push({ id: matriculas.length + 1, aluno_id: a.id, turma_id: t.id });
  }
}

const aulas = [];
for (const t of turmas) {
  for (const data of ['2026-08-10', '2026-09-14', '2026-10-19', '2026-11-16']) {
    aulas.push({ id: aulas.length + 1, turma_id: t.id, data });
  }
}
const frequencias = [];
for (const m of matriculas) {
  for (const au of aulas.filter((x) => x.turma_id === m.turma_id)) {
    frequencias.push({
      aula_id: au.id, aluno_id: m.aluno_id,
      faltas: faker.helpers.weightedArrayElement([{ weight: 85, value: 0 }, { weight: 12, value: 2 }, { weight: 3, value: 4 }]),
    });
  }
}

const avaliacoes = turmas.flatMap((t) => [
  { id: t.id * 2 - 1, turma_id: t.id, nome: 'AV1', peso: 1 },
  { id: t.id * 2, turma_id: t.id, nome: 'AV2', peso: 1 },
]);
const notas = [];
for (const m of matriculas) {
  for (const av of avaliacoes.filter((x) => x.turma_id === m.turma_id)) {
    notas.push({
      id: notas.length + 1, avaliacao_id: av.id, aluno_id: m.aluno_id, versao: 1,
      valor: faker.number.float({ min: 3, max: 10, fractionDigits: 1 }),
      status: faker.helpers.arrayElement(['lancado', 'conferido']),
      lancado_por: turmas.find((t) => t.id === m.turma_id).docente_id,
    });
  }
}

const mensalidades = [];
for (const a of alunos) {
  for (const mes of [8, 9, 10, 11, 12]) {
    const mm = String(mes).padStart(2, '0');
    mensalidades.push({
      id: mensalidades.length + 1, aluno_id: a.id, competencia: `2026-${mm}-01`, valor: 650, vencimento: `2026-${mm}-10`,
      status: mes <= 10 ? faker.helpers.weightedArrayElement([{ weight: 85, value: 'paga' }, { weight: 15, value: 'atrasada' }]) : 'aberta',
    });
  }
}

// Solicitacoes em pontos variados do fluxo: solicitada > em_processo > [pagamento] > [direcao] > entregue
const solicitacoes = faker.helpers.arrayElements(alunos, 24).map((a, i) => {
  const tipo = faker.helpers.arrayElement(tipos_solicitacao);
  const etapas = ['solicitada', 'em_processo'];
  if (tipo.valor > 0) etapas.push('aguardando_pagamento', 'pagamento_confirmado');
  if (tipo.exige_assinatura_direcao) etapas.push('aguardando_direcao', 'assinado');
  etapas.push('entregue');
  const status = faker.helpers.arrayElement(etapas);
  const k = etapas.indexOf(status);
  const passou = (e) => etapas.indexOf(e) !== -1 && etapas.indexOf(e) <= k;
  return {
    id: i + 1, aluno_id: a.id, tipo_id: tipo.id, valor: tipo.valor, status,
    descricao: faker.lorem.sentence(),
    informacoes: passou('em_processo') ? faker.lorem.sentence() : null,
    pagamento_confirmado_por: passou('pagamento_confirmado') ? idDe('financeiro') : null,
    pagamento_confirmado_em: passou('pagamento_confirmado') ? '2026-11-20T14:00:00Z' : null,
    assinado_por: passou('assinado') ? idDe('direcao') : null,
    assinado_em: passou('assinado') ? '2026-11-24T10:00:00Z' : null,
    enviado_financeiro_em: passou('aguardando_pagamento') ? '2026-11-18T09:00:00Z' : null,
    enviado_direcao_em: passou('aguardando_direcao') ? '2026-11-22T09:00:00Z' : null,
    entregue_em: status === 'entregue' ? '2026-11-26T16:00:00Z' : null,
  };
});

const atividades = turmas.flatMap((t, i) => [1, 2].map((n) => ({
  id: i * 2 + n, turma_id: t.id, titulo: `Atividade ${n} (${disciplinas[i].nome})`,
  descricao: faker.lorem.sentence(), prazo: `2026-1${n}-15T23:59:00Z`, criado_por: t.docente_id,
})));
const entregas = [];
for (const m of matriculas) {
  for (const at of atividades.filter((x) => x.turma_id === m.turma_id)) {
    if (faker.number.float({ min: 0, max: 1 }) < 0.6) {
      const id = entregas.length + 1;
      entregas.push({ id, atividade_id: at.id, aluno_id: m.aluno_id, arquivo_url: `ficticio://entregas/${id}.pdf` });
    }
  }
}

const ORDEM = ['periodos_letivos', 'cursos', 'disciplinas', 'salas', 'tipos_solicitacao', 'perfis', 'turmas', 'matriculas',
  'horarios', 'aulas', 'frequencias', 'avaliacoes', 'notas', 'mensalidades', 'solicitacoes', 'atividades', 'entregas'];
const COM_SERIAL = ['cursos', 'disciplinas', 'tipos_solicitacao', 'turmas', 'matriculas', 'horarios', 'aulas',
  'avaliacoes', 'notas', 'mensalidades', 'solicitacoes', 'atividades', 'entregas'];
const out = { periodos_letivos, cursos, disciplinas, salas, tipos_solicitacao, perfis, turmas, matriculas, horarios,
  aulas, frequencias, avaliacoes, notas, mensalidades, solicitacoes, atividades, entregas };

const sql = [];
// Teste local (Postgres puro): cria os usuarios de login minimos antes dos perfis.
if (process.env.SEED_AUTH_STUB) {
  const ids = JSON.stringify(perfis.map((p) => p.id));
  sql.push(`insert into auth.users (id) select value::uuid from jsonb_array_elements_text('${ids}'::jsonb);`);
}
for (const t of ORDEM) {
  const rows = out[t];
  if (!rows.length) continue;
  const cols = Object.keys(rows[0]).join(', ');
  const json = JSON.stringify(rows);
  sql.push(`insert into public.${t} (${cols}) select ${cols} from jsonb_populate_recordset(null::public.${t}, $j$${json}$j$::jsonb);`);
}
for (const t of COM_SERIAL) {
  sql.push(`select setval(pg_get_serial_sequence('public.${t}', 'id'), (select max(id) from public.${t}));`);
}

mkdirSync(new URL('./out/', import.meta.url), { recursive: true });
writeFileSync(new URL('./out/seed.json', import.meta.url), JSON.stringify(out, null, 2));
writeFileSync(new URL('./out/seed.sql', import.meta.url), sql.join('\n') + '\n');
console.log(`semente ${SEED}:`, Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.length])));

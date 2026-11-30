// Gerador de dados FICTICIOS, deterministico (mesma semente = mesma base).
// Nunca usa dados de pessoas reais. CPFs sao marcados como invalidos de proposito.
import { faker } from '@faker-js/faker/locale/pt_BR';
import { mkdirSync, writeFileSync } from 'node:fs';

const SEED = Number(process.env.SEED ?? 2026);
faker.seed(SEED);
// uuid deterministico a partir do faker, para a base ser reproduzivel
const uuid = () => faker.string.uuid();

const N_ALUNOS = Number(process.env.ALUNOS ?? 60);
const N_DOCENTES = Number(process.env.DOCENTES ?? 8);

const cursos = [{ id: 1, nome: 'Administração' }, { id: 2, nome: 'Ciências Contábeis' }];
const nomesDisc = [
  [1, 'Logística'], [1, 'Matemática Financeira'], [1, 'Comércio Exterior'],
  [1, 'Gestão Ambiental Empresarial'], [2, 'Contabilidade Geral'], [2, 'Métodos Quantitativos Aplicados'],
];
const disciplinas = nomesDisc.map(([curso_id, nome], i) => ({ id: i + 1, curso_id, nome }));
const periodos = [{ codigo: '20262', inicio: '2026-08-03', fim: '2026-12-18' }];
const salas = ['A-207', 'A-213', 'B-101'].map((codigo) => ({ codigo }));

// CPF ficticio: 000.000.xxx-00 (invalido de proposito)
const cpfFalso = () => `000.000.${faker.string.numeric(3)}-00`;

const docentes = Array.from({ length: N_DOCENTES }, () => ({
  id: uuid(), nome: faker.person.fullName(), papel: 'docente', ativo: true, cpf: cpfFalso(),
}));
const alunos = Array.from({ length: N_ALUNOS }, () => ({
  id: uuid(), nome: faker.person.fullName(), papel: 'aluno', ativo: true, cpf: cpfFalso(),
}));
const equipe = ['secretaria', 'direcao', 'financeiro', 'admin'].map((papel) => ({
  id: uuid(), nome: faker.person.fullName(), papel, ativo: true, cpf: cpfFalso(),
}));
const perfis = [...equipe, ...docentes, ...alunos];

const turmas = disciplinas.map((d, i) => ({
  id: i + 1, periodo: '20262', disciplina_id: d.id,
  codigo: `${5}${d.curso_id === 1 ? 'ADN' : 'CCN'}`,
  sala: faker.helpers.arrayElement(salas).codigo,
  docente_id: docentes[i % docentes.length].id,
}));

const horarios = turmas.map((t) => ({
  turma_id: t.id, dia_semana: faker.number.int({ min: 1, max: 5 }), inicio: '19:10', fim: '20:50',
}));

const matriculas = [];
for (const a of alunos) {
  const doCurso = faker.helpers.arrayElements(turmas, { min: 4, max: 5 });
  for (const t of doCurso) matriculas.push({ aluno_id: a.id, turma_id: t.id });
}

const aulas = [];
let aulaId = 1;
for (const t of turmas) {
  for (const data of ['2026-08-10', '2026-09-14', '2026-10-19', '2026-11-16']) {
    aulas.push({ id: aulaId++, turma_id: t.id, data });
  }
}
const frequencias = [];
for (const m of matriculas) {
  for (const au of aulas.filter((x) => x.turma_id === m.turma_id)) {
    frequencias.push({ aula_id: au.id, aluno_id: m.aluno_id, faltas: faker.helpers.weightedArrayElement([
      { weight: 85, value: 0 }, { weight: 12, value: 2 }, { weight: 3, value: 4 }]) });
  }
}

const avaliacoes = turmas.flatMap((t) => [
  { id: t.id * 2 - 1, turma_id: t.id, nome: 'AV1', peso: 1 },
  { id: t.id * 2, turma_id: t.id, nome: 'AV2', peso: 1 },
]);
const notas = [];
let notaId = 1;
for (const m of matriculas) {
  for (const av of avaliacoes.filter((x) => x.turma_id === m.turma_id)) {
    notas.push({
      id: notaId++, avaliacao_id: av.id, aluno_id: m.aluno_id, versao: 1,
      valor: faker.number.float({ min: 3, max: 10, fractionDigits: 1 }),
      status: faker.helpers.arrayElement(['lancado', 'conferido']),
      lancado_por: turmas.find((t) => t.id === m.turma_id).docente_id,
    });
  }
}

const mensalidades = [];
for (const a of alunos) {
  for (const mes of [8, 9, 10, 11, 12]) {
    const venc = `2026-${String(mes).padStart(2, '0')}-10`;
    mensalidades.push({
      aluno_id: a.id, competencia: `2026-${String(mes).padStart(2, '0')}-01`, valor: 650,
      vencimento: venc, status: mes <= 10 ? faker.helpers.weightedArrayElement([
        { weight: 85, value: 'paga' }, { weight: 15, value: 'atrasada' }]) : 'aberta',
    });
  }
}

const solicitacoes = faker.helpers.arrayElements(alunos, 12).map((a, i) => ({
  id: i + 1, aluno_id: a.id,
  tipo: faker.helpers.arrayElement(['declaracao', 'segunda_via', 'revisao_nota']),
  descricao: faker.lorem.sentence(), status: faker.helpers.arrayElement(['aberta', 'em_analise', 'concluida']),
}));

const out = { periodos_letivos: periodos, cursos, disciplinas, salas, perfis, turmas, matriculas, horarios,
  aulas, frequencias, avaliacoes, notas, mensalidades, solicitacoes };
mkdirSync(new URL('./out/', import.meta.url), { recursive: true });
writeFileSync(new URL('./out/seed.json', import.meta.url), JSON.stringify(out, null, 2));
console.log(`semente ${SEED}:`, Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.length])));

// Gerador de dados FICTICIOS, deterministico (mesma semente = mesma base).
// Nunca usa dados de pessoas reais. CPFs sao marcados como invalidos de proposito.
// Saidas: out/seed.json (inspecao) e out/seed.sql (carga no Postgres).
import { faker } from '@faker-js/faker/locale/pt_BR';
import { mkdirSync, writeFileSync } from 'node:fs';

const SEED = Number(process.env.SEED ?? 2026);
faker.seed(SEED);
const uuid = () => faker.string.uuid();
const rand = (min, max) => faker.number.float({ min, max });
const duas = (x) => Math.round(x * 100) / 100;
const meio = (x) => Math.round(x * 2) / 2; // multiplos de 0,5
const subir = (x) => Math.ceil(duas(x) * 2) / 2; // sobe para o proximo multiplo de 0,5 (regra vista no boletim)
const nda = (bruto) => Math.min(10, subir(bruto));

const N_ALUNOS = Number(process.env.ALUNOS ?? 60);
const N_DOCENTES = Number(process.env.DOCENTES ?? 8);

// Semestres: Administracao 8 e Direito 10 (informado). Contabeis 8: [Suposicao], confirmar.
const cursos = [
  { id: 1, nome: 'Administração', semestres: 8, sigla: 'ADN' },
  { id: 2, nome: 'Ciências Contábeis', semestres: 8, sigla: 'CCN' },
  { id: 3, nome: 'Direito', semestres: 10, sigla: 'DIN' },
];
// [curso_id, nome, carga horaria em aulas de 50 min (FICTICIA), semestre da turma]
const DISC = [
  [1, 'Logística', 80, 5], [1, 'Matemática Financeira', 40, 5], [1, 'Comércio Exterior', 40, 6],
  [1, 'Gestão Ambiental Empresarial', 40, 5], [1, 'Planejamento Estratégico', 80, 8],
  [2, 'Contabilidade Geral', 80, 5], [2, 'Métodos Quantitativos Aplicados', 40, 5],
  [3, 'Direito Civil III', 80, 8], [3, 'Direito Processual Civil II', 80, 9], [3, 'Estágio Supervisionado', 40, 10],
  [1, 'Projeto de Extensão Interdisciplinar 5', 40, 5], [3, 'Projeto de Extensão Interdisciplinar 7', 40, 7],
];
const disciplinas = DISC.map(([curso_id, nome, carga_horaria_aulas], i) => ({ id: i + 1, curso_id, nome, carga_horaria_aulas }));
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

// Regime NDA/NDF vale ate dois semestres antes do ultimo do curso; depois disso a regra ainda nao foi cadastrada.
const turmas = DISC.map(([curso_id, , , semestre], i) => {
  const curso = cursos.find((c) => c.id === curso_id);
  return {
    id: i + 1, periodo: '20262', disciplina_id: i + 1, codigo: `${semestre}${curso.sigla}`, semestre,
    // Projeto de Extensao Interdisciplinar nao tem NDA proprio (so frequencia).
    regime: semestre <= curso.semestres - 2
      ? (DISC[i][1].startsWith('Projeto de Extensão') ? 'PROJETO_EXTENSAO' : 'NDA_NDF') : null,
    sala: faker.helpers.arrayElement(salas).codigo,
    docente_id: docentes[i % docentes.length].id,
  };
});

// Horario: uma linha por aula de 50 min. Uma disciplina pode ter 1 ou 2 aulas no mesmo dia.
const SLOTS = [['19:10', '20:00'], ['20:00', '20:50'], ['21:00', '21:50']];
const diaDaTurma = new Map();
const aulasPorDia = new Map();
const horarios = [];
for (const t of turmas) {
  const dia = faker.number.int({ min: 1, max: 5 });
  const qtd = faker.helpers.weightedArrayElement([{ weight: 80, value: 2 }, { weight: 20, value: 1 }]);
  diaDaTurma.set(t.id, dia);
  aulasPorDia.set(t.id, qtd);
  for (let s = 0; s < qtd; s++) {
    horarios.push({ id: horarios.length + 1, turma_id: t.id, dia_semana: dia, inicio: SLOTS[s][0], fim: SLOTS[s][1] });
  }
}

// Cada aluno e de um curso e cursa as turmas desse curso.
const cursoDoAluno = new Map();
for (const a of alunos) {
  cursoDoAluno.set(a.id, faker.helpers.weightedArrayElement([
    { weight: 50, value: 1 }, { weight: 25, value: 2 }, { weight: 25, value: 3 }]));
}
const matriculas = [];
for (const a of alunos) {
  for (const t of turmas) {
    if (disciplinas[t.disciplina_id - 1].curso_id === cursoDoAluno.get(a.id)) {
      matriculas.push({ id: matriculas.length + 1, aluno_id: a.id, turma_id: t.id });
    }
  }
}

// Aulas semanais (16 encontros), no dia da semana da turma.
const aulas = [];
for (const t of turmas) {
  for (let k = 0; k < 16; k++) {
    const data = new Date(Date.UTC(2026, 7, 10 + (diaDaTurma.get(t.id) - 1) + 7 * k)).toISOString().slice(0, 10);
    aulas.push({ id: aulas.length + 1, turma_id: t.id, data, horas_aula: aulasPorDia.get(t.id) });
  }
}
// Faltas contam por aula de 50 min perdida. Alguns alunos abandonam (reprovacao por frequencia).
const faltoso = new Set(matriculas.filter(() => faker.number.float({ min: 0, max: 1 }) < 0.06).map((m) => m.id));
const frequencias = [];
for (const m of matriculas) {
  for (const au of aulas.filter((x) => x.turma_id === m.turma_id)) {
    const sorteio = faker.helpers.weightedArrayElement([
      { weight: 88, value: 0 }, { weight: 7, value: 1 }, { weight: 5, value: 2 }]);
    frequencias.push({
      aula_id: au.id, aluno_id: m.aluno_id,
      faltas: faltoso.has(m.id) ? au.horas_aula : Math.min(sorteio, au.horas_aula),
    });
  }
}

// Itens de avaliacao: copia do modelo NDA_NDF (supabase/migrations/0006 e 0007).
// O teste supabase/test/notas.sql confere que os dois nao divergem.
const MODELO = [
  ['NDA1', 'prova', '1a NDA - Prova', 7], ['NDA1', 'atividade_ava', '1a NDA - Atividade AVA 1', 1],
  ['NDA1', 'atividade_ava', '1a NDA - Atividade AVA 2', 1], ['NDA1', 'atividade_ava', '1a NDA - Atividade AVA 3', 1],
  ['NDA2', 'prova', '2a NDA - Prova', 5], ['NDA2', 'atividade_ava', '2a NDA - Atividade AVA 1', 1],
  ['NDA2', 'atividade_ava', '2a NDA - Atividade AVA 2', 1],
  ['NDA2', 'projeto_interdisciplinar', '2a NDA - Projeto Interdisciplinar/Case', 3],
  ['NDF', 'prova', 'NDF - Prova final', 10],
  ['NDA1', 'segunda_chamada', '1a NDA - Prova de 2a chamada', 7], ['NDA2', 'segunda_chamada', '2a NDA - Prova de 2a chamada', 5],
  ['NDA2', 'extra', '2a NDA - Extra', 0.5],
];
const avaliacoes = [];
for (const t of turmas.filter((x) => x.regime === 'NDA_NDF')) {
  for (const [ndaItem, tipo, nome, pontos_max] of MODELO) {
    const projeto = tipo === 'projeto_interdisciplinar'; // formato e modalidade: a criterio do professor
    avaliacoes.push({
      id: avaliacoes.length + 1, turma_id: t.id, nda: ndaItem, tipo, nome, pontos_max,
      formato: projeto ? faker.helpers.arrayElement(['apresentacao', 'artigo', 'outro']) : null,
      modalidade: projeto ? faker.helpers.arrayElement(['individual', 'grupo']) : null,
      descricao: null,
    });
  }
}

const notas = [];
for (const m of matriculas) {
  const itens = avaliacoes.filter((a) => a.turma_id === m.turma_id);
  if (!itens.length) continue;
  const turma = turmas[m.turma_id - 1];
  const lancar = (item, valor, justificativa = null) => notas.push({
    id: notas.length + 1, avaliacao_id: item.id, aluno_id: m.aluno_id, versao: 1, valor: duas(valor),
    status: faker.helpers.arrayElement(['lancado', 'conferido']), lancado_por: turma.docente_id, justificativa,
  });
  const por = (n, tipo) => itens.filter((i) => i.nda === n && i.tipo === tipo);
  const emAndamento = faker.number.float({ min: 0, max: 1 }) < 0.1; // ainda sem notas da 2a NDA
  // No maximo uma prova de 2a chamada por aluno e disciplina (regra informada).
  const faltou = faker.number.float({ min: 0, max: 1 }) < 0.1 ? faker.helpers.arrayElement(['NDA1', 'NDA2']) : null;
  const total = { NDA1: 0, NDA2: 0 };
  for (const n of ['NDA1', 'NDA2']) {
    if (n === 'NDA2' && emAndamento) continue;
    const [prova] = por(n, 'prova');
    const [segunda] = por(n, 'segunda_chamada');
    const pv = meio(rand(prova.pontos_max * 0.3, prova.pontos_max));
    if (faltou === n) lancar(segunda, pv); else lancar(prova, pv);
    let bruto = pv;
    for (const it of por(n, 'atividade_ava')) { // exercicio: 5 questoes de 0,2
      const v = faker.number.int({ min: 2, max: 5 }) * 0.2;
      lancar(it, v);
      bruto += v;
    }
    for (const it of por(n, 'projeto_interdisciplinar')) {
      const v = faker.helpers.arrayElement([3, 3, 2.5, 2]);
      lancar(it, v);
      bruto += v;
    }
    for (const it of por(n, 'extra')) { // extra e raro: so em casos particulares, com justificativa
      if (faker.number.float({ min: 0, max: 1 }) < 0.05) {
        lancar(it, 0.5, 'Concedido em caso particular (dado ficticio)');
        bruto += 0.5;
      }
    }
    total[n] = nda(bruto);
  }
  const soma = total.NDA1 + total.NDA2;
  const [ndf] = por('NDF', 'prova');
  if (!emAndamento && soma >= 10 && soma < 14 && faker.number.float({ min: 0, max: 1 }) < 0.8) {
    lancar(ndf, meio(rand(2, 10)));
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

const cursosBanco = cursos.map(({ id, nome, semestres }) => ({ id, nome, semestres }));
const ORDEM = ['periodos_letivos', 'cursos', 'disciplinas', 'salas', 'tipos_solicitacao', 'perfis', 'turmas', 'matriculas',
  'horarios', 'aulas', 'frequencias', 'avaliacoes', 'notas', 'mensalidades', 'solicitacoes', 'atividades', 'entregas'];
const COM_SERIAL = ['cursos', 'disciplinas', 'tipos_solicitacao', 'turmas', 'matriculas', 'horarios', 'aulas',
  'avaliacoes', 'notas', 'mensalidades', 'solicitacoes', 'atividades', 'entregas'];
const out = { periodos_letivos, cursos: cursosBanco, disciplinas, salas, tipos_solicitacao, perfis, turmas, matriculas,
  horarios, aulas, frequencias, avaliacoes, notas, mensalidades, solicitacoes, atividades, entregas };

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

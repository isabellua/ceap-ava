import type { SupabaseClient } from '@supabase/supabase-js';
import { hojeISO } from './format';

// Leitura dos dados do aluno. Tudo passa pelas regras de acesso do banco: o aluno so recebe o que e dele.

export type Desempenho = {
  turma_id: number;
  regime: string | null;
  prova_nda1: number | null;
  exercicio_nda1: number | null;
  nda1: number | null;
  interdisciplinar: number | null;
  prova_nda2: number | null;
  exercicio_nda2: number | null;
  extra: number | null;
  nda2: number | null;
  segunda_chamada: number | null;
  soma_nda: number | null;
  ndf: number | null;
  media_final: number | null;
  faltas: number;
  carga_horaria_aulas: number | null;
  freq_pct: number | null;
  nota_necessaria_ndf: number | null;
  situacao: string;
};

export type Regras = { freq_minima: number; soma_direta: number; soma_min_ndf: number; total_min: number; nda_maximo: number };

export type Disciplina = Desempenho & Regras & {
  nome: string;
  codigo: string;
  semestre: number;
  docente: string | null;
};

const REGRAS_PADRAO: Regras = { freq_minima: 0.75, soma_direta: 14, soma_min_ndf: 10, total_min: 18, nda_maximo: 10 };

export async function getPerfil(supabase: SupabaseClient) {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  const { data } = await supabase.from('perfis').select('id, nome, papel').eq('id', auth.user.id).maybeSingle();
  return data as { id: string; nome: string; papel: string } | null;
}

export async function getDisciplinas(supabase: SupabaseClient): Promise<Disciplina[]> {
  const { data: desemp } = await supabase.from('desempenho_aluno').select('*').order('turma_id');
  const linhas = (desemp ?? []) as Desempenho[];
  if (linhas.length === 0) return [];

  const ids = linhas.map((l) => l.turma_id);
  const { data: turmas } = await supabase
    .from('turmas')
    .select('id, codigo, semestre, docente_id, disciplinas(nome)')
    .in('id', ids);
  const docIds = [...new Set((turmas ?? []).map((t) => t.docente_id).filter(Boolean))];
  const { data: docs } = docIds.length
    ? await supabase.from('perfis').select('id, nome').in('id', docIds)
    : { data: [] as { id: string; nome: string }[] };
  const { data: regimes } = await supabase
    .from('regimes_avaliacao')
    .select('codigo, freq_minima, soma_nda_aprovacao_direta, soma_nda_minima_ndf, total_minimo_com_ndf, nda_maximo');

  const nomeDoc = new Map((docs ?? []).map((d) => [d.id, d.nome]));
  const regras = new Map<string, Regras>(
    (regimes ?? []).map((r) => [r.codigo, {
      freq_minima: Number(r.freq_minima),
      soma_direta: Number(r.soma_nda_aprovacao_direta ?? REGRAS_PADRAO.soma_direta),
      soma_min_ndf: Number(r.soma_nda_minima_ndf ?? REGRAS_PADRAO.soma_min_ndf),
      total_min: Number(r.total_minimo_com_ndf ?? REGRAS_PADRAO.total_min),
      nda_maximo: Number(r.nda_maximo ?? REGRAS_PADRAO.nda_maximo),
    }]),
  );
  const porTurma = new Map((turmas ?? []).map((t) => [t.id, t]));

  return linhas
    .map((l) => {
      const t = porTurma.get(l.turma_id);
      const disc = Array.isArray(t?.disciplinas) ? t?.disciplinas[0] : t?.disciplinas;
      return {
        ...l,
        ...((l.regime && regras.get(l.regime)) || REGRAS_PADRAO),
        nome: (disc as { nome: string } | undefined)?.nome ?? 'Disciplina',
        codigo: t?.codigo ?? '',
        semestre: t?.semestre ?? 0,
        docente: t?.docente_id ? (nomeDoc.get(t.docente_id) ?? null) : null,
      };
    })
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

export type Publicacao = { turma_id: number; titulo: string; quando: string; tipo: 'material' | 'atividade' };

// A publicacao mais recente de cada disciplina (material ou atividade do professor).
export async function getUltimasPublicacoes(supabase: SupabaseClient): Promise<Map<number, Publicacao>> {
  const [{ data: mats }, { data: ativ }] = await Promise.all([
    supabase.from('materiais').select('turma_id, titulo, publicado_em').order('publicado_em', { ascending: false }).limit(300),
    supabase.from('atividades').select('turma_id, titulo, criado_em').order('criado_em', { ascending: false }).limit(300),
  ]);
  const mapa = new Map<number, Publicacao>();
  const lista: Publicacao[] = [
    ...(mats ?? []).map((m) => ({ turma_id: m.turma_id, titulo: m.titulo, quando: m.publicado_em, tipo: 'material' as const })),
    ...(ativ ?? []).map((a) => ({ turma_id: a.turma_id, titulo: a.titulo, quando: a.criado_em, tipo: 'atividade' as const })),
  ].sort((a, b) => b.quando.localeCompare(a.quando));
  for (const p of lista) if (!mapa.has(p.turma_id)) mapa.set(p.turma_id, p);
  return mapa;
}

export type Item = { id: number; nome: string; nda: string; tipo: string; pontos_max: number; valor: number | null };
export type Aula = { data: string; horas_aula: number; faltas: number };
export type Atividade = {
  id: number; titulo: string; descricao: string | null; prazo: string; criado_em: string;
  entregue_em: string | null; nota: number | null; pontos_max: number | null;
};
export type Material = { id: number; titulo: string; tipo: string; arquivo_url: string; publicado_em: string };

export type Detalhe = { itens: Item[]; aulas: Aula[]; atividades: Atividade[]; materiais: Material[] };

// Tudo de uma disciplina: todos os itens de nota, todas as aulas com faltas, atividades (com a nota) e materiais.
export async function getDetalhe(supabase: SupabaseClient, turmaId: number): Promise<Detalhe> {
  const [{ data: avals }, { data: aulasRaw }, { data: ativRaw }, { data: matRaw }] = await Promise.all([
    supabase.from('avaliacoes').select('id, nome, nda, tipo, pontos_max').eq('turma_id', turmaId).order('id'),
    supabase.from('aulas').select('id, data, horas_aula').eq('turma_id', turmaId).order('data'),
    supabase.from('atividades').select('id, titulo, descricao, prazo, criado_em, avaliacao_id').eq('turma_id', turmaId).order('prazo', { ascending: false }),
    supabase.from('materiais').select('id, titulo, tipo, arquivo_url, publicado_em').eq('turma_id', turmaId).order('publicado_em', { ascending: false }),
  ]);

  const avalIds = (avals ?? []).map((a) => a.id);
  const aulaIds = (aulasRaw ?? []).map((a) => a.id);
  const ativIds = (ativRaw ?? []).map((a) => a.id);
  const [{ data: notas }, { data: faltas }, { data: entregas }] = await Promise.all([
    avalIds.length ? supabase.from('notas_atuais').select('avaliacao_id, valor').in('avaliacao_id', avalIds) : Promise.resolve({ data: [] }),
    aulaIds.length ? supabase.from('frequencias').select('aula_id, faltas').in('aula_id', aulaIds) : Promise.resolve({ data: [] }),
    ativIds.length ? supabase.from('entregas').select('atividade_id, enviado_em').in('atividade_id', ativIds) : Promise.resolve({ data: [] }),
  ]);

  const notaDe = new Map((notas ?? []).map((n) => [n.avaliacao_id as number, Number(n.valor)]));
  const faltaDe = new Map((faltas ?? []).map((f) => [f.aula_id as number, Number(f.faltas)]));
  const entregaDe = new Map((entregas ?? []).map((e) => [e.atividade_id as number, e.enviado_em as string]));
  const maxDe = new Map((avals ?? []).map((a) => [a.id, Number(a.pontos_max)]));

  return {
    itens: (avals ?? []).map((a) => ({ ...a, pontos_max: Number(a.pontos_max), valor: notaDe.get(a.id) ?? null })),
    aulas: (aulasRaw ?? []).map((a) => ({ data: a.data as string, horas_aula: a.horas_aula as number, faltas: faltaDe.get(a.id) ?? 0 })),
    atividades: (ativRaw ?? []).map((a) => ({
      id: a.id, titulo: a.titulo, descricao: a.descricao, prazo: a.prazo, criado_em: a.criado_em,
      entregue_em: entregaDe.get(a.id) ?? null,
      nota: a.avaliacao_id ? (notaDe.get(a.avaliacao_id) ?? null) : null,
      pontos_max: a.avaliacao_id ? (maxDe.get(a.avaliacao_id) ?? null) : null,
    })),
    materiais: (matRaw ?? []) as Material[],
  };
}

// Aulas dadas ate hoje, por mes (em aulas de 50 min) e as faltas de cada mes.
export type MesFrequencia = { mes: number; dadas: number; faltas: number };
export function frequenciaPorMes(aulas: Aula[]): MesFrequencia[] {
  const hoje = hojeISO();
  const mapa = new Map<number, MesFrequencia>();
  for (const a of aulas) {
    if (a.data > hoje) continue;
    const mes = Number(a.data.slice(5, 7));
    const m = mapa.get(mes) ?? { mes, dadas: 0, faltas: 0 };
    m.dadas += a.horas_aula;
    m.faltas += a.faltas;
    mapa.set(mes, m);
  }
  return [...mapa.values()].sort((a, b) => a.mes - b.mes);
}

// Uma aula de 50 min no horario (uma linha de horarios).
export type Slot = { turma_id: number; dia: number; inicio: string; fim: string; disciplina: string; codigo: string; sala: string | null };
// Uma disciplina no mesmo dia, com as aulas seguidas juntas (19:10 as 20:50).
export type Encontro = Slot;

export async function getSlots(supabase: SupabaseClient): Promise<Slot[]> {
  const { data: mat } = await supabase.from('matriculas').select('turma_id');
  const ids = (mat ?? []).map((m) => m.turma_id);
  if (ids.length === 0) return [];
  const { data } = await supabase
    .from('horarios')
    .select('turma_id, dia_semana, inicio, fim, turmas(codigo, sala, disciplinas(nome))')
    .in('turma_id', ids)
    .order('dia_semana')
    .order('inicio');
  return (data ?? []).map((h) => {
    const t = Array.isArray(h.turmas) ? h.turmas[0] : h.turmas;
    const d = t && (Array.isArray(t.disciplinas) ? t.disciplinas[0] : t.disciplinas);
    return {
      turma_id: h.turma_id, dia: h.dia_semana, inicio: String(h.inicio).slice(0, 5), fim: String(h.fim).slice(0, 5),
      disciplina: (d as { nome: string } | undefined)?.nome ?? 'Disciplina', codigo: t?.codigo ?? '', sala: t?.sala ?? null,
    };
  });
}

// Une as aulas de 50 min seguidas da mesma turma no mesmo dia em um encontro so.
export function juntarEncontros(slots: Slot[]): Encontro[] {
  const ordenados = [...slots].sort((a, b) => a.dia - b.dia || a.inicio.localeCompare(b.inicio));
  const encontros: Encontro[] = [];
  for (const s of ordenados) {
    const anterior = encontros[encontros.length - 1];
    if (anterior && anterior.turma_id === s.turma_id && anterior.dia === s.dia && anterior.fim === s.inicio) {
      anterior.fim = s.fim;
    } else {
      encontros.push({ ...s });
    }
  }
  return encontros;
}

export type Aviso = {
  id: number; tipo: 'evento' | 'palestra' | 'pesquisa' | 'aviso'; titulo: string; descricao: string | null;
  data_evento: string | null; local: string | null; link_url: string | null; expira_em: string | null;
  imagem_url: string | null; imagem_alt: string | null;
};

// Avisos ativos e dentro da validade (o banco ja filtra). Eventos ja realizados ficam de fora; os mais proximos primeiro.
export async function getAvisos(supabase: SupabaseClient): Promise<Aviso[]> {
  const { data } = await supabase
    .from('avisos')
    .select('id, tipo, titulo, descricao, data_evento, local, link_url, expira_em, imagem_url, imagem_alt')
    .order('criado_em', { ascending: false });
  const hoje = hojeISO();
  return ((data ?? []) as Aviso[])
    .filter((a) => !a.data_evento || a.data_evento >= hoje)
    .sort((a, b) => (a.data_evento ?? '9999-12-31').localeCompare(b.data_evento ?? '9999-12-31'));
}

export type Mensalidade = { id: number; competencia: string; valor: number; vencimento: string; status: string };

export async function getMensalidades(supabase: SupabaseClient): Promise<Mensalidade[]> {
  const { data } = await supabase.from('mensalidades').select('id, competencia, valor, vencimento, status').order('competencia');
  return (data ?? []) as Mensalidade[];
}

export type Solicitacao = {
  id: number;
  status: string;
  valor: number;
  descricao: string | null;
  informacoes: string | null;
  criado_em: string;
  tipo: { nome: string; valor: number; exige_assinatura_direcao: boolean };
};

export async function getSolicitacoes(supabase: SupabaseClient): Promise<Solicitacao[]> {
  const { data } = await supabase
    .from('solicitacoes')
    .select('id, status, valor, descricao, informacoes, criado_em, tipos_solicitacao(nome, valor, exige_assinatura_direcao)')
    .order('criado_em', { ascending: false });
  return (data ?? []).map((s) => ({
    ...s,
    tipo: (Array.isArray(s.tipos_solicitacao) ? s.tipos_solicitacao[0] : s.tipos_solicitacao) as Solicitacao['tipo'],
  })) as unknown as Solicitacao[];
}

export type Evento = { id: number; status: string | null; comentario: string | null; criado_em: string };

export async function getEventos(supabase: SupabaseClient, solicitacaoId: number): Promise<Evento[]> {
  const { data } = await supabase
    .from('solicitacao_eventos')
    .select('id, status, comentario, criado_em')
    .eq('solicitacao_id', solicitacaoId)
    .order('criado_em')
    .order('id');
  return (data ?? []) as Evento[];
}

export type TipoSolicitacao = { id: number; nome: string; valor: number; exige_assinatura_direcao: boolean };

export async function getTipos(supabase: SupabaseClient): Promise<TipoSolicitacao[]> {
  const { data } = await supabase
    .from('tipos_solicitacao')
    .select('id, nome, valor, exige_assinatura_direcao')
    .eq('ativo', true)
    .order('nome');
  return (data ?? []) as TipoSolicitacao[];
}

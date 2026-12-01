import type { SupabaseClient } from '@supabase/supabase-js';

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

export type Disciplina = Desempenho & {
  nome: string;
  codigo: string;
  semestre: number;
  docente: string | null;
  freq_minima: number;
};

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
  const { data: regimes } = await supabase.from('regimes_avaliacao').select('codigo, freq_minima');

  const nomeDoc = new Map((docs ?? []).map((d) => [d.id, d.nome]));
  const freqMin = new Map((regimes ?? []).map((r) => [r.codigo, Number(r.freq_minima)]));
  const porTurma = new Map((turmas ?? []).map((t) => [t.id, t]));

  return linhas
    .map((l) => {
      const t = porTurma.get(l.turma_id);
      const disc = Array.isArray(t?.disciplinas) ? t?.disciplinas[0] : t?.disciplinas;
      return {
        ...l,
        nome: (disc as { nome: string } | undefined)?.nome ?? 'Disciplina',
        codigo: t?.codigo ?? '',
        semestre: t?.semestre ?? 0,
        docente: t?.docente_id ? (nomeDoc.get(t.docente_id) ?? null) : null,
        freq_minima: (l.regime && freqMin.get(l.regime)) || 0.75,
      };
    })
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

export type FaltaMes = { turma_id: number; mes: number; faltas: number };

export async function getFaltasPorMes(supabase: SupabaseClient): Promise<FaltaMes[]> {
  const { data } = await supabase.from('frequencias').select('faltas, aulas(data, turma_id)').limit(5000);
  const mapa = new Map<string, FaltaMes>();
  for (const f of data ?? []) {
    const aula = Array.isArray(f.aulas) ? f.aulas[0] : f.aulas;
    if (!aula) continue;
    const mes = Number(String(aula.data).slice(5, 7));
    const chave = `${aula.turma_id}-${mes}`;
    const atual = mapa.get(chave) ?? { turma_id: aula.turma_id, mes, faltas: 0 };
    atual.faltas += f.faltas;
    mapa.set(chave, atual);
  }
  return [...mapa.values()];
}

export type Encontro = { turma_id: number; dia: number; inicio: string; fim: string; disciplina: string; codigo: string; sala: string | null };

// Une as aulas de 50 min seguidas da mesma turma no mesmo dia em um encontro so (19:10 as 20:50).
export async function getHorario(supabase: SupabaseClient): Promise<Encontro[]> {
  const { data: mat } = await supabase.from('matriculas').select('turma_id');
  const ids = (mat ?? []).map((m) => m.turma_id);
  if (ids.length === 0) return [];
  const { data } = await supabase
    .from('horarios')
    .select('turma_id, dia_semana, inicio, fim, turmas(codigo, sala, disciplinas(nome))')
    .in('turma_id', ids)
    .order('dia_semana')
    .order('inicio');

  const encontros: Encontro[] = [];
  for (const h of data ?? []) {
    const t = Array.isArray(h.turmas) ? h.turmas[0] : h.turmas;
    const d = t && (Array.isArray(t.disciplinas) ? t.disciplinas[0] : t.disciplinas);
    const inicio = String(h.inicio).slice(0, 5);
    const fim = String(h.fim).slice(0, 5);
    const anterior = encontros[encontros.length - 1];
    if (anterior && anterior.turma_id === h.turma_id && anterior.dia === h.dia_semana && anterior.fim === inicio) {
      anterior.fim = fim;
      continue;
    }
    encontros.push({
      turma_id: h.turma_id, dia: h.dia_semana, inicio, fim,
      disciplina: (d as { nome: string } | undefined)?.nome ?? 'Disciplina',
      codigo: t?.codigo ?? '', sala: t?.sala ?? null,
    });
  }
  return encontros.sort((a, b) => a.dia - b.dia || a.inicio.localeCompare(b.inicio));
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

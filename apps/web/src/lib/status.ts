// Rotulos e tons dos estados. Sem vermelho: a paleta da marca nao tem. Verde = bom, amarelo = atencao/acao,
// escuro = problema. Sempre acompanhado de texto, nunca so cor.
export type Tom = 'verde' | 'amarelo' | 'escuro' | 'neutro';

export const SITUACAO: Record<string, { rotulo: string; tom: Tom; texto: string }> = {
  aprovado_direto: { rotulo: 'Aprovado', tom: 'verde', texto: 'Aprovação direta, sem NDF.' },
  aprovado_ndf: { rotulo: 'Aprovado na NDF', tom: 'verde', texto: 'Aprovado após a prova final.' },
  apto_ndf: { rotulo: 'Faça a NDF', tom: 'amarelo', texto: 'Você está apto à prova final.' },
  em_andamento: { rotulo: 'Em andamento', tom: 'neutro', texto: 'Ainda faltam notas da 2ª NDA.' },
  reprovado_nda: { rotulo: 'Reprovado', tom: 'escuro', texto: 'Soma das NDAs abaixo de 10.' },
  reprovado_ndf: { rotulo: 'Reprovado na NDF', tom: 'escuro', texto: 'Total com a NDF abaixo de 18.' },
  reprovado_frequencia: { rotulo: 'Reprovado por faltas', tom: 'escuro', texto: 'Frequência abaixo de 75%.' },
  sem_nota_propria: { rotulo: 'Sem nota própria', tom: 'neutro', texto: 'Os pontos do projeto entram em cada disciplina.' },
  regra_a_definir: { rotulo: 'Regra em definição', tom: 'neutro', texto: 'A regra de avaliação deste semestre ainda será cadastrada.' },
};

export const SOLICITACAO: Record<string, { rotulo: string; setor: string; tom: Tom; ajuda: string }> = {
  solicitada: { rotulo: 'Enviada', setor: 'Secretaria', tom: 'neutro', ajuda: 'A secretaria vai abrir o processo.' },
  em_processo: { rotulo: 'Em análise', setor: 'Secretaria', tom: 'neutro', ajuda: 'A secretaria está preparando o documento.' },
  aguardando_pagamento: { rotulo: 'Aguardando pagamento', setor: 'Financeiro', tom: 'amarelo', ajuda: 'Pague a taxa. O financeiro confirma e devolve à secretaria.' },
  pagamento_confirmado: { rotulo: 'Pagamento confirmado', setor: 'Secretaria', tom: 'verde', ajuda: 'A secretaria segue com o processo.' },
  aguardando_direcao: { rotulo: 'Aguardando assinatura', setor: 'Direção', tom: 'neutro', ajuda: 'A direção revisa e assina.' },
  assinado: { rotulo: 'Assinado', setor: 'Secretaria', tom: 'verde', ajuda: 'A secretaria vai entregar o documento.' },
  entregue: { rotulo: 'Entregue', setor: 'Secretaria', tom: 'verde', ajuda: 'Processo concluído.' },
  pendente_aluno: { rotulo: 'Precisa da sua resposta', setor: 'Secretaria', tom: 'amarelo', ajuda: 'A secretaria precisa de algo de você: procure o atendimento.' },
  recusada: { rotulo: 'Recusada', setor: 'Secretaria', tom: 'escuro', ajuda: 'A solicitação não foi aceita. Procure a secretaria para entender o motivo.' },
  cancelada: { rotulo: 'Cancelada', setor: 'Aluno', tom: 'escuro', ajuda: 'Você cancelou esta solicitação.' },
};

export const MENSALIDADE: Record<string, { rotulo: string; tom: Tom }> = {
  paga: { rotulo: 'Paga', tom: 'verde' },
  aberta: { rotulo: 'Em aberto', tom: 'amarelo' },
  atrasada: { rotulo: 'Atrasada', tom: 'escuro' },
  cancelada: { rotulo: 'Cancelada', tom: 'neutro' },
};

// Caminho esperado de uma solicitacao, conforme o tipo (taxa e assinatura sao opcionais).
export function etapasDoTipo(valor: number, exigeAssinatura: boolean): string[] {
  const e = ['solicitada', 'em_processo'];
  if (valor > 0) e.push('aguardando_pagamento', 'pagamento_confirmado');
  if (exigeAssinatura) e.push('aguardando_direcao', 'assinado');
  e.push('entregue');
  return e;
}

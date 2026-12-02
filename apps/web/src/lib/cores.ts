// Uma cor suave por disciplina, igual na grade de horarios e na faixa de disciplinas do painel.
// Fundos claros com texto escuro (contraste acima de 7:1). Derivadas da marca, com variacao so para distinguir.
export type CorDisciplina = { fundo: string; texto: string; borda: string };

const PALETA: CorDisciplina[] = [
  { fundo: '#d9e4f7', texto: '#0b2e6f', borda: '#a9c1ea' }, // azul
  { fundo: '#fff9c2', texto: '#4d4400', borda: '#e8dc5c' }, // amarelo
  { fundo: '#d7f0da', texto: '#0b5a16', borda: '#9fd6a6' }, // verde
  { fundo: '#fde6d2', texto: '#6e3205', borda: '#f0bd93' }, // laranja
  { fundo: '#d3efef', texto: '#0a4a4a', borda: '#97d2d2' }, // turquesa
  { fundo: '#f6dce6', texto: '#701a3a', borda: '#e3a9bf' }, // rosa
];

export function coresDasDisciplinas(turmaIds: number[]): Map<number, CorDisciplina> {
  const mapa = new Map<number, CorDisciplina>();
  [...new Set(turmaIds)].sort((a, b) => a - b).forEach((id, i) => mapa.set(id, PALETA[i % PALETA.length]));
  return mapa;
}

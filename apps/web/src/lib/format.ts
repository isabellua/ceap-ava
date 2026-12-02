const FUSO = 'America/Belem'; // Amapa: UTC-3

export function nota(valor: number | null | undefined, casas = 2): string {
  if (valor === null || valor === undefined) return '-';
  return Number(valor).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

// Pontos sem zeros a mais: 14, 6,5, 4,75.
export function pontos(valor: number | null | undefined): string {
  if (valor === null || valor === undefined) return '-';
  return Number(valor).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
}

// Data de um instante (timestamptz) no fuso do Amapa.
export function dataFuso(iso: string): string {
  return new Date(iso).toLocaleDateString('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function moeda(valor: number): string {
  return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function percentual(fracao: number | null | undefined): string {
  if (fracao === null || fracao === undefined) return '-';
  return (Number(fracao) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%';
}

// Datas do banco chegam como 'AAAA-MM-DD' (sem hora): nao passar por fuso.
export function dataCurta(iso: string): string {
  const [a, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${a}`;
}

export function dataHora(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', {
    timeZone: FUSO, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

export function mesAno(iso: string): string {
  const [a, m] = iso.slice(0, 10).split('-');
  const nomes = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const mes = nomes[Number(m) - 1];
  return `${mes[0].toUpperCase()}${mes.slice(1)} de ${a}`;
}

// O catalogo de taxas vem em caixa-alta (como no AVA atual). Na tela, so a primeira letra sobe.
const SIGLAS = new Set(['ENADE', 'CEAP', 'CRED']);
export function legivel(nome: string): string {
  const palavras = nome.toLowerCase().split(' ');
  const original = nome.split(' ');
  return palavras
    .map((p, i) => (SIGLAS.has(original[i]) ? original[i] : i === 0 ? p[0].toUpperCase() + p.slice(1) : p))
    .join(' ');
}

export function primeiroNome(nome: string): string {
  return nome.trim().split(/\s+/)[0];
}

export function saudacao(): string {
  const hora = Number(new Date().toLocaleString('en-US', { timeZone: FUSO, hour: 'numeric', hour12: false }));
  if (hora < 12) return 'Bom dia';
  if (hora < 18) return 'Boa tarde';
  return 'Boa noite';
}

// 1 = segunda ... 6 = sabado, 7 = domingo (mesmo formato de horarios.dia_semana).
export function diaDaSemanaHoje(): number {
  const nome = new Date().toLocaleString('en-US', { timeZone: FUSO, weekday: 'short' });
  return ({ Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 } as Record<string, number>)[nome];
}

// Data de hoje no fuso do Amapa ('AAAA-MM-DD') e minutos desde a meia-noite, para "agora" e "proxima aula".
export function hojeISO(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: FUSO });
}
export function minutosAgora(): number {
  const [h, m] = new Date().toLocaleTimeString('en-GB', { timeZone: FUSO, hour: '2-digit', minute: '2-digit', hour12: false }).split(':');
  return Number(h) * 60 + Number(m);
}
export function emMinutos(hhmm: string): number {
  const [h, m] = hhmm.split(':');
  return Number(h) * 60 + Number(m);
}
export function nomeMes(n: number): string {
  return ['', 'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'][n];
}

export const DIAS =['', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];

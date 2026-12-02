import type { ReactNode } from 'react';
import { CheckCircle, Clock, WarningCircle, XCircle, Info } from '@phosphor-icons/react/dist/ssr';
import type { Tom } from '@/lib/status';

const TONS: Record<Tom, string> = {
  verde: 'bg-verde-fundo text-verde-texto',
  amarelo: 'bg-[#fff6b0] text-[#4d4400]',
  vermelho: 'bg-vermelho-fundo text-vermelho-texto',
  neutro: 'bg-fundo text-tinta-2',
};

const ICONES = { verde: CheckCircle, amarelo: WarningCircle, vermelho: XCircle, neutro: Clock };

export function Selo({ tom, children }: { tom: Tom; children: ReactNode }) {
  const Icone = ICONES[tom];
  return (
    <span className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-ceap px-3 py-1.5 text-[16px] font-semibold leading-none ${TONS[tom]}`}>
      <Icone size={18} weight="bold" aria-hidden="true" />
      {children}
    </span>
  );
}

export function Cabecalho({ titulo, subtitulo, acao }: { titulo: string; subtitulo?: string; acao?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex flex-col gap-3">
        <h1 className="titulo-pagina m-0">{titulo}</h1>
        {/* Fio verde curto: eco da linha do logo, a unica assinatura fixa de cada pagina. */}
        <span aria-hidden="true" className="block h-[6px] w-[56px] bg-verde" />
        {subtitulo && <p className="t-t2 m-0 mt-1 max-w-[65ch] text-tinta-2">{subtitulo}</p>}
      </div>
      {acao}
    </header>
  );
}

export function Cartao({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-ceap border border-linha bg-branco p-6 ${className}`}>{children}</section>;
}

export function Aviso({ titulo, children }: { titulo?: string; children: ReactNode }) {
  return (
    <div role="note" className="flex gap-3 rounded-ceap border border-l-4 border-linha border-l-[#e3d44a] bg-branco p-5">
      <Info size={24} weight="bold" aria-hidden="true" className="mt-0.5 shrink-0 text-royal" />
      <div className="flex flex-col gap-1">
        {titulo && <p className="t-s m-0">{titulo}</p>}
        <div className="t-t2 text-tinta">{children}</div>
      </div>
    </div>
  );
}

export function Vazio({ titulo, children, acao }: { titulo: string; children?: ReactNode; acao?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-ceap border border-linha bg-branco p-8">
      <p className="t-s m-0">{titulo}</p>
      {children && <div className="t-t2 max-w-[65ch] text-tinta-2">{children}</div>}
      {acao}
    </div>
  );
}

// Faixa verde de 14 px no pe de toda peca azul (eco da linha do logo).
export function FaixaVerde() {
  return <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[14px] bg-verde" />;
}

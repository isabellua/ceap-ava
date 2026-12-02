import type { ReactNode } from 'react';
import { CheckCircle, Clock, WarningCircle, XCircle } from '@phosphor-icons/react/dist/ssr';
import type { Disciplina } from '@/lib/dados';
import { percentual, pontos } from '@/lib/format';
import type { Meta } from '@/lib/aprovacao';
import type { Tom } from '@/lib/status';

const FUNDO: Record<Tom, string> = {
  verde: 'bg-verde-fundo text-verde-texto',
  amarelo: 'bg-amarelo text-royal',
  vermelho: 'bg-vermelho-fundo text-vermelho-texto',
  neutro: 'bg-fundo text-tinta',
};
const ICONE = { verde: CheckCircle, amarelo: WarningCircle, vermelho: XCircle, neutro: Clock };

// O destaque de cada disciplina: a resposta a "estou passando? quanto falta?". Nao e observacao, e o dado principal.
export function Destaque({ meta }: { meta: Meta }) {
  const Icone = ICONE[meta.tom];
  return (
    <div className={`flex gap-3 rounded-ceap p-4 ${FUNDO[meta.tom]}`}>
      <Icone size={28} weight="bold" aria-hidden="true" className="mt-0.5 shrink-0" />
      <div className="flex flex-col gap-1">
        <p className="m-0 text-[20px] font-extrabold leading-tight">{meta.titulo}</p>
        <p className="t-t2 m-0">{meta.detalhe}</p>
      </div>
    </div>
  );
}

// Regua do parcial (soma das duas NDAs): abaixo do minimo reprova, entre os dois faz a NDF, acima passa direto.
export function Regua({ d }: { d: Disciplina }) {
  if (d.regime !== 'NDA_NDF') return null;
  const max = d.nda_maximo * 2;
  const pct = (v: number) => `${Math.max(0, Math.min(100, (v / max) * 100))}%`;
  const parcial = d.soma_nda;
  const ref = parcial ?? d.nda1;
  const rotulo = parcial !== null ? `Parcial ${pontos(parcial)}` : d.nda1 !== null ? `1ª NDA ${pontos(d.nda1)}` : null;
  const pos = ref !== null ? Math.max(6, Math.min(94, (ref / max) * 100)) : null;

  return (
    <div className="flex flex-col gap-2">
      <div className="relative pt-9">
        <div
          role="img"
          aria-label={`Parcial de 0 a ${max}: abaixo de ${d.soma_min_ndf} reprova, de ${d.soma_min_ndf} a ${d.soma_direta} faz a NDF, ${d.soma_direta} ou mais passa direto.${rotulo ? ` Você está em ${rotulo}.` : ''}`}
          className="flex h-4 overflow-hidden rounded-ceap"
        >
          <div style={{ width: pct(d.soma_min_ndf) }} className="bg-zona-vermelha" />
          <div style={{ width: pct(d.soma_direta - d.soma_min_ndf) }} className="bg-amarelo" />
          <div className="flex-1 bg-zona-verde" />
        </div>
        {ref !== null && rotulo && pos !== null && (
          <div aria-hidden="true" className="absolute top-0 flex -translate-x-1/2 flex-col items-center" style={{ left: `${pos}%` }}>
            <span className="whitespace-nowrap rounded-ceap bg-tinta px-2 py-1 text-[14px] font-semibold leading-none text-branco">{rotulo}</span>
            <span className="h-[26px] w-[3px] bg-tinta" />
          </div>
        )}
      </div>
      <div className="relative h-5 text-[14px] leading-none text-tinta-2" aria-hidden="true">
        <span className="absolute left-0">0</span>
        <span className="absolute -translate-x-1/2" style={{ left: pct(d.soma_min_ndf) }}>{pontos(d.soma_min_ndf)}</span>
        <span className="absolute -translate-x-1/2" style={{ left: pct(d.soma_direta) }}>{pontos(d.soma_direta)}</span>
        <span className="absolute right-0">{max}</span>
      </div>
      <ul className="m-0 flex list-none flex-wrap gap-x-5 gap-y-1 p-0 text-[14px] text-tinta-2">
        <li className="flex items-center gap-2"><span aria-hidden="true" className="size-3 rounded-[3px] bg-zona-vermelha" />Reprova</li>
        <li className="flex items-center gap-2"><span aria-hidden="true" className="size-3 rounded-[3px] bg-amarelo" />Faz a NDF</li>
        <li className="flex items-center gap-2"><span aria-hidden="true" className="size-3 rounded-[3px] bg-zona-verde" />Passa direto</li>
      </ul>
    </div>
  );
}

// Frequencia: percentual, faltas e quantas ainda pode faltar. A marca amarela e o minimo exigido.
export function BarraFrequencia({ d, compacta = false }: { d: Disciplina; compacta?: boolean }) {
  if (!d.carga_horaria_aulas) return null;
  const limite = Math.floor(d.carga_horaria_aulas * (1 - d.freq_minima));
  const restam = limite - d.faltas;
  const ok = restam >= 0;
  const largura = Math.max(0, Math.min(100, (d.freq_pct ?? 1) * 100));
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="m-0 text-[16px] font-semibold tabular-nums">
          {percentual(d.freq_pct)} <span className="font-normal text-tinta-2">de frequência</span>
        </p>
        <p className="t-t2 m-0 tabular-nums text-tinta-2">
          {d.faltas} {d.faltas === 1 ? 'falta' : 'faltas'} de {d.carga_horaria_aulas} aulas
          {!compacta && (ok ? `, ainda pode faltar ${restam}` : `, ${-restam} acima do limite`)}
        </p>
      </div>
      <div
        role="img"
        aria-label={`Frequência ${percentual(d.freq_pct)}, mínimo ${percentual(d.freq_minima)}`}
        className="relative h-3 rounded-ceap bg-fundo"
      >
        <div className={`h-3 rounded-ceap ${ok ? 'bg-royal' : 'bg-vermelho'}`} style={{ width: `${largura}%` }} />
        <div aria-hidden="true" className="absolute top-[-4px] h-5 w-[3px] bg-amarelo outline outline-1 outline-royal" style={{ left: `${d.freq_minima * 100}%` }} />
      </div>
    </div>
  );
}

export function Secao({ titulo, children, aside }: { titulo: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-ceap border border-linha bg-branco p-6">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="t-s m-0">{titulo}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

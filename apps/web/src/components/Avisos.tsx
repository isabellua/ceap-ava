'use client';

import { useEffect, useState } from 'react';
import { CalendarBlank, CaretLeft, CaretRight, ClipboardText, Info, Megaphone, Pause, Play } from '@phosphor-icons/react';
import type { Aviso } from '@/lib/dados';
import { dataCurta, dataFuso } from '@/lib/format';

const TIPOS = {
  palestra: { rotulo: 'Palestra', Icone: Megaphone },
  evento: { rotulo: 'Evento', Icone: CalendarBlank },
  pesquisa: { rotulo: 'Pesquisa', Icone: ClipboardText },
  aviso: { rotulo: 'Aviso', Icone: Info },
} as const;

// Faixa discreta de avisos: um por vez, troca devagar sozinha e para quando o aluno passa o mouse,
// foca ou aperta pausar. Respeita "reduzir movimento": nesse caso so troca nos botoes.
export function Avisos({ lista }: { lista: Aviso[] }) {
  const [i, setI] = useState(0);
  const [tocando, setTocando] = useState(true);
  const [parado, setParado] = useState(false);
  const [reduzido, setReduzido] = useState(false);

  useEffect(() => {
    setReduzido(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }, []);

  useEffect(() => {
    if (lista.length < 2 || !tocando || parado || reduzido) return;
    const id = window.setInterval(() => setI((n) => (n + 1) % lista.length), 8000);
    return () => window.clearInterval(id);
  }, [lista.length, tocando, parado, reduzido]);

  if (lista.length === 0) return null;
  const a = lista[Math.min(i, lista.length - 1)];
  const { rotulo, Icone } = TIPOS[a.tipo];
  const quando = a.data_evento
    ? `${dataCurta(a.data_evento)}${a.local ? `, ${a.local}` : ''}`
    : a.expira_em ? `até ${dataFuso(a.expira_em)}` : '';
  const ir = (d: number) => setI((n) => (n + d + lista.length) % lista.length);
  const automatico = tocando && !reduzido && lista.length > 1;

  return (
    <section
      aria-roledescription="carrossel"
      aria-label="Avisos e eventos"
      onMouseEnter={() => setParado(true)}
      onMouseLeave={() => setParado(false)}
      onFocus={() => setParado(true)}
      onBlur={() => setParado(false)}
      className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-ceap border border-linha bg-branco px-5 py-4"
    >
      <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-ceap bg-fundo text-royal">
        <Icone size={24} weight="bold" />
      </span>

      <div className="min-w-0 flex-1 basis-[240px]" aria-live={automatico ? 'off' : 'polite'}>
        <p className="m-0 text-[14px] font-semibold leading-none text-tinta-2">
          {rotulo}{quando ? `, ${quando}` : ''}
        </p>
        <p className="m-0 mt-1.5 text-[16px] font-semibold leading-snug">{a.titulo}</p>
        {a.descricao && <p className="t-t2 m-0 text-tinta-2">{a.descricao}</p>}
      </div>

      {a.link_url && (
        <a href={a.link_url} className="btn btn-contorno" target="_blank" rel="noreferrer">
          Participar
        </a>
      )}

      {lista.length > 1 && (
        <div className="ml-auto flex items-center gap-1">
          <button type="button" onClick={() => ir(-1)} aria-label="Aviso anterior" className="flex size-11 items-center justify-center rounded-ceap text-royal hover:bg-fundo">
            <CaretLeft size={22} weight="bold" aria-hidden="true" />
          </button>
          <span className="min-w-[56px] text-center text-[14px] tabular-nums text-tinta-2">{i + 1} de {lista.length}</span>
          <button type="button" onClick={() => ir(1)} aria-label="Próximo aviso" className="flex size-11 items-center justify-center rounded-ceap text-royal hover:bg-fundo">
            <CaretRight size={22} weight="bold" aria-hidden="true" />
          </button>
          {!reduzido && (
            <button
              type="button"
              onClick={() => setTocando(!tocando)}
              aria-label={tocando ? 'Pausar a troca automática' : 'Retomar a troca automática'}
              className="flex size-11 items-center justify-center rounded-ceap text-royal hover:bg-fundo"
            >
              {tocando ? <Pause size={22} weight="bold" aria-hidden="true" /> : <Play size={22} weight="bold" aria-hidden="true" />}
            </button>
          )}
        </div>
      )}
    </section>
  );
}

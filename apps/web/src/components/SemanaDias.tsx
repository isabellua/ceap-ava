'use client';

import { useState } from 'react';
import type { Encontro } from '@/lib/dados';

const CURTOS = ['', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const LONGOS = ['', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

// Celular: abas por dia, um dia por vez. Abre no dia de hoje. Sem cor por disciplina.
export function SemanaDias({ encontros, hoje }: { encontros: Encontro[]; hoje: number }) {
  const dias = [1, 2, 3, 4, 5].concat(encontros.some((e) => e.dia === 6) ? [6] : []);
  const [dia, setDia] = useState(dias.includes(hoje) ? hoje : 1);
  const lista = encontros.filter((e) => e.dia === dia);

  return (
    <div className="flex flex-col gap-3 md:hidden">
      <div role="tablist" aria-label="Dia da semana" className="grid gap-1" style={{ gridTemplateColumns: `repeat(${dias.length}, minmax(0, 1fr))` }}>
        {dias.map((d) => (
          <button
            key={d}
            type="button"
            role="tab"
            id={`aba-${d}`}
            aria-selected={dia === d}
            aria-controls="painel-dia"
            onClick={() => setDia(d)}
            className={`flex min-h-11 flex-col font-sans items-center justify-center gap-1 rounded-ceap px-1 text-[14px] font-semibold leading-none ${
              dia === d ? 'bg-azul-suave text-royal shadow-[inset_0_-3px_0_var(--color-royal)]' : 'text-tinta-2 hover:bg-fundo'
            }`}
          >
            {CURTOS[d]}
            {d === hoje && <span className="text-[11px] font-semibold">hoje</span>}
          </button>
        ))}
      </div>

      <div id="painel-dia" role="tabpanel" aria-labelledby={`aba-${dia}`} className="flex flex-col gap-2">
        {lista.length === 0 ? (
          <p className="t-t2 m-0 rounded-ceap bg-fundo p-4 text-tinta-2">Sem aulas na {LONGOS[dia].toLowerCase()}.</p>
        ) : (
          lista.map((e) => (
            <div
              key={`${e.turma_id}-${e.inicio}`}
              className={`flex flex-col gap-1 rounded-ceap border p-4 ${dia === hoje ? 'border-azul-borda bg-azul-suave' : 'border-linha bg-fundo'}`}
            >
              <p className="m-0 text-[14px] font-semibold leading-none tabular-nums text-tinta-2">{e.inicio} às {e.fim}</p>
              <p className="m-0 text-[16px] font-extrabold leading-snug">{e.disciplina}</p>
              {e.sala && <p className="m-0 text-[14px] text-tinta-2">Sala {e.sala}</p>}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

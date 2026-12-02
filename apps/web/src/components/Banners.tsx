'use client';

import { useEffect, useState } from 'react';
import { CaretLeft, CaretRight, Pause, Play } from '@phosphor-icons/react';
import type { Aviso } from '@/lib/dados';

// Banner de imagem (palestra, evento, pesquisa). Fino de proposito: nao compete com o horario.
// Troca sozinho devagar, para com mouse/foco/pausa e nao anima se o aluno pediu menos movimento.
export function Banners({ lista }: { lista: Aviso[] }) {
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
  const ir = (d: number) => setI((n) => (n + d + lista.length) % lista.length);
  const automatico = tocando && !reduzido && lista.length > 1;

  const conteudo = a.imagem_url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={a.imagem_url} alt={a.imagem_alt ?? a.titulo} className="block aspect-[2.6/1] w-full object-cover object-left sm:aspect-[6.67/1]" />
  ) : (
    <div className="flex aspect-[2.6/1] flex-col justify-center gap-1 bg-fundo px-6 sm:aspect-[6.67/1]">
      <p className="m-0 text-[18px] font-extrabold leading-snug">{a.titulo}</p>
      {a.descricao && <p className="t-t2 m-0 text-tinta-2">{a.descricao}</p>}
    </div>
  );

  const botao = 'flex size-11 items-center justify-center rounded-ceap bg-branco/90 text-tinta hover:bg-branco';

  return (
    <section
      aria-roledescription="carrossel"
      aria-label="Palestras, eventos e pesquisas"
      onMouseEnter={() => setParado(true)}
      onMouseLeave={() => setParado(false)}
      onFocus={() => setParado(true)}
      onBlur={() => setParado(false)}
      className="relative overflow-hidden rounded-ceap border border-linha"
    >
      <div aria-live={automatico ? 'off' : 'polite'}>
        {a.link_url && /^https?:\/\//.test(a.link_url) ? (
          <a href={a.link_url} target="_blank" rel="noreferrer" aria-label={`${a.titulo}. Abrir`} className="block">{conteudo}</a>
        ) : conteudo}
      </div>

      {lista.length > 1 && (
        <>
          {/* Computador: setas, contagem e pausa sobre a imagem */}
          <div className="absolute bottom-2 right-2 hidden items-center gap-1 rounded-ceap bg-branco/90 p-0.5 sm:flex">
            <button type="button" onClick={() => ir(-1)} aria-label="Banner anterior" className={botao}>
              <CaretLeft size={20} weight="bold" aria-hidden="true" />
            </button>
            <span className="min-w-[52px] text-center text-[14px] font-semibold tabular-nums text-tinta">{i + 1} de {lista.length}</span>
            <button type="button" onClick={() => ir(1)} aria-label="Próximo banner" className={botao}>
              <CaretRight size={20} weight="bold" aria-hidden="true" />
            </button>
            {!reduzido && (
              <button type="button" onClick={() => setTocando(!tocando)} aria-label={tocando ? 'Pausar a troca automática' : 'Retomar a troca automática'} className={botao}>
                {tocando ? <Pause size={20} weight="bold" aria-hidden="true" /> : <Play size={20} weight="bold" aria-hidden="true" />}
              </button>
            )}
          </div>
          {/* Celular: so pontos, discretos, no canto */}
          <div className="absolute bottom-1 right-1 flex sm:hidden">
            {lista.map((b, n) => (
              <button key={b.id} type="button" onClick={() => setI(n)} aria-label={`Banner ${n + 1} de ${lista.length}`} aria-current={n === i} className="flex size-8 items-center justify-center">
                <span className={`block size-2.5 rounded-full border border-tinta-2 ${n === i ? 'bg-tinta-2' : 'bg-branco/80'}`} />
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

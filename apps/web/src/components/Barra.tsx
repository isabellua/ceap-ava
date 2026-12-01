'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  House, GraduationCap, ListChecks, Clock, Wallet, ClipboardText, SignOut, List, X,
} from '@phosphor-icons/react';
import { sair } from '@/app/actions';
import { FaixaVerde } from './ui-cliente';

const ITENS = [
  { href: '/', rotulo: 'Painel', Icone: House },
  { href: '/notas', rotulo: 'Notas', Icone: GraduationCap },
  { href: '/frequencia', rotulo: 'Frequência', Icone: ListChecks },
  { href: '/horario', rotulo: 'Horário', Icone: Clock },
  { href: '/mensalidades', rotulo: 'Mensalidades', Icone: Wallet },
  { href: '/solicitacoes', rotulo: 'Solicitações', Icone: ClipboardText },
];

function Logo({ largura }: { largura: number }) {
  return (
    <div className="inline-flex rounded-ceap bg-branco p-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/logo.png" alt="CEAP, Centro de Ensino Superior do Amapá" width={largura} height={Math.round(largura * 0.523)} />
    </div>
  );
}

function Navegacao({ aoNavegar }: { aoNavegar?: () => void }) {
  const caminho = usePathname();
  return (
    <nav aria-label="Principal" className="flex flex-col gap-1">
      {ITENS.map(({ href, rotulo, Icone }) => {
        const ativo = href === '/' ? caminho === '/' : caminho.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            onClick={aoNavegar}
            aria-current={ativo ? 'page' : undefined}
            className={`flex min-h-12 items-center gap-3 rounded-ceap px-4 py-3 text-[16px] font-semibold leading-none no-underline transition-colors ${
              ativo ? 'bg-amarelo text-royal' : 'text-branco hover:bg-white/10'
            }`}
          >
            <Icone size={24} weight="bold" aria-hidden="true" />
            {rotulo}
          </Link>
        );
      })}
    </nav>
  );
}

function Usuario({ nome }: { nome: string }) {
  return (
    <div className="flex flex-col gap-3 border-t border-white/30 pt-5">
      <div className="flex flex-col gap-1">
        <p className="t-label m-0 text-branco/80">Aluno</p>
        <p className="m-0 text-[16px] font-semibold leading-snug text-branco">{nome}</p>
      </div>
      <form action={sair}>
        <button type="submit" className="btn w-full justify-start bg-white/10 text-branco hover:bg-branco hover:text-royal">
          <SignOut size={22} weight="bold" aria-hidden="true" />
          Sair
        </button>
      </form>
    </div>
  );
}

export function Barra({ nome }: { nome: string }) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      {/* Computador: coluna fixa azul com arcos, logo no selo branco e faixa verde na base */}
      <aside className="arcos sobre-azul sticky top-0 hidden h-[100dvh] flex-col justify-between overflow-y-auto px-5 pb-10 pt-8 lg:flex">
        <div className="flex flex-col gap-8">
          <Logo largura={188} />
          <Navegacao />
        </div>
        <Usuario nome={nome} />
        <FaixaVerde />
      </aside>

      {/* Celular: barra no topo com menu */}
      <header className="arcos sobre-azul sticky top-0 z-40 lg:hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <Logo largura={96} />
          <button
            type="button"
            className="btn bg-white/10 px-3 text-branco hover:bg-branco hover:text-royal"
            aria-expanded={aberto}
            aria-controls="menu-celular"
            onClick={() => setAberto(!aberto)}
          >
            {aberto ? <X size={24} weight="bold" aria-hidden="true" /> : <List size={24} weight="bold" aria-hidden="true" />}
            <span>{aberto ? 'Fechar' : 'Menu'}</span>
          </button>
        </div>
        {aberto && (
          <div id="menu-celular" className="flex max-h-[calc(100dvh-72px)] flex-col gap-6 overflow-y-auto px-4 pb-8 pt-2">
            <Navegacao aoNavegar={() => setAberto(false)} />
            <Usuario nome={nome} />
          </div>
        )}
        <div aria-hidden="true" className="h-[14px] bg-verde" />
      </header>
    </>
  );
}

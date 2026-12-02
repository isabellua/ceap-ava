'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  House, GraduationCap, Wallet, ClipboardText, SignOut, List, X,
} from '@phosphor-icons/react';
import { sair } from '@/app/actions';

// Painel traz o horario; Disciplinas traz notas e frequencia. Cada coisa em um lugar so.
const ITENS = [
  { href: '/', rotulo: 'Painel', Icone: House },
  { href: '/disciplinas', rotulo: 'Disciplinas', Icone: GraduationCap },
  { href: '/mensalidades', rotulo: 'Mensalidades', Icone: Wallet },
  { href: '/solicitacoes', rotulo: 'Solicitações', Icone: ClipboardText },
];

// Superficie clara: o logo oficial entra direto, sem selo. O azul fica so no item ativo.
function Logo({ largura }: { largura: number }) {
  return (
    <Link href="/" aria-label="CEAP, painel do aluno" className="inline-flex">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/logo.png" alt="CEAP, Centro de Ensino Superior do Amapá" width={largura} height={Math.round(largura * 0.523)} />
    </Link>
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
            className={`flex min-h-11 items-center gap-3 rounded-ceap px-3 py-2.5 text-[16px] font-semibold leading-none no-underline transition-colors ${
              ativo ? 'bg-azul-suave text-royal shadow-[inset_4px_0_0_var(--color-royal)]' : 'text-tinta-2 hover:bg-fundo hover:text-tinta'
            }`}
          >
            <Icone size={22} weight="bold" aria-hidden="true" />
            {rotulo}
          </Link>
        );
      })}
    </nav>
  );
}

function iniciais(nome: string) {
  return nome.split(/\s+/).filter((p) => /^\p{L}/u.test(p)).slice(0, 2).map((p) => p[0].toUpperCase()).join('');
}

function Usuario({ nome }: { nome: string }) {
  return (
    <div className="flex flex-col gap-3 border-t border-linha pt-4">
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-ceap bg-fundo text-[16px] font-extrabold text-royal">
          {iniciais(nome)}
        </span>
        <div className="flex min-w-0 flex-col">
          <p className="m-0 truncate text-[16px] font-semibold leading-snug">{nome}</p>
          <p className="t-t2 m-0 text-tinta-2">Aluno</p>
        </div>
      </div>
      <form action={sair}>
        <button type="submit" className="btn w-full justify-start bg-transparent px-3 text-tinta-2 hover:bg-fundo hover:text-tinta">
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
      {/* Computador: coluna clara fixa */}
      <aside className="sticky top-0 hidden h-[100dvh] flex-col justify-between overflow-y-auto border-r border-linha bg-branco px-5 pb-6 pt-7 lg:flex">
        <div className="flex flex-col gap-9">
          <Logo largura={168} />
          <Navegacao />
        </div>
        <Usuario nome={nome} />
      </aside>

      {/* Celular: barra clara no topo com menu */}
      <header className="sticky top-0 z-40 border-b border-linha bg-branco lg:hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <Logo largura={104} />
          <button
            type="button"
            className="btn btn-contorno px-4"
            aria-expanded={aberto}
            aria-controls="menu-celular"
            onClick={() => setAberto(!aberto)}
          >
            {aberto ? <X size={22} weight="bold" aria-hidden="true" /> : <List size={22} weight="bold" aria-hidden="true" />}
            <span>{aberto ? 'Fechar' : 'Menu'}</span>
          </button>
        </div>
        {aberto && (
          <div id="menu-celular" className="flex max-h-[calc(100dvh-72px)] flex-col gap-6 overflow-y-auto px-4 pb-6 pt-2">
            <Navegacao aoNavegar={() => setAberto(false)} />
            <Usuario nome={nome} />
          </div>
        )}
      </header>
    </>
  );
}

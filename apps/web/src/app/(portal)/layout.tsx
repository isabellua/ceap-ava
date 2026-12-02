import { redirect } from 'next/navigation';
import { criarCliente } from '@/lib/supabase/server';
import { getPerfil } from '@/lib/dados';
import { Barra } from '@/components/Barra';
import { Vazio } from '@/components/ui';
import { sair } from '@/app/actions';

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const supabase = await criarCliente();
  const perfil = await getPerfil(supabase);
  if (!perfil) redirect('/login');

  // Este portal e do aluno. Secretaria, direcao, financeiro, docente e TI terao as suas telas.
  if (perfil.papel !== 'aluno') {
    return (
      <main className="mx-auto flex min-h-[100dvh] max-w-[640px] items-center px-6">
        <Vazio
          titulo="Esta área é do aluno"
          acao={
            <form action={sair}>
              <button type="submit" className="btn btn-azul">Sair</button>
            </form>
          }
        >
          O seu perfil ({perfil.papel}) terá uma tela própria. Ela ainda não foi construída.
        </Vazio>
      </main>
    );
  }

  return (
    <div className="min-h-[100dvh] lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-ceap focus:bg-amarelo focus:px-4 focus:py-3 focus:font-semibold focus:text-royal">
        Pular para o conteúdo
      </a>
      <Barra nome={perfil.nome} />
      <main id="conteudo" className="mx-auto w-full max-w-[1200px] px-4 pb-28 pt-8 sm:px-8 lg:px-12 lg:py-12">
        {children}
      </main>
    </div>
  );
}

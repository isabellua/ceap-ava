import Link from 'next/link';
import { ArrowLeft } from '@phosphor-icons/react/dist/ssr';
import { criarCliente } from '@/lib/supabase/server';
import { getTipos } from '@/lib/dados';
import { Cabecalho } from '@/components/ui';
import { FormNova } from './FormNova';

export const metadata = { title: 'Nova solicitação | Portal do aluno CEAP' };

export default async function Nova() {
  const supabase = await criarCliente();
  const tipos = await getTipos(supabase);

  return (
    <>
      <Link href="/solicitacoes" className="mb-4 inline-flex items-center gap-2 text-[16px] font-semibold text-royal">
        <ArrowLeft size={20} weight="bold" aria-hidden="true" /> Todas as solicitações
      </Link>
      <Cabecalho titulo="Nova solicitação" subtitulo="Escolha o documento ou serviço. Você vê a taxa antes de enviar." />
      <FormNova tipos={tipos} />
    </>
  );
}

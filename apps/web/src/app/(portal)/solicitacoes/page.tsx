import Link from 'next/link';
import { Plus, ArrowRight } from '@phosphor-icons/react/dist/ssr';
import { criarCliente } from '@/lib/supabase/server';
import { getSolicitacoes } from '@/lib/dados';
import { dataHora, legivel, moeda } from '@/lib/format';
import { SOLICITACAO } from '@/lib/status';
import { Cabecalho, Selo, Vazio } from '@/components/ui';

export const metadata = { title: 'Solicitações | Portal do aluno CEAP' };

export default async function Solicitacoes() {
  const supabase = await criarCliente();
  const lista = await getSolicitacoes(supabase);

  return (
    <>
      <Cabecalho
        titulo="Solicitações"
        subtitulo="Declarações, histórico e outros documentos. Cada pedido passa pela secretaria e, quando precisa, pelo financeiro e pela direção."
        acao={
          <Link href="/solicitacoes/nova" className="btn btn-azul self-start">
            <Plus size={22} weight="bold" aria-hidden="true" />
            Nova solicitação
          </Link>
        }
      />
      {lista.length === 0 ? (
        <Vazio
          titulo="Você ainda não fez nenhuma solicitação"
          acao={<Link href="/solicitacoes/nova" className="btn btn-azul">Fazer a primeira</Link>}
        >
          Peça declaração de matrícula, histórico, segunda via e outros documentos aqui. Você acompanha cada etapa.
        </Vazio>
      ) : (
        <ul className="m-0 grid list-none gap-4 p-0">
          {lista.map((s) => {
            const st = SOLICITACAO[s.status] ?? SOLICITACAO.solicitada;
            return (
              <li key={s.id}>
                <Link
                  href={`/solicitacoes/${s.id}`}
                  className="flex flex-col gap-4 rounded-ceap border border-linha bg-branco p-6 text-tinta no-underline transition-colors hover:bg-white sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex flex-col gap-1">
                    <p className="t-s m-0">{legivel(s.tipo.nome)}</p>
                    <p className="t-t2 m-0 text-tinta-2">
                      Enviada em {dataHora(s.criado_em)}{s.valor > 0 ? `, taxa de ${moeda(s.valor)}` : ', sem taxa'}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <Selo tom={st.tom}>{st.rotulo}</Selo>
                    <ArrowRight size={22} weight="bold" aria-hidden="true" className="text-royal" />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

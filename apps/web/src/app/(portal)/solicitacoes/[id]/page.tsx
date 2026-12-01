import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Check } from '@phosphor-icons/react/dist/ssr';
import { criarCliente } from '@/lib/supabase/server';
import { getEventos, getSolicitacoes } from '@/lib/dados';
import { dataHora, legivel, moeda } from '@/lib/format';
import { SOLICITACAO, etapasDoTipo } from '@/lib/status';
import { Aviso, Cabecalho, Cartao, Selo } from '@/components/ui';
import { cancelarSolicitacao } from '../actions';

export default async function Detalhe({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const numero = Number(id);
  if (!Number.isInteger(numero)) notFound();

  const supabase = await criarCliente();
  const [lista, eventos] = await Promise.all([getSolicitacoes(supabase), getEventos(supabase, numero)]);
  const s = lista.find((x) => x.id === numero);
  if (!s) notFound();

  const st = SOLICITACAO[s.status];
  const etapas = etapasDoTipo(Number(s.tipo.valor), s.tipo.exige_assinatura_direcao);
  const quando = new Map<string, string>();
  for (const e of eventos) if (e.status && !quando.has(e.status)) quando.set(e.status, e.criado_em);

  // Estados fora do caminho (pendencia, recusa, cancelamento) entram no fim da linha do tempo.
  const foraDoCaminho = !etapas.includes(s.status);
  const linha = foraDoCaminho ? [...etapas.filter((e) => quando.has(e)), s.status] : etapas;
  const atual = linha.indexOf(s.status);
  // Nestes estados a etapa terminou e quem esta com o pedido agora e a etapa seguinte.
  const etapaConcluida = ['solicitada', 'pagamento_confirmado', 'assinado', 'entregue'].includes(s.status);
  const correnteIdx = etapaConcluida ? atual + 1 : atual;

  return (
    <>
      <Link href="/solicitacoes" className="mb-4 inline-flex items-center gap-2 text-[16px] font-semibold text-royal">
        <ArrowLeft size={20} weight="bold" aria-hidden="true" /> Todas as solicitações
      </Link>
      <Cabecalho
        titulo={legivel(s.tipo.nome)}
        subtitulo={`Enviada em ${dataHora(s.criado_em)}. ${Number(s.valor) > 0 ? `Taxa de ${moeda(s.valor)}.` : 'Sem taxa.'}${s.tipo.exige_assinatura_direcao ? ' Precisa da assinatura da direção.' : ''}`}
        acao={<Selo tom={st.tom}>{st.rotulo}</Selo>}
      />

      <div className="flex flex-col gap-6">
        <Aviso titulo={`Agora com: ${st.setor}`}>{st.ajuda}</Aviso>

        <Cartao>
          <h2 className="t-s m-0 mb-6 text-royal">Andamento</h2>
          <ol className="m-0 flex list-none flex-col p-0">
            {linha.map((etapa, i) => {
              const info = SOLICITACAO[etapa];
              const feita = i < correnteIdx;
              const corrente = i === correnteIdx;
              const data = quando.get(etapa);
              return (
                <li key={etapa} className="relative flex gap-4 pb-6 last:pb-0" aria-current={corrente ? 'step' : undefined}>
                  {i < linha.length - 1 && <span aria-hidden="true" className="absolute left-[15px] top-8 h-[calc(100%-2rem)] w-[2px] bg-linha-2" />}
                  <span
                    aria-hidden="true"
                    className={`z-10 flex size-8 shrink-0 items-center justify-center rounded-ceap text-[16px] font-semibold ${
                      feita ? 'bg-verde text-profundo' : corrente ? 'bg-amarelo text-royal' : 'bg-fundo text-tinta-2'
                    }`}
                  >
                    {feita ? <Check size={18} weight="bold" /> : i + 1}
                  </span>
                  <div className="flex flex-col gap-1">
                    <p className="m-0 text-[16px] font-semibold">{info.rotulo}</p>
                    <p className="t-t2 m-0 text-tinta-2">
                      {info.setor}{data ? `, ${dataHora(data)}` : corrente ? ', em andamento' : ', ainda não chegou'}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </Cartao>

        {s.descricao && (
          <Cartao className="flex flex-col gap-2">
            <h2 className="t-s m-0 text-royal">Sua observação</h2>
            <p className="t-t2 m-0 text-tinta">{s.descricao}</p>
          </Cartao>
        )}

        {s.status === 'solicitada' && (
          <form action={cancelarSolicitacao.bind(null, s.id)}>
            <button type="submit" className="btn btn-contorno">Cancelar solicitação</button>
          </form>
        )}
      </div>
    </>
  );
}

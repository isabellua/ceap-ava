import { criarCliente } from '@/lib/supabase/server';
import { getMensalidades } from '@/lib/dados';
import { dataCurta, mesAno, moeda } from '@/lib/format';
import { MENSALIDADE } from '@/lib/status';
import { Aviso, Cabecalho, Selo, Vazio } from '@/components/ui';

export const metadata = { title: 'Mensalidades | Portal do aluno CEAP' };

export default async function Mensalidades() {
  const supabase = await criarCliente();
  const lista = await getMensalidades(supabase);
  const emAberto = lista.filter((m) => m.status === 'aberta' || m.status === 'atrasada');
  const totalAberto = emAberto.reduce((soma, m) => soma + Number(m.valor), 0);

  return (
    <>
      <Cabecalho titulo="Mensalidades" subtitulo="Período letivo 20262." />
      {lista.length === 0 ? (
        <Vazio titulo="Nenhuma mensalidade">As mensalidades aparecem aqui quando o financeiro as lançar.</Vazio>
      ) : (
        <div className="flex flex-col gap-6">
          <div className="grid gap-6 sm:grid-cols-2">
            <div className="flex flex-col gap-2 rounded-ceap border border-linha bg-branco p-6">
              <p className="t-label m-0 text-tinta-2">Em aberto</p>
              <p className="t-d3 m-0 tabular-nums text-royal">{moeda(totalAberto)}</p>
              <p className="t-t2 m-0 text-tinta-2">{emAberto.length} {emAberto.length === 1 ? 'parcela' : 'parcelas'}</p>
            </div>
            <Aviso titulo="Como pagar">
              O pagamento online ainda não está disponível. Pague no financeiro: a baixa é confirmada por lá e aparece aqui como &quot;Paga&quot;.
            </Aviso>
          </div>

          <div className="overflow-x-auto rounded-ceap bg-branco">
            <table className="w-full min-w-[560px] border-collapse text-left">
              <caption className="sr-only">Mensalidades do período letivo 20262</caption>
              <thead>
                <tr className="border-b-2 border-royal">
                  <th scope="col" className="t-label px-6 py-4 text-tinta-2">Competência</th>
                  <th scope="col" className="t-label px-6 py-4 text-tinta-2">Vencimento</th>
                  <th scope="col" className="t-label px-6 py-4 text-right text-tinta-2">Valor</th>
                  <th scope="col" className="t-label px-6 py-4 text-tinta-2">Situação</th>
                </tr>
              </thead>
              <tbody>
                {lista.map((m) => {
                  const s = MENSALIDADE[m.status] ?? MENSALIDADE.aberta;
                  return (
                    <tr key={m.id} className="border-b border-linha last:border-b-0">
                      <th scope="row" className="px-6 py-4 text-[16px] font-semibold">{mesAno(m.competencia)}</th>
                      <td className="px-6 py-4 text-[16px] tabular-nums">{dataCurta(m.vencimento)}</td>
                      <td className="px-6 py-4 text-right text-[16px] tabular-nums">{moeda(m.valor)}</td>
                      <td className="px-6 py-4"><Selo tom={s.tom}>{s.rotulo}</Selo></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}

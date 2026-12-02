import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, FilePdf } from '@phosphor-icons/react/dist/ssr';
import { criarCliente } from '@/lib/supabase/server';
import { getDetalhe, getDisciplinas, frequenciaPorMes, type Item } from '@/lib/dados';
import { dataCurta, dataFuso, nomeMes, nota, percentual, pontos } from '@/lib/format';
import { metaAprovacao } from '@/lib/aprovacao';
import { SITUACAO } from '@/lib/status';
import { Cabecalho, Selo } from '@/components/ui';
import { BarraFrequencia, Destaque, Regua, Secao } from '@/components/disciplina';

// Nomes do banco ("1a NDA - Atividade AVA 1") em linguagem do aluno ("Exercício 1").
function nomeItem(i: Item) {
  return i.nome
    .replace(/^[12]a NDA - /, '')
    .replace('NDF - Prova final', 'Prova final')
    .replace('Atividade AVA', 'Exercício')
    .replace('2a chamada', '2ª chamada');
}

export default async function Disciplina({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const turmaId = Number(id);
  if (!Number.isInteger(turmaId)) notFound();

  const supabase = await criarCliente();
  const disciplinas = await getDisciplinas(supabase);
  const d = disciplinas.find((x) => x.turma_id === turmaId);
  if (!d) notFound();
  const det = await getDetalhe(supabase, turmaId);

  const s = SITUACAO[d.situacao] ?? SITUACAO.em_andamento;
  const meses = frequenciaPorMes(det.aulas);
  const faltasLista = det.aulas.filter((a) => a.faltas > 0).sort((a, b) => b.data.localeCompare(a.data));
  const verNdf = ['apto_ndf', 'aprovado_ndf', 'reprovado_ndf'].includes(d.situacao);

  const grupos = [
    { nda: 'NDA1', rotulo: '1ª NDA', total: d.nda1 },
    { nda: 'NDA2', rotulo: '2ª NDA', total: d.nda2 },
    { nda: 'NDF', rotulo: 'Prova final (NDF)', total: d.ndf },
  ]
    .map((g) => ({
      ...g,
      itens: det.itens.filter((i) => i.nda === g.nda && (
        i.valor !== null || (i.tipo !== 'segunda_chamada' && i.tipo !== 'extra' && (g.nda !== 'NDF' || verNdf))
      )),
    }))
    .filter((g) => g.itens.length > 0);

  const somaBruta = (nda: string) => {
    const v = det.itens.filter((i) => i.nda === nda);
    const fixos = v.filter((i) => !['prova', 'segunda_chamada'].includes(i.tipo)).reduce((a, i) => a + (i.valor ?? 0), 0);
    const prova = Math.max(...v.filter((i) => ['prova', 'segunda_chamada'].includes(i.tipo)).map((i) => i.valor ?? 0), 0);
    return fixos + prova;
  };

  return (
    <>
      <Link href="/disciplinas" className="mb-4 inline-flex items-center gap-2 text-[16px] font-semibold text-royal">
        <ArrowLeft size={20} weight="bold" aria-hidden="true" /> Todas as disciplinas
      </Link>
      <Cabecalho
        titulo={d.nome}
        subtitulo={`Turma ${d.codigo}${d.docente ? `, prof. ${d.docente}` : ''}.`}
        acao={<Selo tom={s.tom}>{s.rotulo}</Selo>}
      />

      <div className="flex flex-col gap-6">
        <Secao titulo="Para passar">
          <Destaque meta={metaAprovacao(d)} />
          <Regua d={d} />
        </Secao>

        {d.regime === 'NDA_NDF' && (
          <Secao titulo="Todas as notas" aside={d.media_final !== null ? <p className="t-t2 m-0 text-tinta-2">Resultado final <strong className="text-[20px] text-royal">{pontos(d.media_final)}</strong></p> : undefined}>
            <div className="grid gap-8 lg:grid-cols-2">
              {grupos.map((g) => {
                const bruta = g.nda !== 'NDF' ? somaBruta(g.nda) : null;
                return (
                  <div key={g.nda} className={`flex flex-col gap-2 ${g.nda === 'NDF' ? 'lg:col-span-2' : ''}`}>
                    <div className="flex items-baseline justify-between gap-4 border-b-2 border-royal pb-2">
                      <h3 className="m-0 text-[18px] font-extrabold">{g.rotulo}</h3>
                      <p className="m-0 text-[22px] font-extrabold tabular-nums text-royal">{g.total !== null ? nota(g.total) : '-'}</p>
                    </div>
                    {g.nda === 'NDF' ? (
                      <p className="t-t2 m-0 text-tinta-2">Vale até {nota(g.itens[0].pontos_max)} pontos. Só completa o que falta para passar.</p>
                    ) : (
                    <ul className="m-0 flex list-none flex-col p-0">
                      {g.itens.map((i) => (
                        <li key={i.id} className="flex items-baseline justify-between gap-4 border-b border-linha py-2.5 last:border-b-0">
                          <span className="text-[16px]">{nomeItem(i)}</span>
                          {i.valor !== null ? (
                            <span className="text-[16px] font-semibold tabular-nums">
                              {nota(i.valor)} <span className="font-normal text-tinta-2">de {nota(i.pontos_max)}</span>
                            </span>
                          ) : (
                            <span className="t-t2 text-tinta-2">Sem nota</span>
                          )}
                        </li>
                      ))}
                    </ul>
                    )}
                    {bruta !== null && g.total !== null && Math.abs(bruta - g.total) > 0.001 && (
                      <p className="t-t2 m-0 text-tinta-2">
                        A soma dos itens é {nota(bruta)}. O total sobe para o próximo meio ponto e vale no máximo {d.nda_maximo}.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </Secao>
        )}

        <Secao titulo="Frequência">
          <BarraFrequencia d={d} />
          {meses.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <caption className="sr-only">Frequência mês a mês</caption>
                <thead>
                  <tr className="border-b-2 border-royal">
                    <th scope="col" className="py-2 pr-4 text-[14px] font-semibold text-tinta-2">Mês</th>
                    <th scope="col" className="py-2 pr-4 text-right text-[14px] font-semibold text-tinta-2">Aulas</th>
                    <th scope="col" className="py-2 pr-4 text-right text-[14px] font-semibold text-tinta-2">Faltas</th>
                    <th scope="col" className="py-2 text-right text-[14px] font-semibold text-tinta-2">Presença</th>
                  </tr>
                </thead>
                <tbody>
                  {meses.map((m) => (
                    <tr key={m.mes} className="border-b border-linha last:border-b-0">
                      <th scope="row" className="py-2.5 pr-4 text-[16px] font-semibold">{nomeMes(m.mes)}</th>
                      <td className="py-2.5 pr-4 text-right text-[16px] tabular-nums">{m.dadas}</td>
                      <td className="py-2.5 pr-4 text-right text-[16px] tabular-nums">{m.faltas || '-'}</td>
                      <td className="py-2.5 text-right text-[16px] tabular-nums">{percentual(m.dadas ? 1 - m.faltas / m.dadas : null)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {faltasLista.length > 0 && (
            <div className="flex flex-col gap-2 border-t border-linha pt-4">
              <h3 className="m-0 text-[16px] font-semibold">Faltas registradas</h3>
              <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
                {faltasLista.map((a) => (
                  <li key={a.data} className="rounded-ceap bg-vermelho-fundo px-3 py-1.5 text-[16px] font-semibold tabular-nums text-vermelho-texto">
                    {dataCurta(a.data)}: {a.faltas} {a.faltas === 1 ? 'falta' : 'faltas'}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="t-t2 m-0 text-tinta-2">Cada aula tem 50 minutos. Com duas aulas no dia, perder só a primeira conta 1 falta.</p>
        </Secao>

        <Secao titulo="Atividades">
          {det.atividades.length === 0 ? (
            <p className="t-t2 m-0 text-tinta-2">O professor ainda não publicou atividades.</p>
          ) : (
            <ul className="m-0 flex list-none flex-col p-0">
              {det.atividades.map((a) => {
                const prazoPassou = new Date(a.prazo) < new Date();
                return (
                  <li key={a.id} className="flex flex-col gap-3 border-b border-linha py-4 first:pt-0 last:border-b-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-col gap-1">
                      <p className="m-0 text-[16px] font-semibold">{a.titulo}</p>
                      <p className="t-t2 m-0 text-tinta-2">Publicada em {dataFuso(a.criado_em)}, prazo {dataFuso(a.prazo)}</p>
                      {a.descricao && <p className="t-t2 m-0 max-w-[60ch] text-tinta-2">{a.descricao}</p>}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 sm:justify-end">
                      {a.entregue_em ? (
                        <Selo tom="verde">Entregue em {dataFuso(a.entregue_em)}</Selo>
                      ) : (
                        <Selo tom={prazoPassou ? 'vermelho' : 'neutro'}>{prazoPassou ? 'Não entregue' : 'Aberta'}</Selo>
                      )}
                      {a.pontos_max !== null && (
                        <p className="m-0 min-w-[96px] text-right text-[16px] font-semibold tabular-nums">
                          {a.nota !== null ? (
                            <>{nota(a.nota)} <span className="font-normal text-tinta-2">de {nota(a.pontos_max)}</span></>
                          ) : (
                            <span className="font-normal text-tinta-2">Sem nota</span>
                          )}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Secao>

        <Secao titulo="Materiais do professor">
          {det.materiais.length === 0 ? (
            <p className="t-t2 m-0 text-tinta-2">O professor ainda não publicou materiais.</p>
          ) : (
            <>
              <ul className="m-0 flex list-none flex-col p-0">
                {det.materiais.map((m, idx) => (
                  <li key={m.id} className="flex items-center justify-between gap-4 border-b border-linha py-3 first:pt-0 last:border-b-0 last:pb-0">
                    <span className="inline-flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                      <FilePdf size={26} weight="bold" aria-hidden="true" className="shrink-0 text-royal" />
                      <span className="text-[16px] font-semibold">{m.titulo}</span>
                      {idx === 0 && <span className="shrink-0 rounded-ceap bg-amarelo px-2 py-1 text-[14px] font-semibold leading-none text-royal">Mais recente</span>}
                    </span>
                    <span className="t-t2 shrink-0 tabular-nums text-tinta-2">{dataFuso(m.publicado_em)}</span>
                  </li>
                ))}
              </ul>
              <p className="t-t2 m-0 text-tinta-2">O download dos arquivos chega quando o armazenamento de arquivos for ativado.</p>
            </>
          )}
        </Secao>
      </div>
    </>
  );
}

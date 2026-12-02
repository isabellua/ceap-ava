import Link from 'next/link';
import { ArrowRight, FilePdf, Exam } from '@phosphor-icons/react/dist/ssr';
import { criarCliente } from '@/lib/supabase/server';
import { getDisciplinas, getUltimasPublicacoes } from '@/lib/dados';
import { dataFuso, pontos } from '@/lib/format';
import { metaAprovacao } from '@/lib/aprovacao';
import { SITUACAO } from '@/lib/status';
import { Cabecalho, Selo, Vazio } from '@/components/ui';
import { BarraFrequencia, Destaque, Regua } from '@/components/disciplina';

export const metadata = { title: 'Disciplinas | Portal do aluno CEAP' };

export default async function Disciplinas() {
  const supabase = await criarCliente();
  const [disciplinas, publicacoes] = await Promise.all([getDisciplinas(supabase), getUltimasPublicacoes(supabase)]);

  return (
    <>
      <Cabecalho
        titulo="Disciplinas"
        subtitulo="Período letivo 20262. Em cada disciplina: se você está passando, quanto falta, a frequência e a última novidade do professor. Clique para ver tudo."
      />
      {disciplinas.length === 0 ? (
        <Vazio titulo="Sem disciplinas neste período">Quando a secretaria registrar a sua matrícula, elas aparecem aqui.</Vazio>
      ) : (
        <ul className="m-0 grid list-none gap-6 p-0 xl:grid-cols-2">
          {disciplinas.map((d) => {
            const s = SITUACAO[d.situacao] ?? SITUACAO.em_andamento;
            const pub = publicacoes.get(d.turma_id);
            const PubIcone = pub?.tipo === 'atividade' ? Exam : FilePdf;
            return (
              <li key={d.turma_id}>
                <Link
                  href={`/disciplinas/${d.turma_id}`}
                  className="flex h-full flex-col gap-5 rounded-ceap border border-linha bg-branco p-6 text-tinta no-underline transition-colors hover:border-royal"
                >
                  <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex flex-col gap-1">
                      <h2 className="t-s m-0">{d.nome}</h2>
                      <p className="t-t2 m-0 text-tinta-2">Turma {d.codigo}{d.docente ? `, prof. ${d.docente}` : ''}</p>
                    </div>
                    <Selo tom={s.tom}>{s.rotulo}</Selo>
                  </header>

                  <Destaque meta={metaAprovacao(d)} />
                  <Regua d={d} />

                  {d.regime === 'NDA_NDF' && (
                    <dl className="m-0 grid grid-cols-3 gap-3 border-t border-linha pt-4">
                      {[
                        ['1ª NDA', pontos(d.nda1)],
                        ['2ª NDA', pontos(d.nda2)],
                        [d.ndf !== null ? 'NDF' : 'Resultado final', d.ndf !== null ? pontos(d.ndf) : pontos(d.media_final)],
                      ].map(([r, v]) => (
                        <div key={r} className="flex flex-col gap-1">
                          <dt className="t-t2 text-tinta-2">{r}</dt>
                          <dd className="m-0 text-[22px] font-semibold leading-none tabular-nums">{v}</dd>
                        </div>
                      ))}
                    </dl>
                  )}

                  <BarraFrequencia d={d} compacta />

                  <footer className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-linha pt-4">
                    {pub ? (
                      <p className="t-t2 m-0 inline-flex min-w-0 items-center gap-2 text-tinta-2">
                        <PubIcone size={20} weight="bold" aria-hidden="true" className="shrink-0" />
                        <span className="truncate">Mais recente: {pub.titulo}, {dataFuso(pub.quando)}</span>
                      </p>
                    ) : (
                      <p className="t-t2 m-0 text-tinta-2">Nenhuma publicação do professor ainda.</p>
                    )}
                    <span className="inline-flex items-center gap-2 text-[16px] font-semibold text-royal">
                      Ver detalhes <ArrowRight size={20} weight="bold" aria-hidden="true" />
                    </span>
                  </footer>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

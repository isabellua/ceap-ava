import Link from 'next/link';
import { ArrowRight } from '@phosphor-icons/react/dist/ssr';
import { criarCliente } from '@/lib/supabase/server';
import { getAvisos, getDisciplinas, getMensalidades, getPerfil, getSlots, getSolicitacoes, juntarEncontros } from '@/lib/dados';
import { diaDaSemanaHoje, dataCurta, legivel, mesAno, moeda, percentual, primeiroNome, saudacao } from '@/lib/format';
import { metaAprovacao } from '@/lib/aprovacao';
import { coresDasDisciplinas } from '@/lib/cores';
import { MENSALIDADE, SITUACAO, SOLICITACAO } from '@/lib/status';
import { Aviso, Cabecalho, Cartao, Selo } from '@/components/ui';
import { AulasHoje, GradeSemana, SemanaLista } from '@/components/Horario';
import { Avisos } from '@/components/Avisos';

// Ordem do painel: aulas de hoje e proxima aula, semana em grade, avisos (discretos), mensalidade,
// solicitacoes e, por ultimo, as disciplinas em faixa horizontal.
export default async function Painel() {
  const supabase = await criarCliente();
  const [perfil, disciplinas, slots, mensalidades, solicitacoes, avisos] = await Promise.all([
    getPerfil(supabase), getDisciplinas(supabase), getSlots(supabase), getMensalidades(supabase), getSolicitacoes(supabase), getAvisos(supabase),
  ]);

  const hoje = diaDaSemanaHoje();
  const encontros = juntarEncontros(slots);
  const cores = coresDasDisciplinas([...slots.map((s) => s.turma_id), ...disciplinas.map((d) => d.turma_id)]);
  const proximaMensalidade = mensalidades.find((m) => m.status === 'aberta' || m.status === 'atrasada');
  const abertas = solicitacoes.filter((s) => !['entregue', 'recusada', 'cancelada'].includes(s.status));
  const aptas = disciplinas.filter((d) => d.situacao === 'apto_ndf');

  return (
    <div className="flex flex-col gap-6">
      <Cabecalho
        titulo={`${saudacao()}, ${primeiroNome(perfil?.nome ?? 'aluno')}`}
        subtitulo="Período letivo 20262."
      />

      <Cartao className="flex flex-col gap-6">
        <div className="flex flex-col gap-4">
          <h2 className="t-s m-0">Hoje</h2>
          <AulasHoje encontros={encontros} hoje={hoje} />
        </div>
        <div className="flex flex-col gap-4 border-t border-linha pt-6">
          <h2 className="t-s m-0">Sua semana</h2>
          <GradeSemana slots={slots} hoje={hoje} cores={cores} />
          <SemanaLista encontros={encontros} hoje={hoje} cores={cores} />
        </div>
      </Cartao>

      <Avisos lista={avisos} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Cartao className="flex flex-col gap-4">
          <h2 className="t-s m-0">Mensalidade</h2>
          {proximaMensalidade ? (
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="flex flex-col gap-1">
                <p className="m-0 text-[16px] font-semibold">{mesAno(proximaMensalidade.competencia)}</p>
                <p className="m-0 text-[28px] font-extrabold leading-none tabular-nums">{moeda(proximaMensalidade.valor)}</p>
                <p className="t-t2 m-0 text-tinta-2">Vence em {dataCurta(proximaMensalidade.vencimento)}</p>
              </div>
              <Selo tom={MENSALIDADE[proximaMensalidade.status].tom}>{MENSALIDADE[proximaMensalidade.status].rotulo}</Selo>
            </div>
          ) : (
            <p className="t-t2 m-0 text-tinta-2">Nenhuma mensalidade em aberto.</p>
          )}
          <Link href="/mensalidades" className="mt-auto inline-flex items-center gap-2 text-[16px] font-semibold text-royal">
            Todas as mensalidades <ArrowRight size={20} weight="bold" aria-hidden="true" />
          </Link>
        </Cartao>

        <Cartao className="flex flex-col gap-4">
          <h2 className="t-s m-0">Solicitações em andamento</h2>
          {abertas.length === 0 ? (
            <p className="t-t2 m-0 text-tinta-2">Nada em andamento.</p>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-3 p-0">
              {abertas.slice(0, 3).map((s) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-2">
                  <Link href={`/solicitacoes/${s.id}`} className="text-[16px] font-semibold text-tinta no-underline hover:text-royal">
                    {legivel(s.tipo.nome)}
                  </Link>
                  <Selo tom={SOLICITACAO[s.status].tom}>{SOLICITACAO[s.status].rotulo}</Selo>
                </li>
              ))}
            </ul>
          )}
          <Link href="/solicitacoes" className="mt-auto inline-flex items-center gap-2 text-[16px] font-semibold text-royal">
            Ver solicitações <ArrowRight size={20} weight="bold" aria-hidden="true" />
          </Link>
        </Cartao>
      </div>

      {aptas.length > 0 && (
        <Aviso titulo="Atenção">
          <p className="m-0">
            Você está apto à NDF em {aptas.map((d) => d.nome).join(', ')}.{' '}
            <Link href={`/disciplinas/${aptas[0].turma_id}`} className="font-semibold text-royal">Veja quanto precisa tirar</Link>.
          </p>
        </Aviso>
      )}

      <section aria-labelledby="titulo-disc" className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <h2 id="titulo-disc" className="t-s m-0">Suas disciplinas</h2>
          <Link href="/disciplinas" className="inline-flex items-center gap-2 text-[16px] font-semibold text-royal">
            Ver todas <ArrowRight size={20} weight="bold" aria-hidden="true" />
          </Link>
        </div>
        <ul className="m-0 flex list-none snap-x snap-mandatory gap-4 overflow-x-auto p-0 pb-2">
          {disciplinas.map((d) => {
            const meta = metaAprovacao(d);
            const s = SITUACAO[d.situacao] ?? SITUACAO.em_andamento;
            const cor = cores.get(d.turma_id);
            return (
              <li key={d.turma_id} className="w-[300px] shrink-0 snap-start">
                <Link
                  href={`/disciplinas/${d.turma_id}`}
                  className="flex h-full flex-col gap-3 rounded-ceap border border-linha bg-branco p-5 text-tinta no-underline transition-colors hover:border-royal"
                >
                  <p className="m-0 flex items-start gap-3 text-[16px] font-semibold leading-snug">
                    <span aria-hidden="true" className="mt-1 size-4 shrink-0 rounded-[4px] border" style={{ background: cor?.fundo, borderColor: cor?.borda }} />
                    {d.nome}
                  </p>
                  <div><Selo tom={s.tom}>{s.rotulo}</Selo></div>
                  <p className="t-t2 m-0 text-tinta-2">{meta.titulo}</p>
                  {d.carga_horaria_aulas ? (
                    <p className="t-t2 m-0 mt-auto tabular-nums text-tinta-2">Frequência {percentual(d.freq_pct)}</p>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

import Link from 'next/link';
import { Plus, ArrowRight, Clock, MapPin } from '@phosphor-icons/react/dist/ssr';
import { criarCliente } from '@/lib/supabase/server';
import { getPerfil, getDisciplinas, getHorario, getMensalidades, getSolicitacoes } from '@/lib/dados';
import { DIAS, diaDaSemanaHoje, legivel, moeda, nota, percentual, primeiroNome, saudacao, dataCurta, mesAno } from '@/lib/format';
import { SITUACAO, SOLICITACAO, MENSALIDADE } from '@/lib/status';
import { Aviso, Cabecalho, Cartao, Selo } from '@/components/ui';

export default async function Painel() {
  const supabase = await criarCliente();
  const [perfil, disciplinas, horario, mensalidades, solicitacoes] = await Promise.all([
    getPerfil(supabase), getDisciplinas(supabase), getHorario(supabase), getMensalidades(supabase), getSolicitacoes(supabase),
  ]);

  const hoje = diaDaSemanaHoje();
  const aulasHoje = horario.filter((h) => h.dia === hoje);
  const proxima = aulasHoje.length ? null : (horario.find((h) => h.dia > hoje) ?? horario[0]);
  const proximaMensalidade = mensalidades.find((m) => m.status === 'aberta' || m.status === 'atrasada');
  const abertas = solicitacoes.filter((s) => !['entregue', 'recusada', 'cancelada'].includes(s.status));
  const aptas = disciplinas.filter((d) => d.situacao === 'apto_ndf');
  const faltasRisco = disciplinas.filter((d) => d.situacao === 'reprovado_frequencia');
  const aprovadas = disciplinas.filter((d) => d.situacao === 'aprovado_direto' || d.situacao === 'aprovado_ndf').length;
  const menorFreq = disciplinas
    .filter((d) => d.freq_pct !== null && d.carga_horaria_aulas)
    .sort((a, b) => Number(a.freq_pct) - Number(b.freq_pct))[0];

  return (
    <div className="flex flex-col gap-6">
      <Cabecalho
        titulo={`${saudacao()}, ${primeiroNome(perfil?.nome ?? 'aluno')}`}
        subtitulo="Seu resumo do período letivo 20262."
        acao={
          <Link href="/solicitacoes/nova" className="btn btn-azul self-start sm:self-auto">
            <Plus size={22} weight="bold" aria-hidden="true" />
            Nova solicitação
          </Link>
        }
      />

      {/* Resumo com numeros reais do aluno: linhas finas entre as celulas, sem caixas aninhadas */}
      <dl className="m-0 mb-2 grid grid-cols-2 gap-px overflow-hidden rounded-ceap border border-linha bg-linha lg:grid-cols-4">
        {[
          { rotulo: 'Disciplinas', valor: String(disciplinas.length), detalhe: `${aprovadas} ${aprovadas === 1 ? 'aprovada' : 'aprovadas'}` },
          { rotulo: 'Menor frequência', valor: menorFreq ? percentual(menorFreq.freq_pct) : '-', detalhe: menorFreq ? menorFreq.nome : 'sem faltas lançadas' },
          { rotulo: 'Próximo vencimento', valor: proximaMensalidade ? dataCurta(proximaMensalidade.vencimento) : '-', detalhe: proximaMensalidade ? moeda(proximaMensalidade.valor) : 'nada em aberto' },
          { rotulo: 'Solicitações', valor: String(abertas.length), detalhe: 'em andamento' },
        ].map((c) => (
          <div key={c.rotulo} className="flex flex-col gap-1 bg-branco p-5">
            <dt className="t-t2 text-tinta-2">{c.rotulo}</dt>
            <dd className="m-0 text-[22px] font-semibold leading-tight tabular-nums">{c.valor}</dd>
            <dd className="t-t2 m-0 truncate text-tinta-2">{c.detalhe}</dd>
          </div>
        ))}
      </dl>

      {(aptas.length > 0 || faltasRisco.length > 0) && (
        <Aviso titulo="Atenção">
          {aptas.length > 0 && (
            <p className="m-0">
              Você está apto à NDF em {aptas.map((d) => d.nome).join(', ')}.{' '}
              <Link href="/notas" className="font-semibold text-royal">Veja quanto precisa tirar</Link>.
            </p>
          )}
          {faltasRisco.length > 0 && (
            <p className="m-0">
              Frequência abaixo do mínimo em {faltasRisco.map((d) => d.nome).join(', ')}.{' '}
              <Link href="/frequencia" className="font-semibold text-royal">Ver frequência</Link>.
            </p>
          )}
        </Aviso>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <Cartao className="flex flex-col gap-5 lg:col-span-7">
          <div className="flex items-center justify-between gap-4">
            <h2 className="t-s m-0">Suas disciplinas</h2>
            <Link href="/notas" className="inline-flex items-center gap-2 text-[16px] font-semibold text-royal">
              Ver notas <ArrowRight size={20} weight="bold" aria-hidden="true" />
            </Link>
          </div>
          <ul className="m-0 flex list-none flex-col p-0">
            {disciplinas.map((d) => {
              const s = SITUACAO[d.situacao] ?? SITUACAO.em_andamento;
              return (
                <li key={d.turma_id} className="flex flex-col gap-2 border-t border-linha py-4 first:border-t-0 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-col gap-1">
                    <p className="m-0 text-[16px] font-semibold">{d.nome}</p>
                    <p className="t-t2 m-0 text-tinta-2">{d.codigo}</p>
                  </div>
                  <div className="flex items-center gap-4">
                    {d.media_final !== null && (
                      <p className="m-0 text-[22px] font-semibold leading-none tabular-nums text-royal" aria-label={`Resultado final ${nota(d.media_final)}`}>
                        {nota(d.media_final)}
                      </p>
                    )}
                    <Selo tom={s.tom}>{s.rotulo}</Selo>
                  </div>
                </li>
              );
            })}
          </ul>
        </Cartao>

        <div className="flex flex-col gap-6 lg:col-span-5">
          <Cartao className="flex flex-col gap-4">
            <h2 className="t-s m-0">{aulasHoje.length ? 'Aulas de hoje' : 'Próxima aula'}</h2>
            {(aulasHoje.length ? aulasHoje : proxima ? [proxima] : []).map((a) => (
              <div key={`${a.turma_id}-${a.dia}-${a.inicio}`} className="flex flex-col gap-1 rounded-ceap bg-fundo p-4">
                <p className="t-l m-0 inline-flex items-center gap-2 text-royal">
                  <Clock size={18} weight="bold" aria-hidden="true" />
                  {aulasHoje.length ? '' : `${DIAS[a.dia]}, `}{a.inicio} às {a.fim}
                </p>
                <p className="m-0 text-[16px] font-semibold">{a.disciplina}</p>
                {a.sala && (
                  <p className="t-t2 m-0 inline-flex items-center gap-2 text-tinta-2">
                    <MapPin size={18} weight="bold" aria-hidden="true" /> Sala {a.sala}
                  </p>
                )}
              </div>
            ))}
            {horario.length === 0 && <p className="t-t2 m-0 text-tinta-2">Você ainda não tem aulas no horário.</p>}
            <Link href="/horario" className="inline-flex items-center gap-2 text-[16px] font-semibold text-royal">
              Horário da semana <ArrowRight size={20} weight="bold" aria-hidden="true" />
            </Link>
          </Cartao>

          <Cartao className="flex flex-col gap-3">
            <h2 className="t-s m-0">Mensalidade</h2>
            {proximaMensalidade ? (
              <>
                <p className="m-0 text-[16px] font-semibold">{mesAno(proximaMensalidade.competencia)}</p>
                <p className="m-0 text-[22px] font-semibold leading-none tabular-nums">{moeda(proximaMensalidade.valor)}</p>
                <p className="t-t2 m-0 text-tinta-2">Vence em {dataCurta(proximaMensalidade.vencimento)}</p>
                <div><Selo tom={MENSALIDADE[proximaMensalidade.status].tom}>{MENSALIDADE[proximaMensalidade.status].rotulo}</Selo></div>
              </>
            ) : (
              <p className="t-t2 m-0 text-tinta-2">Nenhuma mensalidade em aberto.</p>
            )}
            <Link href="/mensalidades" className="inline-flex items-center gap-2 text-[16px] font-semibold text-royal">
              Todas as mensalidades <ArrowRight size={20} weight="bold" aria-hidden="true" />
            </Link>
          </Cartao>

          <Cartao className="flex flex-col gap-3">
            <h2 className="t-s m-0">Solicitações em andamento</h2>
            {abertas.length === 0 ? (
              <p className="t-t2 m-0 text-tinta-2">Nada em andamento. Declarações, histórico e outros documentos começam aqui.</p>
            ) : (
              <ul className="m-0 flex list-none flex-col gap-3 p-0">
                {abertas.slice(0, 3).map((s) => (
                  <li key={s.id} className="flex flex-col gap-2">
                    <Link href={`/solicitacoes/${s.id}`} className="text-[16px] font-semibold text-tinta no-underline hover:text-royal">{legivel(s.tipo.nome)}</Link>
                    <div><Selo tom={SOLICITACAO[s.status].tom}>{SOLICITACAO[s.status].rotulo}</Selo></div>
                  </li>
                ))}
              </ul>
            )}
            <Link href="/solicitacoes" className="inline-flex items-center gap-2 text-[16px] font-semibold text-royal">
              Ver todas <ArrowRight size={20} weight="bold" aria-hidden="true" />
            </Link>
          </Cartao>
        </div>
      </div>
    </div>
  );
}

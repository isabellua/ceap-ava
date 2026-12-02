import { criarCliente } from '@/lib/supabase/server';
import { getDisciplinas, type Disciplina } from '@/lib/dados';
import { nota, percentual } from '@/lib/format';
import { SITUACAO } from '@/lib/status';
import { Cabecalho, Selo, Aviso, Vazio } from '@/components/ui';

export const metadata = { title: 'Notas | Portal do aluno CEAP' };

function Linha({ rotulo, valor, forte = false }: { rotulo: string; valor: string; forte?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-linha py-2 last:border-b-0">
      <dt className="t-t2 text-tinta-2">{rotulo}</dt>
      <dd className={`m-0 tabular-nums ${forte ? 'text-[16px] font-semibold' : 'text-[16px]'}`}>{valor}</dd>
    </div>
  );
}

function Bloco({ titulo, total, children }: { titulo: string; total: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="t-label m-0 text-tinta-2">{titulo}</h3>
        <p className="t-d3 m-0 tabular-nums text-royal">{total}</p>
      </div>
      <dl className="m-0 flex flex-col">{children}</dl>
    </div>
  );
}

function Cartao({ d }: { d: Disciplina }) {
  const s = SITUACAO[d.situacao] ?? SITUACAO.em_andamento;
  const temNotas = d.regime === 'NDA_NDF';
  const limite = d.carga_horaria_aulas ? Math.floor(d.carga_horaria_aulas * (1 - d.freq_minima)) : null;
  const freqOk = limite === null || d.faltas <= limite;
  // A unica 2a chamada permitida substitui a prova que o aluno perdeu (a que veio sem nota regular).
  const segundaEm = d.segunda_chamada === null ? null : d.prova_nda1 === null ? 'NDA1' : d.prova_nda2 === null ? 'NDA2' : null;

  return (
    <article className="flex flex-col gap-6 rounded-ceap border border-linha bg-branco p-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-1">
          <h2 className="t-s m-0">{d.nome}</h2>
          <p className="t-t2 m-0 text-tinta-2">
            Turma {d.codigo}{d.docente ? `, prof. ${d.docente}` : ''}
          </p>
        </div>
        <Selo tom={s.tom}>{s.rotulo}</Selo>
      </header>

      {temNotas ? (
        <div className="grid gap-8 md:grid-cols-3">
          <Bloco titulo="1ª NDA" total={nota(d.nda1)}>
            <Linha rotulo={segundaEm === 'NDA1' ? 'Prova (2ª chamada)' : 'Prova'} valor={nota(segundaEm === 'NDA1' ? d.segunda_chamada : d.prova_nda1)} />
            <Linha rotulo="Exercícios" valor={nota(d.exercicio_nda1)} />
          </Bloco>
          <Bloco titulo="2ª NDA" total={nota(d.nda2)}>
            <Linha rotulo={segundaEm === 'NDA2' ? 'Prova (2ª chamada)' : 'Prova'} valor={nota(segundaEm === 'NDA2' ? d.segunda_chamada : d.prova_nda2)} />
            <Linha rotulo="Exercícios" valor={nota(d.nda2 === null ? null : d.exercicio_nda2)} />
            <Linha rotulo="Projeto interdisciplinar" valor={nota(d.nda2 === null ? null : d.interdisciplinar)} />
            {d.extra !== null && d.extra > 0 && <Linha rotulo="Ponto extra" valor={nota(d.extra)} />}
          </Bloco>
          <div className="flex flex-col gap-3 rounded-ceap bg-fundo p-5">
            <div className="flex items-baseline justify-between gap-4">
              <h3 className="t-label m-0 text-tinta-2">Resultado</h3>
              {d.media_final !== null && (
                <p className="t-d3 m-0 tabular-nums text-royal" aria-label="Resultado final">{nota(d.media_final)}</p>
              )}
            </div>
            <dl className="m-0 flex flex-col gap-1">
              <div className="flex justify-between gap-4"><dt className="t-t2 text-tinta-2">Parcial (1ª + 2ª NDA)</dt><dd className="m-0 tabular-nums">{nota(d.soma_nda)}</dd></div>
              {d.ndf !== null && <div className="flex justify-between gap-4"><dt className="t-t2 text-tinta-2">NDF</dt><dd className="m-0 tabular-nums">{nota(d.ndf)}</dd></div>}
            </dl>
            {d.situacao === 'apto_ndf' && d.nota_necessaria_ndf !== null && (
              <p className="t-t2 m-0 rounded-ceap bg-amarelo px-3 py-2 text-royal">Para passar, tire pelo menos <strong>{nota(d.nota_necessaria_ndf, 1)}</strong> na NDF.</p>
            )}
            {d.situacao === 'em_andamento' && <p className="t-t2 m-0 text-tinta-2">O resultado sai quando a 2ª NDA for lançada.</p>}
          </div>
        </div>
      ) : (
        <Aviso>{s.texto}</Aviso>
      )}

      {d.carga_horaria_aulas ? (
        <footer className="flex flex-col gap-2 border-t border-linha pt-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="t-label m-0 text-tinta-2">Frequência</p>
            <p className="t-t2 m-0 tabular-nums">
              <strong>{percentual(d.freq_pct)}</strong>, {d.faltas} {d.faltas === 1 ? 'falta' : 'faltas'} de {d.carga_horaria_aulas} aulas
              {limite !== null && <span className="text-tinta-2"> (limite {limite})</span>}
            </p>
          </div>
          <div className="relative h-3 rounded-ceap bg-fundo" role="img" aria-label={`Frequência ${percentual(d.freq_pct)}, mínimo ${percentual(d.freq_minima)}`}>
            <div className={`h-3 rounded-ceap ${freqOk ? 'bg-royal' : 'bg-preto'}`} style={{ width: `${Math.max(0, Math.min(100, (d.freq_pct ?? 1) * 100))}%` }} />
            <div aria-hidden="true" className="absolute top-[-4px] h-5 w-[3px] bg-amarelo outline outline-1 outline-royal" style={{ left: `${d.freq_minima * 100}%` }} />
          </div>
        </footer>
      ) : null}
    </article>
  );
}

export default async function Notas() {
  const supabase = await criarCliente();
  const disciplinas = await getDisciplinas(supabase);

  return (
    <>
      <Cabecalho
        titulo="Notas"
        subtitulo="Período letivo 20262. O total de cada NDA sobe para o próximo meio ponto (7,2 vira 7,5) e vale no máximo 10."
      />
      {disciplinas.length === 0 ? (
        <Vazio titulo="Sem disciplinas neste período">Quando a secretaria registrar a sua matrícula, as notas aparecem aqui.</Vazio>
      ) : (
        <div className="flex flex-col gap-6">
          {disciplinas.map((d) => <Cartao key={d.turma_id} d={d} />)}
        </div>
      )}
    </>
  );
}

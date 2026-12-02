import { criarCliente } from '@/lib/supabase/server';
import { getDisciplinas, getFaltasPorMes } from '@/lib/dados';
import { percentual } from '@/lib/format';
import { Cabecalho, Selo, Vazio } from '@/components/ui';

export const metadata = { title: 'Frequência | Portal do aluno CEAP' };

const MESES = [{ n: 8, r: 'Ago' }, { n: 9, r: 'Set' }, { n: 10, r: 'Out' }, { n: 11, r: 'Nov' }, { n: 12, r: 'Dez' }];

export default async function Frequencia() {
  const supabase = await criarCliente();
  const [disciplinas, porMes] = await Promise.all([getDisciplinas(supabase), getFaltasPorMes(supabase)]);

  return (
    <>
      <Cabecalho
        titulo="Frequência"
        subtitulo="Cada aula tem 50 minutos. Se a disciplina tem duas aulas no dia e você perde só a primeira, conta 1 falta; perdendo as duas, 2. O mínimo é 75%."
      />
      {disciplinas.length === 0 ? (
        <Vazio titulo="Sem disciplinas neste período">As faltas aparecem aqui depois da matrícula.</Vazio>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {disciplinas.map((d) => {
            const limite = d.carga_horaria_aulas ? Math.floor(d.carga_horaria_aulas * (1 - d.freq_minima)) : null;
            const restam = limite === null ? null : limite - d.faltas;
            const tom = restam === null ? 'neutro' : restam < 0 ? 'escuro' : restam <= Math.ceil((limite ?? 0) * 0.3) ? 'amarelo' : 'verde';
            const rotulo = restam === null ? 'Sem carga horária' : restam < 0 ? 'Acima do limite' : restam <= Math.ceil((limite ?? 0) * 0.3) ? 'Atenção' : 'Em dia';
            const doMes = (n: number) => porMes.find((f) => f.turma_id === d.turma_id && f.mes === n)?.faltas ?? 0;

            return (
              <article key={d.turma_id} className="flex flex-col gap-5 rounded-ceap border border-linha bg-branco p-6">
                <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex flex-col gap-1">
                    <h2 className="t-s m-0">{d.nome}</h2>
                    <p className="t-t2 m-0 text-tinta-2">Turma {d.codigo}</p>
                  </div>
                  <Selo tom={tom}>{rotulo}</Selo>
                </header>

                <div className="flex items-baseline gap-3">
                  <p className="t-d3 m-0 tabular-nums text-royal">{percentual(d.freq_pct)}</p>
                  <p className="t-t2 m-0 tabular-nums text-tinta-2">
                    {d.faltas} {d.faltas === 1 ? 'falta' : 'faltas'}{d.carga_horaria_aulas ? ` de ${d.carga_horaria_aulas} aulas` : ''}
                  </p>
                </div>

                {d.carga_horaria_aulas && (
                  <div className="flex flex-col gap-2">
                    <div className="relative h-3 rounded-ceap bg-fundo" role="img" aria-label={`Frequência ${percentual(d.freq_pct)}, mínimo ${percentual(d.freq_minima)}`}>
                      <div className={`h-3 rounded-ceap ${restam !== null && restam < 0 ? 'bg-preto' : 'bg-royal'}`} style={{ width: `${Math.max(0, Math.min(100, (d.freq_pct ?? 1) * 100))}%` }} />
                      <div aria-hidden="true" className="absolute top-[-4px] h-5 w-[3px] bg-amarelo outline outline-1 outline-royal" style={{ left: `${d.freq_minima * 100}%` }} />
                    </div>
                    <p className="t-t2 m-0 text-tinta-2">
                      {restam !== null && restam >= 0
                        ? `Você ainda pode faltar ${restam} ${restam === 1 ? 'aula' : 'aulas'} (limite ${limite}).`
                        : `Você passou do limite de ${limite} faltas.`}
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-5 gap-2 border-t border-linha pt-4">
                  {MESES.map((m) => (
                    <div key={m.n} className="flex flex-col items-center gap-1 rounded-ceap bg-fundo py-3">
                      <span className="t-label text-tinta-2">{m.r}</span>
                      <span className="text-[22px] font-semibold leading-none tabular-nums">{doMes(m.n) || '-'}</span>
                    </div>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}

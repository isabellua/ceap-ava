import { Clock, MapPin } from '@phosphor-icons/react/dist/ssr';
import type { Encontro, Slot } from '@/lib/dados';
import type { CorDisciplina } from '@/lib/cores';
import { DIAS, emMinutos, minutosAgora } from '@/lib/format';

function emTexto(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
}

// Aulas de hoje na horizontal, com o estado de cada uma: concluida, agora ou proxima (com quanto falta).
export function AulasHoje({ encontros, hoje }: { encontros: Encontro[]; hoje: number }) {
  const doDia = encontros.filter((e) => e.dia === hoje);
  const agora = minutosAgora();
  const proximaDeHoje = doDia.find((e) => emMinutos(e.inicio) > agora);

  if (doDia.length === 0) {
    const proxima = encontros.find((e) => e.dia > hoje) ?? encontros[0];
    return (
      <div className="flex flex-col gap-2 rounded-ceap bg-fundo p-5">
        <p className="m-0 text-[20px] font-extrabold leading-tight">Hoje não há aulas</p>
        {proxima && (
          <p className="t-t2 m-0 text-tinta-2">
            Próxima aula: {DIAS[proxima.dia]}, {proxima.inicio} às {proxima.fim}, {proxima.disciplina}{proxima.sala ? `, sala ${proxima.sala}` : ''}.
          </p>
        )}
      </div>
    );
  }

  return (
    <ul className="m-0 flex list-none gap-4 overflow-x-auto p-0 pb-1">
      {doDia.map((e) => {
        const passou = emMinutos(e.fim) <= agora;
        const rolando = emMinutos(e.inicio) <= agora && agora < emMinutos(e.fim);
        const proxima = proximaDeHoje === e;
        const estado = rolando
          ? `Agora, termina em ${emTexto(emMinutos(e.fim) - agora)}`
          : proxima ? `Próxima aula, começa em ${emTexto(emMinutos(e.inicio) - agora)}` : passou ? 'Concluída' : 'Hoje';
        const destaque = rolando || proxima;
        return (
          <li
            key={`${e.turma_id}-${e.inicio}`}
            className={`flex min-w-[260px] flex-1 flex-col gap-2 rounded-ceap p-5 ${destaque ? 'bg-royal text-branco' : 'bg-fundo'} ${passou ? 'opacity-70' : ''}`}
          >
            <p className={`m-0 text-[14px] font-semibold leading-none ${destaque ? 'text-amarelo' : 'text-tinta-2'}`}>{estado}</p>
            <p className="m-0 inline-flex items-center gap-2 text-[22px] font-semibold leading-tight tabular-nums">
              <Clock size={22} weight="bold" aria-hidden="true" />
              {e.inicio} às {e.fim}
            </p>
            <p className="m-0 text-[16px] font-semibold">{e.disciplina}</p>
            {e.sala && (
              <p className={`t-t2 m-0 inline-flex items-center gap-2 ${destaque ? '' : 'text-tinta-2'}`}>
                <MapPin size={18} weight="bold" aria-hidden="true" /> Sala {e.sala}
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

// Grade da semana (computador): horarios reais nas linhas, dias nas colunas, disciplinas em blocos
// que ocupam as aulas seguidas. Cada disciplina tem sempre a mesma cor.
export function GradeSemana({ slots, hoje, cores }: { slots: Slot[]; hoje: number; cores: Map<number, CorDisciplina> }) {
  const linhas = [...new Map(slots.map((s) => [`${s.inicio}-${s.fim}`, { inicio: s.inicio, fim: s.fim }])).values()]
    .sort((a, b) => a.inicio.localeCompare(b.inicio));
  const indiceLinha = (s: Slot) => linhas.findIndex((l) => l.inicio === s.inicio && l.fim === s.fim);
  const dias = [1, 2, 3, 4, 5].concat(slots.some((s) => s.dia === 6) ? [6] : []);

  // Blocos: aulas em linhas vizinhas da mesma disciplina no mesmo dia viram um bloco so.
  type Bloco = { turma_id: number; dia: number; linha: number; vao: number; slot: Slot; fim: string };
  const blocos: Bloco[] = [];
  const ordenados = [...slots].sort((a, b) => a.dia - b.dia || indiceLinha(a) - indiceLinha(b));
  for (const s of ordenados) {
    const li = indiceLinha(s);
    const ant = blocos[blocos.length - 1];
    if (ant && ant.turma_id === s.turma_id && ant.dia === s.dia && ant.linha + ant.vao === li) {
      ant.vao += 1;
      ant.fim = s.fim;
    } else {
      blocos.push({ turma_id: s.turma_id, dia: s.dia, linha: li, vao: 1, slot: s, fim: s.fim });
    }
  }

  if (linhas.length === 0) return <p className="t-t2 m-0 text-tinta-2">Você ainda não tem aulas no horário.</p>;

  return (
    <div
      className="hidden gap-x-2 md:grid"
      style={{
        gridTemplateColumns: `76px repeat(${dias.length}, minmax(0, 1fr))`,
        gridTemplateRows: `auto repeat(${linhas.length}, minmax(84px, auto))`,
      }}
    >
      <div />
      {dias.map((d, i) => (
        <div key={d} style={{ gridColumn: i + 2, gridRow: 1 }} className="pb-2 text-center">
          <span className={`inline-block rounded-ceap px-3 py-1.5 text-[16px] font-semibold leading-none ${d === hoje ? 'bg-royal text-branco' : 'text-tinta-2'}`}>
            {DIAS[d]}
          </span>
        </div>
      ))}

      {linhas.map((l, r) => (
        <div key={l.inicio} style={{ gridColumn: 1, gridRow: r + 2 }} className="flex flex-col justify-start border-t border-linha pr-2 pt-2 tabular-nums">
          <span className="text-[16px] font-semibold leading-none">{l.inicio}</span>
          <span className="mt-1 text-[14px] leading-none text-tinta-2">{l.fim}</span>
        </div>
      ))}
      {linhas.map((l, r) =>
        dias.map((d, i) => (
          <div key={`${l.inicio}-${d}`} style={{ gridColumn: i + 2, gridRow: r + 2 }} className="border-t border-linha" />
        )),
      )}

      {blocos.map((b) => {
        const cor = cores.get(b.turma_id);
        return (
          <div
            key={`${b.dia}-${b.turma_id}-${b.linha}`}
            style={{
              gridColumn: dias.indexOf(b.dia) + 2, gridRow: `${b.linha + 2} / span ${b.vao}`,
              background: cor?.fundo, color: cor?.texto, borderColor: cor?.borda,
            }}
            className="z-0 m-1 flex flex-col gap-1 rounded-ceap border p-3"
          >
            <p className="m-0 text-[16px] font-extrabold leading-snug">{b.slot.disciplina}</p>
            <p className="m-0 text-[14px] font-semibold tabular-nums">{b.slot.inicio} às {b.fim}</p>
            {b.slot.sala && <p className="m-0 text-[14px]">Sala {b.slot.sala}</p>}
          </div>
        );
      })}
    </div>
  );
}

// Celular: um dia embaixo do outro (colunas ficariam estreitas demais).
export function SemanaLista({ encontros, hoje, cores }: { encontros: Encontro[]; hoje: number; cores: Map<number, CorDisciplina> }) {
  const dias = [1, 2, 3, 4, 5].concat(encontros.some((e) => e.dia === 6) ? [6] : []);
  return (
    <div className="flex flex-col gap-4 md:hidden">
      {dias.map((dia) => {
        const lista = encontros.filter((e) => e.dia === dia);
        return (
          <section key={dia} aria-label={DIAS[dia]} className="flex flex-col gap-2">
            <h3 className={`m-0 rounded-ceap px-3 py-2 text-[16px] font-semibold leading-none ${dia === hoje ? 'bg-royal text-branco' : 'bg-fundo text-tinta'}`}>
              {DIAS[dia]}
            </h3>
            {lista.length === 0 ? (
              <p className="t-t2 m-0 px-1 text-tinta-2">Sem aulas</p>
            ) : (
              lista.map((e) => {
                const cor = cores.get(e.turma_id);
                return (
                  <div
                    key={`${e.turma_id}-${e.inicio}`}
                    style={{ background: cor?.fundo, color: cor?.texto, borderColor: cor?.borda }}
                    className="flex flex-col gap-1 rounded-ceap border p-3"
                  >
                    <p className="m-0 text-[14px] font-semibold leading-none tabular-nums">{e.inicio} às {e.fim}</p>
                    <p className="m-0 text-[16px] font-extrabold leading-snug">{e.disciplina}</p>
                    {e.sala && <p className="m-0 text-[14px]">Sala {e.sala}</p>}
                  </div>
                );
              })
            )}
          </section>
        );
      })}
    </div>
  );
}

import { Clock, MapPin } from '@phosphor-icons/react/dist/ssr';
import type { Encontro, Slot } from '@/lib/dados';
import { DIAS, emMinutos, minutosAgora } from '@/lib/format';

function emTexto(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
}

// Aulas de hoje. Hierarquia: so a aula em andamento ou a proxima ganha o azul suave; as demais ficam neutras.
// O royal pleno nao entra aqui (fica para botao principal).
export function AulasHoje({ encontros, hoje }: { encontros: Encontro[]; hoje: number }) {
  const doDia = encontros.filter((e) => e.dia === hoje);
  const agora = minutosAgora();
  const proximaDeHoje = doDia.find((e) => emMinutos(e.inicio) > agora);

  if (doDia.length === 0) {
    const proxima = encontros.find((e) => e.dia > hoje) ?? encontros[0];
    return (
      <div className="flex flex-col gap-2 rounded-ceap border border-linha bg-fundo p-5">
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
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {doDia.map((e) => {
        const passou = emMinutos(e.fim) <= agora;
        const rolando = emMinutos(e.inicio) <= agora && agora < emMinutos(e.fim);
        const proxima = proximaDeHoje === e;
        const estado = rolando
          ? `Agora, termina em ${emTexto(emMinutos(e.fim) - agora)}`
          : proxima ? `Próxima aula, começa em ${emTexto(emMinutos(e.inicio) - agora)}` : passou ? 'Concluída' : '';
        const destaque = rolando || proxima;
        return (
          <li
            key={`${e.turma_id}-${e.inicio}`}
            className={`grid items-center gap-x-6 gap-y-1 rounded-ceap border p-4 md:grid-cols-[190px_minmax(0,1fr)_auto] ${destaque ? 'border-azul-borda bg-azul-suave' : 'border-linha bg-fundo'} ${passou ? 'opacity-70' : ''}`}
          >
            <p className="m-0 inline-flex items-center gap-2 text-[20px] font-extrabold leading-tight tabular-nums">
              <Clock size={20} weight="bold" aria-hidden="true" />
              {e.inicio} às {e.fim}
            </p>
            <div className="flex flex-col gap-1">
              <p className="m-0 text-[16px] font-semibold leading-snug">{e.disciplina}</p>
              {estado && <p className={`m-0 text-[14px] font-semibold leading-none ${destaque ? 'text-royal' : 'text-tinta-2'}`}>{estado}</p>}
            </div>
            {e.sala && (
              <p className="t-t2 m-0 inline-flex items-center gap-2 text-tinta-2">
                <MapPin size={18} weight="bold" aria-hidden="true" /> Sala {e.sala}
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

const ALTURA_LINHA = 124; // px, igual em todas as linhas: o vazio e a aula tem a mesma medida.

// Grade da semana (computador): horarios reais nas linhas, dias nas colunas. Sem cor por disciplina:
// blocos neutros; so o dia de hoje recebe o azul suave.
export function GradeSemana({ slots, hoje }: { slots: Slot[]; hoje: number }) {
  const linhas = [...new Map(slots.map((s) => [`${s.inicio}-${s.fim}`, { inicio: s.inicio, fim: s.fim }])).values()]
    .sort((a, b) => a.inicio.localeCompare(b.inicio));
  const indiceLinha = (s: Slot) => linhas.findIndex((l) => l.inicio === s.inicio && l.fim === s.fim);
  const dias = [1, 2, 3, 4, 5].concat(slots.some((s) => s.dia === 6) ? [6] : []);

  // Aulas em linhas vizinhas da mesma disciplina, no mesmo dia, viram um bloco so.
  type Bloco = { turma_id: number; dia: number; linha: number; vao: number; slot: Slot };
  const blocos: Bloco[] = [];
  const ordenados = [...slots].sort((a, b) => a.dia - b.dia || indiceLinha(a) - indiceLinha(b));
  for (const s of ordenados) {
    const li = indiceLinha(s);
    const ant = blocos[blocos.length - 1];
    if (ant && ant.turma_id === s.turma_id && ant.dia === s.dia && ant.linha + ant.vao === li) ant.vao += 1;
    else blocos.push({ turma_id: s.turma_id, dia: s.dia, linha: li, vao: 1, slot: s });
  }

  if (linhas.length === 0) return <p className="t-t2 m-0 text-tinta-2">Você ainda não tem aulas no horário.</p>;

  return (
    <div
      className="hidden gap-x-2 md:grid"
      style={{
        gridTemplateColumns: `76px repeat(${dias.length}, minmax(0, 1fr))`,
        gridTemplateRows: `auto repeat(${linhas.length}, ${ALTURA_LINHA}px)`,
      }}
    >
      <div />
      {dias.map((d, i) => (
        <div key={d} style={{ gridColumn: i + 2, gridRow: 1 }} className="pb-2 text-center">
          <span className={`inline-block rounded-ceap px-3 py-1.5 text-[16px] font-semibold leading-none ${d === hoje ? 'bg-azul-suave text-royal' : 'text-tinta-2'}`}>
            {DIAS[d]}
          </span>
        </div>
      ))}

      {linhas.map((l, r) => (
        <div key={l.inicio} style={{ gridColumn: 1, gridRow: r + 2 }} className="flex flex-col border-t border-linha pr-2 pt-2 tabular-nums">
          <span className="text-[16px] font-semibold leading-none">{l.inicio}</span>
          <span className="mt-1 text-[14px] leading-none text-tinta-2">{l.fim}</span>
        </div>
      ))}
      {linhas.map((l, r) =>
        dias.map((d, i) => (
          <div key={`${l.inicio}-${d}`} style={{ gridColumn: i + 2, gridRow: r + 2 }} className="border-t border-linha" />
        )),
      )}

      {blocos.map((b) => (
        <div
          key={`${b.dia}-${b.turma_id}-${b.linha}`}
          style={{ gridColumn: dias.indexOf(b.dia) + 2, gridRow: `${b.linha + 2} / span ${b.vao}` }}
          className={`m-1 flex flex-col gap-1 overflow-hidden rounded-ceap border p-3 ${
            b.dia === hoje ? 'border-azul-borda bg-azul-suave' : 'border-linha bg-fundo'
          }`}
        >
          <p className="m-0 text-[16px] font-extrabold leading-snug">{b.slot.disciplina}</p>
          {b.slot.sala && <p className="m-0 text-[14px] text-tinta-2">Sala {b.slot.sala}</p>}
        </div>
      ))}
    </div>
  );
}

import { Clock, MapPin } from '@phosphor-icons/react/dist/ssr';
import type { Encontro } from '@/lib/dados';
import { DIAS, emMinutos, minutosAgora } from '@/lib/format';

// Aulas de hoje na horizontal, com o estado de cada uma: concluida, agora ou proxima.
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
        const estado = rolando ? 'Agora' : proxima ? 'Próxima aula' : passou ? 'Concluída' : 'Hoje';
        return (
          <li
            key={`${e.turma_id}-${e.inicio}`}
            className={`flex min-w-[260px] flex-1 flex-col gap-2 rounded-ceap p-5 ${
              rolando || proxima ? 'bg-royal text-branco' : 'bg-fundo'
            } ${passou ? 'opacity-70' : ''}`}
          >
            <p className={`m-0 text-[14px] font-semibold leading-none ${rolando || proxima ? 'text-amarelo' : 'text-tinta-2'}`}>{estado}</p>
            <p className="m-0 inline-flex items-center gap-2 text-[22px] font-semibold leading-tight tabular-nums">
              <Clock size={22} weight="bold" aria-hidden="true" />
              {e.inicio} às {e.fim}
            </p>
            <p className="m-0 text-[16px] font-semibold">{e.disciplina}</p>
            {e.sala && (
              <p className={`t-t2 m-0 inline-flex items-center gap-2 ${rolando || proxima ? '' : 'text-tinta-2'}`}>
                <MapPin size={18} weight="bold" aria-hidden="true" /> Sala {e.sala}
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

// Semana inteira na horizontal: uma coluna por dia, hoje destacado.
export function SemanaHorizontal({ encontros, hoje }: { encontros: Encontro[]; hoje: number }) {
  const dias = [1, 2, 3, 4, 5].concat(encontros.some((e) => e.dia === 6) ? [6] : []);
  // Computador: uma coluna por dia, na horizontal. Celular: um dia embaixo do outro (colunas ficariam vazias e estreitas).
  return (
    <div>
      <div
        className="flex flex-col gap-4 md:grid md:grid-cols-[repeat(var(--cols),minmax(0,1fr))] md:items-start md:gap-3"
        style={{ '--cols': dias.length } as React.CSSProperties}
      >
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
                lista.map((e) => (
                  <div key={`${e.turma_id}-${e.inicio}`} className="flex flex-col gap-1 rounded-ceap border border-linha p-3">
                    <p className="m-0 text-[14px] font-semibold leading-none tabular-nums text-royal">{e.inicio} às {e.fim}</p>
                    <p className="m-0 text-[16px] font-semibold leading-snug">{e.disciplina}</p>
                    {e.sala && <p className="m-0 text-[14px] text-tinta-2">Sala {e.sala}</p>}
                  </div>
                ))
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

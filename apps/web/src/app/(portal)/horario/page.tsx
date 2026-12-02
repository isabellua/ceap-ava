import { Clock, MapPin } from '@phosphor-icons/react/dist/ssr';
import { criarCliente } from '@/lib/supabase/server';
import { getHorario } from '@/lib/dados';
import { DIAS, diaDaSemanaHoje } from '@/lib/format';
import { Cabecalho, Vazio } from '@/components/ui';

export const metadata = { title: 'Horário | Portal do aluno CEAP' };

export default async function Horario() {
  const supabase = await criarCliente();
  const horario = await getHorario(supabase);
  const hoje = diaDaSemanaHoje();
  const dias = [...new Set(horario.map((h) => h.dia))].sort((a, b) => a - b);

  return (
    <>
      <Cabecalho titulo="Horário" subtitulo="Período letivo 20262. As aulas seguidas da mesma disciplina aparecem juntas." />
      {dias.length === 0 ? (
        <Vazio titulo="Sem aulas no horário">Quando a secretaria registrar a sua matrícula, o horário aparece aqui.</Vazio>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {dias.map((dia) => (
            <section key={dia} aria-labelledby={`dia-${dia}`} className={`flex flex-col gap-4 rounded-ceap border border-linha bg-branco p-6 ${dia === hoje ? 'ring-[3px] ring-royal' : ''}`}>
              <div className="flex items-center justify-between gap-3">
                <h2 id={`dia-${dia}`} className="t-s m-0">{DIAS[dia]}</h2>
                {dia === hoje && <span className="rounded-ceap bg-amarelo px-3 py-1.5 text-[16px] font-semibold leading-none text-royal">Hoje</span>}
              </div>
              <ul className="m-0 flex list-none flex-col gap-3 p-0">
                {horario.filter((h) => h.dia === dia).map((h) => (
                  <li key={`${h.turma_id}-${h.inicio}`} className="flex flex-col gap-1 rounded-ceap bg-fundo p-4">
                    <p className="t-l m-0 inline-flex items-center gap-2 text-royal">
                      <Clock size={18} weight="bold" aria-hidden="true" />
                      {h.inicio} às {h.fim}
                    </p>
                    <p className="m-0 text-[16px] font-semibold">{h.disciplina}</p>
                    <p className="t-t2 m-0 inline-flex items-center gap-2 text-tinta-2">
                      <MapPin size={18} weight="bold" aria-hidden="true" />
                      {h.sala ? `Sala ${h.sala}, ` : ''}turma {h.codigo}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}

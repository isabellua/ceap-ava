'use client';

import { useActionState, useState } from 'react';
import { WarningCircle } from '@phosphor-icons/react';
import { criarSolicitacao } from '../actions';
import { legivel, moeda } from '@/lib/format';
import type { TipoSolicitacao } from '@/lib/dados';

export function FormNova({ tipos }: { tipos: TipoSolicitacao[] }) {
  const [estado, acao, enviando] = useActionState(criarSolicitacao, undefined);
  const [escolhido, setEscolhido] = useState<number | null>(null);
  const tipo = tipos.find((t) => t.id === escolhido);

  return (
    <form action={acao} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]" noValidate>
      <div className="flex flex-col gap-6 rounded-ceap border border-linha bg-branco p-6">
        <div className="flex flex-col gap-2">
          <label htmlFor="tipo_id" className="text-[16px] font-semibold">Tipo de solicitação</label>
          <select
            id="tipo_id"
            name="tipo_id"
            className="campo"
            required
            value={escolhido ?? ''}
            onChange={(e) => setEscolhido(e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">Escolha...</option>
            {tipos.map((t) => (
              <option key={t.id} value={t.id}>
                {legivel(t.nome)} ({t.valor > 0 ? moeda(t.valor) : 'sem taxa'})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="descricao" className="text-[16px] font-semibold">Observação (opcional)</label>
          <textarea id="descricao" name="descricao" rows={4} maxLength={500} className="campo resize-y" defaultValue={estado?.descricao ?? ''} aria-describedby="ajuda-obs" />
          <p id="ajuda-obs" className="t-t2 m-0 text-tinta-2">Conte algo que ajude a secretaria, como o semestre ou o motivo. Até 500 caracteres.</p>
        </div>

        {estado?.erro && (
          <p role="alert" className="m-0 flex items-start gap-2 rounded-ceap bg-vermelho-fundo p-4 text-[16px] font-semibold leading-snug text-vermelho-texto">
            <WarningCircle size={22} weight="bold" aria-hidden="true" className="mt-0.5 shrink-0" />
            {estado.erro}
          </p>
        )}

        <button type="submit" className="btn btn-azul self-start" disabled={enviando}>
          {enviando ? 'Enviando...' : 'Enviar solicitação'}
        </button>
      </div>

      <aside aria-live="polite" className="flex flex-col gap-4 self-start rounded-ceap border border-linha bg-branco p-6">
        <h2 className="t-s m-0">Resumo</h2>
        {tipo ? (
          <>
            <p className="m-0 text-[16px] font-semibold">{legivel(tipo.nome)}</p>
            <dl className="m-0 flex flex-col">
              <div className="flex items-baseline justify-between gap-4 border-b border-linha py-3">
                <dt className="t-t2 text-tinta-2">Taxa</dt>
                <dd className="m-0 text-[22px] font-semibold tabular-nums text-royal">{tipo.valor > 0 ? moeda(tipo.valor) : 'Sem taxa'}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 py-3">
                <dt className="t-t2 text-tinta-2">Assinatura da direção</dt>
                <dd className="m-0 font-semibold">{tipo.exige_assinatura_direcao ? 'Sim' : 'Não'}</dd>
              </div>
            </dl>
            <p className="t-t2 m-0 text-tinta-2">
              {tipo.valor > 0
                ? 'A secretaria abre o processo e encaminha ao financeiro. Você paga, o financeiro confirma e o pedido segue.'
                : 'A secretaria abre o processo e segue direto, sem pagamento.'}
            </p>
          </>
        ) : (
          <p className="t-t2 m-0 text-tinta-2">Escolha um tipo para ver a taxa e o caminho do pedido.</p>
        )}
      </aside>
    </form>
  );
}

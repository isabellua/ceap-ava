'use client';

import { Vazio } from '@/components/ui-erro';

export default function Erro({ reset }: { error: Error; reset: () => void }) {
  return (
    <Vazio titulo="Não foi possível carregar esta página">
      <p className="m-0">Pode ser uma falha de conexão. Tente de novo; se continuar, avise a secretaria.</p>
      <button type="button" onClick={reset} className="btn btn-azul mt-4">Tentar de novo</button>
    </Vazio>
  );
}

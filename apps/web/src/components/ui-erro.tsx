import type { ReactNode } from 'react';

// Versao sem icones de servidor, para a tela de erro (componente de cliente).
export function Vazio({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 rounded-ceap border border-linha bg-branco p-8">
      <p className="t-s m-0">{titulo}</p>
      <div className="t-t2 max-w-[65ch] text-tinta-2">{children}</div>
    </div>
  );
}

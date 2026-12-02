'use client';

import { useActionState } from 'react';
import { WarningCircle } from '@phosphor-icons/react';
import { entrar } from '@/app/actions';

export function FormLogin() {
  const [estado, acao, enviando] = useActionState(entrar, undefined);

  return (
    <form action={acao} className="flex flex-col gap-5" noValidate>
      <div className="flex flex-col gap-2">
        <label htmlFor="email" className="text-[16px] font-semibold">E-mail</label>
        <input id="email" name="email" type="email" autoComplete="username" required className="campo" defaultValue={estado?.email ?? ''} aria-describedby={estado?.erro ? 'erro-login' : undefined} />
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="senha" className="text-[16px] font-semibold">Senha</label>
        <input id="senha" name="senha" type="password" autoComplete="current-password" required className="campo" />
      </div>
      {estado?.erro && (
        <p id="erro-login" role="alert" className="m-0 flex items-start gap-2 rounded-ceap bg-vermelho-fundo p-4 text-[16px] font-semibold leading-snug text-vermelho-texto">
          <WarningCircle size={22} weight="bold" aria-hidden="true" className="mt-0.5 shrink-0" />
          {estado.erro}
        </p>
      )}
      <button type="submit" className="btn btn-azul w-full" disabled={enviando}>
        {enviando ? 'Entrando...' : 'Entrar'}
      </button>
    </form>
  );
}

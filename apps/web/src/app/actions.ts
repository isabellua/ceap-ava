'use server';

import { redirect } from 'next/navigation';
import { criarCliente } from '@/lib/supabase/server';

export async function entrar(_anterior: { erro?: string; email?: string } | undefined, dados: FormData) {
  const email = String(dados.get('email') ?? '').trim();
  const senha = String(dados.get('senha') ?? '');
  // Devolve o e-mail para o campo nao ser limpo depois de um erro (o React reinicia o formulario).
  if (!email || !senha) return { erro: 'Informe o e-mail e a senha.', email };

  const supabase = await criarCliente();
  const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
  if (error) return { erro: 'E-mail ou senha incorretos. Confira e tente de novo.', email };
  redirect('/');
}

export async function sair() {
  const supabase = await criarCliente();
  await supabase.auth.signOut();
  redirect('/login');
}

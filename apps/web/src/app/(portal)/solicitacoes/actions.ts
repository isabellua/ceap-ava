'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { criarCliente } from '@/lib/supabase/server';

export async function criarSolicitacao(_anterior: { erro?: string; descricao?: string } | undefined, dados: FormData) {
  const tipoId = Number(dados.get('tipo_id'));
  const descricao = String(dados.get('descricao') ?? '').trim();
  // Devolve a observacao para o campo nao ser limpo depois de um erro.
  if (!tipoId) return { erro: 'Escolha o tipo de solicitação.', descricao };
  if (descricao.length > 500) return { erro: 'A observação pode ter no máximo 500 caracteres.', descricao };

  const supabase = await criarCliente();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect('/login');

  // O banco define status e valor; o aluno so informa o tipo e a observacao.
  const { data, error } = await supabase
    .from('solicitacoes')
    .insert({ aluno_id: auth.user.id, tipo_id: tipoId, descricao: descricao || null })
    .select('id')
    .single();
  if (error || !data) return { erro: 'Não foi possível enviar a solicitação. Tente de novo.', descricao };

  revalidatePath('/solicitacoes');
  redirect(`/solicitacoes/${data.id}`);
}

export async function cancelarSolicitacao(id: number) {
  const supabase = await criarCliente();
  await supabase.from('solicitacoes').update({ status: 'cancelada' }).eq('id', id);
  revalidatePath('/solicitacoes');
  redirect(`/solicitacoes/${id}`);
}

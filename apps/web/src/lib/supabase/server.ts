import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

// Cliente do servidor: usa a sessao do usuario (cookies), entao as regras de acesso do banco valem sempre.
export async function criarCliente() {
  const jar = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => jar.getAll(),
        setAll: (lista) => {
          try {
            lista.forEach(({ name, value, options }) => jar.set(name, value, options));
          } catch {
            // Em componentes de servidor os cookies sao somente leitura; o proxy renova a sessao.
          }
        },
      },
    },
  );
}

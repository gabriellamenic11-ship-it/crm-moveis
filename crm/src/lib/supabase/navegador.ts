import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

// Cliente do Supabase para o navegador (telas interativas).
export function supabaseNavegador() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}

/**
 * Passa o login para a conexão ao vivo (Realtime) ANTES de ouvir o banco.
 * Sem isso, ela pode se ligar como "visitante" e o RLS não entrega nenhuma mensagem da loja.
 */
export async function prepararTempoReal(supabase: SupabaseClient) {
  const { data } = await supabase.auth.getSession();
  if (data.session?.access_token) await supabase.realtime.setAuth(data.session.access_token);
}

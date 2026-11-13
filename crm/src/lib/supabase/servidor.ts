import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

// Cliente do Supabase para o servidor (páginas e ações). Usa o login guardado nos cookies,
// então o banco aplica as regras de segurança (RLS) da loja de quem está logado.
export async function supabaseServidor() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll(lista) {
          try {
            lista.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Páginas não podem gravar cookies; o proxy.ts já renova a sessão a cada visita.
          }
        },
      },
    },
  );
}

import { createBrowserClient } from "@supabase/ssr";

// Cliente do Supabase para o navegador (telas interativas).
export function supabaseNavegador() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}

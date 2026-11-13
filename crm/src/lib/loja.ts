import { cache } from "react";
import { redirect } from "next/navigation";
import { supabaseServidor } from "@/lib/supabase/servidor";

export type MinhaLoja = {
  usuarioId: string;
  lojaId: string;
  lojaNome: string;
  meuNome: string;
  papel: "dono" | "vendedor";
};

/**
 * Loja de quem está logado. Sem login → /entrar; logado sem loja → /criar-loja.
 * `cache` evita buscar duas vezes na mesma página (menu + conteúdo).
 */
export const minhaLoja = cache(async (): Promise<MinhaLoja> => {
  const supabase = await supabaseServidor();
  const { data: login } = await supabase.auth.getClaims();
  const usuarioId = login?.claims.sub;
  if (!usuarioId) redirect("/entrar");

  // shortcut: usa a loja mais antiga da pessoa; escolher entre várias lojas chega se alguém trabalhar em mais de uma.
  const { data: membro } = await supabase
    .from("membros")
    .select("nome, papel, loja:lojas(id, nome)")
    .eq("usuario_id", usuarioId)
    .order("criado_em")
    .limit(1)
    .maybeSingle();
  if (!membro?.loja) redirect("/criar-loja");

  const loja = membro.loja as unknown as { id: string; nome: string };
  return { usuarioId, lojaId: loja.id, lojaNome: loja.nome, meuNome: membro.nome, papel: membro.papel };
});

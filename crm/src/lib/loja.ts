import { cache } from "react";
import { redirect } from "next/navigation";
import { supabaseServidor } from "@/lib/supabase/servidor";
import type { Papel } from "@/lib/tipos";

export type MinhaLoja = {
  usuarioId: string;
  lojaId: string;
  lojaNome: string;
  meuNome: string;
  papel: Papel;
  admin: boolean; // dono ou gerente: administram a loja (mesmas permissões)
  // Permissões já resolvidas para quem está logado (dono e gerente podem tudo). O banco também confere cada uma.
  podeEditarFunil: boolean;
  podeExportar: boolean;
  limiteDesconto: number | null; // à vista; null = sem limite
  limiteParcelado: number | null; // cartão em 2x ou mais; null = sem limite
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
    .select("nome, papel, loja:lojas(id, nome, vendedor_edita_funil, vendedor_exporta, desconto_max_vendedor, desconto_max_vendedor_parcelado)")
    .eq("usuario_id", usuarioId)
    .order("criado_em")
    .limit(1)
    .maybeSingle();
  if (!membro?.loja) redirect("/criar-loja");

  const loja = membro.loja as unknown as {
    id: string; nome: string; vendedor_edita_funil: boolean; vendedor_exporta: boolean; desconto_max_vendedor: number | null;
    desconto_max_vendedor_parcelado: number | null;
  };
  const dono = membro.papel !== "vendedor"; // dono ou gerente
  return {
    usuarioId,
    lojaId: loja.id,
    lojaNome: loja.nome,
    meuNome: membro.nome,
    papel: membro.papel,
    admin: dono,
    podeEditarFunil: dono || loja.vendedor_edita_funil,
    podeExportar: dono || loja.vendedor_exporta,
    limiteDesconto: dono || loja.desconto_max_vendedor == null ? null : Number(loja.desconto_max_vendedor),
    limiteParcelado: dono || loja.desconto_max_vendedor_parcelado == null ? null : Number(loja.desconto_max_vendedor_parcelado),
  };
});

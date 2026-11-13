import { supabaseNavegador } from "@/lib/supabase/navegador";

/** Data de hoje + dias, no formato do banco (AAAA-MM-DD), no fuso do navegador. */
export function dataDaquiA(dias: number): string {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/**
 * Cria um orçamento em rascunho para o negócio, já com a primeira empresa da loja e validade de 7 dias.
 * Devolve o id do orçamento, ou null se o banco recusar.
 */
export async function criarOrcamento(dados: { lojaId: string; negocioId: string; clienteNome: string; usuarioId: string }): Promise<string | null> {
  const supabase = supabaseNavegador();
  const { data: empresa } = await supabase.from("empresas").select("id").eq("loja_id", dados.lojaId).order("criada_em").limit(1).maybeSingle();
  const { data, error } = await supabase
    .from("orcamentos")
    .insert({
      loja_id: dados.lojaId,
      negocio_id: dados.negocioId,
      cliente_nome: dados.clienteNome,
      validade: dataDaquiA(7),
      empresa_id: empresa?.id ?? null,
      criado_por: dados.usuarioId,
    })
    .select("id")
    .single();
  return error ? null : data.id;
}

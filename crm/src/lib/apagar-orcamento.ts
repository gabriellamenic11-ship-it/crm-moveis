import { numeroOrcamento } from "@/lib/orcamento-tipos";
import { supabaseNavegador } from "@/lib/supabase/navegador";

/**
 * Pergunta e apaga o orçamento (os itens vão junto). Quem não enxerga o orçamento não consegue apagar (RLS).
 * Devolve "cancelado", "apagado" ou o motivo do erro.
 */
export async function apagarOrcamento(o: { id: string; numero: number; cliente: string; enviado: boolean }) {
  const aviso = o.enviado ? "\n\nEle já foi enviado ao cliente: a mensagem continua na conversa, mas o orçamento some do CRM." : "";
  if (!confirm(`Excluir o orçamento ${numeroOrcamento(o.numero)} de ${o.cliente}? Não dá para desfazer.${aviso}`)) return "cancelado";
  const { data, error } = await supabaseNavegador().from("orcamentos").delete().eq("id", o.id).select("id");
  if (error || !data?.length) return "Não foi possível excluir o orçamento. Tente de novo.";
  return "apagado";
}

export const IconeLixeira = "M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6";

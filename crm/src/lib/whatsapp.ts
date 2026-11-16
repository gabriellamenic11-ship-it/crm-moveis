import { supabaseNavegador } from "@/lib/supabase/navegador";

export type ResultadoEnvio = { status: "aguardando_whatsapp" | "enviada" | "erro"; erro?: string };

/**
 * Pede à função "whatsapp-enviar" que mande pelo WhatsApp uma mensagem já gravada no CRM.
 * Se a loja não tiver WhatsApp conectado (ou a função falhar), a mensagem continua guardada como "aguardando".
 */
export async function enviarPeloWhatsApp(mensagemId: string): Promise<ResultadoEnvio> {
  const { data, error } = await supabaseNavegador().functions.invoke("whatsapp-enviar", { body: { mensagemId } });
  if (error || !data) return { status: "aguardando_whatsapp" };
  return { status: data.status ?? "aguardando_whatsapp", erro: data.erro };
}

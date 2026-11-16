import { supabaseNavegador } from "@/lib/supabase/navegador";

// Chave pública dos avisos (Web Push). Não é segredo: o navegador precisa dela para se inscrever.
const CHAVE_PUBLICA = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

const paraBytes = (base64url: string) => {
  const base64 = (base64url + "=".repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
};

/**
 * Inscreve este aparelho para receber avisos de mensagem nova mesmo com o CRM fechado.
 * Só funciona com a permissão de notificações dada. Pode ser chamado várias vezes (não duplica).
 */
export async function ligarAvisosNoAparelho() {
  if (!CHAVE_PUBLICA || !("serviceWorker" in navigator) || !("PushManager" in window) || Notification.permission !== "granted") return;
  try {
    const registro = await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;
    const inscricao = (await registro.pushManager.getSubscription()) ?? (await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: paraBytes(CHAVE_PUBLICA) }));
    const dados = inscricao.toJSON();
    const supabase = supabaseNavegador();
    const { data: login } = await supabase.auth.getClaims();
    const usuarioId = login?.claims.sub;
    if (!usuarioId || !dados.endpoint || !dados.keys?.p256dh || !dados.keys?.auth) return;
    const { data: membro } = await supabase.from("membros").select("loja_id").eq("usuario_id", usuarioId).order("criado_em").limit(1).maybeSingle();
    if (!membro) return;
    await supabase
      .from("push_inscricoes")
      .upsert({ loja_id: membro.loja_id, usuario_id: usuarioId, endpoint: dados.endpoint, p256dh: dados.keys.p256dh, auth: dados.keys.auth }, { onConflict: "endpoint" });
  } catch {
    // navegador sem suporte ou inscrição recusada: continua com o aviso só com o CRM aberto
  }
}

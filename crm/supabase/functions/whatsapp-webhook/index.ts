// Função da Supabase que recebe os avisos do WhatsApp (API oficial da Meta): mensagens novas e status (entregue, lida).
// Segurança: só aceita avisos com a assinatura da Meta (X-Hub-Signature-256), feita com o App Secret do app Lumi CRM.
// Segredos (Supabase → Edge Functions → Secrets): WHATSAPP_VERIFY_TOKEN e META_APP_SECRET.
// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY já existem dentro da Supabase e nunca saem do servidor.
import { createClient } from "npm:@supabase/supabase-js@2";

const STATUS: Record<string, string> = { sent: "enviada", delivered: "entregue", read: "lida", failed: "erro" };

// Texto que aparece na conversa para cada tipo de mensagem (fotos, áudios e arquivos vêm numa próxima parte).
function textoDaMensagem(m: Record<string, any>): string {
  switch (m.type) {
    case "text": return m.text?.body ?? "";
    case "button": return m.button?.text ?? "";
    case "interactive": return m.interactive?.button_reply?.title ?? m.interactive?.list_reply?.title ?? "";
    case "image": return m.image?.caption ? `[Foto] ${m.image.caption}` : "[Foto]";
    case "video": return m.video?.caption ? `[Vídeo] ${m.video.caption}` : "[Vídeo]";
    case "audio": return "[Áudio]";
    case "document": return `[Arquivo] ${m.document?.filename ?? ""}`.trim();
    case "sticker": return "[Figurinha]";
    case "location": return "[Localização]";
    case "contacts": return "[Contato]";
    default: return "[Mensagem que o CRM ainda não mostra]";
  }
}

async function assinaturaValida(corpo: string, assinatura: string | null, segredo: string): Promise<boolean> {
  if (!assinatura?.startsWith("sha256=")) return false;
  const chave = await crypto.subtle.importKey("raw", new TextEncoder().encode(segredo), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const bytes = new Uint8Array(await crypto.subtle.sign("HMAC", chave, new TextEncoder().encode(corpo)));
  const esperada = "sha256=" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  if (esperada.length !== assinatura.length) return false;
  let diferenca = 0; // compara tudo, sem parar no primeiro caractere diferente
  for (let i = 0; i < esperada.length; i++) diferenca |= esperada.charCodeAt(i) ^ assinatura.charCodeAt(i);
  return diferenca === 0;
}

Deno.serve(async (req) => {
  const url = new URL(req.url);

  // 1) Verificação feita pela Meta quando o endereço é cadastrado no app.
  if (req.method === "GET") {
    const tokenCerto = Deno.env.get("WHATSAPP_VERIFY_TOKEN");
    if (tokenCerto && url.searchParams.get("hub.mode") === "subscribe" && url.searchParams.get("hub.verify_token") === tokenCerto) {
      return new Response(url.searchParams.get("hub.challenge") ?? "", { status: 200 });
    }
    return new Response("Proibido", { status: 403 });
  }
  if (req.method !== "POST") return new Response("Método não permitido", { status: 405 });

  // 2) Aviso da Meta: confere a assinatura antes de qualquer coisa.
  const corpo = await req.text();
  const segredo = Deno.env.get("META_APP_SECRET");
  if (!segredo || !(await assinaturaValida(corpo, req.headers.get("x-hub-signature-256"), segredo))) {
    return new Response("Assinatura inválida", { status: 401 });
  }

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  let aviso: Record<string, any>;
  try {
    aviso = JSON.parse(corpo);
  } catch {
    return new Response("ok", { status: 200 });
  }

  for (const entrada of aviso.entry ?? []) {
    for (const mudanca of entrada.changes ?? []) {
      const valor = mudanca.value ?? {};
      const numeroDaLoja: string | undefined = valor.metadata?.phone_number_id;
      if (mudanca.field !== "messages" || !numeroDaLoja) continue;

      for (const m of valor.messages ?? []) {
        const contato = (valor.contacts ?? []).find((c: Record<string, any>) => c.wa_id === m.from);
        const { error } = await supabase.rpc("receber_mensagem_whatsapp", {
          p_phone_number_id: numeroDaLoja,
          p_wa_id: String(m.from ?? ""),
          p_nome: contato?.profile?.name ?? "",
          p_wamid: String(m.id ?? ""),
          p_texto: textoDaMensagem(m),
          p_quando: new Date(Number(m.timestamp) * 1000 || Date.now()).toISOString(),
          p_veio_de_anuncio: Boolean(m.referral), // veio de um anúncio "clique para o WhatsApp"
        });
        if (error) console.error("Erro ao gravar mensagem:", error.message);
      }

      for (const s of valor.statuses ?? []) {
        const status = STATUS[s.status];
        if (!status) continue;
        const motivo = s.errors?.[0] ? `${s.errors[0].code ?? ""} ${s.errors[0].title ?? ""}`.trim() : null;
        const { error } = await supabase.rpc("atualizar_status_whatsapp", { p_phone_number_id: numeroDaLoja, p_wamid: String(s.id ?? ""), p_status: status, p_erro: motivo });
        if (error) console.error("Erro ao atualizar status:", error.message);
      }
    }
  }

  // A Meta só precisa saber que o aviso chegou; se demorar ou der erro, ela reenvia.
  return new Response("ok", { status: 200 });
});

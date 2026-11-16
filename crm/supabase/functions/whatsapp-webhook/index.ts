// Função da Supabase que recebe os avisos do WhatsApp (API oficial da Meta): mensagens novas e status (entregue, lida).
// Segurança: só aceita avisos com a assinatura da Meta (X-Hub-Signature-256), feita com o App Secret do app Lumi CRM.
// Segredos (Supabase → Edge Functions → Secrets): WHATSAPP_VERIFY_TOKEN e META_APP_SECRET.
// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY já existem dentro da Supabase e nunca saem do servidor.
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

// Deixa terminar um trabalho depois de responder à Meta (baixar a foto não pode atrasar a resposta).
declare const EdgeRuntime: { waitUntil(promessa: Promise<unknown>): void };

const GRAPH = "https://graph.facebook.com/v27.0";
const MAX_BYTES = 16 * 1024 * 1024; // limite da pasta "anexos"
const STATUS: Record<string, string> = { sent: "enviada", delivered: "entregue", read: "lida", failed: "erro" };
const EXTENSOES: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "video/mp4": "mp4", "video/3gpp": "3gp",
  "audio/ogg": "ogg", "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/aac": "aac", "audio/amr": "amr", "application/pdf": "pdf",
};
const NOMES: Record<string, string> = { image: "foto", video: "video", audio: "audio", sticker: "figurinha", document: "arquivo" };

// Foto, vídeo, áudio, figurinha ou documento do cliente: baixa da Meta e guarda na pasta privada "anexos" da loja.
// Se algo falhar (sem token, arquivo grande demais), a mensagem continua na conversa com o texto "[Foto]", "[Áudio]"…
async function guardarMidia(supabase: SupabaseClient, mensagemId: string, m: Record<string, any>) {
  const midia = m[m.type];
  if (!midia?.id) return;
  const { data: msg } = await supabase.from("mensagens").select("loja_id, contato_id").eq("id", mensagemId).single();
  if (!msg) return;
  const { data: segredo } = await supabase.from("whatsapp_tokens").select("token").eq("loja_id", msg.loja_id).maybeSingle();
  if (!segredo) return;
  const autorizacao = { Authorization: `Bearer ${segredo.token}` };

  const info = await fetch(`${GRAPH}/${midia.id}`, { headers: autorizacao }).then((r) => r.json()).catch(() => null);
  if (!info?.url || Number(info.file_size) > MAX_BYTES) return;
  const resposta = await fetch(info.url, { headers: autorizacao });
  if (!resposta.ok) return;
  const bytes = new Uint8Array(await resposta.arrayBuffer());
  if (bytes.length > MAX_BYTES) return;

  const mime = String(info.mime_type ?? midia.mime_type ?? "application/octet-stream").split(";")[0].trim();
  const ext = (EXTENSOES[mime] ?? String(midia.filename ?? "").split(".").pop() ?? "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "bin";
  const nome = String(midia.filename ?? `${NOMES[m.type] ?? "arquivo"}-whatsapp.${ext}`).slice(0, 200);
  const caminho = `${msg.loja_id}/${msg.contato_id}/${crypto.randomUUID()}.${ext}`;
  const envio = await supabase.storage.from("anexos").upload(caminho, bytes, { contentType: mime });
  if (envio.error) return console.error("Erro ao guardar mídia:", envio.error.message);

  const { error } = await supabase
    .from("mensagens")
    .update({ tipo: "arquivo", anexo: caminho, anexo_nome: nome, anexo_tipo: mime.slice(0, 100), texto: String(midia.caption || nome).slice(0, 4000) })
    .eq("id", mensagemId);
  if (error) console.error("Erro ao ligar a mídia à mensagem:", error.message);
}

// Texto que aparece na conversa para cada tipo de mensagem (fotos e arquivos trocam pelo arquivo assim que ele é baixado).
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
        const { data: mensagemId, error } = await supabase.rpc("receber_mensagem_whatsapp", {
          p_phone_number_id: numeroDaLoja,
          p_wa_id: String(m.from ?? ""),
          p_nome: contato?.profile?.name ?? "",
          p_wamid: String(m.id ?? ""),
          p_texto: textoDaMensagem(m),
          p_quando: new Date(Number(m.timestamp) * 1000 || Date.now()).toISOString(),
          p_veio_de_anuncio: Boolean(m.referral), // veio de um anúncio "clique para o WhatsApp"
        });
        if (error) console.error("Erro ao gravar mensagem:", error.message);
        else if (mensagemId && NOMES[m.type]) EdgeRuntime.waitUntil(guardarMidia(supabase, String(mensagemId), m));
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

// Função da Supabase que recebe os avisos do WhatsApp (API oficial da Meta): mensagens novas e status (entregue, lida).
// Segurança: só aceita avisos com a assinatura da Meta (X-Hub-Signature-256), feita com o App Secret do app Lumi CRM.
// Segredos (Supabase → Edge Functions → Secrets): WHATSAPP_VERIFY_TOKEN e META_APP_SECRET.
// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY já existem dentro da Supabase e nunca saem do servidor.
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { enviarTexto, responderComIA, retomarParados, testarIA } from "./ia.ts";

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

// Foto, vídeo, áudio, figurinha ou documento (do cliente ou mandado pela loja no celular): baixa da Meta e guarda na pasta privada "anexos" da loja.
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

// Lead que clicou num anúncio "clique para o WhatsApp": guarda título, texto, link e a foto (ou capa do vídeo) do anúncio.
// A foto é copiada para a pasta privada "anexos", porque o link da Meta expira. Os dados vêm no aviso assinado pela Meta.
async function guardarAnuncio(supabase: SupabaseClient, mensagemId: string, r: Record<string, any>) {
  const texto = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
  const link = texto(r.source_url, 1000);
  const anuncio: Record<string, string | null> = {
    titulo: texto(r.headline, 200),
    texto: texto(r.body, 1500),
    link: link?.startsWith("https://") ? link : null,
    tipo: texto(r.source_type, 20), // "ad" (anúncio) ou "post" (publicação impulsionada)
    midia: texto(r.media_type, 20), // "image" ou "video"
    imagem: null,
  };
  const foto = texto(r.image_url, 2000) ?? texto(r.thumbnail_url, 2000);
  if (foto?.startsWith("https://")) {
    try {
      const { data: msg } = await supabase.from("mensagens").select("loja_id, contato_id").eq("id", mensagemId).single();
      const resposta = await fetch(foto);
      const tipo = (resposta.headers.get("content-type") ?? "").split(";")[0].trim();
      const bytes = resposta.ok && tipo.startsWith("image/") ? new Uint8Array(await resposta.arrayBuffer()) : null;
      if (msg && bytes && bytes.length <= 5 * 1024 * 1024) {
        const caminho = `${msg.loja_id}/${msg.contato_id}/anuncio-${crypto.randomUUID()}.${EXTENSOES[tipo] ?? "jpg"}`;
        const envio = await supabase.storage.from("anexos").upload(caminho, bytes, { contentType: tipo });
        if (!envio.error) anuncio.imagem = caminho;
      }
    } catch (e) {
      console.error("Não foi possível guardar a foto do anúncio:", String(e)); // o cartão aparece sem foto
    }
  }
  const { error } = await supabase.from("mensagens").update({ anuncio }).eq("id", mensagemId);
  if (error) console.error("Erro ao guardar o anúncio:", error.message);
}

// Avisa a equipe (notificação no celular/computador, mesmo com o CRM fechado).
// Respeita "Ver só os próprios leads": o vendedor só é avisado dos clientes dele ou dos que ainda não têm responsável.
// soDonos: avisos que só os donos recebem (ex.: visita agendada pela IA).
// Segredos: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY e VAPID_SUBJECT. Sem eles, não avisa (o resto funciona igual).
// soUsuario: aviso só para uma pessoa (ex.: o lembrete que ela mesma marcou).
async function enviarAviso(supabase: SupabaseClient, lojaId: string, contatoId: string, titulo: string, corpo: string, soDonos: boolean, soUsuario?: string) {
  const publica = Deno.env.get("VAPID_PUBLIC_KEY"), privada = Deno.env.get("VAPID_PRIVATE_KEY");
  if (!publica || !privada) return;
  // Carregada só aqui: se a biblioteca falhar, só o aviso deixa de ir; receber mensagens continua funcionando.
  let webpush: { setVapidDetails: (...a: string[]) => void; sendNotification: (...a: unknown[]) => Promise<unknown> };
  try {
    webpush = (await import("npm:web-push@3.6.7")).default;
  } catch (e) {
    return console.error("Biblioteca de avisos indisponível:", String(e));
  }
  webpush.setVapidDetails(Deno.env.get("VAPID_SUBJECT") ?? "mailto:contato@lumidev.com.br", publica, privada);

  const [{ data: loja }, { data: negocio }, { data: equipe }, { data: aparelhos }] = await Promise.all([
    supabase.from("lojas").select("vendedor_ve_so_proprios").eq("id", lojaId).single(),
    supabase.from("negocios").select("vendedor_id").eq("contato_id", contatoId).order("criado_em", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("membros").select("usuario_id, papel").eq("loja_id", lojaId),
    supabase.from("push_inscricoes").select("id, usuario_id, endpoint, p256dh, auth").eq("loja_id", lojaId),
  ]);
  const responsavel = negocio?.vendedor_id ?? null;
  const podeVer = (m: { usuario_id: string; papel: string }) =>
    m.papel !== "vendedor" || (!soDonos && (!loja?.vendedor_ve_so_proprios || m.usuario_id === responsavel));
  const avisados = new Set(soUsuario ? [soUsuario] : (equipe ?? []).filter(podeVer).map((m) => m.usuario_id));

  const aviso = JSON.stringify({ titulo, corpo: corpo.slice(0, 140), url: `/conversas?contato=${contatoId}`, tag: contatoId });
  await Promise.all(
    (aparelhos ?? []).filter((a) => avisados.has(a.usuario_id)).map(async (a) => {
      try {
        await webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, aviso, { TTL: 3600, urgency: "high" }); // "high": o Android entrega na hora, mesmo com a tela apagada
      } catch (e) {
        const codigo = (e as { statusCode?: number }).statusCode;
        // Aparelho que desinstalou ou bloqueou: tira da lista.
        if (codigo === 404 || codigo === 410) await supabase.from("push_inscricoes").delete().eq("id", a.id);
        else console.error("Erro ao enviar aviso:", codigo ?? String(e));
      }
    }),
  );
}

// Chegou mensagem do cliente: avisa quem pode ver a conversa.
async function avisarEquipe(supabase: SupabaseClient, mensagemId: string) {
  const { data: msg } = await supabase.from("mensagens").select("loja_id, contato_id, texto, contato:contatos(nome)").eq("id", mensagemId).single();
  if (!msg) return;
  const nome = (msg.contato as unknown as { nome: string } | null)?.nome ?? "Cliente";
  await enviarAviso(supabase, msg.loja_id, msg.contato_id, `${nome} · WhatsApp`, String(msg.texto ?? ""), false);
}

// Lead novo (primeira mensagem da conversa, sem nada enviado pela loja ainda): manda a boas-vindas da loja, se ligada.
// Com a Assistente IA ligada, quem dá as boas-vindas é ela (assim o cliente não recebe duas saudações).
async function enviarBoasVindas(supabase: SupabaseClient, mensagemId: string) {
  const { data: msg } = await supabase.from("mensagens").select("loja_id, contato_id, contato:contatos(telefone)").eq("id", mensagemId).single();
  if (!msg) return;
  const [{ data: loja }, { data: ia }, { data: primeira }, { count: enviadas }] = await Promise.all([
    supabase.from("lojas").select("boas_vindas_ativa, boas_vindas").eq("id", msg.loja_id).single(),
    supabase.from("ia_config").select("ligada").eq("loja_id", msg.loja_id).maybeSingle(),
    supabase.from("mensagens").select("id").eq("contato_id", msg.contato_id).order("criada_em").order("id").limit(1).single(),
    supabase.from("mensagens").select("id", { count: "exact", head: true }).eq("contato_id", msg.contato_id).eq("direcao", "saida"),
  ]);
  const texto = loja?.boas_vindas?.trim();
  if (!loja?.boas_vindas_ativa || !texto || ia?.ligada || primeira?.id !== mensagemId || (enviadas ?? 0) > 0) return;
  const telefone = (msg.contato as unknown as { telefone: string } | null)?.telefone;
  if (telefone) await enviarTexto(supabase, msg.loja_id, msg.contato_id, telefone, texto, false);
}

// ===== Coexistência: histórico (até 6 meses, chega UMA vez) e contatos do celular da loja =====
const soDigitos = (t: unknown) => String(t ?? "").replace(/\D/g, "");

async function importarHistorico(supabase: SupabaseClient, numeroDaLoja: string, telefoneDaLoja: string, itens: Record<string, any>[]) {
  for (const item of itens) {
    if (item.errors) {
      // A loja escolheu não compartilhar o histórico no celular (código 2593109): nada a importar.
      console.log("Histórico não compartilhado:", JSON.stringify(item.errors).slice(0, 300));
      continue;
    }
    const conversas = (item.threads ?? []).map((t: Record<string, any>) => ({
      telefone: soDigitos(t.id ?? t.context?.wa_id),
      mensagens: (t.messages ?? []).map((m: Record<string, any>) => {
        const saida = soDigitos(m.from) === telefoneDaLoja;
        return {
          wamid: String(m.id ?? ""),
          saida,
          texto: m.type === "media_placeholder" ? "[Mídia do histórico]" : textoDaMensagem(m, saida),
          quando: new Date(Number(m.timestamp) * 1000 || Date.now()).toISOString(),
        };
      }),
    })).filter((c: { telefone: string }) => c.telefone);
    // Grava em lotes de até ~300 mensagens por chamada.
    let lote: typeof conversas = [], tamanho = 0;
    const gravar = async () => {
      if (!lote.length) return;
      const { data, error } = await supabase.rpc("importar_historico_whatsapp", { p_phone_number_id: numeroDaLoja, p_conversas: lote });
      if (error) console.error("Erro ao importar histórico:", error.message);
      else console.log("Histórico importado:", data, "mensagens");
      lote = [];
      tamanho = 0;
    };
    for (const c of conversas) {
      lote.push(c);
      tamanho += c.mensagens.length;
      if (tamanho >= 300) await gravar();
    }
    await gravar();
  }
}

async function sincronizarContatos(supabase: SupabaseClient, numeroDaLoja: string, itens: Record<string, any>[]) {
  for (const s of itens) {
    const telefone = soDigitos(s.contact?.phone_number);
    if (s.type !== "contact" || s.action !== "add" || !telefone) continue; // remover no celular não apaga do CRM
    const { error } = await supabase.rpc("sincronizar_contato_whatsapp", {
      p_phone_number_id: numeroDaLoja, p_wa_id: telefone, p_nome: String(s.contact?.full_name ?? s.contact?.first_name ?? ""),
    });
    if (error) console.error("Erro ao gravar contato do celular:", error.message);
  }
}

// Mensagem editada ou apagada pelo cliente. Devolve true se achou e atualizou a original.
function textoEditado(m: Record<string, any>, daLoja = false): string {
  const nova = m.edit?.message ?? m.edit ?? {};
  const texto = nova.type ? textoDaMensagem(nova, daLoja) : String(nova.text?.body ?? nova.body ?? "");
  return texto.trim();
}

async function corrigirMensagemOriginal(supabase: SupabaseClient, numeroDaLoja: string, m: Record<string, any>, daLoja = false): Promise<boolean> {
  const original = String(m[m.type]?.original_message_id ?? m.context?.id ?? "");
  if (!original) {
    console.log("Edição/remoção sem mensagem original:", JSON.stringify(m).slice(0, 500));
    return false;
  }
  const { data: numero } = await supabase.from("whatsapp_numeros").select("loja_id").eq("phone_number_id", numeroDaLoja).maybeSingle();
  if (!numero) return false;
  const texto = m.type === "revoke" ? (daLoja ? "[Você apagou esta mensagem]" : "[O cliente apagou esta mensagem]") : textoEditado(m, daLoja);
  if (!texto) {
    console.log("Edição sem texto reconhecido:", JSON.stringify(m).slice(0, 500));
    return false;
  }
  const { data } = await supabase
    .from("mensagens")
    .update({ texto: m.type === "edit" ? `${texto} (editada)`.slice(0, 4000) : texto })
    .eq("loja_id", numero.loja_id)
    .eq("wamid", original)
    .select("id");
  return (data?.length ?? 0) > 0;
}

// Cliente respondeu citando uma mensagem: liga a resposta à mensagem original (se ela estiver no CRM).
async function ligarResposta(supabase: SupabaseClient, mensagemId: string, wamidOriginal: string) {
  const { data: nova } = await supabase.from("mensagens").select("loja_id, contato_id").eq("id", mensagemId).maybeSingle();
  if (!nova) return;
  const { data: original } = await supabase
    .from("mensagens")
    .select("id")
    .eq("loja_id", nova.loja_id)
    .eq("contato_id", nova.contato_id)
    .eq("wamid", wamidOriginal)
    .maybeSingle();
  if (original) await supabase.from("mensagens").update({ responde_a: original.id }).eq("id", mensagemId);
}

// Reação com emoji: fica marcada na própria mensagem (como no WhatsApp). Devolve true se achou a mensagem.
async function guardarReacao(supabase: SupabaseClient, numeroDaLoja: string, m: Record<string, any>, daLoja: boolean): Promise<boolean> {
  const alvo = String(m.reaction?.message_id ?? "");
  if (!alvo) return false;
  const { data: numero } = await supabase.from("whatsapp_numeros").select("loja_id").eq("phone_number_id", numeroDaLoja).maybeSingle();
  if (!numero) return false;
  const emoji = String(m.reaction?.emoji ?? "").slice(0, 16) || null; // vazio = tirou a reação
  const { data } = await supabase
    .from("mensagens")
    .update(daLoja ? { reacao_loja: emoji } : { reacao_cliente: emoji })
    .eq("loja_id", numero.loja_id)
    .eq("wamid", alvo)
    .select("id");
  return (data?.length ?? 0) > 0;
}

// Erros que a Meta avisa depois do envio (no status da mensagem), explicados em português para a equipe.
const ERROS_STATUS: Record<number, string> = {
  131042: "Não enviada: a conta do WhatsApp da loja está sem forma de pagamento na Meta. Mensagem modelo fora das 24 h é cobrada; o dono da loja precisa cadastrar um cartão no Meta Business (Faturamento).",
  131047: "Não enviada: passaram 24 h desde a última mensagem do cliente. Use uma mensagem modelo.",
  131026: "Não entregue: o número pode não ter WhatsApp ou o cliente bloqueou a loja.",
};

// Texto que aparece na conversa para cada tipo de mensagem (fotos e arquivos trocam pelo arquivo assim que ele é baixado).
// O CRM fala com a equipe da loja: o que a loja fez é "você"; o que o cliente fez é "o cliente".
function textoDaMensagem(m: Record<string, any>, daLoja = false): string {
  const quem = daLoja ? "Você" : "O cliente";
  switch (m.type) {
    case "text": return m.text?.body ?? "";
    case "button": return m.button?.text ?? "";
    case "interactive": return m.interactive?.button_reply?.title ?? m.interactive?.list_reply?.title ?? "";
    case "image": return m.image?.caption ? `[Foto] ${m.image.caption}` : "[Foto]";
    case "video": return m.video?.caption ? `[Vídeo] ${m.video.caption}` : "[Vídeo]";
    case "audio": return "[Áudio]";
    case "document": return `[Arquivo] ${m.document?.filename ?? ""}`.trim();
    case "sticker": return "[Figurinha]";
    case "location": return m.location?.name ? `[Localização] ${m.location.name}` : "[Localização]";
    case "contacts": return `[Contato] ${m.contacts?.[0]?.name?.formatted_name ?? ""}`.trim();
    case "reaction": return m.reaction?.emoji ? `[Reagiu com ${m.reaction.emoji}]` : "[Tirou a reação]";
    case "order": return "[Pedido pelo catálogo do WhatsApp]";
    case "system": return `[Aviso do WhatsApp] ${m.system?.body ?? ""}`.trim();
    case "request_welcome": return `[${quem} abriu a conversa]`;
    case "edit": {
      const texto = textoEditado(m, daLoja);
      return texto ? `[Mensagem editada] ${texto}` : `[${quem} editou uma mensagem. Veja no seu celular.]`;
    }
    case "revoke": return `[${quem} apagou uma mensagem]`;
    case "errors":
      // Mensagem que a Meta não conseguiu trazer (comum no histórico: apagada, muito antiga ou de tipo não suportado).
      return "[Mensagem que o WhatsApp não conseguiu trazer para o CRM. Veja no seu celular.]";
    case "unsupported":
      // Enquete, mensagem temporária, de visualização única, evento… o WhatsApp não entrega o conteúdo para sistemas.
      return "[Mensagem que o WhatsApp não mostra em sistemas (ex.: enquete, temporária ou de visualização única). Veja no seu celular.]";
    default:
      console.log("Tipo de mensagem não tratado:", m.type);
      return `[Mensagem do tipo "${String(m.type ?? "desconhecido").slice(0, 40)}" que o CRM ainda não mostra]`;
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

const ORIGENS = ["https://lumidev.com.br", "https://lumi-crm.contatolumimotion.workers.dev", "http://localhost:3000", "http://localhost:8787"];
const servidor = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

// "Testar a assistente" (tela do CRM): só quem é da equipe da loja. Nada é gravado nem enviado ao WhatsApp.
async function rotaTestar(req: Request): Promise<Response> {
  const origem = req.headers.get("origin") ?? "";
  const h = {
    "Access-Control-Allow-Origin": ORIGENS.includes(origem) ? origem : ORIGENS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json",
  };
  if (req.method === "OPTIONS") return new Response("ok", { headers: h });
  const responder = (corpo: Record<string, unknown>, status = 200) => new Response(JSON.stringify(corpo), { status, headers: h });
  const supabase = servidor();
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: login } = await supabase.auth.getUser(token);
  if (!login?.user) return responder({ ok: false, erro: "Entre no CRM de novo." }, 401);
  let corpo: { lojaId?: string; mensagens?: { de: "cliente" | "loja"; texto: string }[] };
  try {
    corpo = await req.json();
  } catch {
    return responder({ ok: false, erro: "Pedido inválido." }, 400);
  }
  const { data: membro } = await supabase.from("membros").select("usuario_id").eq("loja_id", String(corpo.lojaId ?? "")).eq("usuario_id", login.user.id).maybeSingle();
  if (!membro) return responder({ ok: false, erro: "Sem acesso a esta loja." }, 403);
  try {
    const { texto, acoes } = await testarIA(supabase, String(corpo.lojaId), Array.isArray(corpo.mensagens) ? corpo.mensagens : []);
    return responder({ ok: true, texto, acoes });
  } catch (e) {
    return responder({ ok: false, erro: e instanceof Error ? e.message : "A IA não respondeu. Tente de novo." });
  }
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  if (url.pathname.endsWith("/testar")) return rotaTestar(req);

  // Retomar clientes parados: chamado pelo agendador do banco (pg_cron) a cada 10 minutos, com um segredo próprio.
  if (url.pathname.endsWith("/retomar")) {
    const segredoCron = Deno.env.get("IA_CRON_SEGREDO");
    if (req.method !== "POST" || !segredoCron || req.headers.get("x-lumi-cron") !== segredoCron) return new Response("Proibido", { status: 403 });
    const supabase = servidor();
    const total = await retomarParados(supabase, (...a) => enviarAviso(supabase, ...a));
    return new Response(JSON.stringify({ ok: true, retomados: total }), { headers: { "Content-Type": "application/json" } });
  }

  // Lembretes que venceram: chamado pelo agendador do banco a cada minuto (mesmo segredo da retomada).
  if (url.pathname.endsWith("/lembretes")) {
    const segredoCron = Deno.env.get("IA_CRON_SEGREDO");
    if (req.method !== "POST" || !segredoCron || req.headers.get("x-lumi-cron") !== segredoCron) return new Response("Proibido", { status: 403 });
    const supabase = servidor();
    // Marca como avisado antes de mandar: se o agendador chamar de novo, o mesmo lembrete não vai duas vezes.
    const { data: vencidos } = await supabase.from("lembretes").update({ avisado_em: new Date().toISOString() })
      .is("avisado_em", null).lte("quando", new Date().toISOString())
      .select("loja_id, contato_id, usuario_id, texto, contato:contatos(nome)");
    await Promise.all((vencidos ?? []).map((l) => {
      const nome = (l.contato as unknown as { nome: string } | null)?.nome ?? "Cliente";
      return enviarAviso(supabase, l.loja_id, l.contato_id, `⏰ Lembrete: ${nome}`, l.texto, false, l.usuario_id);
    }));
    return new Response(JSON.stringify({ ok: true, avisados: vencidos?.length ?? 0 }), { headers: { "Content-Type": "application/json" } });
  }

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

      // A loja desconectou o Lumi CRM pela própria Meta: apaga a conexão (o token deixa de valer).
      if (mudanca.field === "account_update" && ["PARTNER_REMOVED", "ACCOUNT_OFFBOARDED"].includes(valor.event)) {
        const { data: loja } = await supabase.from("whatsapp_numeros").select("loja_id").eq("waba_id", String(entrada.id ?? "")).maybeSingle();
        if (loja) {
          await supabase.from("whatsapp_tokens").delete().eq("loja_id", loja.loja_id);
          await supabase.from("whatsapp_numeros").delete().eq("loja_id", loja.loja_id);
        }
        continue;
      }

      // Coexistência: histórico das conversas e contatos do celular (grava por trás; a Meta só precisa do "ok").
      if (mudanca.field === "history" && numeroDaLoja) {
        EdgeRuntime.waitUntil(importarHistorico(supabase, numeroDaLoja, soDigitos(valor.metadata?.display_phone_number), valor.history ?? []));
        continue;
      }
      if (mudanca.field === "smb_app_state_sync" && numeroDaLoja) {
        EdgeRuntime.waitUntil(sincronizarContatos(supabase, numeroDaLoja, valor.state_sync ?? []));
        continue;
      }

      // Coexistência: mensagem que a loja mandou pelo WhatsApp Business do celular também entra na conversa do CRM.
      if (mudanca.field === "smb_message_echoes" && numeroDaLoja) {
        for (const eco of valor.message_echoes ?? []) {
          // A loja editou ou apagou pelo celular: corrige a mensagem original na conversa.
          if ((eco.type === "edit" || eco.type === "revoke") && (await corrigirMensagemOriginal(supabase, numeroDaLoja, eco, true))) continue;
          if (eco.type === "reaction" && (await guardarReacao(supabase, numeroDaLoja, eco, true))) continue;
          const { data: ecoId, error } = await supabase.rpc("registrar_eco_whatsapp", {
            p_phone_number_id: numeroDaLoja,
            p_para: eco.to ? String(eco.to) : null,
            p_wamid: String(eco.id ?? ""),
            p_texto: textoDaMensagem(eco, true),
            p_quando: new Date(Number(eco.timestamp) * 1000 || Date.now()).toISOString(),
          });
          if (error) console.error("Erro ao gravar mensagem do celular:", error.message);
          // Áudio, foto, vídeo ou arquivo mandado pelo celular: baixa da Meta, igual ao que o cliente manda.
          else if (ecoId && NOMES[eco.type]) EdgeRuntime.waitUntil(guardarMidia(supabase, String(ecoId), eco));
        }
        continue;
      }

      if (mudanca.field !== "messages" || !numeroDaLoja) continue;

      for (const m of valor.messages ?? []) {
        // Cliente editou ou apagou uma mensagem: atualiza a mensagem original na conversa (se ela estiver no CRM).
        if ((m.type === "edit" || m.type === "revoke") && (await corrigirMensagemOriginal(supabase, numeroDaLoja, m))) continue;
        // Cliente reagiu com emoji: aparece embaixo da mensagem, sem virar mensagem nova.
        if (m.type === "reaction" && (await guardarReacao(supabase, numeroDaLoja, m, false))) continue;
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
        else if (mensagemId) {
          if (NOMES[m.type]) EdgeRuntime.waitUntil(guardarMidia(supabase, String(mensagemId), m));
          if (m.context?.id) EdgeRuntime.waitUntil(ligarResposta(supabase, String(mensagemId), String(m.context.id)));
          if (m.referral) EdgeRuntime.waitUntil(guardarAnuncio(supabase, String(mensagemId), m.referral));
          EdgeRuntime.waitUntil(avisarEquipe(supabase, String(mensagemId)));
          EdgeRuntime.waitUntil(enviarBoasVindas(supabase, String(mensagemId)));
          // Assistente de IA (se a loja ligou): responde depois de alguns segundos.
          EdgeRuntime.waitUntil(responderComIA(supabase, String(mensagemId), (...a) => enviarAviso(supabase, ...a)));
        }
      }

      for (const s of valor.statuses ?? []) {
        const status = STATUS[s.status];
        if (!status) continue;
        // Inclui o detalhe da Meta (ex.: "codec de vídeo não suportado"), que diz o motivo exato.
        const e0 = s.errors?.[0];
        const motivo = e0
          ? (ERROS_STATUS[Number(e0.code)] ?? `${e0.code ?? ""} ${e0.title ?? ""}${e0.error_data?.details ? ` — ${e0.error_data.details}` : ""}`.trim()).slice(0, 300)
          : null;
        const { error } = await supabase.rpc("atualizar_status_whatsapp", { p_phone_number_id: numeroDaLoja, p_wamid: String(s.id ?? ""), p_status: status, p_erro: motivo });
        if (error) console.error("Erro ao atualizar status:", error.message);
      }
    }
  }

  // A Meta só precisa saber que o aviso chegou; se demorar ou der erro, ela reenvia.
  return new Response("ok", { status: 200 });
});

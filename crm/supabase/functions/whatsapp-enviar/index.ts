// Função da Supabase que envia pelo WhatsApp (API oficial da Meta) uma mensagem que a equipe gravou no CRM.
// Segurança:
// - Exige login (Verify JWT ligado) e lê a mensagem COM o login da pessoa: o RLS só deixa ver mensagens da própria loja.
// - O token da loja fica na tabela whatsapp_tokens, que só o servidor lê (service_role); ele nunca vai para o navegador.
// - Respeita a regra da Meta: texto livre só até 24 h depois da última mensagem do cliente
//   (fora disso, só mensagem modelo aprovada, que vai mesmo com a janela fechada).
import { createClient } from "npm:@supabase/supabase-js@2";

const GRAPH = "https://graph.facebook.com/v27.0";
const ORIGENS = ["https://lumidev.com.br", "https://lumi-crm.contatolumimotion.workers.dev", "http://localhost:3000", "http://localhost:8787"];
const JANELA_MS = 24 * 60 * 60 * 1000;

// Erros comuns da Meta, em português, para a equipe entender o que fazer.
const ERROS_META: Record<number, string> = {
  131047: "Passaram 24 h desde a última mensagem do cliente. Use uma mensagem modelo.",
  132001: "Esse modelo não existe ou ainda não foi aprovado pela Meta.",
  132000: "Os campos do modelo não batem com o que foi aprovado.",
  132015: "Esse modelo foi pausado pela Meta por baixa qualidade.",
  130497: "A Meta não permite enviar deste número para clientes deste país.",
  131026: "Não foi possível entregar: o número pode não ter WhatsApp.",
  131021: "Não dá para enviar mensagem para o próprio número da loja.",
  131056: "Muitas mensagens seguidas para este cliente. Espere um pouco e tente de novo.",
  131042: "A conta do WhatsApp da loja está sem forma de pagamento na Meta. O dono da loja precisa cadastrar um cartão no Meta Business (Faturamento) para enviar mensagens modelo.",
  190: "A conexão com o WhatsApp expirou. O dono da loja precisa conectar de novo em Admin.",
};

function cabecalhos(req: Request) {
  const origem = req.headers.get("origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ORIGENS.includes(origem) ? origem : ORIGENS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json",
  };
}

// Telefone do CRM ("11987654321") no formato do WhatsApp ("5511987654321").
// Número brasileiro guardado sem o 55 (DDD + 8 dígitos, ou DDD + 9 + 8 dígitos) ganha o 55.
// Número de fora (ex.: Espanha 34 641 40 7845) já vem do WhatsApp com o código do país e vai como está.
const ehBrasileiro = (t: string) => t.length === 10 || (t.length === 11 && t[2] === "9");
const paraWhatsApp = (telefone: string) => (ehBrasileiro(telefone) ? `55${telefone}` : telefone);

// Arquivo → tipo de mensagem do WhatsApp. O que não for foto, vídeo ou áudio aceito vai como documento.
function tipoDoArquivo(mime: string): "image" | "video" | "audio" | "document" {
  if (["image/jpeg", "image/png"].includes(mime)) return "image";
  if (["video/mp4", "video/3gpp"].includes(mime)) return "video";
  if (["audio/aac", "audio/mp4", "audio/mpeg", "audio/amr", "audio/ogg"].includes(mime.split(";")[0])) return "audio";
  return "document";
}

Deno.serve(async (req) => {
  const h = cabecalhos(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: h });
  const responder = (corpo: Record<string, unknown>, status = 200) => new Response(JSON.stringify(corpo), { status, headers: h });
  if (req.method !== "POST") return responder({ ok: false, erro: "Método não permitido" }, 405);

  let mensagemId = "";
  let reacao: string | null = null; // pedido de reação: emoji ("" tira a reação)
  try {
    const pedido = await req.json();
    mensagemId = String(pedido.mensagemId ?? "");
    if (typeof pedido.reacao === "string") reacao = pedido.reacao.slice(0, 16);
  } catch {
    return responder({ ok: false, erro: "Pedido inválido" }, 400);
  }

  const url = Deno.env.get("SUPABASE_URL")!;
  // Com o login de quem pediu: só enxerga mensagens que essa pessoa pode ver.
  const comoUsuario = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    auth: { persistSession: false },
  });
  const servidor = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  if (reacao !== null) return reagir(comoUsuario, servidor, mensagemId, reacao, responder);

  const { data: m } = await comoUsuario
    .from("mensagens")
    .select("id, loja_id, contato_id, direcao, tipo, texto, status, anexo, anexo_nome, anexo_tipo, modelo, responde_a, catalogo:catalogos_fornecedor(titulo, arquivo), contato:contatos(telefone)")
    .eq("id", mensagemId)
    .maybeSingle();
  if (!m) return responder({ ok: false, erro: "Mensagem não encontrada." }, 404);
  if (m.direcao !== "saida" || m.status !== "aguardando_whatsapp") return responder({ ok: true, status: m.status }); // já tratada

  const falhar = async (erro: string) => {
    await servidor.from("mensagens").update({ status: "erro", erro: erro.slice(0, 300) }).eq("id", m.id);
    return responder({ ok: false, status: "erro", erro });
  };

  const [{ data: numero }, { data: segredo }] = await Promise.all([
    servidor.from("whatsapp_numeros").select("phone_number_id").eq("loja_id", m.loja_id).maybeSingle(),
    servidor.from("whatsapp_tokens").select("token").eq("loja_id", m.loja_id).maybeSingle(),
  ]);
  // Loja sem WhatsApp conectado: a mensagem continua guardada no CRM, como antes.
  if (!numero || !segredo) return responder({ ok: true, status: "aguardando_whatsapp" });

  // Janela de 24 h: conta a partir da última mensagem que o CLIENTE mandou.
  const { data: ultima } = await servidor
    .from("mensagens")
    .select("criada_em")
    .eq("contato_id", m.contato_id)
    .eq("direcao", "entrada")
    .order("criada_em", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (m.tipo !== "modelo" && (!ultima || Date.now() - new Date(ultima.criada_em).getTime() > JANELA_MS)) {
    return falhar(ERROS_META[131047]);
  }

  const contato = m.contato as unknown as { telefone: string } | null;
  if (!contato) return falhar("Cliente sem telefone.");
  const envio: Record<string, unknown> = { messaging_product: "whatsapp", recipient_type: "individual", to: paraWhatsApp(contato.telefone) };

  if (m.tipo === "modelo") {
    // Mensagem modelo: nome do modelo + campos preenchidos pelo CRM ({{nome}}, {{orcamento}}, {{loja}}).
    const modelo = m.modelo as { nome?: string; idioma?: string; parametros?: Record<string, string> } | null;
    if (!modelo?.nome) return falhar("Mensagem modelo sem nome.");
    const parametros = Object.entries(modelo.parametros ?? {}).map(([nome, valor]) => ({ type: "text", parameter_name: nome, text: String(valor).slice(0, 200) }));
    envio.type = "template";
    envio.template = {
      name: modelo.nome,
      language: { code: modelo.idioma ?? "pt_BR" },
      ...(parametros.length ? { components: [{ type: "body", parameters: parametros }] } : {}),
    };
  } else if (m.tipo === "texto" || m.tipo === "orcamento") {
    envio.type = "text";
    envio.text = { body: m.texto, preview_url: false };
  } else if (m.tipo === "orcamento_pdf" && !m.anexo) {
    // Orçamentos em PDF antigos (de antes do CRM montar o arquivo) não têm o PDF guardado.
    return falhar("Este orçamento em PDF não tem o arquivo guardado. Abra o orçamento e envie de novo.");
  } else {
    // Arquivo da conversa, orçamento em PDF ou catálogo do fornecedor.
    // Arquivo da conversa ou catálogo do fornecedor: a Meta baixa por um link temporário (1 hora) da pasta privada.
    const catalogo = m.catalogo as unknown as { titulo: string; arquivo: string } | null;
    const pasta = m.tipo === "catalogo" ? "catalogos" : "anexos";
    const caminho = m.tipo === "catalogo" ? catalogo?.arquivo : m.anexo;
    if (!caminho) return falhar("O arquivo não foi encontrado.");
    const { data: link } = await servidor.storage.from(pasta).createSignedUrl(caminho, 60 * 60);
    if (!link) return falhar("Não foi possível preparar o arquivo para envio.");

    const ext = caminho.split(".").pop()?.toLowerCase() ?? "";
    const mime = m.tipo === "catalogo" ? (ext === "pdf" ? "application/pdf" : ["jpg", "jpeg"].includes(ext) ? "image/jpeg" : ext === "png" ? "image/png" : "application/octet-stream") : (m.anexo_tipo ?? "");
    const tipo = tipoDoArquivo(mime);
    const nome = m.tipo === "catalogo" ? `${catalogo?.titulo ?? "Catálogo"}.${ext}` : (m.anexo_nome ?? "arquivo");
    const legenda = m.texto && m.texto !== m.anexo_nome ? m.texto.slice(0, 1024) : undefined;
    envio.type = tipo;
    // OGG com Opus + "voice: true" = chega como MENSAGEM DE VOZ (onda, foto e download automático), não como arquivo.
    envio[tipo] = tipo === "audio" ? { link: link.signedUrl, ...(mime.split(";")[0] === "audio/ogg" ? { voice: true } : {}) } : tipo === "document" ? { link: link.signedUrl, filename: nome, caption: legenda } : { link: link.signedUrl, caption: legenda };
  }

  // "Responder" uma mensagem: o WhatsApp mostra a citação (só se a original for desta mesma conversa).
  if (m.responde_a) {
    const { data: original } = await comoUsuario.from("mensagens").select("wamid").eq("id", m.responde_a).eq("contato_id", m.contato_id).maybeSingle();
    if (original?.wamid) envio.context = { message_id: original.wamid };
  }

  const resposta = await fetch(`${GRAPH}/${numero.phone_number_id}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${segredo.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(envio),
  });
  const corpo = await resposta.json().catch(() => ({}));
  if (!resposta.ok) {
    const codigo = Number(corpo?.error?.code);
    console.error("Meta recusou o envio:", resposta.status, JSON.stringify(corpo?.error ?? {}));
    return falhar(ERROS_META[codigo] ?? `A Meta recusou o envio (${codigo || resposta.status}).`);
  }

  await servidor.from("mensagens").update({ status: "enviada", wamid: corpo?.messages?.[0]?.id ?? null, erro: null }).eq("id", m.id);
  return responder({ ok: true, status: "enviada" });
});

// Reação com emoji numa mensagem da conversa (do cliente ou da loja). Vale a mesma janela de 24 h do texto livre.
async function reagir(
  comoUsuario: ReturnType<typeof createClient>,
  servidor: ReturnType<typeof createClient>,
  mensagemId: string,
  emoji: string,
  responder: (corpo: Record<string, unknown>, status?: number) => Response,
) {
  // Lida com o login da pessoa: o RLS só deixa reagir a mensagens da própria loja.
  const { data: m } = await comoUsuario
    .from("mensagens")
    .select("id, loja_id, contato_id, wamid, contato:contatos(telefone)")
    .eq("id", mensagemId)
    .maybeSingle();
  if (!m) return responder({ ok: false, erro: "Mensagem não encontrada." }, 404);
  if (!m.wamid) return responder({ ok: false, erro: "Esta mensagem não passou pelo WhatsApp, então não dá para reagir." });

  const [{ data: numero }, { data: segredo }, { data: ultima }] = await Promise.all([
    servidor.from("whatsapp_numeros").select("phone_number_id").eq("loja_id", m.loja_id).maybeSingle(),
    servidor.from("whatsapp_tokens").select("token").eq("loja_id", m.loja_id).maybeSingle(),
    servidor.from("mensagens").select("criada_em").eq("contato_id", m.contato_id).eq("direcao", "entrada")
      .order("criada_em", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (!numero || !segredo) return responder({ ok: false, erro: "O WhatsApp da loja não está conectado." });
  if (!ultima || Date.now() - new Date(ultima.criada_em).getTime() > JANELA_MS) return responder({ ok: false, erro: ERROS_META[131047] });

  const contato = m.contato as unknown as { telefone: string } | null;
  if (!contato) return responder({ ok: false, erro: "Cliente sem telefone." });
  const resposta = await fetch(`${GRAPH}/${numero.phone_number_id}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${segredo.token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: paraWhatsApp(contato.telefone),
      type: "reaction",
      reaction: { message_id: m.wamid, emoji },
    }),
  });
  if (!resposta.ok) {
    const corpo = await resposta.json().catch(() => ({}));
    const codigo = Number(corpo?.error?.code);
    console.error("Meta recusou a reação:", resposta.status, JSON.stringify(corpo?.error ?? {}));
    return responder({ ok: false, erro: ERROS_META[codigo] ?? `A Meta recusou a reação (${codigo || resposta.status}).` });
  }
  await servidor.from("mensagens").update({ reacao_loja: emoji || null }).eq("id", m.id);
  return responder({ ok: true });
}

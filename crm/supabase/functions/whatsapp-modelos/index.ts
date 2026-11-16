// Função da Supabase para as mensagens modelo do WhatsApp da loja (elas ficam guardadas na Meta).
// - listar: qualquer pessoa da equipe (para escolher o modelo na conversa).
// - criar, editar, apagar: só o dono da loja.
// Segurança: exige login (Verify JWT ligado); a loja é conferida com o login da pessoa (RLS) e o token só é lido no servidor.
import { createClient } from "npm:@supabase/supabase-js@2";

const GRAPH = "https://graph.facebook.com/v27.0";
const ORIGENS = ["https://lumidev.com.br", "https://lumi-crm.contatolumimotion.workers.dev", "http://localhost:3000", "http://localhost:8787"];
// Campos que o CRM preenche sozinho: {{nome}}, {{orcamento}} e {{loja}} (exemplos exigidos pela Meta na análise).
const CAMPOS: Record<string, string> = { nome: "Marcos", orcamento: "#1004", loja: "Casa Aurora Decor" };

function cabecalhos(req: Request) {
  const origem = req.headers.get("origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ORIGENS.includes(origem) ? origem : ORIGENS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json",
  };
}

// "Retomar orçamento!" → "retomar_orcamento" (a Meta só aceita minúsculas, números e _).
const nomeTecnico = (titulo: string) =>
  titulo.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 60);

// Confere o texto antes de mandar para a Meta e monta as partes do modelo.
function montarPartes(texto: string, botoes: string[]): { partes?: unknown[]; erro?: string } {
  const t = texto.trim();
  if (t.length < 10 || t.length > 1024) return { erro: "O texto precisa ter de 10 a 1024 letras." };
  const usados = [...new Set([...t.matchAll(/\{\{\s*([^}]*?)\s*\}\}/g)].map((m) => m[1]))];
  const desconhecido = usados.find((u) => !(u in CAMPOS));
  if (desconhecido) return { erro: `O campo {{${desconhecido}}} não existe. Use {{nome}}, {{orcamento}} ou {{loja}}.` };
  if (/^\{\{/.test(t) || /\}\}$/.test(t)) return { erro: "A Meta não aceita texto que começa ou termina com um campo automático. Escreva algo antes e depois." };
  const corpo: Record<string, unknown> = { type: "BODY", text: t };
  if (usados.length) corpo.example = { body_text_named_params: usados.map((u) => ({ param_name: u, example: CAMPOS[u] })) };
  const partes: unknown[] = [corpo];
  const respostas = botoes.map((b) => b.trim()).filter(Boolean).slice(0, 3);
  if (respostas.some((b) => b.length > 25)) return { erro: "Cada botão de resposta pode ter até 25 letras." };
  if (respostas.length) partes.push({ type: "BUTTONS", buttons: respostas.map((b) => ({ type: "QUICK_REPLY", text: b })) });
  return { partes };
}

Deno.serve(async (req) => {
  const h = cabecalhos(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: h });
  const responder = (corpo: Record<string, unknown>, status = 200) => new Response(JSON.stringify(corpo), { status, headers: h });

  let pedido: Record<string, any>;
  try {
    pedido = await req.json();
  } catch {
    return responder({ ok: false, erro: "Pedido inválido" }, 400);
  }
  const lojaId = String(pedido.lojaId ?? "");
  const url = Deno.env.get("SUPABASE_URL")!;
  const comoUsuario = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    auth: { persistSession: false },
  });
  const servidor = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  // Só enxerga o WhatsApp de uma loja da qual a pessoa faz parte (RLS de whatsapp_numeros).
  const { data: numero } = await comoUsuario.from("whatsapp_numeros").select("loja_id, waba_id").eq("loja_id", lojaId).maybeSingle();
  if (!numero) return responder({ ok: false, erro: "WhatsApp não conectado nesta loja." });
  const { data: segredo } = await servidor.from("whatsapp_tokens").select("token").eq("loja_id", numero.loja_id).maybeSingle();
  if (!segredo) return responder({ ok: false, erro: "A conexão com o WhatsApp não está completa. O dono precisa conectar de novo em Admin." });
  const meta = (caminho: string, init: RequestInit = {}) =>
    fetch(`${GRAPH}/${caminho}`, { ...init, headers: { Authorization: `Bearer ${segredo.token}`, "Content-Type": "application/json" } })
      .then(async (r) => ({ ok: r.ok, corpo: await r.json().catch(() => ({})) }));
  const erroMeta = (corpo: any) => corpo?.error?.error_user_msg ?? corpo?.error?.message ?? "A Meta recusou o pedido.";

  if (pedido.acao === "listar") {
    const r = await meta(`${numero.waba_id}/message_templates?fields=id,name,status,category,language,components,rejected_reason&limit=100`);
    if (!r.ok) return responder({ ok: false, erro: erroMeta(r.corpo) });
    const modelos = (r.corpo.data ?? []).map((t: any) => {
      const corpo = (t.components ?? []).find((c: any) => c.type === "BODY");
      const botoes = (t.components ?? []).find((c: any) => c.type === "BUTTONS")?.buttons ?? [];
      return {
        id: t.id, nome: t.name, status: t.status, categoria: t.category, idioma: t.language,
        texto: corpo?.text ?? "", botoes: botoes.map((b: any) => b.text), motivo: t.rejected_reason && t.rejected_reason !== "NONE" ? t.rejected_reason : null,
      };
    });
    return responder({ ok: true, modelos });
  }

  // Daqui para baixo, só o dono da loja.
  const { data: dono } = await comoUsuario.rpc("eh_dono", { p_loja: numero.loja_id });
  if (!dono) return responder({ ok: false, erro: "Só o dono da loja pode mudar as mensagens modelo." }, 403);

  if (pedido.acao === "criar" || pedido.acao === "editar") {
    const { partes, erro } = montarPartes(String(pedido.texto ?? ""), Array.isArray(pedido.botoes) ? pedido.botoes.map(String) : []);
    if (erro) return responder({ ok: false, erro });
    const categoria = pedido.categoria === "UTILITY" ? "UTILITY" : "MARKETING";
    if (pedido.acao === "editar") {
      const r = await meta(String(pedido.id ?? "").replace(/\D/g, ""), { method: "POST", body: JSON.stringify({ category: categoria, components: partes }) });
      return responder(r.ok ? { ok: true } : { ok: false, erro: erroMeta(r.corpo) });
    }
    const nome = nomeTecnico(String(pedido.titulo ?? ""));
    if (nome.length < 3) return responder({ ok: false, erro: "Dê um nome ao modelo (ex.: Retomar orçamento)." });
    const r = await meta(`${numero.waba_id}/message_templates`, {
      method: "POST",
      body: JSON.stringify({ name: nome, language: "pt_BR", category: categoria, parameter_format: "NAMED", components: partes }),
    });
    return responder(r.ok ? { ok: true } : { ok: false, erro: erroMeta(r.corpo) });
  }

  if (pedido.acao === "apagar") {
    const nome = nomeTecnico(String(pedido.nome ?? ""));
    const id = String(pedido.id ?? "").replace(/\D/g, "");
    const r = await meta(`${numero.waba_id}/message_templates?name=${encodeURIComponent(nome)}&hsm_id=${id}`, { method: "DELETE" });
    return responder(r.ok ? { ok: true } : { ok: false, erro: erroMeta(r.corpo) });
  }

  return responder({ ok: false, erro: "Ação desconhecida." }, 400);
});

// Função da Supabase que liga (e desliga) o WhatsApp de uma loja ao Lumi CRM, depois da janela "Conectar com a Meta"
// (Embedded Signup). Só o DONO da loja pode conectar ou desconectar.
// Segurança: exige login (Verify JWT ligado); a troca do código pelo token usa o App Secret, que fica só aqui no servidor;
// o token da loja vai para a tabela whatsapp_tokens, que o navegador não lê.
// Segredos: META_APP_ID e META_APP_SECRET (Supabase → Edge Functions → Secrets).
import { createClient } from "npm:@supabase/supabase-js@2";

const GRAPH = "https://graph.facebook.com/v27.0";
const ORIGENS = ["https://lumidev.com.br", "https://lumi-crm.contatolumimotion.workers.dev", "http://localhost:3000", "http://localhost:8787"];

function cabecalhos(req: Request) {
  const origem = req.headers.get("origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ORIGENS.includes(origem) ? origem : ORIGENS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json",
  };
}

const soNumeros = (v: unknown) => String(v ?? "").replace(/\D/g, "");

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

  // Só o dono da loja (conferido com o login de quem pediu).
  const { data: dono } = await comoUsuario.rpc("eh_dono", { p_loja: lojaId });
  if (!dono) return responder({ ok: false, erro: "Só o dono da loja pode conectar ou desconectar o WhatsApp." }, 403);

  const meta = (caminho: string, token: string, init: RequestInit = {}) =>
    fetch(`${GRAPH}/${caminho}`, { ...init, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" } })
      .then(async (r) => ({ ok: r.ok, corpo: await r.json().catch(() => ({})) }));
  const erroMeta = (corpo: any) => corpo?.error?.error_user_msg ?? corpo?.error?.message ?? "A Meta recusou o pedido.";

  // ===== Situação do número (qualidade), para a tela do Admin =====
  if (pedido.acao === "situacao") {
    const [{ data: numero }, { data: segredo }] = await Promise.all([
      servidor.from("whatsapp_numeros").select("phone_number_id").eq("loja_id", lojaId).maybeSingle(),
      servidor.from("whatsapp_tokens").select("token").eq("loja_id", lojaId).maybeSingle(),
    ]);
    if (!numero || !segredo) return responder({ ok: true, qualidade: null });
    const r = await meta(`${numero.phone_number_id}?fields=quality_rating,verified_name`, segredo.token);
    // Token vencido ou acesso removido pela loja na Meta (erro 190 e parecidos): a tela pede para reconectar.
    const caiu = !r.ok && [190, 102, 10, 200].includes(Number(r.corpo?.error?.code));
    return responder({ ok: true, qualidade: r.corpo?.quality_rating ?? null, nome: r.corpo?.verified_name ?? null, caiu });
  }

  // ===== Desconectar =====
  if (pedido.acao === "desconectar") {
    const [{ data: numero }, { data: segredo }] = await Promise.all([
      servidor.from("whatsapp_numeros").select("waba_id").eq("loja_id", lojaId).maybeSingle(),
      servidor.from("whatsapp_tokens").select("token").eq("loja_id", lojaId).maybeSingle(),
    ]);
    // Para de receber os avisos dessa conta na Meta (se der erro, segue mesmo assim e apaga no CRM).
    if (numero && segredo) await meta(`${numero.waba_id}/subscribed_apps`, segredo.token, { method: "DELETE" });
    await servidor.from("whatsapp_tokens").delete().eq("loja_id", lojaId);
    await servidor.from("whatsapp_numeros").delete().eq("loja_id", lojaId);
    return responder({ ok: true });
  }

  if (pedido.acao !== "conectar") return responder({ ok: false, erro: "Ação desconhecida." }, 400);

  // ===== Conectar =====
  const modo = pedido.modo === "coexistencia" ? "coexistencia" : "api";
  const wabaId = soNumeros(pedido.wabaId);
  let phoneNumberId = soNumeros(pedido.phoneNumberId);
  const codigo = String(pedido.code ?? "");
  if (!codigo || !wabaId) return responder({ ok: false, erro: "A janela da Meta não terminou. Tente conectar de novo." });

  // 1) Troca o código (vale 30 segundos) pelo token da loja.
  const troca = await fetch(
    `${GRAPH}/oauth/access_token?client_id=${Deno.env.get("META_APP_ID")}&client_secret=${Deno.env.get("META_APP_SECRET")}&code=${encodeURIComponent(codigo)}`,
  ).then(async (r) => ({ ok: r.ok, corpo: await r.json().catch(() => ({})) }));
  const token: string | undefined = troca.corpo?.access_token;
  if (!troca.ok || !token) return responder({ ok: false, erro: `Não foi possível concluir com a Meta: ${erroMeta(troca.corpo)}` });

  // 2) Descobre o número (na coexistência a Meta manda só a conta).
  if (!phoneNumberId) {
    const lista = await meta(`${wabaId}/phone_numbers?fields=id,display_phone_number`, token);
    phoneNumberId = soNumeros(lista.corpo?.data?.[0]?.id);
    if (!phoneNumberId) return responder({ ok: false, erro: "Não encontramos o número nessa conta do WhatsApp." });
  }
  const info = await meta(`${phoneNumberId}?fields=display_phone_number`, token);
  const telefone = soNumeros(info.corpo?.display_phone_number);
  if (!telefone) return responder({ ok: false, erro: `Não foi possível ler o número: ${erroMeta(info.corpo)}` });

  // O mesmo número não pode estar em duas lojas.
  const { data: outra } = await servidor.from("whatsapp_numeros").select("loja_id").eq("phone_number_id", phoneNumberId).maybeSingle();
  if (outra && outra.loja_id !== lojaId) return responder({ ok: false, erro: "Esse número já está conectado em outra loja do Lumi CRM." });

  // 3) Passa a receber os avisos (mensagens e status) dessa conta.
  const assinatura = await meta(`${wabaId}/subscribed_apps`, token, { method: "POST" });
  if (!assinatura.ok) return responder({ ok: false, erro: `Não foi possível ligar os avisos: ${erroMeta(assinatura.corpo)}` });

  // 4) Número só para o CRM: registra na API com um PIN de 6 dígitos. Na coexistência o número já está registrado.
  let pin: string | null = null;
  if (modo === "api") {
    pin = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, "0");
    const registro = await meta(`${phoneNumberId}/register`, token, { method: "POST", body: JSON.stringify({ messaging_product: "whatsapp", pin }) });
    if (!registro.ok) return responder({ ok: false, erro: `Não foi possível registrar o número: ${erroMeta(registro.corpo)}` });
  }

  // 5) Guarda no CRM (o token só no servidor).
  const salvarNumero = await servidor.from("whatsapp_numeros").upsert(
    { loja_id: lojaId, phone_number_id: phoneNumberId, waba_id: wabaId, telefone, modo, conectado_em: new Date().toISOString() },
    { onConflict: "loja_id" },
  );
  const salvarToken = await servidor.from("whatsapp_tokens").upsert({ loja_id: lojaId, token, pin, atualizado_em: new Date().toISOString() }, { onConflict: "loja_id" });
  if (salvarNumero.error || salvarToken.error) return responder({ ok: false, erro: "A Meta conectou, mas não foi possível salvar no CRM. Tente de novo." });

  // 6) Coexistência: pede à Meta os contatos e o histórico do celular (só dá para pedir uma vez, até 24 h depois).
  if (modo === "coexistencia") {
    for (const tipo of ["smb_app_state_sync", "history"]) {
      const r = await meta(`${phoneNumberId}/smb_app_data`, token, { method: "POST", body: JSON.stringify({ messaging_product: "whatsapp", sync_type: tipo }) });
      if (!r.ok) console.error(`Sincronização ${tipo} recusada:`, JSON.stringify(r.corpo?.error ?? {}));
    }
  }

  return responder({ ok: true, telefone, modo });
});

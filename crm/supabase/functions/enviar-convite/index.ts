// Função da Supabase que envia por e-mail o convite para entrar na equipe de uma loja (Admin › Equipe).
// Segurança:
// - Exige login (Verify JWT ligado) e lê o convite COM o login da pessoa: o RLS só mostra convites a quem é DONO da loja.
// - Envia pelo Resend (serviço de e-mails do sistema), como contato@lumidev.com.br. Segredo (Edge Functions → Secrets):
//   RESEND_API_KEY (chave "re_…" com permissão só de envio). Ela nunca vai para o navegador.
import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6.9.16";

const SITE = "https://lumidev.com.br";
const ORIGENS = [SITE, "https://lumi-crm.contatolumimotion.workers.dev", "http://localhost:3000", "http://localhost:8787"];

function cabecalhos(req: Request) {
  const origem = req.headers.get("origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ORIGENS.includes(origem) ? origem : ORIGENS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json",
  };
}

// Escapa texto vindo do banco antes de colocar no HTML do e-mail.
const seguro = (t: string) => t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function emailConvite(loja: string, quem: string, papel: string, link: string, validade: string) {
  return `<div style="background:#f4f7fb;padding:32px 16px;font-family:Arial,Helvetica,sans-serif;color:#1b2b40">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e3e9f1">
    <tr><td style="background:#0F2A4C;padding:20px 28px;color:#ffffff;font-size:20px;font-weight:bold">Lumi CRM</td></tr>
    <tr><td style="padding:28px">
      <h1 style="margin:0 0 12px;font-size:22px;color:#0F2A4C">Você foi convidado para a equipe</h1>
      <p style="margin:0 0 24px;font-size:15px;line-height:22px">${seguro(quem)} convidou você para entrar na loja <strong>${seguro(loja)}</strong> na Lumi CRM, como <strong>${papel}</strong>. Clique no botão abaixo e crie sua conta com este mesmo e-mail.</p>
      <a href="${link}" style="display:inline-block;background:#1F5AA6;color:#ffffff;text-decoration:none;font-weight:bold;font-size:15px;padding:12px 22px;border-radius:8px">Aceitar convite</a>
      <p style="margin:24px 0 0;font-size:13px;line-height:19px;color:#5b6b80">O convite vale até ${validade}. Se você não esperava este convite, é só ignorar este e-mail.</p>
    </td></tr>
    <tr><td style="padding:16px 28px;background:#f4f7fb;font-size:11px;line-height:16px;color:#7a8799">Lumi CRM é um produto de 70.141.964 GABRIELL NASCIMENTO SILVA (Lumidev) · CNPJ 70.141.964/0001-35 · Campinas/SP · contato@lumidev.com.br</td></tr>
  </table>
</div>`;
}

Deno.serve(async (req) => {
  const h = cabecalhos(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: h });
  const responder = (corpo: Record<string, unknown>, status = 200) => new Response(JSON.stringify(corpo), { status, headers: h });
  if (req.method !== "POST") return responder({ ok: false, erro: "Método não permitido" }, 405);

  let conviteId = "";
  try {
    conviteId = String((await req.json()).conviteId ?? "");
  } catch {
    return responder({ ok: false, erro: "Pedido inválido" }, 400);
  }

  const chave = Deno.env.get("RESEND_API_KEY");
  if (!chave) return responder({ ok: false, erro: "O envio de e-mail ainda não foi configurado. Copie o link e envie para a pessoa." });

  // Com o login de quem pediu: o RLS só deixa o DONO da loja ver o convite.
  const comoUsuario = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    auth: { persistSession: false },
  });
  const { data: convite } = await comoUsuario
    .from("convites")
    .select("email, papel, token, expira_em, aceito_em, loja_id, loja:lojas(nome)")
    .eq("id", conviteId)
    .maybeSingle();
  if (!convite) return responder({ ok: false, erro: "Convite não encontrado." }, 404);
  if (convite.aceito_em || new Date(convite.expira_em) <= new Date()) return responder({ ok: false, erro: "Este convite já foi aceito ou venceu. Crie um novo." });

  const { data: login } = await comoUsuario.auth.getUser();
  const { data: eu } = await comoUsuario.from("membros").select("nome").eq("loja_id", convite.loja_id).eq("usuario_id", login.user?.id ?? "").maybeSingle();
  const loja = (convite.loja as unknown as { nome: string } | null)?.nome ?? "sua loja";
  const validade = new Date(convite.expira_em).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

  try {
    const correio = nodemailer.createTransport({ host: "smtp.resend.com", port: 465, secure: true, auth: { user: "resend", pass: chave } });
    await correio.sendMail({
      from: '"Lumi CRM" <contato@lumidev.com.br>',
      to: convite.email,
      subject: `Convite para a equipe da ${loja} na Lumi CRM`,
      html: emailConvite(loja, eu?.nome ?? "O dono da loja", convite.papel === "dono" || convite.papel === "gerente" ? convite.papel : "vendedor", `${SITE}/convite/${convite.token}`, validade),
    });
  } catch (e) {
    console.error("Erro ao enviar convite:", String(e));
    return responder({ ok: false, erro: "Não foi possível enviar o e-mail agora. Copie o link e envie para a pessoa." });
  }
  return responder({ ok: true });
});

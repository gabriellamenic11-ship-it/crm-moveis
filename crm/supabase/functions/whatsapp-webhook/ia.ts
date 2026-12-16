// Assistente IA do Lumi CRM: responde clientes no WhatsApp pela loja, com o catálogo, a agenda e as instruções da loja.
// Usada de três jeitos: responder mensagem nova, "Testar a assistente" (na tela, sem WhatsApp) e retomar cliente parado.
// Segredos (Supabase → Edge Functions → Secrets): ANTHROPIC_API_KEY (obrigatório) e IA_MODELO (opcional).
// Regras da Meta: a IA só fala da loja (nada de assistente de uso geral) e se apresenta como assistente virtual.
import Anthropic from "npm:@anthropic-ai/sdk@1.5.0";
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";

const GRAPH = "https://graph.facebook.com/v27.0";
const FUSO = "America/Sao_Paulo";
const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const CONVERSA_ATIVA_MS = 2 * 60 * 60 * 1000; // alguém da equipe respondeu há menos de 2 h: a IA fica quieta
const JANELA_MS = 23 * 60 * 60 * 1000; // retomada só dentro da janela de 24 h do WhatsApp (com folga)
const SILENCIO = "SILENCIO";

type Horario = Record<string, [string, string]>;
export type Config = {
  loja_id: string; ligada: boolean; modo: "sempre" | "fora_horario" | "primeiro_contato"; funcoes: string[];
  horario_loja: Horario; horario_visitas: Horario; nome: string; instrucoes: string; tamanho: "curta" | "media";
  espera_segundos: number; max_respostas: number; passar_para: string | null; etapa_agendado: string | null;
  retomar: boolean; retomar_minutos: number; retomar_max: number;
};
export type Aviso = (lojaId: string, contatoId: string, titulo: string, corpo: string, soDonos: boolean) => Promise<void>;
type Negocio = { id: string; nota: string; tags: string[]; vendedor_id: string | null } | null;

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// Dia da semana (0–6), data "AAAA-MM-DD" e hora "HH:MM" no horário de Brasília.
function noBrasil(d = new Date()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short", hour12: false })
      .formatToParts(d).map((x) => [x.type, x.value]),
  );
  const dia = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday);
  return { dia, data: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour === "24" ? "00" : p.hour}:${p.minute}` };
}
const dataBr = (iso: string) => iso.split("-").reverse().join("/");
const dentro = (h: Horario, dia: number, hora: string) => !!h[String(dia)] && hora >= h[String(dia)][0] && hora < h[String(dia)][1];
const descrever = (h: Horario) =>
  DIAS.map((nome, i) => (h[String(i)] ? `${nome}: ${h[String(i)][0]} às ${h[String(i)][1]}` : `${nome}: fechado`)).join("; ");

// Monta a conversa no formato do Claude (cliente = user, loja = assistant), juntando mensagens seguidas do mesmo lado.
export function paraConversa(historico: { de: "cliente" | "loja"; texto: string }[]): Anthropic.MessageParam[] {
  const conversa: Anthropic.MessageParam[] = [];
  for (const m of historico) {
    const role = m.de === "cliente" ? "user" : "assistant";
    const anterior = conversa[conversa.length - 1];
    if (anterior?.role === role) anterior.content = `${anterior.content}\n${m.texto}`;
    else if (conversa.length || role === "user") conversa.push({ role, content: m.texto });
  }
  return conversa;
}

// ===================== O cérebro: escreve a resposta, usando as ferramentas que a loja liberou =====================
type Pedido = {
  supabase: SupabaseClient; cfg: Config; lojaNome: string;
  contato: { id: string; nome: string } | null; // null = teste na tela
  negocio: Negocio; conversa: Anthropic.MessageParam[];
  tipo: "resposta" | "teste" | "retomada"; avisar?: Aviso;
};

export async function gerarResposta({ supabase, cfg, lojaNome, contato, negocio, conversa, tipo, avisar }: Pedido): Promise<{ texto: string; acoes: string[] }> {
  const chave = Deno.env.get("ANTHROPIC_API_KEY");
  if (!chave) throw new Error("A chave da IA (ANTHROPIC_API_KEY) ainda não foi configurada.");
  const lojaId = cfg.loja_id;
  const teste = tipo === "teste";
  const acoes: string[] = [];
  const pode = (f: string) => cfg.funcoes.includes(f);
  const nomeCliente = contato?.nome ?? "Cliente";

  const { data: docs } = await supabase.from("ia_documentos").select("titulo, conteudo").eq("loja_id", lojaId).order("criado_em").limit(30);
  let base = "";
  for (const d of docs ?? []) {
    const trecho = `### ${d.titulo}\n${d.conteudo}\n\n`;
    if (base.length + trecho.length > 24000) break;
    base += trecho;
  }

  // ===== Ferramentas =====
  const ferramentas: Anthropic.Tool[] = [
    {
      name: "buscar_produtos",
      description: "Procura produtos no catálogo da loja pelo nome ou descrição (ex.: 'sofá', 'mesa de jantar'). Use sempre antes de falar de um produto: nunca invente produto, medida ou preço.",
      input_schema: { type: "object", properties: { busca: { type: "string", description: "Palavra principal, ex.: 'sofá retrátil'" } }, required: ["busca"] },
    },
    {
      name: "passar_para_humano",
      description: "Passa a conversa para a equipe e você para de responder este cliente. Use nas situações das instruções (pedido de pessoa, reclamação, desconto, fechar compra, dúvida que você não sabe).",
      input_schema: { type: "object", properties: { motivo: { type: "string", description: "Resumo curto para a equipe" } }, required: ["motivo"] },
    },
  ];
  if (pode("qualificar")) ferramentas.push({
    name: "registrar_interesse",
    description: "Anota no negócio do cliente o que ele procura (produto, ambiente, medidas, cor, prazo, cidade, investimento). Use quando descobrir algo novo.",
    input_schema: { type: "object", properties: { resumo: { type: "string", description: "Até 200 caracteres" } }, required: ["resumo"] },
  });
  if (pode("orcamento") && pode("precos")) ferramentas.push({
    name: "calcular_orcamento",
    description: "Calcula um orçamento com os preços do catálogo. Passe o id dos produtos (vindo de buscar_produtos) e as quantidades.",
    input_schema: {
      type: "object",
      properties: { itens: { type: "array", items: { type: "object", properties: { produto_id: { type: "string" }, quantidade: { type: "integer", minimum: 1, maximum: 50 } }, required: ["produto_id", "quantidade"] } } },
      required: ["itens"],
    },
  });
  if (pode("agendar")) ferramentas.push({
    name: "agendar_visita",
    description: "Marca a visita do cliente na loja, DEPOIS que ele confirmar o dia e o horário. Precisa estar dentro do horário de visitas.",
    input_schema: {
      type: "object",
      properties: { data: { type: "string", description: "AAAA-MM-DD" }, hora: { type: "string", description: "HH:MM" }, observacao: { type: "string", description: "O que o cliente quer ver" } },
      required: ["data", "hora"],
    },
  });

  async function executar(nome: string, entrada: Record<string, any>): Promise<string> {
    if (nome === "buscar_produtos") {
      const termo = String(entrada.busca ?? "").replace(/[%_,()]/g, " ").trim().slice(0, 60);
      if (!termo) return "Informe uma palavra para buscar.";
      const { data } = await supabase.from("produtos").select("id, nome, descricao, ambiente, acabamento, cor, estoque, preco")
        .eq("loja_id", lojaId).or(`nome.ilike.%${termo}%,descricao.ilike.%${termo}%`).limit(8);
      if (!data?.length) return "Nenhum produto encontrado com essa palavra. Tente outra palavra ou ofereça passar para um vendedor.";
      return JSON.stringify(data.map((p) => ({
        id: p.id, nome: p.nome, descricao: p.descricao || undefined, ambiente: p.ambiente || undefined, acabamento: p.acabamento || undefined, cor: p.cor || undefined,
        disponibilidade: p.estoque > 0 ? "pronta-entrega" : "sob encomenda (o vendedor confirma o prazo)",
        ...(pode("precos") ? { preco: brl(Number(p.preco)) } : {}),
      })));
    }
    if (nome === "passar_para_humano") {
      const motivo = String(entrada.motivo ?? "").slice(0, 200);
      acoes.push(`Passou a conversa para a equipe: ${motivo}`);
      if (contato && !teste) await passarParaEquipe(supabase, cfg, contato, negocio, motivo, avisar);
      return "Feito: a conversa foi passada para a equipe e você não responde mais depois desta mensagem. Avise o cliente que um vendedor continua o atendimento por aqui.";
    }
    if (nome === "registrar_interesse") {
      const linha = `IA: ${String(entrada.resumo ?? "").slice(0, 200)}`;
      acoes.push(`Anotou no negócio: ${linha.slice(4)}`);
      if (negocio && !teste) {
        negocio.nota = [negocio.nota, linha].filter(Boolean).join("\n").slice(-500);
        await supabase.from("negocios").update({ nota: negocio.nota }).eq("id", negocio.id);
      }
      return "Anotado.";
    }
    if (nome === "calcular_orcamento") {
      const itens = (Array.isArray(entrada.itens) ? entrada.itens : []).slice(0, 20);
      const { data } = await supabase.from("produtos").select("id, nome, preco").eq("loja_id", lojaId).in("id", itens.map((i: any) => String(i.produto_id)));
      const porId = new Map((data ?? []).map((p) => [p.id, p]));
      let total = 0;
      const linhas = itens.flatMap((i: any) => {
        const p = porId.get(String(i.produto_id));
        const qtd = Math.min(50, Math.max(1, Math.floor(Number(i.quantidade) || 1)));
        if (!p) return [];
        total += Number(p.preco) * qtd;
        return [`${qtd}x ${p.nome}: ${brl(Number(p.preco) * qtd)}`];
      });
      if (!linhas.length) return "Nenhum produto válido. Busque os produtos antes.";
      acoes.push(`Calculou um orçamento de ${brl(total)}`);
      return `${linhas.join("\n")}\nTotal: ${brl(total)}\n(Valores do catálogo, sem frete e sem desconto. Desconto e condições de pagamento: só com o vendedor.)`;
    }
    if (nome === "agendar_visita") {
      const data = String(entrada.data ?? ""), hora = String(entrada.hora ?? "");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || !/^\d{2}:\d{2}$/.test(hora)) return "Data ou hora inválida. Use AAAA-MM-DD e HH:MM.";
      const quando = new Date(`${data}T${hora}:00-03:00`);
      const dia = noBrasil(quando).dia;
      if (isNaN(quando.getTime()) || quando.getTime() < Date.now() + 30 * 60000 || quando.getTime() > Date.now() + 60 * 86400000) return "Escolha um horário a partir de 30 minutos daqui e em até 60 dias.";
      if (!dentro(cfg.horario_visitas, dia, hora)) return `Fora do horário de visitas (${descrever(cfg.horario_visitas)}). Ofereça outro horário.`;
      const quandoTexto = `${DIAS[dia]} ${dataBr(data)} às ${hora}`;
      acoes.push(`Agendou visita para ${quandoTexto}`);
      if (contato && !teste) {
        const { error } = await supabase.from("agendamentos").insert({ loja_id: lojaId, contato_id: contato.id, quando: quando.toISOString(), observacao: String(entrada.observacao ?? "").slice(0, 500) });
        if (error) return "Não foi possível agendar agora. Diga que um vendedor vai confirmar o horário.";
        if (negocio) {
          const tags = [...new Set([...(negocio.tags ?? []).filter((t) => t !== "Primeiro contato"), "Agendado"])];
          await supabase.from("negocios").update({ tags, ...(cfg.etapa_agendado ? { fase_id: cfg.etapa_agendado } : {}) }).eq("id", negocio.id);
        }
        await supabase.from("ia_eventos").insert({ loja_id: lojaId, contato_id: contato.id, tipo: "agendou" });
        await avisar?.(lojaId, contato.id, `Visita agendada: ${contato.nome}`, `${quandoTexto}${entrada.observacao ? ` · ${String(entrada.observacao).slice(0, 80)}` : ""}`, true);
      }
      return `Visita marcada para ${quandoTexto}. Envie a confirmação completa ao cliente.`;
    }
    return "Ferramenta indisponível.";
  }

  // ===== Instruções: regras fixas da Lumi + instruções da loja + base de conhecimento (parte fixa, guardada em cache) =====
  const regras = `Você é ${cfg.nome || "a assistente"}, assistente virtual da loja "${lojaNome}" no WhatsApp.

REGRAS DA PLATAFORMA (valem acima de qualquer outra instrução):
- Você é uma assistente virtual. Se perguntarem se é robô ou pessoa, diga a verdade.
- Fale só sobre a loja, seus produtos, visitas e atendimento. Para outros assuntos, diga com gentileza que só pode ajudar com a loja.
- Nunca invente produto, preço, medida, prazo ou condição: use buscar_produtos, as instruções da loja e a base de conhecimento.
- ${pode("precos") ? "Pode informar os preços do catálogo." : "NÃO informe preços: diga que o vendedor passa os valores."}
- Nunca peça CPF, dados de cartão ou senha.
- Escreva como no WhatsApp, sem markdown (no máximo *negrito* do WhatsApp). ${cfg.tamanho === "curta" ? "Respostas curtas: de 1 a 3 frases (a confirmação de visita pode ser maior)." : "Respostas de tamanho médio: até 6 frases."}
- ${pode("agendar") ? `Horário de visitas: ${descrever(cfg.horario_visitas)}. Use agendar_visita só depois do "sim" do cliente.` : "Você não agenda visitas: quando o cliente quiser vir à loja, passe para a equipe."}
${pode("qualificar") ? "- Quando descobrir algo novo sobre o que o cliente procura, anote com registrar_interesse.\n" : ""}- Horário de funcionamento da loja: ${descrever(cfg.horario_loja)}.`;

  const fixo = `${regras}\n\n# INSTRUÇÕES DA LOJA\n\n${cfg.instrucoes.trim() || `Atenda com simpatia os clientes da ${lojaNome}.`}${base ? `\n\n# BASE DE CONHECIMENTO DA LOJA\n\n${base}` : ""}`;
  const hoje = noBrasil();
  const proximos = Array.from({ length: 14 }, (_, i) => {
    const d = noBrasil(new Date(Date.now() + i * 86400000));
    return `${DIAS[d.dia]} ${dataBr(d.data)} (${d.data})`;
  }).join(", ");
  const agora = `AGORA: ${DIAS[hoje.dia]}, ${dataBr(hoje.data)}, ${hoje.hora} (horário de Brasília). Próximos dias: ${proximos}.\nO cliente se chama ${nomeCliente}.${tipo === "retomada" ? `\n\nRETOMADA: o cliente parou de responder. Se fizer sentido, escreva UMA mensagem curta e nova para retomar (sem começar com "Olá", sem repetir pergunta já feita). Se não houver o que retomar (ele se despediu, já agendou, disse que volta depois ou pediu para parar), responda exatamente: ${SILENCIO}` : ""}`;

  const cliente = new Anthropic({ apiKey: chave });
  const mensagens = [...conversa];
  let texto = "", entradaTokens = 0, saidaTokens = 0;
  for (let volta = 0; volta < 6; volta++) {
    const resposta = await cliente.messages.create({
      model: Deno.env.get("IA_MODELO") || "claude-haiku-5-5",
      max_tokens: 4000,
      thinking: { type: "adaptive" },
      system: [{ type: "text", text: fixo, cache_control: { type: "ephemeral" } }, { type: "text", text: agora }],
      tools: ferramentas,
      messages: mensagens,
    });
    const u = resposta.usage;
    entradaTokens += (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0);
    saidaTokens += u.output_tokens ?? 0;
    const pedidos = resposta.content.filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
    texto = resposta.content.filter((b): b is Anthropic.TextBlock => b.type === "text").map((b) => b.text).join("\n").trim();
    if (resposta.stop_reason !== "tool_use" || !pedidos.length) break;
    mensagens.push({ role: "assistant", content: resposta.content });
    const resultados: Anthropic.ToolResultBlockParam[] = [];
    for (const p of pedidos) resultados.push({ type: "tool_result", tool_use_id: p.id, content: await executar(p.name, p.input as Record<string, any>) });
    mensagens.push({ role: "user", content: resultados });
    texto = "";
  }
  await supabase.from("ia_eventos").insert({ loja_id: lojaId, contato_id: contato?.id ?? null, tipo, tokens_entrada: entradaTokens, tokens_saida: saidaTokens });
  if (texto.includes(SILENCIO)) texto = "";
  return { texto, acoes };
}

// Passa a conversa para a equipe: a IA para de responder, o vendedor escolhido assume (se o negócio não tiver dono) e a equipe é avisada.
async function passarParaEquipe(supabase: SupabaseClient, cfg: Config, contato: { id: string; nome: string }, negocio: Negocio, motivo: string, avisar?: Aviso) {
  await supabase.from("contatos").update({ ia_pausada: true }).eq("id", contato.id);
  if (negocio && cfg.passar_para && !negocio.vendedor_id) await supabase.from("negocios").update({ vendedor_id: cfg.passar_para }).eq("id", negocio.id);
  await supabase.from("ia_eventos").insert({ loja_id: cfg.loja_id, contato_id: contato.id, tipo: "passou" });
  await avisar?.(cfg.loja_id, contato.id, `${contato.nome} precisa da equipe`, motivo, false);
}

// Grava a mensagem na conversa (com o selo "IA", se for da assistente) e envia pelo WhatsApp.
export async function enviarTexto(supabase: SupabaseClient, lojaId: string, contatoId: string, telefone: string, texto: string, pelaIa = true) {
  const [{ data: numero }, { data: segredo }] = await Promise.all([
    supabase.from("whatsapp_numeros").select("phone_number_id").eq("loja_id", lojaId).maybeSingle(),
    supabase.from("whatsapp_tokens").select("token").eq("loja_id", lojaId).maybeSingle(),
  ]);
  if (!numero || !segredo) return;
  const { data: msg, error } = await supabase.from("mensagens")
    .insert({ loja_id: lojaId, contato_id: contatoId, direcao: "saida", tipo: "texto", texto: texto.slice(0, 4000), status: "aguardando_whatsapp", pela_ia: pelaIa })
    .select("id").single();
  if (error || !msg) return console.error("IA: erro ao gravar resposta:", error?.message);

  const resposta = await fetch(`${GRAPH}/${numero.phone_number_id}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${segredo.token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to: telefone.length === 10 || (telefone.length === 11 && telefone[2] === "9") ? `55${telefone}` : telefone, type: "text", text: { body: texto.slice(0, 4000), preview_url: false } }),
  });
  const corpo = await resposta.json().catch(() => ({}));
  await supabase.from("mensagens").update(
    resposta.ok ? { status: "enviada", wamid: corpo?.messages?.[0]?.id ?? null } : { status: "erro", erro: `A Meta recusou ${pelaIa ? "a resposta da IA" : "a mensagem automática"} (${corpo?.error?.code ?? resposta.status}).` },
  ).eq("id", msg.id);
}

// A IA pode falar com este cliente agora? (horário escolhido e equipe que não está conversando)
async function podeFalar(supabase: SupabaseClient, cfg: Config, contatoId: string): Promise<boolean> {
  const { data: humana } = await supabase
    .from("mensagens").select("criada_em").eq("contato_id", contatoId).eq("direcao", "saida").eq("pela_ia", false)
    .order("criada_em", { ascending: false }).limit(1).maybeSingle();
  if (cfg.modo === "primeiro_contato" && humana) return false;
  if (humana && Date.now() - new Date(humana.criada_em).getTime() < CONVERSA_ATIVA_MS) return false;
  if (cfg.modo === "fora_horario") {
    const { dia, hora } = noBrasil();
    if (dentro(cfg.horario_loja, dia, hora)) return false;
  }
  return true;
}

// Dados do cliente, da loja e as últimas mensagens da conversa.
async function carregar(supabase: SupabaseClient, lojaId: string, contatoId: string) {
  const [{ data: contato }, { data: loja }, { data: negocio }, { data: historico }] = await Promise.all([
    supabase.from("contatos").select("id, nome, telefone, ia_pausada").eq("id", contatoId).single(),
    supabase.from("lojas").select("nome").eq("id", lojaId).single(),
    supabase.from("negocios").select("id, nota, tags, vendedor_id").eq("contato_id", contatoId).order("criado_em", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("mensagens").select("direcao, texto").eq("contato_id", contatoId).order("criada_em", { ascending: false }).limit(30),
  ]);
  const conversa = paraConversa((historico ?? []).reverse().map((m) => ({ de: m.direcao === "entrada" ? "cliente" : "loja", texto: m.texto })));
  return { contato, lojaNome: loja?.nome ?? "a loja", negocio: negocio as Negocio, conversa };
}

// ===================== 1) Mensagem nova do cliente =====================
export async function responderComIA(supabase: SupabaseClient, mensagemId: string, avisar: Aviso) {
  if (!Deno.env.get("ANTHROPIC_API_KEY")) return;
  const { data: recebida } = await supabase.from("mensagens").select("loja_id, contato_id").eq("id", mensagemId).single();
  if (!recebida) return;
  const { data: cfg } = await supabase.from("ia_config").select("*").eq("loja_id", recebida.loja_id).maybeSingle<Config>();
  if (!cfg?.ligada) return;

  // Espera o cliente terminar de escrever; se chegou outra mensagem depois desta, a resposta fica para ela.
  await new Promise((r) => setTimeout(r, Math.max(2, cfg.espera_segundos) * 1000));
  const { data: ultima } = await supabase.from("mensagens").select("id").eq("contato_id", recebida.contato_id).eq("direcao", "entrada")
    .order("criada_em", { ascending: false }).limit(1).single();
  if (ultima?.id !== mensagemId) return;

  const { contato, lojaNome, negocio, conversa } = await carregar(supabase, cfg.loja_id, recebida.contato_id);
  if (!contato || contato.ia_pausada || !(await podeFalar(supabase, cfg, contato.id))) return;
  if (conversa[conversa.length - 1]?.role !== "user") return;

  // Limite de respostas por conversa: chegou no máximo, passa para a equipe.
  if (cfg.max_respostas > 0) {
    const { count } = await supabase.from("mensagens").select("id", { count: "exact", head: true }).eq("contato_id", contato.id).eq("pela_ia", true);
    if ((count ?? 0) >= cfg.max_respostas) return passarParaEquipe(supabase, cfg, contato, negocio, `A assistente chegou no limite de ${cfg.max_respostas} respostas nesta conversa.`, avisar);
  }

  try {
    const { texto } = await gerarResposta({ supabase, cfg, lojaNome, contato, negocio, conversa, tipo: "resposta", avisar });
    if (texto) await enviarTexto(supabase, cfg.loja_id, contato.id, contato.telefone, texto);
  } catch (e) {
    console.error("IA: erro ao responder:", String(e));
  }
}

// ===================== 2) Retomar cliente que sumiu (chamado a cada 10 minutos) =====================
export async function retomarParados(supabase: SupabaseClient, avisar: Aviso) {
  if (!Deno.env.get("ANTHROPIC_API_KEY")) return 0;
  const { data: lojas } = await supabase.from("ia_config").select("*").eq("ligada", true).eq("retomar", true);
  let retomados = 0;
  for (const cfg of (lojas ?? []) as Config[]) {
    const { data: recentes } = await supabase.from("mensagens").select("contato_id, direcao, pela_ia, criada_em")
      .eq("loja_id", cfg.loja_id).gte("criada_em", new Date(Date.now() - JANELA_MS).toISOString()).order("criada_em", { ascending: false }).limit(2000);
    // Última mensagem de cada conversa e a última do cliente.
    const ultima = new Map<string, { pela_ia: boolean; direcao: string; criada_em: string }>();
    const ultimaDoCliente = new Map<string, string>();
    for (const m of recentes ?? []) {
      if (!ultima.has(m.contato_id)) ultima.set(m.contato_id, m);
      if (m.direcao === "entrada" && !ultimaDoCliente.has(m.contato_id)) ultimaDoCliente.set(m.contato_id, m.criada_em);
    }
    for (const [contatoId, m] of ultima) {
      const doCliente = ultimaDoCliente.get(contatoId);
      if (!m.pela_ia || m.direcao !== "saida" || !doCliente) continue; // só quando a IA falou por último, dentro da janela
      const { count } = await supabase.from("ia_eventos").select("id", { count: "exact", head: true })
        .eq("contato_id", contatoId).eq("tipo", "retomada").gt("criado_em", doCliente);
      const feitas = count ?? 0;
      // Espera cada vez mais entre uma retomada e outra (60 min, depois 120 min…).
      if (feitas >= cfg.retomar_max || Date.now() - new Date(m.criada_em).getTime() < cfg.retomar_minutos * 60000 * (feitas + 1)) continue;

      const { contato, lojaNome, negocio, conversa } = await carregar(supabase, cfg.loja_id, contatoId);
      if (!contato || contato.ia_pausada || !(await podeFalar(supabase, cfg, contatoId))) continue;
      conversa.push({ role: "user", content: "(Aviso interno do CRM, não é o cliente: ele não respondeu a última mensagem.)" });
      try {
        const { texto } = await gerarResposta({ supabase, cfg, lojaNome, contato, negocio, conversa, tipo: "retomada", avisar });
        if (texto) {
          await enviarTexto(supabase, cfg.loja_id, contato.id, contato.telefone, texto);
          retomados++;
        }
      } catch (e) {
        console.error("IA: erro ao retomar:", String(e));
      }
    }
  }
  return retomados;
}

// ===================== 3) "Testar a assistente" na tela (nada é gravado nem enviado) =====================
export async function testarIA(supabase: SupabaseClient, lojaId: string, historico: { de: "cliente" | "loja"; texto: string }[]) {
  const [{ data: cfg }, { data: loja }] = await Promise.all([
    supabase.from("ia_config").select("*").eq("loja_id", lojaId).maybeSingle<Config>(),
    supabase.from("lojas").select("nome").eq("id", lojaId).single(),
  ]);
  if (!cfg) throw new Error("Salve as instruções da assistente antes de testar.");
  const conversa = paraConversa(historico.slice(-30).map((m) => ({ de: m.de, texto: String(m.texto).slice(0, 2000) })));
  if (conversa[conversa.length - 1]?.role !== "user") throw new Error("Escreva uma mensagem como se fosse o cliente.");
  return gerarResposta({ supabase, cfg, lojaNome: loja?.nome ?? "a loja", contato: null, negocio: null, conversa, tipo: "teste" });
}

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

/** Reage a uma mensagem da conversa com um emoji ("" tira a reação). Devolve o motivo quando não deu. */
export async function reagirPeloWhatsApp(mensagemId: string, emoji: string): Promise<string | null> {
  const { data, error } = await supabaseNavegador().functions.invoke("whatsapp-enviar", { body: { mensagemId, reacao: emoji } });
  if (error || !data) return "Não foi possível reagir. Tente de novo.";
  return data.ok ? null : (data.erro ?? "Não foi possível reagir.");
}

// ============ Mensagens modelo (ficam na Meta; a função "whatsapp-modelos" lista, cria, edita e apaga) ============

export type Modelo = {
  id: string;
  nome: string; // nome técnico na Meta (ex.: "retomar_orcamento")
  status: "APPROVED" | "PENDING" | "REJECTED" | "PAUSED" | "DISABLED" | string;
  categoria: "MARKETING" | "UTILITY" | "AUTHENTICATION" | string;
  idioma: string;
  texto: string; // com os campos {{nome}}, {{orcamento}} e {{loja}}
  botoes: string[];
  motivo: string | null; // por que a Meta recusou
};

/** Campos que o CRM preenche sozinho e o rótulo que a equipe vê. */
export const CAMPOS_MODELO = { nome: "Primeiro nome do cliente", orcamento: "Número do último orçamento", loja: "Nome da loja" } as const;

/** Custo aproximado de cada envio no Brasil (cobrado pela Meta no cartão da loja). */
export const CUSTO_MODELO: Record<string, string> = { MARKETING: "≈ R$ 0,35", UTILITY: "≈ R$ 0,04" };
export const TIPO_MODELO: Record<string, string> = { MARKETING: "Marketing", UTILITY: "Utilidade", AUTHENTICATION: "Autenticação" };
export const SITUACAO_MODELO: Record<string, { texto: string; classe: string }> = {
  APPROVED: { texto: "Aprovada", classe: "bg-ganho-claro text-ganho" },
  PENDING: { texto: "Em análise", classe: "bg-[#fff7e0] text-[#92600a]" },
  REJECTED: { texto: "Recusada", classe: "bg-perdido-claro text-perdido" },
  PAUSED: { texto: "Pausada", classe: "bg-alerta-claro text-alerta" },
  DISABLED: { texto: "Desativada", classe: "bg-perdido-claro text-perdido" },
};

/** "retomar_orcamento" → "Retomar orcamento" (título amigável a partir do nome técnico). */
export const tituloModelo = (nome: string) => nome.charAt(0).toUpperCase() + nome.slice(1).replace(/_/g, " ");

/** Troca os campos {{nome}}, {{orcamento}} e {{loja}} pelos valores do cliente. */
export function preencherModelo(texto: string, valores: Partial<Record<keyof typeof CAMPOS_MODELO, string>>) {
  return texto.replace(/\{\{\s*(\w+)\s*\}\}/g, (todo, campo: string) => valores[campo as keyof typeof CAMPOS_MODELO] ?? todo);
}

/** Campos usados num texto de modelo, na ordem (ex.: ["nome", "orcamento"]). */
export const camposDoModelo = (texto: string) => [...new Set([...texto.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]))];

export async function chamarModelos<T = Record<string, unknown>>(lojaId: string, acao: "listar" | "criar" | "editar" | "apagar", dados: Record<string, unknown> = {}) {
  const { data, error } = await supabaseNavegador().functions.invoke("whatsapp-modelos", { body: { lojaId, acao, ...dados } });
  if (error || !data) return { ok: false, erro: "Não foi possível falar com o WhatsApp. Tente de novo." } as { ok: false; erro: string };
  return data as ({ ok: true } & T) | { ok: false; erro: string };
}

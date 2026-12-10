import type { SupabaseClient } from "@supabase/supabase-js";
import type { ContatoConversa } from "./Conversas";

// Como ler um contato da conversa no banco (com o negócio e a última mensagem), usado na carga da página
// e quando chega mensagem de um cliente novo (a lista se atualiza sozinha, sem F5).
export const CAMPOS_CONTATO =
  "id, nome, nome_whatsapp, telefone, origem, agencia, observacao, ia_pausada, arquivada_em, criado_em, " +
  "negocios(id, fase_id, valor, vendedor_id, tags, ultima_resposta, criado_em), " +
  "mensagens(texto, direcao, criada_em)";

// Conversas carregadas por vez (a loja pode ter milhares de contatos vindos do WhatsApp).
export const CONVERSAS_POR_VEZ = 300;

// Contatos com conversa, da mais recente para a mais antiga (sem conversa ficam de fora: aparecem só na busca).
export function consultaConversas(supabase: SupabaseClient, lojaId: string) {
  return supabase
    .from("contatos")
    .select(CAMPOS_CONTATO)
    .eq("loja_id", lojaId)
    .not("ultima_mensagem_em", "is", null)
    .order("ultima_mensagem_em", { ascending: false, nullsFirst: false }) // igual ao índice do banco
    .order("id")
    .order("criada_em", { referencedTable: "mensagens", ascending: false })
    .limit(1, { referencedTable: "mensagens" });
}

// Busca em todos os contatos da loja (com ou sem conversa): só números procura no telefone; com letras, no nome.
export function buscaContatos(supabase: SupabaseClient, lojaId: string, termo: string) {
  let q = supabase
    .from("contatos")
    .select(CAMPOS_CONTATO)
    .eq("loja_id", lojaId)
    .order("criada_em", { referencedTable: "mensagens", ascending: false })
    .limit(1, { referencedTable: "mensagens" });
  const t = termo.trim();
  const digitos = t.replace(/\D/g, "");
  if (digitos && digitos.length === t.replace(/[\s()+\-.]/g, "").length) q = q.like("telefone", `%${digitos}%`);
  else q = q.ilike("nome", `%${t.replace(/[%_\\]/g, (c) => `\\${c}`)}%`);
  return q.limit(50);
}

// shortcut: o tipo dos dados embutidos não é inferido pelo cliente sem os tipos gerados do banco.
type Linha = {
  id: string; nome: string; nome_whatsapp: string | null; telefone: string; origem: string | null; agencia: string | null; observacao: string; ia_pausada: boolean; arquivada_em: string | null; criado_em: string;
  negocios: { id: string; fase_id: string; valor: number | null; vendedor_id: string | null; tags: string[]; ultima_resposta: string; criado_em: string }[];
  mensagens: { texto: string; direcao: string; criada_em: string }[];
};

export function paraContato(linha: unknown): ContatoConversa {
  const c = linha as Linha;
  // O negócio mais recente do contato é o que aparece na ficha ao lado da conversa.
  const n = [...c.negocios].sort((a, b) => b.criado_em.localeCompare(a.criado_em))[0];
  const ultima = c.mensagens[0];
  return {
    id: c.id,
    nome: c.nome,
    nomeWhatsapp: c.nome_whatsapp,
    telefone: c.telefone,
    origem: c.origem,
    agencia: c.agencia,
    observacao: c.observacao,
    iaPausada: !!c.ia_pausada,
    arquivadaEm: c.arquivada_em,
    criadoEm: c.criado_em,
    ultima: ultima ? { texto: ultima.texto, direcao: ultima.direcao, criadaEm: ultima.criada_em } : null,
    naoLidas: 0, // preenchido à parte (contagem das mensagens do cliente ainda não abertas)
    negocio: n
      ? { id: n.id, faseId: n.fase_id, valor: n.valor == null ? null : Number(n.valor), vendedorId: n.vendedor_id, tags: n.tags ?? [], ultimaResposta: n.ultima_resposta }
      : null,
  };
}

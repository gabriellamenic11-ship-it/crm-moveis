import type { ContatoConversa } from "./Conversas";

// Como ler um contato da conversa no banco (com o negócio e a última mensagem), usado na carga da página
// e quando chega mensagem de um cliente novo (a lista se atualiza sozinha, sem F5).
export const CAMPOS_CONTATO =
  "id, nome, nome_whatsapp, telefone, origem, agencia, observacao, ia_pausada, arquivada_em, criado_em, " +
  "negocios(id, fase_id, valor, vendedor_id, tags, ultima_resposta, criado_em), " +
  "mensagens(texto, direcao, criada_em)";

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

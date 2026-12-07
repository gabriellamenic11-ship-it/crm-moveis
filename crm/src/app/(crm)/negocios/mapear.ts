import type { Negocio } from "@/lib/tipos";

// Como ler um negócio do banco, usado na carga do quadro e quando chega mensagem de cliente
// (negócio novo entra em "Primeiro contato" e a última resposta se atualiza, sem F5).
export const CAMPOS_NEGOCIO = "id, contato_id, valor, nota, tags, fase_id, vendedor_id, ultima_resposta, criado_em, contato:contatos(nome, telefone, origem)";

type Linha = {
  id: string; contato_id: string; valor: number | null; nota: string; tags: string[] | null; fase_id: string; vendedor_id: string | null;
  ultima_resposta: string; criado_em: string; contato: unknown;
};

export function paraNegocio(linha: unknown, nomeVendedor: Map<string, string>): Negocio {
  const n = linha as Linha;
  const contato = n.contato as { nome: string; telefone: string; origem: string | null };
  return {
    id: n.id,
    contatoId: n.contato_id,
    cliente: contato.nome,
    telefone: contato.telefone,
    origem: contato.origem,
    valor: n.valor == null ? null : Number(n.valor),
    faseId: n.fase_id,
    nota: n.nota,
    tags: n.tags ?? [],
    vendedorId: n.vendedor_id,
    vendedor: n.vendedor_id ? (nomeVendedor.get(n.vendedor_id) ?? null) : null,
    entrada: n.criado_em,
    ultimaResposta: n.ultima_resposta,
  };
}

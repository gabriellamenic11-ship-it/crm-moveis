// Tipos e constantes do orçamento, usados no servidor e nas telas (sem acesso ao banco aqui).

export type FormaPagamento = "pix" | "cartao" | "boleto" | "dinheiro";

export const FORMAS_PAGAMENTO: Record<FormaPagamento, string> = {
  pix: "Pix",
  cartao: "Cartão de crédito",
  boleto: "Boleto",
  dinheiro: "Dinheiro",
};

export type ItemOrcamento = {
  chave: string; // identificador só da tela (itens novos ainda não têm id no banco)
  produtoId: string | null;
  descricao: string;
  sku: string | null;
  foto?: string | null; // caminho da foto do produto no Storage (só para mostrar no PDF)
  detalhes?: string | null; // descrição do produto no Catálogo (só para mostrar no PDF)
  acabamento?: string | null;
  cor?: string | null;
  fornecedor?: string | null; // só para a equipe: nunca vai para o PDF nem para o texto do cliente
  quantidade: number;
  precoUnit: number;
  descontoPct: number;
};

export type Orcamento = {
  id: string;
  numero: number;
  negocioId: string | null;
  clienteNome: string;
  clienteTelefone: string | null;
  contatoId: string | null; // conversa do cliente no CRM, para onde o orçamento é enviado
  arquiteto: string;
  empresaId: string | null;
  formasPagamento: FormaPagamento[]; // uma ou mais opções para o cliente escolher
  parcelas: number;
  validade: string; // AAAA-MM-DD
  descontoGeralPct: number;
  frete: number;
  prazoEntrega: string; // "" = não informado
  brinde: string; // "" = sem brinde
  status: "rascunho" | "enviado";
  enviadoEm: string | null;
  criadoEm: string;
  itens: ItemOrcamento[];
};

export type EmpresaOrcamento = { id: string; razaoSocial: string; cnpj: string };

/** Detalhes do item que o cliente vê: descrição, acabamento e cor do Catálogo. */
export const detalhesDoItem = (i: Pick<ItemOrcamento, "detalhes" | "acabamento" | "cor">) =>
  [i.detalhes?.trim(), i.acabamento?.trim() && `Acabamento: ${i.acabamento.trim()}`, i.cor?.trim() && `Cor: ${i.cor.trim()}`].filter(Boolean) as string[];

/** Formas de pagamento por extenso, com o parcelamento no cartão (ex.: "Pix · Cartão de crédito em até 10x de R$ 150,00"). */
export function textoPagamento(formas: FormaPagamento[], parcelas: number, valorParcela: string) {
  return formas
    .map((f) => (f === "cartao" && parcelas > 1 ? `${FORMAS_PAGAMENTO[f]} em até ${parcelas}x de ${valorParcela}` : FORMAS_PAGAMENTO[f]))
    .join(" · ");
}

export const numeroOrcamento = (n: number) => `#${String(n).padStart(4, "0")}`;

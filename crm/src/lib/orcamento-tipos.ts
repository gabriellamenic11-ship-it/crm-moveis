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
  formaPagamento: FormaPagamento;
  parcelas: number;
  validade: string; // AAAA-MM-DD
  descontoGeralPct: number;
  frete: number;
  status: "rascunho" | "enviado";
  enviadoEm: string | null;
  criadoEm: string;
  itens: ItemOrcamento[];
};

export type EmpresaOrcamento = { id: string; razaoSocial: string; cnpj: string };

export const numeroOrcamento = (n: number) => `#${String(n).padStart(4, "0")}`;

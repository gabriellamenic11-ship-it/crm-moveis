// Formatos dos dados usados nas telas (convertidos do banco nas páginas do servidor).

export type Fase = {
  id: string;
  nome: string;
  alertaDias: number | null; // dias sem resposta até o lead contar como "parado"
  tipo: "aberta" | "vendido" | "perdido";
};

export type Negocio = {
  id: string;
  cliente: string;
  telefone: string; // só dígitos
  origem: string | null;
  valor: number | null;
  faseId: string;
  nota: string;
  andamento: string | null;
  vendedorId: string | null;
  vendedor: string | null;
  entrada: string; // data ISO
  ultimaResposta: string; // data ISO
};

export type Tag = { id: string; grupo: "andamento" | "origem"; nome: string };

export type Membro = { id: string; nome: string };

export const INTERESSES = { planejado: "Planejado", convencional: "Convencional" } as const;

export type Categoria = { id: string; nome: string };
export type TipoProduto = { id: string; categoriaId: string; nome: string };

/** Endereço público da foto de um produto (pasta "fotos-produtos" do Supabase). */
export const urlFoto = (caminho: string) =>
  `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/fotos-produtos/${caminho}`;

export const AMBIENTES =["Sala", "Quarto", "Cozinha", "Banheiro", "Escritório", "Área externa"] as const;

// Contato usado para escolher a quem enviar um catálogo ou orçamento.
export type ContatoSimples = { id: string; nome: string; telefone: string };

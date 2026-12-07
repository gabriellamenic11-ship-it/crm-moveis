// Formatos dos dados usados nas telas (convertidos do banco nas páginas do servidor).

export type Fase = {
  id: string;
  nome: string;
  alertaDias: number | null; // dias sem resposta até o lead contar como "parado"
  tipo: "aberta" | "vendido" | "perdido";
};

export type Negocio = {
  id: string;
  contatoId: string;
  cliente: string;
  telefone: string; // só dígitos
  origem: string | null;
  valor: number | null;
  faseId: string;
  nota: string;
  tags: string[];
  vendedorId: string | null;
  vendedor: string | null;
  entrada: string; // data ISO
  ultimaResposta: string; // data ISO
};

export type Tag = { id: string; grupo: "andamento" | "origem" | "agencia"; nome: string; cor: CorTag };

// Cores que a loja pode escolher para cada tag (fundo claro + texto forte).
export const CORES_TAG = {
  azul: "bg-[#e3edf9] text-[#1F5AA6]",
  verde: "bg-[#e3f4ea] text-[#1e7a46]",
  laranja: "bg-[#fdeedd] text-[#b45309]",
  vermelho: "bg-[#fde4e4] text-[#b42318]",
  roxo: "bg-[#eee7fb] text-[#6b3fc4]",
  rosa: "bg-[#fbe5f0] text-[#b4236e]",
  amarelo: "bg-[#fbf3cf] text-[#8a6100]",
  cinza: "bg-[#eef1f5] text-[#5b6675]",
} as const;
// Cor de uma tag: uma das cores prontas ou qualquer cor pelo código ("#8e44ad").
export type CorTag = keyof typeof CORES_TAG | `#${string}`;

/** Cor de uma tag pelo nome (tag apagada ou desconhecida fica cinza). */
export const corDaTag = (tags: Tag[], nome: string): CorTag =>
  tags.find((t) => t.grupo === "andamento" && t.nome === nome)?.cor ?? "cinza";

/** Classe (cores prontas) ou estilo (cor pelo código: fundo clarinho e texto na própria cor, escurecida se for clara). */
export function estiloDaCor(cor: CorTag): { className: string; style?: { backgroundColor: string; color: string } } {
  if (!cor.startsWith("#")) return { className: CORES_TAG[cor as keyof typeof CORES_TAG] ?? CORES_TAG.cinza };
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(cor.slice(i, i + 2), 16));
  const clara = (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6;
  const texto = clara ? `rgb(${[r, g, b].map((c) => Math.round(c * 0.5)).join(",")})` : cor;
  return { className: "", style: { backgroundColor: `${cor}26`, color: texto } };
}

export type Membro = { id: string; nome: string };


export type Categoria = { id: string; nome: string };
export type TipoProduto = { id: string; categoriaId: string; nome: string };

/** Endereço público da foto de um produto (pasta "fotos-produtos" do Supabase). */
export const urlFoto = (caminho: string) =>
  `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/fotos-produtos/${caminho}`;

export const AMBIENTES =["Sala", "Quarto", "Cozinha", "Banheiro", "Escritório", "Área externa"] as const;

// Contato usado para escolher a quem enviar um catálogo ou orçamento.
export type ContatoSimples = { id: string; nome: string; telefone: string };

// Arquivos aceitos em "Catálogos de fornecedores" (até 50 MB): PDF, imagens e documentos do Office.
export const ARQUIVOS_CATALOGO: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};

/** Extensão de um arquivo em minúsculas ("Catalogo.PDF" → "pdf"). */
export const extensao = (nome: string) => nome.split(".").pop()?.toLowerCase() ?? "";

// Papéis na equipe. Gerente tem as mesmas permissões do dono (só não mexe em donos).
export type Papel = "dono" | "gerente" | "vendedor";
export const NOME_PAPEL: Record<Papel, string> = { dono: "Dono", gerente: "Gerente", vendedor: "Vendedor" };

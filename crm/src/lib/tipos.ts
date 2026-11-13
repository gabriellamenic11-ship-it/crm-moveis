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

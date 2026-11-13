// Formatos dos dados usados nas telas (convertidos do banco em (crm)/negocios/page.tsx).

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
  vendedor: string | null;
  entrada: string; // data ISO
  ultimaResposta: string; // data ISO
};

export const ORIGENS = ["Meta", "Google", "Site", "Indicação"] as const;

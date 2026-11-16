import type { Ficha } from "@/lib/instrucoes-ia";
import type { Horario } from "./ui";

// Configuração da Assistente IA como a tela usa (tabela ia_config).
export type ConfigIA = {
  ligada: boolean;
  modo: "sempre" | "fora_horario" | "primeiro_contato";
  funcoes: string[];
  horario_loja: Horario;
  horario_visitas: Horario;
  nome: string;
  ficha: Ficha;
  instrucoes: string;
  modo_instrucoes: "ficha" | "livre";
  tamanho: "curta" | "media";
  espera_segundos: number;
  max_respostas: number;
  passar_para: string | null;
  etapa_agendado: string | null;
  retomar: boolean;
  retomar_minutos: number;
  retomar_max: number;
};

export type Visita = {
  id: string; quando: string; observacao: string; situacao: "marcada" | "compareceu" | "faltou" | "cancelada";
  contato: { id: string; nome: string; telefone: string } | null;
};
export type Documento = { id: string; titulo: string; conteudo: string };
export type Evento = { tipo: "resposta" | "teste" | "retomada" | "passou" | "agendou"; contato_id: string | null; tokens_entrada: number; tokens_saida: number; criado_em: string };

// O que cada seção precisa para editar a configuração.
export type PropsSecao = { cfg: ConfigIA; mudar: (parte: Partial<ConfigIA>) => void; souDono: boolean };

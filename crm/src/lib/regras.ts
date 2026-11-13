// Regras do negócio, sem dependência de tela — testadas em regras.test.ts.

export type Fase = {
  id: string;
  nome: string;
  // Dias sem resposta até o lead contar como "parado". null = sem alerta.
  alertaDias: number | null;
};

// Fases aprovadas em 2026-11-12. Na etapa 3 passam a vir do banco (aba Funil, editável por loja).
export const FASES: Fase[] = [
  { id: "primeiro-contato", nome: "Primeiro contato", alertaDias: 1 },
  { id: "em-contato", nome: "Em contato", alertaDias: 5 },
  { id: "proposta-enviada", nome: "Proposta enviada", alertaDias: 3 },
  { id: "em-negociacao", nome: "Em negociação", alertaDias: 3 },
  { id: "follow-up", nome: "Follow-up", alertaDias: 2 },
  { id: "vendido", nome: "Vendido", alertaDias: null },
  { id: "perdido", nome: "Perdido", alertaDias: null },
];

const UM_DIA = 24 * 60 * 60 * 1000;

/** Dias de calendário entre `data` e `hoje` (ignora o horário). */
export function diasDesde(data: Date, hoje: Date = new Date()): number {
  const inicio = new Date(data.getFullYear(), data.getMonth(), data.getDate());
  const fim = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  return Math.round((fim.getTime() - inicio.getTime()) / UM_DIA);
}

/** O lead está parado quando passou o prazo de alerta da fase sem resposta do cliente. */
export function estaParado(faseId: string, ultimaResposta: Date, hoje: Date = new Date()): boolean {
  const limite = FASES.find((f) => f.id === faseId)?.alertaDias;
  return limite != null && diasDesde(ultimaResposta, hoje) >= limite;
}

const semAcento = (texto: string) => texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const soDigitos = (texto: string) => texto.replace(/\D/g, "");

/**
 * Busca de cliente: por nome (sem diferenciar maiúsculas e acentos) ou por telefone.
 * No telefone vale qualquer formato: "98742-1180", "11987421180" ou "(11) 98742".
 */
export function combinaBusca(cliente: { nome: string; telefone: string }, termo: string): boolean {
  const t = termo.trim();
  if (!t) return true;
  const digitos = soDigitos(t);
  if (digitos && digitos.length === t.replace(/[\s()+\-.]/g, "").length) {
    return soDigitos(cliente.telefone).includes(digitos);
  }
  return semAcento(cliente.nome).includes(semAcento(t));
}

export function textoDias(dias: number): string {
  return dias === 1 ? "1 dia" : `${dias} dias`;
}

const real = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function formatarReal(valor: number): string {
  return real.format(valor);
}

export function formatarData(data: Date): string {
  return data.toLocaleDateString("pt-BR");
}

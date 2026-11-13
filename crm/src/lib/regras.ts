// Regras do negócio, sem dependência de tela — testadas em regras.test.ts.

const UM_DIA = 24 * 60 * 60 * 1000;

/** Dias de calendário entre `data` e `hoje` (ignora o horário). */
export function diasDesde(data: Date, hoje: Date = new Date()): number {
  const inicio = new Date(data.getFullYear(), data.getMonth(), data.getDate());
  const fim = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  return Math.round((fim.getTime() - inicio.getTime()) / UM_DIA);
}

/**
 * O lead está parado quando passou o prazo de alerta da fase sem resposta do cliente.
 * `alertaDias` vem da fase (aba Funil); null = fase sem alerta (Vendido, Perdido).
 */
export function estaParado(alertaDias: number | null, ultimaResposta: Date, hoje: Date = new Date()): boolean {
  return alertaDias != null && diasDesde(ultimaResposta, hoje) >= alertaDias;
}

const semAcento = (texto: string) => texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
export const soDigitos = (texto: string) => texto.replace(/\D/g, "");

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

/** Telefone válido para o banco: só dígitos, com DDD (10 ou 11) e DDI opcional (até 13). */
export function telefoneValido(telefone: string): boolean {
  return /^[0-9]{10,13}$/.test(soDigitos(telefone));
}

/** "11987421180" → "(11) 98742-1180". Formatos desconhecidos voltam como vieram. */
export function formatarTelefone(digitos: string): string {
  const m = digitos.match(/^(\d{2})(\d{4,5})(\d{4})$/);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : digitos;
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

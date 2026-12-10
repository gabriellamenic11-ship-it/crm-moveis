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
  // Celular brasileiro tem 9 depois do DDD; 11 dígitos sem esse 9 é número de fora (ex.: Espanha +34 641…).
  if (digitos.length === 11 && digitos[2] !== "9") return `+${digitos}`;
  if (digitos.length >= 12 && !digitos.startsWith("55")) return `+${digitos}`;
  const m = digitos.match(/^(\d{2})(\d{4,5})(\d{4})$/);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : digitos;
}

// ============ Orçamento ============

const centavos = (valor: number) => Math.round(valor * 100) / 100;

export type ItemCalculo = { quantidade: number; precoUnit: number; descontoPct: number };

/**
 * Totais do orçamento. Desconto sempre em %: primeiro o de cada item, depois o desconto geral
 * sobre o que sobrou; o frete/montagem entra no fim, sem desconto. Valores arredondados em centavos.
 */
export function calcularOrcamento(itens: ItemCalculo[], descontoGeralPct: number, frete: number, parcelas = 1) {
  const subtotal = centavos(itens.reduce((s, i) => s + i.quantidade * i.precoUnit, 0));
  const descontoItens = centavos(itens.reduce((s, i) => s + i.quantidade * i.precoUnit * (i.descontoPct / 100), 0));
  const descontoGeral = centavos((subtotal - descontoItens) * (descontoGeralPct / 100));
  const total = centavos(subtotal - descontoItens - descontoGeral + frete);
  return { subtotal, descontoItens, descontoGeral, total, parcela: centavos(total / Math.max(1, parcelas)) };
}

/**
 * Desconto total de um item em %, contando preço baixado, desconto do item e desconto geral somados.
 * Igual à função do banco (desconto_total_item), que é quem garante o limite do vendedor.
 * Ex.: catálogo 1.000, vendido a 900 com 5% no item e 5% geral → 18,8%.
 */
export function descontoTotalItem(precoCatalogo: number | null, precoUnit: number, descontoPct: number, descontoGeralPct: number): number {
  const referencia = precoCatalogo && precoCatalogo > 0 ? precoCatalogo : precoUnit;
  if (referencia <= 0) return descontoGeralPct;
  return (1 - (precoUnit / referencia) * (1 - descontoPct / 100) * (1 - descontoGeralPct / 100)) * 100;
}

/**
 * Maior desconto (em %) que ainda cabe no limite do vendedor, para travar o campo enquanto ele digita.
 * `outros` = o que já reduz o preço daquele item além do desconto que está sendo editado
 * (preço abaixo do catálogo e o outro desconto, geral ou do item). Mesma conta de descontoTotalItem.
 */
export function descontoMaximo(limitePct: number, precoCatalogo: number | null, precoUnit: number, outroDescontoPct: number): number {
  const referencia = precoCatalogo && precoCatalogo > 0 ? precoCatalogo : precoUnit;
  const resta = referencia > 0 ? (precoUnit / referencia) * (1 - outroDescontoPct / 100) : 1;
  if (resta <= 0) return 0;
  const max = (1 - (1 - limitePct / 100) / resta) * 100;
  return Math.max(0, Math.min(100, Math.floor(max * 100 + 1e-6) / 100));
}

/** CNPJ válido: 14 dígitos com os dois dígitos verificadores corretos. */
export function cnpjValido(cnpj: string): boolean {
  const d = soDigitos(cnpj);
  if (!/^\d{14}$/.test(d) || /^(\d)\1{13}$/.test(d)) return false;
  const digito = (base: string) => {
    const pesos = base.length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const resto = [...base].reduce((s, c, i) => s + Number(c) * pesos[i], 0) % 11;
    return resto < 2 ? 0 : 11 - resto;
  };
  const d1 = digito(d.slice(0, 12));
  const d2 = digito(d.slice(0, 12) + d1);
  return d.endsWith(`${d1}${d2}`);
}

/** "12345678000195" → "12.345.678/0001-95" */
export function formatarCnpj(digitos: string): string {
  const m = digitos.match(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/);
  return m ? `${m[1]}.${m[2]}.${m[3]}/${m[4]}-${m[5]}` : digitos;
}

export function textoDias(dias: number): string {
  return dias === 1 ? "1 dia" : `${dias} dias`;
}

const real = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function formatarReal(valor: number): string {
  return real.format(valor);
}

// Valor digitado do jeito brasileiro ("1.500,90", "1500,9", "R$ 2.000") ou com ponto ("1500.90") → número.
// Vazio → null. Texto que não é valor → NaN.
export function lerValor(texto: string): number | null {
  let t = texto.replace(/R\$|\s/g, "");
  if (!t) return null;
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  else if (!/^\d+\.\d{1,2}$/.test(t)) t = t.replace(/\./g, ""); // "1.500" = mil e quinhentos
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
}

// Número → texto para editar no campo de valor ("1.500,90").
export const valorParaCampo = (valor: number | null) =>
  valor == null ? "" : valor.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function formatarData(data: Date): string {
  return data.toLocaleDateString("pt-BR");
}

/**
 * Janela de 24 h do WhatsApp: tempo que ainda resta para mandar texto livre, contado da última mensagem do CLIENTE.
 * Devolve "h e min" restantes, ou null quando a janela está fechada (ou o cliente nunca escreveu).
 */
export function janelaWhatsApp(ultimaDoCliente: Date | null, agora = new Date()): string | null {
  if (!ultimaDoCliente) return null;
  const restante = ultimaDoCliente.getTime() + 24 * 60 * 60 * 1000 - agora.getTime();
  if (restante <= 0) return null;
  const minutos = Math.floor(restante / 60000);
  return `${Math.floor(minutos / 60)} h ${String(minutos % 60).padStart(2, "0")} min`;
}

/** Iniciais do nome para o avatar ("Ana Souza" → "AS"). Conta emoji como uma letra só (não quebra em "�"). */
export function iniciais(nome: string): string {
  return nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => Array.from(p)[0].toUpperCase()).join("");
}

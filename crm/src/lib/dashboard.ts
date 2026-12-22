// Contas do Dashboard, sem dependência de tela — testadas em dashboard.test.ts.
import { diasDesde, estaParado } from "./regras.ts";

export type NegocioDash = {
  id: string;
  valor: number | null;
  faseId: string;
  vendedorId: string | null;
  criadoEm: Date;
  faseDesde: Date; // quando entrou na fase atual (para saber quando foi vendido)
  ultimaResposta: Date;
  origem: string | null;
  agencia: string | null;
  cliente: string;
  contatoId: string;
};

export type FaseDash = { id: string; nome: string; tipo: "aberta" | "vendido" | "perdido"; alertaDias: number | null };

export type Periodo = { inicio: Date; fim: Date }; // fim exclusivo

const dentro = (d: Date, p: Periodo) => d >= p.inicio && d < p.fim;
const soma = (lista: NegocioDash[]) => lista.reduce((s, n) => s + (n.valor ?? 0), 0);

/** Período do mês de uma data (do dia 1 até o dia 1 do mês seguinte). */
export function periodoDoMes(ano: number, mes: number): Periodo {
  return { inicio: new Date(ano, mes - 1, 1), fim: new Date(ano, mes, 1) };
}

const FUSO_BR = 3 * 3600_000; // Brasília é UTC-3 (sem horário de verão desde 2019)
const dataBR = (ano: number, mes0: number, dia: number) => new Date(Date.UTC(ano, mes0, dia) + FUSO_BR); // meia-noite em Brasília

export type PeriodoDashboard = { periodo: Periodo; anterior: Periodo; no: string; comparado: string };

/**
 * Período escolhido no Dashboard, sempre no horário de Brasília (o servidor roda em outro fuso).
 * `escolha`: "hoje", "ontem", "semana" (segunda a domingo) ou um mês "AAAA-MM"; qualquer outra coisa = mês atual.
 */
export function periodoDashboard(escolha: string, agora = new Date()): PeriodoDashboard {
  const br = new Date(agora.getTime() - FUSO_BR);
  const [a, m, d] = [br.getUTCFullYear(), br.getUTCMonth(), br.getUTCDate()];
  const dia = (n: number): Periodo => ({ inicio: dataBR(a, m, d + n), fim: dataBR(a, m, d + n + 1) });
  if (escolha === "hoje") return { periodo: dia(0), anterior: dia(-1), no: "hoje", comparado: "ontem" };
  if (escolha === "ontem") return { periodo: dia(-1), anterior: dia(-2), no: "ontem", comparado: "anteontem" };
  if (escolha === "semana") {
    const seg = d - ((br.getUTCDay() + 6) % 7);
    return {
      periodo: { inicio: dataBR(a, m, seg), fim: dataBR(a, m, seg + 7) },
      anterior: { inicio: dataBR(a, m, seg - 7), fim: dataBR(a, m, seg) },
      no: "nesta semana",
      comparado: "semana anterior",
    };
  }
  const r = /^(\d{4})-(\d{2})$/.exec(escolha);
  const [ano, mes0] = r ? [Number(r[1]), Number(r[2]) - 1] : [a, m];
  return {
    periodo: { inicio: dataBR(ano, mes0, 1), fim: dataBR(ano, mes0 + 1, 1) },
    anterior: { inicio: dataBR(ano, mes0 - 1, 1), fim: dataBR(ano, mes0, 1) },
    no: "no mês",
    comparado: "mês anterior",
  };
}

/** Período por extenso, para completar "vendas …": "de hoje", "de ontem", "desta semana" ou "de dezembro de 2026". */
export function nomeDoPeriodo(escolha: string, agora = new Date()) {
  if (escolha === "hoje" || escolha === "ontem") return `de ${escolha}`;
  if (escolha === "semana") return "desta semana";
  const { inicio } = periodoDashboard(escolha, agora).periodo;
  return `de ${inicio.toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "America/Sao_Paulo" })}`;
}

/** Mês atual em Brasília, como "AAAA-MM". */
export function mesAtualBR(agora = new Date(), voltar = 0) {
  const br = new Date(agora.getTime() - FUSO_BR);
  const d = new Date(Date.UTC(br.getUTCFullYear(), br.getUTCMonth() - voltar, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export const ORIGENS_DE_ANUNCIO = ["Meta", "Google"];

export function resumoDashboard(negocios: NegocioDash[], fases: FaseDash[], orcamentosEnviados: number, periodo: Periodo, anterior: Periodo, hoje = new Date()) {
  const tipoDe = new Map(fases.map((f) => [f.id, f.tipo]));
  const vendidosEm = (p: Periodo) => negocios.filter((n) => tipoDe.get(n.faseId) === "vendido" && dentro(n.faseDesde, p));

  const vendidos = vendidosEm(periodo);
  const vendasMes = soma(vendidos);
  const vendasAnterior = soma(vendidosEm(anterior));
  const leadsNovos = negocios.filter((n) => dentro(n.criadoEm, periodo));
  const deAnuncio = leadsNovos.filter((n) => n.origem && ORIGENS_DE_ANUNCIO.includes(n.origem)).length;

  const alertaDe = new Map(fases.map((f) => [f.id, f.alertaDias]));
  const parados = negocios
    .filter((n) => estaParado(alertaDe.get(n.faseId) ?? null, n.ultimaResposta, hoje))
    .map((n) => ({ ...n, dias: diasDesde(n.ultimaResposta, hoje) }))
    .sort((a, b) => b.dias - a.dias);

  const porVendedor = new Map<string | null, { vendas: number; valor: number }>();
  for (const n of vendidos) {
    const atual = porVendedor.get(n.vendedorId) ?? { vendas: 0, valor: 0 };
    porVendedor.set(n.vendedorId, { vendas: atual.vendas + 1, valor: atual.valor + (n.valor ?? 0) });
  }

  // Por agência: leads que chegaram no período e vendas fechadas no período ("null" = sem agência).
  const porAgencia = new Map<string | null, { leads: number; vendas: number; valor: number }>();
  const daAgencia = (a: string | null) => porAgencia.get(a) ?? { leads: 0, vendas: 0, valor: 0 };
  for (const n of leadsNovos) porAgencia.set(n.agencia, { ...daAgencia(n.agencia), leads: daAgencia(n.agencia).leads + 1 });
  for (const n of vendidos) {
    const a = daAgencia(n.agencia);
    porAgencia.set(n.agencia, { ...a, vendas: a.vendas + 1, valor: a.valor + (n.valor ?? 0) });
  }

  return {
    vendasMes,
    vendasQuantidade: vendidos.length,
    vendas: [...vendidos].sort((a, b) => b.faseDesde.getTime() - a.faseDesde.getTime()), // a mais recente primeiro
    // Variação contra o mês anterior em %; null quando o mês anterior não teve vendas (não dá para comparar).
    variacao: vendasAnterior > 0 ? Math.round(((vendasMes - vendasAnterior) / vendasAnterior) * 100) : null,
    leadsNovos: leadsNovos.length,
    pctAnuncio: leadsNovos.length ? Math.round((deAnuncio / leadsNovos.length) * 100) : null,
    // Taxa de fechamento: vendas do período ÷ orçamentos enviados no período.
    taxaFechamento: orcamentosEnviados ? Math.round((vendidos.length / orcamentosEnviados) * 100) : null,
    parados,
    valorEmRisco: soma(parados),
    funil: fases.map((f) => ({ ...f, quantidade: negocios.filter((n) => n.faseId === f.id).length })),
    agencias: [...porAgencia.entries()].map(([agencia, v]) => ({ agencia, ...v })).sort((a, b) => b.valor - a.valor || b.leads - a.leads),
    equipe: [...porVendedor.entries()].map(([vendedorId, v]) => ({ vendedorId, ...v })).sort((a, b) => b.valor - a.valor),
  };
}

/** Período de um dia (00h até 00h do dia seguinte). */
export function periodoDoDia(d: Date): Periodo {
  const inicio = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return { inicio, fim: new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + 1) };
}

/** Período da semana de uma data, de segunda a domingo. */
export function periodoDaSemana(d: Date): Periodo {
  const voltar = (d.getDay() + 6) % 7; // segunda = 0
  const inicio = new Date(d.getFullYear(), d.getMonth(), d.getDate() - voltar);
  return { inicio, fim: new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + 7) };
}

export type LinhaRelatorio = { vendedorId: string | null; leads: number; vendas: number; valor: number; conversao: number | null };

/**
 * Relatório da equipe no período: leads atendidos (negócios que chegaram para o vendedor), vendas fechadas
 * (entraram em "Vendido" no período), valor vendido e conversão (vendas ÷ leads, em %).
 */
export function relatorioEquipe(negocios: Pick<NegocioDash, "valor" | "faseId" | "vendedorId" | "criadoEm" | "faseDesde">[], fases: FaseDash[], periodo: Periodo): LinhaRelatorio[] {
  const vendido = new Set(fases.filter((f) => f.tipo === "vendido").map((f) => f.id));
  const linhas = new Map<string | null, LinhaRelatorio>();
  const linha = (id: string | null) => linhas.get(id) ?? { vendedorId: id, leads: 0, vendas: 0, valor: 0, conversao: null };
  for (const n of negocios) {
    if (dentro(n.criadoEm, periodo)) linhas.set(n.vendedorId, { ...linha(n.vendedorId), leads: linha(n.vendedorId).leads + 1 });
    if (vendido.has(n.faseId) && dentro(n.faseDesde, periodo)) {
      const l = linha(n.vendedorId);
      linhas.set(n.vendedorId, { ...l, vendas: l.vendas + 1, valor: l.valor + (n.valor ?? 0) });
    }
  }
  return [...linhas.values()]
    .map((l) => ({ ...l, conversao: l.leads ? Math.round((l.vendas / l.leads) * 100) : null }))
    .sort((a, b) => b.valor - a.valor || b.leads - a.leads);
}

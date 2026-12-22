// Rodar com: npm.cmd --prefix crm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { mesAtualBR, nomeDoPeriodo, periodoDashboard, periodoDoMes, resumoDashboard, type FaseDash, type NegocioDash } from "./dashboard.ts";

const fases: FaseDash[] = [
  { id: "f1", nome: "Primeiro contato", tipo: "aberta", alertaDias: 1 },
  { id: "f3", nome: "Proposta enviada", tipo: "aberta", alertaDias: 3 },
  { id: "fv", nome: "Vendido", tipo: "vendido", alertaDias: null },
  { id: "fp", nome: "Perdido", tipo: "perdido", alertaDias: null },
];
const hoje = new Date(2026, 10, 14, 10); // 14/11/2026
const nov = periodoDoMes(2026, 11);
const out = periodoDoMes(2026, 10);

const negocio = (p: Partial<NegocioDash>): NegocioDash => ({
  id: Math.random().toString(),
  valor: null,
  faseId: "f1",
  vendedorId: "ana",
  criadoEm: new Date(2026, 10, 2),
  faseDesde: new Date(2026, 10, 2),
  ultimaResposta: hoje,
  origem: null,
  agencia: null,
  cliente: "Cliente",
  contatoId: "c",
  ...p,
});

const lista = [
  negocio({ faseId: "fv", valor: 10000, faseDesde: new Date(2026, 10, 5), vendedorId: "ana", origem: "Meta" }), // venda em nov
  negocio({ faseId: "fv", valor: 5000, faseDesde: new Date(2026, 10, 20), vendedorId: "bia", origem: "Google" }), // venda em nov
  negocio({ faseId: "fv", valor: 8000, faseDesde: new Date(2026, 9, 10), criadoEm: new Date(2026, 9, 1) }), // venda em out
  negocio({ faseId: "f3", valor: 3000, ultimaResposta: new Date(2026, 10, 8), origem: "Indicação" }), // parado há 6 dias
  negocio({ faseId: "fp", valor: 9999, ultimaResposta: new Date(2026, 0, 1) }), // perdido nunca fica parado
];

test("vendas do mês contam pela data em que o negócio entrou em Vendido", () => {
  const r = resumoDashboard(lista, fases, 4, nov, out, hoje);
  assert.equal(r.vendasMes, 15000);
  assert.equal(r.vendasQuantidade, 2);
  assert.equal(r.variacao, 88); // 15.000 contra 8.000 → +87,5% → 88%
  assert.deepEqual(r.vendas.map((v) => v.valor), [5000, 10000]); // lista do "Ver vendas": a mais recente primeiro
});

test("nome do período usado em Negócios (só as vendas)", () => {
  assert.equal(nomeDoPeriodo("hoje"), "de hoje");
  assert.equal(nomeDoPeriodo("semana"), "desta semana");
  assert.equal(nomeDoPeriodo("2026-11"), "de novembro de 2026");
});

test("leads novos do mês e quanto veio de anúncio (Meta e Google)", () => {
  const r = resumoDashboard(lista, fases, 4, nov, out, hoje);
  assert.equal(r.leadsNovos, 4); // o de outubro não conta
  assert.equal(r.pctAnuncio, 50); // 2 de 4
});

test("taxa de fechamento = vendas ÷ orçamentos enviados; sem orçamento enviado não dá para calcular", () => {
  assert.equal(resumoDashboard(lista, fases, 4, nov, out, hoje).taxaFechamento, 50);
  assert.equal(resumoDashboard(lista, fases, 0, nov, out, hoje).taxaFechamento, null);
});

test("parados e valor em risco ignoram Vendido e Perdido", () => {
  const r = resumoDashboard(lista, fases, 4, nov, out, hoje);
  assert.equal(r.parados.length, 1);
  assert.equal(r.parados[0].dias, 6);
  assert.equal(r.valorEmRisco, 3000);
});

test("ranking da equipe pelas vendas do mês, maior valor primeiro", () => {
  const r = resumoDashboard(lista, fases, 4, nov, out, hoje);
  assert.deepEqual(r.equipe, [
    { vendedorId: "ana", vendas: 1, valor: 10000 },
    { vendedorId: "bia", vendas: 1, valor: 5000 },
  ]);
});

test("sem vendas no mês anterior a variação fica vazia (não divide por zero)", () => {
  const r = resumoDashboard([negocio({ faseId: "fv", valor: 100, faseDesde: new Date(2026, 10, 3) })], fases, 1, nov, out, hoje);
  assert.equal(r.variacao, null);
});

test("por agência: leads chegados no mês e vendas fechadas no mês, maior valor primeiro", () => {
  const r = resumoDashboard(
    [
      negocio({ agencia: "Agência A" }), // lead novo de nov
      negocio({ agencia: "Agência A", faseId: "fv", valor: 2000, faseDesde: new Date(2026, 10, 9) }), // lead e venda em nov
      negocio({ agencia: "Agência B", faseId: "fv", valor: 7000, faseDesde: new Date(2026, 10, 3), criadoEm: new Date(2026, 9, 20) }), // lead de out, venda em nov
      negocio({}), // sem agência
    ],
    fases,
    0,
    nov,
    out,
    hoje,
  );
  assert.deepEqual(r.agencias, [
    { agencia: "Agência B", leads: 0, vendas: 1, valor: 7000 },
    { agencia: "Agência A", leads: 2, vendas: 1, valor: 2000 },
    { agencia: null, leads: 1, vendas: 0, valor: 0 },
  ]);
});

test("relatório da equipe: leads, vendas e conversão por vendedor no período", async () => {
  const { relatorioEquipe, periodoDaSemana, periodoDoDia } = await import("./dashboard.ts");
  const semana = periodoDaSemana(new Date(2026, 10, 14)); // sábado 14/11 → semana de 09/11 a 15/11
  assert.deepEqual(semana.inicio, new Date(2026, 10, 9));
  assert.deepEqual(periodoDoDia(new Date(2026, 10, 14, 18)).fim, new Date(2026, 10, 15));
  const lista = [
    negocio({ vendedorId: "ana", criadoEm: new Date(2026, 10, 10) }),
    negocio({ vendedorId: "ana", criadoEm: new Date(2026, 10, 11), faseId: "fv", faseDesde: new Date(2026, 10, 12), valor: 1000 }),
    negocio({ vendedorId: "bia", criadoEm: new Date(2026, 10, 1), faseId: "fv", faseDesde: new Date(2026, 10, 13), valor: 500 }), // lead antigo, venda na semana
    negocio({ vendedorId: "bia", criadoEm: new Date(2026, 10, 20) }), // fora da semana
  ];
  const r = relatorioEquipe(lista, fases, semana);
  assert.deepEqual(r, [
    { vendedorId: "ana", leads: 2, vendas: 1, valor: 1000, conversao: 50 },
    { vendedorId: "bia", leads: 0, vendas: 1, valor: 500, conversao: null },
  ]);
});

test("periodoDashboard usa o horário de Brasília", () => {
  // 10/12/2026 às 01:30 UTC = 09/12 às 22:30 em Brasília: "hoje" ainda é dia 9.
  const agora = new Date("2026-12-10T01:30:00Z");
  const hoje = periodoDashboard("hoje", agora);
  assert.equal(hoje.periodo.inicio.toISOString(), "2026-12-09T03:00:00.000Z");
  assert.equal(hoje.periodo.fim.toISOString(), "2026-12-10T03:00:00.000Z");
  assert.equal(periodoDashboard("ontem", agora).periodo.inicio.toISOString(), "2026-12-08T03:00:00.000Z");
  // 09/12/2026 é quarta: a semana começa na segunda, 07/12.
  assert.equal(periodoDashboard("semana", agora).periodo.inicio.toISOString(), "2026-12-07T03:00:00.000Z");
  const mes = periodoDashboard("2026-11", agora);
  assert.equal(mes.periodo.inicio.toISOString(), "2026-11-01T03:00:00.000Z");
  assert.equal(mes.anterior.inicio.toISOString(), "2026-10-01T03:00:00.000Z");
  assert.equal(periodoDashboard("", agora).periodo.inicio.toISOString(), "2026-12-01T03:00:00.000Z");
  assert.equal(mesAtualBR(new Date("2027-01-01T02:00:00Z")), "2026-12"); // 23h do dia 31 em Brasília
});

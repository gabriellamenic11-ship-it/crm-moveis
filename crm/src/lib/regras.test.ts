// Rodar com: npm.cmd test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  iniciais,
  lerValor,
  valorParaCampo,
  calcularOrcamento,
  cnpjValido,
  descontoTotalItem,
  descontoMaximo,
  formatarCnpj,
  combinaBusca,
  diasDesde,
  estaParado,
  formatarData,
  formatarReal,
  formatarTelefone,
  telefoneValido,
  textoDias,
} from "./regras.ts";

const hoje = new Date(2026, 10, 12, 9, 0); // 12/11/2026, 09:00

test("diasDesde conta dias de calendário, ignorando o horário", () => {
  assert.equal(diasDesde(new Date(2026, 10, 12, 23, 59), hoje), 0);
  assert.equal(diasDesde(new Date(2026, 10, 11, 23, 59), hoje), 1);
  assert.equal(diasDesde(new Date(2026, 9, 30), hoje), 13); // vira o mês
});

test("com alerta de 3 dias, o lead fica parado a partir do 3º dia sem resposta", () => {
  assert.equal(estaParado(3, new Date(2026, 10, 10), hoje), false); // 2 dias
  assert.equal(estaParado(3, new Date(2026, 10, 9), hoje), true); // 3 dias
});

test("fase sem alerta (Vendido, Perdido) nunca fica parada", () => {
  assert.equal(estaParado(null, new Date(2026, 0, 1), hoje), false);
});

test("busca cliente por nome (sem acento) ou por telefone em qualquer formato", () => {
  const lucia = { nome: "Lúcia Bastos", telefone: "11987421180" };
  assert.equal(combinaBusca(lucia, ""), true);
  assert.equal(combinaBusca(lucia, "lucia"), true);
  assert.equal(combinaBusca(lucia, "BAST"), true);
  assert.equal(combinaBusca(lucia, "Carla"), false);
  assert.equal(combinaBusca(lucia, "98742-1180"), true);
  assert.equal(combinaBusca(lucia, "(11) 98742"), true);
  assert.equal(combinaBusca(lucia, "99999"), false);
});

test("valida e formata telefone brasileiro", () => {
  assert.equal(telefoneValido("(11) 98742-1180"), true);
  assert.equal(telefoneValido("1133334444"), true); // fixo
  assert.equal(telefoneValido("98742-1180"), false); // sem DDD
  assert.equal(formatarTelefone("11987421180"), "(11) 98742-1180");
  assert.equal(formatarTelefone("1133334444"), "(11) 3333-4444");
  assert.equal(formatarTelefone("5511987421180"), "5511987421180");
});

test("orçamento: o exemplo aprovado no Paper bate centavo por centavo", () => {
  // Sofá 4.290 com 5% + Rack 1.390 sem desconto + 2 mesas de 690 com 10%, frete 180
  const r = calcularOrcamento(
    [
      { quantidade: 1, precoUnit: 4290, descontoPct: 5 },
      { quantidade: 1, precoUnit: 1390, descontoPct: 0 },
      { quantidade: 2, precoUnit: 690, descontoPct: 10 },
    ],
    0,
    180,
    10,
  );
  assert.deepEqual(r, { subtotal: 7060, descontoItens: 352.5, descontoGeral: 0, total: 6887.5, parcela: 688.75 });
});

test("orçamento: desconto geral em % vale sobre o valor já com desconto dos itens, frete fica de fora", () => {
  const r = calcularOrcamento([{ quantidade: 1, precoUnit: 1000, descontoPct: 10 }], 10, 100);
  assert.equal(r.descontoItens, 100);
  assert.equal(r.descontoGeral, 90); // 10% de 900
  assert.equal(r.total, 910); // 900 - 90 + 100
});

test("orçamento vazio dá zero e não divide por zero", () => {
  assert.deepEqual(calcularOrcamento([], 0, 0, 0), { subtotal: 0, descontoItens: 0, descontoGeral: 0, total: 0, parcela: 0 });
});

test("desconto total do item soma preço baixado, desconto do item e desconto geral", () => {
  const arred = (n: number) => Math.round(n * 10) / 10;
  assert.equal(arred(descontoTotalItem(1000, 1000, 10, 0)), 10);
  assert.equal(arred(descontoTotalItem(1000, 500, 0, 0)), 50); // baixou o preço pela metade
  assert.equal(arred(descontoTotalItem(1000, 900, 5, 5)), 18.8);
  assert.equal(arred(descontoTotalItem(null, 300, 10, 5)), 14.5); // item avulso: compara com o próprio preço
  assert.equal(arred(descontoTotalItem(1000, 1100, 0, 0)), -10); // vendeu acima do catálogo: não é desconto
});

test("valida e formata CNPJ", () => {
  assert.equal(cnpjValido("11.222.333/0001-81"), true);
  assert.equal(cnpjValido("11.222.333/0001-82"), false); // dígito errado
  assert.equal(cnpjValido("11111111111111"), false); // todos iguais
  assert.equal(cnpjValido("1122233300018"), false); // faltando dígito
  assert.equal(formatarCnpj("11222333000181"), "11.222.333/0001-81");
});

test("escreve dia no singular e no plural", () => {
  assert.equal(textoDias(0), "0 dias");
  assert.equal(textoDias(1), "1 dia");
  assert.equal(textoDias(4), "4 dias");
});

test("formata real e data no padrão brasileiro", () => {
  assert.equal(formatarReal(24750).replace(/\s/g, " "), "R$ 24.750,00");
  assert.equal(formatarData(hoje), "12/11/2026");
});

test("janela de 24 h do WhatsApp conta da última mensagem do cliente", async () => {
  const { janelaWhatsApp } = await import("./regras.ts");
  const agora = new Date(2026, 10, 15, 12, 0);
  assert.equal(janelaWhatsApp(null, agora), null); // cliente nunca escreveu
  assert.equal(janelaWhatsApp(new Date(2026, 10, 15, 11, 52), agora), "23 h 52 min");
  assert.equal(janelaWhatsApp(new Date(2026, 10, 14, 12, 1), agora), "0 h 01 min");
  assert.equal(janelaWhatsApp(new Date(2026, 10, 14, 12, 0), agora), null); // fechou
});

test("lerValor aceita vírgula, ponto de milhar e R$", () => {
  assert.equal(lerValor(""), null);
  assert.equal(lerValor("1500,90"), 1500.9);
  assert.equal(lerValor("1.500,90"), 1500.9);
  assert.equal(lerValor("R$ 2.000"), 2000);
  assert.equal(lerValor("1500.90"), 1500.9);
  assert.equal(lerValor("1.500"), 1500);
  assert.equal(lerValor("12.345.678,5"), 12345678.5);
  assert.ok(Number.isNaN(lerValor("abc") as number));
  assert.ok(Number.isNaN(lerValor("1,2,3") as number));
  assert.equal(lerValor(valorParaCampo(1500.9)), 1500.9);
});

test("iniciais: nome comum e nome com emoji", () => {
  assert.equal(iniciais("Ana Souza"), "AS");
  assert.equal(iniciais("Tiago 😎"), "T😎");
  assert.equal(iniciais("π~*🦋"), "Π");
});

test("formatarTelefone: brasileiro e de fora do Brasil", () => {
  assert.equal(formatarTelefone("11987421180"), "(11) 98742-1180");
  assert.equal(formatarTelefone("1132451180"), "(11) 3245-1180");
  assert.equal(formatarTelefone("34641407845"), "+34641407845");
});

test("descontoMaximo trava o desconto no limite do vendedor", () => {
  assert.equal(descontoMaximo(25, 1000, 1000, 0), 25); // sem outro desconto: o próprio limite
  assert.equal(descontoMaximo(25, 1000, 1000, 10), 16.66); // 10% no item: o geral só pode ir até 16,66%
  assert.equal(descontoMaximo(25, 1000, 800, 0), 6.25); // preço já baixado de 1000 para 800
  assert.equal(descontoMaximo(25, 1000, 700, 0), 0); // preço baixado além do limite: nada mais
  assert.ok(descontoTotalItem(1000, 1000, 10, descontoMaximo(25, 1000, 1000, 10)) <= 25);
});

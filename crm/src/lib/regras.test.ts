// Rodar com: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { combinaBusca, diasDesde, estaParado, formatarReal, formatarData, textoDias } from "./regras.ts";

const hoje = new Date(2026, 10, 12, 9, 0); // 12/11/2026, 09:00

test("diasDesde conta dias de calendário, ignorando o horário", () => {
  assert.equal(diasDesde(new Date(2026, 10, 12, 23, 59), hoje), 0);
  assert.equal(diasDesde(new Date(2026, 10, 11, 23, 59), hoje), 1);
  assert.equal(diasDesde(new Date(2026, 9, 30), hoje), 13); // vira o mês
});

test("proposta enviada fica parada a partir de 3 dias sem resposta", () => {
  assert.equal(estaParado("proposta-enviada", new Date(2026, 10, 10), hoje), false); // 2 dias
  assert.equal(estaParado("proposta-enviada", new Date(2026, 10, 9), hoje), true); // 3 dias
});

test("vendido, perdido e fase desconhecida nunca ficam parados", () => {
  const antigo = new Date(2026, 0, 1);
  assert.equal(estaParado("vendido", antigo, hoje), false);
  assert.equal(estaParado("perdido", antigo, hoje), false);
  assert.equal(estaParado("nao-existe", antigo, hoje), false);
});

test("busca cliente por nome (sem acento) ou por telefone em qualquer formato", () => {
  const lucia = { nome: "Lúcia Bastos", telefone: "(11) 98742-1180" };
  assert.equal(combinaBusca(lucia, ""), true);
  assert.equal(combinaBusca(lucia, "lucia"), true);
  assert.equal(combinaBusca(lucia, "BAST"), true);
  assert.equal(combinaBusca(lucia, "Carla"), false);
  assert.equal(combinaBusca(lucia, "98742-1180"), true);
  assert.equal(combinaBusca(lucia, "11987421180"), true);
  assert.equal(combinaBusca(lucia, "(11) 98742"), true);
  assert.equal(combinaBusca(lucia, "99999"), false);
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

// Rodar com: npm.cmd test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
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

test("escreve dia no singular e no plural", () => {
  assert.equal(textoDias(0), "0 dias");
  assert.equal(textoDias(1), "1 dia");
  assert.equal(textoDias(4), "4 dias");
});

test("formata real e data no padrão brasileiro", () => {
  assert.equal(formatarReal(24750).replace(/\s/g, " "), "R$ 24.750,00");
  assert.equal(formatarData(hoje), "12/11/2026");
});

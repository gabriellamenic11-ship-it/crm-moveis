import { test } from "node:test";
import assert from "node:assert/strict";
import { FICHA_PADRAO, camposFaltando, lerFicha, montarInstrucoes } from "./instrucoes-ia.ts";

test("IA: avisa o que falta para atender bem", () => {
  assert.deepEqual(camposFaltando({ nome: "", lojaNome: "Loja", ficha: FICHA_PADRAO, temHorario: false }), ["Nome da assistente", "Endereço", "Horário da loja"]);
  assert.deepEqual(camposFaltando({ nome: "Lia", lojaNome: "Loja", ficha: { ...FICHA_PADRAO, endereco: "Rua A, 1" }, temHorario: true }), []);
});

test("IA: usa o que a loja preencheu e não inventa o que ficou em branco", () => {
  const texto = montarInstrucoes({ nome: "Lia", lojaNome: "Casa Bela", temHorario: true, ficha: { ...FICHA_PADRAO, endereco: "Av. Brasil, 100", garantia: "1 ano" } });
  assert.ok(texto.includes("Av. Brasil, 100"));
  assert.ok(texto.includes("**Garantia:** 1 ano"));
  assert.match(texto, /Formas de pagamento:\*\* não informado/);
  assert.ok(texto.includes("AGENDAR A VISITA"));
});

test("IA: muda o objetivo e as regras conforme a ficha", () => {
  const texto = montarInstrucoes({ nome: "Lia", lojaNome: "Casa Bela", temHorario: true, ficha: { ...FICHA_PADRAO, objetivo: "qualificar", clienteDiretoEquipe: false, emoji: false } });
  assert.ok(texto.includes("PASSAR O CLIENTE PRONTO"));
  assert.ok(!texto.includes("já é cliente"));
  assert.ok(texto.includes("Não use emoji."));
});

test("IA: completa uma ficha antiga com os campos novos", () => {
  const antiga = lerFicha({ sobre: "Loja antiga" });
  assert.equal(antiga.sobre, "Loja antiga");
  assert.equal(antiga.objetivo, "visita");
  assert.deepEqual(lerFicha(null), FICHA_PADRAO);
});


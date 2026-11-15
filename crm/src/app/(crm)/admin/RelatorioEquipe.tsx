"use client";

import { useState } from "react";
import { periodoDaSemana, periodoDoDia, periodoDoMes, relatorioEquipe, type FaseDash, type Periodo } from "@/lib/dashboard";
import { formatarData, formatarReal } from "@/lib/regras";

export type NegocioRelatorio = { valor: number | null; faseId: string; vendedorId: string | null; criadoEm: string; faseDesde: string };

type Tipo = "diario" | "semanal" | "mensal";
const TIPOS: Record<Tipo, string> = { diario: "Diário", semanal: "Semanal", mensal: "Mensal" };

const hojeTexto = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

function periodoDe(tipo: Tipo, dia: string): Periodo {
  const [a, m, d] = dia.split("-").map(Number);
  const data = new Date(a, m - 1, d);
  return tipo === "diario" ? periodoDoDia(data) : tipo === "semanal" ? periodoDaSemana(data) : periodoDoMes(a, m);
}

function textoPeriodo(tipo: Tipo, p: Periodo) {
  if (tipo === "diario") return formatarData(p.inicio);
  if (tipo === "mensal") return p.inicio.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  return `${formatarData(p.inicio)} a ${formatarData(new Date(p.fim.getTime() - 1))}`;
}

// Relatório da equipe (Admin, só o dono): leads atendidos, vendas e conversão de cada vendedor no dia, na semana ou no mês,
// com a planilha do mesmo período para baixar.
export default function RelatorioEquipe({ negocios, fases, pessoas, lojaNome }: {
  negocios: NegocioRelatorio[];
  fases: FaseDash[];
  pessoas: { id: string; nome: string }[];
  lojaNome: string;
}) {
  const [tipo, setTipo] = useState<Tipo>("semanal");
  const [dia, setDia] = useState(hojeTexto);

  const periodo = periodoDe(tipo, dia || hojeTexto());
  const linhas = relatorioEquipe(
    negocios.map((n) => ({ ...n, criadoEm: new Date(n.criadoEm), faseDesde: new Date(n.faseDesde) })),
    fases,
    periodo,
  );
  const nome = (id: string | null) => (id ? (pessoas.find((p) => p.id === id)?.nome ?? "Ex-integrante da equipe") : "Sem responsável");
  const total = linhas.reduce((t, l) => ({ leads: t.leads + l.leads, vendas: t.vendas + l.vendas, valor: t.valor + l.valor }), { leads: 0, vendas: 0, valor: 0 });
  const conversaoTotal = total.leads ? Math.round((total.vendas / total.leads) * 100) : null;
  const pct = (v: number | null) => (v == null ? "—" : `${v}%`);

  // Planilha em CSV (abre no Excel e no Google Planilhas), com ";" e acentos corretos.
  function baixarPlanilha() {
    const celula = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const reais = (v: number) => v.toFixed(2).replace(".", ",");
    const cabecalho = ["Vendedor responsável", "Leads atendidos", "Vendas", "Valor vendido (R$)", "Conversão (%)"];
    const corpo = linhas.map((l) => [nome(l.vendedorId), l.leads, l.vendas, reais(l.valor), l.conversao ?? ""]);
    const rodape = ["Total da loja", total.leads, total.vendas, reais(total.valor), conversaoTotal ?? ""];
    const titulo = [`Relatório ${TIPOS[tipo].toLowerCase()} da equipe · ${lojaNome} · ${textoPeriodo(tipo, periodo)}`];
    const csv = "﻿" + [titulo, [], cabecalho, ...corpo, rodape].map((l) => l.map(celula).join(";")).join("\r\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const inicio = periodo.inicio;
    const data = `${inicio.getFullYear()}-${String(inicio.getMonth() + 1).padStart(2, "0")}${tipo === "mensal" ? "" : `-${String(inicio.getDate()).padStart(2, "0")}`}`;
    link.download = `relatorio-${tipo}-equipe-${data}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  const celula = "px-4 py-2.5";
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-linha bg-white p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-bold">Relatório da equipe</h2>
        <span className="text-xs text-cinza">{textoPeriodo(tipo, periodo)}</span>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <div role="tablist" aria-label="Período do relatório" className="flex rounded-lg border border-linha p-0.5">
          {(Object.keys(TIPOS) as Tipo[]).map((t) => (
            <button key={t} type="button" role="tab" aria-selected={tipo === t} onClick={() => setTipo(t)}
              className={`h-8 rounded-md px-3 text-[13px] font-semibold ${tipo === t ? "bg-azul text-white" : "text-cinza"}`}>
              {TIPOS[t]}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-1.5 text-[13px] text-cinza">
          {tipo === "diario" ? "Dia" : tipo === "semanal" ? "Semana do dia" : "Mês do dia"}
          <input type="date" value={dia} onChange={(e) => setDia(e.target.value)} className="h-9 rounded-lg border border-linha bg-white px-2 text-sm text-texto" />
        </label>
        <button type="button" onClick={baixarPlanilha} className="ml-auto h-9 rounded-lg border-2 border-azul px-3 text-[13px] font-semibold text-azul">
          Baixar planilha
        </button>
      </div>

      <div className="overflow-x-auto rounded-lg border border-linha">
        <table className="w-full text-left text-sm">
          <thead className="bg-fundo text-[11px] font-bold uppercase tracking-wider text-cinza">
            <tr>
              <th className={celula}>Vendedor responsável</th>
              <th className={`${celula} text-right`}>Leads atendidos</th>
              <th className={`${celula} text-right`}>Vendas</th>
              <th className={`${celula} text-right`}>Valor vendido</th>
              <th className={`${celula} text-right`}>Conversão</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((l) => (
              <tr key={l.vendedorId ?? "sem"} className="border-t border-[#f1f3f6]">
                <td className={`${celula} font-semibold`}>{nome(l.vendedorId)}</td>
                <td className={`${celula} text-right`}>{l.leads}</td>
                <td className={`${celula} text-right`}>{l.vendas}</td>
                <td className={`${celula} text-right whitespace-nowrap`}>{formatarReal(l.valor)}</td>
                <td className={`${celula} text-right font-semibold`}>{pct(l.conversao)}</td>
              </tr>
            ))}
            {linhas.length > 0 && (
              <tr className="border-t-2 border-linha bg-fundo font-bold">
                <td className={celula}>Total da loja</td>
                <td className={`${celula} text-right`}>{total.leads}</td>
                <td className={`${celula} text-right`}>{total.vendas}</td>
                <td className={`${celula} text-right whitespace-nowrap`}>{formatarReal(total.valor)}</td>
                <td className={`${celula} text-right`}>{pct(conversaoTotal)}</td>
              </tr>
            )}
          </tbody>
        </table>
        {linhas.length === 0 && <p className="px-4 py-4 text-sm text-cinza">Nenhum lead nem venda neste período.</p>}
      </div>
      <p className="text-xs text-cinza">
        Leads atendidos: negócios que chegaram no período para o vendedor. Vendas: negócios que foram para “Vendido” no período. Conversão: vendas ÷ leads.
      </p>
    </section>
  );
}

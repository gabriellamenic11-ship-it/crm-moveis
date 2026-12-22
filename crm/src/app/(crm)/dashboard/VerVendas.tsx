"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatarReal } from "@/lib/regras";

export type Venda = { id: string; cliente: string; origem: string | null; valor: number | null; dia: string };

const canalDe = (v: Venda) => v.origem ?? "Canal não informado";

// Quanto cada canal vendeu (todas as vendas do período, não só as que cabem na lista), do maior para o menor.
function porCanal(vendas: Venda[]) {
  const canais = new Map<string, { canal: string; vendas: number; valor: number }>();
  for (const v of vendas) {
    const c = canais.get(canalDe(v)) ?? { canal: canalDe(v), vendas: 0, valor: 0 };
    canais.set(c.canal, { ...c, vendas: c.vendas + 1, valor: c.valor + (v.valor ?? 0) });
  }
  return [...canais.values()].sort((a, b) => b.valor - a.valor);
}

const MOSTRAR = 8; // passando disso, o resto se vê no funil

// Botão "Ver vendas" do Dashboard: abre uma caixinha com o total por canal e, abaixo, cliente, canal e valor de cada venda do período.
export default function VerVendas({ vendas, total, titulo, link }: { vendas: Venda[]; total: number; titulo: string; link: string }) {
  const [aberto, setAberto] = useState(false);

  useEffect(() => {
    if (!aberto) return;
    const aoTeclar = (e: KeyboardEvent) => e.key === "Escape" && setAberto(false);
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [aberto]);

  return (
    <>
      <button type="button" onClick={() => setAberto(true)} className="mt-1 self-start rounded-lg border border-ganho bg-ganho-claro px-3 py-1.5 text-xs font-semibold text-ganho transition-colors hover:bg-ganho hover:text-white">
        Ver vendas
      </button>
      {aberto && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/40 p-4" onClick={() => setAberto(false)}>
          <div role="dialog" aria-modal="true" aria-label={titulo} onClick={(e) => e.stopPropagation()} className="flex max-h-[85vh] w-full max-w-md flex-col rounded-xl bg-white shadow-xl">
            <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-3">
              <div>
                <h2 className="text-base font-bold">{titulo}</h2>
                <p className="text-xs text-cinza">
                  {vendas.length} venda{vendas.length === 1 ? "" : "s"} · <strong className="text-ganho">{formatarReal(total)}</strong>
                </p>
              </div>
              <button type="button" autoFocus onClick={() => setAberto(false)} aria-label="Fechar" className="text-2xl leading-none text-cinza">×</button>
            </div>
            <ul aria-label="Vendas por canal" className="flex shrink-0 flex-col gap-1.5 border-b border-linha px-5 pb-4">
              {porCanal(vendas).map((c) => (
                <li key={c.canal} className="flex items-baseline justify-between gap-3 text-[13px]">
                  <span className="min-w-0 truncate font-semibold">
                    {c.canal} <span className="font-normal text-cinza">· {c.vendas} venda{c.vendas === 1 ? "" : "s"}</span>
                  </span>
                  <strong className="shrink-0 text-ganho">{formatarReal(c.valor)}</strong>
                </li>
              ))}
            </ul>
            <ul className="min-h-0 overflow-y-auto px-5">
              {vendas.slice(0, MOSTRAR).map((v) => (
                <li key={v.id} className="flex items-center gap-3 border-b border-linha py-3 last:border-0">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{v.cliente}</p>
                    <p className="truncate text-xs text-cinza">{canalDe(v)} · {v.dia}</p>
                  </div>
                  <span className={`shrink-0 text-sm font-bold ${v.valor == null ? "text-cinza" : "text-ganho"}`}>{v.valor == null ? "sem valor" : formatarReal(v.valor)}</span>
                </li>
              ))}
            </ul>
            <div className="flex items-center justify-between gap-3 border-t border-linha px-5 py-3.5">
              <span className="text-xs text-cinza">{vendas.length > MOSTRAR ? `e mais ${vendas.length - MOSTRAR} venda${vendas.length - MOSTRAR === 1 ? "" : "s"}` : ""}</span>
              <Link href={link} className="shrink-0 rounded-lg bg-azul px-3.5 py-2 text-[13px] font-semibold text-white">Ver no funil →</Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

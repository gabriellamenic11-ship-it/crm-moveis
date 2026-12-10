"use client";

import { useRouter } from "next/navigation";

type Props = { meses: { valor: string; rotulo: string }[]; mes: string; equipe: { id: string; nome: string }[]; vendedor: string };

// Mês e vendedor do Dashboard ficam no endereço da página (?mes=2026-11&vendedor=…).
export default function FiltrosDashboard({ meses, mes, equipe, vendedor }: Props) {
  const router = useRouter();
  const ir = (novoMes: string, novoVendedor: string) => {
    const p = new URLSearchParams();
    if (novoMes !== meses[0]?.valor) p.set("mes", novoMes);
    if (novoVendedor) p.set("vendedor", novoVendedor);
    router.push(`/dashboard${p.size ? `?${p}` : ""}`);
  };
  const estilo = "h-9 rounded-lg border border-linha bg-white px-3 text-[13px] font-semibold";

  return (
    <div className="flex gap-2">
      <select value={mes} onChange={(e) => ir(e.target.value, vendedor)} aria-label="Mês" className={`${estilo} capitalize`}>
        {meses.map((m) => <option key={m.valor} value={m.valor}>{m.rotulo}</option>)}
      </select>
      {/* Vendedor não escolhe: o Dashboard dele mostra só os próprios números (equipe vem vazia). */}
      {equipe.length > 0 && (
        <select value={vendedor} onChange={(e) => ir(mes, e.target.value)} aria-label="Vendedor" className={estilo}>
          <option value="">Toda a equipe</option>
          {equipe.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
        </select>
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import { Erro } from "@/components/Campo";
import { supabaseNavegador } from "@/lib/supabase/navegador";

export type Modo = "manual" | "automatica";

// Como os leads novos do WhatsApp chegam: sem responsável (manual) ou um para cada vendedor, em fila (automática).
// A fila roda no banco (receber_mensagem_whatsapp); aqui o dono ou gerente só escolhe o modo.
export default function DistribuicaoLeads({ inicial, vendedores, proximoId, lojaId, souDono }: {
  inicial: Modo;
  vendedores: { id: string; nome: string }[]; // na ordem da fila
  proximoId: string | null;
  lojaId: string;
  souDono: boolean;
}) {
  const [modo, setModo] = useState(inicial);
  const [erro, setErro] = useState<string | null>(null);
  const [salvo, setSalvo] = useState(false);

  async function escolher(novo: Modo) {
    if (novo === modo) return;
    const antes = modo;
    setModo(novo);
    setErro(null);
    const { data, error } = await supabaseNavegador().from("lojas").update({ distribuicao: novo }).eq("id", lojaId).select("id");
    if (error || !data?.length) {
      setModo(antes);
      return setErro("Não foi possível salvar. Tente de novo.");
    }
    setSalvo(true);
    setTimeout(() => setSalvo(false), 2000);
  }

  const opcoes: { valor: Modo; rotulo: string; ajuda: string }[] = [
    { valor: "manual", rotulo: "Manual", ajuda: "O lead chega sem responsável e a equipe escolhe quem atende." },
    { valor: "automatica", rotulo: "Automática", ajuda: "Cada lead novo vai para um vendedor, em fila: depois do último, volta ao primeiro." },
  ];

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-linha bg-white p-6">
      <div className="flex items-baseline justify-between">
        <h2 className="text-base font-bold">Distribuição de leads</h2>
        {salvo && <span className="text-xs font-semibold text-ganho">✓ Salvo</span>}
      </div>
      <div role="radiogroup" aria-label="Distribuição de leads" className="flex flex-col gap-2">
        {opcoes.map((o) => (
          <button
            key={o.valor}
            type="button"
            role="radio"
            aria-checked={modo === o.valor}
            disabled={!souDono}
            onClick={() => escolher(o.valor)}
            className={`flex items-start gap-3 rounded-lg border p-3 text-left ${modo === o.valor ? "border-azul bg-azul-claro" : "border-linha bg-white"} ${souDono ? "" : "cursor-default"}`}
          >
            <span className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border-2 ${modo === o.valor ? "border-azul" : "border-[#c7d0dc]"}`}>
              {modo === o.valor && <span className="size-2 rounded-full bg-azul" />}
            </span>
            <span className="flex flex-col gap-0.5">
              <span className="text-sm font-semibold">{o.rotulo}</span>
              <span className="text-xs text-cinza">{o.ajuda}</span>
            </span>
          </button>
        ))}
      </div>
      {modo === "automatica" && (
        vendedores.length === 0 ? (
          <p className="rounded-lg bg-alerta-claro p-3 text-xs font-semibold text-alerta">
            A loja ainda não tem vendedores. Até ter, os leads chegam sem responsável.
          </p>
        ) : (
          <div className="flex flex-col gap-1.5 border-t border-linha pt-3">
            <p className="text-xs font-semibold text-cinza">Ordem da fila</p>
            <ol className="flex flex-col gap-1">
              {vendedores.map((v, i) => (
                <li key={v.id} className="flex items-center gap-2 text-[13px]">
                  <span className="w-4 text-right text-cinza">{i + 1}.</span>
                  <span className="flex-1">{v.nome}</span>
                  {v.id === proximoId && <span className="rounded-full bg-azul-claro px-2 py-0.5 text-[11px] font-semibold text-azul">próximo lead</span>}
                </li>
              ))}
            </ol>
            <p className="text-[11px] text-cinza">Vale para os leads novos do WhatsApp. Dono e gerente não entram na fila.</p>
          </div>
        )
      )}
      <Erro texto={erro} />
    </section>
  );
}

"use client";

import { useState } from "react";
import { BotaoPrincipal, Erro } from "@/components/Campo";
import { supabaseNavegador } from "@/lib/supabase/navegador";

// Texto fixo da loja que entra no fim de todo orçamento (texto e PDF). Só dono e gerente mudam; o banco também confere (RLS).
export default function ApresentacaoOrcamento({ inicial, lojaId, souDono }: { inicial: string; lojaId: string; souDono: boolean }) {
  const [texto, setTexto] = useState(inicial);
  const [salvo, setSalvo] = useState(inicial);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [ok, setOk] = useState(false);

  async function salvar() {
    const novo = texto.trim();
    setEnviando(true);
    setErro(null);
    const { data, error } = await supabaseNavegador().from("lojas").update({ apresentacao_orcamento: novo || null }).eq("id", lojaId).select("id");
    setEnviando(false);
    if (error || !data?.length) return setErro("Não foi possível salvar. Tente de novo.");
    setTexto(novo);
    setSalvo(novo);
    setOk(true);
    setTimeout(() => setOk(false), 2500);
  }

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-linha bg-white p-6">
      <h2 className="text-base font-bold">Apresentação no orçamento</h2>
      <p className="text-xs text-cinza">Entra no fim de todo orçamento enviado ao cliente, em texto e em PDF. Deixe vazio para não usar.</p>
      {souDono ? (
        <form action={salvar} className="flex flex-col gap-2.5">
          <textarea
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            maxLength={600}
            rows={4}
            placeholder="Ex.: Linha premium. Há 47 anos entregando qualidade e conforto para a sua casa."
            aria-label="Apresentação no orçamento"
            className="resize-y rounded-lg border border-linha px-3 py-2.5 text-sm outline-azul"
          />
          <BotaoPrincipal disabled={enviando || texto.trim() === salvo}>{enviando ? "Salvando…" : ok ? "✓ Salvo" : "Salvar"}</BotaoPrincipal>
        </form>
      ) : (
        <p className="whitespace-pre-line text-sm">{salvo || "—"}</p>
      )}
      <Erro texto={erro} />
    </section>
  );
}

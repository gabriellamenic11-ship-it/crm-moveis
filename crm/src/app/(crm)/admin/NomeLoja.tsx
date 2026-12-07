"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BotaoPrincipal, Erro } from "@/components/Campo";
import { supabaseNavegador } from "@/lib/supabase/navegador";

// Nome da loja (aparece no menu, nos convites e nos orçamentos). Só dono e gerente mudam; o banco também confere (RLS).
export default function NomeLoja({ nomeInicial, lojaId, souDono }: { nomeInicial: string; lojaId: string; souDono: boolean }) {
  const router = useRouter();
  const [nome, setNome] = useState(nomeInicial);
  const [salvo, setSalvo] = useState(nomeInicial);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [ok, setOk] = useState(false);

  async function salvar() {
    const novo = nome.trim().replace(/\s+/g, " ");
    if (novo.length < 2) return setErro("O nome precisa ter pelo menos 2 letras.");
    setEnviando(true);
    setErro(null);
    const { data, error } = await supabaseNavegador().from("lojas").update({ nome: novo }).eq("id", lojaId).select("id");
    setEnviando(false);
    if (error || !data?.length) return setErro("Não foi possível salvar o nome. Tente de novo.");
    setNome(novo);
    setSalvo(novo);
    setOk(true);
    setTimeout(() => setOk(false), 2500);
    router.refresh(); // o menu e o topo das telas mostram o nome novo
  }

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-linha bg-white p-6">
      <h2 className="text-base font-bold">Nome da loja</h2>
      {souDono ? (
        <form action={salvar} className="flex flex-wrap items-center gap-2.5">
          <input
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            maxLength={120}
            required
            aria-label="Nome da loja"
            className="h-10 min-w-0 flex-1 rounded-lg border border-linha px-3 text-sm"
          />
          <BotaoPrincipal disabled={enviando || nome.trim() === salvo}>{enviando ? "Salvando…" : ok ? "✓ Salvo" : "Salvar"}</BotaoPrincipal>
        </form>
      ) : (
        <p className="text-sm font-semibold">{salvo}</p>
      )}
      <p className="text-xs text-cinza">Aparece no menu, nos convites da equipe e nos orçamentos.{souDono ? "" : " Só o dono ou o gerente podem mudar."}</p>
      <Erro texto={erro} />
    </section>
  );
}

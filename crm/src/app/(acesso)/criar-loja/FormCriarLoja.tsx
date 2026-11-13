"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Campo, { BotaoPrincipal, Erro } from "@/components/Campo";
import { supabaseNavegador } from "@/lib/supabase/navegador";

export default function FormCriarLoja({ nome, loja }: { nome: string; loja: string }) {
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function criar(form: FormData) {
    setEnviando(true);
    setErro(null);
    const { error } = await supabaseNavegador().rpc("criar_loja", {
      p_nome_loja: String(form.get("loja")).trim(),
      p_seu_nome: String(form.get("nome")).trim(),
    });
    setEnviando(false);
    if (error) {
      setErro("Não foi possível criar a loja. Tente de novo.");
      return;
    }
    router.replace("/negocios");
    router.refresh();
  }

  return (
    <form action={criar} className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold tracking-tight">Falta pouco!</h1>
      <p className="text-sm text-cinza">Confira os dados da sua loja para começar a usar o CRM.</p>
      <Campo rotulo="Seu nome" name="nome" defaultValue={nome} required minLength={2} />
      <Campo rotulo="Nome da loja" name="loja" defaultValue={loja} required minLength={2} maxLength={120} />
      <Erro texto={erro} />
      <BotaoPrincipal disabled={enviando}>{enviando ? "Criando…" : "Criar minha loja"}</BotaoPrincipal>
    </form>
  );
}

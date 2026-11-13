"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BotaoPrincipal, Erro } from "@/components/Campo";
import { supabaseNavegador } from "@/lib/supabase/navegador";

const ERROS: Record<string, string> = {
  JA_TEM_LOJA: "Sua conta já faz parte de outra loja. Por enquanto cada conta participa de uma loja só; use outro e-mail.",
  CONVITE_DE_OUTRO_EMAIL: "Este convite é para outro e-mail. Entre com o e-mail convidado.",
  CONVITE_INVALIDO: "Este convite já foi usado ou venceu. Peça um novo link ao dono da loja.",
};

export default function AceitarConvite({ token }: { token: string }) {
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function aceitar() {
    setEnviando(true);
    setErro(null);
    const { error } = await supabaseNavegador().rpc("aceitar_convite", { p_token: token });
    setEnviando(false);
    if (error) {
      const chave = Object.keys(ERROS).find((k) => error.message.includes(k));
      return setErro(chave ? ERROS[chave] : "Não foi possível aceitar o convite. Tente de novo.");
    }
    router.replace("/negocios");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-3">
      <BotaoPrincipal onClick={aceitar} disabled={enviando}>{enviando ? "Entrando na equipe…" : "Aceitar convite"}</BotaoPrincipal>
      <Erro texto={erro} />
    </div>
  );
}

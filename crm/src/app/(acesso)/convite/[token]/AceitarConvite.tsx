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
      return setErro(chave ? ERROS[chave] : "Não foi possível aceitar o convite. Clique em “Sair desta conta” abaixo e entre (ou crie a conta) de novo com o e-mail convidado.");
    }
    router.replace("/negocios");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-3">
      <BotaoPrincipal onClick={aceitar} disabled={enviando}>{enviando ? "Entrando na equipe…" : "Aceitar convite"}</BotaoPrincipal>
      <Erro texto={erro} />
      {/* Sessão antiga no aparelho (ex.: conta apagada e criada de novo) impede aceitar: sair resolve. */}
      <button
        type="button"
        onClick={async () => {
          await supabaseNavegador().auth.signOut();
          router.refresh();
        }}
        className="text-center text-[13px] font-semibold text-azul"
      >
        Sair desta conta
      </button>
    </div>
  );
}

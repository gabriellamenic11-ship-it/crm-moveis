"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { EmailOtpType } from "@supabase/supabase-js";
import { BotaoPrincipal, Erro } from "@/components/Campo";
import { supabaseNavegador } from "@/lib/supabase/navegador";

// Link dos e-mails de login (ex.: "Redefinir sua senha"). O link só é usado quando a pessoa clica em "Continuar":
// antivírus e leitores de e-mail que "visitam" links para checar segurança não gastam o link de uso único.
// Funciona em qualquer navegador (não depende de ter pedido o link no mesmo aparelho).
const TIPOS: EmailOtpType[] = ["recovery", "signup", "email_change", "email", "invite", "magiclink"];

function Confirmar() {
  const router = useRouter();
  const busca = useSearchParams();
  const [erro, setErro] = useState<string | null>(null);
  const [indo, setIndo] = useState(false);
  const tokenHash = busca.get("token_hash") ?? "";
  const tipo = busca.get("type") as EmailOtpType;
  // Só caminhos deste site (nada de mandar para outro endereço).
  const proximo = (busca.get("proximo") ?? "/negocios").startsWith("/") && !(busca.get("proximo") ?? "").startsWith("//") ? (busca.get("proximo") ?? "/negocios") : "/negocios";
  const valido = !!tokenHash && TIPOS.includes(tipo);

  async function continuar() {
    setIndo(true);
    setErro(null);
    const { error } = await supabaseNavegador().auth.verifyOtp({ token_hash: tokenHash, type: tipo });
    if (error) {
      setIndo(false);
      return setErro(tipo === "recovery" ? "Este link já foi usado ou expirou. Peça um link novo." : "Este link já foi usado ou expirou.");
    }
    router.replace(proximo);
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-bold tracking-tight">{tipo === "recovery" ? "Redefinir sua senha" : "Confirmar e continuar"}</h1>
        {valido ? (
          <>
            <p className="text-sm text-cinza">Clique em continuar para seguir com segurança.</p>
            <Erro texto={erro} />
            <BotaoPrincipal type="button" onClick={continuar} disabled={indo}>{indo ? "Abrindo…" : "Continuar"}</BotaoPrincipal>
          </>
        ) : (
          <Erro texto="Link incompleto. Abra de novo o link do e-mail." />
        )}
        {(erro || !valido) && tipo === "recovery" && <Link href="/esqueci-senha" className="text-center text-[13px] font-semibold text-azul">Pedir um link novo</Link>}
        <Link href="/entrar" className="text-center text-[13px] font-semibold text-azul">Voltar para entrar</Link>
    </div>
  );
}

export default function Pagina() {
  return (
    <Suspense>
      <Confirmar />
    </Suspense>
  );
}

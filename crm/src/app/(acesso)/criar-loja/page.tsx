import { Suspense } from "react";
import { redirect } from "next/navigation";
import { supabaseServidor } from "@/lib/supabase/servidor";
import FormCriarLoja from "./FormCriarLoja";

// Depois de confirmar o e-mail, a pessoa ainda não tem loja: criamos com os dados do cadastro.
async function ComDadosDoCadastro() {
  const supabase = await supabaseServidor();
  const { data } = await supabase.auth.getClaims();
  const meta = (data?.claims.user_metadata ?? {}) as { nome?: string; loja?: string; convite?: string };
  // Quem se cadastrou por convite não cria loja: vai aceitar o convite.
  if (meta.convite && /^[0-9a-f-]{36}$/i.test(meta.convite)) redirect(`/convite/${meta.convite}`);
  return <FormCriarLoja nome={meta.nome ?? ""} loja={meta.loja ?? ""} />;
}

export default function CriarLoja() {
  return (
    <Suspense fallback={<p className="text-sm text-cinza">Carregando…</p>}>
      <ComDadosDoCadastro />
    </Suspense>
  );
}

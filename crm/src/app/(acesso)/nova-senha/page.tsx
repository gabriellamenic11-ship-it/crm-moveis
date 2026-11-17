"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BotaoPrincipal, CampoSenha, Erro } from "@/components/Campo";
import { supabaseNavegador } from "@/lib/supabase/navegador";

// Chega aqui pelo link do e-mail "Redefinir sua senha" (já logado pelo /auth/callback) e escolhe a senha nova.
export default function NovaSenha() {
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  async function salvar(form: FormData) {
    const senha = String(form.get("senha"));
    if (senha !== String(form.get("confirmar"))) return setErro("As duas senhas não são iguais. Digite de novo.");
    setSalvando(true);
    setErro(null);
    const { error } = await supabaseNavegador().auth.updateUser({ password: senha });
    setSalvando(false);
    if (error) {
      return setErro(
        error.code === "same_password"
          ? "A senha nova precisa ser diferente da antiga."
          : error.code === "weak_password"
            ? "Senha fraca. Use pelo menos 8 caracteres, misturando letras e números."
            : error.status === 401 || /session/i.test(error.message)
              ? "O link expirou. Peça um link novo em “Esqueci minha senha”."
              : "Não foi possível salvar a senha. Tente de novo.",
      );
    }
    router.replace("/negocios");
    router.refresh();
  }

  return (
    <form action={salvar} className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold tracking-tight">Escolha uma senha nova</h1>
      <CampoSenha rotulo="Senha nova (mínimo 8 caracteres)" name="senha" autoComplete="new-password" required minLength={8} />
      <CampoSenha rotulo="Repita a senha nova" name="confirmar" autoComplete="new-password" required minLength={8} />
      <Erro texto={erro} />
      <BotaoPrincipal disabled={salvando}>{salvando ? "Salvando…" : "Salvar senha e entrar"}</BotaoPrincipal>
      <Link href="/esqueci-senha" className="text-center text-[13px] font-semibold text-azul">Pedir um link novo</Link>
    </form>
  );
}

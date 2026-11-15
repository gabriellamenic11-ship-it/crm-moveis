"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Campo, { BotaoPrincipal, CampoSenha, Erro } from "@/components/Campo";
import VerificacaoRobo, { tokenDaVerificacao, verificacaoLigada } from "@/components/VerificacaoRobo";
import { supabaseNavegador } from "@/lib/supabase/navegador";

export default function Entrar() {
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [tentativa, setTentativa] = useState(0); // muda depois de um erro, para gerar uma verificação nova

  async function entrar(form: FormData) {
    const captchaToken = tokenDaVerificacao(form);
    if (verificacaoLigada && !captchaToken) return setErro("Aguarde a verificação de segurança terminar e tente de novo.");
    setEnviando(true);
    setErro(null);
    const { error } = await supabaseNavegador().auth.signInWithPassword({
      email: String(form.get("email")),
      password: String(form.get("senha")),
      options: { captchaToken },
    });
    setEnviando(false);
    if (error) {
      setTentativa((t) => t + 1);
      setErro(error.message.includes("not confirmed")
        ? "Confirme seu e-mail primeiro: abra o link que enviamos para você."
        : "E-mail ou senha incorretos.");
      return;
    }
    // Veio pelo link de convite: volta para a página do convite para aceitar.
    const convite = new URLSearchParams(window.location.search).get("convite");
    router.replace(convite && /^[0-9a-f-]{36}$/i.test(convite) ? `/convite/${convite}` : "/negocios");
    router.refresh();
  }

  return (
    <form action={entrar} className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold tracking-tight">Entrar</h1>
      <Campo rotulo="E-mail" name="email" type="email" autoComplete="email" required />
      <CampoSenha rotulo="Senha" name="senha" autoComplete="current-password" required />
      <VerificacaoRobo key={tentativa} />
      <Erro texto={erro} />
      <BotaoPrincipal disabled={enviando}>{enviando ? "Entrando…" : "Entrar"}</BotaoPrincipal>
      <p className="text-center text-[13px] text-cinza">
        Primeira vez? <Link href="/cadastro" className="font-semibold text-azul">Cadastre sua loja</Link>
      </p>
    </form>
  );
}

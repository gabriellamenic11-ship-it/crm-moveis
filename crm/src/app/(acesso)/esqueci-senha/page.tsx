"use client";

import { useState } from "react";
import Link from "next/link";
import Campo, { BotaoPrincipal, Erro } from "@/components/Campo";
import VerificacaoRobo, { tokenDaVerificacao, verificacaoLigada } from "@/components/VerificacaoRobo";
import { supabaseNavegador } from "@/lib/supabase/navegador";

// "Esqueci minha senha": manda o e-mail com o link para escolher uma senha nova (abre /nova-senha já logado).
// A resposta é sempre a mesma, exista ou não conta com esse e-mail (não revela quem é cliente).
export default function EsqueciSenha() {
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState<string | null>(null);
  const [tentativa, setTentativa] = useState(0);

  async function enviar(form: FormData) {
    const captchaToken = tokenDaVerificacao(form);
    if (verificacaoLigada && !captchaToken) return setErro("Aguarde a verificação de segurança terminar e tente de novo.");
    const email = String(form.get("email")).trim();
    setEnviando(true);
    setErro(null);
    const { error } = await supabaseNavegador().auth.resetPasswordForEmail(email, {
      redirectTo: `${location.origin}/auth/callback?proximo=/nova-senha`,
      captchaToken,
    });
    setEnviando(false);
    if (error && (error.code === "captcha_failed" || /captcha/i.test(error.message))) {
      setTentativa((t) => t + 1);
      return setErro("A verificação de segurança falhou. Marque “Confirme que é humano” de novo e tente outra vez.");
    }
    if (error?.status === 429) {
      setTentativa((t) => t + 1);
      return setErro("Muitos pedidos seguidos. Espere alguns minutos e tente de novo.");
    }
    setEnviado(email);
  }

  if (enviado) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-bold tracking-tight">Confira seu e-mail</h1>
        <p className="text-sm leading-6 text-texto">
          Se existir uma conta com <strong>{enviado}</strong>, enviamos um link para você escolher uma senha nova. Ele chega em alguns minutos.
          Confira também a caixa de spam.
        </p>
        <Link href="/entrar" className="text-center text-[13px] font-semibold text-azul">Voltar para entrar</Link>
      </div>
    );
  }

  return (
    <form action={enviar} className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold tracking-tight">Esqueci minha senha</h1>
      <p className="text-sm text-cinza">Digite o e-mail da sua conta. Vamos enviar um link para você escolher uma senha nova.</p>
      <Campo rotulo="E-mail" name="email" type="email" autoComplete="email" required />
      <VerificacaoRobo key={tentativa} />
      <Erro texto={erro} />
      <BotaoPrincipal disabled={enviando}>{enviando ? "Enviando…" : "Enviar link"}</BotaoPrincipal>
      <Link href="/entrar" className="text-center text-[13px] font-semibold text-azul">Voltar para entrar</Link>
    </form>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Campo, { BotaoPrincipal, CampoSenha, Erro } from "@/components/Campo";
import VerificacaoRobo, { tokenDaVerificacao, verificacaoLigada } from "@/components/VerificacaoRobo";
import { supabaseNavegador } from "@/lib/supabase/navegador";

// convite = token do link de convite (a pessoa entra na loja de quem convidou, sem criar loja nova).
export default function FormCadastro({ convite, emailConvite }: { convite: string | null; emailConvite: string }) {
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [emailConfirmacao, setEmailConfirmacao] = useState<string | null>(null);
  const [tentativa, setTentativa] = useState(0); // muda depois de um erro, para gerar uma verificação nova

  async function cadastrar(form: FormData) {
    const nome = String(form.get("nome")).trim();
    const loja = convite ? "" : String(form.get("loja")).trim();
    const email = String(form.get("email")).trim();
    const captchaToken = tokenDaVerificacao(form);
    if (verificacaoLigada && !captchaToken) return setErro("Aguarde a verificação de segurança terminar e tente de novo.");
    setEnviando(true);
    setErro(null);

    // Depois de confirmar o e-mail: com convite vai aceitar o convite; sem convite vai criar a loja.
    const destino = convite ? `/convite/${convite}` : "/negocios";
    const supabase = supabaseNavegador();
    const { data, error } = await supabase.auth.signUp({
      email,
      password: String(form.get("senha")),
      options: {
        data: convite ? { nome, convite } : { nome, loja },
        emailRedirectTo: `${location.origin}/auth/callback?proximo=${encodeURIComponent(destino)}`,
        captchaToken,
      },
    });

    if (error) {
      setEnviando(false);
      setTentativa((t) => t + 1);
      setErro(error.message.includes("already") ? "Este e-mail já tem cadastro. Tente entrar." : "Não foi possível cadastrar. Confira os dados.");
      return;
    }
    if (!data.session) {
      // O Supabase pede confirmação por e-mail antes de liberar o login.
      setEnviando(false);
      setEmailConfirmacao(email);
      return;
    }
    if (convite) {
      router.replace(destino);
      return;
    }
    const { error: erroLoja } = await supabase.rpc("criar_loja", { p_nome_loja: loja, p_seu_nome: nome });
    setEnviando(false);
    if (erroLoja) {
      setErro("Cadastro feito, mas a loja não foi criada. Tente entrar novamente.");
      return;
    }
    router.replace("/negocios");
    router.refresh();
  }

  if (emailConfirmacao) {
    return (
      <div className="flex flex-col gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Confirme seu e-mail</h1>
        <p className="text-sm text-cinza">
          Enviamos um link para <strong className="text-texto">{emailConfirmacao}</strong>. Abra o e-mail e clique no link para entrar no CRM.
        </p>
      </div>
    );
  }

  return (
    <form action={cadastrar} className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold tracking-tight">{convite ? "Crie sua conta" : "Cadastre sua loja"}</h1>
      {convite && <p className="-mt-2 text-sm text-cinza">Depois do cadastro você entra direto na equipe da loja que te convidou.</p>}
      <Campo rotulo="Seu nome" name="nome" autoComplete="name" required minLength={2} />
      {!convite && <Campo rotulo="Nome da loja" name="loja" required minLength={2} maxLength={120} />}
      <Campo rotulo="E-mail" name="email" type="email" autoComplete="email" required defaultValue={emailConvite} readOnly={!!convite && !!emailConvite} />
      <CampoSenha rotulo="Senha (mínimo 8 caracteres)" name="senha" autoComplete="new-password" required minLength={8} />
      <VerificacaoRobo key={tentativa} />
        <Erro texto={erro} />
      <BotaoPrincipal disabled={enviando}>{enviando ? "Cadastrando…" : "Cadastrar"}</BotaoPrincipal>
      <p className="text-center text-[13px] text-cinza">
        Já tem conta? <Link href={convite ? `/entrar?convite=${convite}` : "/entrar"} className="font-semibold text-azul">Entrar</Link>
      </p>
    </form>
  );
}

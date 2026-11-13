"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Campo, { BotaoPrincipal, Erro } from "@/components/Campo";
import { supabaseNavegador } from "@/lib/supabase/navegador";

export default function Cadastro() {
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [emailConfirmacao, setEmailConfirmacao] = useState<string | null>(null);

  async function cadastrar(form: FormData) {
    const nome = String(form.get("nome")).trim();
    const loja = String(form.get("loja")).trim();
    const email = String(form.get("email")).trim();
    setEnviando(true);
    setErro(null);

    const supabase = supabaseNavegador();
    const { data, error } = await supabase.auth.signUp({
      email,
      password: String(form.get("senha")),
      // Nome e loja ficam guardados para criar a loja depois da confirmação do e-mail.
      options: { data: { nome, loja }, emailRedirectTo: `${location.origin}/auth/callback` },
    });

    if (error) {
      setEnviando(false);
      setErro(error.message.includes("already") ? "Este e-mail já tem cadastro. Tente entrar." : "Não foi possível cadastrar. Confira os dados.");
      return;
    }
    if (!data.session) {
      // O Supabase pede confirmação por e-mail antes de liberar o login.
      setEnviando(false);
      setEmailConfirmacao(email);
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
      <h1 className="text-2xl font-bold tracking-tight">Cadastre sua loja</h1>
      <Campo rotulo="Seu nome" name="nome" autoComplete="name" required minLength={2} />
      <Campo rotulo="Nome da loja" name="loja" required minLength={2} maxLength={120} />
      <Campo rotulo="E-mail" name="email" type="email" autoComplete="email" required />
      <Campo rotulo="Senha (mínimo 8 caracteres)" name="senha" type="password" autoComplete="new-password" required minLength={8} />
      <Erro texto={erro} />
      <BotaoPrincipal disabled={enviando}>{enviando ? "Cadastrando…" : "Cadastrar"}</BotaoPrincipal>
      <p className="text-center text-[13px] text-cinza">
        Já tem conta? <Link href="/entrar" className="font-semibold text-azul">Entrar</Link>
      </p>
    </form>
  );
}

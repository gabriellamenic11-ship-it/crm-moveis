"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";

declare global {
  interface Window {
    turnstile?: { render: (caixa: HTMLElement, opcoes: Record<string, unknown>) => string; remove: (id: string) => void };
  }
}

const CHAVE_DO_SITE = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

/** Lê o resultado da verificação que o Turnstile coloca sozinho dentro do formulário. */
export const tokenDaVerificacao = (form: FormData) => String(form.get("cf-turnstile-response") ?? "") || undefined;
export const verificacaoLigada = !!CHAVE_DO_SITE;

// Verificação "não sou robô" da Cloudflare (Turnstile). Quase sempre passa sozinha, sem clique.
// Quem confere de verdade é o Supabase (proteção contra robôs ligada no painel). Cada resultado vale uma vez:
// depois de um erro, troque a `key` do componente para gerar uma verificação nova.
export default function VerificacaoRobo() {
  const caixa = useRef<HTMLDivElement>(null);
  const [carregado, setCarregado] = useState(() => typeof window !== "undefined" && !!window.turnstile);

  useEffect(() => {
    if (!carregado || !CHAVE_DO_SITE || !caixa.current || !window.turnstile) return;
    const id = window.turnstile.render(caixa.current, { sitekey: CHAVE_DO_SITE, language: "pt-br", theme: "light" });
    return () => window.turnstile?.remove(id);
  }, [carregado]);

  if (!CHAVE_DO_SITE) return null;
  return (
    <>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" onLoad={() => setCarregado(true)} />
      <div ref={caixa} className="min-h-[65px]" />
    </>
  );
}

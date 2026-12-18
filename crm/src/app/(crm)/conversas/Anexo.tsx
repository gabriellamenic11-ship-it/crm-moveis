"use client";

import { useEffect, useRef, useState } from "react";
import { arquivoLocal } from "@/lib/arquivo-local";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import type { Mensagem } from "./mensagens";
import PlayerAudio from "./PlayerAudio";

// Mostra o arquivo da conversa: imagem e vídeo aparecem na hora; outros arquivos viram um cartão para abrir.
// A pasta é privada. Para gastar pouco do plano do Supabase:
// - foto e áudio só baixam quando aparecem na tela, e ficam guardados no navegador (abrem de novo sem baixar);
// - vídeo só baixa quando a pessoa aperta o play; outros arquivos, só ao clicar em Abrir.
export default function Anexo({ anexo, minha = false }: { anexo: NonNullable<Mensagem["anexo"]>; minha?: boolean }) {
  const [url, setUrl] = useState<string | null>(null);
  const [falhou, setFalhou] = useState(false);
  const caixa = useRef<HTMLSpanElement>(null);
  const guardavel = anexo.tipo.startsWith("image/") || anexo.tipo.startsWith("audio/");

  useEffect(() => {
    let ativo = true;
    const carregar = () => {
      const pedido = guardavel
        ? arquivoLocal("anexos", anexo.caminho)
        : supabaseNavegador().storage.from("anexos").createSignedUrl(anexo.caminho, 3600).then(({ data }) => data?.signedUrl ?? null);
      pedido.then((u) => {
        if (!ativo) return;
        if (u) setUrl(u);
        else setFalhou(true);
      });
    };
    const alvo = caixa.current;
    if (!guardavel || !alvo || !("IntersectionObserver" in window)) {
      carregar();
      return () => {
        ativo = false;
      };
    }
    const olho = new IntersectionObserver((itens) => {
      if (itens.some((i) => i.isIntersecting)) {
        olho.disconnect();
        carregar();
      }
    }, { rootMargin: "400px" });
    olho.observe(alvo);
    return () => {
      ativo = false;
      olho.disconnect();
    };
  }, [anexo.caminho, guardavel]);

  if (falhou) return <span className="mt-1 block text-xs opacity-80">Arquivo indisponível.</span>;
  if (guardavel && !url) {
    return <span ref={caixa} className={`mt-1 block rounded-lg bg-white/15 ${anexo.tipo.startsWith("image/") ? "h-40 w-52" : "h-10 w-56"}`} aria-label="Carregando arquivo" />;
  }
  if (anexo.tipo.startsWith("image/") && url) {
    return (
      <a href={url} target="_blank" rel="noreferrer" className="mt-1 block">
        {/* eslint-disable-next-line @next/next/no-img-element -- link temporário do Storage, não passa pelo otimizador */}
        <img src={url} alt={anexo.nome} className="max-h-72 max-w-full rounded-lg bg-white" />
      </a>
    );
  }
  if (anexo.tipo.startsWith("video/") && url) {
    return <video src={url} controls preload="none" className="mt-1 max-h-72 max-w-full rounded-lg bg-black" />;
  }
  if (anexo.tipo.startsWith("audio/") && url) {
    return <PlayerAudio src={url} tom={minha ? "azul" : "claro"} />;
  }
  const extensao = anexo.nome.split(".").pop()?.slice(0, 4).toUpperCase() || "ARQ";
  return (
    <span className="mt-1 flex items-center gap-2.5 rounded-lg bg-white/15 p-2.5 whitespace-normal">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-white text-[10px] font-bold text-azul">{extensao}</span>
      <span className="min-w-0 flex-1 truncate font-semibold">{anexo.nome}</span>
      {url && (
        <a href={url} target="_blank" rel="noreferrer" className="shrink-0 rounded-md bg-white px-2.5 py-1 text-xs font-semibold text-azul">Abrir</a>
      )}
    </span>
  );
}

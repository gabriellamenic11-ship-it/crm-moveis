"use client";

import { useEffect, useState } from "react";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import type { Mensagem } from "./mensagens";
import PlayerAudio from "./PlayerAudio";

// Mostra o arquivo da conversa: imagem e vídeo aparecem na hora; outros arquivos viram um cartão para abrir.
// A pasta é privada, então cada arquivo abre com um link temporário (1 hora).
export default function Anexo({ anexo, minha = false }: { anexo: NonNullable<Mensagem["anexo"]>; minha?: boolean }) {
  const [url, setUrl] = useState<string | null>(null);
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    let ativo = true;
    supabaseNavegador()
      .storage.from("anexos")
      .createSignedUrl(anexo.caminho, 3600)
      .then(({ data }) => {
        if (!ativo) return;
        if (data) setUrl(data.signedUrl);
        else setFalhou(true);
      });
    return () => {
      ativo = false;
    };
  }, [anexo.caminho]);

  if (falhou) return <span className="mt-1 block text-xs opacity-80">Arquivo indisponível.</span>;
  if (anexo.tipo.startsWith("image/") && url) {
    return (
      <a href={url} target="_blank" rel="noreferrer" className="mt-1 block">
        {/* eslint-disable-next-line @next/next/no-img-element -- link temporário do Storage, não passa pelo otimizador */}
        <img src={url} alt={anexo.nome} className="max-h-72 max-w-full rounded-lg bg-white" />
      </a>
    );
  }
  if (anexo.tipo.startsWith("video/") && url) {
    return <video src={url} controls className="mt-1 max-h-72 max-w-full rounded-lg bg-black" />;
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

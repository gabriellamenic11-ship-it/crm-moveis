"use client";

import { useEffect, useState } from "react";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import type { Mensagem } from "./mensagens";

// Cartão "Veio do anúncio": aparece acima da mensagem do lead que clicou num anúncio do Facebook/Instagram.
// A foto fica na pasta privada "anexos" e abre com um link temporário (1 hora).
export default function CartaoAnuncio({ anuncio }: { anuncio: NonNullable<Mensagem["anuncio"]> }) {
  const [foto, setFoto] = useState<string | null>(null);

  useEffect(() => {
    if (!anuncio.imagem) return;
    let ativo = true;
    supabaseNavegador()
      .storage.from("anexos")
      .createSignedUrl(anuncio.imagem, 3600)
      .then(({ data }) => ativo && data && setFoto(data.signedUrl));
    return () => {
      ativo = false;
    };
  }, [anuncio.imagem]);

  return (
    <div className="w-[280px] max-w-full overflow-hidden rounded-xl border border-linha bg-white text-left">
      <p className="flex items-center gap-1.5 border-b border-linha bg-azul-claro px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-azul">
        📣 Veio {anuncio.tipo === "post" ? "de uma publicação" : "do anúncio"}
      </p>
      {foto && (
        <div className="relative bg-fundo">
          {/* eslint-disable-next-line @next/next/no-img-element -- link temporário do Storage, não passa pelo otimizador */}
          <img src={foto} alt={anuncio.titulo ?? "Imagem do anúncio"} className="max-h-56 w-full object-cover" />
          {anuncio.midia === "video" && (
            <span className="absolute inset-0 flex items-center justify-center" aria-label="Anúncio em vídeo">
              <span className="flex size-11 items-center justify-center rounded-full bg-black/55 text-lg text-white">▶</span>
            </span>
          )}
        </div>
      )}
      <div className="flex flex-col gap-1 px-3 py-2.5">
        {anuncio.titulo && <p className="text-[13px] leading-snug font-bold">{anuncio.titulo}</p>}
        {anuncio.texto && <p className="line-clamp-3 text-xs leading-snug text-cinza">{anuncio.texto}</p>}
        {anuncio.link && (
          <a href={anuncio.link} target="_blank" rel="noreferrer noopener" className="pt-0.5 text-xs font-semibold text-azul">
            Ver {anuncio.tipo === "post" ? "publicação" : "anúncio"} ↗
          </a>
        )}
        {!anuncio.titulo && !anuncio.texto && !anuncio.link && <p className="text-xs text-cinza">Anúncio do Facebook ou Instagram.</p>}
      </div>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";

type Dados = { emojis: Record<string, { skins: { native: string }[] }> };

// Seletor completo de emojis (como no WhatsApp): busca, categorias e mais usados.
// Emoji que tem cor de pele (mãozinhas, pessoas…): ao tocar, abre as cores para escolher; tocar na amarela usa a padrão.
// Biblioteca emoji-mart (MIT). Os dados (~400 KB) só baixam quando o seletor abre pela primeira vez.
export default function SeletorEmoji({ aoEscolher, aoFechar }: { aoEscolher: (emoji: string) => void; aoFechar: () => void }) {
  const caixa = useRef<HTMLDivElement>(null);
  const lugar = useRef<HTMLDivElement>(null);
  const escolher = useRef(aoEscolher);
  const fechar = useRef(aoFechar);
  const [cores, setCores] = useState<string[] | null>(null);
  useEffect(() => {
    escolher.current = aoEscolher;
    fechar.current = aoFechar;
  });

  useEffect(() => {
    let ativo = true;
    Promise.all([import("emoji-mart"), import("@emoji-mart/data"), import("@emoji-mart/data/i18n/pt.json")]).then(([{ Picker }, data, pt]) => {
      if (!ativo || !lugar.current) return;
      const dados = data.default as unknown as Dados;
      const picker = new Picker({
        data: dados,
        i18n: pt.default,
        locale: "pt",
        theme: document.documentElement.dataset.tema === "escuro" ? "dark" : "light",
        set: "native",
        previewPosition: "none",
        skinTonePosition: "none", // a cor é escolhida em cada emoji, como no WhatsApp
        perLine: 8,
        maxFrequentRows: 2,
        autoFocus: false,
        onEmojiSelect: (e: { id: string; native: string }) => {
          const variacoes = dados.emojis[e.id]?.skins ?? [];
          if (variacoes.length > 1) setCores(variacoes.map((v) => v.native));
          else escolher.current(e.native);
        },
        // Clique nas cores (fora do seletor da biblioteca, mas dentro desta caixa) não fecha.
        onClickOutside: (e: MouseEvent) => {
          const alvo = e.target as Node;
          // (o botão da cor some da tela no próprio clique: por isso confere se ele ainda está na página)
          if (alvo.isConnected && !caixa.current?.contains(alvo)) fechar.current();
        },
      });
      lugar.current.replaceChildren(picker as unknown as Node);
    });
    return () => {
      ativo = false;
    };
  }, []);

  return (
    <div ref={caixa} className="relative">
      <div ref={lugar} className="min-h-[60px] min-w-[200px]">
        <p className="p-3 text-xs text-cinza">Carregando emojis…</p>
      </div>
      {cores && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/25 p-3" onClick={() => setCores(null)}>
          <div role="dialog" aria-label="Escolher a cor" onClick={(e) => e.stopPropagation()} className="flex flex-col items-center gap-2 rounded-xl bg-white p-3 shadow-xl">
            <p className="text-xs font-semibold text-cinza">Escolha a cor</p>
            <div className="flex gap-1">
              {cores.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setCores(null);
                    escolher.current(c);
                  }}
                  className="flex size-11 items-center justify-center rounded-lg text-[28px] hover:bg-fundo"
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { useEffect, useRef } from "react";

// Seletor completo de emojis (como no WhatsApp): busca, categorias, mais usados e cor da pele.
// Biblioteca emoji-mart (MIT). Os dados (~400 KB) só baixam quando o seletor abre pela primeira vez.
export default function SeletorEmoji({ aoEscolher, aoFechar }: { aoEscolher: (emoji: string) => void; aoFechar: () => void }) {
  const lugar = useRef<HTMLDivElement>(null);
  const escolher = useRef(aoEscolher);
  const fechar = useRef(aoFechar);
  useEffect(() => {
    escolher.current = aoEscolher;
    fechar.current = aoFechar;
  });

  useEffect(() => {
    let ativo = true;
    Promise.all([import("emoji-mart"), import("@emoji-mart/data"), import("@emoji-mart/data/i18n/pt.json")]).then(([{ Picker }, data, pt]) => {
      if (!ativo || !lugar.current) return;
      const picker = new Picker({
        data: data.default,
        i18n: pt.default,
        locale: "pt",
        theme: document.documentElement.dataset.tema === "escuro" ? "dark" : "light",
        set: "native",
        previewPosition: "none",
        skinTonePosition: "search", // mãozinha ao lado da busca para escolher a cor da pele
        perLine: 8,
        maxFrequentRows: 2,
        autoFocus: false,
        onEmojiSelect: (e: { native: string }) => escolher.current(e.native),
        onClickOutside: () => fechar.current(),
      });
      lugar.current.replaceChildren(picker as unknown as Node);
    });
    return () => {
      ativo = false;
    };
  }, []);

  return (
    <div ref={lugar} className="min-h-[60px] min-w-[200px]">
      <p className="p-3 text-xs text-cinza">Carregando emojis…</p>
    </div>
  );
}

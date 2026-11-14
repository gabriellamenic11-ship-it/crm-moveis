"use client";

import { useState } from "react";

// Emojis mais usados no atendimento de loja (sem biblioteca: lista curta e leve).
const EMOJIS = [
  "😀", "😊", "😁", "😉", "😍", "🥰", "😘", "🤩", "😎", "🤗", "🤔", "😅", "😂", "🙂", "😢", "🙏",
  "👍", "👌", "👏", "🙌", "💪", "🤝", "👋", "✌️", "❤️", "💙", "💚", "⭐", "✨", "🔥", "🎉", "🎁",
  "✅", "❌", "⚠️", "⏰", "📅", "📍", "📞", "💬", "📄", "📷", "💰", "💳", "🏷️", "🚚", "🛠️", "📐",
  "🏠", "🛋️", "🛏️", "🪑", "🚪", "🪟", "🍽️", "🧺", "🛁", "💡", "🖼️", "🌿",
];

export default function Emojis({ aoEscolher }: { aoEscolher: (emoji: string) => void }) {
  const [aberto, setAberto] = useState(false);
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setAberto(!aberto)}
        aria-label="Colocar emoji"
        aria-expanded={aberto}
        title="Emoji"
        className={`flex size-[42px] items-center justify-center rounded-lg border border-linha text-lg ${aberto ? "bg-azul-claro" : ""}`}
      >
        🙂
      </button>
      {aberto && (
        <div className="absolute bottom-[50px] left-0 z-10 grid w-[296px] grid-cols-8 gap-0.5 rounded-xl border border-linha bg-white p-2 shadow-lg">
          {EMOJIS.map((e) => (
            <button key={e} type="button" onClick={() => aoEscolher(e)} className="flex size-8 items-center justify-center rounded-md text-xl hover:bg-fundo">
              {e}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import SeletorEmoji from "./SeletorEmoji";

// Botão de emoji do campo de mensagem: abre o seletor completo (busca, categorias e cor da pele).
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
        // O próprio botão conta como "fora" do seletor: espera o clique terminar antes de fechar, para não reabrir.
        <div className="absolute bottom-[50px] left-0 z-20 overflow-hidden rounded-xl shadow-lg">
          <SeletorEmoji aoEscolher={aoEscolher} aoFechar={() => setTimeout(() => setAberto(false), 0)} />
        </div>
      )}
    </div>
  );
}

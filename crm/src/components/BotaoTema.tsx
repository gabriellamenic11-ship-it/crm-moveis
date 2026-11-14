"use client";

import { useSyncExternalStore } from "react";

const avisos = new Set<() => void>();
const ouvir = (aviso: () => void) => {
  avisos.add(aviso);
  return () => avisos.delete(aviso);
};
const temaAtual = () => (document.documentElement.dataset.tema === "escuro" ? "escuro" : "claro");

// Lua no tema claro (clica para escurecer); sol no tema escuro (clica para clarear). A escolha fica salva no navegador.
export default function BotaoTema() {
  const tema = useSyncExternalStore(ouvir, temaAtual, () => "claro");
  const escuro = tema === "escuro";

  function trocar() {
    const novo = escuro ? "claro" : "escuro";
    if (novo === "escuro") document.documentElement.dataset.tema = "escuro";
    else delete document.documentElement.dataset.tema;
    try {
      localStorage.setItem("tema", novo);
    } catch {
      // navegador sem armazenamento: o tema vale só até fechar a aba
    }
    avisos.forEach((a) => a());
  }

  return (
    <button
      type="button"
      onClick={trocar}
      aria-label={escuro ? "Usar tema claro" : "Usar tema escuro"}
      title={escuro ? "Tema claro" : "Tema escuro"}
      className="flex size-9 items-center justify-center rounded-lg border border-linha bg-white text-texto"
    >
      {escuro ? (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
      ) : (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden>
          <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
        </svg>
      )}
    </button>
  );
}

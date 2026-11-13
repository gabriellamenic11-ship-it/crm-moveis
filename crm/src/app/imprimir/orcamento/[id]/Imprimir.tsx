"use client";

import { useEffect } from "react";

// Abre a janela de impressão sozinha; lá a pessoa escolhe "Salvar como PDF". O botão some no papel/PDF.
export default function Imprimir() {
  useEffect(() => {
    const t = setTimeout(() => window.print(), 400); // espera a página desenhar antes de imprimir
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="flex items-center justify-between rounded-lg bg-azul-claro px-4 py-3 text-[13px] text-marinho print:hidden">
      <span>Na janela de impressão, escolha <strong>“Salvar como PDF”</strong> em Destino.</span>
      <button type="button" onClick={() => window.print()} className="rounded-lg bg-azul px-3 py-1.5 font-semibold text-white">Imprimir / PDF</button>
    </div>
  );
}

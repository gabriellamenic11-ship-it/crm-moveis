"use client";

import { useEffect } from "react";

// Abre a janela de impressão sozinha; lá a pessoa escolhe "Salvar como PDF". O botão some no papel/PDF.
export default function Imprimir() {
  useEffect(() => {
    // Espera a página desenhar e a logo carregar antes de imprimir (senão o PDF sai sem a logo).
    let cancelado = false;
    const imagens = [...document.images].map((img) => img.decode().catch(() => {}));
    const t = setTimeout(() => Promise.all(imagens).then(() => !cancelado && window.print()), 400);
    return () => {
      cancelado = true;
      clearTimeout(t);
    };
  }, []);

  return (
    <div className="flex items-center justify-between rounded-lg bg-azul-claro px-4 py-3 text-[13px] text-marinho print:hidden">
      <span>Na janela de impressão, escolha <strong>“Salvar como PDF”</strong> em Destino.</span>
      <button type="button" onClick={() => window.print()} className="rounded-lg bg-azul px-3 py-1.5 font-semibold text-white">Imprimir / PDF</button>
    </div>
  );
}

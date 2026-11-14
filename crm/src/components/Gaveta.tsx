"use client";

import { useEffect } from "react";

// Painel que abre pela direita sobre a tela (Novo negócio, Editar negócio, Novo contato). Fecha no × ou com Esc.
export default function Gaveta({ titulo, aoFechar, children }: { titulo: string; aoFechar: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => e.key === "Escape" && aoFechar();
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [aoFechar]);

  return (
    <div role="dialog" aria-modal="true" aria-label={titulo} className="fixed inset-0 z-10 flex justify-end bg-texto/30" onClick={aoFechar}>
      <div onClick={(e) => e.stopPropagation()} className="flex h-full w-full max-w-md flex-col gap-4 overflow-auto bg-white p-5 shadow-xl md:p-7">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">{titulo}</h2>
          <button type="button" onClick={aoFechar} aria-label="Fechar" className="text-2xl leading-none text-cinza">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

// Caixa de escolha no padrão dos campos do CRM.
export function Escolha({ rotulo, children, ...props }: { rotulo: string } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
      {rotulo}
      <select {...props} className="h-10 rounded-lg border border-linha bg-white px-3 text-sm font-normal">
        {children}
      </select>
    </label>
  );
}

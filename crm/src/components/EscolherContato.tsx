"use client";

import { useState } from "react";
import { combinaBusca, formatarTelefone } from "@/lib/regras";
import type { ContatoSimples } from "@/lib/tipos";

// Lista de contatos com busca por nome ou telefone, para escolher a quem enviar algo.
export default function EscolherContato({ contatos, aoEscolher }: { contatos: ContatoSimples[]; aoEscolher: (c: ContatoSimples) => void }) {
  const [busca, setBusca] = useState("");
  const visiveis = contatos.filter((c) => combinaBusca(c, busca)).slice(0, 50);

  return (
    <div className="flex flex-col gap-2">
      <input
        type="search"
        value={busca}
        onChange={(e) => setBusca(e.target.value)}
        placeholder="Buscar cliente por nome ou telefone…"
        aria-label="Buscar cliente"
        autoFocus
        className="h-10 rounded-lg border border-linha px-3 text-sm outline-azul"
      />
      {contatos.length === 0 ? (
        <p className="text-sm text-cinza">Nenhum contato cadastrado. Cadastre o cliente em Contatos ou Negócios.</p>
      ) : (
        <ul className="flex max-h-80 flex-col overflow-auto rounded-lg border border-linha">
          {visiveis.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => aoEscolher(c)} className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm hover:bg-fundo">
                <span className="font-semibold">{c.nome}</span>
                <span className="text-cinza">{formatarTelefone(c.telefone)}</span>
              </button>
            </li>
          ))}
          {visiveis.length === 0 && <li className="px-3 py-2.5 text-sm text-cinza">Nenhum cliente encontrado.</li>}
        </ul>
      )}
    </div>
  );
}

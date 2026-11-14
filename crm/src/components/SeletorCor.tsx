"use client";

import { useState } from "react";
import { CORES_TAG, estiloDaCor, type CorTag } from "@/lib/tipos";

const PRONTAS = (Object.keys(CORES_TAG) as (keyof typeof CORES_TAG)[]).filter((c) => c !== "cinza");

// 7 cores prontas e, na última bolinha, qualquer cor (paleta do computador ou o código, ex.: #8e44ad).
export default function SeletorCor({ valor, aoMudar }: { valor: CorTag; aoMudar: (cor: CorTag) => void }) {
  const livre = valor.startsWith("#");
  const [aberto, setAberto] = useState(false);
  const [codigo, setCodigo] = useState<string>(livre ? valor : "#");

  const bolinha = (ativa: boolean) => `flex size-6 items-center justify-center rounded-full ${ativa ? "ring-2 ring-current ring-offset-1" : ""}`;

  return (
    <div className="flex flex-col gap-2">
      <div role="radiogroup" aria-label="Cor da tag" className="flex flex-wrap gap-1.5">
        {PRONTAS.map((cor) => (
          <button key={cor} type="button" role="radio" aria-checked={valor === cor} aria-label={cor} title={cor} onClick={() => { aoMudar(cor); setAberto(false); }} className={`${bolinha(valor === cor)} ${CORES_TAG[cor]}`}>
            <span className="size-2.5 rounded-full bg-current" />
          </button>
        ))}
        <button
          type="button"
          role="radio"
          aria-checked={livre}
          aria-label="Escolher outra cor"
          title="Escolher outra cor"
          onClick={() => setAberto(!aberto)}
          className={bolinha(livre)}
          style={livre ? estiloDaCor(valor).style : { background: "conic-gradient(red, yellow, lime, cyan, blue, magenta, red)" }}
        >
          {livre && <span className="size-2.5 rounded-full bg-current" />}
        </button>
      </div>
      {aberto && (
        <div className="flex items-center gap-2">
          <input
            type="color"
            value={livre ? valor : "#1f5aa6"}
            onChange={(e) => { aoMudar(e.target.value as CorTag); setCodigo(e.target.value); }}
            aria-label="Paleta de cores"
            className="h-8 w-10 shrink-0 cursor-pointer rounded border border-linha bg-white p-0.5"
          />
          <input
            value={codigo}
            onChange={(e) => {
              const v = e.target.value.trim().toLowerCase();
              setCodigo(v);
              if (/^#[0-9a-f]{6}$/.test(v)) aoMudar(v as CorTag);
            }}
            maxLength={7}
            placeholder="#8e44ad"
            aria-label="Código da cor"
            className="h-8 w-24 rounded-lg border border-linha bg-white px-2 font-mono text-xs text-texto"
          />
        </div>
      )}
    </div>
  );
}

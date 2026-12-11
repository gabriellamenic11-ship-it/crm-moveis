"use client";

import { useState } from "react";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { corDaTag, type CorTag, type Tag } from "@/lib/tipos";
import Etiqueta from "./Etiqueta";
import SeletorCor from "./SeletorCor";

type Props = {
  valor: string[]; // tags do negócio
  opcoes: Tag[]; // tags da loja (grupo andamento)
  lojaId: string;
  podeCriar: boolean; // só quem pode editar o funil cria tags novas
  aoMudar: (tags: string[]) => void;
  aoCriarOpcao: (t: Tag) => void;
};

// Tags do negócio: chips com ✕ para tirar, uma lista para adicionar e "+ Nova" para criar uma tag da loja.
export default function EscolherTags({ valor, opcoes, lojaId, podeCriar, aoMudar, aoCriarOpcao }: Props) {
  const [nova, setNova] = useState<string | null>(null);
  const [cor, setCor] = useState<CorTag>("azul");
  const [erro, setErro] = useState<string | null>(null);
  const disponiveis = opcoes.filter((t) => !valor.includes(t.nome));

  async function criar() {
    const nome = nova?.trim();
    if (!nome) return;
    if (valor.includes(nome)) return setNova(null);
    const existente = opcoes.find((t) => t.nome.toLowerCase() === nome.toLowerCase());
    if (!existente) {
      const { data, error } = await supabaseNavegador().from("tags").insert({ loja_id: lojaId, grupo: "andamento", nome, cor }).select("id, grupo, nome, cor").single();
      if (error || !data) return setErro("Não foi possível criar a tag. Tente de novo.");
      aoCriarOpcao(data as Tag);
    }
    setErro(null);
    setNova(null);
    aoMudar([...valor, existente?.nome ?? nome]);
  }

  return (
    <div className="flex flex-col gap-2">
      {valor.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {valor.map((t) => (
            <Etiqueta key={t} cor={corDaTag(opcoes, t)} className="flex items-center gap-1 rounded-full py-0.5 pl-2.5 pr-1 text-xs font-semibold">
              {t}
              <button type="button" onClick={() => aoMudar(valor.filter((x) => x !== t))} aria-label={`Tirar a tag ${t}`} className="rounded-full px-1 hover:bg-white">✕</button>
            </Etiqueta>
          ))}
        </div>
      )}
      {nova == null ? (
        <div className="flex gap-2">
          <select
            value=""
            onChange={(e) => e.target.value && aoMudar([...valor, e.target.value])}
            aria-label="Adicionar tag"
            className="h-9 min-w-0 flex-1 rounded-lg border border-linha bg-white px-2.5 text-[13px] font-semibold text-texto"
          >
            <option value="">{disponiveis.length ? "+ Adicionar tag" : "Todas as tags já foram usadas"}</option>
            {disponiveis.map((t) => <option key={t.id} value={t.nome}>{t.nome}</option>)}
          </select>
          {podeCriar && (
            <button type="button" onClick={() => { setNova(""); setCor("azul"); }} className="h-9 shrink-0 rounded-lg border border-dashed border-[#c7d0dc] px-2.5 text-xs font-semibold text-azul">
              + Nova
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-2 rounded-lg bg-fundo p-2.5">
        <div className="flex gap-2">
          <input
            value={nova}
            onChange={(e) => setNova(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault(); // não envia o formulário de fora
                criar();
              }
            }}
            maxLength={100}
            autoFocus
            placeholder="Nome da tag"
            aria-label="Nome da nova tag"
            className="h-9 min-w-0 flex-1 rounded-lg border border-linha bg-white px-2.5 text-[13px] text-texto"
          />
          <button type="button" onClick={criar} className="h-9 shrink-0 rounded-lg bg-azul px-2.5 text-xs font-semibold text-white">Criar</button>
          <button type="button" onClick={() => setNova(null)} aria-label="Cancelar" className="h-9 shrink-0 px-1 text-xs text-cinza">✕</button>
        </div>
        <SeletorCor valor={cor} aoMudar={setCor} />
        </div>
      )}
      {erro && <p className="text-xs text-perdido">{erro}</p>}
    </div>
  );
}

"use client";

import { useState } from "react";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import type { Categoria, TipoProduto } from "@/lib/tipos";

type Props = {
  lojaId: string;
  categorias: Categoria[];
  tipos: TipoProduto[];
  categoriaId: string;
  tipoId: string;
  aoMudar: (categoriaId: string, tipoId: string) => void;
  aoCriarCategoria: (c: Categoria) => void;
  aoCriarTipo: (t: TipoProduto) => void;
  aoExcluirCategoria: (id: string) => void;
  aoExcluirTipo: (id: string) => void;
  semTipo?: boolean; // só a categoria (ex.: catálogos de fornecedor em PDF)
};

// Escolha de Categoria → Tipo (ex.: Mesa → Mesa de vidro), com opção de criar uma nova na hora.
export default function SeletorCategoria(props: Props) {
  const { lojaId, categorias, tipos, categoriaId, tipoId, aoMudar, aoCriarCategoria, aoCriarTipo } = props;
  const [criando, setCriando] = useState<"categoria" | "tipo" | null>(null);
  const [nome, setNome] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const tiposDaCategoria = tipos.filter((t) => t.categoriaId === categoriaId);

  async function criar() {
    const texto = nome.trim();
    if (!texto) return;
    const supabase = supabaseNavegador();
    if (criando === "categoria") {
      const { data, error } = await supabase.from("categorias").insert({ loja_id: lojaId, nome: texto }).select("id, nome").single();
      if (error) return setErro(error.code === "23505" ? "Essa categoria já existe." : "Não foi possível criar a categoria.");
      aoCriarCategoria(data);
      aoMudar(data.id, "");
    } else {
      const { data, error } = await supabase
        .from("tipos")
        .insert({ loja_id: lojaId, categoria_id: categoriaId, nome: texto })
        .select("id, nome")
        .single();
      if (error) return setErro(error.code === "23505" ? "Esse tipo já existe nesta categoria." : "Não foi possível criar o tipo.");
      aoCriarTipo({ id: data.id, nome: data.nome, categoriaId });
      aoMudar(categoriaId, data.id);
    }
    setCriando(null);
    setNome("");
    setErro(null);
  }

  // Exclui a categoria (com os tipos dela) ou só o tipo escolhido. Produtos e PDFs continuam, só ficam sem categoria/tipo.
  async function excluir(qual: "categoria" | "tipo") {
    const id = qual === "categoria" ? categoriaId : tipoId;
    const nomeAtual = qual === "categoria" ? categorias.find((c) => c.id === id)?.nome : tiposDaCategoria.find((t) => t.id === id)?.nome;
    const aviso =
      qual === "categoria"
        ? `Excluir a categoria "${nomeAtual}" e os tipos dela? Os produtos e PDFs não são apagados: só ficam sem categoria.`
        : `Excluir o tipo "${nomeAtual}"? Os produtos e PDFs não são apagados: só ficam sem esse tipo.`;
    if (!id || !confirm(aviso)) return;
    const { error } = await supabaseNavegador().from(qual === "categoria" ? "categorias" : "tipos").delete().eq("id", id);
    if (error) return setErro(`Não foi possível excluir. Tente de novo.`);
    setErro(null);
    if (qual === "categoria") {
      props.aoExcluirCategoria(id);
      aoMudar("", "");
    } else {
      props.aoExcluirTipo(id);
      aoMudar(categoriaId, "");
    }
  }

  const seletor = "h-10 min-w-0 flex-1 rounded-lg border border-linha bg-white px-3 text-sm font-normal";
  const botaoExcluir = "h-10 shrink-0 px-1 text-xs font-semibold text-perdido hover:underline";
  const botaoNovo = "h-10 shrink-0 rounded-lg border border-dashed border-[#c7d0dc] px-3 text-xs font-semibold text-azul disabled:opacity-40";

  return (
    <div className="flex flex-col gap-3">
      <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
        Categoria
        <div className="flex gap-2">
          <select value={categoriaId} onChange={(e) => aoMudar(e.target.value, "")} className={seletor}>
            <option value="">Sem categoria</option>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>{c.nome}</option>
            ))}
          </select>
          <button type="button" onClick={() => setCriando("categoria")} className={botaoNovo}>+ Nova</button>
          {categoriaId && <button type="button" onClick={() => excluir("categoria")} className={botaoExcluir}>Excluir</button>}
        </div>
      </label>
      {!props.semTipo && <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
        Tipo {categoriaId ? "" : <span className="font-normal text-cinza">(escolha a categoria antes)</span>}
        <div className="flex gap-2">
          <select value={tipoId} onChange={(e) => aoMudar(categoriaId, e.target.value)} disabled={!categoriaId} className={`${seletor} disabled:bg-fundo`}>
            <option value="">Sem tipo</option>
            {tiposDaCategoria.map((t) => (
              <option key={t.id} value={t.id}>{t.nome}</option>
            ))}
          </select>
          <button type="button" onClick={() => setCriando("tipo")} disabled={!categoriaId} className={botaoNovo}>+ Novo</button>
          {tipoId && <button type="button" onClick={() => excluir("tipo")} className={botaoExcluir}>Excluir</button>}
        </div>
      </label>}

      {erro && !criando && <p className="text-xs text-perdido">{erro}</p>}
      {criando && (
        <div className="flex flex-col gap-2 rounded-lg bg-fundo p-3">
          <p className="text-[13px] font-semibold">
            {criando === "categoria" ? "Nova categoria (ex.: Mesa)" : `Novo tipo em ${categorias.find((c) => c.id === categoriaId)?.nome} (ex.: Mesa de vidro)`}
          </p>
          <div className="flex gap-2">
            <input
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault(); // não envia o formulário de fora
                  criar();
                }
              }}
              maxLength={60}
              autoFocus
              aria-label="Nome"
              className="h-9 min-w-0 flex-1 rounded-lg border border-linha bg-white px-3 text-sm"
            />
            <button type="button" onClick={criar} className="h-9 rounded-lg bg-azul px-3 text-xs font-semibold text-white">Criar</button>
            <button type="button" onClick={() => { setCriando(null); setErro(null); }} className="h-9 px-2 text-xs text-cinza">Cancelar</button>
          </div>
          {erro && <p className="text-xs text-perdido">{erro}</p>}
        </div>
      )}
    </div>
  );
}

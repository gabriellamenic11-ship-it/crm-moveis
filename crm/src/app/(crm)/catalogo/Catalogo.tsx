"use client";

import { useState } from "react";
import type { Categoria, ContatoSimples, TipoProduto } from "@/lib/tipos";
import CatalogosPdf, { type CatalogoPdf } from "./CatalogosPdf";
import Produtos, { type Produto } from "./Produtos";

type Props = {
  lojaId: string;
  admin: boolean; // dono ou gerente: só eles cadastram, alteram e apagam
  usuarioId: string;
  lojaNome: string;
  categoriasIniciais: Categoria[];
  tiposIniciais: TipoProduto[];
  produtosIniciais: Produto[];
  pdfsIniciais: CatalogoPdf[];
  contatos: ContatoSimples[];
};

// Aba Catálogo: produtos da loja e PDFs de fornecedores, com as mesmas categorias e tipos.
export default function Catalogo(props: Props) {
  const [aba, setAba] = useState<"produtos" | "pdfs">("produtos");
  const [categorias, setCategorias] = useState(props.categoriasIniciais);
  const [tipos, setTipos] = useState(props.tiposIniciais);

  const nomeCategoria = (categoriaId: string, tipoId: string) => {
    const c = categorias.find((x) => x.id === categoriaId)?.nome;
    const t = tipos.find((x) => x.id === tipoId)?.nome;
    return c ? (t ? `${c} → ${t}` : c) : "—";
  };

  const comum = {
    lojaId: props.lojaId,
    admin: props.admin,
    categorias,
    tipos,
    nomeCategoria,
    aoCriarCategoria: (c: Categoria) => setCategorias((l) => [...l, c].sort((a, b) => a.nome.localeCompare(b.nome))),
    aoCriarTipo: (t: TipoProduto) => setTipos((l) => [...l, t].sort((a, b) => a.nome.localeCompare(b.nome))),
    aoExcluirCategoria: (id: string) => {
      setCategorias((l) => l.filter((c) => c.id !== id));
      setTipos((l) => l.filter((t) => t.categoriaId !== id));
    },
    aoExcluirTipo: (id: string) => setTipos((l) => l.filter((t) => t.id !== id)),
  };

  const botaoAba = (valor: typeof aba, rotulo: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={aba === valor}
      onClick={() => setAba(valor)}
      className={`border-b-2 px-1 pb-2.5 text-sm ${aba === valor ? "border-azul font-semibold text-azul" : "border-transparent font-medium text-cinza"}`}
    >
      {rotulo}
    </button>
  );

  return (
    <div className="flex flex-col gap-5 px-4 md:px-8 py-5 md:py-7">
      <header className="flex flex-col gap-4">
        <h1 className="text-[28px] font-bold tracking-tight">Catálogo</h1>
        <div role="tablist" className="flex gap-6 border-b border-linha">
          {botaoAba("produtos", `Produtos (${props.produtosIniciais.length})`)}
          {botaoAba("pdfs", "Catálogos de fornecedores")}
        </div>
      </header>
      {/* As duas abas ficam montadas (só escondidas) para não perder o que foi criado ao trocar de aba. */}
      <div hidden={aba !== "produtos"}>
        <Produtos {...comum} produtosIniciais={props.produtosIniciais} />
      </div>
      <div hidden={aba !== "pdfs"}>
        <CatalogosPdf {...comum} usuarioId={props.usuarioId} lojaNome={props.lojaNome} pdfsIniciais={props.pdfsIniciais} contatos={props.contatos} />
      </div>
    </div>
  );
}

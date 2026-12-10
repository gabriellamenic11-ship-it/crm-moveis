import type { Metadata } from "next";
import { minhaLoja } from "@/lib/loja";
import { supabaseServidor } from "@/lib/supabase/servidor";
import type { Categoria, ContatoSimples, TipoProduto } from "@/lib/tipos";
import Catalogo from "./Catalogo";
import type { Produto } from "./Produtos";
import type { CatalogoPdf } from "./CatalogosPdf";

export const metadata: Metadata = { title: "Catálogo · Lumi CRM" };

export default async function CatalogoPage() {
  const loja = await minhaLoja();
  const supabase = await supabaseServidor();

  const [categorias, tipos, produtos, pdfs, contatos] = await Promise.all([
    supabase.from("categorias").select("id, nome").eq("loja_id", loja.lojaId).order("nome"),
    supabase.from("tipos").select("id, categoria_id, nome").eq("loja_id", loja.lojaId).order("nome"),
    supabase
      .from("produtos")
      .select("id, nome, descricao, acabamento, cor, fornecedor, sku, categoria_id, tipo_id, ambiente, estoque, preco, foto")
      .eq("loja_id", loja.lojaId)
      .order("nome"),
    supabase
      .from("catalogos_fornecedor")
      .select("id, fornecedor, titulo, categoria_id, tipo_id, arquivo, tamanho_bytes, criado_em")
      .eq("loja_id", loja.lojaId)
      .order("criado_em", { ascending: false }),
    supabase.from("contatos").select("id, nome, telefone").eq("loja_id", loja.lojaId).order("nome"),
  ]);

  const falha = categorias.error ?? tipos.error ?? produtos.error ?? pdfs.error ?? contatos.error;
  if (falha || !categorias.data || !tipos.data || !produtos.data || !pdfs.data || !contatos.data) {
    throw new Error(`Não foi possível carregar o catálogo: ${falha?.message}`);
  }

  return (
    <Catalogo
      lojaId={loja.lojaId}
      admin={loja.admin}
      usuarioId={loja.usuarioId}
      lojaNome={loja.lojaNome}
      categoriasIniciais={categorias.data as Categoria[]}
      tiposIniciais={tipos.data.map((t): TipoProduto => ({ id: t.id, categoriaId: t.categoria_id, nome: t.nome }))}
      produtosIniciais={produtos.data.map(
        (p): Produto => ({
          id: p.id,
          nome: p.nome,
          descricao: p.descricao,
          acabamento: p.acabamento ?? "",
          cor: p.cor ?? "",
          fornecedor: p.fornecedor ?? "",
          sku: p.sku ?? "",
          categoriaId: p.categoria_id ?? "",
          tipoId: p.tipo_id ?? "",
          ambiente: p.ambiente ?? "",
          estoque: p.estoque,
          preco: Number(p.preco),
          foto: p.foto ?? "",
        }),
      )}
      pdfsIniciais={pdfs.data.map(
        (c): CatalogoPdf => ({
          id: c.id,
          fornecedor: c.fornecedor,
          titulo: c.titulo,
          categoriaId: c.categoria_id ?? "",
          tipoId: c.tipo_id ?? "",
          arquivo: c.arquivo,
          tamanhoBytes: c.tamanho_bytes,
          criadoEm: c.criado_em,
        }),
      )}
      contatos={contatos.data as ContatoSimples[]}
    />
  );
}

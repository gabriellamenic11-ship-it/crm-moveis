import type { Metadata } from "next";
import { minhaLoja } from "@/lib/loja";
import { carregarOrcamento } from "@/lib/orcamento";
import { supabaseServidor } from "@/lib/supabase/servidor";
import EditorOrcamento, { type ProdutoBusca } from "./EditorOrcamento";

export const metadata: Metadata = { title: "Orçamento · Lumi CRM" };

export default async function OrcamentoPage({ params }: PageProps<"/orcamentos/[id]">) {
  const { id } = await params;
  const loja = await minhaLoja();
  const [{ orcamento, empresas }, produtos, faseProposta, dadosLoja] = await Promise.all([
    carregarOrcamento(id, loja.lojaId),
    (await supabaseServidor()).from("produtos").select("id, nome, sku, preco, estoque, foto, descricao, acabamento, cor, fornecedor").eq("loja_id", loja.lojaId).order("nome"),
    // Ao enviar, o negócio vai para a fase "Proposta enviada" (se a loja tiver uma com esse nome).
    (await supabaseServidor()).from("fases").select("id").eq("loja_id", loja.lojaId).ilike("nome", "proposta enviada").limit(1).maybeSingle(),
    (await supabaseServidor()).from("lojas").select("logo, apresentacao_orcamento").eq("id", loja.lojaId).single(),
  ]);
  if (produtos.error) throw new Error(`Não foi possível carregar o catálogo: ${produtos.error.message}`);

  const catalogo: ProdutoBusca[] = produtos.data.map((p) => ({
    id: p.id, nome: p.nome, sku: p.sku ?? "", preco: Number(p.preco), estoque: p.estoque, foto: p.foto,
    detalhes: p.descricao, acabamento: p.acabamento, cor: p.cor, fornecedor: p.fornecedor,
  }));

  return (
    <EditorOrcamento
      inicial={orcamento}
      empresas={empresas}
      catalogo={catalogo}
      lojaId={loja.lojaId}
      lojaNome={loja.lojaNome}
      usuarioId={loja.usuarioId}
      limiteDesconto={loja.limiteDesconto}
      limiteParcelado={loja.limiteParcelado}
      fasePropostaId={faseProposta.data?.id ?? null}
      logo={dadosLoja.data?.logo ?? null}
      apresentacao={dadosLoja.data?.apresentacao_orcamento ?? ""}
    />
  );
}

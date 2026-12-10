import { notFound } from "next/navigation";
import { supabaseServidor } from "@/lib/supabase/servidor";
import type { EmpresaOrcamento, FormaPagamento, Orcamento } from "@/lib/orcamento-tipos";

/** Carrega um orçamento da loja (o RLS do banco garante que é da loja de quem está logado). */
export async function carregarOrcamento(id: string, lojaId: string) {
  const supabase = await supabaseServidor();
  const [orc, empresas] = await Promise.all([
    supabase
      .from("orcamentos")
      .select(
        "id, numero, negocio_id, cliente_nome, arquiteto, empresa_id, formas_pagamento, parcelas, validade, desconto_geral_pct, frete, prazo_entrega, brinde, status, enviado_em, criado_em, " +
          "negocio:negocios(contato_id, contato:contatos(telefone)), " +
          "itens:orcamento_itens(id, produto_id, descricao, quantidade, preco_unit, desconto_pct, ordem, produto:produtos(sku, foto, descricao, acabamento, cor, fornecedor))",
      )
      .eq("loja_id", lojaId)
      .eq("id", id)
      .maybeSingle(),
    supabase.from("empresas").select("id, razao_social, cnpj").eq("loja_id", lojaId).order("criada_em"),
  ]);
  if (orc.error || empresas.error) throw new Error(`Não foi possível carregar o orçamento: ${(orc.error ?? empresas.error)?.message}`);
  if (!orc.data) notFound();

  // shortcut: o tipo dos dados embutidos não é inferido pelo cliente sem os tipos gerados do banco.
  const o = orc.data as unknown as {
    id: string; numero: number; negocio_id: string | null; cliente_nome: string; arquiteto: string | null; empresa_id: string | null;
    formas_pagamento: FormaPagamento[]; parcelas: number; validade: string; desconto_geral_pct: number; frete: number; prazo_entrega: string | null; brinde: string | null;
    status: "rascunho" | "enviado"; enviado_em: string | null; criado_em: string;
    negocio: { contato_id: string; contato: { telefone: string } | null } | null;
    itens: { id: string; produto_id: string | null; descricao: string; quantidade: number; preco_unit: number; desconto_pct: number; ordem: number; produto: { sku: string | null; foto: string | null; descricao: string | null; acabamento: string | null; cor: string | null; fornecedor: string | null } | null }[];
  };

  const orcamento: Orcamento = {
    id: o.id,
    numero: o.numero,
    negocioId: o.negocio_id,
    clienteNome: o.cliente_nome,
    clienteTelefone: o.negocio?.contato?.telefone ?? null,
    contatoId: o.negocio?.contato_id ?? null,
    arquiteto: o.arquiteto ?? "",
    empresaId: o.empresa_id,
    formasPagamento: o.formas_pagamento,
    parcelas: o.parcelas,
    validade: o.validade,
    descontoGeralPct: Number(o.desconto_geral_pct),
    frete: Number(o.frete),
    prazoEntrega: o.prazo_entrega ?? "",
    brinde: o.brinde ?? "",
    status: o.status,
    enviadoEm: o.enviado_em,
    criadoEm: o.criado_em,
    itens: [...o.itens]
      .sort((a, b) => a.ordem - b.ordem)
      .map((i) => ({
        chave: i.id,
        produtoId: i.produto_id,
        descricao: i.descricao,
        sku: i.produto?.sku ?? null,
        foto: i.produto?.foto ?? null,
        detalhes: i.produto?.descricao ?? null,
        acabamento: i.produto?.acabamento ?? null,
        cor: i.produto?.cor ?? null,
        fornecedor: i.produto?.fornecedor ?? null,
        quantidade: i.quantidade,
        precoUnit: Number(i.preco_unit),
        descontoPct: Number(i.desconto_pct),
      })),
  };
  const listaEmpresas: EmpresaOrcamento[] = empresas.data.map((e) => ({ id: e.id, razaoSocial: e.razao_social, cnpj: e.cnpj }));
  return { orcamento, empresas: listaEmpresas };
}

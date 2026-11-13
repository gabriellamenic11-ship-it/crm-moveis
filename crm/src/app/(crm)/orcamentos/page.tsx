import type { Metadata } from "next";
import { minhaLoja } from "@/lib/loja";
import { calcularOrcamento } from "@/lib/regras";
import { supabaseServidor } from "@/lib/supabase/servidor";
import ListaOrcamentos, { type LeadParaOrcamento, type ResumoOrcamento } from "./ListaOrcamentos";

export const metadata: Metadata = { title: "Orçamentos · Móvel CRM" };

export default async function OrcamentosPage() {
  const loja = await minhaLoja();
  const supabase = await supabaseServidor();

  const [orcamentos, negocios] = await Promise.all([
    supabase
      .from("orcamentos")
      .select("id, numero, cliente_nome, status, criado_em, validade, desconto_geral_pct, frete, orcamento_itens(quantidade, preco_unit, desconto_pct)")
      .eq("loja_id", loja.lojaId)
      .order("numero", { ascending: false }),
    supabase
      .from("negocios")
      .select("id, contato:contatos(nome, telefone)")
      .eq("loja_id", loja.lojaId)
      .order("criado_em", { ascending: false }),
  ]);
  const falha = orcamentos.error ?? negocios.error;
  if (falha || !orcamentos.data || !negocios.data) {
    throw new Error(`Não foi possível carregar os orçamentos: ${falha?.message}`);
  }

  const lista: ResumoOrcamento[] = orcamentos.data.map((o) => {
    const itens = (o.orcamento_itens ?? []) as { quantidade: number; preco_unit: number; desconto_pct: number }[];
    const { total } = calcularOrcamento(
      itens.map((i) => ({ quantidade: i.quantidade, precoUnit: Number(i.preco_unit), descontoPct: Number(i.desconto_pct) })),
      Number(o.desconto_geral_pct),
      Number(o.frete),
    );
    return { id: o.id, numero: o.numero, cliente: o.cliente_nome, status: o.status, criadoEm: o.criado_em, validade: o.validade, total };
  });

  const leads: LeadParaOrcamento[] = negocios.data.map((n) => {
    const c = n.contato as unknown as { nome: string; telefone: string };
    return { negocioId: n.id, nome: c.nome, telefone: c.telefone };
  });

  return <ListaOrcamentos orcamentos={lista} leads={leads} lojaId={loja.lojaId} usuarioId={loja.usuarioId} />;
}

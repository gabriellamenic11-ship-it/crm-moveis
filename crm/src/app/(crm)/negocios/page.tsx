import type { Metadata } from "next";
import { minhaLoja } from "@/lib/loja";
import { supabaseServidor } from "@/lib/supabase/servidor";
import type { Fase, Negocio } from "@/lib/tipos";
import QuadroNegocios from "./QuadroNegocios";

export const metadata: Metadata = { title: "Negócios · Móvel CRM" };

// Busca as fases e os negócios da loja. O RLS do banco garante que só vêm dados desta loja.
export default async function NegociosPage() {
  const loja = await minhaLoja();
  const supabase = await supabaseServidor();

  // Filtra pela loja atual: o RLS já esconde as outras lojas, mas a pessoa pode ser membro de mais de uma.
  const [fases, negocios, equipe] = await Promise.all([
    supabase.from("fases").select("id, nome, alerta_dias, tipo").eq("loja_id", loja.lojaId).order("ordem"),
    supabase
      .from("negocios")
      .select("id, valor, nota, andamento, fase_id, vendedor_id, ultima_resposta, criado_em, contato:contatos(nome, telefone, origem)")
      .eq("loja_id", loja.lojaId)
      .order("criado_em", { ascending: false }),
    supabase.from("membros").select("usuario_id, nome").eq("loja_id", loja.lojaId),
  ]);

  if (!fases.data || !negocios.data || !equipe.data) {
    const erro = fases.error ?? negocios.error ?? equipe.error;
    throw new Error(`Não foi possível carregar os negócios: ${erro?.message}`);
  }

  const nomeVendedor = new Map(equipe.data.map((m) => [m.usuario_id, m.nome]));

  const listaFases: Fase[] = fases.data.map((f) => ({ id: f.id, nome: f.nome, alertaDias: f.alerta_dias, tipo: f.tipo }));
  const listaNegocios: Negocio[] = negocios.data.map((n) => {
    const contato = n.contato as unknown as { nome: string; telefone: string; origem: string | null };
    return {
      id: n.id,
      cliente: contato.nome,
      telefone: contato.telefone,
      origem: contato.origem,
      valor: n.valor == null ? null : Number(n.valor),
      faseId: n.fase_id,
      nota: n.nota,
      andamento: n.andamento,
      vendedor: n.vendedor_id ? (nomeVendedor.get(n.vendedor_id) ?? null) : null,
      entrada: n.criado_em,
      ultimaResposta: n.ultima_resposta,
    };
  });

  return (
    <QuadroNegocios
      fases={listaFases}
      negociosIniciais={listaNegocios}
      lojaId={loja.lojaId}
      usuarioId={loja.usuarioId}
      meuNome={loja.meuNome}
    />
  );
}

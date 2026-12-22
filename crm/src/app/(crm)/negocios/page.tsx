import type { Metadata } from "next";
import { nomeDoPeriodo, periodoDashboard } from "@/lib/dashboard";
import { minhaLoja } from "@/lib/loja";
import { supabaseServidor } from "@/lib/supabase/servidor";
import type { Fase, Membro, Negocio, Tag } from "@/lib/tipos";
import QuadroNegocios from "./QuadroNegocios";
import { CAMPOS_NEGOCIO, paraNegocio } from "./mapear";

export const metadata: Metadata = { title: "Negócios · Lumi CRM" };

// Busca fases, negócios, tags e equipe da loja. O RLS do banco garante que só vêm dados desta loja.
export default async function NegociosPage({ searchParams }: PageProps<"/negocios">) {
  // Vindo do Dashboard ("Ver negócios parados"): ?parados=1 e, se escolheu um vendedor, &vendedor=…
  // "Ver no funil" (vendas): ?vendas=… com o mesmo período do Dashboard (hoje, ontem, semana ou 2026-12).
  const { parados, vendedor, vendas } = await searchParams;
  const periodoVendas = typeof vendas === "string" && vendas ? periodoDashboard(vendas).periodo : null;
  const loja = await minhaLoja();
  const supabase = await supabaseServidor();

  // Filtra pela loja atual: o RLS já esconde as outras lojas, mas a pessoa pode ser membro de mais de uma.
  const [fases, negocios, equipe, tags, noPeriodo] = await Promise.all([
    supabase.from("fases").select("id, nome, alerta_dias, tipo, cor").eq("loja_id", loja.lojaId).order("ordem"),
    supabase
      .from("negocios")
      .select(CAMPOS_NEGOCIO)
      .eq("loja_id", loja.lojaId)
      .order("criado_em", { ascending: false }),
    supabase.from("membros").select("usuario_id, nome").eq("loja_id", loja.lojaId).order("nome"),
    supabase.from("tags").select("id, grupo, nome, cor").eq("loja_id", loja.lojaId).order("criada_em"),
    // Negócios que entraram na etapa atual dentro do período (o quadro mostra só os que estão em Vendido).
    periodoVendas
      ? supabase.from("negocios").select("id").eq("loja_id", loja.lojaId).gte("fase_desde", periodoVendas.inicio.toISOString()).lt("fase_desde", periodoVendas.fim.toISOString())
      : null,
  ]);

  if (!fases.data || !negocios.data || !equipe.data || !tags.data || noPeriodo?.error) {
    const erro = fases.error ?? negocios.error ?? equipe.error ?? tags.error ?? noPeriodo?.error;
    throw new Error(`Não foi possível carregar os negócios: ${erro?.message}`);
  }

  const membros: Membro[] = equipe.data.map((m) => ({ id: m.usuario_id, nome: m.nome }));
  const nomeVendedor = new Map(membros.map((m) => [m.id, m.nome]));

  const listaFases: Fase[] = fases.data.map((f) => ({ id: f.id, nome: f.nome, alertaDias: f.alerta_dias, tipo: f.tipo, cor: f.cor }));
  const listaNegocios: Negocio[] = negocios.data.map((n) => paraNegocio(n, nomeVendedor));

  return (
    <QuadroNegocios
      key={`${vendas ?? ""}-${parados ?? ""}-${vendedor ?? ""}`} // outro link do Dashboard: o quadro começa com o filtro dele
      vendasInicial={noPeriodo?.data ? { ids: noPeriodo.data.map((n) => n.id), periodo: nomeDoPeriodo(String(vendas)) } : null}
      fases={listaFases}
      negociosIniciais={listaNegocios}
      tags={tags.data as Tag[]}
      membros={membros}
      lojaId={loja.lojaId}
      usuarioId={loja.usuarioId}
      podeCriarTag={loja.podeEditarFunil}
      soParadosInicial={parados === "1"}
      admin={loja.admin}
      vendedorInicial={typeof vendedor === "string" && nomeVendedor.has(vendedor) ? vendedor : null}
    />
  );
}

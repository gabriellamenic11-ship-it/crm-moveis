import type { Metadata } from "next";
import { minhaLoja } from "@/lib/loja";
import { supabaseServidor } from "@/lib/supabase/servidor";
import type { Fase, Membro, Negocio, Tag } from "@/lib/tipos";
import QuadroNegocios from "./QuadroNegocios";
import { CAMPOS_NEGOCIO, paraNegocio } from "./mapear";

export const metadata: Metadata = { title: "Negócios · Lumi CRM" };

// Busca fases, negócios, tags e equipe da loja. O RLS do banco garante que só vêm dados desta loja.
export default async function NegociosPage({ searchParams }: PageProps<"/negocios">) {
  // Vindo do Dashboard ("Ver negócios parados"): ?parados=1 e, se escolheu um vendedor, &vendedor=…
  const { parados, vendedor } = await searchParams;
  const loja = await minhaLoja();
  const supabase = await supabaseServidor();

  // Filtra pela loja atual: o RLS já esconde as outras lojas, mas a pessoa pode ser membro de mais de uma.
  const [fases, negocios, equipe, tags] = await Promise.all([
    supabase.from("fases").select("id, nome, alerta_dias, tipo, cor").eq("loja_id", loja.lojaId).order("ordem"),
    supabase
      .from("negocios")
      .select(CAMPOS_NEGOCIO)
      .eq("loja_id", loja.lojaId)
      .order("criado_em", { ascending: false }),
    supabase.from("membros").select("usuario_id, nome").eq("loja_id", loja.lojaId).order("nome"),
    supabase.from("tags").select("id, grupo, nome, cor").eq("loja_id", loja.lojaId).order("criada_em"),
  ]);

  if (!fases.data || !negocios.data || !equipe.data || !tags.data) {
    const erro = fases.error ?? negocios.error ?? equipe.error ?? tags.error;
    throw new Error(`Não foi possível carregar os negócios: ${erro?.message}`);
  }

  const membros: Membro[] = equipe.data.map((m) => ({ id: m.usuario_id, nome: m.nome }));
  const nomeVendedor = new Map(membros.map((m) => [m.id, m.nome]));

  const listaFases: Fase[] = fases.data.map((f) => ({ id: f.id, nome: f.nome, alertaDias: f.alerta_dias, tipo: f.tipo, cor: f.cor }));
  const listaNegocios: Negocio[] = negocios.data.map((n) => paraNegocio(n, nomeVendedor));

  return (
    <QuadroNegocios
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

import type { Metadata } from "next";
import { minhaLoja } from "@/lib/loja";
import { supabaseServidor } from "@/lib/supabase/servidor";
import type { Fase, Tag } from "@/lib/tipos";
import EditorFunil from "./EditorFunil";

export const metadata: Metadata = { title: "Funil · Lumi CRM" };

export default async function FunilPage() {
  const loja = await minhaLoja();
  const supabase = await supabaseServidor();

  const [fases, tags] = await Promise.all([
    supabase.from("fases").select("id, nome, alerta_dias, tipo, cor").eq("loja_id", loja.lojaId).order("ordem"),
    supabase.from("tags").select("id, grupo, nome, cor").eq("loja_id", loja.lojaId).order("criada_em"),
  ]);
  if (!fases.data || !tags.data) {
    throw new Error(`Não foi possível carregar o funil: ${(fases.error ?? tags.error)?.message}`);
  }

  const lista: Fase[] = fases.data.map((f) => ({ id: f.id, nome: f.nome, alertaDias: f.alerta_dias, tipo: f.tipo, cor: f.cor }));
  return <EditorFunil fasesIniciais={lista} tagsIniciais={tags.data as Tag[]} lojaId={loja.lojaId} podeEditar={loja.podeEditarFunil} />;
}

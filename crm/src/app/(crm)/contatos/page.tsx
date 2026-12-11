import type { Metadata } from "next";
import { minhaLoja } from "@/lib/loja";
import { supabaseServidor } from "@/lib/supabase/servidor";
import type { Tag } from "@/lib/tipos";
import ListaContatos from "./ListaContatos";
import { POR_PAGINA, consultaContatos, paraContatoLista } from "./mapear";

export const metadata: Metadata = { title: "Contatos · Lumi CRM" };

export default async function ContatosPage() {
  const loja = await minhaLoja();
  const supabase = await supabaseServidor();

  // Só a primeira página de contatos; as outras, a busca e os filtros a lista pede ao banco quando precisa.
  const [contatos, fases, equipe, tags] = await Promise.all([
    consultaContatos(supabase, loja.lojaId, { busca: "", origem: "", agencia: "" }).range(0, POR_PAGINA - 1),
    supabase.from("fases").select("id, nome, tipo").eq("loja_id", loja.lojaId).order("ordem"),
    supabase.from("membros").select("usuario_id, nome").eq("loja_id", loja.lojaId).order("nome"),
    supabase.from("tags").select("id, grupo, nome, cor").eq("loja_id", loja.lojaId).in("grupo", ["origem", "agencia"]).order("criada_em"),
  ]);

  if (!contatos.data || !fases.data || !equipe.data || !tags.data) {
    const erro = contatos.error ?? fases.error ?? equipe.error ?? tags.error;
    throw new Error(`Não foi possível carregar os contatos: ${erro?.message}`);
  }

  const pessoas = equipe.data.map((m) => ({ id: m.usuario_id, nome: m.nome }));
  return (
    <ListaContatos
      contatosIniciais={contatos.data.map((c) => paraContatoLista(c, fases.data, pessoas))}
      totalInicial={contatos.count ?? contatos.data.length}
      origens={(tags.data as Tag[]).filter((t) => t.grupo === "origem")}
      agencias={(tags.data as Tag[]).filter((t) => t.grupo === "agencia")}
      lojaId={loja.lojaId}
      lojaNome={loja.lojaNome}
      podeExportar={loja.podeExportar}
      usuarioId={loja.usuarioId}
      admin={loja.admin}
      fases={fases.data}
      equipe={pessoas}
    />
  );
}

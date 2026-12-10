import type { Metadata } from "next";
import { minhaLoja } from "@/lib/loja";
import { todasAsPaginas } from "@/lib/paginas";
import { supabaseServidor } from "@/lib/supabase/servidor";
import type { Tag } from "@/lib/tipos";
import ListaContatos, { type Contato } from "./ListaContatos";

export const metadata: Metadata = { title: "Contatos · Lumi CRM" };

export default async function ContatosPage() {
  const loja = await minhaLoja();
  const supabase = await supabaseServidor();

  const [contatos, fases, equipe, tags] = await Promise.all([
    todasAsPaginas((de, ate) =>
      supabase
        .from("contatos")
        .select("id, nome, telefone, origem, agencia, observacao, criado_em, negocios(id, fase_id, vendedor_id, ultima_resposta)")
        .eq("loja_id", loja.lojaId)
        .order("criado_em", { ascending: false })
        .order("id")
        .range(de, ate),
    ),
    supabase.from("fases").select("id, nome, tipo").eq("loja_id", loja.lojaId).order("ordem"),
    supabase.from("membros").select("usuario_id, nome").eq("loja_id", loja.lojaId).order("nome"),
    supabase.from("tags").select("id, grupo, nome, cor").eq("loja_id", loja.lojaId).in("grupo", ["origem", "agencia"]).order("criada_em"),
  ]);

  if (!contatos.data || !fases.data || !equipe.data || !tags.data) {
    const erro = contatos.error ?? fases.error ?? equipe.error ?? tags.error;
    throw new Error(`Não foi possível carregar os contatos: ${erro?.message}`);
  }

  const fasePorId = new Map(fases.data.map((f) => [f.id, f]));
  const nomeVendedor = new Map(equipe.data.map((m) => [m.usuario_id, m.nome]));

  // Para cada contato, mostra a situação do negócio mais recente (pela última resposta).
  const lista: Contato[] = contatos.data.map((c) => {
    const negocios = (c.negocios ?? []) as { id: string; fase_id: string; vendedor_id: string | null; ultima_resposta: string }[];
    const recente = [...negocios].sort((a, b) => b.ultima_resposta.localeCompare(a.ultima_resposta))[0];
    const fase = recente ? fasePorId.get(recente.fase_id) : undefined;
    return {
      id: c.id,
      nome: c.nome,
      telefone: c.telefone,
      origem: c.origem,
      agencia: c.agencia,
      observacao: c.observacao,
      negocioId: recente?.id ?? null,
      faseId: recente?.fase_id ?? null,
      vendedorId: recente?.vendedor_id ?? null,
      etapa: fase?.nome ?? null,
      etapaTipo: fase?.tipo ?? null,
      responsavel: recente?.vendedor_id ? (nomeVendedor.get(recente.vendedor_id) ?? null) : null,
      ultimoContato: recente?.ultima_resposta ?? c.criado_em,
    };
  });

  return <ListaContatos contatosIniciais={lista} origens={(tags.data as Tag[]).filter((t) => t.grupo === "origem")}
      agencias={(tags.data as Tag[]).filter((t) => t.grupo === "agencia")} lojaId={loja.lojaId} lojaNome={loja.lojaNome} podeExportar={loja.podeExportar}
      fases={fases.data} equipe={equipe.data.map((m) => ({ id: m.usuario_id, nome: m.nome }))} />;
}

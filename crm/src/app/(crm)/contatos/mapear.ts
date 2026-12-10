import type { SupabaseClient } from "@supabase/supabase-js";
import type { Contato } from "./ListaContatos";

// Busca de contatos no banco, usada pela página (primeira leva) e pela lista (páginas seguintes, busca e filtros).
export const POR_PAGINA = 500; // mostrar milhares de linhas de uma vez deixa a tela lenta

export const CAMPOS_CONTATO_LISTA = "id, nome, telefone, origem, agencia, observacao, criado_em, negocios(id, fase_id, vendedor_id, ultima_resposta)";

export type FaseLista = { id: string; nome: string; tipo: string };
export type Pessoa = { id: string; nome: string };
export type FiltroContatos = { busca: string; origem: string; agencia: string };

// Monta a consulta com os filtros da tela. Busca só com números procura no telefone; com letras, no nome.
export function consultaContatos(supabase: SupabaseClient, lojaId: string, f: FiltroContatos) {
  let q = supabase.from("contatos").select(CAMPOS_CONTATO_LISTA, { count: "exact" }).eq("loja_id", lojaId);
  const termo = f.busca.trim();
  const digitos = termo.replace(/\D/g, "");
  if (digitos && digitos.length === termo.replace(/[\s()+\-.]/g, "").length) q = q.like("telefone", `%${digitos}%`);
  else if (termo) q = q.ilike("nome", `%${termo.replace(/[%_\\]/g, (c) => `\\${c}`)}%`);
  if (f.origem) q = q.eq("origem", f.origem);
  if (f.agencia === "-") q = q.is("agencia", null);
  else if (f.agencia) q = q.eq("agencia", f.agencia);
  return q.order("criado_em", { ascending: false }).order("id");
}

type Linha = {
  id: string; nome: string; telefone: string; origem: string | null; agencia: string | null; observacao: string; criado_em: string;
  negocios: { id: string; fase_id: string; vendedor_id: string | null; ultima_resposta: string }[] | null;
};

// Para cada contato, mostra a situação do negócio mais recente (pela última resposta).
export function paraContatoLista(linha: unknown, fases: FaseLista[], equipe: Pessoa[]): Contato {
  const c = linha as Linha;
  const recente = [...(c.negocios ?? [])].sort((a, b) => b.ultima_resposta.localeCompare(a.ultima_resposta))[0];
  const fase = recente ? fases.find((f) => f.id === recente.fase_id) : undefined;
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
    responsavel: recente?.vendedor_id ? (equipe.find((p) => p.id === recente.vendedor_id)?.nome ?? null) : null,
    ultimoContato: recente?.ultima_resposta ?? c.criado_em,
  };
}

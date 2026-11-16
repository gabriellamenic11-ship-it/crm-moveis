import type { Metadata } from "next";
import { minhaLoja } from "@/lib/loja";
import { supabaseServidor } from "@/lib/supabase/servidor";
import type { Fase, Membro, Tag } from "@/lib/tipos";
import Conversas, { type ContatoConversa } from "./Conversas";
import { CAMPOS_MENSAGEM, paraMensagem } from "./mensagens";

export const metadata: Metadata = { title: "Conversas · Lumi CRM" };

export default async function ConversasPage({ searchParams }: PageProps<"/conversas">) {
  const { contato } = await searchParams;
  const loja = await minhaLoja();
  const supabase = await supabaseServidor();

  const [contatos, fases, equipe, tags, whatsapp] = await Promise.all([
    supabase
      .from("contatos")
      .select(
        "id, nome, telefone, origem, agencia, observacao, criado_em, " +
          "negocios(id, fase_id, valor, vendedor_id, tags, ultima_resposta, criado_em), " +
          "mensagens(texto, direcao, criada_em)",
      )
      .eq("loja_id", loja.lojaId)
      .order("criada_em", { referencedTable: "mensagens", ascending: false })
      .limit(1, { referencedTable: "mensagens" }),
    supabase.from("fases").select("id, nome, alerta_dias, tipo").eq("loja_id", loja.lojaId).order("ordem"),
    supabase.from("membros").select("usuario_id, nome").eq("loja_id", loja.lojaId).order("nome"),
    supabase.from("tags").select("id, grupo, nome, cor").eq("loja_id", loja.lojaId).in("grupo", ["andamento", "agencia"]).order("criada_em"),
    supabase.from("whatsapp_numeros").select("loja_id").eq("loja_id", loja.lojaId).maybeSingle(),
  ]);
  const falha = contatos.error ?? fases.error ?? equipe.error ?? tags.error;
  if (falha || !contatos.data || !fases.data || !equipe.data || !tags.data) {
    throw new Error(`Não foi possível carregar as conversas: ${falha?.message}`);
  }

  // shortcut: o tipo dos dados embutidos não é inferido pelo cliente sem os tipos gerados do banco.
  type Linha = {
    id: string; nome: string; telefone: string; origem: string | null; agencia: string | null; observacao: string; criado_em: string;
    negocios: { id: string; fase_id: string; valor: number | null; vendedor_id: string | null; tags: string[]; ultima_resposta: string; criado_em: string }[];
    mensagens: { texto: string; direcao: string; criada_em: string }[];
  };
  const lista: ContatoConversa[] = (contatos.data as unknown as Linha[]).map((c) => {
    // O negócio mais recente do contato é o que aparece na ficha ao lado da conversa.
    const n = [...c.negocios].sort((a, b) => b.criado_em.localeCompare(a.criado_em))[0];
    const ultima = c.mensagens[0];
    return {
      id: c.id,
      nome: c.nome,
      telefone: c.telefone,
      origem: c.origem,
      agencia: c.agencia,
      observacao: c.observacao,
      criadoEm: c.criado_em,
      ultima: ultima ? { texto: ultima.texto, direcao: ultima.direcao, criadaEm: ultima.criada_em } : null,
      negocio: n
        ? { id: n.id, faseId: n.fase_id, valor: n.valor == null ? null : Number(n.valor), vendedorId: n.vendedor_id, tags: n.tags ?? [], ultimaResposta: n.ultima_resposta }
        : null,
    };
  });

  // Conversas com atividade mais recente primeiro (última mensagem ou, sem mensagem, a data de entrada).
  const atividade = (c: ContatoConversa) => c.ultima?.criadaEm ?? c.criadoEm;
  lista.sort((a, b) => atividade(b).localeCompare(atividade(a)));

  // A conversa aberta (a pedida no endereço ou a mais recente) já vem carregada do servidor.
  const aberta = lista.find((c) => c.id === contato) ?? lista[0] ?? null;
  const mensagens = aberta ? await carregarMensagens(aberta.id) : [];

  return (
    <Conversas
      contatos={lista}
      abertaInicial={aberta?.id ?? null}
      abrirNoCelular={!!contato}
      mensagensIniciais={mensagens}
      fases={fases.data.map((f): Fase => ({ id: f.id, nome: f.nome, alertaDias: f.alerta_dias, tipo: f.tipo }))}
      membros={equipe.data.map((m): Membro => ({ id: m.usuario_id, nome: m.nome }))}
      tagsAndamento={(tags.data as Tag[]).filter((t) => t.grupo === "andamento")}
      agencias={(tags.data as Tag[]).filter((t) => t.grupo === "agencia")}
      lojaId={loja.lojaId}
      usuarioId={loja.usuarioId}
      podeCriarTag={loja.podeEditarFunil}
      whatsappLigado={!!whatsapp.data}
      lojaNome={loja.lojaNome}
    />
  );
}

async function carregarMensagens(contatoId: string) {
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("mensagens")
    .select(CAMPOS_MENSAGEM)
    .eq("contato_id", contatoId)
    .order("criada_em");
  if (error) throw new Error(`Não foi possível carregar a conversa: ${error.message}`);
  return data.map(paraMensagem);
}

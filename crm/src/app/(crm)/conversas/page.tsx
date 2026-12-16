import type { Metadata } from "next";
import { minhaLoja } from "@/lib/loja";
import { todasAsPaginas } from "@/lib/paginas";
import { supabaseServidor } from "@/lib/supabase/servidor";
import type { Fase, Membro, Tag } from "@/lib/tipos";
import Conversas, { type ContatoConversa } from "./Conversas";
import { CAMPOS_MENSAGEM, paraMensagem } from "./mensagens";
import { CAMPOS_CONTATO, CONVERSAS_POR_VEZ, consultaConversas, paraContato } from "./contatos";

export const metadata: Metadata = { title: "Conversas · Lumi CRM" };

export default async function ConversasPage({ searchParams }: PageProps<"/conversas">) {
  const { contato } = await searchParams;
  const loja = await minhaLoja();
  const supabase = await supabaseServidor();

  const [contatos, fases, equipe, tags, whatsapp, naoLidas, ia] = await Promise.all([
    // Só as conversas mais recentes; as antigas a lista pede quando a pessoa clica em "Carregar mais".
    consultaConversas(supabase, loja.lojaId).range(0, CONVERSAS_POR_VEZ - 1),
    supabase.from("fases").select("id, nome, alerta_dias, tipo").eq("loja_id", loja.lojaId).order("ordem"),
    supabase.from("membros").select("usuario_id, nome").eq("loja_id", loja.lojaId).order("nome"),
    supabase.from("tags").select("id, grupo, nome, cor").eq("loja_id", loja.lojaId).in("grupo", ["andamento", "agencia", "origem"]).order("criada_em"),
    supabase.from("whatsapp_numeros").select("loja_id").eq("loja_id", loja.lojaId).maybeSingle(),
    // Mensagens de clientes que ninguém da equipe abriu ainda (o RLS só conta as conversas que a pessoa pode ver).
    todasAsPaginas((de, ate) =>
      supabase.from("mensagens").select("contato_id").eq("loja_id", loja.lojaId).eq("direcao", "entrada").is("lida_em", null).order("id").range(de, ate),
    ),
    supabase.from("ia_config").select("ligada").eq("loja_id", loja.lojaId).maybeSingle(),
  ]);
  const falha = contatos.error ?? fases.error ?? equipe.error ?? tags.error;
  if (falha || !contatos.data || !fases.data || !equipe.data || !tags.data) {
    throw new Error(`Não foi possível carregar as conversas: ${falha?.message}`);
  }

  const contagem = new Map<string, number>();
  for (const m of naoLidas.data ?? []) contagem.set(m.contato_id, (contagem.get(m.contato_id) ?? 0) + 1);
  const lista: ContatoConversa[] = contatos.data.map((c) => {
    const contato = paraContato(c);
    return { ...contato, naoLidas: contagem.get(contato.id) ?? 0 };
  });

  // Conversas com atividade mais recente primeiro (última mensagem ou, sem mensagem, a data de entrada).
  const atividade = (c: ContatoConversa) => c.ultima?.criadaEm ?? c.criadoEm;
  lista.sort((a, b) => atividade(b).localeCompare(atividade(a)));

  // A conversa pedida no endereço já vem carregada do servidor.
  // Só abre uma conversa quando ela é pedida no endereço (clique numa notificação, "Enviar ao cliente"…).
  // Sem isso, a tela abre só com a lista: a pessoa escolhe quem quer ler (e a bolinha não some sozinha).
  // Conversa pedida que não está entre as recentes (ex.: cliente antigo aberto pelo Negócios): busca à parte.
  if (typeof contato === "string" && !lista.some((c) => c.id === contato)) {
    const { data } = await supabase
      .from("contatos")
      .select(CAMPOS_CONTATO)
      .eq("id", contato)
      .order("criada_em", { referencedTable: "mensagens", ascending: false })
      .limit(1, { referencedTable: "mensagens" })
      .maybeSingle();
    if (data) lista.unshift({ ...paraContato(data), naoLidas: contagem.get(contato) ?? 0 });
  }
  const aberta = lista.find((c) => c.id === contato) ?? null;
  const mensagens = aberta ? await carregarMensagens(aberta.id) : [];

  return (
    <Conversas
      contatos={lista}
      temMaisInicial={contatos.data.length === CONVERSAS_POR_VEZ}
      abertaInicial={aberta?.id ?? null}
      abrirNoCelular={!!contato}
      mensagensIniciais={mensagens}
      fases={fases.data.map((f): Fase => ({ id: f.id, nome: f.nome, alertaDias: f.alerta_dias, tipo: f.tipo }))}
      membros={equipe.data.map((m): Membro => ({ id: m.usuario_id, nome: m.nome }))}
      tagsAndamento={(tags.data as Tag[]).filter((t) => t.grupo === "andamento")}
      agencias={(tags.data as Tag[]).filter((t) => t.grupo === "agencia")}
      origensLoja={(tags.data as Tag[]).filter((t) => t.grupo === "origem")}
      lojaId={loja.lojaId}
      usuarioId={loja.usuarioId}
      podeCriarTag={loja.podeEditarFunil}
      whatsappLigado={!!whatsapp.data}
      iaLigada={!!ia.data?.ligada}
      lojaNome={loja.lojaNome}
      admin={loja.admin}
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

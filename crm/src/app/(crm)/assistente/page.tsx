import type { Metadata } from "next";
import { lerFicha } from "@/lib/instrucoes-ia";
import { minhaLoja } from "@/lib/loja";
import { supabaseServidor } from "@/lib/supabase/servidor";
import Assistente from "./Assistente";
import type { ConfigIA, Documento, Evento, Visita } from "./tipos";

export const metadata: Metadata = { title: "Assistente IA · Lumi CRM" };

// Configuração inicial (loja que ainda não salvou nada).
const PADRAO: Omit<ConfigIA, "ficha"> = {
  ligada: false,
  modo: "fora_horario",
  funcoes: ["qualificar", "precos", "orcamento", "agendar"],
  horario_loja: { 1: ["09:00", "18:00"], 2: ["09:00", "18:00"], 3: ["09:00", "18:00"], 4: ["09:00", "18:00"], 5: ["09:00", "18:00"], 6: ["09:00", "13:00"] },
  horario_visitas: { 1: ["09:00", "17:00"], 2: ["09:00", "17:00"], 3: ["09:00", "17:00"], 4: ["09:00", "17:00"], 5: ["09:00", "17:00"], 6: ["09:00", "12:00"] },
  nome: "Lia",
  instrucoes: "",
  modo_instrucoes: "ficha",
  tamanho: "curta",
  espera_segundos: 6,
  max_respostas: 15,
  passar_para: null,
  etapa_agendado: null,
  retomar: false,
  retomar_minutos: 60,
  retomar_max: 2,
};

export default async function AssistentePage() {
  const loja = await minhaLoja();
  const supabase = await supabaseServidor();
  const souDono = loja.papel === "dono";
  const umMesAtras = new Date();
  umMesAtras.setDate(umMesAtras.getDate() - 30);
  const umaSemanaAtras = new Date();
  umaSemanaAtras.setDate(umaSemanaAtras.getDate() - 7);

  const [config, whatsapp, membros, fases, documentos, visitas, eventos] = await Promise.all([
    supabase.from("ia_config").select("ligada, modo, funcoes, horario_loja, horario_visitas, nome, ficha, instrucoes, modo_instrucoes, tamanho, espera_segundos, max_respostas, passar_para, etapa_agendado, retomar, retomar_minutos, retomar_max").eq("loja_id", loja.lojaId).maybeSingle(),
    supabase.from("whatsapp_numeros").select("loja_id").eq("loja_id", loja.lojaId).maybeSingle(),
    supabase.from("membros").select("usuario_id, nome").eq("loja_id", loja.lojaId).order("nome"),
    supabase.from("fases").select("id, nome").eq("loja_id", loja.lojaId).eq("tipo", "aberta").order("ordem"),
    supabase.from("ia_documentos").select("id, titulo, conteudo").eq("loja_id", loja.lojaId).order("criado_em"),
    // Visitas e consumo: só os donos veem (o banco também garante).
    souDono
      ? supabase.from("agendamentos").select("id, quando, observacao, situacao, contato:contatos(id, nome, telefone)")
          .eq("loja_id", loja.lojaId).gte("quando", umaSemanaAtras.toISOString()).order("quando").limit(50)
      : Promise.resolve({ data: [] }),
    souDono
      ? supabase.from("ia_eventos").select("tipo, contato_id, tokens_entrada, tokens_saida, criado_em").eq("loja_id", loja.lojaId)
          .gte("criado_em", umMesAtras.toISOString()).order("criado_em", { ascending: false }).limit(5000)
      : Promise.resolve({ data: [] }),
  ]);

  const salva = config.data as (Omit<ConfigIA, "ficha"> & { ficha: unknown }) | null;
  const configInicial: ConfigIA = { ...PADRAO, ...(salva ?? {}), ficha: lerFicha(salva?.ficha) };

  return (
    <Assistente
      lojaId={loja.lojaId}
      lojaNome={loja.lojaNome}
      souDono={souDono}
      whatsappLigado={!!whatsapp.data}
      configInicial={configInicial}
      membros={membros.data ?? []}
      fases={fases.data ?? []}
      documentos={(documentos.data ?? []) as Documento[]}
      visitas={(visitas.data ?? []) as unknown as Visita[]}
      eventos={(eventos.data ?? []) as Evento[]}
    />
  );
}

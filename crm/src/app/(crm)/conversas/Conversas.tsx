"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { criarOrcamento } from "@/lib/criar-orcamento";
import { combinaBusca, diasDesde, estaParado, formatarData, formatarReal, formatarTelefone, janelaWhatsApp, lerValor, textoDias, iniciais, valorParaCampo } from "@/lib/regras";
import { enviarPeloWhatsApp, reagirPeloWhatsApp } from "@/lib/whatsapp";
import { reduzirFoto } from "@/lib/fotos";
import { precisaPrepararVideo, prepararVideo } from "@/lib/videos";
import { prepararTempoReal, supabaseNavegador } from "@/lib/supabase/navegador";
import Etiqueta from "@/components/Etiqueta";
import { corDaTag, extensao, type Fase, type Membro, type Tag } from "@/lib/tipos";
import EscolherTags from "@/components/EscolherTags";
import { EVENTO_NOVA_MENSAGEM } from "@/components/AvisoMensagens";
import Anexo from "./Anexo";
import CartaoAnuncio from "./CartaoAnuncio";
import Emojis from "./Emojis";
import SeletorEmoji from "./SeletorEmoji";
import EscolherModelo from "./EscolherModelo";
import GravarAudio from "./GravarAudio";
import Lembretes from "./Lembretes";
import { CAMPOS_MENSAGEM, paraMensagem, type Mensagem } from "./mensagens";

const REACOES = ["👍", "❤️", "😂", "😮", "😢", "🙏", "👊"]; // os mais usados; o "+" abre todos
import { CAMPOS_CONTATO, CONVERSAS_POR_VEZ, buscaContatos, consultaConversas, paraContato } from "./contatos";

export type ContatoConversa = {
  id: string;
  nome: string;
  nomeWhatsapp: string | null; // nome que o cliente colocou no perfil do WhatsApp
  telefone: string;
  origem: string | null;
  agencia: string | null;
  observacao: string;
  iaPausada: boolean; // alguém da equipe assumiu: a Assistente IA não responde este cliente
  arquivadaEm: string | null; // arquivada: some da lista até chegar mensagem mais nova que isso
  criadoEm: string;
  ultima: { texto: string; direcao: string; criadaEm: string } | null;
  naoLidas: number; // mensagens do cliente que ninguém da equipe abriu ainda (bolinha na lista)
  negocio: { id: string; faseId: string; valor: number | null; vendedorId: string | null; tags: string[]; ultimaResposta: string } | null;
};

type Props = {
  contatos: ContatoConversa[];
  temMaisInicial: boolean; // há conversas mais antigas para carregar
  abertaInicial: string | null;
  mensagensIniciais: Mensagem[];
  fases: Fase[];
  membros: Membro[];
  tagsAndamento: Tag[];
  agencias: Tag[];
  origensLoja: Tag[]; // origens cadastradas na loja (Instagram, Indicação…), para escolher na ficha
  lojaId: string;
  usuarioId: string;
  podeCriarTag: boolean;
  abrirNoCelular: boolean; // veio de um link para uma conversa: no celular já abre a conversa, não a lista
  whatsappLigado: boolean; // a loja conectou o WhatsApp oficial (etapa 5)
  iaLigada: boolean; // a loja ligou a Assistente IA
  admin: boolean; // dono ou gerente: pode filtrar as conversas por vendedor
  lojaNome: string;
};

const SEGUNDOS_PARA_DESFAZER = 5;

const LARGURA_PADRAO = 340;
const limitarLargura = (px: number) => Math.min(560, Math.max(280, Math.round(px)));


// Dia no horário do aparelho ("2026-12-11"), para o filtro por dias do calendário.
const diaDe = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const mesDe = (iso: string) => diaDe(iso).slice(0, 7); // "2026-11"
// Pedaço da mensagem em volta da palavra buscada ("…ofereci o sofá de 3.000 com…"), para caber na lista.
const semAcentoMinusculo = (t: string) => t.normalize("NFC").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const trechoCom = (bruto: string, termo: string) => {
  const texto = bruto.normalize("NFC");
  const i = semAcentoMinusculo(texto).indexOf(semAcentoMinusculo(termo));
  const inicio = Math.max(0, i - 25);
  return `${inicio > 0 ? "…" : ""}${texto.slice(inicio, inicio + 90)}`;
};
const diaCurto = (dia: string) => dia.split("-").reverse().slice(0, 2).join("/"); // "11/12"
const nomeMes = (mes: string) => {
  const [ano, m] = mes.split("-").map(Number);
  return new Date(ano, m - 1, 1).toLocaleDateString("pt-BR", { month: "short", year: "numeric" }).replace(".", "");
};

const hora = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
// Na lista: hoje mostra a hora (14:32), outros dias mostra a data (15/11), como no WhatsApp.
const quando = (iso: string) => (new Date(iso).toDateString() === new Date().toDateString() ? hora(iso) : formatarData(new Date(iso)).slice(0, 5));

export default function Conversas({ contatos: contatosIniciais, temMaisInicial, abertaInicial, mensagensIniciais, fases, membros, tagsAndamento: tagsIniciais, agencias, origensLoja, lojaId, usuarioId, podeCriarTag, abrirNoCelular, whatsappLigado, iaLigada, lojaNome, admin }: Props) {
  // No celular cabe uma parte por vez: a lista, a conversa ou a ficha do lead.
  const [telaCelular, setTelaCelular] = useState<"lista" | "conversa" | "ficha">(abrirNoCelular ? "conversa" : "lista");
  const [tagsAndamento, setTagsAndamento] = useState(tagsIniciais);
  const router = useRouter();
  const [contatos, setContatos] = useState(contatosIniciais);
  const contatosRef = useRef(contatosIniciais);
  useEffect(() => {
    contatosRef.current = contatos;
  }, [contatos]);
  const [abertaId, setAbertaId] = useState(abertaInicial);
  const [mensagens, setMensagens] = useState(mensagensIniciais);
  const [carregando, setCarregando] = useState(false);
  const [busca, setBusca] = useState("");
  const [temMais, setTemMais] = useState(temMaisInicial);
  const [carregados, setCarregados] = useState(CONVERSAS_POR_VEZ); // quantas conversas recentes já vieram do banco
  const [carregandoMais, setCarregandoMais] = useState(false);
  const [buscandoNoBanco, setBuscandoNoBanco] = useState(false);
  const esperaBusca = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Busca por palavra dentro das conversas: contato → trecho da mensagem que tem a palavra (para mostrar na lista).
  const [achados, setAchados] = useState<{ termo: string; trechos: Map<string, string> }>({ termo: "", trechos: new Map() });
  const [tag, setTag] = useState("");
  const [mes, setMes] = useState("");
  const [dias, setDias] = useState({ de: "", ate: "" }); // filtro por dias (calendário); substitui o mês
  const [calendario, setCalendario] = useState(false);
  const [valorEditado, setValorEditado] = useState<string | null>(null); // lápis do valor do negócio (null = fechado)
  const [reagindo, setReagindo] = useState<string | null>(null); // mensagem com a fileira de emojis aberta
  const [todosEmojis, setTodosEmojis] = useState(false); // "+" da fileira: abre o seletor completo
  const [faseFiltro, setFaseFiltro] = useState("");
  const [vendedorFiltro, setVendedorFiltro] = useState(""); // responsável pelo negócio ("-" = sem responsável); só dono e gerente
  const [soNaoLidas, setSoNaoLidas] = useState(false); // etapa do funil do negócio ("-" = sem negócio)
  const [origem, setOrigem] = useState("");
  const [agencia, setAgencia] = useState("");
  const [texto, setTexto] = useState("");
  const [pendente, setPendente] = useState<{ texto: string; segundos: number } | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [criandoNegocio, setCriandoNegocio] = useState(false);
  const relogio = useRef<ReturnType<typeof setInterval> | null>(null);
  const pendenteRef = useRef<{ texto: string; contatoId: string; respondeA: string | null } | null>(null);
  const [respondendo, setRespondendo] = useState<Mensagem | null>(null); // "Responder": mensagem citada na próxima
  const campoTexto = useRef<HTMLTextAreaElement>(null);
  const [enviandoArquivo, setEnviandoArquivo] = useState<string | null>(null); // "Enviando arquivo 2 de 5…"
  const fimDaConversa = useRef<HTMLDivElement>(null);
  const abertaIdRef = useRef(abertaInicial); // conversa aberta quando a mensagem termina de esperar
  const [agora, setAgora] = useState(() => new Date()); // atualiza o tempo da janela de 24 h a cada minuto
  const [escolhendoModelo, setEscolhendoModelo] = useState(false);
  const [verArquivadas, setVerArquivadas] = useState(false);
  const [arrastando, setArrastando] = useState(false); // arquivo sendo arrastado por cima da conversa
  // Arquivos escolhidos esperando o clique em Enviar (só valem para a conversa em que foram escolhidos).
  const [anexos, setAnexos] = useState<{ contatoId: string; arquivos: File[] } | null>(null);
  const [menuDe, setMenuDe] = useState<string | null>(null); // conversa com o menu ⋮ aberto
  // Computador: a lista da esquerda pode ser esticada arrastando a borda. Fica guardado neste navegador.
  const [largura, setLargura] = useState(LARGURA_PADRAO);
  const arrasto = useRef<{ x: number; largura: number } | null>(null);

  const aberta = contatos.find((c) => c.id === abertaId) ?? null;

  // Junta na lista os contatos que vieram do banco (sem repetir os que já estão).
  function juntar(novos: unknown[]) {
    setContatos((lista) => {
      const ja = new Set(lista.map((c) => c.id));
      return [...lista, ...novos.map(paraContato).filter((c) => !ja.has(c.id))];
    });
  }

  // "Carregar conversas mais antigas": as próximas da fila, da mais recente para a mais antiga.
  async function carregarMais() {
    setCarregandoMais(true);
    const { data, error } = await consultaConversas(supabaseNavegador(), lojaId).range(carregados, carregados + CONVERSAS_POR_VEZ - 1);
    setCarregandoMais(false);
    if (error || !data) return setErro("Não foi possível carregar mais conversas. Tente de novo.");
    juntar(data);
    setCarregados((n) => n + CONVERSAS_POR_VEZ);
    setTemMais(data.length === CONVERSAS_POR_VEZ);
  }

  // A busca também procura no banco (todos os contatos da loja), depois que a pessoa para de digitar.
  function buscar(termo: string) {
    setBusca(termo);
    if (esperaBusca.current) clearTimeout(esperaBusca.current);
    if (termo.trim().length < 2) return;
    esperaBusca.current = setTimeout(async () => {
      setBuscandoNoBanco(true);
      const supabase = supabaseNavegador();
      const t = termo.trim();
      const [porNome, porConversa] = await Promise.all([
        buscaContatos(supabase, lojaId, termo),
        // Palavra da conversa ("preço", "itaim"): sem diferença de acento; o banco só devolve as conversas que a pessoa pode ver.
        supabase.rpc("buscar_nas_conversas", { p_loja: lojaId, p_termo: t }).then((r) => ({ data: (r.data ?? []) as { contato_id: string; texto: string }[], error: r.error })),
      ]);
      if (porNome.data) juntar(porNome.data);
      if (porConversa.error) setErro("Não foi possível procurar nas conversas agora. Tente de novo.");
      const trechos = new Map<string, string>();
      for (const m of porConversa.data ?? []) if (!trechos.has(m.contato_id)) trechos.set(m.contato_id, trechoCom(m.texto, t));
      // Conversas antigas que ainda não estão na lista: busca os contatos delas.
      const faltam = [...trechos.keys()].filter((id) => !contatosRef.current.some((c) => c.id === id));
      if (faltam.length) {
        const { data } = await supabase.from("contatos").select(CAMPOS_CONTATO).in("id", faltam.slice(0, 100))
          .order("criada_em", { referencedTable: "mensagens", ascending: false }).limit(1, { referencedTable: "mensagens" });
        if (data) juntar(data);
      }
      setAchados({ termo, trechos });
      setBuscandoNoBanco(false);
    }, 350);
  }
  // O filtro de data (dias e mês) olha sempre o dia em que o lead chegou. Traz do banco os leads do período, mesmo os que não estão entre as conversas já carregadas.
  useEffect(() => {
    if (!mes && !dias.de && !dias.ate) return;
    let ativo = true;
    const espera = setTimeout(async () => {
      let consulta = consultaConversas(supabaseNavegador(), lojaId);
      if (mes) {
        const [ano, m] = mes.split("-").map(Number);
        consulta = consulta.gte("criado_em", new Date(ano, m - 1, 1).toISOString()).lt("criado_em", new Date(ano, m, 1).toISOString());
      }
      if (dias.de) consulta = consulta.gte("criado_em", new Date(`${dias.de}T00:00:00`).toISOString());
      if (dias.ate) consulta = consulta.lte("criado_em", new Date(`${dias.ate}T23:59:59.999`).toISOString());
      setBuscandoNoBanco(true);
      // shortcut: até 1000 leads por período (limite do Supabase por pedido); passando disso, "Carregar conversas mais antigas" traz o resto.
      const { data, error } = await consulta.limit(1000);
      setBuscandoNoBanco(false);
      if (!ativo) return;
      if (error) return setErro("Não foi possível buscar todos os leads desse período. Tente de novo.");
      juntar(data);
    }, 350);
    return () => {
      ativo = false;
      clearTimeout(espera);
    };
  }, [mes, dias, lojaId]);

  const atividade = (c: ContatoConversa) => c.ultima?.criadaEm ?? c.criadoEm;
  const origens = [...new Set(contatos.map((c) => c.origem).filter((o): o is string => !!o))].sort();
  const meses = [...new Set([...contatos.map((c) => mesDe(c.criadoEm)), ...(mes ? [mes] : [])])].sort().reverse();
  // Arquivada até chegar mensagem mais nova que o arquivamento (cliente que volta a falar reaparece sozinho).
  const estaArquivada = (c: ContatoConversa) => !!c.arquivadaEm && atividade(c) <= c.arquivadaEm;
  const arquivadas = contatos.filter(estaArquivada).length;
  const visiveis = contatos.filter(
    (c) =>
      estaArquivada(c) === verArquivadas &&
      (combinaBusca(c, busca) || (achados.termo === busca && achados.trechos.has(c.id))) &&
      (!origem || c.origem === origem) &&
      (!agencia || (agencia === "-" ? !c.agencia : c.agencia === agencia)) && (!tag || !!c.negocio?.tags.includes(tag)) && (!mes || mesDe(c.criadoEm) === mes) &&
      (!dias.de || diaDe(c.criadoEm) >= dias.de) &&
      (!dias.ate || diaDe(c.criadoEm) <= dias.ate) &&
      (!faseFiltro || (faseFiltro === "-" ? !c.negocio : c.negocio?.faseId === faseFiltro)) &&
      (!vendedorFiltro || (vendedorFiltro === "-" ? !c.negocio?.vendedorId : c.negocio?.vendedorId === vendedorFiltro)) &&
      (!soNaoLidas || c.naoLidas > 0),
  ).sort((a, b) => Date.parse(atividade(b)) - Date.parse(atividade(a))); // conversa com mensagem mais nova (enviada ou recebida) no topo
  const conversasNaoLidas = contatos.filter((c) => c.naoLidas > 0 && !estaArquivada(c)).length;

  // O campo da mensagem cresce com o texto (até metade da tela), para revisar tudo antes de enviar.
  useEffect(() => {
    const campo = campoTexto.current;
    if (!campo) return;
    campo.style.height = "auto";
    campo.style.height = `${campo.scrollHeight + 2}px`;
  }, [texto, abertaId]);

  // Sempre mostra a mensagem mais nova no fim da conversa.
  useEffect(() => {
    fimDaConversa.current?.scrollIntoView({ block: "end" });
  }, [mensagens, abertaId]);

  // Mensagem de cliente chegando (aviso do CRM): entra na conversa aberta e sobe o contato para o topo da lista.
  useEffect(() => {
    const aoChegar = (e: Event) => {
      const linha = (e as CustomEvent).detail;
      const m = paraMensagem(linha);
      const vendoAgora = linha.contato_id === abertaIdRef.current && document.visibilityState === "visible";
      if (linha.contato_id === abertaIdRef.current) setMensagens((lista) => (lista.some((x) => x.id === m.id) ? lista : [...lista, m]));
      if (vendoAgora) supabaseNavegador().rpc("marcar_conversa_lida", { p_contato: linha.contato_id }).then();
      // Busca o contato no banco (cliente novo entra na lista; o negócio e a última resposta se atualizam) e sobe para o topo.
      supabaseNavegador()
        .from("contatos")
        .select(CAMPOS_CONTATO)
        .eq("id", linha.contato_id)
        .order("criada_em", { referencedTable: "mensagens", ascending: false })
        .limit(1, { referencedTable: "mensagens" })
        .maybeSingle()
        .then(({ data }) => {
          setContatos((lista) => {
            const antigo = lista.find((x) => x.id === linha.contato_id);
            const novo = data ? paraContato(data) : antigo && { ...antigo, ultima: { texto: m.texto, direcao: m.direcao, criadaEm: m.criadaEm } };
            if (!novo) return lista;
            // Observação que a pessoa está digitando continua a da tela (não é sobrescrita pelo banco).
            const naoLidas = vendoAgora ? 0 : (antigo?.naoLidas ?? 0) + 1;
            return [{ ...novo, naoLidas, observacao: antigo ? antigo.observacao : novo.observacao }, ...lista.filter((x) => x.id !== novo.id)];
          });
        });
    };
    window.addEventListener(EVENTO_NOVA_MENSAGEM, aoChegar);
    return () => window.removeEventListener(EVENTO_NOVA_MENSAGEM, aoChegar);
  }, []);

  useEffect(() => {
    const salva = Number(localStorage.getItem("lumi-lista-largura"));
    if (salva) setLargura(limitarLargura(salva));
  }, []);

  useEffect(() => {
    const t = setInterval(() => setAgora(new Date()), 60000);
    return () => clearInterval(t);
  }, []);

  // A conversa que já abre na tela conta como lida; e ao voltar para a aba, a conversa aberta também.
  useEffect(() => {
    const lerAberta = () => {
      const id = abertaIdRef.current;
      if (id && document.visibilityState === "visible") marcarLida(id);
    };
    lerAberta();
    document.addEventListener("visibilitychange", lerAberta);
    return () => document.removeEventListener("visibilitychange", lerAberta);
  }, []);

  // Alguém da equipe abriu a conversa em outro computador: a bolinha some aqui também.
  useEffect(() => {
    const supabase = supabaseNavegador();
    let canal: ReturnType<typeof supabase.channel> | null = null;
    let ativo = true;
    prepararTempoReal(supabase).then(() => {
      if (!ativo) return;
      canal = supabase
        .channel("mensagens-lidas")
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "mensagens", filter: "direcao=eq.entrada" }, ({ new: m }) => {
          if (m.lida_em) setContatos((lista) => lista.map((c) => (c.id === m.contato_id && c.naoLidas ? { ...c, naoLidas: 0 } : c)));
          // Alguém marcou como não lida em outro computador: a bolinha volta aqui também.
          else if (m.contato_id !== abertaIdRef.current) setContatos((lista) => lista.map((c) => (c.id === m.contato_id && !c.naoLidas ? { ...c, naoLidas: 1 } : c)));
        })
        // Mensagem enviada por outra pessoa da equipe ou pelo celular da loja: a conversa sobe para o topo aqui também.
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "mensagens", filter: "direcao=eq.saida" }, ({ new: m }) => {
          setContatos((lista) => lista.map((c) => (c.id === m.contato_id && (!c.ultima || Date.parse(m.criada_em) >= Date.parse(c.ultima.criadaEm))
            ? { ...c, ultima: { texto: m.tipo === "arquivo" ? `📎 ${m.texto}` : m.texto, direcao: "saida", criadaEm: m.criada_em } }
            : c)));
          if (m.contato_id === abertaIdRef.current) setMensagens((lista) => (lista.some((x) => x.id === m.id) ? lista : [...lista, paraMensagem(m as Parameters<typeof paraMensagem>[0])]));
        })
        .subscribe();
    });
    return () => {
      ativo = false;
      if (canal) supabase.removeChannel(canal);
    };
  }, []);

  // ✓ enviada → ✓✓ entregue → ✓✓ lida: a Meta avisa e a tela da conversa aberta muda na hora.
  useEffect(() => {
    if (!abertaId || !whatsappLigado) return;
    const supabase = supabaseNavegador();
    let canal: ReturnType<typeof supabase.channel> | null = null;
    let ativo = true;
    prepararTempoReal(supabase).then(() => {
      if (!ativo) return;
      canal = supabase
        .channel(`status-${abertaId}`)
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "mensagens", filter: `contato_id=eq.${abertaId}` }, ({ new: m }) => {
          setMensagens((lista) => lista.map((x) => (x.id === m.id ? { ...x, texto: m.texto ?? x.texto, status: m.status, erro: m.erro ?? null, anuncio: m.anuncio ?? x.anuncio, reacaoLoja: m.reacao_loja ?? null, reacaoCliente: m.reacao_cliente ?? null, respondeA: m.responde_a ?? x.respondeA } : x)));
        })
        // Resposta da Assistente IA ou mensagem mandada pelo celular (coexistência): aparece na hora.
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "mensagens", filter: `contato_id=eq.${abertaId}` }, ({ new: m }) => {
          if (m.direcao !== "saida" || m.enviado_por) return; // as da equipe já entram pela própria tela
          const nova = paraMensagem(m as Parameters<typeof paraMensagem>[0]);
          setMensagens((lista) => (lista.some((x) => x.id === nova.id) ? lista : [...lista, nova]));
        })
        .subscribe();
    });
    return () => {
      ativo = false;
      if (canal) supabase.removeChannel(canal);
    };
  }, [abertaId, whatsappLigado]);

  // Reação com emoji: aparece na hora e volta atrás se o WhatsApp recusar.
  async function reagir(m: Mensagem, emoji: string) {
    setReagindo(null);
    const novo = m.reacaoLoja === emoji ? "" : emoji; // tocar no mesmo emoji tira a reação
    setMensagens((lista) => lista.map((x) => (x.id === m.id ? { ...x, reacaoLoja: novo || null } : x)));
    const falha = await reagirPeloWhatsApp(m.id, novo);
    if (falha) {
      setMensagens((lista) => lista.map((x) => (x.id === m.id ? { ...x, reacaoLoja: m.reacaoLoja } : x)));
      setErro(falha);
    }
  }

  // Manda pelo WhatsApp a mensagem recém-gravada e mostra o resultado (✓ enviada ou o motivo de não ter ido).
  async function despachar(mensagemId: string) {
    const r = await enviarPeloWhatsApp(mensagemId);
    setMensagens((lista) => lista.map((x) => (x.id === mensagemId ? { ...x, status: r.status, erro: r.erro ?? null } : x)));
  }

  // Mensagem modelo (janela de 24 h fechada): grava na conversa e manda pelo WhatsApp.
  async function enviarModelo(modelo: { nome: string; idioma: string; parametros: Record<string, string> }, textoPronto: string) {
    if (!aberta) return;
    const contatoId = aberta.id;
    const { data, error } = await supabaseNavegador()
      .from("mensagens")
      .insert({ loja_id: lojaId, contato_id: contatoId, tipo: "modelo", modelo, texto: textoPronto.slice(0, 4000), enviado_por: usuarioId })
      .select(CAMPOS_MENSAGEM)
      .single();
    if (error || !data) return setErro("Não foi possível enviar a mensagem modelo. Tente de novo.");
    const m = paraMensagem(data);
    if (contatoId === abertaIdRef.current) setMensagens((lista) => (lista.some((x) => x.id === m.id) ? lista : [...lista, m]));
    setContatos((lista) => lista.map((c) => (c.id === contatoId ? { ...c, ultima: { texto: m.texto, direcao: m.direcao, criadaEm: m.criadaEm } } : c)));
    setEscolhendoModelo(false);
    despachar(m.id);
  }

  // Se sair da tela durante os 5 segundos, a mensagem é enviada assim mesmo (não se perde o que foi escrito).
  useEffect(
    () => () => {
      if (relogio.current) clearInterval(relogio.current);
      const p = pendenteRef.current;
      if (p) {
        supabaseNavegador()
          .from("mensagens")
          .insert({ loja_id: lojaId, contato_id: p.contatoId, texto: p.texto, enviado_por: usuarioId, responde_a: p.respondeA })
          .select("id")
          .single()
          .then(({ data }) => data && enviarPeloWhatsApp(data.id));
      }
    },
    [lojaId, usuarioId],
  );

  // Abriu a conversa: as mensagens do cliente ficam lidas para a equipe toda e a bolinha some.
  function marcarLida(id: string) {
    setContatos((lista) => lista.map((c) => (c.id === id && c.naoLidas ? { ...c, naoLidas: 0 } : c)));
    supabaseNavegador().rpc("marcar_conversa_lida", { p_contato: id }).then();
  }

  // Menu ⋮: volta a bolinha de "nova mensagem" (para quem abriu sem querer e quer ler depois).
  async function marcarNaoLida(id: string) {
    setMenuDe(null);
    const { data, error } = await supabaseNavegador().rpc("marcar_conversa_nao_lida", { p_contato: id });
    if (error) return setErro("Não foi possível marcar como não lida. Tente de novo.");
    if (!data) return setErro("Essa conversa ainda não tem mensagem do cliente para marcar como não lida.");
    // Fecha a conversa, senão ela conta como lida de novo na hora.
    if (abertaIdRef.current === id) {
      setAbertaId(null);
      abertaIdRef.current = null;
      setTelaCelular("lista");
    }
    setContatos((lista) => lista.map((c) => (c.id === id ? { ...c, naoLidas: Math.max(c.naoLidas, 1) } : c)));
  }

  // Menu ⋮: arquivar tira a conversa da lista (lead perdido, conversa encerrada); desarquivar devolve.
  async function arquivar(id: string, arquivar: boolean) {
    setMenuDe(null);
    const arquivadaEm = arquivar ? new Date().toISOString() : null;
    const { error } = await supabaseNavegador().from("contatos").update({ arquivada_em: arquivadaEm }).eq("id", id);
    if (error) return setErro(`Não foi possível ${arquivar ? "arquivar" : "desarquivar"} a conversa. Tente de novo.`);
    setContatos((lista) => lista.map((c) => (c.id === id ? { ...c, arquivadaEm } : c)));
  }

  async function abrir(id: string) {
    setValorEditado(null); // o lápis do valor não passa para outra conversa
    setRespondendo(null);
    if (pendenteRef.current) gravarPendente(); // não deixa a mensagem da conversa anterior para trás
    setAbertaId(id);
    abertaIdRef.current = id;
    marcarLida(id);
    setErro(null);
    setCarregando(true);
    const { data, error } = await supabaseNavegador().from("mensagens").select(CAMPOS_MENSAGEM).eq("contato_id", id).order("criada_em");
    setCarregando(false);
    if (error) return setErro("Não foi possível abrir a conversa. Tente de novo.");
    setMensagens(data.map(paraMensagem));
  }

  // Grava no banco a mensagem que estava esperando os 5 segundos.
  async function gravarPendente() {
    if (relogio.current) clearInterval(relogio.current);
    relogio.current = null;
    const p = pendenteRef.current;
    pendenteRef.current = null;
    setPendente(null);
    if (!p) return;
    const { data, error } = await supabaseNavegador()
      .from("mensagens")
      .insert({ loja_id: lojaId, contato_id: p.contatoId, texto: p.texto, enviado_por: usuarioId, responde_a: p.respondeA })
      .select(CAMPOS_MENSAGEM)
      .single();
    if (error) {
      setTexto(p.texto);
      setRespondendo(mensagens.find((x) => x.id === p.respondeA) ?? null);
      return setErro("A mensagem não foi salva. Ela voltou para o campo de texto; tente enviar de novo.");
    }
    const m = paraMensagem(data);
    if (p.contatoId === abertaIdRef.current) setMensagens((lista) => (lista.some((x) => x.id === m.id) ? lista : [...lista, m]));
    setContatos((lista) => lista.map((c) => (c.id === p.contatoId ? { ...c, ultima: { texto: m.texto, direcao: m.direcao, criadaEm: m.criadaEm } } : c)));
    despachar(m.id);
  }

  const anexosDaConversa = anexos && anexos.contatoId === abertaId ? anexos.arquivos : [];

  // Coloca arquivos na caixa de mensagem para conferir antes de enviar.
  // Vídeo grande ou fora do MP4 é convertido aqui (com a porcentagem na tela) antes de ir para a caixa.
  async function anexar(escolhidos: File[]) {
    if (!aberta || escolhidos.length === 0) return;
    const contatoId = aberta.id;
    setErro(null);
    const arquivos: File[] = [];
    for (const arquivo of escolhidos) {
      if (!precisaPrepararVideo(arquivo)) {
        arquivos.push(arquivo);
        continue;
      }
      try {
        setEnviandoArquivo("Preparando vídeo… 0%");
        arquivos.push(await prepararVideo(arquivo, (f) => setEnviandoArquivo(`Preparando vídeo… ${Math.round(f * 100)}% (no celular pode levar alguns segundos)`)));
      } catch (e) {
        // Navegador sem conversão (ex.: iPhone antigo): se couber em 16 MB, tenta como está, mas avisa o motivo.
        const motivo = e instanceof Error ? e.message : "não foi possível converter.";
        if (arquivo.size <= 16 * 1024 * 1024 && !/^(O vídeo|Este celular)/.test(motivo)) {
          arquivos.push(arquivo);
          setErro(`Não deu para converter "${arquivo.name}" neste aparelho (${motivo}). Ele vai do jeito que está e o WhatsApp pode recusar.`);
        } else setErro(`"${arquivo.name}": ${motivo}`);
      }
    }
    setEnviandoArquivo(null);
    if (arquivos.length) setAnexos((atual) => ({ contatoId, arquivos: [...(atual?.contatoId === contatoId ? atual.arquivos : []), ...arquivos] }));
  }

  // Botão Enviar / Enter: com arquivos na caixa, envia os arquivos (o texto vai de legenda); sem, envia o texto.
  function enviarTudo() {
    if (anexosDaConversa.length) {
      const arquivos = anexosDaConversa;
      setAnexos(null);
      enviarArquivos(arquivos);
    } else enviar();
  }

  function enviar() {
    const t = texto.trim();
    if (!t || !aberta || pendente) return;
    setTexto("");
    setErro(null);
    pendenteRef.current = { texto: t, contatoId: aberta.id, respondeA: respondendo?.id ?? null };
    setRespondendo(null);
    setPendente({ texto: t, segundos: SEGUNDOS_PARA_DESFAZER });
    relogio.current = setInterval(() => {
      setPendente((p) => (p ? { ...p, segundos: p.segundos - 1 } : p));
    }, 1000);
    setTimeout(() => {
      if (pendenteRef.current?.texto === t) gravarPendente();
    }, SEGUNDOS_PARA_DESFAZER * 1000);
  }

  // Coloca o emoji onde está o cursor no campo de mensagem.
  function colocarEmoji(emoji: string) {
    const campo = campoTexto.current;
    const inicio = campo?.selectionStart ?? texto.length;
    const fim = campo?.selectionEnd ?? texto.length;
    setTexto(texto.slice(0, inicio) + emoji + texto.slice(fim));
    requestAnimationFrame(() => {
      campo?.focus();
      campo?.setSelectionRange(inicio + emoji.length, inicio + emoji.length);
    });
  }

  // Envia um ou vários arquivos (imagem, vídeo, PDF…), um por mensagem, na ordem escolhida.
  // O texto escrito no campo vai junto como legenda do primeiro.
  async function enviarArquivos(arquivos: File[]) {
    if (!aberta || arquivos.length === 0) return;
    const grandes = arquivos.filter((a) => a.size > 16 * 1024 * 1024);
    if (grandes.length) return setErro(`Cada arquivo pode ter no máximo 16 MB. Muito grande: ${grandes.map((a) => a.name).join(", ")}.`);
    const contatoId = aberta.id;
    const supabase = supabaseNavegador();
    let legenda = texto.trim();
    let citada = respondendo?.id ?? null; // a resposta vai no primeiro arquivo
    setRespondendo(null);
    setErro(null);
    for (const [n, arquivo] of arquivos.entries()) {
      setEnviandoArquivo(arquivos.length > 1 ? `Enviando arquivo ${n + 1} de ${arquivos.length}…` : "Enviando arquivo…");
      const nomeLimpo = arquivo.name.normalize("NFD").replace(/[^\w.-]+/g, "_").slice(-80);
      const caminho = `${lojaId}/${contatoId}/${crypto.randomUUID()}-${nomeLimpo}`;
      const pronto = await reduzirFoto(arquivo); // o WhatsApp recusa foto acima de 5 MB
      const envio = await supabase.storage.from("anexos").upload(caminho, pronto, { contentType: pronto.type || undefined });
      const { data, error } = envio.error
        ? { data: null, error: envio.error }
        : await supabase
            .from("mensagens")
            .insert({
              loja_id: lojaId,
              contato_id: contatoId,
              tipo: "arquivo",
              texto: legenda || arquivo.name.slice(0, 200),
              anexo: caminho,
              anexo_nome: arquivo.name.slice(0, 200),
              anexo_tipo: (pronto.type || "application/octet-stream").slice(0, 100),
              enviado_por: usuarioId,
              responde_a: citada,
            })
            .select(CAMPOS_MENSAGEM)
            .single();
      if (error || !data) {
        setEnviandoArquivo(null);
        return setErro(`Não foi possível enviar "${arquivo.name}"${n ? ` (os ${n} anteriores foram enviados)` : ""}. Tente de novo.`);
      }
      if (legenda) {
        setTexto("");
        legenda = "";
      }
      citada = null;
      const m = paraMensagem(data);
      if (contatoId === abertaIdRef.current) setMensagens((lista) => (lista.some((x) => x.id === m.id) ? lista : [...lista, m]));
      setContatos((lista) => lista.map((c) => (c.id === contatoId ? { ...c, ultima: { texto: `📎 ${m.texto}`, direcao: m.direcao, criadaEm: m.criadaEm } } : c)));
      despachar(m.id);
    }
    setEnviandoArquivo(null);
  }

  function desfazer() {
    if (relogio.current) clearInterval(relogio.current);
    relogio.current = null;
    if (pendenteRef.current) {
      setTexto(pendenteRef.current.texto); // volta para o campo para corrigir
      setRespondendo(mensagens.find((x) => x.id === pendenteRef.current?.respondeA) ?? null);
    }
    pendenteRef.current = null;
    setPendente(null);
  }

  // Abre o PDF do catálogo com um link temporário (10 minutos), só para conferir.
  async function abrirPdf(arquivo: string) {
    const aba = window.open("", "_blank"); // abre antes de esperar o link, senão o navegador bloqueia
    const { data, error } = await supabaseNavegador().storage.from("catalogos").createSignedUrl(arquivo, 600);
    if (error || !data) {
      aba?.close();
      return setErro("Não foi possível abrir o arquivo. Ele pode ter sido apagado do Catálogo.");
    }
    if (aba) aba.location.href = data.signedUrl;
  }

  // Alterações no negócio feitas pela ficha ao lado da conversa.
  async function mudarNegocio(campos: Record<string, unknown>, local: Partial<NonNullable<ContatoConversa["negocio"]>>) {
    if (!aberta?.negocio) return;
    const { error } = await supabaseNavegador().from("negocios").update(campos).eq("id", aberta.negocio.id);
    if (error) return setErro("Não foi possível salvar a alteração. Tente de novo.");
    setContatos((lista) => lista.map((c) => (c.id === aberta.id && c.negocio ? { ...c, negocio: { ...c.negocio, ...local } } : c)));
  }

  // Lápis do valor: salva o valor do negócio sem sair da conversa (vazio = sem valor).
  async function salvarValor() {
    if (valorEditado === null) return;
    const valor = lerValor(valorEditado);
    if (valor != null && (Number.isNaN(valor) || valor < 0)) return setErro("Valor inválido. Exemplo: 1.500,00");
    await mudarNegocio({ valor }, { valor });
    setValorEditado(null);
  }

  // "Assumir conversa": a Assistente IA para de responder este cliente (e "Devolver para a IA" religa).
  async function mudarIa(pausar: boolean) {
    if (!aberta) return;
    const { error } = await supabaseNavegador().from("contatos").update({ ia_pausada: pausar }).eq("id", aberta.id);
    if (error) return setErro("Não foi possível mudar a assistente nesta conversa. Tente de novo.");
    setContatos((lista) => lista.map((c) => (c.id === aberta.id ? { ...c, iaPausada: pausar } : c)));
  }

  // Nome do contato no CRM (a loja pode trocar o nome do perfil do WhatsApp por um mais claro).
  async function renomear(nome: string) {
    if (!aberta || !nome || nome === aberta.nome) return;
    const { error } = await supabaseNavegador().from("contatos").update({ nome }).eq("id", aberta.id);
    if (error) return setErro("Não foi possível salvar o nome. Tente de novo.");
    setContatos((lista) => lista.map((c) => (c.id === aberta.id ? { ...c, nome } : c)));
  }

  // Origem do lead (ex.: contato que veio do celular sem origem): salva no contato e vale também no Negócios.
  async function mudarOrigem(valor: string | null) {
    if (!aberta) return;
    const { error } = await supabaseNavegador().from("contatos").update({ origem: valor }).eq("id", aberta.id);
    if (error) return setErro("Não foi possível salvar a origem. Tente de novo.");
    setContatos((lista) => lista.map((c) => (c.id === aberta.id ? { ...c, origem: valor } : c)));
  }

  // Agência que trouxe o lead: salva no contato.
  async function mudarAgencia(valor: string | null) {
    if (!aberta) return;
    const { error } = await supabaseNavegador().from("contatos").update({ agencia: valor }).eq("id", aberta.id);
    if (error) return setErro("Não foi possível salvar a agência. Tente de novo.");
    setContatos((lista) => lista.map((c) => (c.id === aberta.id ? { ...c, agencia: valor } : c)));
  }

  // Observações do cliente: salvas no contato quando o campo perde o foco.
  async function salvarObservacao(texto: string) {
    if (!aberta || texto === aberta.observacao) return;
    const { error } = await supabaseNavegador().from("contatos").update({ observacao: texto }).eq("id", aberta.id);
    if (error) return setErro("Não foi possível salvar as observações. Tente de novo.");
    setContatos((lista) => lista.map((c) => (c.id === aberta.id ? { ...c, observacao: texto } : c)));
  }

  // Contato sem negócio: cria o negócio na etapa escolhida, com quem clicou como responsável.
  async function colocarNoFunil(faseId: string) {
    if (!aberta || aberta.negocio) return;
    setCriandoNegocio(true);
    const { data, error } = await supabaseNavegador()
      .from("negocios")
      .insert({ loja_id: lojaId, contato_id: aberta.id, fase_id: faseId, vendedor_id: usuarioId })
      .select("id, ultima_resposta")
      .single();
    setCriandoNegocio(false);
    if (error || !data) return setErro("Não foi possível colocar no funil. Tente de novo.");
    const negocio = { id: data.id, faseId, valor: null, vendedorId: usuarioId, tags: [] as string[], ultimaResposta: data.ultima_resposta };
    setContatos((lista) => lista.map((c) => (c.id === aberta.id ? { ...c, negocio } : c)));
  }

  const fase = fases.find((f) => f.id === aberta?.negocio?.faseId);
  const parado = aberta?.negocio && fase ? estaParado(fase.alertaDias, new Date(aberta.negocio.ultimaResposta)) : false;
  // Janela de 24 h do WhatsApp: só vale com o WhatsApp oficial ligado.
  const ultimaDoCliente = [...mensagens].reverse().find((m) => m.direcao === "entrada");
  const janela = janelaWhatsApp(ultimaDoCliente ? new Date(ultimaDoCliente.criadaEm) : null, agora);
  const janelaFechada = whatsappLigado && !janela;
  const diasSemResposta = aberta?.negocio ? diasDesde(new Date(aberta.negocio.ultimaResposta)) : 0;
  const filtro = "h-[34px] min-w-0 flex-1 rounded-lg border border-linha bg-white px-2 text-xs font-semibold";
  const todasTags = largura >= 440; // esticou a lista: cabe mostrar todas as tags

  return (
    <div className="flex h-full min-h-0 flex-1 bg-white">
      {/* ===== Lista de conversas ===== */}
      <aside
        style={{ "--lista": `${largura}px` } as React.CSSProperties}
        className={`${telaCelular === "lista" ? "flex" : "hidden"} relative w-full shrink-0 flex-col border-r border-linha md:flex md:w-(--lista)`}
      >
        {/* Borda arrastável: estica ou encolhe a lista (dois cliques volta ao tamanho normal). */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Arraste para mudar a largura da lista de conversas"
          title="Arraste para esticar a lista · dois cliques volta ao normal"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            arrasto.current = { x: e.clientX, largura };
          }}
          onPointerMove={(e) => {
            if (arrasto.current) setLargura(limitarLargura(arrasto.current.largura + e.clientX - arrasto.current.x));
          }}
          onPointerUp={() => {
            arrasto.current = null;
            localStorage.setItem("lumi-lista-largura", String(largura));
          }}
          onDoubleClick={() => {
            setLargura(LARGURA_PADRAO);
            localStorage.removeItem("lumi-lista-largura");
          }}
          className="absolute top-0 -right-1 z-10 hidden h-full w-2 cursor-col-resize touch-none hover:bg-azul/20 active:bg-azul/30 md:block"
        />
        <div className="flex flex-col gap-3 px-5 pt-6 pb-4">
          <h1 className="text-2xl font-bold tracking-tight">Conversas</h1>
          <input type="search" value={busca} onChange={(e) => buscar(e.target.value)} placeholder="Buscar nome, telefone ou palavra…" aria-label="Buscar por nome, telefone ou palavra da conversa" className="h-9 rounded-lg border border-linha px-3 text-[13px]" />
          {/* Atalho como no WhatsApp: só as conversas com mensagem do cliente que ninguém abriu ainda. */}
          <div role="group" aria-label="Mostrar conversas" className="flex gap-1.5 text-xs font-semibold">
            {([[false, "Todas"], [true, "Não lidas"]] as const).map(([valor, rotulo]) => (
              <button
                key={rotulo}
                type="button"
                aria-pressed={soNaoLidas === valor}
                onClick={() => setSoNaoLidas(valor)}
                className={`flex h-7 items-center gap-1.5 rounded-full px-3 ${soNaoLidas === valor ? "bg-azul text-white" : "bg-fundo text-cinza hover:text-texto"}`}
              >
                {rotulo}
                {valor && conversasNaoLidas > 0 && (
                  <span className={`flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold ${soNaoLidas ? "bg-white text-azul" : "bg-ganho text-white"}`}>
                    {conversasNaoLidas > 99 ? "99+" : conversasNaoLidas}
                  </span>
                )}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select value={origem} onChange={(e) => setOrigem(e.target.value)} aria-label="Filtrar por origem" className={`${filtro} ${origem ? "border-azul bg-azul-claro text-azul" : ""}`}>
              <option value="">Origem: todas</option>
              {origens.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
            {agencias.length > 0 && (
              <select value={agencia} onChange={(e) => setAgencia(e.target.value)} aria-label="Filtrar por agência" className={`${filtro} ${agencia ? "border-azul bg-azul-claro text-azul" : ""}`}>
                <option value="">Agência: todas</option>
                {agencias.map((t) => <option key={t.id} value={t.nome}>{t.nome}</option>)}
                <option value="-">Sem agência</option>
              </select>
            )}
            <select value={tag} onChange={(e) => setTag(e.target.value)} aria-label="Filtrar por tag" className={`${filtro} ${tag ? "border-azul bg-azul-claro text-azul" : ""}`}>
              <option value="">Tag: todas</option>
              {tagsAndamento.map((t) => <option key={t.id} value={t.nome}>{t.nome}</option>)}
            </select>
            <div className="flex min-w-0 flex-1 gap-1">
              <select
                value={dias.de || dias.ate ? "dias" : mes}
                onChange={(e) => {
                  setMes(e.target.value === "dias" ? "" : e.target.value);
                  setDias({ de: "", ate: "" });
                }}
                aria-label="Filtrar por mês"
                className={`${filtro} ${mes || dias.de || dias.ate ? "border-azul bg-azul-claro text-azul" : ""}`}
              >
                <option value="">Data: todas</option>
                {(dias.de || dias.ate) && (
                  <option value="dias">{dias.de && dias.ate ? (dias.de === dias.ate ? diaCurto(dias.de) : `${diaCurto(dias.de)} a ${diaCurto(dias.ate)}`) : dias.de ? `Desde ${diaCurto(dias.de)}` : `Até ${diaCurto(dias.ate)}`}</option>
                )}
                {meses.map((m) => <option key={m} value={m}>{nomeMes(m)}</option>)}
              </select>
              <button
                type="button"
                onClick={() => setCalendario(!calendario)}
                aria-label="Escolher os dias no calendário"
                aria-expanded={calendario}
                title="Escolher os dias"
                className={`flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-lg border ${calendario || dias.de || dias.ate ? "border-azul bg-azul-claro text-azul" : "border-linha bg-white text-cinza"}`}
              >
                <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" />
                </svg>
              </button>
            </div>
            <select value={faseFiltro} onChange={(e) => setFaseFiltro(e.target.value)} aria-label="Filtrar por etapa do funil" className={`${filtro} ${faseFiltro ? "border-azul bg-azul-claro text-azul" : ""}`}>
              <option value="">Funil: todas</option>
              {fases.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
              <option value="-">Sem negócio</option>
            </select>
            {admin && (
              <select value={vendedorFiltro} onChange={(e) => setVendedorFiltro(e.target.value)} aria-label="Filtrar equipe" className={`${filtro} col-span-2`}>
                <option value="">Filtrar equipe</option>
                <option value="">Toda a equipe</option>
                {membros.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
                <option value="-">Sem responsável</option>
              </select>
            )}
          </div>
          {calendario && (
            <div className="flex flex-col gap-2 rounded-lg border border-linha bg-fundo p-2.5">
              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1 text-[11px] font-semibold text-cinza">
                  De
                  <input type="date" value={dias.de} max={dias.ate || undefined} onChange={(e) => { setDias({ ...dias, de: e.target.value }); setMes(""); }} className="h-[34px] min-w-0 rounded-lg border border-linha bg-white px-2 text-xs text-texto" />
                </label>
                <label className="flex flex-col gap-1 text-[11px] font-semibold text-cinza">
                  Até
                  <input type="date" value={dias.ate} min={dias.de || undefined} onChange={(e) => { setDias({ ...dias, ate: e.target.value }); setMes(""); }} className="h-[34px] min-w-0 rounded-lg border border-linha bg-white px-2 text-xs text-texto" />
                </label>
              </div>
              <div className="flex flex-wrap gap-1.5 text-xs font-semibold">
                {[
                  { rotulo: "Hoje", de: 0, ate: 0 },
                  { rotulo: "Ontem", de: 1, ate: 1 },
                  { rotulo: "Últimos 7 dias", de: 6, ate: 0 },
                ].map((a) => {
                  const dia = (n: number) => diaDe(new Date(Date.now() - n * 86_400_000).toISOString());
                  return (
                    <button key={a.rotulo} type="button" onClick={() => { setDias({ de: dia(a.de), ate: dia(a.ate) }); setMes(""); }} className="rounded-full border border-linha bg-white px-2.5 py-1 text-azul hover:border-azul">
                      {a.rotulo}
                    </button>
                  );
                })}
                <button type="button" onClick={() => setCalendario(false)} className="ml-auto px-1 text-cinza">Fechar</button>
              </div>
            </div>
          )}
          {(origem || agencia || tag || mes || dias.de || dias.ate || faseFiltro || vendedorFiltro || soNaoLidas || busca) && (
            <p className="flex justify-between text-xs text-cinza">
              {visiveis.length} conversa(s) com esses filtros
              <button type="button" onClick={() => { setOrigem(""); setAgencia(""); setTag(""); setMes(""); setDias({ de: "", ate: "" }); setFaseFiltro(""); setVendedorFiltro(""); setSoNaoLidas(false); setBusca(""); }} className="font-semibold text-azul">Limpar</button>
            </p>
          )}
        </div>
        {(arquivadas > 0 || verArquivadas) && (
          <button type="button" onClick={() => setVerArquivadas((v) => !v)} className="flex items-center gap-2 border-y border-linha bg-fundo px-5 py-2.5 text-left text-[13px] font-semibold text-cinza">
            {verArquivadas ? "← Voltar para as conversas" : `Arquivadas (${arquivadas})`}
          </button>
        )}
        <ul className="flex-1 overflow-auto">
          {visiveis.map((c) => {
            const ativa = c.id === abertaId;
            return (
              <li key={c.id} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    abrir(c.id);
                    setTelaCelular("conversa");
                  }}
                  className={`flex w-full gap-3 border-b border-[#f1f3f6] py-3.5 pr-10 pl-5 text-left ${ativa ? "border-l-[3px] border-l-azul bg-azul-claro" : "hover:bg-fundo"}`}
                >
                  <span className={`flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-bold ${ativa ? "bg-azul text-white" : "bg-[#dce6f2] text-marinho"}`}>{iniciais(c.nome)}</span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="flex justify-between gap-2">
                      <span className="truncate text-sm font-bold">{c.nome}</span>
                      <span className={`shrink-0 text-xs ${c.naoLidas ? "font-bold text-ganho" : "text-cinza"}`}>{c.ultima ? quando(c.ultima.criadaEm) : ""}</span>
                    </span>
                    <span className="flex items-center justify-between gap-2">
                      <span className={`truncate text-[13px] ${c.naoLidas ? "font-semibold text-texto" : "text-cinza"}`}>
                        {busca && achados.termo === busca && achados.trechos.has(c.id)
                          ? `🔍 ${achados.trechos.get(c.id)}`
                          : c.ultima ? `${c.ultima.direcao === "saida" ? "Você: " : ""}${c.ultima.texto}` : "Nenhuma mensagem ainda"}
                      </span>
                      {c.naoLidas > 0 && (
                        <span aria-label={`${c.naoLidas} mensagens novas`} className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-ganho px-1.5 text-[11px] font-bold text-white">
                          {c.naoLidas > 99 ? "99+" : c.naoLidas}
                        </span>
                      )}
                    </span>
                    {(c.origem || !!c.negocio?.tags.length) && (
                      // Lista estreita: uma linha (até 2 tags + "+N"). Lista esticada: todas as tags, em linhas arrumadas.
                      <span className={`flex min-w-0 items-center gap-1 pt-1 text-[11px] leading-4 font-semibold ${todasTags ? "flex-wrap" : "overflow-hidden"}`} title={c.negocio?.tags.join(", ") || undefined}>
                        {c.origem && <span className="shrink-0 rounded-full bg-white px-2 py-px whitespace-nowrap text-azul">{c.origem}</span>}
                        {c.negocio?.tags.slice(0, todasTags ? undefined : 2).map((t) => (
                          <Etiqueta key={t} cor={corDaTag(tagsAndamento, t)} className="min-w-0 truncate rounded-full px-2 py-px whitespace-nowrap">{t}</Etiqueta>
                        ))}
                        {!todasTags && (c.negocio?.tags.length ?? 0) > 2 && (
                          <span className="shrink-0 rounded-full bg-fundo px-1.5 py-px text-cinza">+{c.negocio!.tags.length - 2}</span>
                        )}
                      </span>
                    )}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setMenuDe(menuDe === c.id ? null : c.id)}
                  aria-label={`Opções da conversa com ${c.nome}`}
                  aria-expanded={menuDe === c.id}
                  className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-lg leading-none text-cinza hover:bg-white"
                >
                  ⋮
                </button>
                {menuDe === c.id && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setMenuDe(null)} aria-hidden="true" />
                    <div role="menu" className="absolute top-[calc(50%+16px)] right-2 z-20 flex w-52 flex-col overflow-hidden rounded-lg border border-linha bg-white py-1 text-[13px] shadow-xl">
                      {!c.naoLidas && (
                        <button type="button" role="menuitem" onClick={() => marcarNaoLida(c.id)} className="px-3.5 py-2 text-left hover:bg-fundo">Marcar como não lida</button>
                      )}
                      <button type="button" role="menuitem" onClick={() => arquivar(c.id, !estaArquivada(c))} className="px-3.5 py-2 text-left hover:bg-fundo">
                        {estaArquivada(c) ? "Desarquivar conversa" : "Arquivar conversa"}
                      </button>
                    </div>
                  </>
                )}
              </li>
            );
          })}
          {buscandoNoBanco && <li className="px-5 py-3 text-xs text-cinza">Procurando…</li>}
          {temMais && !verArquivadas && (
            <li className="px-5 py-4">
              <button
                type="button"
                onClick={carregarMais}
                disabled={carregandoMais}
                className="h-9 w-full rounded-lg border border-linha bg-white text-[13px] font-semibold text-azul disabled:opacity-50"
              >
                {carregandoMais ? "Carregando…" : "Carregar conversas mais antigas"}
              </button>
            </li>
          )}
          {visiveis.length === 0 && !buscandoNoBanco && (
            <li className="px-5 py-4 text-sm text-cinza">
              {verArquivadas ? "Nenhuma conversa arquivada." : contatos.length === 0 ? "Nenhum contato ainda. Crie um negócio ou contato primeiro." : soNaoLidas && conversasNaoLidas === 0 ? "Nenhuma conversa não lida. Tudo em dia!" : "Nenhuma conversa com esses filtros."}
            </li>
          )}
        </ul>
      </aside>

      {/* ===== Conversa ===== */}
      <section
        className={`${telaCelular === "conversa" ? "flex" : "hidden"} relative min-w-0 flex-1 flex-col bg-fundo md:flex`}
        // Arrastar fotos, vídeos ou arquivos do computador para cima da conversa envia para o cliente.
        onDragOver={(e) => {
          if (!aberta || !e.dataTransfer.types.includes("Files")) return;
          e.preventDefault();
          setArrastando(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setArrastando(false);
        }}
        onDrop={(e) => {
          if (!aberta || !e.dataTransfer.files.length) return;
          e.preventDefault();
          setArrastando(false);
          if (enviandoArquivo || pendente || janelaFechada) return setErro("Não dá para enviar arquivo agora (janela de 24 h fechada ou outro envio em andamento).");
          anexar([...e.dataTransfer.files]);
        }}
      >
        {arrastando && (
          <div className="pointer-events-none absolute inset-3 z-30 flex items-center justify-center rounded-xl border-2 border-dashed border-azul bg-azul-claro/90 text-sm font-semibold text-azul">
            Solte aqui para anexar à mensagem
          </div>
        )}
        {!aberta ? (
          <p className="m-auto text-sm text-cinza">Escolha uma conversa na lista.</p>
        ) : (
          <>
            <header className="flex items-center gap-3 border-b border-linha bg-white px-4 py-3 md:px-6 md:py-4">
              <button type="button" onClick={() => setTelaCelular("lista")} aria-label="Voltar para a lista" className="-ml-1 p-1 text-xl text-cinza md:hidden">←</button>
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-azul text-sm font-bold text-white">{iniciais(aberta.nome)}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-bold">{aberta.nome}</p>
                <p className="text-xs text-cinza">WhatsApp · {formatarTelefone(aberta.telefone)}{aberta.origem ? ` · via ${aberta.origem}` : ""}</p>
              </div>
              {whatsappLigado && janela ? (
                <span className="hidden rounded-md bg-ganho-claro px-2.5 py-1.5 text-xs font-bold text-ganho sm:inline">Janela aberta · {janela}</span>
              ) : (
                parado && <span className="hidden rounded-md bg-alerta-claro px-2.5 py-1.5 text-xs font-bold text-alerta sm:inline">Cliente não responde há {textoDias(diasSemResposta)}</span>
              )}
              {iaLigada && whatsappLigado && (
                <button
                  type="button"
                  onClick={() => mudarIa(!aberta.iaPausada)}
                  title={aberta.iaPausada ? "A assistente volta a responder este cliente" : "A assistente para de responder este cliente"}
                  className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${aberta.iaPausada ? "border border-linha text-azul" : "bg-azul text-white"}`}
                >
                  {aberta.iaPausada ? "Devolver para a IA" : "Assumir conversa"}
                </button>
              )}
              <button type="button" onClick={() => setTelaCelular("ficha")} className="shrink-0 rounded-lg border border-linha px-2.5 py-1.5 text-xs font-semibold lg:hidden">
                Ficha
              </button>
            </header>

            {!whatsappLigado && (
              <p className="border-b border-[#fad9c4] bg-alerta-claro px-4 py-2 text-xs md:px-6 text-[#7c2d12]">
                <strong>WhatsApp ainda não conectado.</strong> As mensagens ficam guardadas aqui. O dono da loja conecta o WhatsApp em Admin.
              </p>
            )}

            <div className="flex flex-1 flex-col gap-3 overflow-auto px-4 py-5 md:px-6" aria-live="polite">
              {carregando && <p className="text-center text-xs text-cinza">Carregando…</p>}
              {!carregando && mensagens.length === 0 && !pendente && <p className="m-auto text-sm text-cinza">Nenhuma mensagem ainda. Escreva a primeira abaixo.</p>}
              {mensagens.map((m, i) => {
                const novoDia = i === 0 || formatarData(new Date(mensagens[i - 1].criadaEm)) !== formatarData(new Date(m.criadaEm));
                const minha = m.direcao === "saida";
                return (
                  <div key={m.id} className="flex flex-col gap-3">
                    {novoDia && <span className="self-center rounded-full bg-linha px-2.5 py-0.5 text-[11px] font-semibold text-cinza">{formatarData(new Date(m.criadaEm))}</span>}
                    <div id={`msg-${m.id}`} className={`flex max-w-[460px] scroll-mt-4 flex-col gap-1 ${minha ? "self-end items-end" : "self-start"}`}>
                      {m.anuncio && <CartaoAnuncio anuncio={m.anuncio} />}
                      <div
                        className={`group relative rounded-xl py-2.5 pr-7 pl-3.5 text-sm leading-5 whitespace-pre-wrap ${
                          m.tipo !== "texto" && m.tipo !== "arquivo" ? "border-l-4 border-l-white/60" : ""
                        } ${minha ? "rounded-br-sm bg-azul text-white" : "rounded-bl-sm border border-linha bg-white"}`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setRespondendo(m);
                            campoTexto.current?.focus();
                          }}
                          title="Responder"
                          aria-label="Responder esta mensagem"
                          className={`absolute top-1 right-1 flex size-5 items-center justify-center rounded-md ${minha ? "bg-white/15 text-white hover:bg-white/30" : "bg-fundo text-cinza hover:bg-linha hover:text-texto"}`}
                        >
                          <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 17l-5-5 5-5M20 18v-2a4 4 0 0 0-4-4H4" /></svg>
                        </button>
                        {m.respondeA && (
                          <Citacao original={mensagens.find((x) => x.id === m.respondeA) ?? null} cliente={aberta.nome} minha={minha} />
                        )}
                        {m.tipo === "orcamento" && <p className="pb-1 text-[11px] font-bold uppercase tracking-wider text-[#c9daf0]">Orçamento</p>}
                        {m.pelaIa && <p className="pb-1 text-[11px] font-bold uppercase tracking-wider text-[#c9daf0]">✦ IA</p>}
                        {m.tipo === "modelo" && <p className="pb-1 text-[11px] font-bold uppercase tracking-wider text-[#c9daf0]">Mensagem modelo</p>}
                        {!(m.anexo && m.texto === m.anexo.nome) && m.texto}
                        {m.anexo && <Anexo anexo={m.anexo} minha={minha} />}
                        {m.tipo === "orcamento_pdf" && m.orcamentoId && !m.anexo && (
                          // O PDF vai como anexo para o cliente quando o WhatsApp estiver ligado; aqui a equipe confere.
                          <span className="mt-2 flex items-center gap-2.5 rounded-lg bg-white/15 p-2.5 whitespace-normal">
                            <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-white text-[10px] font-bold text-perdido">PDF</span>
                            <span className="min-w-0 flex-1 font-semibold">Orçamento em PDF</span>
                            <a href={`/imprimir/orcamento/${m.orcamentoId}`} target="_blank" rel="noreferrer" className="shrink-0 rounded-md bg-white px-2.5 py-1 text-xs font-semibold text-azul">
                              Abrir PDF
                            </a>
                          </span>
                        )}
                        {m.catalogo && (
                          // O PDF vai como anexo para o cliente; aqui aparece como um cartão em vez do link comprido.
                          <span className="mt-2 flex items-center gap-2.5 rounded-lg bg-white/15 p-2.5 whitespace-normal">
                            <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-white text-[10px] font-bold uppercase text-perdido">{extensao(m.catalogo.arquivo)}</span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate font-semibold">{m.catalogo.titulo}</span>
                              <span className="block text-xs opacity-80">{m.catalogo.fornecedor}</span>
                            </span>
                            <button type="button" onClick={() => abrirPdf(m.catalogo!.arquivo)} className="shrink-0 rounded-md bg-white px-2.5 py-1 text-xs font-semibold text-azul">
                              Abrir
                            </button>
                          </span>
                        )}
                      </div>
                      {m.orcamentoId && (
                        <Link href={`/orcamentos/${m.orcamentoId}`} className="text-xs font-semibold text-azul hover:underline">
                          Abrir orçamento no CRM <span className="font-normal text-cinza">(só a equipe vê)</span>
                        </Link>
                      )}
                      {(m.reacaoCliente || m.reacaoLoja) && (
                        <span className="-mt-2.5 flex gap-1" aria-label="Reações">
                          {m.reacaoCliente && <span title="Reação do cliente" className="rounded-full border border-linha bg-white px-1.5 text-sm leading-6 shadow-sm">{m.reacaoCliente}</span>}
                          {m.reacaoLoja && (
                            <button type="button" onClick={() => reagir(m, m.reacaoLoja!)} title="Sua reação (toque para tirar)" className="rounded-full border border-azul bg-azul-claro px-1.5 text-sm leading-6 shadow-sm">{m.reacaoLoja}</button>
                          )}
                        </span>
                      )}
                      {reagindo === m.id && (
                        <span className="flex gap-0.5 rounded-full border border-linha bg-white px-1.5 py-1 shadow-md" role="group" aria-label="Escolher reação">
                          {REACOES.map((e) => (
                            <button key={e} type="button" onClick={() => reagir(m, e)} className={`size-8 rounded-full text-lg hover:bg-fundo ${m.reacaoLoja === e ? "bg-azul-claro" : ""}`}>{e}</button>
                          ))}
                          <button type="button" onClick={() => setTodosEmojis(!todosEmojis)} aria-label="Mais emojis" title="Mais emojis" className={`size-8 rounded-full text-lg font-bold text-cinza hover:bg-fundo ${todosEmojis ? "bg-azul-claro" : ""}`}>+</button>
                        </span>
                      )}
                      {reagindo === m.id && todosEmojis && (
                        <div className="overflow-hidden rounded-xl shadow-lg">
                          <SeletorEmoji aoEscolher={(e) => { setTodosEmojis(false); reagir(m, e); }} aoFechar={() => setTimeout(() => setTodosEmojis(false), 0)} />
                        </div>
                      )}
                      <span className="flex items-center gap-1.5 text-[11px] text-cinza">
                        {whatsappLigado && (!minha || ["enviada", "entregue", "lida"].includes(m.status)) && (
                          <button type="button" onClick={() => { setReagindo(reagindo === m.id ? null : m.id); setTodosEmojis(false); }} aria-label="Reagir com emoji" title="Reagir" className="rounded-full px-1 text-[13px] leading-4 opacity-60 hover:bg-fundo hover:opacity-100">
                            ☺+
                          </button>
                        )}
                        {hora(m.criadaEm)}
                        {minha && (
                          {
                            aguardando_whatsapp: " · ⏳ aguardando WhatsApp",
                            enviada: " · ✓ Enviada",
                            entregue: " · ✓✓ Entregue",
                            lida: <span className="font-semibold text-azul"> · ✓✓ Lida</span>,
                            erro: <span className="font-semibold text-perdido"> · ⚠ Não enviada</span>,
                          }[m.status]
                        )}
                      </span>
                      {minha && m.status === "erro" && m.erro && <span className="max-w-[320px] text-right text-[11px] text-perdido">{m.erro}</span>}
                    </div>
                  </div>
                );
              })}
              {pendente && (
                <div className="flex max-w-[460px] flex-col items-end gap-1.5 self-end">
                  <div className="rounded-xl rounded-br-sm border-[1.5px] border-dashed border-azul bg-white px-3.5 py-2.5 text-sm leading-5 whitespace-pre-wrap">{pendente.texto}</div>
                  <div className="flex items-center gap-2.5">
                    <span className="text-xs font-semibold text-cinza">Enviando em {Math.max(pendente.segundos, 0)}s…</span>
                    <button type="button" onClick={desfazer} className="rounded-md bg-azul px-2.5 py-1 text-xs font-bold text-white">Desfazer</button>
                  </div>
                </div>
              )}
              <div ref={fimDaConversa} />
            </div>

            {respondendo && (
              <div className="flex items-center gap-2 border-t border-linha bg-white px-4 pt-3 md:px-6">
                <div className="min-w-0 flex-1">
                  <Citacao original={respondendo} cliente={aberta.nome} minha={false} />
                </div>
                <button type="button" onClick={() => setRespondendo(null)} aria-label="Cancelar resposta" title="Cancelar resposta" className="shrink-0 rounded-full p-1 text-lg leading-none text-cinza hover:bg-fundo">×</button>
              </div>
            )}
            {anexosDaConversa.length > 0 && (
              <ArquivosEscolhidos
                arquivos={anexosDaConversa}
                aoTirar={(n) => setAnexos((a) => (a ? { ...a, arquivos: a.arquivos.filter((_, i) => i !== n) } : a))}
              />
            )}
            {enviandoArquivo && <p role="status" className="bg-azul-claro px-6 py-2 text-[13px] font-semibold text-azul">{enviandoArquivo}</p>}
            {erro && <p role="alert" className="bg-perdido-claro px-6 py-2 text-[13px] text-perdido">{erro}</p>}
            {janelaFechada && (
              <div className="flex items-start gap-2.5 border-t border-linha bg-white px-4 pt-3.5 md:px-6">
                <p className="flex-1 rounded-[10px] border border-[#fad9c4] bg-alerta-claro px-3 py-2.5 text-xs leading-[18px] text-[#7c2d12]">
                  <strong>A janela de 24 h fechou.</strong>{" "}
                  {ultimaDoCliente ? `${aberta.nome.split(" ")[0]} não responde há mais de 24 h.` : `${aberta.nome.split(" ")[0]} ainda não mandou mensagem pelo WhatsApp.`}{" "}
                  Pela regra do WhatsApp, agora só dá para enviar uma mensagem modelo aprovada.
                </p>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                enviarTudo();
              }}
              className="relative flex flex-wrap items-end gap-2 border-t border-linha bg-white px-3 py-3 md:flex-nowrap md:gap-2.5 md:px-6 md:py-3.5"
            >
              {escolhendoModelo && (
                <EscolherModelo
                  lojaId={lojaId}
                  lojaNome={lojaNome}
                  cliente={aberta.nome}
                  negocioId={aberta.negocio?.id ?? null}
                  aoEnviar={enviarModelo}
                  aoFechar={() => setEscolhendoModelo(false)}
                />
              )}
              <Emojis aoEscolher={colocarEmoji} />
              <label
                title="Enviar arquivos, imagens ou vídeos (pode escolher vários)"
                className={`flex size-[42px] shrink-0 cursor-pointer items-center justify-center rounded-lg border border-linha ${enviandoArquivo || pendente || janelaFechada ? "pointer-events-none opacity-50" : ""}`}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M21 11.5l-8.6 8.6a5 5 0 0 1-7.1-7.1l8.6-8.6a3.3 3.3 0 0 1 4.7 4.7l-8.6 8.6a1.7 1.7 0 0 1-2.4-2.4l7.9-7.9" /></svg>
                <span className="sr-only">Enviar arquivo, imagem ou vídeo</span>
                <input
                  type="file"
                  multiple
                  className="sr-only"
                  onChange={(e) => {
                    const arquivos = [...(e.target.files ?? [])];
                    e.target.value = "";
                    anexar(arquivos);
                  }}
                />
              </label>
              <textarea
                ref={campoTexto}
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                // Colar (Ctrl+V) uma imagem copiada coloca o arquivo na caixa, para conferir antes de enviar.
                onPaste={(e) => {
                  const arquivos = [...e.clipboardData.files];
                  if (!arquivos.length || enviandoArquivo || pendente || janelaFechada) return;
                  e.preventDefault();
                  anexar(arquivos);
                }}
                onKeyDown={(e) => {
                  // No computador: Enter envia e Shift+Enter pula linha. No celular (tela de toque) o Enter
                  // pula linha, como no WhatsApp; para enviar, usa o botão de enviar.
                  const celular = window.matchMedia("(pointer: coarse)").matches;
                  if (e.key === "Enter" && !e.shiftKey && !celular && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    enviarTudo();
                  }
                }}
                rows={1}
                maxLength={4000}
                disabled={janelaFechada}
                placeholder={janelaFechada ? "Texto livre volta quando o cliente responder" : "Escreva uma mensagem…"}
                aria-label="Mensagem"
                className="order-first max-h-[50vh] min-h-[42px] min-w-0 flex-1 basis-full resize-none overflow-y-auto rounded-lg border border-linha px-3.5 py-2.5 text-sm outline-azul disabled:bg-fundo md:order-none md:basis-auto"
              />
              {aberta.negocio && (
                <button
                  type="button"
                  onClick={async () => {
                    const id = await criarOrcamento({ lojaId, negocioId: aberta.negocio!.id, clienteNome: aberta.nome, usuarioId });
                    if (id) router.push(`/orcamentos/${id}`);
                    else setErro("Não foi possível criar o orçamento. Tente de novo.");
                  }}
                  className="flex h-[42px] items-center rounded-lg border border-linha px-3.5 text-[13px] font-semibold"
                >
                  Novo orçamento
                </button>
              )}
              <GravarAudio desativado={janelaFechada || !!pendente || !!enviandoArquivo} aoGravar={(arquivo) => enviarArquivos([arquivo])} aoErro={setErro} />
              {janelaFechada && (
                <button type="button" onClick={() => setEscolhendoModelo(!escolhendoModelo)} className="flex h-[42px] shrink-0 items-center gap-2 rounded-lg bg-azul px-4 text-[13px] font-semibold text-white">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8zM14 3v5h5M9 13h6M9 17h4" /></svg>
                  Escolher mensagem modelo
                </button>
              )}
              <button type="submit" disabled={(!texto.trim() && !anexosDaConversa.length) || !!pendente || !!enviandoArquivo || janelaFechada} aria-label="Enviar mensagem" className="ml-auto flex size-[42px] md:ml-0 items-center justify-center rounded-lg bg-azul text-white disabled:opacity-50">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M4 12l16-8-6 16-2-7z" /></svg>
              </button>
            </form>
          </>
        )}
      </section>

      {/* ===== Ficha do lead ===== */}
      {aberta && (
        <aside className={`${telaCelular === "ficha" ? "flex w-full" : "hidden"} shrink-0 flex-col gap-5 overflow-auto border-l border-linha bg-white px-5 py-6 lg:flex lg:w-[280px]`}>
          <button type="button" onClick={() => setTelaCelular("conversa")} className="self-start text-sm font-semibold text-azul lg:hidden">← Voltar para a conversa</button>
          {aberta.negocio ? (
            <>
              <div className="flex flex-col gap-1.5">
                <p className="text-[11px] font-bold uppercase tracking-widest text-cinza">Negócio</p>
                {valorEditado === null ? (
                  <div className="flex items-center gap-1.5">
                    <p className="text-[22px] font-bold tracking-tight">{aberta.negocio.valor != null ? formatarReal(aberta.negocio.valor) : "Sem valor"}</p>
                    <button type="button" onClick={() => setValorEditado(valorParaCampo(aberta.negocio!.valor))} title="Editar valor" aria-label="Editar o valor do negócio" className="shrink-0 rounded-md p-1.5 text-azul hover:bg-azul-claro">
                      <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
                      </svg>
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    <span className="flex h-10 items-center rounded-lg border border-linha focus-within:outline-2 focus-within:outline-azul">
                      <span className="pl-3 text-sm font-semibold text-cinza">R$</span>
                      <input
                        value={valorEditado}
                        onChange={(e) => setValorEditado(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            salvarValor();
                          } else if (e.key === "Escape") setValorEditado(null);
                        }}
                        inputMode="decimal"
                        placeholder="0,00"
                        autoFocus
                        aria-label="Valor do negócio"
                        className="h-full min-w-0 flex-1 rounded-r-lg px-2 text-sm outline-none"
                      />
                    </span>
                    <div className="flex gap-2">
                      <button type="button" onClick={salvarValor} className="h-9 flex-1 rounded-lg bg-azul text-[13px] font-semibold text-white">Salvar</button>
                      <button type="button" onClick={() => setValorEditado(null)} className="h-9 rounded-lg px-2 text-[13px] font-semibold text-cinza">Cancelar</button>
                    </div>
                  </div>
                )}
                <select
                  value={aberta.negocio.faseId}
                  onChange={(e) => mudarNegocio({ fase_id: e.target.value }, { faseId: e.target.value })}
                  aria-label="Fase do negócio"
                  className="h-9 rounded-lg border border-linha bg-white px-2.5 text-[13px] font-semibold"
                >
                  {fases.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
                </select>
              </div>
              <div className="flex flex-col gap-1.5 text-[13px] text-cinza">
                Tags
                <EscolherTags
                  valor={aberta.negocio.tags}
                  opcoes={tagsAndamento}
                  lojaId={lojaId}
                  podeCriar={podeCriarTag}
                  aoMudar={(tags) => mudarNegocio({ tags }, { tags })}
                  aoCriarOpcao={(t) => setTagsAndamento((l) => [...l, t])}
                />
              </div>
              <label className="flex flex-col gap-1.5 text-[13px] text-cinza">
                Vendedor responsável
                <select
                  value={aberta.negocio.vendedorId ?? ""}
                  onChange={(e) => mudarNegocio({ vendedor_id: e.target.value || null }, { vendedorId: e.target.value || null })}
                  className="h-9 rounded-lg border border-linha bg-white px-2.5 text-[13px] font-semibold text-texto"
                >
                  <option value="">Sem responsável</option>
                  {membros.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
                </select>
              </label>
              <div className="flex flex-col gap-2 rounded-xl bg-fundo p-3.5">
                <p className="text-[11px] font-bold uppercase tracking-widest text-cinza">Última resposta do cliente</p>
                <p className="text-sm font-semibold">{diasSemResposta === 0 ? "Hoje" : `Há ${textoDias(diasSemResposta)}`}</p>
              </div>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                colocarNoFunil(String(new FormData(e.currentTarget).get("fase")));
              }}
              className="flex flex-col gap-2"
            >
              <p className="text-[11px] font-bold uppercase tracking-widest text-cinza">Negócio</p>
              <p className="text-sm text-cinza">Este contato ainda não está no funil.</p>
              <select name="fase" defaultValue={fases[0]?.id} aria-label="Etapa do funil" className="h-9 rounded-lg border border-linha bg-white px-2.5 text-[13px] font-semibold">
                {fases.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
              </select>
              <button type="submit" disabled={criandoNegocio} className="h-9 rounded-lg bg-azul text-[13px] font-semibold text-white disabled:opacity-50">
                Colocar no funil
              </button>
            </form>
          )}
          <div className="flex flex-col gap-1 text-[13px]">
            <p className="text-[11px] font-bold uppercase tracking-widest text-cinza">Dados</p>
            <label className="flex flex-col gap-1">
              <span className="text-cinza">Nome</span>
              <input
                key={`${aberta.id}-${aberta.nome}`}
                defaultValue={aberta.nome}
                onBlur={(e) => {
                  const nome = e.target.value.trim();
                  if (!nome) e.target.value = aberta.nome; // nome vazio não salva
                  else renomear(nome);
                }}
                onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                maxLength={120}
                className="h-8 rounded-md border border-linha bg-white px-2 text-[13px] font-semibold"
              />
            </label>
            <label className="flex items-center justify-between gap-2">
              <span className="text-cinza">Origem</span>
              <select
                value={aberta.origem ?? ""}
                onChange={(e) => mudarOrigem(e.target.value || null)}
                className="h-8 min-w-0 max-w-[150px] rounded-md border border-linha bg-white px-1.5 text-[13px] font-semibold"
              >
                <option value="">Não informada</option>
                {origensLoja.map((t) => <option key={t.id} value={t.nome}>{t.nome}</option>)}
                {aberta.origem && !origensLoja.some((t) => t.nome === aberta.origem) && <option value={aberta.origem}>{aberta.origem}</option>}
              </select>
            </label>
            {(agencias.length > 0 || aberta.agencia) && (
              <label className="flex items-center justify-between gap-2">
                <span className="text-cinza">Agência</span>
                <select
                  value={aberta.agencia ?? ""}
                  onChange={(e) => mudarAgencia(e.target.value || null)}
                  className="h-8 min-w-0 max-w-[150px] rounded-md border border-linha bg-white px-1.5 text-[13px] font-semibold"
                >
                  <option value="">Sem agência</option>
                  {agencias.map((t) => <option key={t.id} value={t.nome}>{t.nome}</option>)}
                  {aberta.agencia && !agencias.some((t) => t.nome === aberta.agencia) && <option value={aberta.agencia}>{aberta.agencia}</option>}
                </select>
              </label>
            )}
            <p className="flex justify-between"><span className="text-cinza">Entrada</span><span className="font-semibold">{formatarData(new Date(aberta.criadoEm))}</span></p>
            <label className="mt-2 flex flex-col gap-1.5">
              <span className="text-cinza">Observações</span>
              <textarea
                key={aberta.id}
                defaultValue={aberta.observacao}
                onBlur={(e) => salvarObservacao(e.target.value.trim())}
                maxLength={500}
                rows={4}
                placeholder="Adicione informações do cliente"
                className="resize-y rounded-lg border border-linha bg-white px-2.5 py-2 text-[13px] leading-5"
              />
            </label>
            <Lembretes key={`lembretes-${aberta.id}`} contatoId={aberta.id} lojaId={lojaId} />
          </div>
        </aside>
      )}
    </div>
  );
}

// Arquivos na caixa de mensagem, esperando o Enviar: miniatura das fotos, nome dos outros, e um × para tirar.
// Mensagem citada ("Responder"): quem escreveu e o começo do texto. Clicar leva até a mensagem original.
function Citacao({ original, cliente, minha }: { original: Mensagem | null; cliente: string; minha: boolean }) {
  const autor = !original ? "" : original.direcao === "saida" ? "Você" : cliente.split(" ")[0];
  const texto = !original
    ? "Mensagem anterior"
    : original.anexo && original.texto === original.anexo.nome
      ? `📎 ${original.anexo.tipo.startsWith("audio") ? "Áudio" : original.anexo.tipo.startsWith("image") ? "Foto" : original.anexo.tipo.startsWith("video") ? "Vídeo" : original.anexo.nome}`
      : original.texto;
  return (
    <button
      type="button"
      onClick={() => original && document.getElementById(`msg-${original.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" })}
      className={`mb-1.5 flex w-full flex-col rounded-md border-l-4 px-2.5 py-1.5 text-left text-xs whitespace-normal ${
        minha ? "border-white/70 bg-white/15 text-white" : "border-azul bg-fundo text-texto"
      }`}
    >
      {autor && <span className={`font-bold ${minha ? "" : "text-azul"}`}>{autor}</span>}
      <span className={`line-clamp-2 ${minha ? "opacity-90" : "text-cinza"}`}>{texto}</span>
    </button>
  );
}

function ArquivosEscolhidos({ arquivos, aoTirar }: { arquivos: File[]; aoTirar: (n: number) => void }) {
  return (
    <div className="flex gap-2 overflow-x-auto border-t border-linha bg-white px-3 pt-3 md:px-6">
      {arquivos.map((a, n) => (
        <div key={`${a.name}-${a.size}-${n}`} className="relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-linha bg-fundo" title={a.name}>
          {a.type.startsWith("image/") ? (
            <Miniatura arquivo={a} />
          ) : (
            <span className="px-1.5 text-center text-[10px] font-semibold leading-tight break-all text-cinza">
              {a.type.startsWith("video/") ? "🎬 " : "📄 "}
              {a.name.slice(0, 40)}
            </span>
          )}
          <button
            type="button"
            onClick={() => aoTirar(n)}
            aria-label={`Tirar ${a.name}`}
            className="absolute top-1 right-1 flex size-5 items-center justify-center rounded-full bg-black/60 text-xs leading-none text-white"
          >
            ×
          </button>
        </div>
      ))}
      <p className="self-center text-xs text-cinza">Confira e clique em enviar. O texto vai como legenda.</p>
    </div>
  );
}

function Miniatura({ arquivo }: { arquivo: File }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const u = URL.createObjectURL(arquivo);
    setUrl(u); // eslint-disable-line react-hooks/set-state-in-effect -- link temporário da prévia, criado e liberado aqui
    return () => URL.revokeObjectURL(u);
  }, [arquivo]);
  // eslint-disable-next-line @next/next/no-img-element -- prévia local do arquivo (blob:), antes de enviar
  return url ? <img src={url} alt="" className="size-full object-cover" /> : null;
}

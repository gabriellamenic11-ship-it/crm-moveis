"use client";

import { useState } from "react";
import { camposFaltando } from "@/lib/instrucoes-ia";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import type { ConfigIA, Documento, Evento } from "./tipos";
import { Caixa, Titulo } from "./ui";

export type Secao = "visao" | "testar" | "instrucoes" | "resposta" | "equipe" | "agendamento" | "retomar" | "base" | "consumo";

// ===================== Visão geral =====================
export function VisaoGeral({ cfg, lojaNome, eventos, documentos, irPara, souDono }: { cfg: ConfigIA; lojaNome: string; eventos: Evento[]; documentos: number; irPara: (s: Secao) => void; souDono: boolean }) {
  const faltando = camposFaltando({ nome: cfg.nome, lojaNome, ficha: cfg.ficha, temHorario: Object.keys(cfg.horario_loja).length > 0 });
  const configurada = cfg.instrucoes.trim().length > 0 && faltando.length === 0;
  const conta = (t: Evento["tipo"]) => eventos.filter((e) => e.tipo === t).length;
  const numeros = [
    { titulo: "Conversas atendidas", valor: new Set(eventos.filter((e) => e.tipo === "resposta").map((e) => e.contato_id)).size },
    { titulo: "Respostas enviadas", valor: conta("resposta") },
    { titulo: "Visitas agendadas", valor: conta("agendou") },
    { titulo: "Passadas para a equipe", valor: conta("passou") },
    { titulo: "Clientes retomados", valor: conta("retomada") },
  ];
  const cartoes: { secao: Secao; titulo: string; status: string; ligado: boolean }[] = [
    { secao: "instrucoes", titulo: "Instruções", status: configurada ? (cfg.modo_instrucoes === "livre" ? "Texto livre" : "Ficha preenchida") : faltando.length ? `Falta: ${faltando.join(", ")}` : "Ainda sem instruções", ligado: configurada },
    { secao: "resposta", titulo: "Resposta automática", status: cfg.ligada ? { sempre: "Ligada · sempre", fora_horario: "Ligada · loja fechada", primeiro_contato: "Ligada · primeiro contato" }[cfg.modo] : "Desligada", ligado: cfg.ligada },
    { secao: "equipe", titulo: "Passar para a equipe", status: cfg.passar_para ? "Vai para um vendedor" : "Fila sem responsável", ligado: true },
    { secao: "agendamento", titulo: "Agendamento", status: cfg.funcoes.includes("agendar") ? "Ligado" : "Desligado", ligado: cfg.funcoes.includes("agendar") },
    { secao: "retomar", titulo: "Retomar cliente parado", status: cfg.retomar ? `Ligado · depois de ${cfg.retomar_minutos} min` : "Desligado", ligado: cfg.retomar },
    { secao: "base", titulo: "Base de conhecimento", status: documentos ? `${documentos} ${documentos === 1 ? "texto" : "textos"}` : "Textos que ela consulta", ligado: documentos > 0 },
  ];

  return (
    <div className="flex flex-col gap-6">
      {!configurada ? (
        <div className="flex flex-wrap items-center gap-4 rounded-[14px] border border-linha bg-white p-5">
          <span className="flex size-11 items-center justify-center rounded-xl bg-azul-claro text-xl text-azul" aria-hidden>✦</span>
          <div className="min-w-60 flex-1">
            <p className="text-[15px] font-bold">Sua assistente ainda não foi configurada</p>
            <p className="text-[13px] text-cinza">Comece pelas instruções: quem ela é, como é a loja e como deve atender.</p>
          </div>
          <button type="button" onClick={() => irPara("instrucoes")} className="h-11 rounded-lg bg-azul px-5 text-sm font-semibold text-white">Preencher as instruções →</button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-4 rounded-[14px] border border-linha bg-white p-5">
          <span className={`flex size-11 items-center justify-center rounded-xl text-xl ${cfg.ligada ? "bg-ganho-claro text-ganho" : "bg-fundo text-cinza"}`} aria-hidden>✦</span>
          <div className="min-w-60 flex-1">
            <p className="text-[15px] font-bold">{cfg.nome} está {cfg.ligada ? "atendendo os clientes" : "pronta, mas desligada"}</p>
            <p className="text-[13px] text-cinza">{cfg.ligada ? "Ela responde pelo WhatsApp da loja conforme a resposta automática." : "Teste as respostas e ligue a resposta automática quando quiser."}</p>
          </div>
          <button type="button" onClick={() => irPara("testar")} className="h-11 rounded-lg border border-linha px-5 text-sm font-semibold">Testar a assistente</button>
          {!cfg.ligada && souDono && <button type="button" onClick={() => irPara("resposta")} className="h-11 rounded-lg bg-azul px-5 text-sm font-semibold text-white">Ligar</button>}
        </div>
      )}

      {souDono && (
        <div className="flex flex-col gap-3">
          <h3 className="text-[15px] font-bold">O que ela fez nos últimos 30 dias</h3>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            {numeros.map((n) => (
              <div key={n.titulo} className="flex flex-col gap-1 rounded-[14px] border border-linha bg-white p-4">
                <span className="text-xs text-cinza">{n.titulo}</span>
                <span className="text-2xl font-bold">{n.valor}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-3">
        <h3 className="text-[15px] font-bold">Como ela está configurada</h3>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {cartoes.map((c) => (
            <button key={c.secao} type="button" onClick={() => irPara(c.secao)} className="flex items-center gap-3 rounded-[14px] border border-linha bg-white p-4 text-left hover:border-azul">
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-sm font-bold">{c.titulo}</span>
                <span className="flex items-center gap-1.5 truncate text-xs text-cinza">
                  <span className={`size-2 shrink-0 rounded-full ${c.ligado ? "bg-ganho" : "bg-[#c7d0dc]"}`} aria-hidden />{c.status}
                </span>
              </span>
              <span className="text-cinza" aria-hidden>›</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ===================== Testar a assistente =====================
type Fala = { de: "cliente" | "loja"; texto: string; acoes?: string[] };

export function Testar({ lojaId, temAlteracoes, irPara }: { lojaId: string; temAlteracoes: boolean; irPara: (s: Secao) => void }) {
  const [falas, setFalas] = useState<Fala[]>([]);
  const [texto, setTexto] = useState("");
  const [pensando, setPensando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    const t = texto.trim();
    if (!t || pensando) return;
    const lista: Fala[] = [...falas, { de: "cliente", texto: t }];
    setFalas(lista);
    setTexto("");
    setErro(null);
    setPensando(true);
    const { data, error } = await supabaseNavegador().functions.invoke("whatsapp-webhook/testar", {
      body: { lojaId, mensagens: lista.map(({ de, texto }) => ({ de, texto })) },
    });
    setPensando(false);
    if (error || !data?.ok) return setErro(data?.erro ?? "A assistente não respondeu. Tente de novo em instantes.");
    setFalas([...lista, { de: "loja", texto: data.texto || "(ela preferiu não responder nada aqui)", acoes: data.acoes }]);
  }

  return (
    <div className="flex flex-col gap-5">
      <Titulo titulo="Testar a assistente" texto="Converse como se você fosse o cliente. Ela usa as instruções, o catálogo e a base de conhecimento, igual no WhatsApp. Nada é enviado nem gravado." />
      {temAlteracoes && <p className="rounded-lg bg-alerta-claro px-4 py-3 text-[13px] text-alerta">Você tem alterações não salvas. O teste usa a versão salva: clique em Salvar antes de testar.</p>}
      <section className="flex h-[min(560px,70vh)] flex-col rounded-[14px] border border-linha bg-white">
        <header className="flex items-center justify-between border-b border-linha px-5 py-3">
          <p className="text-sm font-bold">Conversa de teste</p>
          <button type="button" onClick={() => { setFalas([]); setErro(null); }} disabled={!falas.length} className="text-xs font-semibold text-cinza disabled:opacity-40">↺ Recomeçar</button>
        </header>
        <div className="flex flex-1 flex-col gap-3 overflow-auto bg-fundo px-5 py-4" aria-live="polite">
          {!falas.length && (
            <div className="m-auto flex max-w-md flex-col items-center gap-2 text-center">
              <span className="text-2xl text-azul" aria-hidden>✦</span>
              <p className="text-sm font-semibold">Mande uma mensagem para ver como ela responderia.</p>
              <p className="text-xs text-cinza">Ex.: “Oi, vocês têm sofá retrátil de 3 lugares?”</p>
              <button type="button" onClick={() => irPara("instrucoes")} className="text-xs font-semibold text-azul">Ainda não configurou? Ir para as instruções →</button>
            </div>
          )}
          {falas.map((f, i) => (
            <div key={i} className={`flex max-w-[480px] flex-col gap-1 ${f.de === "cliente" ? "self-end items-end" : "self-start"}`}>
              <p className={`rounded-xl px-3.5 py-2.5 text-sm leading-5 whitespace-pre-wrap ${f.de === "cliente" ? "rounded-br-sm bg-azul text-white" : "rounded-bl-sm border border-linha bg-white"}`}>{f.texto}</p>
              {f.acoes?.map((a) => <span key={a} className="rounded-md bg-azul-claro px-2 py-1 text-[11px] font-semibold text-azul">⚙ {a} (só no teste)</span>)}
            </div>
          ))}
          {pensando && <p className="self-start rounded-xl border border-linha bg-white px-3.5 py-2.5 text-sm text-cinza">digitando…</p>}
          {erro && <p role="alert" className="self-center rounded-lg bg-perdido-claro px-3 py-2 text-[13px] text-perdido">{erro}</p>}
        </div>
        <form onSubmit={enviar} className="flex gap-2 border-t border-linha p-3">
          <input value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={1000} placeholder="Escreva como se fosse o cliente…" aria-label="Mensagem de teste"
            className="h-11 flex-1 rounded-lg border border-linha px-3 text-sm outline-azul" />
          <button type="submit" disabled={!texto.trim() || pensando} className="h-11 rounded-lg bg-azul px-5 text-sm font-semibold text-white disabled:opacity-50">Enviar</button>
        </form>
      </section>
    </div>
  );
}

// ===================== Base de conhecimento =====================
export function BaseConhecimento({ lojaId, souDono, documentosIniciais, aoMudarTotal }: { lojaId: string; souDono: boolean; documentosIniciais: Documento[]; aoMudarTotal: (n: number) => void }) {
  const [docs, setDocs] = useState(documentosIniciais);
  const [editando, setEditando] = useState<Documento | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const atualizar = (lista: Documento[]) => { setDocs(lista); aoMudarTotal(lista.length); };

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!editando) return;
    const dados = { titulo: editando.titulo.trim(), conteudo: editando.conteudo.trim() };
    if (!dados.titulo || !dados.conteudo) return setErro("Preencha o título e o texto.");
    const supabase = supabaseNavegador();
    const { data, error } = editando.id
      ? await supabase.from("ia_documentos").update(dados).eq("id", editando.id).select("id, titulo, conteudo").single()
      : await supabase.from("ia_documentos").insert({ ...dados, loja_id: lojaId }).select("id, titulo, conteudo").single();
    if (error || !data) return setErro("Não foi possível salvar. Tente de novo.");
    atualizar(editando.id ? docs.map((d) => (d.id === data.id ? data : d)) : [...docs, data]);
    setEditando(null);
    setErro(null);
  }

  async function apagar(d: Documento) {
    if (!confirm(`Apagar “${d.titulo}”? A assistente deixa de consultar este texto.`)) return;
    const { error } = await supabaseNavegador().from("ia_documentos").delete().eq("id", d.id);
    if (error) return setErro("Não foi possível apagar.");
    atualizar(docs.filter((x) => x.id !== d.id));
  }

  return (
    <div className="flex flex-col gap-5">
      <Titulo titulo="Base de conhecimento" texto="Perguntas frequentes, políticas de troca, detalhes de produtos, cuidados com o móvel… A assistente consulta estes textos para resolver sozinha em vez de passar para a equipe." />
      {erro && <p role="alert" className="rounded-lg bg-perdido-claro px-3 py-2 text-[13px] text-perdido">{erro}</p>}
      <Caixa>
        {docs.length === 0 && !editando && <p className="px-5 py-4 text-[13px] text-cinza">Nenhum texto ainda.</p>}
        {docs.map((d) => (
          <div key={d.id} className="flex items-start gap-3 px-5 py-4">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">{d.titulo}</p>
              <p className="line-clamp-2 text-[13px] text-cinza">{d.conteudo}</p>
            </div>
            {souDono && (
              <span className="flex gap-3 text-xs font-semibold">
                <button type="button" onClick={() => setEditando(d)} className="text-azul">Editar</button>
                <button type="button" onClick={() => apagar(d)} className="text-perdido">Apagar</button>
              </span>
            )}
          </div>
        ))}
        {editando && (
          <form onSubmit={salvar} className="flex flex-col gap-3 px-5 py-4">
            <input value={editando.titulo} maxLength={120} onChange={(e) => setEditando({ ...editando, titulo: e.target.value })} placeholder="Título. Ex.: Política de troca" aria-label="Título"
              className="h-10 rounded-lg border border-linha px-3 text-sm outline-azul" />
            <textarea value={editando.conteudo} maxLength={8000} rows={8} onChange={(e) => setEditando({ ...editando, conteudo: e.target.value })} aria-label="Texto"
              placeholder="Ex.: Trocas em até 7 dias após a entrega, com o produto sem uso e na embalagem original…" className="rounded-lg border border-linha px-3 py-2 text-sm outline-azul" />
            <div className="flex items-center gap-3">
              <button type="submit" className="h-10 rounded-lg bg-azul px-4 text-sm font-semibold text-white">Salvar texto</button>
              <button type="button" onClick={() => { setEditando(null); setErro(null); }} className="text-[13px] font-semibold text-cinza">Cancelar</button>
              <span className="ml-auto text-xs text-cinza">{editando.conteudo.length.toLocaleString("pt-BR")} de 8.000</span>
            </div>
          </form>
        )}
      </Caixa>
      {souDono && !editando && (
        <button type="button" onClick={() => setEditando({ id: "", titulo: "", conteudo: "" })} className="w-fit rounded-lg border border-linha bg-white px-4 py-2 text-[13px] font-semibold">+ Adicionar texto</button>
      )}
    </div>
  );
}

// ===================== Consumo =====================
const NOMES: Record<Evento["tipo"], string> = { resposta: "Respostas no WhatsApp", retomada: "Retomadas", teste: "Testes na tela", passou: "Passadas para a equipe", agendou: "Visitas agendadas" };

export function Consumo({ eventos }: { eventos: Evento[] }) {
  const usaIa = eventos.filter((e) => e.tipo === "resposta" || e.tipo === "retomada" || e.tipo === "teste");
  const porDia = new Map<string, number>();
  for (const e of usaIa) {
    const dia = new Date(e.criado_em).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" });
    porDia.set(dia, (porDia.get(dia) ?? 0) + 1);
  }
  const dias = [...porDia.entries()].reverse();
  const maior = Math.max(1, ...dias.map(([, n]) => n));
  return (
    <div className="flex flex-col gap-5">
      <Titulo titulo="Consumo da IA" texto="Quantas vezes a assistente trabalhou nos últimos 30 dias. Aqui fica só a contagem: nenhum conteúdo de mensagem é guardado." />
      {usaIa.length === 0 ? (
        <div className="flex flex-col items-center gap-1 rounded-[14px] border border-linha bg-white p-10 text-center">
          <p className="text-sm font-semibold">Nenhum uso da IA nos últimos 30 dias.</p>
          <p className="text-xs text-cinza">Aparece aqui conforme ela responde, retoma clientes e você testa.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            {(Object.keys(NOMES) as Evento["tipo"][]).map((t) => (
              <div key={t} className="flex flex-col gap-1 rounded-[14px] border border-linha bg-white p-4">
                <span className="text-xs text-cinza">{NOMES[t]}</span>
                <span className="text-2xl font-bold">{eventos.filter((e) => e.tipo === t).length}</span>
              </div>
            ))}
          </div>
          <Caixa className="p-5 [&>*]:border-0">
            <div className="flex flex-col gap-2">
              <p className="text-sm font-bold">Por dia</p>
              {dias.map(([dia, n]) => (
                <div key={dia} className="flex items-center gap-3 text-xs">
                  <span className="w-12 text-cinza">{dia}</span>
                  <span className="h-3 rounded-sm bg-azul" style={{ width: `${(n / maior) * 70}%` }} aria-hidden />
                  <span className="font-semibold">{n}</span>
                </div>
              ))}
            </div>
          </Caixa>
        </>
      )}
    </div>
  );
}

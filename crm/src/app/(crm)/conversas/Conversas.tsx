"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { criarOrcamento } from "@/lib/criar-orcamento";
import { combinaBusca, diasDesde, estaParado, formatarData, formatarReal, formatarTelefone, textoDias } from "@/lib/regras";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import type { Fase, Membro, Tag } from "@/lib/tipos";
import { CAMPOS_MENSAGEM, paraMensagem, type Mensagem } from "./mensagens";

export type ContatoConversa = {
  id: string;
  nome: string;
  telefone: string;
  origem: string | null;
  criadoEm: string;
  ultima: { texto: string; direcao: string; criadaEm: string } | null;
  negocio: { id: string; faseId: string; valor: number | null; vendedorId: string | null; andamento: string | null; ultimaResposta: string } | null;
};

type Props = {
  contatos: ContatoConversa[];
  abertaInicial: string | null;
  mensagensIniciais: Mensagem[];
  fases: Fase[];
  membros: Membro[];
  tagsAndamento: Tag[];
  lojaId: string;
  usuarioId: string;
};

const SEGUNDOS_PARA_DESFAZER = 5;

function iniciais(nome: string) {
  return nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("");
}

const mesDe = (iso: string) => iso.slice(0, 7); // "2026-11"
const nomeMes = (mes: string) => {
  const [ano, m] = mes.split("-").map(Number);
  return new Date(ano, m - 1, 1).toLocaleDateString("pt-BR", { month: "short", year: "numeric" }).replace(".", "");
};

const hora = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

export default function Conversas({ contatos: contatosIniciais, abertaInicial, mensagensIniciais, fases, membros, tagsAndamento, lojaId, usuarioId }: Props) {
  const router = useRouter();
  const [contatos, setContatos] = useState(contatosIniciais);
  const [abertaId, setAbertaId] = useState(abertaInicial);
  const [mensagens, setMensagens] = useState(mensagensIniciais);
  const [carregando, setCarregando] = useState(false);
  const [busca, setBusca] = useState("");
  const [tag, setTag] = useState("");
  const [mes, setMes] = useState("");
  const [texto, setTexto] = useState("");
  const [pendente, setPendente] = useState<{ texto: string; segundos: number } | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const relogio = useRef<ReturnType<typeof setInterval> | null>(null);
  const pendenteRef = useRef<{ texto: string; contatoId: string } | null>(null);
  const fimDaConversa = useRef<HTMLDivElement>(null);
  const abertaIdRef = useRef(abertaInicial); // conversa aberta quando a mensagem termina de esperar

  const aberta = contatos.find((c) => c.id === abertaId) ?? null;
  const atividade = (c: ContatoConversa) => c.ultima?.criadaEm ?? c.criadoEm;
  const meses = [...new Set(contatos.map((c) => mesDe(atividade(c))))].sort().reverse();
  const visiveis = contatos.filter(
    (c) => combinaBusca(c, busca) && (!tag || c.negocio?.andamento === tag) && (!mes || mesDe(atividade(c)) === mes),
  );

  // Sempre mostra a mensagem mais nova no fim da conversa.
  useEffect(() => {
    fimDaConversa.current?.scrollIntoView({ block: "end" });
  }, [mensagens, abertaId]);

  // Se sair da tela durante os 5 segundos, a mensagem é enviada assim mesmo (não se perde o que foi escrito).
  useEffect(
    () => () => {
      if (relogio.current) clearInterval(relogio.current);
      const p = pendenteRef.current;
      if (p) supabaseNavegador().from("mensagens").insert({ loja_id: lojaId, contato_id: p.contatoId, texto: p.texto, enviado_por: usuarioId }).then();
    },
    [lojaId, usuarioId],
  );

  async function abrir(id: string) {
    if (pendenteRef.current) gravarPendente(); // não deixa a mensagem da conversa anterior para trás
    setAbertaId(id);
    abertaIdRef.current = id;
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
      .insert({ loja_id: lojaId, contato_id: p.contatoId, texto: p.texto, enviado_por: usuarioId })
      .select(CAMPOS_MENSAGEM)
      .single();
    if (error) {
      setTexto(p.texto);
      return setErro("A mensagem não foi salva. Ela voltou para o campo de texto; tente enviar de novo.");
    }
    const m = paraMensagem(data);
    if (p.contatoId === abertaIdRef.current) setMensagens((lista) => [...lista, m]);
    setContatos((lista) => lista.map((c) => (c.id === p.contatoId ? { ...c, ultima: { texto: m.texto, direcao: m.direcao, criadaEm: m.criadaEm } } : c)));
  }

  function enviar() {
    const t = texto.trim();
    if (!t || !aberta || pendente) return;
    setTexto("");
    setErro(null);
    pendenteRef.current = { texto: t, contatoId: aberta.id };
    setPendente({ texto: t, segundos: SEGUNDOS_PARA_DESFAZER });
    relogio.current = setInterval(() => {
      setPendente((p) => (p ? { ...p, segundos: p.segundos - 1 } : p));
    }, 1000);
    setTimeout(() => {
      if (pendenteRef.current?.texto === t) gravarPendente();
    }, SEGUNDOS_PARA_DESFAZER * 1000);
  }

  function desfazer() {
    if (relogio.current) clearInterval(relogio.current);
    relogio.current = null;
    if (pendenteRef.current) setTexto(pendenteRef.current.texto); // volta para o campo para corrigir
    pendenteRef.current = null;
    setPendente(null);
  }

  // Abre o PDF do catálogo com um link temporário (10 minutos), só para conferir.
  async function abrirPdf(arquivo: string) {
    const aba = window.open("", "_blank"); // abre antes de esperar o link, senão o navegador bloqueia
    const { data, error } = await supabaseNavegador().storage.from("catalogos").createSignedUrl(arquivo, 600);
    if (error || !data) {
      aba?.close();
      return setErro("Não foi possível abrir o PDF. Ele pode ter sido apagado do Catálogo.");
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

  const fase = fases.find((f) => f.id === aberta?.negocio?.faseId);
  const parado = aberta?.negocio && fase ? estaParado(fase.alertaDias, new Date(aberta.negocio.ultimaResposta)) : false;
  const diasSemResposta = aberta?.negocio ? diasDesde(new Date(aberta.negocio.ultimaResposta)) : 0;
  const filtro = "h-[34px] min-w-0 flex-1 rounded-lg border border-linha bg-white px-2 text-xs font-semibold";

  return (
    <div className="flex h-full min-h-0 flex-1 bg-white">
      {/* ===== Lista de conversas ===== */}
      <aside className="flex w-[340px] shrink-0 flex-col border-r border-linha">
        <div className="flex flex-col gap-3 px-5 pt-6 pb-4">
          <h1 className="text-2xl font-bold tracking-tight">Conversas</h1>
          <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nome ou telefone…" aria-label="Buscar conversa" className="h-9 rounded-lg border border-linha px-3 text-[13px]" />
          <div className="flex gap-2">
            <select value={tag} onChange={(e) => setTag(e.target.value)} aria-label="Filtrar por tag" className={`${filtro} ${tag ? "border-azul bg-azul-claro text-azul" : ""}`}>
              <option value="">Tag: todas</option>
              {tagsAndamento.map((t) => <option key={t.id} value={t.nome}>Tag: {t.nome}</option>)}
            </select>
            <select value={mes} onChange={(e) => setMes(e.target.value)} aria-label="Filtrar por mês" className={`${filtro} ${mes ? "border-azul bg-azul-claro text-azul" : ""}`}>
              <option value="">Data: todas</option>
              {meses.map((m) => <option key={m} value={m}>{nomeMes(m)}</option>)}
            </select>
          </div>
          {(tag || mes || busca) && (
            <p className="flex justify-between text-xs text-cinza">
              {visiveis.length} conversa(s) com esses filtros
              <button type="button" onClick={() => { setTag(""); setMes(""); setBusca(""); }} className="font-semibold text-azul">Limpar</button>
            </p>
          )}
        </div>
        <ul className="flex-1 overflow-auto">
          {visiveis.map((c) => {
            const ativa = c.id === abertaId;
            return (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => abrir(c.id)}
                  className={`flex w-full gap-3 border-b border-[#f1f3f6] px-5 py-3.5 text-left ${ativa ? "border-l-[3px] border-l-azul bg-azul-claro" : "hover:bg-fundo"}`}
                >
                  <span className={`flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-bold ${ativa ? "bg-azul text-white" : "bg-[#dce6f2] text-marinho"}`}>{iniciais(c.nome)}</span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="flex justify-between gap-2">
                      <span className="truncate text-sm font-bold">{c.nome}</span>
                      <span className="shrink-0 text-xs text-cinza">{c.ultima ? formatarData(new Date(c.ultima.criadaEm)).slice(0, 5) : ""}</span>
                    </span>
                    <span className="truncate text-[13px] text-cinza">
                      {c.ultima ? `${c.ultima.direcao === "saida" ? "Você: " : ""}${c.ultima.texto}` : "Nenhuma mensagem ainda"}
                    </span>
                    {(c.origem || c.negocio?.andamento) && (
                      <span className="flex gap-1 pt-0.5 text-[11px] font-semibold">
                        {c.origem && <span className="rounded-full bg-white px-1.5 text-azul">{c.origem}</span>}
                        {c.negocio?.andamento && <span className="rounded-full bg-alerta-claro px-1.5 text-alerta">{c.negocio.andamento}</span>}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
          {visiveis.length === 0 && <li className="px-5 py-4 text-sm text-cinza">{contatos.length === 0 ? "Nenhum contato ainda. Crie um negócio ou contato primeiro." : "Nenhuma conversa com esses filtros."}</li>}
        </ul>
      </aside>

      {/* ===== Conversa ===== */}
      <section className="flex min-w-0 flex-1 flex-col bg-fundo">
        {!aberta ? (
          <p className="m-auto text-sm text-cinza">Escolha uma conversa na lista.</p>
        ) : (
          <>
            <header className="flex items-center gap-3 border-b border-linha bg-white px-6 py-4">
              <span className="flex size-10 items-center justify-center rounded-full bg-azul text-sm font-bold text-white">{iniciais(aberta.nome)}</span>
              <div className="flex-1">
                <p className="text-[15px] font-bold">{aberta.nome}</p>
                <p className="text-xs text-cinza">WhatsApp · {formatarTelefone(aberta.telefone)}{aberta.origem ? ` · via ${aberta.origem}` : ""}</p>
              </div>
              {parado && <span className="rounded-md bg-alerta-claro px-2.5 py-1.5 text-xs font-bold text-alerta">Sem resposta há {textoDias(diasSemResposta)}</span>}
            </header>

            <p className="border-b border-[#fad9c4] bg-alerta-claro px-6 py-2 text-xs text-[#7c2d12]">
              <strong>WhatsApp ainda não conectado.</strong> As mensagens ficam guardadas aqui e serão enviadas ao cliente quando a conexão for ligada (etapa 5).
            </p>

            <div className="flex flex-1 flex-col gap-3 overflow-auto px-6 py-5" aria-live="polite">
              {carregando && <p className="text-center text-xs text-cinza">Carregando…</p>}
              {!carregando && mensagens.length === 0 && !pendente && <p className="m-auto text-sm text-cinza">Nenhuma mensagem ainda. Escreva a primeira abaixo.</p>}
              {mensagens.map((m, i) => {
                const novoDia = i === 0 || formatarData(new Date(mensagens[i - 1].criadaEm)) !== formatarData(new Date(m.criadaEm));
                const minha = m.direcao === "saida";
                return (
                  <div key={m.id} className="flex flex-col gap-3">
                    {novoDia && <span className="self-center rounded-full bg-linha px-2.5 py-0.5 text-[11px] font-semibold text-cinza">{formatarData(new Date(m.criadaEm))}</span>}
                    <div className={`flex max-w-[460px] flex-col gap-1 ${minha ? "self-end items-end" : "self-start"}`}>
                      <div
                        className={`rounded-xl px-3.5 py-2.5 text-sm leading-5 whitespace-pre-wrap ${
                          m.tipo !== "texto" ? "border-l-4 border-l-white/60" : ""
                        } ${minha ? "rounded-br-sm bg-azul text-white" : "rounded-bl-sm border border-linha bg-white"}`}
                      >
                        {m.tipo === "orcamento" && <p className="pb-1 text-[11px] font-bold uppercase tracking-wider text-[#c9daf0]">Orçamento</p>}
                        {m.texto}
                        {m.catalogo && (
                          // O PDF vai como anexo para o cliente; aqui aparece como um cartão em vez do link comprido.
                          <span className="mt-2 flex items-center gap-2.5 rounded-lg bg-white/15 p-2.5 whitespace-normal">
                            <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-white text-[10px] font-bold text-perdido">PDF</span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate font-semibold">{m.catalogo.titulo}</span>
                              <span className="block text-xs opacity-80">{m.catalogo.fornecedor}</span>
                            </span>
                            <button type="button" onClick={() => abrirPdf(m.catalogo!.arquivo)} className="shrink-0 rounded-md bg-white px-2.5 py-1 text-xs font-semibold text-azul">
                              Abrir PDF
                            </button>
                          </span>
                        )}
                      </div>
                      {m.orcamentoId && (
                        <Link href={`/orcamentos/${m.orcamentoId}`} className="text-xs font-semibold text-azul hover:underline">
                          Abrir orçamento no CRM <span className="font-normal text-cinza">(só a equipe vê)</span>
                        </Link>
                      )}
                      <span className="text-[11px] text-cinza">
                        {hora(m.criadaEm)}
                        {minha && (m.status === "aguardando_whatsapp" ? " · ⏳ aguardando WhatsApp" : m.status === "erro" ? " · ⚠ não enviada" : " · ✓ enviada")}
                      </span>
                    </div>
                  </div>
                );
              })}
              {pendente && (
                <div className="flex max-w-[460px] flex-col items-end gap-1.5 self-end">
                  <div className="rounded-xl rounded-br-sm border-[1.5px] border-dashed border-azul bg-white px-3.5 py-2.5 text-sm leading-5 whitespace-pre-wrap">{pendente.texto}</div>
                  <div className="flex items-center gap-2.5">
                    <span className="text-xs font-semibold text-cinza">Enviando em {Math.max(pendente.segundos, 0)}s…</span>
                    <button type="button" onClick={desfazer} className="rounded-md bg-texto px-2.5 py-1 text-xs font-bold text-white">Desfazer</button>
                  </div>
                </div>
              )}
              <div ref={fimDaConversa} />
            </div>

            {erro && <p role="alert" className="bg-perdido-claro px-6 py-2 text-[13px] text-perdido">{erro}</p>}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                enviar();
              }}
              className="flex items-end gap-2.5 border-t border-linha bg-white px-6 py-3.5"
            >
              <textarea
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault(); // Enter envia; Shift+Enter pula linha
                    enviar();
                  }
                }}
                rows={1}
                maxLength={4000}
                placeholder="Escreva uma mensagem…"
                aria-label="Mensagem"
                className="max-h-36 min-h-[42px] flex-1 resize-y rounded-lg border border-linha px-3.5 py-2.5 text-sm outline-azul"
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
              <button type="button" disabled title="Gravar áudio: chega na etapa 5, com o WhatsApp" aria-label="Gravar áudio (em breve)" className="flex size-[42px] items-center justify-center rounded-lg border border-linha">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
              </button>
              <button type="submit" disabled={!texto.trim() || !!pendente} aria-label="Enviar mensagem" className="flex size-[42px] items-center justify-center rounded-lg bg-azul text-white disabled:opacity-50">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M4 12l16-8-6 16-2-7z" /></svg>
              </button>
            </form>
          </>
        )}
      </section>

      {/* ===== Ficha do lead ===== */}
      {aberta && (
        <aside className="flex w-[280px] shrink-0 flex-col gap-5 overflow-auto border-l border-linha px-5 py-6">
          {aberta.negocio ? (
            <>
              <div className="flex flex-col gap-1.5">
                <p className="text-[11px] font-bold uppercase tracking-widest text-cinza">Negócio</p>
                <p className="text-[22px] font-bold tracking-tight">{aberta.negocio.valor != null ? formatarReal(aberta.negocio.valor) : "Sem valor"}</p>
                <select
                  value={aberta.negocio.faseId}
                  onChange={(e) => mudarNegocio({ fase_id: e.target.value }, { faseId: e.target.value })}
                  aria-label="Fase do negócio"
                  className="h-9 rounded-lg border border-linha bg-white px-2.5 text-[13px] font-semibold"
                >
                  {fases.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
                </select>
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
                <p className="text-[11px] font-bold uppercase tracking-widest text-cinza">Última resposta</p>
                <p className="text-sm font-semibold">{diasSemResposta === 0 ? "Hoje" : `Há ${textoDias(diasSemResposta)}`}</p>
                <button
                  type="button"
                  onClick={() => {
                    const agora = new Date().toISOString();
                    mudarNegocio({ ultima_resposta: agora }, { ultimaResposta: agora });
                  }}
                  className="rounded-lg border border-linha bg-white py-1.5 text-xs font-semibold text-azul"
                >
                  Cliente respondeu hoje
                </button>
              </div>
            </>
          ) : (
            <p className="text-sm text-cinza">Este contato ainda não tem negócio no funil.</p>
          )}
          <div className="flex flex-col gap-1 text-[13px]">
            <p className="text-[11px] font-bold uppercase tracking-widest text-cinza">Dados</p>
            <p className="flex justify-between"><span className="text-cinza">Origem</span><span className="font-semibold">{aberta.origem ?? "—"}</span></p>
            <p className="flex justify-between"><span className="text-cinza">Entrada</span><span className="font-semibold">{formatarData(new Date(aberta.criadoEm))}</span></p>
          </div>
        </aside>
      )}
    </div>
  );
}

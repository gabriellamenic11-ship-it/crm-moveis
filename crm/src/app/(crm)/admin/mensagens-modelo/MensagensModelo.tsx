"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BotaoPrincipal, Erro } from "@/components/Campo";
import {
  CAMPOS_MODELO, CUSTO_MODELO, SITUACAO_MODELO, TIPO_MODELO, camposDoModelo, chamarModelos, preencherModelo, tituloModelo, type Modelo,
} from "@/lib/whatsapp";
import { MODELOS_SUGERIDOS, nomeTecnicoModelo, ordenarModelos } from "@/lib/modelos-sugeridos";

type Props = { lojaId: string; lojaNome: string; souDono: boolean; abrirNovo?: boolean };
type Rascunho = { id?: string; titulo: string; categoria: "MARKETING" | "UTILITY"; texto: string; botoes: string[] };

const NOVO: Rascunho = { titulo: "", categoria: "MARKETING", texto: "Olá, {{nome}}! Aqui é da {{loja}}. ", botoes: ["", "", ""] };

// Como o cliente vê a mensagem no WhatsApp (com os campos já preenchidos por um exemplo).
function Previa({ texto, botoes, lojaNome }: { texto: string; botoes: string[]; lojaNome: string }) {
  const preenchido = preencherModelo(texto, { nome: "Marcos", orcamento: "#1004", loja: lojaNome });
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-[#ece5dd] p-4">
      <div className="flex max-w-[300px] flex-col gap-1.5 self-start rounded-xl rounded-tl-sm bg-[#ffffff] px-3 py-2.5 shadow-sm">
        <p className="text-sm leading-5 whitespace-pre-wrap text-[#0e1726]">{preenchido.trim() || "Escreva o texto da mensagem…"}</p>
        <span className="self-end text-[11px] text-[#8a94a3]">14:32</span>
      </div>
      {botoes.some((b) => b.trim()) && (
        <div className="flex flex-wrap gap-1.5">
          {botoes.filter((b) => b.trim()).map((b) => (
            <span key={b} className="rounded-full bg-[#ffffff] px-3.5 py-2 text-[13px] font-semibold text-[#1f5aa6]">{b}</span>
          ))}
        </div>
      )}
    </div>
  );
}

export default function MensagensModelo({ lojaId, lojaNome, souDono, abrirNovo = false }: Props) {
  const [modelos, setModelos] = useState<Modelo[] | null>(null);
  const [escolhido, setEscolhido] = useState<string | null>(null);
  // Veio do botão "Criar mensagem modelo" (Conversas): já abre o formulário de novo modelo.
  const [rascunho, setRascunho] = useState<Rascunho | null>(souDono && abrirNovo ? { ...NOVO, botoes: ["", "", ""] } : null);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const campoTexto = useRef<HTMLTextAreaElement>(null);

  async function carregar() {
    const r = await chamarModelos<{ modelos: Modelo[] }>(lojaId, "listar");
    if (!r.ok) {
      setModelos([]);
      return setErro(r.erro);
    }
    const ordenados = ordenarModelos(r.modelos);
    setModelos(ordenados);
    setEscolhido((atual) => atual ?? ordenados[0]?.id ?? null);
  }
  useEffect(() => {
    // Busca na Meta ao abrir a tela (os modelos não ficam guardados no banco do CRM).
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carregamento inicial vindo de fora (Meta)
    carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const modelo = modelos?.find((m) => m.id === escolhido) ?? null;

  function inserirCampo(campo: string) {
    if (!rascunho) return;
    const el = campoTexto.current;
    const inicio = el?.selectionStart ?? rascunho.texto.length;
    const fim = el?.selectionEnd ?? rascunho.texto.length;
    const marca = `{{${campo}}}`;
    setRascunho({ ...rascunho, texto: rascunho.texto.slice(0, inicio) + marca + rascunho.texto.slice(fim) });
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(inicio + marca.length, inicio + marca.length);
    });
  }

  async function salvar() {
    if (!rascunho) return;
    setSalvando(true);
    setErro(null);
    const r = await chamarModelos(lojaId, rascunho.id ? "editar" : "criar", {
      id: rascunho.id, titulo: rascunho.titulo, categoria: rascunho.categoria, texto: rascunho.texto, botoes: rascunho.botoes,
    });
    setSalvando(false);
    if (!r.ok) return setErro(r.erro);
    setRascunho(null);
    setAviso("Enviado para a Meta analisar. Costuma levar de alguns minutos a 1 dia; a situação muda sozinha nesta lista.");
    await carregar();
  }

  async function apagar(m: Modelo) {
    if (!confirm(`Apagar o modelo "${tituloModelo(m.nome)}"? Ele some do WhatsApp da loja e não pode mais ser usado.`)) return;
    const r = await chamarModelos(lojaId, "apagar", { id: m.id, nome: m.nome });
    if (!r.ok) return setErro(r.erro);
    setEscolhido(null);
    await carregar();
  }

  const celula = "px-5 py-4";
  return (
    <div className="flex flex-col gap-5 px-4 py-5 md:px-8 md:py-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <p className="text-xs font-semibold uppercase tracking-widest text-cinza">
            <Link href="/admin" className="hover:text-azul">Admin</Link> › WhatsApp · aprovadas pela Meta antes de usar
          </p>
          <h1 className="text-[28px] font-bold tracking-tight">Mensagens modelo</h1>
        </div>
        {souDono && (
          <BotaoPrincipal type="button" onClick={() => { setRascunho({ ...NOVO, botoes: ["", "", ""] }); setErro(null); setAviso(null); }}>
            + Novo modelo
          </BotaoPrincipal>
        )}
      </header>

      <Erro texto={erro} />
      {aviso && <p role="status" className="rounded-lg bg-ganho-claro px-3 py-2 text-[13px] font-semibold text-ganho">{aviso}</p>}

      <div className="flex flex-wrap items-start gap-5">
        {/* ===== Lista ===== */}
        <section className="min-w-[min(100%,560px)] flex-[1.5] overflow-hidden rounded-[14px] border border-linha bg-white">
          <div className="flex items-center bg-fundo px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-cinza">
            <span className="flex-1">Modelo</span>
            <span className="hidden w-28 shrink-0 sm:block">Tipo</span>
            <span className="hidden w-24 shrink-0 text-right sm:block">Por envio</span>
            <span className="w-28 shrink-0 text-right">Situação</span>
          </div>
          {modelos === null && <p className={`${celula} text-sm text-cinza`}>Carregando os modelos da Meta…</p>}
          {modelos?.length === 0 && !erro && (
            <p className={`${celula} text-sm text-cinza`}>Nenhum modelo ainda. {souDono ? "Clique em “+ Novo modelo” para criar o primeiro." : "Peça ao dono da loja para criar."}</p>
          )}
          <ul className="divide-y divide-[#f1f3f6]">
            {modelos?.map((m) => {
              const ativo = m.id === escolhido && !rascunho;
              const situacao = SITUACAO_MODELO[m.status] ?? { texto: m.status, classe: "bg-[#f1f3f6] text-cinza" };
              return (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => { setEscolhido(m.id); setRascunho(null); }}
                    className={`flex w-full items-center border-l-[3px] py-4 pr-5 pl-[17px] text-left ${ativo ? "border-azul bg-azul-claro" : "border-transparent hover:bg-fundo"}`}
                  >
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5 pr-5">
                      <span className={`text-sm ${ativo ? "font-bold" : "font-semibold"}`}>{tituloModelo(m.nome)}</span>
                      <span className={`truncate text-xs ${m.status === "REJECTED" ? "text-perdido" : "text-cinza"}`}>
                        {m.status === "REJECTED" ? `A Meta recusou${m.motivo ? ` (${m.motivo})` : ""}. Edite e envie de novo.` : m.texto}
                      </span>
                    </span>
                    <span className="hidden w-28 shrink-0 text-[13px] sm:block">{TIPO_MODELO[m.categoria] ?? m.categoria}</span>
                    <span className="hidden w-24 shrink-0 text-right text-[13px] sm:block">{m.status === "REJECTED" ? "—" : (CUSTO_MODELO[m.categoria] ?? "—")}</span>
                    <span className="flex w-28 shrink-0 justify-end">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${situacao.classe}`}>{situacao.texto}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {souDono && modelos !== null && (
            <div className="border-t border-linha">
              <div className="flex flex-col gap-0.5 bg-fundo px-5 py-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-cinza">Modelos sugeridos · utilidade (mais baratos)</span>
                <span className="text-xs text-cinza">Terminam com uma pergunta. Quando o cliente responde, você manda fotos, vídeos e ofertas sem custo por 24 horas.</span>
              </div>
              <ul className="divide-y divide-[#f1f3f6]">
                {MODELOS_SUGERIDOS.map((s) => {
                  const jaCriado = modelos.some((m) => m.nome === nomeTecnicoModelo(s.titulo));
                  return (
                    <li key={s.titulo} className="flex items-center gap-4 px-5 py-3.5">
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="text-sm font-semibold">{s.titulo} <span className="text-xs font-normal text-cinza">· {s.grupo}</span></span>
                        <span className="text-xs text-cinza">{preencherModelo(s.texto, { nome: "Marcos", orcamento: "#1004", loja: lojaNome })}</span>
                      </span>
                      {jaCriado ? (
                        <span className="shrink-0 text-xs font-semibold text-ganho">✓ Já criado</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setRascunho({ titulo: s.titulo, categoria: "UTILITY", texto: s.texto, botoes: [...s.botoes, "", "", ""].slice(0, 3) });
                            setErro(null);
                            setAviso(null);
                            document.querySelector("main")?.scrollTo({ top: 0, behavior: "smooth" }); // o formulário fica no topo
                          }}
                          className="shrink-0 rounded-lg border border-azul px-3 py-1.5 text-xs font-semibold text-azul hover:bg-azul-claro"
                        >
                          Usar este modelo
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>

        {/* ===== Prévia ou formulário ===== */}
        <section className="flex min-w-[min(100%,340px)] flex-1 flex-col gap-4 rounded-[14px] border border-linha bg-white p-6">
          {rascunho ? (
            <>
              <div className="flex flex-col gap-1">
                <p className="text-[11px] font-bold uppercase tracking-widest text-cinza">{rascunho.id ? "Editar modelo" : "Novo modelo"}</p>
                <p className="text-xs text-cinza">A Meta analisa cada modelo antes de liberar. Não use promessas enganosas nem letras todas maiúsculas.</p>
              </div>
              {!rascunho.id && (
                <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
                  Nome do modelo
                  <input value={rascunho.titulo} onChange={(e) => setRascunho({ ...rascunho, titulo: e.target.value })} maxLength={60} placeholder="Ex.: Retomar orçamento" className="h-10 rounded-lg border border-linha px-3 text-sm font-normal" />
                </label>
              )}
              <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
                Tipo
                <select value={rascunho.categoria} onChange={(e) => setRascunho({ ...rascunho, categoria: e.target.value as Rascunho["categoria"] })} className="h-10 rounded-lg border border-linha bg-white px-3 text-sm font-normal">
                  <option value="UTILITY">Utilidade: atendimento, orçamento e pedido (≈ R$ 0,04)</option>
                  <option value="MARKETING">Marketing: ofertas, retomar contato (≈ R$ 0,35)</option>
                </select>
              </label>
              <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
                Texto
                <textarea ref={campoTexto} value={rascunho.texto} onChange={(e) => setRascunho({ ...rascunho, texto: e.target.value })} rows={5} maxLength={1024} className="rounded-lg border border-linha px-3 py-2.5 text-sm font-normal" />
              </label>
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-cinza">
                Inserir:
                {(Object.keys(CAMPOS_MODELO) as (keyof typeof CAMPOS_MODELO)[]).map((c) => (
                  <button key={c} type="button" onClick={() => inserirCampo(c)} className="rounded-full border border-linha px-2.5 py-1 font-semibold text-azul">+ {CAMPOS_MODELO[c]}</button>
                ))}
              </div>
              <div className="flex flex-col gap-1.5 text-[13px] font-semibold">
                Botões de resposta <span className="font-normal text-cinza">(opcional, até 3)</span>
                <div className="flex flex-wrap gap-2">
                  {rascunho.botoes.map((b, i) => (
                    <input
                      key={i}
                      value={b}
                      onChange={(e) => setRascunho({ ...rascunho, botoes: rascunho.botoes.map((x, j) => (j === i ? e.target.value : x)) })}
                      maxLength={25}
                      placeholder={["Tenho interesse", "Agora não", ""][i] || "Botão"}
                      aria-label={`Botão ${i + 1}`}
                      className="h-9 min-w-0 flex-1 basis-28 rounded-lg border border-linha px-2.5 text-sm font-normal"
                    />
                  ))}
                </div>
              </div>
              <Previa texto={rascunho.texto} botoes={rascunho.botoes} lojaNome={lojaNome} />
              <div className="flex items-center justify-between gap-2">
                <button type="button" onClick={() => setRascunho(null)} className="h-10 px-2 text-[13px] font-semibold text-cinza">Cancelar</button>
                <BotaoPrincipal type="button" onClick={salvar} disabled={salvando}>{salvando ? "Enviando…" : "Enviar para análise da Meta"}</BotaoPrincipal>
              </div>
            </>
          ) : modelo ? (
            <>
              <div className="flex flex-col gap-1">
                <p className="text-[11px] font-bold uppercase tracking-widest text-cinza">Como o cliente recebe</p>
                <h2 className="text-lg font-bold">{tituloModelo(modelo.nome)}</h2>
              </div>
              <Previa texto={modelo.texto} botoes={modelo.botoes} lojaNome={lojaNome} />
              {camposDoModelo(modelo.texto).length > 0 && (
                <div className="flex flex-col gap-2.5">
                  <p className="text-[13px] font-bold">Preenchido sozinho pelo CRM</p>
                  {camposDoModelo(modelo.texto).map((c) => (
                    <p key={c} className="flex justify-between gap-3 text-[13px]">
                      <span className="text-cinza">{`{{${c}}}`}</span>
                      <span className="font-semibold">{c === "loja" ? lojaNome : (CAMPOS_MODELO[c as keyof typeof CAMPOS_MODELO] ?? c)}</span>
                    </p>
                  ))}
                </div>
              )}
              <div className="flex flex-col gap-1.5 rounded-[10px] bg-fundo px-3.5 py-3">
                <p className="text-[13px] font-bold">Marketing ou utilidade?</p>
                <p className="text-xs leading-[18px] text-cinza">
                  <strong className="text-texto">Utilidade</strong> (avisos do pedido, orçamento vencendo): cerca de R$ 0,04.{" "}
                  <strong className="text-texto">Marketing</strong> (ofertas, retomar contato): cerca de R$ 0,35. A Meta decide o tipo e cobra no cartão da conta da loja.
                </p>
              </div>
              {souDono && (
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => setRascunho({ id: modelo.id, titulo: modelo.nome, categoria: modelo.categoria === "UTILITY" ? "UTILITY" : "MARKETING", texto: modelo.texto, botoes: [...modelo.botoes, "", "", ""].slice(0, 3) })}
                    className="h-[38px] rounded-[10px] border border-linha px-4 text-[13px] font-semibold"
                  >
                    Editar (volta para análise)
                  </button>
                  <button type="button" onClick={() => apagar(modelo)} className="text-[13px] font-semibold text-perdido">Apagar</button>
                </div>
              )}
            </>
          ) : (
            <p className="text-sm text-cinza">Escolha um modelo na lista para ver como o cliente recebe.</p>
          )}
        </section>
      </div>
    </div>
  );
}

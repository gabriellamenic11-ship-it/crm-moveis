"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { NEGOCIOS, type Negocio } from "@/lib/dados-exemplo";
import { FASES, combinaBusca, diasDesde, estaParado, formatarData, formatarReal, textoDias } from "@/lib/regras";

// Cor da linha embaixo do nome de cada fase (igual ao Paper).
const COR_FASE: Record<string, string> = {
  "primeiro-contato": "border-[#8fb3de]",
  "em-contato": "border-[#4f86c6]",
  "proposta-enviada": "border-azul",
  "em-negociacao": "border-marinho",
  "follow-up": "border-alerta",
  vendido: "border-ganho",
  perdido: "border-perdido",
};

const COR_ANDAMENTO = {
  "Primeiro contato": "bg-[#f1f3f6] text-cinza",
  Agendado: "bg-ganho-claro text-ganho",
  "Follow-up": "bg-alerta-claro text-alerta",
};

function Tags({ n }: { n: Negocio }) {
  return (
    <div className="flex flex-wrap gap-1 text-[11px] font-semibold">
      <span className="rounded-full bg-azul-claro px-2 py-0.5 text-azul">{n.origem}</span>
      {n.andamento && <span className={`rounded-full px-2 py-0.5 ${COR_ANDAMENTO[n.andamento]}`}>{n.andamento}</span>}
      <span className="rounded-full border border-linha px-2 py-0.5 text-cinza">{formatarData(n.entrada)}</span>
    </div>
  );
}

function Cartao({ n, aoPegar }: { n: Negocio; aoPegar: () => void }) {
  const parado = estaParado(n.faseId, n.ultimaResposta);
  const perdido = n.faseId === "perdido";
  const estilo = perdido
    ? "border-[#fbd5d5] border-l-4 border-l-perdido bg-perdido-claro"
    : parado
      ? "border-[#f3c9ae] border-l-4 border-l-alerta bg-white"
      : "border-linha bg-white";

  return (
    <article
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", n.cliente); // necessário para o Firefox começar o arraste
        aoPegar();
      }}
      className={`flex cursor-grab flex-col gap-2 rounded-xl border p-3 active:cursor-grabbing ${estilo}`}
    >
      <h3 className="text-sm font-semibold">{n.cliente}</h3>
      {n.valor != null && <p className="text-[15px] font-bold">{formatarReal(n.valor)}</p>}
      {parado ? (
        <p className="text-xs font-bold text-alerta">Parado há {textoDias(diasDesde(n.ultimaResposta))}</p>
      ) : (
        <p className={`text-xs ${perdido ? "font-semibold text-perdido" : "text-cinza"}`}>{n.nota}</p>
      )}
      <Tags n={n} />
      {parado && (
        // shortcut: abre a aba Conversas; o envio pelo WhatsApp chega na etapa 5.
        <Link href="/conversas" className="rounded-md bg-azul py-1.5 text-center text-[11px] font-semibold text-white">
          Chamar no WhatsApp
        </Link>
      )}
    </article>
  );
}

type Mover = (id: number, faseId: string) => void;

// Distância da borda (em pixels) em que o quadro começa a rolar sozinho durante o arraste.
const BORDA_ROLAGEM = 100;

function Kanban({ negocios, mover }: { negocios: Negocio[]; mover: Mover }) {
  const [colunaAlvo, setColunaAlvo] = useState<string | null>(null);
  const arrastado = useRef<number | null>(null);

  // Enquanto o cartão está perto da borda esquerda/direita, rola o quadro para aquele lado.
  function rolarPertoDaBorda(e: React.DragEvent<HTMLDivElement>) {
    const quadro = e.currentTarget.getBoundingClientRect();
    if (e.clientX > quadro.right - BORDA_ROLAGEM) e.currentTarget.scrollLeft += 20;
    else if (e.clientX < quadro.left + BORDA_ROLAGEM) e.currentTarget.scrollLeft -= 20;
  }

  // "Mãozinha": clicar no fundo do quadro (fora dos cartões) e arrastar rola para os lados.
  const pegada = useRef<{ x: number; rolagem: number } | null>(null);
  const [puxando, setPuxando] = useState(false);

  function pegarFundo(e: React.PointerEvent<HTMLDivElement>) {
    const alvo = e.target as HTMLElement;
    if (e.pointerType !== "mouse" || e.button !== 0 || alvo.closest("article, a, button, select")) return;
    pegada.current = { x: e.clientX, rolagem: e.currentTarget.scrollLeft };
    e.currentTarget.setPointerCapture(e.pointerId);
    setPuxando(true);
  }

  function puxarFundo(e: React.PointerEvent<HTMLDivElement>) {
    if (pegada.current) e.currentTarget.scrollLeft = pegada.current.rolagem - (e.clientX - pegada.current.x);
  }

  function soltarFundo() {
    pegada.current = null;
    setPuxando(false);
  }

  return (
    <div
      className={`flex flex-1 gap-3 overflow-x-auto px-8 py-5 select-none ${puxando ? "cursor-grabbing" : "cursor-grab"}`}
      onDragOver={rolarPertoDaBorda}
      onPointerDown={pegarFundo}
      onPointerMove={puxarFundo}
      onPointerUp={soltarFundo}
      onPointerCancel={soltarFundo}
    >
      {FASES.map((fase) => {
        const daFase = negocios.filter((n) => n.faseId === fase.id);
        const total = daFase.reduce((soma, n) => soma + (n.valor ?? 0), 0);
        const corTotal = fase.id === "vendido" ? "font-semibold text-ganho" : fase.id === "perdido" ? "font-semibold text-perdido" : "text-cinza";
        return (
          <section
            key={fase.id}
            aria-label={fase.nome}
            onDragOver={(e) => {
              e.preventDefault(); // permite soltar o cartão aqui
              setColunaAlvo(fase.id);
            }}
            onDragLeave={() => setColunaAlvo(null)}
            onDrop={(e) => {
              e.preventDefault();
              setColunaAlvo(null);
              if (arrastado.current != null) mover(arrastado.current, fase.id);
              arrastado.current = null;
            }}
            className={`flex w-44 shrink-0 flex-col gap-2.5 rounded-xl ${colunaAlvo === fase.id ? "bg-azul-claro outline-2 outline-dashed outline-azul" : ""}`}
          >
            <header className={`flex flex-col gap-1 border-b-[3px] pb-2.5 ${COR_FASE[fase.id]}`}>
              <div className="flex justify-between text-xs">
                <h2 className="font-bold uppercase tracking-wide">{fase.nome}</h2>
                <span className="font-semibold text-cinza">{daFase.length}</span>
              </div>
              <p className={`text-[13px] ${corTotal}`}>{total ? formatarReal(total) : "—"}</p>
            </header>
            {daFase.map((n) => (
              <Cartao key={n.id} n={n} aoPegar={() => (arrastado.current = n.id)} />
            ))}
          </section>
        );
      })}
    </div>
  );
}

function Lista({ negocios, mover }: { negocios: Negocio[]; mover: Mover }) {
  return (
    <div className="px-8 py-5">
      <table className="w-full overflow-hidden rounded-xl border border-linha bg-white text-left text-sm">
        <thead className="bg-fundo text-[11px] font-bold uppercase tracking-wider text-cinza">
          <tr>
            {["Cliente", "Telefone", "Fase", "Valor", "Vendedor", "Tags", "Última resposta"].map((t) => (
              <th key={t} className="px-5 py-3">{t}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {negocios.map((n) => (
            <tr key={n.id} className="border-t border-[#f1f3f6]">
              <td className="px-5 py-3 font-semibold">{n.cliente}</td>
              <td className="px-5 py-3 whitespace-nowrap text-cinza">{n.telefone}</td>
              <td className="px-5 py-3">
                {/* Alternativa ao arrastar: funciona com teclado e no celular. */}
                <select
                  value={n.faseId}
                  onChange={(e) => mover(n.id, e.target.value)}
                  aria-label={`Fase de ${n.cliente}`}
                  className="rounded-md border border-linha bg-white px-2 py-1 text-sm"
                >
                  {FASES.map((f) => (
                    <option key={f.id} value={f.id}>{f.nome}</option>
                  ))}
                </select>
              </td>
              <td className="px-5 py-3">{n.valor != null ? formatarReal(n.valor) : "—"}</td>
              <td className="px-5 py-3">{n.vendedor}</td>
              <td className="px-5 py-3"><Tags n={n} /></td>
              <td className={`px-5 py-3 ${estaParado(n.faseId, n.ultimaResposta) ? "font-semibold text-alerta" : "text-cinza"}`}>
                há {textoDias(diasDesde(n.ultimaResposta))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function QuadroNegocios() {
  const [visao, setVisao] = useState<"kanban" | "lista">("kanban");
  const [busca, setBusca] = useState("");
  const [soParados, setSoParados] = useState(false);
  // shortcut: a mudança de fase fica só na tela e some ao recarregar; passa a ser salva no banco na etapa 2.
  const [negocios, setNegocios] = useState(NEGOCIOS);

  const mover: Mover = (id, faseId) =>
    setNegocios((lista) => lista.map((n) => (n.id === id ? { ...n, faseId } : n)));

  const parados = negocios.filter((n) => estaParado(n.faseId, n.ultimaResposta));
  const visiveis = (soParados ? parados : negocios).filter((n) =>
    combinaBusca({ nome: n.cliente, telefone: n.telefone }, busca),
  );
  const totalGeral = negocios.reduce((soma, n) => soma + (n.valor ?? 0), 0);

  const botaoVisao = (v: typeof visao, rotulo: string) => (
    <button
      type="button"
      onClick={() => setVisao(v)}
      aria-pressed={visao === v}
      className={`px-3.5 text-[13px] ${visao === v ? "bg-azul-claro font-semibold text-azul" : "bg-white font-medium text-cinza"}`}
    >
      {rotulo}
    </button>
  );

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-linha bg-white px-8 pt-7 pb-5">
        <div className="flex flex-col gap-1.5">
          <p className="text-xs font-semibold uppercase tracking-widest text-cinza">Funil de vendas · Planejados</p>
          <div className="flex items-baseline gap-3.5">
            <h1 className="text-[28px] font-bold tracking-tight">Negócios</h1>
            <span className="text-sm text-cinza">
              {negocios.length} negócios · {formatarReal(totalGeral)}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por nome ou telefone…"
            aria-label="Buscar cliente por nome ou telefone"
            className="h-[38px] w-64 rounded-lg border border-linha px-3 text-sm outline-azul"
          />
          <div className="flex h-[38px] overflow-hidden rounded-lg border border-linha">
            {botaoVisao("kanban", "Kanban")}
            {botaoVisao("lista", "Lista")}
          </div>
          <button
            type="button"
            disabled
            title="Disponível na etapa 3"
            className="h-[38px] rounded-lg bg-azul px-4 text-sm font-semibold text-white opacity-60"
          >
            + Novo negócio
          </button>
        </div>
      </header>

      {parados.length > 0 && (
        <div className="flex items-center gap-3 border-b border-[#fad9c4] bg-alerta-claro px-8 py-3 text-sm text-[#7c2d12]">
          <span className="size-2 rounded-full bg-alerta" aria-hidden />
          <p>
            <strong>{parados.length} negócios sem resposta além do prazo.</strong> Retome o contato antes que o cliente esfrie.
          </p>
          <button type="button" onClick={() => setSoParados(!soParados)} className="ml-auto text-[13px] font-semibold text-alerta">
            {soParados ? "Ver todos" : "Ver só os parados →"}
          </button>
        </div>
      )}

      {visao === "kanban" ? <Kanban negocios={visiveis} mover={mover} /> : <Lista negocios={visiveis} mover={mover} />}
    </>
  );
}

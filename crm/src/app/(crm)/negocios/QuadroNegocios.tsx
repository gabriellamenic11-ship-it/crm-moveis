"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { EVENTO_NOVA_MENSAGEM } from "@/components/AvisoMensagens";
import { CAMPOS_NEGOCIO, paraNegocio } from "./mapear";
import Link from "next/link";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import Etiqueta from "@/components/Etiqueta";
import { corDaFase, corDaTag, type Fase, type Membro, type Negocio, type Tag } from "@/lib/tipos";
import EditarNegocio from "./EditarNegocio";
import NovoNegocio from "./NovoNegocio";
import {
  combinaBusca,
  diasDesde,
  estaParado,
  formatarData,
  formatarReal,
  formatarTelefone,
  textoDias,
} from "@/lib/regras";


// Tags da loja (com as cores), disponíveis para os cartões sem passar de componente em componente.
const TagsDaLoja = createContext<Tag[]>([]);

type Mover = (id: string, faseId: string) => void;

function Tags({ n }: { n: Negocio }) {
  const tagsDaLoja = useContext(TagsDaLoja);
  return (
    <div className="flex flex-wrap gap-1 text-[11px] font-semibold">
      {n.origem && <span className="rounded-full bg-azul-claro px-2 py-0.5 text-azul">{n.origem}</span>}
      {n.tags.map((t) => (
        <Etiqueta key={t} cor={corDaTag(tagsDaLoja, t)} className="rounded-full px-2 py-0.5">{t}</Etiqueta>
      ))}
      <span className="rounded-full border border-linha px-2 py-0.5 text-cinza">{formatarData(new Date(n.entrada))}</span>
    </div>
  );
}

function Cartao({ n, fase, aoPegar, aoAbrir, chamar }: { n: Negocio; fase: Fase; aoPegar: () => void; aoAbrir: () => void; chamar: boolean }) {
  const parado = estaParado(fase.alertaDias, new Date(n.ultimaResposta));
  const perdido = fase.tipo === "perdido";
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
      // Clicar (ou Enter no teclado) abre o painel de edição; segurar e arrastar muda a fase.
      onClick={aoAbrir}
      onKeyDown={(e) => e.key === "Enter" && aoAbrir()}
      tabIndex={0}
      aria-label={`Abrir negócio de ${n.cliente}`}
      className={`flex cursor-grab flex-col gap-2 rounded-xl border p-3 hover:shadow-md active:cursor-grabbing ${estilo}`}
    >
      <h3 className="text-sm font-semibold">{n.cliente}</h3>
      {n.valor != null && <p className={`text-[15px] font-bold ${fase.tipo === "vendido" ? "text-ganho" : ""}`}>{formatarReal(n.valor)}</p>}
      {parado ? (
        <p className="text-xs font-bold text-alerta">Cliente não responde há {textoDias(diasDesde(new Date(n.ultimaResposta)))}</p>
      ) : (
        n.nota && <p className={`text-xs ${perdido ? "font-semibold text-perdido" : "text-cinza"}`}>{n.nota}</p>
      )}
      <Tags n={n} />
      {parado && chamar && ( // "Chamar no WhatsApp" só no filtro "Ver só os parados" (com todos, confundia)
        // Abre direto a conversa deste cliente no CRM.
        <Link
          href={`/conversas?contato=${n.contatoId}`}
          onClick={(e) => e.stopPropagation()}
          className="rounded-md bg-azul py-1.5 text-center text-[11px] font-semibold text-white"
        >
          Chamar no WhatsApp
        </Link>
      )}
    </article>
  );
}

// Distância da borda (em pixels) em que o quadro começa a rolar sozinho durante o arraste.
const BORDA_ROLAGEM = 100;

type PropsVisao = { fases: Fase[]; negocios: Negocio[]; mover: Mover; abrir: (id: string) => void; soParados?: boolean };

function Kanban({ fases, negocios, mover, abrir, soParados = false }: PropsVisao) {
  const [colunaAlvo, setColunaAlvo] = useState<string | null>(null);
  const arrastado = useRef<string | null>(null);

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

  let posicaoAberta = 0;
  return (
    <div
      className={`flex flex-1 gap-3 overflow-x-auto px-4 md:px-8 py-5 select-none ${puxando ? "cursor-grabbing" : "cursor-grab"}`}
      onDragOver={rolarPertoDaBorda}
      onPointerDown={pegarFundo}
      onPointerMove={puxarFundo}
      onPointerUp={soltarFundo}
      onPointerCancel={soltarFundo}
    >
      {fases.map((fase) => {
        const cor = corDaFase(fase, fase.tipo === "aberta" ? posicaoAberta++ : 0);
        const daFase = negocios.filter((n) => n.faseId === fase.id);
        const total = daFase.reduce((soma, n) => soma + (n.valor ?? 0), 0);
        const corTotal = fase.tipo === "vendido" ? "font-semibold text-ganho" : fase.tipo === "perdido" ? "font-semibold text-perdido" : "text-cinza";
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
            // Colunas se esticam para ocupar a tela; abaixo de 176px cada, o quadro passa a rolar para o lado.
            // Uma etapa só na tela (só as vendas): os cartões ficam lado a lado.
            className={`min-w-64 flex-1 gap-2.5 rounded-xl md:min-w-44 ${fases.length === 1 ? "grid content-start [grid-template-columns:repeat(auto-fill,minmax(230px,1fr))]" : "flex flex-col"} ${colunaAlvo === fase.id ? "bg-azul-claro outline-2 outline-dashed outline-azul" : ""}`}
          >
            <header className="col-span-full flex flex-col gap-1 border-b-[3px] pb-2.5" style={{ borderBottomColor: cor }}>
              <div className="flex justify-between text-xs">
                <h2 className="font-bold uppercase tracking-wide">{fase.nome}</h2>
                <span className="font-semibold text-cinza">{daFase.length}</span>
              </div>
              <p className={`text-[13px] ${corTotal}`}>{total ? formatarReal(total) : "—"}</p>
            </header>
            {daFase.map((n) => (
              <Cartao key={n.id} n={n} fase={fase} aoPegar={() => (arrastado.current = n.id)} aoAbrir={() => abrir(n.id)} chamar={soParados} />
            ))}
          </section>
        );
      })}
    </div>
  );
}

function Lista({ fases, negocios, mover, abrir }: PropsVisao) {
  const alertaDe = (faseId: string) => fases.find((f) => f.id === faseId)?.alertaDias ?? null;
  return (
    <div className="px-4 md:px-8 py-5">
      <div className="overflow-x-auto rounded-xl border border-linha bg-white">
      <table className="w-full text-left text-sm">
        <thead className="bg-fundo text-[11px] font-bold uppercase tracking-wider text-cinza">
          <tr>
            {["Cliente", "Telefone", "Fase", "Valor", "Vendedor", "Tags", "Última resposta do cliente"].map((t) => (
              <th key={t} className="px-5 py-3">{t}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {negocios.map((n) => (
            <tr key={n.id} className="border-t border-[#f1f3f6]">
              <td className="px-5 py-3 font-semibold">
                <button type="button" onClick={() => abrir(n.id)} className="text-left hover:text-azul hover:underline">{n.cliente}</button>
              </td>
              <td className="px-5 py-3 whitespace-nowrap text-cinza">{formatarTelefone(n.telefone)}</td>
              <td className="px-5 py-3">
                {/* Alternativa ao arrastar: funciona com teclado e no celular. */}
                <select
                  value={n.faseId}
                  onChange={(e) => mover(n.id, e.target.value)}
                  aria-label={`Fase de ${n.cliente}`}
                  className="rounded-md border border-linha bg-white px-2 py-1 text-sm"
                >
                  {fases.map((f) => (
                    <option key={f.id} value={f.id}>{f.nome}</option>
                  ))}
                </select>
              </td>
              <td className="px-5 py-3">{n.valor != null ? formatarReal(n.valor) : "—"}</td>
              <td className="px-5 py-3">{n.vendedor ?? "—"}</td>
              <td className="px-5 py-3"><Tags n={n} /></td>
              <td className={`px-5 py-3 ${estaParado(alertaDe(n.faseId), new Date(n.ultimaResposta)) ? "font-semibold text-alerta" : "text-cinza"}`}>
                há {textoDias(diasDesde(new Date(n.ultimaResposta)))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}

type Props = {
  fases: Fase[];
  negociosIniciais: Negocio[];
  tags: Tag[];
  membros: Membro[];
  lojaId: string;
  usuarioId: string;
  podeCriarTag: boolean;
  soParadosInicial?: boolean;
  vendedorInicial?: string | null; // filtro de um vendedor (vindo do Dashboard)
  admin?: boolean; // dono ou gerente: pode filtrar por vendedor
  vendasInicial?: { ids: string[]; periodo: string } | null; // "Ver no funil" do Dashboard: só as vendas do período
};

export default function QuadroNegocios({ fases, negociosIniciais, tags: tagsIniciais, membros, lojaId, usuarioId, podeCriarTag, soParadosInicial = false, vendedorInicial = null, admin = false, vendasInicial = null }: Props) {
  const [tags, setTags] = useState(tagsIniciais);
  const [visao, setVisao] = useState<"kanban" | "lista">("kanban");
  const [busca, setBusca] = useState("");
  const [soParados, setSoParados] = useState(soParadosInicial);
  const [vendedorFiltro, setVendedorFiltro] = useState(vendedorInicial);
  const [soVendas, setSoVendas] = useState(vendasInicial);
  const [criando, setCriando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [negocios, setNegocios] = useState(negociosIniciais);
  const [abertoId, setAbertoId] = useState<string | null>(null);

  // Mensagem de cliente chegando: busca os negócios dele no banco (negócio novo entra no quadro e a
  // "última resposta" se atualiza), sem precisar apertar F5.
  useEffect(() => {
    const nomeVendedor = new Map(membros.map((m) => [m.id, m.nome]));
    const aoChegar = async (e: Event) => {
      const contatoId = (e as CustomEvent).detail?.contato_id;
      if (!contatoId) return;
      const { data } = await supabaseNavegador().from("negocios").select(CAMPOS_NEGOCIO).eq("loja_id", lojaId).eq("contato_id", contatoId);
      if (!data?.length) return;
      const atualizados = data.map((n) => paraNegocio(n, nomeVendedor));
      setNegocios((lista) => [
        ...atualizados.filter((n) => !lista.some((x) => x.id === n.id)), // novos no começo
        ...lista.map((x) => atualizados.find((n) => n.id === x.id) ?? x),
      ]);
    };
    window.addEventListener(EVENTO_NOVA_MENSAGEM, aoChegar);
    return () => window.removeEventListener(EVENTO_NOVA_MENSAGEM, aoChegar);
  }, [lojaId, membros]);
  const aberto = negocios.find((n) => n.id === abertoId);

  // Muda a fase na tela na hora e salva no banco; se o banco recusar, volta como estava.
  const mover: Mover = async (id, faseId) => {
    const antes = negocios.find((n) => n.id === id);
    if (!antes || antes.faseId === faseId) return;
    setNegocios((lista) => lista.map((n) => (n.id === id ? { ...n, faseId } : n)));
    const { error } = await supabaseNavegador().from("negocios").update({ fase_id: faseId }).eq("id", id);
    if (error) {
      console.error("Erro ao mudar a fase:", error);
      setNegocios((lista) => lista.map((n) => (n.id === id ? { ...n, faseId: antes.faseId } : n)));
      setAviso(`Não foi possível mudar a fase. Detalhe: ${error.code ?? ""} ${error.message}`.trim());
    }
  };

  const alertaDe = (faseId: string) => fases.find((f) => f.id === faseId)?.alertaDias ?? null;
  const fasesVisiveis = soVendas ? fases.filter((f) => f.tipo === "vendido") : fases;
  const base = soVendas ? negocios.filter((n) => soVendas.ids.includes(n.id) && fasesVisiveis.some((f) => f.id === n.faseId)) : negocios;
  const doVendedor = !vendedorFiltro ? base : base.filter((n) => (vendedorFiltro === "-" ? !n.vendedorId : n.vendedorId === vendedorFiltro));
  const parados = doVendedor.filter((n) => estaParado(alertaDe(n.faseId), new Date(n.ultimaResposta)));
  // Prazo do alerta (tela Funil): mostra quando todos os parados estão em etapas com o mesmo prazo (1 dia = 24 horas).
  const prazos = [...new Set(parados.map((n) => alertaDe(n.faseId)))];
  const textoPrazo = prazos.length === 1 && prazos[0] ? (prazos[0] === 1 ? " de 24 horas" : ` de ${prazos[0]} dias`) : " da etapa";
  const visiveis = (soParados ? parados : doVendedor).filter((n) => combinaBusca({ nome: n.cliente, telefone: n.telefone }, busca));
  const totalGeral = doVendedor.reduce((soma, n) => soma + (n.valor ?? 0), 0);

  const botaoVisao = (v: typeof visao, rotulo: string) => (
    <button
      type="button"
      onClick={() => setVisao(v)}
      aria-pressed={visao === v}
      className={`flex min-w-[72px] items-center justify-center px-3.5 text-[13px] ${visao === v ? "bg-azul-claro font-semibold text-azul" : "bg-white font-medium text-cinza"}`}
    >
      {rotulo}
    </button>
  );

  // Aviso dos parados: a pessoa pode ocultar o texto e mostrar de novo (guardado neste navegador).
  // Oculto, fica só uma linha fina com o total e os botões "Ver só os parados" e "Mostrar aviso".
  const [faixaOculta, setFaixaOculta] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- preferência guardada no navegador (não existe no servidor)
    setFaixaOculta(localStorage.getItem("lumi-faixa-parados-oculta") === "1");
  }, []);
  function mudarFaixa(ocultar: boolean) {
    localStorage.setItem("lumi-faixa-parados-oculta", ocultar ? "1" : "0");
    setFaixaOculta(ocultar);
  }

  return (
    <TagsDaLoja value={tags}>
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-linha bg-white px-4 md:px-8 pt-7 pb-5">
        <div className="flex flex-col gap-1.5">
          <p className="text-xs font-semibold uppercase tracking-widest text-cinza">Funil de vendas</p>
          <div className="flex items-baseline gap-3.5">
            <h1 className="text-[28px] font-bold tracking-tight">Negócios</h1>
            <span className="text-sm text-cinza">
              {doVendedor.length} {soVendas ? (doVendedor.length === 1 ? "venda" : "vendas") : "negócios"} · {formatarReal(totalGeral)}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por nome ou telefone…"
            aria-label="Buscar cliente por nome ou telefone"
            className="h-[38px] w-full rounded-lg sm:w-64 border border-linha px-3 text-sm outline-azul"
          />
          {admin && (
            <select
              value={vendedorFiltro ?? ""}
              onChange={(e) => setVendedorFiltro(e.target.value || null)}
              aria-label="Filtrar equipe"
              className="h-[38px] w-full rounded-lg border border-linha bg-white px-3 text-sm font-semibold sm:w-48"
            >
              <option value="">Filtrar equipe</option>
              <option value="">Toda a equipe</option>
              {membros.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
              <option value="-">Sem responsável</option>
            </select>
          )}
          <div className="flex h-[38px] shrink-0 overflow-hidden rounded-lg border border-linha">
            {botaoVisao("kanban", "Kanban")}
            {botaoVisao("lista", "Lista")}
          </div>
          <button
            type="button"
            onClick={() => setCriando(true)}
            disabled={fases.length === 0}
            className="h-[38px] rounded-lg bg-azul px-4 text-sm font-semibold text-white disabled:opacity-60"
          >
            + Novo negócio
          </button>
        </div>
      </header>

      {aviso && (
        <div role="alert" className="flex items-center gap-3 bg-perdido-claro px-4 md:px-8 py-3 text-sm text-perdido">
          {aviso}
          <button type="button" onClick={() => setAviso(null)} className="ml-auto font-semibold">Fechar</button>
        </div>
      )}

      {soVendas && (
        <div className="flex items-center gap-3 border-b border-linha bg-ganho-claro px-4 py-3 text-sm text-ganho md:px-8">
          <span className="size-2 shrink-0 rounded-full bg-ganho" aria-hidden />
          <p>
            Mostrando só as <strong>vendas {soVendas.periodo}</strong>
            {vendedorFiltro && !admin && membros.some((m) => m.id === vendedorFiltro) ? ` de ${membros.find((m) => m.id === vendedorFiltro)!.nome}` : ""}.
          </p>
          <button
            type="button"
            onClick={() => {
              setSoVendas(null);
              if (!admin) setVendedorFiltro(null); // vendedor não tem o filtro de equipe para tirar depois
            }}
            className="ml-auto shrink-0 text-[13px] font-semibold"
          >
            Ver todos os negócios
          </button>
        </div>
      )}

      {parados.length > 0 && (
        <div className={`flex items-center gap-3 border-b px-4 md:px-8 text-sm text-[#7c2d12] ${faixaOculta ? "border-linha bg-white py-1.5" : "border-[#fad9c4] bg-alerta-claro py-3"}`}>
          <span className="size-2 shrink-0 rounded-full bg-alerta" aria-hidden />
          {faixaOculta ? (
            <span className="text-xs font-semibold">{parados.length} parado{parados.length === 1 ? "" : "s"}</span>
          ) : (
            <p>
              <strong>{parados.length === 1 ? "1 cliente não respondeu" : `${parados.length} clientes não responderam`} dentro do prazo{textoPrazo}.</strong> Faça um follow-up e retome o contato.
            </p>
          )}
          {vendedorFiltro && !admin && (
            <button type="button" onClick={() => setVendedorFiltro(null)} title="Ver de toda a equipe" className="ml-auto flex shrink-0 items-center gap-1 rounded-full border border-[#fad9c4] bg-white px-2.5 py-0.5 text-xs font-semibold text-[#7c2d12]">
              {membros.find((m) => m.id === vendedorFiltro)?.nome} <span aria-hidden>×</span>
            </button>
          )}
          <button type="button" onClick={() => setSoParados(!soParados)} className={`${vendedorFiltro && !admin ? "" : "ml-auto "}shrink-0 text-[13px] font-semibold text-alerta`}>
            {soParados ? "Ver todos" : "Ver só os parados →"}
          </button>
          <button type="button" onClick={() => mudarFaixa(!faixaOculta)} className="shrink-0 rounded-full border border-[#fad9c4] bg-white px-2.5 py-0.5 text-xs font-semibold text-[#7c2d12] hover:border-alerta">
            {faixaOculta ? "Mostrar aviso" : "Ocultar aviso"}
          </button>
        </div>
      )}

      {negocios.length === 0 ? (
        <div className="flex flex-col items-start gap-3 px-4 md:px-8 py-10">
          <h2 className="text-lg font-bold">Nenhum negócio ainda</h2>
          <p className="text-sm text-cinza">Cadastre o primeiro cliente para ele aparecer no funil.</p>
          <button type="button" onClick={() => setCriando(true)} className="rounded-lg bg-azul px-4 py-2 text-sm font-semibold text-white">
            + Novo negócio
          </button>
        </div>
      ) : visao === "kanban" ? (
        <Kanban fases={fasesVisiveis} negocios={visiveis} mover={mover} abrir={setAbertoId} soParados={soParados} />
      ) : (
        <Lista fases={fases} negocios={visiveis} mover={mover} abrir={setAbertoId} />
      )}

      {criando && fases[0] && (
        <NovoNegocio
          lojaId={lojaId}
          usuarioId={usuarioId}
          membros={membros}
          tags={tags}
          primeiraFase={fases[0]}
          aoFechar={() => setCriando(false)}
          aoCriar={(n) => {
            setNegocios((lista) => [n, ...lista]);
            setCriando(false);
          }}
        />
      )}

      {aberto && (
        <EditarNegocio
          key={aberto.id}
          negocio={aberto}
          fases={fases}
          tags={tags}
          membros={membros}
          lojaId={lojaId}
          usuarioId={usuarioId}
          podeCriarTag={podeCriarTag}
          aoCriarTag={(t) => setTags((l) => [...l, t])}
          aoFechar={() => setAbertoId(null)}
          aoSalvar={(n) => {
            // Origem e nome são do contato: os outros negócios do mesmo cliente mudam junto.
            setNegocios((lista) => lista.map((x) => (x.id === n.id ? n : x.contatoId === n.contatoId ? { ...x, origem: n.origem, cliente: n.cliente } : x)));
            // Editar o nome mantém o painel aberto; "Salvar alterações" fecha.
            if (n.ultimaResposta === aberto.ultimaResposta && n.cliente === aberto.cliente) setAbertoId(null);
          }}
          aoApagar={(id) => {
            setNegocios((lista) => lista.filter((x) => x.id !== id));
            setAbertoId(null);
          }}
        />
      )}
    </TagsDaLoja>
  );
}

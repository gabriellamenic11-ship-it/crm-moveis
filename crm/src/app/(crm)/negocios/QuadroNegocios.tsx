"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import Campo, { BotaoPrincipal, Erro } from "@/components/Campo";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { ORIGENS, type Fase, type Negocio } from "@/lib/tipos";
import {
  combinaBusca,
  diasDesde,
  estaParado,
  formatarData,
  formatarReal,
  formatarTelefone,
  soDigitos,
  telefoneValido,
  textoDias,
} from "@/lib/regras";

// Cor da linha embaixo do nome de cada fase aberta, na ordem do funil (igual ao Paper).
const CORES_ABERTAS = ["border-[#8fb3de]", "border-[#4f86c6]", "border-azul", "border-marinho", "border-alerta"];

function corDaFase(fase: Fase, posicao: number) {
  if (fase.tipo === "vendido") return "border-ganho";
  if (fase.tipo === "perdido") return "border-perdido";
  return CORES_ABERTAS[posicao % CORES_ABERTAS.length];
}

const COR_ANDAMENTO: Record<string, string> = {
  "Primeiro contato": "bg-[#f1f3f6] text-cinza",
  Agendado: "bg-ganho-claro text-ganho",
  "Follow-up": "bg-alerta-claro text-alerta",
};

type Mover = (id: string, faseId: string) => void;

function Tags({ n }: { n: Negocio }) {
  return (
    <div className="flex flex-wrap gap-1 text-[11px] font-semibold">
      {n.origem && <span className="rounded-full bg-azul-claro px-2 py-0.5 text-azul">{n.origem}</span>}
      {n.andamento && <span className={`rounded-full px-2 py-0.5 ${COR_ANDAMENTO[n.andamento]}`}>{n.andamento}</span>}
      <span className="rounded-full border border-linha px-2 py-0.5 text-cinza">{formatarData(new Date(n.entrada))}</span>
    </div>
  );
}

function Cartao({ n, fase, aoPegar }: { n: Negocio; fase: Fase; aoPegar: () => void }) {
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
      className={`flex cursor-grab flex-col gap-2 rounded-xl border p-3 active:cursor-grabbing ${estilo}`}
    >
      <h3 className="text-sm font-semibold">{n.cliente}</h3>
      {n.valor != null && <p className="text-[15px] font-bold">{formatarReal(n.valor)}</p>}
      {parado ? (
        <p className="text-xs font-bold text-alerta">Parado há {textoDias(diasDesde(new Date(n.ultimaResposta)))}</p>
      ) : (
        n.nota && <p className={`text-xs ${perdido ? "font-semibold text-perdido" : "text-cinza"}`}>{n.nota}</p>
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

// Distância da borda (em pixels) em que o quadro começa a rolar sozinho durante o arraste.
const BORDA_ROLAGEM = 100;

function Kanban({ fases, negocios, mover }: { fases: Fase[]; negocios: Negocio[]; mover: Mover }) {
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
      className={`flex flex-1 gap-3 overflow-x-auto px-8 py-5 select-none ${puxando ? "cursor-grabbing" : "cursor-grab"}`}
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
            className={`flex min-w-44 flex-1 flex-col gap-2.5 rounded-xl ${colunaAlvo === fase.id ? "bg-azul-claro outline-2 outline-dashed outline-azul" : ""}`}
          >
            <header className={`flex flex-col gap-1 border-b-[3px] pb-2.5 ${cor}`}>
              <div className="flex justify-between text-xs">
                <h2 className="font-bold uppercase tracking-wide">{fase.nome}</h2>
                <span className="font-semibold text-cinza">{daFase.length}</span>
              </div>
              <p className={`text-[13px] ${corTotal}`}>{total ? formatarReal(total) : "—"}</p>
            </header>
            {daFase.map((n) => (
              <Cartao key={n.id} n={n} fase={fase} aoPegar={() => (arrastado.current = n.id)} />
            ))}
          </section>
        );
      })}
    </div>
  );
}

function Lista({ fases, negocios, mover }: { fases: Fase[]; negocios: Negocio[]; mover: Mover }) {
  const alertaDe = (faseId: string) => fases.find((f) => f.id === faseId)?.alertaDias ?? null;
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
  );
}

type PropsNovo = {
  lojaId: string;
  usuarioId: string;
  meuNome: string;
  primeiraFase: Fase;
  aoCriar: (n: Negocio) => void;
  aoFechar: () => void;
};

// Formulário "Novo negócio": cria (ou reaproveita, pelo telefone) o contato e coloca o negócio na primeira fase.
function NovoNegocio({ lojaId, usuarioId, meuNome, primeiraFase, aoCriar, aoFechar }: PropsNovo) {
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function criar(form: FormData) {
    const nome = String(form.get("nome")).trim();
    const telefone = soDigitos(String(form.get("telefone")));
    const origem = String(form.get("origem")) || null;
    const valorTexto = String(form.get("valor")).trim();
    const valor = valorTexto ? Number(valorTexto) : null;
    const nota = String(form.get("nota")).trim();

    if (!telefoneValido(telefone)) return setErro("Telefone inválido: use o DDD, por exemplo (11) 98742-1180.");
    if (valor != null && (Number.isNaN(valor) || valor < 0)) return setErro("Valor inválido.");

    setEnviando(true);
    setErro(null);
    const supabase = supabaseNavegador();

    // O telefone é único na loja: se o cliente já existe, o novo negócio usa o mesmo contato.
    let contato = await supabase.from("contatos").insert({ loja_id: lojaId, nome, telefone, origem }).select("id, nome, origem").single();
    if (contato.error?.code === "23505") {
      contato = await supabase.from("contatos").select("id, nome, origem").eq("telefone", telefone).single();
    }
    if (contato.error) {
      setEnviando(false);
      return setErro("Não foi possível salvar o contato. Tente de novo.");
    }

    const negocio = await supabase
      .from("negocios")
      .insert({ loja_id: lojaId, contato_id: contato.data.id, fase_id: primeiraFase.id, valor, nota, vendedor_id: usuarioId })
      .select("id, criado_em, ultima_resposta")
      .single();
    setEnviando(false);
    if (negocio.error) return setErro("Não foi possível salvar o negócio. Tente de novo.");

    aoCriar({
      id: negocio.data.id,
      cliente: contato.data.nome,
      telefone,
      origem: contato.data.origem,
      valor,
      faseId: primeiraFase.id,
      nota,
      andamento: null,
      vendedor: meuNome,
      entrada: negocio.data.criado_em,
      ultimaResposta: negocio.data.ultima_resposta,
    });
  }

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="titulo-novo" className="fixed inset-0 z-10 flex justify-end bg-texto/30" onClick={aoFechar}>
      <form action={criar} onClick={(e) => e.stopPropagation()} className="flex h-full w-full max-w-md flex-col gap-4 overflow-auto bg-white p-7 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 id="titulo-novo" className="text-xl font-bold">Novo negócio</h2>
          <button type="button" onClick={aoFechar} aria-label="Fechar" className="text-xl text-cinza">×</button>
        </div>
        <Campo rotulo="Nome do cliente *" name="nome" required minLength={1} maxLength={120} autoFocus />
        <Campo rotulo="WhatsApp (com DDD) *" name="telefone" type="tel" required placeholder="(11) 98742-1180" />
        <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
          Origem
          <select name="origem" defaultValue="" className="h-10 rounded-lg border border-linha bg-white px-3 text-sm font-normal">
            <option value="">Não informada</option>
            {ORIGENS.map((o) => (
              <option key={o} value={o}>{o}</option>
            ))}
          </select>
        </label>
        <Campo rotulo="Valor (opcional)" name="valor" type="number" min={0} step="0.01" inputMode="decimal" />
        <Campo rotulo="Observação (opcional)" name="nota" maxLength={500} placeholder="Ex.: quer cozinha e área gourmet" />
        <Erro texto={erro} />
        <div className="mt-auto flex flex-col gap-2">
          <BotaoPrincipal disabled={enviando}>{enviando ? "Salvando…" : `Salvar em "${primeiraFase.nome}"`}</BotaoPrincipal>
        </div>
      </form>
    </div>
  );
}

type Props = {
  fases: Fase[];
  negociosIniciais: Negocio[];
  lojaId: string;
  usuarioId: string;
  meuNome: string;
};

export default function QuadroNegocios({ fases, negociosIniciais, lojaId, usuarioId, meuNome }: Props) {
  const [visao, setVisao] = useState<"kanban" | "lista">("kanban");
  const [busca, setBusca] = useState("");
  const [soParados, setSoParados] = useState(false);
  const [criando, setCriando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [negocios, setNegocios] = useState(negociosIniciais);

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
  const parados = negocios.filter((n) => estaParado(alertaDe(n.faseId), new Date(n.ultimaResposta)));
  const visiveis = (soParados ? parados : negocios).filter((n) => combinaBusca({ nome: n.cliente, telefone: n.telefone }, busca));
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
          <p className="text-xs font-semibold uppercase tracking-widest text-cinza">Funil de vendas</p>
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
            onClick={() => setCriando(true)}
            disabled={fases.length === 0}
            className="h-[38px] rounded-lg bg-azul px-4 text-sm font-semibold text-white disabled:opacity-60"
          >
            + Novo negócio
          </button>
        </div>
      </header>

      {aviso && (
        <div role="alert" className="flex items-center gap-3 bg-perdido-claro px-8 py-3 text-sm text-perdido">
          {aviso}
          <button type="button" onClick={() => setAviso(null)} className="ml-auto font-semibold">Fechar</button>
        </div>
      )}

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

      {negocios.length === 0 ? (
        <div className="flex flex-col items-start gap-3 px-8 py-10">
          <h2 className="text-lg font-bold">Nenhum negócio ainda</h2>
          <p className="text-sm text-cinza">Cadastre o primeiro cliente para ele aparecer no funil.</p>
          <button type="button" onClick={() => setCriando(true)} className="rounded-lg bg-azul px-4 py-2 text-sm font-semibold text-white">
            + Novo negócio
          </button>
        </div>
      ) : visao === "kanban" ? (
        <Kanban fases={fases} negocios={visiveis} mover={mover} />
      ) : (
        <Lista fases={fases} negocios={visiveis} mover={mover} />
      )}

      {criando && fases[0] && (
        <NovoNegocio
          lojaId={lojaId}
          usuarioId={usuarioId}
          meuNome={meuNome}
          primeiraFase={fases[0]}
          aoFechar={() => setCriando(false)}
          aoCriar={(n) => {
            setNegocios((lista) => [n, ...lista]);
            setCriando(false);
          }}
        />
      )}
    </>
  );
}

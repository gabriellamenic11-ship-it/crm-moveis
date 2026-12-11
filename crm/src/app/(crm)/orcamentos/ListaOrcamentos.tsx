"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Erro } from "@/components/Campo";
import EscolherContato from "@/components/EscolherContato";
import Gaveta from "@/components/Gaveta";
import { IconeLixeira, apagarOrcamento } from "@/lib/apagar-orcamento";
import { criarOrcamento } from "@/lib/criar-orcamento";
import { numeroOrcamento } from "@/lib/orcamento-tipos";
import { formatarData, formatarReal } from "@/lib/regras";
import { supabaseNavegador } from "@/lib/supabase/navegador";

export type ResumoOrcamento = {
  id: string;
  numero: number;
  cliente: string;
  status: string;
  criadoEm: string;
  validade: string; // AAAA-MM-DD
  total: number;
};

export type LeadParaOrcamento = { negocioId: string; nome: string; telefone: string };

type Props = { orcamentos: ResumoOrcamento[]; leads: LeadParaOrcamento[]; lojaId: string; usuarioId: string };

const POR_PAGINA = 50;
const diaLocal = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export default function ListaOrcamentos({ orcamentos: iniciais, leads, lojaId, usuarioId }: Props) {
  const router = useRouter();
  const [orcamentos, setOrcamentos] = useState(iniciais);
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  const [excluindo, setExcluindo] = useState(false);
  const [escolhendo, setEscolhendo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const criando = useRef(false);
  const [nome, setNome] = useState("");
  const [numero, setNumero] = useState("");
  const [de, setDe] = useState(""); // AAAA-MM-DD (data de criação)
  const [ate, setAte] = useState("");
  const [pagina, setPagina] = useState(1);

  const termo = nome.trim().toLowerCase();
  const soNumero = numero.replace(/\D/g, "");
  const filtrados = orcamentos.filter(
    (o) =>
      (!termo || o.cliente.toLowerCase().includes(termo)) &&
      (!soNumero || String(o.numero).includes(soNumero)) &&
      (!de || diaLocal(o.criadoEm) >= de) &&
      (!ate || diaLocal(o.criadoEm) <= ate),
  );
  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA));
  const paginaAtual = Math.min(pagina, totalPaginas);
  const daPagina = filtrados.slice((paginaAtual - 1) * POR_PAGINA, paginaAtual * POR_PAGINA);
  const filtrando = termo || soNumero || de || ate;
  const selecionados = orcamentos.filter((o) => marcados.has(o.id));
  const todosMarcados = daPagina.length > 0 && daPagina.every((o) => marcados.has(o.id));
  function marcar(id: string) {
    setMarcados((atual) => {
      const novo = new Set(atual);
      if (novo.has(id)) novo.delete(id);
      else novo.add(id);
      return novo;
    });
  }

  // Exclui vários de uma vez (os itens vão junto). Quem não enxerga o orçamento não consegue apagar (RLS).
  async function excluirSelecionados() {
    const enviados = selecionados.filter((o) => o.status === "enviado").length;
    const aviso = enviados ? `\n\n${enviados} já ${enviados === 1 ? "foi enviado" : "foram enviados"} ao cliente: as mensagens continuam nas conversas.` : "";
    if (!confirm(`Excluir ${selecionados.length === 1 ? "1 orçamento" : `${selecionados.length} orçamentos`}? Não dá para desfazer.${aviso}`)) return;
    setExcluindo(true);
    setErro(null);
    const apagados: string[] = [];
    for (let i = 0; i < selecionados.length; i += 100) {
      const { data, error } = await supabaseNavegador().from("orcamentos").delete().in("id", selecionados.slice(i, i + 100).map((o) => o.id)).select("id");
      if (error) {
        setErro("Não foi possível excluir todos os orçamentos. Tente de novo.");
        break;
      }
      apagados.push(...(data ?? []).map((o) => o.id));
    }
    setOrcamentos((lista) => lista.filter((o) => !apagados.includes(o.id)));
    setMarcados(new Set());
    setExcluindo(false);
  }
  // Mudar um filtro volta para a página 1.
  const filtrar = (mudar: (v: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    mudar(e.target.value);
    setPagina(1);
  };
  const campo = "h-[38px] rounded-lg border border-linha bg-white px-3 text-sm";

  // Cria o orçamento (rascunho) para o lead escolhido e abre o editor.
  async function criar(lead: LeadParaOrcamento) {
    if (criando.current) return; // evita criar dois com clique duplo
    criando.current = true;
    const id = await criarOrcamento({ lojaId, negocioId: lead.negocioId, clienteNome: lead.nome, usuarioId });
    criando.current = false;
    if (!id) return setErro("Não foi possível criar o orçamento. Tente de novo.");
    router.push(`/orcamentos/${id}`);
  }

  return (
    <div className="flex flex-col gap-5 px-4 md:px-8 py-5 md:py-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-baseline gap-3.5">
          <h1 className="text-[28px] font-bold tracking-tight">Orçamentos</h1>
          <span className="text-sm text-cinza">{orcamentos.length} orçamentos</span>
        </div>
        <button type="button" onClick={() => setEscolhendo(true)} className="h-[38px] rounded-lg bg-azul px-4 text-sm font-semibold text-white">
          + Novo orçamento
        </button>
      </header>
      {selecionados.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-azul bg-azul-claro px-4 py-2.5 text-sm">
          <span className="font-semibold text-azul">{selecionados.length} {selecionados.length === 1 ? "orçamento selecionado" : "orçamentos selecionados"}</span>
          <button type="button" onClick={() => setMarcados(new Set())} className="font-semibold text-cinza">Limpar seleção</button>
          <button type="button" onClick={excluirSelecionados} disabled={excluindo} className="ml-auto h-[34px] rounded-lg bg-perdido px-3.5 text-[13px] font-semibold text-white disabled:opacity-50">
            {excluindo ? "Excluindo…" : "Excluir selecionados"}
          </button>
        </div>
      )}
      <Erro texto={erro} />

      {orcamentos.length > 0 && (
        <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-linha bg-white p-3">
          <input type="search" value={nome} onChange={filtrar(setNome)} placeholder="Nome do cliente…" aria-label="Filtrar por nome do cliente" className={`${campo} w-56`} />
          <input type="search" inputMode="numeric" value={numero} onChange={filtrar(setNumero)} placeholder="Nº do orçamento" aria-label="Filtrar por número" className={`${campo} w-40`} />
          <label className="flex items-center gap-1.5 text-[13px] text-cinza">
            De <input type="date" value={de} onChange={filtrar(setDe)} aria-label="Criado a partir de" className={campo} />
          </label>
          <label className="flex items-center gap-1.5 text-[13px] text-cinza">
            até <input type="date" value={ate} onChange={filtrar(setAte)} aria-label="Criado até" className={campo} />
          </label>
          {filtrando && (
            <button type="button" onClick={() => { setNome(""); setNumero(""); setDe(""); setAte(""); setPagina(1); }} className="text-[13px] font-semibold text-azul">
              Limpar filtros
            </button>
          )}
        </div>
      )}

      {orcamentos.length === 0 ? (
        <p className="text-sm text-cinza">Nenhum orçamento ainda. Clique em “+ Novo orçamento” e escolha o cliente, ou use “Criar orçamento” no painel de um negócio.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-linha bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-fundo text-[11px] font-bold uppercase tracking-wider text-cinza">
              <tr>
                <th className="w-10 py-3 pr-0 pl-5">
                  <input
                    type="checkbox"
                    checked={todosMarcados}
                    onChange={() =>
                      setMarcados((atual) => {
                        const novo = new Set(atual);
                        daPagina.forEach((o) => (todosMarcados ? novo.delete(o.id) : novo.add(o.id)));
                        return novo;
                      })
                    }
                    aria-label="Selecionar todos os orçamentos desta página"
                    className="size-4 accent-azul"
                  />
                </th>
                {["Nº", "Cliente", "Situação", "Criado em", "Validade", "Total"].map((t, i) => (
                  <th key={t} className={`px-5 py-3 whitespace-nowrap ${i === 5 ? "text-right" : ""}`}>{t}</th>
                ))}
                <th className="w-12"><span className="sr-only">Excluir</span></th>
              </tr>
            </thead>
            <tbody>
              {daPagina.map((o) => (
                <tr key={o.id} className={`border-t border-[#f1f3f6] ${marcados.has(o.id) ? "bg-azul-claro" : "hover:bg-fundo"}`}>
                  <td className="py-3 pr-0 pl-5">
                    <input type="checkbox" checked={marcados.has(o.id)} onChange={() => marcar(o.id)} aria-label={`Selecionar o orçamento ${numeroOrcamento(o.numero)}`} className="size-4 accent-azul" />
                  </td>
                  <td className="px-5 py-3 font-mono text-[13px]">
                    <Link href={`/orcamentos/${o.id}`} className="font-semibold text-azul hover:underline">{numeroOrcamento(o.numero)}</Link>
                  </td>
                  <td className="px-5 py-3 font-semibold">{o.cliente}</td>
                  <td className="px-5 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${o.status === "enviado" ? "bg-ganho-claro text-ganho" : "bg-[#f1f3f6] text-cinza"}`}>
                      {o.status === "enviado" ? "Enviado" : "Rascunho"}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-cinza">{formatarData(new Date(o.criadoEm))}</td>
                  <td className="px-5 py-3 text-cinza">{formatarData(new Date(`${o.validade}T12:00:00`))}</td>
                  <td className="px-5 py-3 text-right font-bold whitespace-nowrap">{formatarReal(o.total)}</td>
                  <td className="pr-3 text-right">
                    <button
                      type="button"
                      onClick={async () => {
                        const r = await apagarOrcamento({ id: o.id, numero: o.numero, cliente: o.cliente, enviado: o.status === "enviado" });
                        if (r === "apagado") {
                          setOrcamentos((lista) => lista.filter((x) => x.id !== o.id));
                          setMarcados((atual) => {
                            const novo = new Set(atual);
                            novo.delete(o.id);
                            return novo;
                          });
                        }
                        else if (r !== "cancelado") setErro(r);
                      }}
                      title="Excluir orçamento"
                      aria-label={`Excluir o orçamento ${numeroOrcamento(o.numero)}`}
                      className="rounded-md p-1.5 text-cinza hover:bg-perdido-claro hover:text-perdido"
                    >
                      <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={IconeLixeira} /></svg>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtrados.length === 0 && <p className="px-5 py-4 text-sm text-cinza">Nenhum orçamento com esses filtros.</p>}
        </div>
      )}

      {filtrados.length > POR_PAGINA && (
        <nav aria-label="Páginas" className="flex flex-wrap items-center justify-center gap-1.5">
          <button type="button" onClick={() => setPagina(paginaAtual - 1)} disabled={paginaAtual === 1} className="h-9 rounded-lg border border-linha bg-white px-3 text-[13px] font-semibold disabled:opacity-40">‹ Anterior</button>
          {Array.from({ length: totalPaginas }, (_, i) => i + 1).map((n) => (
            <button key={n} type="button" onClick={() => setPagina(n)} aria-current={n === paginaAtual ? "page" : undefined}
              className={`size-9 rounded-lg text-[13px] font-semibold ${n === paginaAtual ? "bg-azul text-white" : "border border-linha bg-white"}`}>
              {n}
            </button>
          ))}
          <button type="button" onClick={() => setPagina(paginaAtual + 1)} disabled={paginaAtual === totalPaginas} className="h-9 rounded-lg border border-linha bg-white px-3 text-[13px] font-semibold disabled:opacity-40">Próxima ›</button>
        </nav>
      )}
      {filtrados.length > 0 && (
        <p className="text-center text-xs text-cinza">
          Mostrando {(paginaAtual - 1) * POR_PAGINA + 1}–{Math.min(paginaAtual * POR_PAGINA, filtrados.length)} de {filtrados.length} orçamentos
        </p>
      )}

      {escolhendo && (
        <Gaveta titulo="Novo orçamento: para qual cliente?" aoFechar={() => setEscolhendo(false)}>
          <p className="-mt-2 text-[13px] text-cinza">Aparecem os clientes que têm um negócio no funil. Para um cliente novo, crie o negócio em Negócios.</p>
          <EscolherContato
            contatos={leads.map((l) => ({ id: l.negocioId, nome: l.nome, telefone: l.telefone }))}
            aoEscolher={(c) => criar({ negocioId: c.id, nome: c.nome, telefone: c.telefone })}
          />
        </Gaveta>
      )}
    </div>
  );
}

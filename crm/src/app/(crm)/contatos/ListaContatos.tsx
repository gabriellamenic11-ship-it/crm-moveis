"use client";

import { useRef, useState } from "react";
import Campo, { BotaoPrincipal, Erro } from "@/components/Campo";
import Gaveta, { Escolha } from "@/components/Gaveta";
import { diasDesde, formatarTelefone, soDigitos, telefoneValido, textoDias, iniciais } from "@/lib/regras";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { todasAsPaginas } from "@/lib/paginas";
import type { Tag } from "@/lib/tipos";
import { POR_PAGINA, consultaContatos, paraContatoLista, type FaseLista, type FiltroContatos, type Pessoa } from "./mapear";

export type Contato = {
  id: string;
  nome: string;
  telefone: string;
  origem: string | null;
  agencia: string | null;
  observacao: string;
  negocioId: string | null; // negócio mais recente (etapa e responsável vêm dele)
  faseId: string | null;
  vendedorId: string | null;
  etapa: string | null; // fase do negócio mais recente
  etapaTipo: string | null;
  responsavel: string | null;
  ultimoContato: string; // data ISO
};

function CorEtapa({ c }: { c: Contato }) {
  if (!c.etapa) return <span className="text-cinza">Sem negócio</span>;
  const cor =
    c.etapaTipo === "vendido" ? "bg-ganho-claro text-ganho" : c.etapaTipo === "perdido" ? "bg-perdido-claro text-perdido" : "bg-azul-claro text-azul";
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${cor}`}>{c.etapa}</span>;
}


type PropsForm = { lojaId: string; usuarioId: string; admin: boolean; origens: Tag[]; agencias: Tag[]; fases: FaseLista[]; equipe: Pessoa[]; contato?: Contato; aoSalvar: (c: Contato, fechar?: boolean) => void; aoFechar: () => void };

// Novo contato ou edição (quando recebe `contato`).
function FormContato({ lojaId, usuarioId, admin, origens, agencias, fases, equipe, contato, aoSalvar, aoFechar }: PropsForm) {
  const [erro, setErro] = useState<string | null>(null);
  const [faseId, setFaseId] = useState(contato?.faseId ?? "");
  const [enviando, setEnviando] = useState(false);

  async function salvar(form: FormData) {
    const telefone = soDigitos(String(form.get("telefone")));
    if (!telefoneValido(telefone)) return setErro("Telefone inválido: use o DDD, por exemplo (11) 98742-1180.");
    const dados = {
      nome: String(form.get("nome")).trim(),
      telefone,
      origem: String(form.get("origem")) || null,
      agencia: String(form.get("agencia") ?? "") || null,
      observacao: String(form.get("observacao")).trim(),
    };
    setEnviando(true);
    setErro(null);
    const supabase = supabaseNavegador();
    // Contato novo: o id nasce aqui e grava sem "devolver" a linha (o vendedor que vê só os seus clientes
    // ainda não enxergaria o contato nesse instante, e o banco recusaria a resposta).
    const novoId = crypto.randomUUID();
    const { data, error } = contato
      ? await supabase.from("contatos").update(dados).eq("id", contato.id).select("id, criado_em").single()
      : await supabase.from("contatos").insert({ ...dados, id: novoId, loja_id: lojaId }).then((r) => ({ error: r.error, data: { id: novoId, criado_em: new Date().toISOString() } }));
    setEnviando(false);
    if (error?.code === "23505") return setErro("Já existe um contato com esse telefone. Use a busca para encontrá-lo.");
    if (error) return setErro("Não foi possível salvar o contato. Tente de novo.");
    const salvo: Contato = contato
      ? { ...contato, ...dados }
      : { ...dados, id: data.id, negocioId: null, faseId: null, vendedorId: null, etapa: null, etapaTipo: null, responsavel: null, ultimoContato: data.criado_em };

    // Etapa e responsável ficam no negócio do contato: muda o que já existe ou coloca no funil.
    // Vendedor não escolhe responsável: o cliente que ele cadastra fica com ele (quem distribui é o dono ou o gerente).
    const vendedorId = admin ? String(form.get("vendedor") ?? "") || null : (salvo.vendedorId ?? usuarioId);
    if (faseId && (faseId !== salvo.faseId || vendedorId !== salvo.vendedorId)) {
      setEnviando(true);
      const r = salvo.negocioId
        ? await supabase.from("negocios").update({ fase_id: faseId, vendedor_id: vendedorId }).eq("id", salvo.negocioId).select("id").single()
        : await supabase.from("negocios").insert({ loja_id: lojaId, contato_id: salvo.id, fase_id: faseId, vendedor_id: vendedorId }).select("id").single();
      setEnviando(false);
      if (r.error || !r.data) {
        aoSalvar(salvo, false);
        return setErro("O contato foi salvo, mas não foi possível mudar a etapa ou o responsável. Tente de novo.");
      }
      const fase = fases.find((f) => f.id === faseId);
      Object.assign(salvo, {
        negocioId: r.data.id,
        faseId,
        vendedorId,
        etapa: fase?.nome ?? null,
        etapaTipo: fase?.tipo ?? null,
        responsavel: equipe.find((p) => p.id === vendedorId)?.nome ?? null,
      });
    }
    aoSalvar(salvo);
  }

  // Origem/agência que não está mais na lista da loja continua aparecendo como opção (não some ao salvar).
  const opcoes = (tags: Tag[], atual: string | null | undefined) => [
    ...tags.map((t) => t.nome),
    ...(atual && !tags.some((t) => t.nome === atual) ? [atual] : []),
  ];

  return (
    <Gaveta titulo={contato ? "Editar contato" : "Novo contato"} aoFechar={aoFechar}>
      <form action={salvar} className="flex flex-1 flex-col gap-4">
        <Campo rotulo="Nome *" name="nome" required maxLength={120} autoFocus defaultValue={contato?.nome} />
        <Campo rotulo="WhatsApp (com DDD) *" name="telefone" type="tel" required placeholder="(11) 98742-1180" defaultValue={contato ? formatarTelefone(contato.telefone) : undefined} />
        <Escolha rotulo="Origem" name="origem" defaultValue={contato?.origem ?? ""}>
          <option value="">Não informada</option>
          {opcoes(origens, contato?.origem).map((nome) => (
            <option key={nome} value={nome}>{nome}</option>
          ))}
        </Escolha>
        {(agencias.length > 0 || contato?.agencia) && (
          <Escolha rotulo="Agência" name="agencia" defaultValue={contato?.agencia ?? ""}>
            <option value="">Sem agência</option>
            {opcoes(agencias, contato?.agencia).map((nome) => (
              <option key={nome} value={nome}>{nome}</option>
            ))}
          </Escolha>
        )}
        <Escolha rotulo="Etapa" name="fase" value={faseId} onChange={(e) => setFaseId(e.target.value)}>
          {!contato?.negocioId && <option value="">Sem negócio (fora do funil)</option>}
          {fases.map((f) => (
            <option key={f.id} value={f.id}>{f.nome}</option>
          ))}
        </Escolha>
        {admin && (
          <Escolha rotulo="Responsável" name="vendedor" defaultValue={contato?.vendedorId ?? ""} disabled={!faseId}>
            <option value="">Sem responsável</option>
            {equipe.map((p) => (
              <option key={p.id} value={p.id}>{p.nome}</option>
            ))}
          </Escolha>
        )}
        <Campo rotulo="Observação" name="observacao" maxLength={500} placeholder="Ex.: procura mesa de jantar para 6 lugares" defaultValue={contato?.observacao} />
        <Erro texto={erro} />
        <div className="mt-auto">
          <BotaoPrincipal disabled={enviando} className="w-full">{enviando ? "Salvando…" : "Salvar contato"}</BotaoPrincipal>
        </div>
      </form>
    </Gaveta>
  );
}

type Props = { contatosIniciais: Contato[]; totalInicial: number; origens: Tag[]; agencias: Tag[]; lojaId: string; lojaNome: string; podeExportar: boolean; fases: FaseLista[]; equipe: Pessoa[]; usuarioId: string; admin: boolean };

// Célula da planilha: entre aspas, e sem deixar começar com = + - @ (o Excel trataria como fórmula).
const celula = (valor: string) => {
  const seguro = /^[=+\-@\t\r]/.test(valor) ? `'${valor}` : valor;
  return `"${seguro.replace(/"/g, '""')}"`;
};

function baixarPlanilha(contatos: Contato[], lojaNome: string) {
  const cabecalho = ["Nome", "WhatsApp", "Origem", "Agência", "Etapa", "Responsável", "Último contato", "Observação"];
  const linhas = contatos.map((c) => [
    c.nome,
    formatarTelefone(c.telefone),
    c.origem ?? "",
    c.agencia ?? "",
    c.etapa ?? "",
    c.responsavel ?? "",
    new Date(c.ultimoContato).toLocaleDateString("pt-BR"),
    c.observacao,
  ]);
  // Ponto e vírgula e o marcador UTF-8 no início: o Excel em português abre com acentos e colunas certas.
  const csv = "﻿" + [cabecalho, ...linhas].map((l) => l.map(celula).join(";")).join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  link.download = `contatos-${lojaNome.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}

export default function ListaContatos({ contatosIniciais, totalInicial, origens, agencias, lojaId, lojaNome, podeExportar, fases, equipe, usuarioId, admin }: Props) {
  const [contatos, setContatos] = useState(contatosIniciais); // só a página que está na tela
  const [total, setTotal] = useState(totalInicial); // total com os filtros aplicados
  const [filtro, setFiltro] = useState<FiltroContatos>({ busca: "", origem: "", agencia: "" });
  const [pagina, setPagina] = useState(0);
  const [carregando, setCarregando] = useState(false);
  const [erroLista, setErroLista] = useState<string | null>(null);
  const [criando, setCriando] = useState(false);
  const [editando, setEditando] = useState<Contato | null>(null);
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  const [excluindo, setExcluindo] = useState(false);
  const [erroExcluir, setErroExcluir] = useState<string | null>(null);
  const pedido = useRef(0); // ignora respostas atrasadas de buscas antigas
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null);

  const totalPaginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  const selecionados = contatos.filter((c) => marcados.has(c.id));
  const todosMarcados = contatos.length > 0 && selecionados.length === contatos.length;
  const filtrando = !!(filtro.busca.trim() || filtro.origem || filtro.agencia);

  // Pede ao banco a página escolhida, já com busca e filtros (500 por vez).
  async function carregar(f: FiltroContatos, p: number) {
    const meu = ++pedido.current;
    setCarregando(true);
    setErroLista(null);
    const { data, count, error } = await consultaContatos(supabaseNavegador(), lojaId, f).range(p * POR_PAGINA, (p + 1) * POR_PAGINA - 1);
    if (meu !== pedido.current) return;
    setCarregando(false);
    if (error || !data) return setErroLista("Não foi possível carregar os contatos. Confira sua internet e tente de novo.");
    setContatos(data.map((c) => paraContatoLista(c, fases, equipe)));
    setTotal(count ?? data.length);
    setPagina(p);
    setMarcados(new Set());
    if (p !== pagina) document.querySelector("main")?.scrollTo({ top: 0 }); // página nova começa do topo
  }

  function mudarFiltro(novo: Partial<FiltroContatos>, esperar = false) {
    const f = { ...filtro, ...novo };
    setFiltro(f);
    if (espera.current) clearTimeout(espera.current);
    // Na busca digitada, espera a pessoa parar de digitar antes de pedir ao banco.
    if (esperar) espera.current = setTimeout(() => carregar(f, 0), 350);
    else carregar(f, 0);
  }

  async function exportar() {
    setCarregando(true);
    const { data, error } = await todasAsPaginas((de, ate) => consultaContatos(supabaseNavegador(), lojaId, filtro).range(de, ate));
    setCarregando(false);
    if (error || !data) return setErroLista("Não foi possível baixar a planilha. Tente de novo.");
    baixarPlanilha(data.map((c) => paraContatoLista(c, fases, equipe)), lojaNome);
  }

  function marcar(id: string) {
    setMarcados((atual) => {
      const novo = new Set(atual);
      if (novo.has(id)) novo.delete(id);
      else novo.add(id);
      return novo;
    });
  }

  async function excluir(lista: Contato[]) {
    const quem = lista.length === 1 ? `o contato ${lista[0].nome}` : `${lista.length} contatos`;
    if (!confirm(`Excluir ${quem}? As conversas e os negócios ${lista.length === 1 ? "dele" : "deles"} também são apagados. Os orçamentos continuam salvos. Isso não pode ser desfeito.`)) return;
    setExcluindo(true);
    setErroExcluir(null);
    const apagados: string[] = [];
    // Em partes de 100: o pedido fica curto, mesmo excluindo centenas de uma vez.
    for (let i = 0; i < lista.length; i += 100) {
      const { data, error } = await supabaseNavegador().from("contatos").delete().in("id", lista.slice(i, i + 100).map((c) => c.id)).select("id");
      if (error) {
        setErroExcluir("Não foi possível excluir todos os contatos. Tente de novo.");
        break;
      }
      apagados.push(...(data ?? []).map((c) => c.id));
    }
    setContatos((atual) => atual.filter((c) => !apagados.includes(c.id)));
    setTotal((t) => t - apagados.length);
    setMarcados(new Set());
    setExcluindo(false);
  }
  // Navegação entre páginas: aparece em cima e embaixo da lista (não precisa rolar os 500 para trocar).
  const paginas = (
  <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
              <span className="text-cinza">
                Mostrando {pagina * POR_PAGINA + 1}–{pagina * POR_PAGINA + contatos.length} de {total}
              </span>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => carregar(filtro, pagina - 1)} disabled={pagina === 0 || carregando} className="h-[34px] rounded-lg border border-linha bg-white px-3 text-[13px] font-semibold disabled:opacity-40">
                  ‹ Anterior
                </button>
                <span className="text-[13px] text-cinza">Página {pagina + 1} de {totalPaginas}</span>
                <button type="button" onClick={() => carregar(filtro, pagina + 1)} disabled={pagina >= totalPaginas - 1 || carregando} className="h-[34px] rounded-lg border border-linha bg-white px-3 text-[13px] font-semibold disabled:opacity-40">
                  Próxima ›
                </button>
              </div>
            </div>
  );

  const estiloFiltro = (ativo: boolean) => `h-[38px] rounded-lg border px-2.5 text-[13px] font-semibold ${ativo ? "border-azul bg-azul-claro text-azul" : "border-linha bg-white"}`;

  return (
    <div className="flex flex-col gap-5 px-4 md:px-8 py-5 md:py-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-baseline gap-3.5">
          <h1 className="text-[28px] font-bold tracking-tight">Contatos</h1>
          <span className="text-sm text-cinza">{total} {filtrando ? "contatos encontrados" : "contatos da loja"}{carregando ? " · carregando…" : ""}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="search"
            value={filtro.busca}
            onChange={(e) => mudarFiltro({ busca: e.target.value }, true)}
            placeholder="Buscar por nome ou telefone…"
            aria-label="Buscar contato por nome ou telefone"
            className="h-[38px] w-full rounded-lg sm:w-72 border border-linha bg-white px-3 text-sm outline-azul"
          />
          <select value={filtro.origem} onChange={(e) => mudarFiltro({ origem: e.target.value })} aria-label="Filtrar por origem" className={estiloFiltro(!!filtro.origem)}>
            <option value="">Origem: todas</option>
            {origens.map((t) => <option key={t.id} value={t.nome}>{t.nome}</option>)}
          </select>
          {agencias.length > 0 && (
            <select value={filtro.agencia} onChange={(e) => mudarFiltro({ agencia: e.target.value })} aria-label="Filtrar por agência" className={estiloFiltro(!!filtro.agencia)}>
              <option value="">Agência: todas</option>
              {agencias.map((t) => <option key={t.id} value={t.nome}>{t.nome}</option>)}
              <option value="-">Sem agência</option>
            </select>
          )}
          {podeExportar && (
            <button
              type="button"
              onClick={exportar}
              disabled={total === 0 || carregando}
              className="h-[38px] rounded-lg border border-linha bg-white px-3.5 text-[13px] font-semibold disabled:opacity-50"
              title="Baixa os contatos da lista (com os filtros aplicados) numa planilha"
            >
              Exportar planilha
            </button>
          )}
          <button type="button" onClick={() => setCriando(true)} className="h-[38px] rounded-lg bg-azul px-4 text-sm font-semibold text-white">
            + Novo contato
          </button>
        </div>
      </header>

      {selecionados.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-azul bg-azul-claro px-4 py-2.5 text-sm">
          <span className="font-semibold text-azul">{selecionados.length} {selecionados.length === 1 ? "contato selecionado" : "contatos selecionados"}</span>
          <button type="button" onClick={() => setMarcados(new Set())} className="font-semibold text-cinza">Limpar seleção</button>
          <button
            type="button"
            onClick={() => excluir(selecionados)}
            disabled={excluindo}
            className="ml-auto h-[34px] rounded-lg bg-perdido px-3.5 text-[13px] font-semibold text-white disabled:opacity-50"
          >
            {excluindo ? "Excluindo…" : "Excluir selecionados"}
          </button>
        </div>
      )}
      <Erro texto={erroExcluir ?? erroLista} />

      {contatos.length === 0 && !filtrando ? (
        <p className="text-sm text-cinza">Nenhum contato ainda. Clique em “+ Novo contato” ou crie um negócio em Negócios.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-linha bg-white">
          {totalPaginas > 1 && <div className="border-b border-linha">{paginas}</div>}
          <table className="w-full text-left text-sm">
            <thead className="bg-fundo text-[11px] font-bold uppercase tracking-wider text-cinza">
              <tr>
                <th className="w-10 pl-5 pr-0 py-3">
                  <input
                    type="checkbox"
                    checked={todosMarcados}
                    onChange={() => setMarcados(todosMarcados ? new Set() : new Set(contatos.map((c) => c.id)))}
                    aria-label="Selecionar todos os contatos desta página"
                    className="size-4 accent-azul"
                  />
                </th>
                {["Nome", "WhatsApp", "Origem", ...(agencias.length ? ["Agência"] : []), "Etapa", "Responsável", "Último contato"].map((t) => (
                  <th key={t} className="px-5 py-3 whitespace-nowrap">{t}</th>
                ))}
                <th className="w-20"><span className="sr-only">Editar e excluir</span></th>
              </tr>
            </thead>
            <tbody>
              {contatos.map((c) => {
                const dias = diasDesde(new Date(c.ultimoContato));
                return (
                  <tr key={c.id} className={`border-t border-[#f1f3f6] ${marcados.has(c.id) ? "bg-azul-claro" : ""}`} title={c.observacao || undefined}>
                    <td className="pl-5 pr-0 py-3">
                      <input type="checkbox" checked={marcados.has(c.id)} onChange={() => marcar(c.id)} aria-label={`Selecionar ${c.nome}`} className="size-4 accent-azul" />
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#dce6f2] text-xs font-bold text-marinho">
                          {iniciais(c.nome)}
                        </span>
                        <button type="button" onClick={() => setEditando(c)} className="text-left font-semibold hover:text-azul hover:underline" title="Editar contato">
                          {c.nome}
                        </button>
                      </div>
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">{formatarTelefone(c.telefone)}</td>
                    <td className="px-5 py-3 text-cinza">{c.origem ?? "—"}</td>
                    {agencias.length > 0 && <td className="px-5 py-3 text-cinza">{c.agencia ?? "—"}</td>}
                    <td className="px-5 py-3 whitespace-nowrap"><CorEtapa c={c} /></td>
                    <td className="px-5 py-3">{c.responsavel ?? <span className="text-cinza">Sem responsável</span>}</td>
                    <td className="px-5 py-3 whitespace-nowrap text-cinza">{dias === 0 ? "Hoje" : `há ${textoDias(dias)}`}</td>
                    <td className="whitespace-nowrap pr-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setEditando(c)}
                        title="Editar contato"
                        aria-label={`Editar ${c.nome}`}
                        className="rounded-md p-1.5 text-azul hover:bg-azul-claro"
                      >
                        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        onClick={() => excluir([c])}
                        disabled={excluindo}
                        title="Excluir contato"
                        aria-label={`Excluir ${c.nome}`}
                        className="rounded-md p-1.5 text-perdido hover:bg-perdido-claro disabled:opacity-50"
                      >
                        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6" />
                        </svg>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {contatos.length === 0 && <p className="px-5 py-4 text-sm text-cinza">Nenhum contato encontrado com esses filtros.</p>}
          {totalPaginas > 1 && <div className="border-t border-linha">{paginas}</div>}
        </div>
      )}

      {criando && (
        <FormContato
          usuarioId={usuarioId}
          admin={admin}
          lojaId={lojaId}
          origens={origens}
          agencias={agencias}
          fases={fases}
          equipe={equipe}
          aoFechar={() => setCriando(false)}
          aoSalvar={(c, fechar = true) => {
            setContatos((lista) => {
              if (!lista.some((x) => x.id === c.id)) setTotal((t) => t + 1);
              return [c, ...lista.filter((x) => x.id !== c.id)];
            });
            if (fechar) setCriando(false);
          }}
        />
      )}
      {editando && (
        <FormContato
          usuarioId={usuarioId}
          admin={admin}
          key={editando.id}
          lojaId={lojaId}
          origens={origens}
          agencias={agencias}
          fases={fases}
          equipe={equipe}
          contato={editando}
          aoFechar={() => setEditando(null)}
          aoSalvar={(c, fechar = true) => {
            setContatos((lista) => lista.map((x) => (x.id === c.id ? c : x)));
            if (fechar) setEditando(null);
          }}
        />
      )}
    </div>
  );
}

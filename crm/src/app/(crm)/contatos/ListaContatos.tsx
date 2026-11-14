"use client";

import { useState } from "react";
import Campo, { BotaoPrincipal, Erro } from "@/components/Campo";
import Gaveta, { Escolha } from "@/components/Gaveta";
import { combinaBusca, diasDesde, formatarTelefone, soDigitos, telefoneValido, textoDias } from "@/lib/regras";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import type { Tag } from "@/lib/tipos";

export type Contato = {
  id: string;
  nome: string;
  telefone: string;
  origem: string | null;
  agencia: string | null;
  observacao: string;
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

function iniciais(nome: string) {
  return nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("");
}

type PropsNovo = { lojaId: string; origens: Tag[]; agencias: Tag[]; aoCriar: (c: Contato) => void; aoFechar: () => void };

function NovoContato({ lojaId, origens, agencias, aoCriar, aoFechar }: PropsNovo) {
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function criar(form: FormData) {
    const telefone = soDigitos(String(form.get("telefone")));
    if (!telefoneValido(telefone)) return setErro("Telefone inválido: use o DDD, por exemplo (11) 98742-1180.");
    const dados = {
      loja_id: lojaId,
      nome: String(form.get("nome")).trim(),
      telefone,
      origem: String(form.get("origem")) || null,
      agencia: String(form.get("agencia") ?? "") || null,
      observacao: String(form.get("observacao")).trim(),
    };
    setEnviando(true);
    setErro(null);
    const { data, error } = await supabaseNavegador().from("contatos").insert(dados).select("id, criado_em").single();
    setEnviando(false);
    if (error?.code === "23505") return setErro("Já existe um contato com esse telefone. Use a busca para encontrá-lo.");
    if (error) return setErro("Não foi possível salvar o contato. Tente de novo.");
    aoCriar({ ...dados, id: data.id, etapa: null, etapaTipo: null, responsavel: null, ultimoContato: data.criado_em });
  }

  return (
    <Gaveta titulo="Novo contato" aoFechar={aoFechar}>
      <form action={criar} className="flex flex-1 flex-col gap-4">
        <Campo rotulo="Nome *" name="nome" required maxLength={120} autoFocus />
        <Campo rotulo="WhatsApp (com DDD) *" name="telefone" type="tel" required placeholder="(11) 98742-1180" />
        <Escolha rotulo="Origem" name="origem" defaultValue="">
          <option value="">Não informada</option>
          {origens.map((t) => (
            <option key={t.id} value={t.nome}>{t.nome}</option>
          ))}
        </Escolha>
        {agencias.length > 0 && (
          <Escolha rotulo="Agência" name="agencia" defaultValue="">
            <option value="">Sem agência</option>
            {agencias.map((t) => (
              <option key={t.id} value={t.nome}>{t.nome}</option>
            ))}
          </Escolha>
        )}
        <Campo rotulo="Observação" name="observacao" maxLength={500} placeholder="Ex.: procura mesa de jantar para 6 lugares" />
        <Erro texto={erro} />
        <div className="mt-auto">
          <BotaoPrincipal disabled={enviando} className="w-full">{enviando ? "Salvando…" : "Salvar contato"}</BotaoPrincipal>
        </div>
      </form>
    </Gaveta>
  );
}

type Props = { contatosIniciais: Contato[]; origens: Tag[]; agencias: Tag[]; lojaId: string; lojaNome: string; podeExportar: boolean };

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

export default function ListaContatos({ contatosIniciais, origens, agencias, lojaId, lojaNome, podeExportar }: Props) {
  const [contatos, setContatos] = useState(contatosIniciais);
  const [busca, setBusca] = useState("");
  const [origem, setOrigem] = useState("");
  const [agencia, setAgencia] = useState("");
  const [criando, setCriando] = useState(false);
  const visiveis = contatos.filter(
    (c) => combinaBusca(c, busca) && (!origem || c.origem === origem) && (!agencia || (agencia === "-" ? !c.agencia : c.agencia === agencia)),
  );
  const filtro = (ativo: boolean) => `h-[38px] rounded-lg border px-2.5 text-[13px] font-semibold ${ativo ? "border-azul bg-azul-claro text-azul" : "border-linha bg-white"}`;

  return (
    <div className="flex flex-col gap-5 px-4 md:px-8 py-5 md:py-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-baseline gap-3.5">
          <h1 className="text-[28px] font-bold tracking-tight">Contatos</h1>
          <span className="text-sm text-cinza">{contatos.length} contatos da loja</span>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por nome ou telefone…"
            aria-label="Buscar contato por nome ou telefone"
            className="h-[38px] w-full rounded-lg sm:w-72 border border-linha bg-white px-3 text-sm outline-azul"
          />
          <select value={origem} onChange={(e) => setOrigem(e.target.value)} aria-label="Filtrar por origem" className={filtro(!!origem)}>
            <option value="">Origem: todas</option>
            {origens.map((t) => <option key={t.id} value={t.nome}>{t.nome}</option>)}
          </select>
          {agencias.length > 0 && (
            <select value={agencia} onChange={(e) => setAgencia(e.target.value)} aria-label="Filtrar por agência" className={filtro(!!agencia)}>
              <option value="">Agência: todas</option>
              {agencias.map((t) => <option key={t.id} value={t.nome}>{t.nome}</option>)}
              <option value="-">Sem agência</option>
            </select>
          )}
          {podeExportar && (
            <button
              type="button"
              onClick={() => baixarPlanilha(visiveis, lojaNome)}
              disabled={visiveis.length === 0}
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

      {contatos.length === 0 ? (
        <p className="text-sm text-cinza">Nenhum contato ainda. Clique em “+ Novo contato” ou crie um negócio em Negócios.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-linha bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-fundo text-[11px] font-bold uppercase tracking-wider text-cinza">
              <tr>
                {["Nome", "WhatsApp", "Origem", ...(agencias.length ? ["Agência"] : []), "Etapa", "Responsável", "Último contato"].map((t) => (
                  <th key={t} className="px-5 py-3 whitespace-nowrap">{t}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visiveis.map((c) => {
                const dias = diasDesde(new Date(c.ultimoContato));
                return (
                  <tr key={c.id} className="border-t border-[#f1f3f6]" title={c.observacao || undefined}>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#dce6f2] text-xs font-bold text-marinho">
                          {iniciais(c.nome)}
                        </span>
                        <span className="font-semibold">{c.nome}</span>
                      </div>
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">{formatarTelefone(c.telefone)}</td>
                    <td className="px-5 py-3 text-cinza">{c.origem ?? "—"}</td>
                    {agencias.length > 0 && <td className="px-5 py-3 text-cinza">{c.agencia ?? "—"}</td>}
                    <td className="px-5 py-3 whitespace-nowrap"><CorEtapa c={c} /></td>
                    <td className="px-5 py-3">{c.responsavel ?? <span className="text-cinza">Sem responsável</span>}</td>
                    <td className="px-5 py-3 whitespace-nowrap text-cinza">{dias === 0 ? "Hoje" : `há ${textoDias(dias)}`}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {visiveis.length === 0 && <p className="px-5 py-4 text-sm text-cinza">Nenhum contato encontrado com esses filtros.</p>}
        </div>
      )}

      {criando && (
        <NovoContato
          lojaId={lojaId}
          origens={origens}
          agencias={agencias}
          aoFechar={() => setCriando(false)}
          aoCriar={(c) => {
            setContatos((lista) => [c, ...lista]);
            setCriando(false);
          }}
        />
      )}
    </div>
  );
}

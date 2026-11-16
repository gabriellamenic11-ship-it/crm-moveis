"use client";

import { useState } from "react";
import { montarInstrucoes } from "@/lib/instrucoes-ia";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { Agendamento, PassarEquipe, RespostaAutomatica, Retomar } from "./Configuracoes";
import Instrucoes from "./Instrucoes";
import { BaseConhecimento, Consumo, Testar, VisaoGeral, type Secao } from "./Painel";
import type { ConfigIA, Documento, Evento, Visita } from "./tipos";
import { horarioValido } from "./ui";

type Props = {
  lojaId: string; lojaNome: string; souDono: boolean; whatsappLigado: boolean; configInicial: ConfigIA;
  membros: { usuario_id: string; nome: string }[]; fases: { id: string; nome: string }[];
  documentos: Documento[]; visitas: Visita[]; eventos: Evento[];
};

const MENU: { grupo: string; itens: { secao: Secao; nome: string; soDono?: boolean }[] }[] = [
  { grupo: "", itens: [{ secao: "visao", nome: "Visão geral" }, { secao: "testar", nome: "Testar a assistente" }] },
  {
    grupo: "Como ela atende",
    itens: [
      { secao: "instrucoes", nome: "Instruções" }, { secao: "resposta", nome: "Resposta automática" }, { secao: "equipe", nome: "Passar para a equipe" },
      { secao: "agendamento", nome: "Agendamento" }, { secao: "retomar", nome: "Retomar cliente parado" }, { secao: "base", nome: "Base de conhecimento" },
    ],
  },
  { grupo: "Acompanhamento", itens: [{ secao: "consumo", nome: "Consumo", soDono: true }] },
];

export default function Assistente(p: Props) {
  const [secao, setSecao] = useState<Secao>("visao");
  const [salva, setSalva] = useState(p.configInicial);
  const [cfg, setCfg] = useState(p.configInicial);
  const [totalDocs, setTotalDocs] = useState(p.documentos.length);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const alterado = JSON.stringify(cfg) !== JSON.stringify(salva);
  const mudar = (parte: Partial<ConfigIA>) => setCfg((atual) => ({ ...atual, ...parte }));
  const irPara = (s: Secao) => {
    setSecao(s);
    window.scrollTo({ top: 0 });
  };

  const ligadoNoMenu: Partial<Record<Secao, boolean>> = { resposta: cfg.ligada, agendamento: cfg.funcoes.includes("agendar"), retomar: cfg.retomar };

  async function salvar() {
    setErro(null);
    if (!horarioValido(cfg.horario_loja) || !horarioValido(cfg.horario_visitas)) return setErro("Confira os horários: o fim de cada dia precisa ser depois do início.");
    const nome = cfg.nome.trim() || "Lia";
    // Na ficha guiada, as instruções são escritas a partir das respostas; no texto livre, valem as do dono.
    const instrucoes = cfg.modo_instrucoes === "ficha" ? montarInstrucoes({ nome, lojaNome: p.lojaNome, ficha: cfg.ficha, temHorario: true }) : cfg.instrucoes;
    const nova = { ...cfg, nome, instrucoes };
    setSalvando(true);
    const { error } = await supabaseNavegador().from("ia_config").upsert({ loja_id: p.lojaId, ...nova, atualizado_em: new Date().toISOString() });
    setSalvando(false);
    if (error) return setErro("Não foi possível salvar. Tente de novo.");
    setCfg(nova);
    setSalva(nova);
  }

  const props = { cfg, mudar, souDono: p.souDono };
  return (
    <div className="flex flex-col gap-5 px-4 py-5 md:px-8 md:py-7">
      <header className="flex flex-col gap-1.5">
        <p className="text-xs font-semibold uppercase tracking-widest text-cinza">{p.lojaNome}{p.souDono ? "" : " · só o dono altera"}</p>
        <h1 className="text-[28px] font-bold tracking-tight">Assistente IA</h1>
        <p className="max-w-3xl text-[13px] text-cinza">Uma assistente virtual que atende os clientes no WhatsApp da loja, entende o que eles procuram e agenda a visita. Ela só fala da loja e passa para a equipe quando precisa.</p>
      </header>

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <nav aria-label="Seções da assistente" className="flex gap-1 overflow-x-auto lg:sticky lg:top-4 lg:w-60 lg:shrink-0 lg:flex-col lg:overflow-visible">
          {MENU.map((g) => (
            <div key={g.grupo || "inicio"} className="flex gap-1 lg:flex-col lg:border-b lg:border-linha lg:pb-3 lg:last:border-0">
              {g.grupo && <p className="hidden px-3 pt-2 pb-1 text-[11px] font-bold uppercase tracking-widest text-cinza lg:block">{g.grupo}</p>}
              {g.itens.filter((i) => !i.soDono || p.souDono).map((i) => (
                <button key={i.secao} type="button" onClick={() => irPara(i.secao)} aria-current={secao === i.secao ? "page" : undefined}
                  className={`flex shrink-0 items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-[13px] whitespace-nowrap ${secao === i.secao ? "bg-azul font-semibold text-white" : "font-medium text-texto hover:bg-azul-claro"}`}>
                  {i.nome}
                  {i.secao in ligadoNoMenu && <span className={`size-2 rounded-full ${ligadoNoMenu[i.secao] ? "bg-ganho" : "bg-[#c7d0dc]"}`} aria-label={ligadoNoMenu[i.secao] ? "ligado" : "desligado"} />}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <main className="flex min-w-0 flex-1 flex-col gap-5 pb-24">
          {erro && <p role="alert" className="rounded-lg bg-perdido-claro px-3 py-2 text-[13px] text-perdido">{erro}</p>}
          {secao === "visao" && <VisaoGeral cfg={cfg} lojaNome={p.lojaNome} eventos={p.eventos} documentos={totalDocs} irPara={irPara} souDono={p.souDono} />}
          {secao === "testar" && <Testar lojaId={p.lojaId} temAlteracoes={alterado} irPara={irPara} />}
          {secao === "instrucoes" && <Instrucoes {...props} lojaNome={p.lojaNome} />}
          {secao === "resposta" && <RespostaAutomatica {...props} whatsappLigado={p.whatsappLigado} />}
          {secao === "equipe" && <PassarEquipe {...props} membros={p.membros} />}
          {secao === "agendamento" && <Agendamento {...props} fases={p.fases} visitasIniciais={p.visitas} aoErro={setErro} />}
          {secao === "retomar" && <Retomar {...props} />}
          {secao === "base" && <BaseConhecimento lojaId={p.lojaId} souDono={p.souDono} documentosIniciais={p.documentos} aoMudarTotal={setTotalDocs} />}
          {secao === "consumo" && <Consumo eventos={p.eventos} />}

          {p.souDono && !["visao", "testar", "base", "consumo"].includes(secao) && (
            <div className="sticky bottom-4 z-10 flex items-center justify-between gap-3 rounded-[14px] border border-linha bg-white px-5 py-3 shadow-lg">
              <span className={`text-[13px] font-semibold ${alterado ? "text-alerta" : "text-ganho"}`}>{alterado ? "Alterações não salvas" : "✓ Tudo salvo"}</span>
              <span className="flex gap-2">
                {alterado && <button type="button" onClick={() => setCfg(salva)} className="h-10 rounded-lg px-3 text-[13px] font-semibold text-cinza">Desfazer</button>}
                <button type="button" onClick={salvar} disabled={!alterado || salvando} className="h-10 rounded-lg bg-azul px-5 text-sm font-semibold text-white disabled:opacity-50">{salvando ? "Salvando…" : "Salvar"}</button>
              </span>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

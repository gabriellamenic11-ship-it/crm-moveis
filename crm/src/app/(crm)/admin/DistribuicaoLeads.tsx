"use client";

import { useState } from "react";
import { Erro } from "@/components/Campo";
import { supabaseNavegador } from "@/lib/supabase/navegador";

export type Modo = "manual" | "automatica";
// Uma folga: toda semana num dia fixo (diaSemana, 0 = domingo) ou numa data só (dia, "2026-12-24").
export type Folga = { id: string; vendedorId: string; diaSemana: number | null; dia: string | null };

const SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const diaDaSemana = (dia: string) => new Date(`${dia}T12:00:00`).getDay();
const dataCurta = (dia: string) => `${SEMANA[diaDaSemana(dia)].toLowerCase()} ${dia.slice(8)}/${dia.slice(5, 7)}`;

// Como os leads novos do WhatsApp chegam: sem responsável (manual) ou um para cada vendedor, em fila (automática).
// A fila roda no banco (receber_mensagem_whatsapp); aqui o dono ou gerente só escolhe o modo.
export default function DistribuicaoLeads({ inicial, vendedores, ultimoId, folgasIniciais, hoje, lojaId, souDono }: {
  inicial: Modo;
  vendedores: { id: string; nome: string }[]; // na ordem da fila
  ultimoId: string | null; // quem recebeu o último lead
  folgasIniciais: Folga[];
  hoje: string; // em Brasília, "2026-12-24"
  lojaId: string;
  souDono: boolean;
}) {
  const [modo, setModo] = useState(inicial);
  const [erro, setErro] = useState<string | null>(null);
  const [salvo, setSalvo] = useState(false);
  const [folgas, setFolgas] = useState(folgasIniciais);
  const [aberto, setAberto] = useState<string | null>(null); // vendedor com as folgas abertas para mudar

  const folgaHoje = (id: string) => folgas.some((f) => f.vendedorId === id && (f.dia === hoje || f.diaSemana === diaDaSemana(hoje)));
  // Próximo da fila que está trabalhando hoje (igual ao banco). Todos de folga: ninguém.
  const ultimo = vendedores.findIndex((v) => v.id === ultimoId);
  const proximoId = vendedores.map((_, i) => vendedores[(ultimo + 1 + i) % vendedores.length]).find((v) => !folgaHoje(v.id))?.id ?? null;

  function avisarSalvo() {
    setSalvo(true);
    setTimeout(() => setSalvo(false), 2000);
  }

  async function marcar(vendedorId: string, quando: { diaSemana: number } | { dia: string }) {
    const nova: Folga = { id: crypto.randomUUID(), vendedorId, diaSemana: null, dia: null, ...quando };
    if (folgas.some((f) => f.vendedorId === vendedorId && f.diaSemana === nova.diaSemana && f.dia === nova.dia)) return; // já marcada
    setErro(null);
    setFolgas((l) => [...l, nova]);
    const { error } = await supabaseNavegador().from("folgas").insert({ id: nova.id, loja_id: lojaId, usuario_id: vendedorId, dia_semana: nova.diaSemana, dia: nova.dia });
    if (error) {
      setFolgas((l) => l.filter((f) => f.id !== nova.id));
      return setErro("Não foi possível marcar a folga. Tente de novo.");
    }
    avisarSalvo();
  }

  async function tirar(folga: Folga) {
    setErro(null);
    setFolgas((l) => l.filter((f) => f.id !== folga.id));
    const { data, error } = await supabaseNavegador().from("folgas").delete().eq("id", folga.id).select("id");
    if (error || !data?.length) {
      setFolgas((l) => [...l, folga]);
      return setErro("Não foi possível tirar a folga. Tente de novo.");
    }
    avisarSalvo();
  }

  async function escolher(novo: Modo) {
    if (novo === modo) return;
    const antes = modo;
    setModo(novo);
    setErro(null);
    const { data, error } = await supabaseNavegador().from("lojas").update({ distribuicao: novo }).eq("id", lojaId).select("id");
    if (error || !data?.length) {
      setModo(antes);
      return setErro("Não foi possível salvar. Tente de novo.");
    }
    avisarSalvo();
  }

  const opcoes: { valor: Modo; rotulo: string; ajuda: string }[] = [
    { valor: "manual", rotulo: "Manual", ajuda: "O lead chega sem responsável e a equipe escolhe quem atende." },
    { valor: "automatica", rotulo: "Automática", ajuda: "Cada lead novo vai para um vendedor, em fila: depois do último, volta ao primeiro." },
  ];

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-linha bg-white p-6">
      <div className="flex items-baseline justify-between">
        <h2 className="text-base font-bold">Distribuição de leads</h2>
        {salvo && <span className="text-xs font-semibold text-ganho">✓ Salvo</span>}
      </div>
      <div role="radiogroup" aria-label="Distribuição de leads" className="flex flex-col gap-2">
        {opcoes.map((o) => (
          <button
            key={o.valor}
            type="button"
            role="radio"
            aria-checked={modo === o.valor}
            disabled={!souDono}
            onClick={() => escolher(o.valor)}
            className={`flex items-start gap-3 rounded-lg border p-3 text-left ${modo === o.valor ? "border-azul bg-azul-claro" : "border-linha bg-white"} ${souDono ? "" : "cursor-default"}`}
          >
            <span className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border-2 ${modo === o.valor ? "border-azul" : "border-[#c7d0dc]"}`}>
              {modo === o.valor && <span className="size-2 rounded-full bg-azul" />}
            </span>
            <span className="flex flex-col gap-0.5">
              <span className="text-sm font-semibold">{o.rotulo}</span>
              <span className="text-xs text-cinza">{o.ajuda}</span>
            </span>
          </button>
        ))}
      </div>
      {modo === "automatica" && (
        vendedores.length === 0 ? (
          <p className="rounded-lg bg-alerta-claro p-3 text-xs font-semibold text-alerta">
            A loja ainda não tem vendedores. Até ter, os leads chegam sem responsável.
          </p>
        ) : (
          <div className="flex flex-col gap-1.5 border-t border-linha pt-3">
            <p className="text-xs font-semibold text-cinza">Ordem da fila</p>
            <ol className="flex flex-col gap-1">
              {vendedores.map((v, i) => {
                const dele = folgas.filter((f) => f.vendedorId === v.id);
                const semanais = dele.filter((f) => f.diaSemana != null).sort((a, b) => a.diaSemana! - b.diaSemana!);
                const datas = dele.filter((f) => f.dia).sort((a, b) => a.dia!.localeCompare(b.dia!));
                const resumo = [...semanais.map((f) => SEMANA[f.diaSemana!].toLowerCase()), ...datas.map((f) => dataCurta(f.dia!))].join(", ");
                const deFolga = folgaHoje(v.id);
                return (
                  <li key={v.id} className="flex flex-col gap-2 rounded-lg border border-linha px-3 py-2 text-[13px]">
                    <div className="flex items-center gap-2">
                      <span className="w-4 text-right text-cinza">{i + 1}.</span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className={`truncate font-semibold ${deFolga ? "text-cinza" : ""}`}>{v.nome}</span>
                        {resumo && <span className="text-[11px] text-cinza">Folga: {resumo}</span>}
                      </span>
                      {deFolga && <span className="shrink-0 rounded-full bg-alerta-claro px-2 py-0.5 text-[11px] font-semibold text-alerta">de folga hoje</span>}
                      {v.id === proximoId && <span className="shrink-0 rounded-full bg-azul-claro px-2 py-0.5 text-[11px] font-semibold text-azul">próximo lead</span>}
                      {souDono && (
                        <button type="button" aria-expanded={aberto === v.id} aria-label={`Folgas de ${v.nome}`} onClick={() => setAberto(aberto === v.id ? null : v.id)} className="shrink-0 rounded-lg border border-linha px-2.5 py-1 text-xs font-semibold text-azul hover:border-azul">
                          {aberto === v.id ? "Fechar" : "Folga"}
                        </button>
                      )}
                    </div>
                    {souDono && aberto === v.id && (
                      <div className="flex flex-col gap-3 border-t border-linha pt-2.5 pb-1">
                        <div className="flex flex-col gap-1.5">
                          <span className="text-xs text-cinza">Folga toda semana</span>
                          <div className="flex flex-wrap gap-1.5">
                            {SEMANA.map((nome, d) => {
                              const marcada = semanais.find((f) => f.diaSemana === d);
                              return (
                                <button key={nome} type="button" aria-pressed={!!marcada} onClick={() => (marcada ? tirar(marcada) : marcar(v.id, { diaSemana: d }))} className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${marcada ? "border-azul bg-azul text-white" : "border-linha bg-white hover:border-azul"}`}>
                                  {nome}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                        <div className="flex flex-col gap-1.5">
                          <span className="text-xs text-cinza">Folga só em um dia</span>
                          <form
                            className="flex gap-2"
                            onSubmit={(e) => {
                              e.preventDefault();
                              const dia = String(new FormData(e.currentTarget).get("dia") ?? "");
                              if (!dia) return;
                              e.currentTarget.reset();
                              marcar(v.id, { dia });
                            }}
                          >
                            <input name="dia" type="date" min={hoje} required aria-label={`Dia da folga de ${v.nome}`} className="h-9 min-w-0 flex-1 rounded-lg border border-linha bg-white px-2 text-[13px]" />
                            <button type="submit" className="h-9 shrink-0 rounded-lg bg-azul px-3.5 text-[13px] font-semibold text-white">Marcar</button>
                          </form>
                          {datas.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {datas.map((f) => (
                                <button key={f.id} type="button" onClick={() => tirar(f)} aria-label={`Tirar folga de ${dataCurta(f.dia!)}`} title="Tirar esta folga" className="rounded-full bg-azul-claro px-2.5 py-1 text-xs font-semibold text-azul">
                                  {dataCurta(f.dia!)} <span aria-hidden>×</span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
            {!proximoId && <p className="rounded-lg bg-alerta-claro p-3 text-xs font-semibold text-alerta">Todos estão de folga hoje. Os leads novos vão chegar sem responsável.</p>}
            <p className="text-[11px] text-cinza">Vale para os leads novos do WhatsApp. Quem está de folga é pulado e o lead vai para o próximo. Dono e gerente não entram na fila.</p>
          </div>
        )
      )}
      <Erro texto={erro} />
    </section>
  );
}

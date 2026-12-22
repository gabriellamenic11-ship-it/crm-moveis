"use client";

import { useState } from "react";
import { Erro } from "@/components/Campo";
import { supabaseNavegador } from "@/lib/supabase/navegador";

export type Modo = "manual" | "automatica";

// Como os leads novos do WhatsApp chegam: sem responsável (manual) ou um para cada vendedor, em fila (automática).
// A fila roda no banco (receber_mensagem_whatsapp); aqui o dono ou gerente só escolhe o modo.
export default function DistribuicaoLeads({ inicial, vendedores, ultimoId, deFolgaInicial, lojaId, souDono }: {
  inicial: Modo;
  vendedores: { id: string; nome: string }[]; // na ordem da fila
  ultimoId: string | null; // quem recebeu o último lead
  deFolgaInicial: string[]; // vendedores de folga agora
  lojaId: string;
  souDono: boolean;
}) {
  const [modo, setModo] = useState(inicial);
  const [erro, setErro] = useState<string | null>(null);
  const [salvo, setSalvo] = useState(false);
  const [deFolga, setDeFolga] = useState(deFolgaInicial);
  const [mudando, setMudando] = useState<string | null>(null);

  // Próximo da fila que está trabalhando (igual ao banco). Todos de folga: ninguém.
  const ultimo = vendedores.findIndex((v) => v.id === ultimoId);
  const proximoId = vendedores.map((_, i) => vendedores[(ultimo + 1 + i) % vendedores.length]).find((v) => !deFolga.includes(v.id))?.id ?? null;

  function avisarSalvo() {
    setSalvo(true);
    setTimeout(() => setSalvo(false), 2000);
  }

  // Liga ou desliga a folga: de folga, a fila pula a pessoa até alguém desligar.
  async function mudarFolga(id: string) {
    const folgar = !deFolga.includes(id);
    setErro(null);
    setMudando(id);
    const tabela = supabaseNavegador().from("folgas");
    const { error } = folgar
      ? await tabela.upsert({ loja_id: lojaId, usuario_id: id }, { onConflict: "loja_id,usuario_id", ignoreDuplicates: true })
      : await tabela.delete().eq("loja_id", lojaId).eq("usuario_id", id);
    setMudando(null);
    if (error) return setErro("Não foi possível mudar a folga. Tente de novo.");
    setDeFolga((l) => (folgar ? [...l, id] : l.filter((x) => x !== id)));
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
                const folga = deFolga.includes(v.id);
                return (
                  <li key={v.id} className="flex items-center gap-2 rounded-lg border border-linha px-3 py-2 text-[13px]">
                    <span className="w-4 text-right text-cinza">{i + 1}.</span>
                    <span className={`min-w-0 flex-1 truncate font-semibold ${folga ? "text-cinza" : ""}`}>{v.nome}</span>
                    {v.id === proximoId && <span className="shrink-0 rounded-full bg-azul-claro px-2 py-0.5 text-[11px] font-semibold text-azul">próximo lead</span>}
                    {souDono ? (
                      <button
                        type="button"
                        aria-pressed={folga}
                        aria-label={`Folga de ${v.nome}`}
                        title={folga ? "Clique quando a pessoa voltar a trabalhar" : "Clique para pular esta pessoa na fila"}
                        disabled={mudando === v.id}
                        onClick={() => mudarFolga(v.id)}
                        className={`shrink-0 rounded-lg border px-2.5 py-1 text-xs font-semibold disabled:opacity-60 ${folga ? "border-alerta bg-alerta text-white" : "border-linha bg-white text-azul hover:border-azul"}`}
                      >
                        {folga ? "De folga" : "Folga"}
                      </button>
                    ) : (
                      folga && <span className="shrink-0 rounded-full bg-alerta-claro px-2 py-0.5 text-[11px] font-semibold text-alerta">De folga</span>
                    )}
                  </li>
                );
              })}
            </ol>
            {!proximoId && <p className="rounded-lg bg-alerta-claro p-3 text-xs font-semibold text-alerta">Todos estão de folga. Os leads novos vão chegar sem responsável.</p>}
            <p className="text-[11px] text-cinza">Vale para os leads novos do WhatsApp. Quem está de folga é pulado até você desligar o botão. Dono e gerente não entram na fila.</p>
          </div>
        )
      )}
      <Erro texto={erro} />
    </section>
  );
}

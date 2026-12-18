"use client";

import { useEffect, useState } from "react";
import { supabaseNavegador } from "@/lib/supabase/navegador";

type Lembrete = { id: string; texto: string; quando: string };

// "datetime-local" usa o horário do aparelho: "2026-12-18T11:00".
const paraCampo = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
const amanhaAs = (hora: number) => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(hora, 0, 0, 0);
  return d;
};
const quandoTexto = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).replace(".", "");

// Lembretes da pessoa para esta conversa. Na hora marcada, chega a notificação no celular/computador dela
// (quem manda é a função whatsapp-webhook, chamada pelo agendador do banco a cada minuto).
export default function Lembretes({ contatoId, lojaId }: { contatoId: string; lojaId: string }) {
  const [lista, setLista] = useState<Lembrete[]>([]);
  const [texto, setTexto] = useState("");
  const [quando, setQuando] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [ok, setOk] = useState(false);

  useEffect(() => {
    let ativo = true;
    supabaseNavegador().from("lembretes").select("id, texto, quando").eq("contato_id", contatoId).is("avisado_em", null).order("quando")
      .then(({ data }) => { if (ativo && data) setLista(data); });
    return () => { ativo = false; };
  }, [contatoId]);

  async function ativar() {
    const hora = new Date(quando);
    if (!texto.trim()) return setErro("Escreva do que é o lembrete.");
    if (!quando || isNaN(hora.getTime())) return setErro("Escolha o dia e a hora.");
    if (hora.getTime() < Date.now() + 60_000) return setErro("Escolha um horário daqui a pelo menos 1 minuto.");
    setSalvando(true);
    setErro(null);
    const id = crypto.randomUUID(); // sem devolver a linha: a regra do banco já confere quem pode criar
    const novo = { id, texto: texto.trim().slice(0, 300), quando: hora.toISOString() };
    const { error } = await supabaseNavegador().from("lembretes").insert({ ...novo, loja_id: lojaId, contato_id: contatoId });
    setSalvando(false);
    if (error) return setErro("Não foi possível ativar o lembrete. Tente de novo.");
    setLista((l) => [...l, novo].sort((a, b) => a.quando.localeCompare(b.quando)));
    setTexto("");
    setQuando("");
    setOk(true);
    setTimeout(() => setOk(false), 2500);
  }

  async function cancelar(id: string) {
    const antes = lista;
    setLista((l) => l.filter((x) => x.id !== id));
    const { error } = await supabaseNavegador().from("lembretes").delete().eq("id", id);
    if (error) {
      setLista(antes);
      setErro("Não foi possível cancelar. Tente de novo.");
    }
  }

  const atalho = "rounded-full border border-linha bg-white px-2.5 py-1 text-[11px] font-semibold text-azul hover:border-azul";
  return (
    <div className="mt-2 flex flex-col gap-2 border-t border-linha pt-3">
      <span className="flex items-center justify-between text-cinza">
        Ativar lembrete
        {ok && <span className="text-xs font-semibold text-ganho">✓ Ativado</span>}
      </span>
      {lista.map((l) => (
        <div key={l.id} className="flex items-start gap-2 rounded-lg bg-azul-claro px-2.5 py-2 text-[13px]">
          <span aria-hidden>⏰</span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-azul">{quandoTexto(l.quando)}</span>
            <span className="block break-words">{l.texto}</span>
          </span>
          <button type="button" onClick={() => cancelar(l.id)} aria-label={`Cancelar lembrete: ${l.texto}`} title="Cancelar lembrete" className="shrink-0 rounded-full px-1 text-base leading-none text-cinza hover:text-perdido">×</button>
        </div>
      ))}
      <input
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        maxLength={300}
        placeholder="Ex.: Ligar para confirmar o orçamento"
        aria-label="Do que é o lembrete"
        className="h-9 rounded-lg border border-linha bg-white px-2.5 text-[13px]"
      />
      <div className="flex flex-wrap gap-1.5">
        <button type="button" onClick={() => setQuando(paraCampo(new Date(Date.now() + 3600_000)))} className={atalho}>Em 1 hora</button>
        <button type="button" onClick={() => setQuando(paraCampo(amanhaAs(9)))} className={atalho}>Amanhã 9h</button>
        <button type="button" onClick={() => setQuando(paraCampo(amanhaAs(14)))} className={atalho}>Amanhã 14h</button>
      </div>
      <div className="flex gap-2">
        <input
          type="datetime-local"
          value={quando}
          min={paraCampo(new Date())}
          onChange={(e) => setQuando(e.target.value)}
          aria-label="Dia e hora do lembrete"
          className="h-9 min-w-0 flex-1 rounded-lg border border-linha bg-white px-2 text-[13px]"
        />
        <button type="button" onClick={ativar} disabled={salvando} className="h-9 shrink-0 rounded-lg bg-azul px-3.5 text-[13px] font-semibold text-white disabled:opacity-60">
          {salvando ? "…" : "Ativar"}
        </button>
      </div>
      {erro && <p role="alert" className="text-xs font-semibold text-perdido">{erro}</p>}
      <p className="text-[11px] text-cinza">Você recebe a notificação na hora marcada (com as notificações do CRM ativadas no aparelho).</p>
    </div>
  );
}

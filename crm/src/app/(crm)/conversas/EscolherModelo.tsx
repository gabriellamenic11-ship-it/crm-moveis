"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ordenarModelos } from "@/lib/modelos-sugeridos";
import { numeroOrcamento } from "@/lib/orcamento-tipos";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { CAMPOS_MODELO, CUSTO_MODELO, TIPO_MODELO, camposDoModelo, chamarModelos, preencherModelo, tituloModelo, type Modelo } from "@/lib/whatsapp";

type Props = {
  lojaId: string;
  lojaNome: string;
  cliente: string;
  negocioId: string | null;
  aoEnviar: (modelo: { nome: string; idioma: string; parametros: Record<string, string> }, texto: string) => Promise<void>;
  aoFechar: () => void;
};

// Janela de 24 h fechada: a equipe escolhe uma mensagem modelo aprovada; nome e número do orçamento entram sozinhos.
export default function EscolherModelo({ lojaId, lojaNome, cliente, negocioId, aoEnviar, aoFechar }: Props) {
  const [modelos, setModelos] = useState<Modelo[] | null>(null);
  // Modelo clicado: abre a caixa no meio da tela para conferir e corrigir os campos antes de enviar.
  const [conferindo, setConferindo] = useState<Modelo | null>(null);
  const [campos, setCampos] = useState<Record<string, string>>({});
  const [orcamento, setOrcamento] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    chamarModelos<{ modelos: Modelo[] }>(lojaId, "listar").then((r) => {
      if (!r.ok) return setErro(r.erro);
      const aprovados = ordenarModelos(r.modelos.filter((m) => m.status === "APPROVED")); // mais "quentes" primeiro
      setModelos(aprovados);
    });
    if (negocioId) {
      supabaseNavegador().from("orcamentos").select("numero").eq("negocio_id", negocioId).order("numero", { ascending: false }).limit(1).maybeSingle()
        .then(({ data }) => setOrcamento(data ? numeroOrcamento(data.numero) : null));
    }
  }, [lojaId, negocioId]);

  const valores = { nome: cliente.split(" ")[0], orcamento: orcamento ?? "do seu orçamento", loja: lojaNome };
  function abrir(m: Modelo) {
    setConferindo(m);
    setCampos(Object.fromEntries(camposDoModelo(m.texto).map((c) => [c, valores[c as keyof typeof valores] ?? ""])));
  }

  // A Meta não aceita campo em branco.
  const faltando = Object.values(campos).some((v) => !v.trim());

  async function enviar() {
    if (!conferindo || faltando) return;
    setEnviando(true);
    const parametros = Object.fromEntries(Object.entries(campos).map(([c, v]) => [c, v.trim()]));
    await aoEnviar({ nome: conferindo.nome, idioma: conferindo.idioma, parametros }, preencherModelo(conferindo.texto, parametros));
    setEnviando(false);
  }

  return (
    <div role="dialog" aria-label="Mensagens modelo aprovadas" className="absolute right-4 bottom-full z-10 mb-2 flex max-h-[420px] w-[min(400px,calc(100%-2rem))] flex-col overflow-hidden rounded-xl border border-linha bg-white shadow-xl md:right-6">
      <div className="flex items-center justify-between border-b border-linha px-4 py-3.5">
        <p className="text-sm font-bold">Mensagens modelo aprovadas</p>
        <button type="button" onClick={aoFechar} aria-label="Fechar" className="text-lg leading-none text-cinza">×</button>
      </div>
      <ul className="flex-1 overflow-auto">
        {modelos === null && !erro && <li className="px-4 py-3 text-sm text-cinza">Carregando…</li>}
        {erro && <li className="px-4 py-3 text-sm text-perdido">{erro}</li>}
        {modelos?.length === 0 && (
          <li className="flex flex-col items-start gap-3 px-4 py-3 text-sm text-cinza">
            Nenhum modelo aprovado ainda. O dono da loja cria em Admin › Mensagens modelo.
            <Link href="/admin/mensagens-modelo?novo=1" className="rounded-lg bg-azul px-3.5 py-2 text-[13px] font-semibold text-white">+ Criar mensagem modelo</Link>
          </li>
        )}
        {modelos?.map((m) => (
          <li key={m.id} className="border-b border-[#f1f3f6] last:border-0">
            <button type="button" onClick={() => abrir(m)} className="flex w-full flex-col gap-1 px-4 py-3 text-left hover:bg-fundo">
              <span className="flex items-baseline justify-between gap-2">
                <span className="text-[13px] font-semibold">{tituloModelo(m.nome)}</span>
                <span className="shrink-0 text-[11px] text-cinza">{TIPO_MODELO[m.categoria] ?? m.categoria} · {CUSTO_MODELO[m.categoria] ?? ""}</span>
              </span>
              <span className="line-clamp-2 text-[13px] leading-5 text-cinza">{preencherModelo(m.texto, valores)}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="border-t border-linha px-4 py-3 text-[11px] leading-4 text-cinza">Clique num modelo para conferir antes de enviar. Cobrado pela Meta, no cartão da loja.</p>

      {conferindo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => !enviando && setConferindo(null)}>
          <div role="dialog" aria-label="Conferir a mensagem" onClick={(e) => e.stopPropagation()} className="flex max-h-[90vh] w-full max-w-[440px] flex-col gap-4 overflow-auto rounded-2xl bg-white p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-col gap-0.5">
                <p className="text-[11px] font-bold uppercase tracking-widest text-cinza">Conferir antes de enviar</p>
                <p className="text-base font-bold">{tituloModelo(conferindo.nome)}</p>
              </div>
              <button type="button" onClick={() => setConferindo(null)} aria-label="Fechar" className="text-xl leading-none text-cinza">×</button>
            </div>
            {Object.keys(campos).length > 0 && (
              <div className="flex flex-col gap-3">
                {Object.keys(campos).map((c) => (
                  <label key={c} className="flex flex-col gap-1 text-[13px] font-semibold">
                    {CAMPOS_MODELO[c as keyof typeof CAMPOS_MODELO] ?? c}
                    <input
                      value={campos[c]}
                      onChange={(e) => setCampos({ ...campos, [c]: e.target.value })}
                      maxLength={60}
                      className={`h-10 rounded-lg border px-3 text-sm font-normal ${campos[c].trim() ? "border-linha" : "border-perdido"}`}
                    />
                  </label>
                ))}
              </div>
            )}
            <div className="rounded-xl bg-[#ece5dd] p-3">
              <p className="rounded-xl rounded-tl-sm bg-white px-3 py-2.5 text-sm leading-5 whitespace-pre-wrap shadow-sm">{preencherModelo(conferindo.texto, campos)}</p>
            </div>
            <p className="text-[11px] leading-4 text-cinza">
              {faltando ? "Preencha os campos: a Meta não deixa enviar com campo vazio. " : ""}
              O restante do texto foi aprovado pela Meta e não pode ser mudado aqui.
            </p>
            <div className="flex items-center justify-between gap-2">
              <button type="button" onClick={() => setConferindo(null)} className="h-10 px-2 text-[13px] font-semibold text-cinza">Voltar</button>
              <button type="button" onClick={enviar} disabled={faltando || enviando} className="h-10 rounded-lg bg-azul px-5 text-[13px] font-semibold text-white disabled:opacity-50">
                {enviando ? "Enviando…" : "Enviar modelo"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

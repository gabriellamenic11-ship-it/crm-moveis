"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ordenarModelos } from "@/lib/modelos-sugeridos";
import { numeroOrcamento } from "@/lib/orcamento-tipos";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { CUSTO_MODELO, TIPO_MODELO, camposDoModelo, chamarModelos, preencherModelo, tituloModelo, type Modelo } from "@/lib/whatsapp";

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
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const [orcamento, setOrcamento] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    chamarModelos<{ modelos: Modelo[] }>(lojaId, "listar").then((r) => {
      if (!r.ok) return setErro(r.erro);
      const aprovados = ordenarModelos(r.modelos.filter((m) => m.status === "APPROVED")); // mais "quentes" primeiro
      setModelos(aprovados);
      setEscolhido(aprovados[0]?.id ?? null);
    });
    if (negocioId) {
      supabaseNavegador().from("orcamentos").select("numero").eq("negocio_id", negocioId).order("numero", { ascending: false }).limit(1).maybeSingle()
        .then(({ data }) => setOrcamento(data ? numeroOrcamento(data.numero) : null));
    }
  }, [lojaId, negocioId]);

  const valores = { nome: cliente.split(" ")[0], orcamento: orcamento ?? "do seu orçamento", loja: lojaNome };
  const modelo = modelos?.find((m) => m.id === escolhido) ?? null;

  async function enviar() {
    if (!modelo) return;
    setEnviando(true);
    const parametros = Object.fromEntries(camposDoModelo(modelo.texto).map((c) => [c, valores[c as keyof typeof valores] ?? ""]));
    await aoEnviar({ nome: modelo.nome, idioma: modelo.idioma, parametros }, preencherModelo(modelo.texto, valores));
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
        {modelos?.map((m) => {
          const ativo = m.id === escolhido;
          return (
            <li key={m.id} className="border-b border-[#f1f3f6] last:border-0">
              <button type="button" onClick={() => setEscolhido(m.id)} className={`flex w-full flex-col gap-1 border-l-[3px] px-4 py-3 text-left ${ativo ? "border-azul bg-azul-claro" : "border-transparent hover:bg-fundo"}`}>
                <span className="flex items-baseline justify-between gap-2">
                  <span className="text-[13px] font-semibold">{tituloModelo(m.nome)}</span>
                  <span className="shrink-0 text-[11px] text-cinza">{TIPO_MODELO[m.categoria] ?? m.categoria} · {CUSTO_MODELO[m.categoria] ?? ""}</span>
                </span>
                <span className={`text-[13px] leading-5 ${ativo ? "whitespace-pre-wrap" : "truncate text-cinza"}`}>{ativo ? preencherModelo(m.texto, valores) : m.texto}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="flex items-center gap-3 border-t border-linha px-4 py-3">
        <p className="flex-1 text-[11px] leading-4 text-cinza">Nome e número do orçamento entram sozinhos. Cobrado pela Meta, no cartão da loja.</p>
        <button type="button" onClick={enviar} disabled={!modelo || enviando} className="h-9 shrink-0 rounded-lg bg-azul px-4 text-[13px] font-semibold text-white disabled:opacity-50">
          {enviando ? "Enviando…" : "Enviar modelo"}
        </button>
      </div>
    </div>
  );
}

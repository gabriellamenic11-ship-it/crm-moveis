"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Campo, { BotaoPrincipal, Erro } from "@/components/Campo";
import { criarOrcamento } from "@/lib/criar-orcamento";
import Gaveta, { Escolha } from "@/components/Gaveta";
import { diasDesde, formatarTelefone, textoDias } from "@/lib/regras";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import type { Fase, Membro, Negocio, Tag } from "@/lib/tipos";

type Props = {
  negocio: Negocio;
  fases: Fase[];
  tags: Tag[];
  membros: Membro[];
  lojaId: string;
  usuarioId: string;
  aoSalvar: (n: Negocio) => void;
  aoApagar: (id: string) => void;
  aoFechar: () => void;
};

// Painel que abre ao clicar num cartão: editar fase, valor, tag, vendedor e observação; marcar resposta; apagar.
export default function EditarNegocio({ negocio: n, fases, tags, membros, lojaId, usuarioId, aoSalvar, aoApagar, aoFechar }: Props) {
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [respostaRegistrada, setRespostaRegistrada] = useState(false);

  async function salvar(form: FormData) {
    const valorTexto = String(form.get("valor")).trim();
    const valor = valorTexto ? Number(valorTexto) : null;
    if (valor != null && (Number.isNaN(valor) || valor < 0)) return setErro("Valor inválido.");

    const mudancas = {
      fase_id: String(form.get("fase")),
      valor,
      andamento: String(form.get("andamento")) || null,
      vendedor_id: String(form.get("vendedor")) || null,
      nota: String(form.get("nota")).trim(),
    };
    setEnviando(true);
    setErro(null);
    const { error } = await supabaseNavegador().from("negocios").update(mudancas).eq("id", n.id);
    setEnviando(false);
    if (error) return setErro("Não foi possível salvar. Tente de novo.");

    aoSalvar({
      ...n,
      faseId: mudancas.fase_id,
      valor,
      andamento: mudancas.andamento,
      vendedorId: mudancas.vendedor_id,
      vendedor: membros.find((m) => m.id === mudancas.vendedor_id)?.nome ?? null,
      nota: mudancas.nota,
    });
  }

  // O cliente respondeu: zera a contagem de dias e tira o alerta de "parado".
  async function clienteRespondeu() {
    const agora = new Date().toISOString();
    setEnviando(true);
    const { error } = await supabaseNavegador().from("negocios").update({ ultima_resposta: agora }).eq("id", n.id);
    setEnviando(false);
    if (error) return setErro("Não foi possível registrar a resposta. Tente de novo.");
    setRespostaRegistrada(true);
    aoSalvar({ ...n, ultimaResposta: agora });
  }

  async function novoOrcamento() {
    setEnviando(true);
    const id = await criarOrcamento({ lojaId, negocioId: n.id, clienteNome: n.cliente, usuarioId });
    setEnviando(false);
    if (!id) return setErro("Não foi possível criar o orçamento. Tente de novo.");
    router.push(`/orcamentos/${id}`);
  }

  async function apagar() {
    if (!confirm(`Apagar o negócio de ${n.cliente}? Essa ação não pode ser desfeita. O contato continua salvo em Contatos.`)) return;
    setEnviando(true);
    const { error } = await supabaseNavegador().from("negocios").delete().eq("id", n.id);
    setEnviando(false);
    if (error) return setErro("Não foi possível apagar. Tente de novo.");
    aoApagar(n.id);
  }

  const dias = diasDesde(new Date(n.ultimaResposta));

  return (
    <Gaveta titulo={n.cliente} aoFechar={aoFechar}>
      <p className="-mt-2 text-sm text-cinza">
        {formatarTelefone(n.telefone)}
        {n.origem && ` · ${n.origem}`}
      </p>

      <div className="flex items-center justify-between gap-3 rounded-xl bg-fundo p-3">
        <p className="text-[13px] text-cinza">
          Última resposta do cliente: <strong className="text-texto">{dias === 0 ? "hoje" : `há ${textoDias(dias)}`}</strong>
        </p>
        <button
          type="button"
          onClick={clienteRespondeu}
          disabled={enviando}
          className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
            respostaRegistrada ? "border-ganho bg-ganho-claro text-ganho" : "border-linha bg-white text-azul"
          }`}
        >
          {respostaRegistrada ? "✓ Registrado" : "Cliente respondeu hoje"}
        </button>
      </div>

      <button
        type="button"
        onClick={novoOrcamento}
        disabled={enviando}
        className="h-10 rounded-lg border-[1.5px] border-azul bg-azul-claro text-sm font-semibold text-azul"
      >
        + Criar orçamento para {n.cliente.split(" ")[0]}
      </button>

      <form action={salvar} className="flex flex-1 flex-col gap-4">
        <Escolha rotulo="Fase" name="fase" defaultValue={n.faseId}>
          {fases.map((f) => (
            <option key={f.id} value={f.id}>{f.nome}</option>
          ))}
        </Escolha>
        <Campo rotulo="Valor" name="valor" type="number" min={0} step="0.01" inputMode="decimal" defaultValue={n.valor ?? ""} />
        <Escolha rotulo="Tag de andamento" name="andamento" defaultValue={n.andamento ?? ""}>
          <option value="">Nenhuma</option>
          {tags.filter((t) => t.grupo === "andamento").map((t) => (
            <option key={t.id} value={t.nome}>{t.nome}</option>
          ))}
          {/* Mantém a tag atual visível mesmo se ela tiver sido apagada na aba Funil. */}
          {n.andamento && !tags.some((t) => t.grupo === "andamento" && t.nome === n.andamento) && (
            <option value={n.andamento}>{n.andamento}</option>
          )}
        </Escolha>
        <Escolha rotulo="Vendedor responsável" name="vendedor" defaultValue={n.vendedorId ?? ""}>
          <option value="">Sem responsável</option>
          {membros.map((m) => (
            <option key={m.id} value={m.id}>{m.nome}</option>
          ))}
        </Escolha>
        <Campo rotulo="Observação" name="nota" maxLength={500} defaultValue={n.nota} />
        <Erro texto={erro} />
        <div className="mt-auto flex flex-col gap-2">
          <BotaoPrincipal disabled={enviando}>{enviando ? "Salvando…" : "Salvar alterações"}</BotaoPrincipal>
          <button type="button" onClick={apagar} disabled={enviando} className="h-10 rounded-lg text-sm font-semibold text-perdido">
            Apagar negócio
          </button>
        </div>
      </form>
    </Gaveta>
  );
}

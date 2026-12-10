"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Campo, { BotaoPrincipal, CampoValor, Erro } from "@/components/Campo";
import { criarOrcamento } from "@/lib/criar-orcamento";
import EscolherTags from "@/components/EscolherTags";
import Gaveta, { Escolha } from "@/components/Gaveta";
import { diasDesde, formatarTelefone, lerValor, textoDias, valorParaCampo } from "@/lib/regras";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import type { Fase, Membro, Negocio, Tag } from "@/lib/tipos";

type Props = {
  negocio: Negocio;
  fases: Fase[];
  tags: Tag[];
  membros: Membro[];
  lojaId: string;
  usuarioId: string;
  podeCriarTag: boolean;
  aoCriarTag: (t: Tag) => void;
  aoSalvar: (n: Negocio) => void;
  aoApagar: (id: string) => void;
  aoFechar: () => void;
};

// Painel que abre ao clicar num cartão: editar fase, valor, tag, vendedor e observação; marcar resposta; apagar.
export default function EditarNegocio({ negocio: n, fases, tags, membros, lojaId, usuarioId, podeCriarTag, aoCriarTag, aoSalvar, aoApagar, aoFechar }: Props) {
  const router = useRouter();
  const [tagsNegocio, setTagsNegocio] = useState(n.tags);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [respostaRegistrada, setRespostaRegistrada] = useState(false);
  const [editandoNome, setEditandoNome] = useState(false);
  const [nome, setNome] = useState(n.cliente);

  // O nome é do cliente (contato): muda também em Contatos e Conversas.
  async function salvarNome() {
    const novo = nome.trim().replace(/\s+/g, " ");
    if (!novo) return setErro("Digite o nome do cliente.");
    setEnviando(true);
    const { error } = await supabaseNavegador().from("contatos").update({ nome: novo }).eq("id", n.contatoId);
    setEnviando(false);
    if (error) return setErro("Não foi possível salvar o nome. Tente de novo.");
    setErro(null);
    setNome(novo);
    setEditandoNome(false);
    aoSalvar({ ...n, cliente: novo });
  }

  async function salvar(form: FormData) {
    const valorTexto = String(form.get("valor")).trim();
    const valor = lerValor(valorTexto);
    if (valor != null && (Number.isNaN(valor) || valor < 0)) return setErro("Valor inválido.");

    const mudancas = {
      fase_id: String(form.get("fase")),
      valor,
      tags: tagsNegocio,
      vendedor_id: String(form.get("vendedor")) || null,
      nota: String(form.get("nota")).trim(),
    };
    const origem = String(form.get("origem") ?? "") || null;
    setEnviando(true);
    setErro(null);
    const supabase = supabaseNavegador();
    const { error } = await supabase.from("negocios").update(mudancas).eq("id", n.id);
    // A origem é do cliente (contato): vale para todos os negócios dele e aparece também em Conversas.
    const erroOrigem = origem !== n.origem ? (await supabase.from("contatos").update({ origem }).eq("id", n.contatoId)).error : null;
    setEnviando(false);
    if (error || erroOrigem) return setErro("Não foi possível salvar. Tente de novo.");

    aoSalvar({
      ...n,
      origem,
      faseId: mudancas.fase_id,
      valor,
      tags: mudancas.tags,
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
    <Gaveta
      titulo={n.cliente}
      aoFechar={aoFechar}
      aoLadoDoTitulo={
        <button type="button" onClick={() => setEditandoNome(true)} title="Editar nome" aria-label={`Editar o nome de ${n.cliente}`} className="shrink-0 rounded-md p-1.5 text-azul hover:bg-azul-claro">
          <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
          </svg>
        </button>
      }
    >
      {editandoNome && (
        <div className="-mt-2 flex gap-2">
          <input
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                salvarNome();
              }
            }}
            maxLength={120}
            autoFocus
            aria-label="Nome do cliente"
            className="h-10 min-w-0 flex-1 rounded-lg border border-linha px-3 text-sm outline-azul"
          />
          <button type="button" onClick={salvarNome} disabled={enviando} className="h-10 rounded-lg bg-azul px-4 text-sm font-semibold text-white disabled:opacity-60">Salvar</button>
          <button type="button" onClick={() => { setNome(n.cliente); setEditandoNome(false); }} className="h-10 rounded-lg px-2 text-sm font-semibold text-cinza">Cancelar</button>
        </div>
      )}
      <div className="-mt-2 flex items-center justify-between gap-3">
        <p className="text-sm text-cinza">
          {formatarTelefone(n.telefone)}
          {n.origem && ` · ${n.origem}`}
        </p>
        <Link href={`/conversas?contato=${n.contatoId}`} className="flex shrink-0 items-center gap-1.5 rounded-lg border border-linha px-3 py-1.5 text-xs font-semibold text-azul hover:bg-azul-claro">
          💬 Abrir conversa
        </Link>
      </div>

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
        <CampoValor rotulo="Valor" name="valor" defaultValue={valorParaCampo(n.valor)} />
        <Escolha rotulo="Origem" name="origem" defaultValue={n.origem ?? ""}>
          <option value="">Não informada</option>
          {tags.filter((t) => t.grupo === "origem").map((t) => <option key={t.id} value={t.nome}>{t.nome}</option>)}
          {n.origem && !tags.some((t) => t.grupo === "origem" && t.nome === n.origem) && <option value={n.origem}>{n.origem}</option>}
        </Escolha>
        <div className="flex flex-col gap-1.5 text-[13px] font-semibold">
          Tags
          <EscolherTags
            valor={tagsNegocio}
            opcoes={tags.filter((t) => t.grupo === "andamento")}
            lojaId={lojaId}
            podeCriar={podeCriarTag}
            aoMudar={setTagsNegocio}
            aoCriarOpcao={aoCriarTag}
          />
        </div>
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

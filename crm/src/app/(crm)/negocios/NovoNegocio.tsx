"use client";

import { useState } from "react";
import Campo, { BotaoPrincipal, CampoValor, Erro } from "@/components/Campo";
import Gaveta, { Escolha } from "@/components/Gaveta";
import { lerValor, soDigitos, telefoneValido } from "@/lib/regras";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import type { Fase, Membro, Negocio, Tag } from "@/lib/tipos";

type Props = {
  lojaId: string;
  usuarioId: string;
  membros: Membro[];
  tags: Tag[];
  primeiraFase: Fase;
  aoCriar: (n: Negocio) => void;
  aoFechar: () => void;
};

// "Novo negócio": cria (ou reaproveita, pelo telefone) o contato e coloca o negócio na primeira fase.
export default function NovoNegocio({ lojaId, usuarioId, membros, tags, primeiraFase, aoCriar, aoFechar }: Props) {
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function criar(form: FormData) {
    const nome = String(form.get("nome")).trim();
    const telefone = soDigitos(String(form.get("telefone")));
    const origem = String(form.get("origem")) || null;
    const agencia = String(form.get("agencia") ?? "") || null;
    const valorTexto = String(form.get("valor")).trim();
    const valor = lerValor(valorTexto);
    const nota = String(form.get("nota")).trim();

    if (!telefoneValido(telefone)) return setErro("Telefone inválido: use o DDD, por exemplo (11) 98742-1180.");
    if (valor != null && (Number.isNaN(valor) || valor < 0)) return setErro("Valor inválido.");

    setEnviando(true);
    setErro(null);
    const supabase = supabaseNavegador();

    // O id nasce aqui e o contato é gravado sem "devolver" a linha: o vendedor que vê só os seus clientes
    // ainda não enxergaria o contato antes de o negócio existir, e o banco recusaria a resposta.
    let contato: { data: { id: string; nome: string; origem: string | null } } = { data: { id: crypto.randomUUID(), nome, origem } };
    const novo = await supabase.from("contatos").insert({ id: contato.data.id, loja_id: lojaId, nome, telefone, origem, agencia });
    if (novo.error?.code === "23505") {
      // O telefone é único na loja: se o cliente já existe, o novo negócio usa o mesmo contato.
      const existente = await supabase.from("contatos").select("id, nome, origem").eq("loja_id", lojaId).eq("telefone", telefone).maybeSingle();
      if (!existente.data) {
        setEnviando(false);
        return setErro("Esse telefone já é de um cliente de outro vendedor. Peça ao dono ou ao gerente para passar o cliente para você.");
      }
      contato = { data: existente.data };
    } else if (novo.error) {
      setEnviando(false);
      return setErro("Não foi possível salvar o contato. Tente de novo.");
    }

    const negocio = await supabase
      .from("negocios")
      .insert({ loja_id: lojaId, contato_id: contato.data.id, fase_id: primeiraFase.id, valor, nota, vendedor_id: usuarioId })
      .select("id, criado_em, ultima_resposta")
      .single();
    setEnviando(false);
    if (negocio.error) return setErro("Não foi possível salvar o negócio. Tente de novo.");

    aoCriar({
      id: negocio.data.id,
      contatoId: contato.data.id,
      cliente: contato.data.nome,
      telefone,
      origem: contato.data.origem,
      valor,
      faseId: primeiraFase.id,
      nota,
      tags: [],
      vendedorId: usuarioId,
      vendedor: membros.find((m) => m.id === usuarioId)?.nome ?? null,
      entrada: negocio.data.criado_em,
      ultimaResposta: negocio.data.ultima_resposta,
    });
  }

  return (
    <Gaveta titulo="Novo negócio" aoFechar={aoFechar}>
      <form action={criar} className="flex flex-1 flex-col gap-4">
        <Campo rotulo="Nome do cliente *" name="nome" required maxLength={120} autoFocus />
        <Campo rotulo="WhatsApp (com DDD) *" name="telefone" type="tel" required placeholder="(11) 98742-1180" />
        <Escolha rotulo="Origem" name="origem" defaultValue="">
          <option value="">Não informada</option>
          {tags.filter((t) => t.grupo === "origem").map((t) => (
            <option key={t.id} value={t.nome}>{t.nome}</option>
          ))}
        </Escolha>
        {tags.some((t) => t.grupo === "agencia") && (
          <Escolha rotulo="Agência" name="agencia" defaultValue="">
            <option value="">Sem agência</option>
            {tags.filter((t) => t.grupo === "agencia").map((t) => (
              <option key={t.id} value={t.nome}>{t.nome}</option>
            ))}
          </Escolha>
        )}
        <CampoValor rotulo="Valor (opcional)" name="valor" />
        <Campo rotulo="Observação (opcional)" name="nota" maxLength={500} placeholder="Ex.: quer cozinha e área gourmet" />
        <Erro texto={erro} />
        <div className="mt-auto">
          <BotaoPrincipal disabled={enviando} className="w-full">{enviando ? "Salvando…" : `Salvar em "${primeiraFase.nome}"`}</BotaoPrincipal>
        </div>
      </form>
    </Gaveta>
  );
}

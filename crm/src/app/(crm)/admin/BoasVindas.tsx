"use client";

import { useState } from "react";
import { BotaoPrincipal, Erro } from "@/components/Campo";
import { supabaseNavegador } from "@/lib/supabase/navegador";

// Mensagem automática para o lead novo do WhatsApp. Quem envia é a função whatsapp-webhook, logo que o cliente
// manda a primeira mensagem. Só dono e gerente mudam; o banco também confere (RLS).
export default function BoasVindas({ ativaInicial, textoInicial, iaLigada, whatsappLigado, lojaId, souDono }: {
  ativaInicial: boolean;
  textoInicial: string;
  iaLigada: boolean;
  whatsappLigado: boolean;
  lojaId: string;
  souDono: boolean;
}) {
  const [ativa, setAtiva] = useState(ativaInicial);
  const [texto, setTexto] = useState(textoInicial);
  const [salvo, setSalvo] = useState(textoInicial);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [ok, setOk] = useState(false);

  async function gravar(dados: { boas_vindas_ativa?: boolean; boas_vindas?: string | null }) {
    setErro(null);
    const { data, error } = await supabaseNavegador().from("lojas").update(dados).eq("id", lojaId).select("id");
    if (error || !data?.length) {
      setErro("Não foi possível salvar. Tente de novo.");
      return false;
    }
    setOk(true);
    setTimeout(() => setOk(false), 2500);
    return true;
  }

  async function ligar(valor: boolean) {
    if (valor && !salvo.trim()) return setErro("Escreva e salve a mensagem antes de ativar.");
    setAtiva(valor);
    if (!(await gravar({ boas_vindas_ativa: valor }))) setAtiva(!valor);
  }

  async function salvar() {
    const novo = texto.trim();
    setEnviando(true);
    // Mensagem apagada: desliga junto (não tem o que enviar).
    const certo = await gravar({ boas_vindas: novo || null, ...(novo ? {} : { boas_vindas_ativa: false }) });
    setEnviando(false);
    if (!certo) return;
    setTexto(novo);
    setSalvo(novo);
    if (!novo) setAtiva(false);
  }

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-linha bg-white p-6">
      <div className="flex items-center gap-3">
        <h2 className="flex-1 text-base font-bold">Mensagem de boas-vindas</h2>
        <button
          type="button"
          role="switch"
          aria-checked={ativa}
          aria-label="Ativar mensagem de boas-vindas"
          disabled={!souDono}
          onClick={() => ligar(!ativa)}
          className={`flex h-[22px] w-[38px] shrink-0 items-center rounded-full p-0.5 transition-colors ${ativa ? "justify-end bg-azul" : "justify-start bg-[#c7d0dc]"}`}
        >
          <span className="size-[18px] rounded-full bg-white" />
        </button>
      </div>
      <p className="text-xs text-cinza">
        {ativa ? "Ativa: " : "Desativada. Quando ativa, "}
        vai sozinha pelo WhatsApp para todo lead novo, logo que ele manda a primeira mensagem (por exemplo, quem chega pelo anúncio).
      </p>
      {souDono ? (
        <form action={salvar} className="flex flex-col gap-2.5">
          <textarea
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            maxLength={1000}
            rows={4}
            placeholder="Escreva a mensagem que o cliente vai receber ao chamar a loja."
            aria-label="Mensagem de boas-vindas"
            className="resize-y rounded-lg border border-linha px-3 py-2.5 text-sm outline-azul"
          />
          <BotaoPrincipal disabled={enviando || texto.trim() === salvo}>{enviando ? "Salvando…" : ok ? "✓ Salvo" : "Salvar mensagem"}</BotaoPrincipal>
        </form>
      ) : (
        <p className="whitespace-pre-line text-sm">{salvo || "—"}</p>
      )}
      {ativa && iaLigada && (
        <p className="rounded-lg bg-azul-claro p-3 text-xs font-semibold text-azul">A Assistente IA está ligada: enquanto ela estiver ligada, quem dá as boas-vindas é ela.</p>
      )}
      {ativa && !whatsappLigado && (
        <p className="rounded-lg bg-alerta-claro p-3 text-xs font-semibold text-alerta">Conecte o WhatsApp para a mensagem começar a ser enviada.</p>
      )}
      <Erro texto={erro} />
    </section>
  );
}

"use client";

import { useState } from "react";
import { Erro } from "@/components/Campo";
import { supabaseNavegador } from "@/lib/supabase/navegador";

export type ConfigLoja = { veSoProprios: boolean; editaFunil: boolean; descontoMax: number | null; exporta: boolean };

// O que os vendedores podem fazer. As regras valem no banco (não só na tela): o dono sempre pode tudo.
export default function Permissoes({ inicial, lojaId, souDono }: { inicial: ConfigLoja; lojaId: string; souDono: boolean }) {
  const [config, setConfig] = useState(inicial);
  const [erro, setErro] = useState<string | null>(null);
  const [salvo, setSalvo] = useState(false);

  async function salvar(novo: ConfigLoja) {
    const antes = config;
    setConfig(novo);
    setErro(null);
    const { error } = await supabaseNavegador()
      .from("lojas")
      .update({
        vendedor_ve_so_proprios: novo.veSoProprios,
        vendedor_edita_funil: novo.editaFunil,
        desconto_max_vendedor: novo.descontoMax,
        vendedor_exporta: novo.exporta,
      })
      .eq("id", lojaId);
    if (error) {
      setConfig(antes);
      return setErro("Não foi possível salvar. Tente de novo.");
    }
    setSalvo(true);
    setTimeout(() => setSalvo(false), 2000);
  }

  const chave = (rotulo: string, ajuda: string, ligado: boolean, mudar: (v: boolean) => void) => (
    <div className="flex items-center gap-3">
      <div className="flex-1">
        <p className="text-sm font-semibold">{rotulo}</p>
        <p className="text-xs text-cinza">{ajuda}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={ligado}
        aria-label={rotulo}
        disabled={!souDono}
        onClick={() => mudar(!ligado)}
        className={`flex h-[22px] w-[38px] shrink-0 items-center rounded-full p-0.5 transition-colors ${ligado ? "justify-end bg-azul" : "justify-start bg-[#c7d0dc]"}`}
      >
        <span className="size-[18px] rounded-full bg-white" />
      </button>
    </div>
  );

  return (
    <section className="flex min-w-[min(100%,320px)] flex-1 flex-col gap-4 rounded-xl border border-linha bg-white p-6">
      <div className="flex items-baseline justify-between">
        <h2 className="text-base font-bold">O que vendedores podem fazer</h2>
        {salvo && <span className="text-xs font-semibold text-ganho">✓ Salvo</span>}
      </div>
      {chave("Ver só os próprios leads", "Não veem os negócios de outros vendedores (os sem responsável continuam visíveis)", config.veSoProprios, (v) =>
        salvar({ ...config, veSoProprios: v }),
      )}
      {chave("Editar etapas e tags do funil", "Mudanças valem para toda a loja", config.editaFunil, (v) => salvar({ ...config, editaFunil: v }))}
      <div className="flex items-center gap-3">
        <div className="flex-1">
          <p className="text-sm font-semibold">Limite de desconto</p>
          <p className="text-xs text-cinza">Acima disso, só o dono pode dar o desconto</p>
        </div>
        {config.descontoMax == null ? (
          <button type="button" disabled={!souDono} onClick={() => salvar({ ...config, descontoMax: 10 })} className="rounded-md border border-linha px-2 py-1 text-xs font-semibold">
            Sem limite
          </button>
        ) : (
          <span className="flex items-center gap-1.5">
            <input
              type="number"
              min={0}
              max={100}
              step={1}
              disabled={!souDono}
              defaultValue={config.descontoMax}
              onBlur={(e) => {
                const v = Math.min(100, Math.max(0, Number(e.target.value)));
                if (v !== config.descontoMax) salvar({ ...config, descontoMax: v });
              }}
              aria-label="Limite de desconto do vendedor em %"
              className="h-8 w-16 rounded-md border border-linha px-2 text-center text-sm font-semibold"
            />
            <span className="text-sm">%</span>
          </span>
        )}
      </div>
      {souDono && config.descontoMax != null && (
        <button type="button" onClick={() => salvar({ ...config, descontoMax: null })} className="-mt-2 self-end text-xs font-semibold text-azul">
          Tirar o limite
        </button>
      )}
      {chave("Exportar contatos", "Mostra o botão de baixar planilha. Os contatos que o vendedor já vê na tela continuam visíveis para ele", config.exporta, (v) => salvar({ ...config, exporta: v }))}
      <p className="flex gap-2 rounded-lg bg-azul-claro p-3 text-xs leading-5 text-marinho">
        Os dados desta loja (clientes, conversas e orçamentos) <strong>nunca aparecem para outras lojas</strong> que usam o CRM.
      </p>
      <Erro texto={erro} />
    </section>
  );
}

"use client";

import { useState } from "react";
import { Erro } from "@/components/Campo";
import { supabaseNavegador } from "@/lib/supabase/navegador";

export type ConfigLoja = { veSoProprios: boolean; editaFunil: boolean; descontoMax: number | null; descontoMaxParcelado: number | null; exporta: boolean };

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
        desconto_max_vendedor_parcelado: novo.descontoMaxParcelado,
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

  // Campo de % do limite de desconto: vazio = sem limite.
  const limite = (rotulo: string, ajuda: string, valor: number | null, mudar: (v: number | null) => void) => (
    <div className="flex items-center gap-3 pl-3">
      <div className="flex-1">
        <p className="text-[13px] font-semibold">{rotulo}</p>
        <p className="text-xs text-cinza">{ajuda}</p>
      </div>
      <span className="flex items-center gap-1.5">
        <input
          key={valor ?? "sem"}
          type="number"
          min={0}
          max={100}
          step={1}
          disabled={!souDono}
          defaultValue={valor ?? ""}
          placeholder="Sem limite"
          onBlur={(e) => {
            const texto = e.target.value.trim();
            const v = texto === "" ? null : Math.min(100, Math.max(0, Number(texto)));
            if (v !== valor) mudar(v);
          }}
          aria-label={`Limite de desconto ${rotulo.toLowerCase()} em %`}
          className="h-8 w-24 rounded-md border border-linha px-2 text-center text-sm font-semibold placeholder:text-xs placeholder:font-normal"
        />
        <span className="text-sm">%</span>
      </span>
    </div>
  );

  return (
    <section className="flex min-w-[min(100%,320px)] flex-1 flex-col gap-4 rounded-xl border border-linha bg-white p-6">
      <div className="flex items-baseline justify-between">
        <h2 className="text-base font-bold">O que vendedores podem fazer</h2>
        {salvo && <span className="text-xs font-semibold text-ganho">✓ Salvo</span>}
      </div>
      {chave("Ver só os próprios leads", "Veem só os clientes em que são o responsável. Os leads novos aparecem para eles depois que o dono ou o gerente distribui", config.veSoProprios, (v) =>
        salvar({ ...config, veSoProprios: v }),
      )}
      {chave("Editar etapas e tags do funil", "Mudanças valem para toda a loja", config.editaFunil, (v) => salvar({ ...config, editaFunil: v }))}
      <div className="flex flex-col gap-2">
        <div>
          <p className="text-sm font-semibold">Limite de desconto</p>
          <p className="text-xs text-cinza">Acima disso, só o dono ou o gerente pode dar o desconto. Deixe vazio para não ter limite</p>
        </div>
        {limite("À vista", "Pix, dinheiro, boleto ou cartão em 1x", config.descontoMax, (v) => salvar({ ...config, descontoMax: v }))}
        {limite("Parcelado", "Cartão em 2x ou mais", config.descontoMaxParcelado, (v) => salvar({ ...config, descontoMaxParcelado: v }))}
      </div>
      {chave("Exportar contatos", "Mostra o botão de baixar planilha. Os contatos que o vendedor já vê na tela continuam visíveis para ele", config.exporta, (v) => salvar({ ...config, exporta: v }))}
      <Erro texto={erro} />
    </section>
  );
}

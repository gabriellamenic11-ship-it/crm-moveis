"use client";

import { useState } from "react";
import Campo, { BotaoPrincipal, Erro } from "@/components/Campo";
import { cnpjValido, formatarCnpj, soDigitos } from "@/lib/regras";
import { supabaseNavegador } from "@/lib/supabase/navegador";

export type Empresa = { id: string; razaoSocial: string; cnpj: string };

// Razão social e CNPJ da loja: cadastrados uma vez aqui e preenchidos sozinhos no orçamento.
export default function DadosEmpresa({ empresasIniciais, lojaId, souDono }: { empresasIniciais: Empresa[]; lojaId: string; souDono: boolean }) {
  const [empresas, setEmpresas] = useState(empresasIniciais);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function adicionar(form: FormData) {
    const razaoSocial = String(form.get("razao")).trim();
    const cnpj = soDigitos(String(form.get("cnpj")));
    if (!cnpjValido(cnpj)) return setErro("CNPJ inválido. Confira os números.");
    setEnviando(true);
    setErro(null);
    const { data, error } = await supabaseNavegador()
      .from("empresas")
      .insert({ loja_id: lojaId, razao_social: razaoSocial, cnpj })
      .select("id")
      .single();
    setEnviando(false);
    if (error?.code === "23505") return setErro("Esse CNPJ já está cadastrado.");
    if (error) return setErro("Não foi possível salvar. Tente de novo.");
    setEmpresas((lista) => [...lista, { id: data.id, razaoSocial, cnpj }]);
  }

  async function apagar(e: Empresa) {
    if (!confirm(`Apagar a empresa ${e.razaoSocial}? Orçamentos antigos continuam salvos, mas sem esses dados.`)) return;
    const { error } = await supabaseNavegador().from("empresas").delete().eq("id", e.id);
    if (error) return setErro("Não foi possível apagar. Tente de novo.");
    setEmpresas((lista) => lista.filter((x) => x.id !== e.id));
  }

  return (
    <section className="flex max-w-2xl flex-col gap-4 rounded-xl border border-linha bg-white p-6">
      <div>
        <h2 className="text-base font-bold">Dados da empresa</h2>
        <p className="text-[13px] text-cinza">Aparecem no orçamento enviado ao cliente. Se a loja tiver mais de um CNPJ, cadastre todos e escolha no orçamento.</p>
      </div>

      {empresas.length === 0 ? (
        <p className="rounded-lg bg-alerta-claro px-3 py-2 text-[13px] text-[#7c2d12]">Nenhuma empresa cadastrada ainda. Os orçamentos sairão sem razão social e CNPJ.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-[#f1f3f6] rounded-lg border border-linha">
          {empresas.map((e) => (
            <li key={e.id} className="flex items-center gap-3 px-4 py-3">
              <div className="flex-1">
                <p className="text-sm font-semibold">{e.razaoSocial}</p>
                <p className="text-[13px] text-cinza">CNPJ {formatarCnpj(e.cnpj)}</p>
              </div>
              {souDono && (
                <button type="button" onClick={() => apagar(e)} className="text-xs font-semibold text-perdido hover:underline">Apagar</button>
              )}
            </li>
          ))}
        </ul>
      )}

      {souDono ? (
        <form action={adicionar} className="flex flex-wrap items-end gap-3">
          <div className="min-w-56 flex-[1.4]"><Campo rotulo="Razão social *" name="razao" required minLength={2} maxLength={150} /></div>
          <div className="min-w-44 flex-1"><Campo rotulo="CNPJ *" name="cnpj" required inputMode="numeric" placeholder="12.345.678/0001-90" /></div>
          <BotaoPrincipal disabled={enviando}>{enviando ? "Salvando…" : "Adicionar"}</BotaoPrincipal>
        </form>
      ) : (
        <p className="text-[13px] text-cinza">Só o dono da loja pode alterar esses dados.</p>
      )}
      <Erro texto={erro} />
    </section>
  );
}

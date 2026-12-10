"use client";

import { useState } from "react";
import Image from "next/image";
import Campo, { BotaoPrincipal, Erro } from "@/components/Campo";
import { cnpjValido, formatarCnpj, soDigitos } from "@/lib/regras";
import { reduzirFoto } from "@/lib/fotos";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { urlFoto } from "@/lib/tipos";

export type Empresa = { id: string; razaoSocial: string; cnpj: string };

// Razão social e CNPJ da loja: cadastrados uma vez aqui e preenchidos sozinhos no orçamento.
const PASTA_LOGO = "fotos-produtos";
const MAX_LOGO = 2 * 1024 * 1024;

type Props = { empresasIniciais: Empresa[]; logoInicial: string | null; lojaId: string; souDono: boolean };

export default function DadosEmpresa({ empresasIniciais, logoInicial, lojaId, souDono }: Props) {
  const [empresas, setEmpresas] = useState(empresasIniciais);
  const [logo, setLogo] = useState(logoInicial);
  const [enviandoLogo, setEnviandoLogo] = useState(false);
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

  // Logo da loja (aparece no orçamento em PDF). Envia o arquivo novo, salva na loja e só então apaga o antigo.
  async function trocarLogo(escolhida: File | null) {
    if (escolhida && !["image/jpeg", "image/png", "image/webp"].includes(escolhida.type)) return setErro("A logo precisa ser JPG, PNG ou WEBP.");
    const arquivo = escolhida && (await reduzirFoto(escolhida, 1.8 * 1024 * 1024, 1200)); // logo grande é diminuída sozinha
    if (arquivo && arquivo.size > MAX_LOGO) return setErro("A logo pode ter no máximo 2 MB.");
    setEnviandoLogo(true);
    setErro(null);
    const supabase = supabaseNavegador();
    let caminho: string | null = null;
    if (arquivo) {
      caminho = `${lojaId}/logo-${crypto.randomUUID()}.${arquivo.type.split("/")[1]}`;
      const envio = await supabase.storage.from(PASTA_LOGO).upload(caminho, arquivo, { contentType: arquivo.type });
      if (envio.error) {
        setEnviandoLogo(false);
        return setErro("Não foi possível enviar a logo. Tente de novo.");
      }
    }
    const { error } = await supabase.from("lojas").update({ logo: caminho }).eq("id", lojaId);
    setEnviandoLogo(false);
    if (error) {
      if (caminho) await supabase.storage.from(PASTA_LOGO).remove([caminho]);
      return setErro("Não foi possível salvar a logo. Tente de novo.");
    }
    if (logo) await supabase.storage.from(PASTA_LOGO).remove([logo]);
    setLogo(caminho);
  }

  return (
    <section className="flex flex-col gap-4 rounded-xl border border-linha bg-white p-6">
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

      <div className="flex items-center gap-4 border-t border-linha pt-4">
        {logo ? (
          <Image src={urlFoto(logo)} alt="Logo da loja" width={64} height={64} className="size-16 shrink-0 rounded-lg border border-linha bg-white object-contain p-1" />
        ) : (
          <span className="flex size-16 shrink-0 items-center justify-center rounded-lg border border-dashed border-linha text-[11px] text-cinza">Sem logo</span>
        )}
        <div className="flex flex-1 flex-col gap-1">
          <p className="text-sm font-semibold">Logo da loja</p>
          <p className="text-xs text-cinza">Aparece no orçamento em PDF, antes do nome da loja. JPG, PNG ou WEBP. Imagens grandes são diminuídas sozinhas.</p>
          {souDono && (
            <div className="flex items-center gap-3">
              <label className={`cursor-pointer text-xs font-semibold text-azul hover:underline ${enviandoLogo ? "pointer-events-none opacity-50" : ""}`}>
                {enviandoLogo ? "Enviando…" : logo ? "Trocar logo" : "Subir logo"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={(e) => {
                    trocarLogo(e.target.files?.[0] ?? null);
                    e.target.value = "";
                  }}
                />
              </label>
              {logo && !enviandoLogo && (
                <button type="button" onClick={() => trocarLogo(null)} className="text-xs font-semibold text-perdido hover:underline">Tirar logo</button>
              )}
            </div>
          )}
        </div>
      </div>
      <Erro texto={erro} />
    </section>
  );
}

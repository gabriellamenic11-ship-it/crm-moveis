import type { Metadata } from "next";
import { minhaLoja } from "@/lib/loja";
import { supabaseServidor } from "@/lib/supabase/servidor";
import DadosEmpresa, { type Empresa } from "./DadosEmpresa";

export const metadata: Metadata = { title: "Admin · Móvel CRM" };

export default async function AdminPage() {
  const loja = await minhaLoja();
  const supabase = await supabaseServidor();
  const { data, error } = await supabase
    .from("empresas")
    .select("id, razao_social, cnpj")
    .eq("loja_id", loja.lojaId)
    .order("criada_em");
  if (error) throw new Error(`Não foi possível carregar os dados da empresa: ${error.message}`);

  const empresas: Empresa[] = data.map((e) => ({ id: e.id, razaoSocial: e.razao_social, cnpj: e.cnpj }));

  return (
    <div className="flex flex-col gap-5 px-8 py-7">
      <header className="flex flex-col gap-1.5">
        <p className="text-xs font-semibold uppercase tracking-widest text-cinza">{loja.lojaNome}</p>
        <h1 className="text-[28px] font-bold tracking-tight">Admin</h1>
      </header>
      <DadosEmpresa empresasIniciais={empresas} lojaId={loja.lojaId} souDono={loja.papel === "dono"} />
      <p className="text-sm text-cinza">Equipe, convites e permissões dos vendedores chegam na etapa 6.</p>
    </div>
  );
}

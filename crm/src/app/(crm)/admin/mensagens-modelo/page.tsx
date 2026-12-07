import type { Metadata } from "next";
import Link from "next/link";
import { minhaLoja } from "@/lib/loja";
import { supabaseServidor } from "@/lib/supabase/servidor";
import MensagensModelo from "./MensagensModelo";

export const metadata: Metadata = { title: "Mensagens modelo · Lumi CRM" };

export default async function MensagensModeloPage({ searchParams }: { searchParams: Promise<{ novo?: string }> }) {
  const loja = await minhaLoja();
  const { data: numero } = await (await supabaseServidor()).from("whatsapp_numeros").select("loja_id").eq("loja_id", loja.lojaId).maybeSingle();

  if (!numero) {
    return (
      <div className="flex flex-col gap-3 px-4 py-5 md:px-8 md:py-7">
        <p className="text-xs font-semibold uppercase tracking-widest text-cinza"><Link href="/admin" className="hover:text-azul">Admin</Link> › WhatsApp</p>
        <h1 className="text-[28px] font-bold tracking-tight">Mensagens modelo</h1>
        <p className="max-w-xl text-sm text-cinza">As mensagens modelo usam o WhatsApp oficial da loja. Conecte o WhatsApp primeiro em Admin; depois elas aparecem aqui.</p>
      </div>
    );
  }
  return <MensagensModelo lojaId={loja.lojaId} lojaNome={loja.lojaNome} souDono={loja.papel === "dono"} abrirNovo={(await searchParams).novo === "1"} />;
}

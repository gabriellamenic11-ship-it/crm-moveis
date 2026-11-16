import type { Metadata } from "next";
import { minhaLoja } from "@/lib/loja";
import { supabaseServidor } from "@/lib/supabase/servidor";
import ConectarWhatsApp from "./ConectarWhatsApp";

export const metadata: Metadata = { title: "WhatsApp · Lumi CRM" };

export default async function WhatsAppPage() {
  const loja = await minhaLoja();
  const { data } = await (await supabaseServidor())
    .from("whatsapp_numeros")
    .select("telefone, modo, conectado_em")
    .eq("loja_id", loja.lojaId)
    .maybeSingle();

  return (
    <ConectarWhatsApp
      lojaId={loja.lojaId}
      lojaNome={loja.lojaNome}
      souDono={loja.papel === "dono"}
      conexao={data ? { telefone: data.telefone, modo: data.modo, conectadoEm: data.conectado_em } : null}
      // App e configuração do "Login do Facebook para Empresas" (Meta for Developers). Sem eles, o botão fica desligado.
      appId={process.env.NEXT_PUBLIC_META_APP_ID || null}
      configId={process.env.NEXT_PUBLIC_META_CONFIG_ID || null}
    />
  );
}

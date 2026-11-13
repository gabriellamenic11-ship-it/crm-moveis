import { NextResponse, type NextRequest } from "next/server";
import { supabaseServidor } from "@/lib/supabase/servidor";

// Link do e-mail de confirmação: troca o código pelo login e abre o CRM (ou a página do convite).
export async function GET(request: NextRequest) {
  const codigo = request.nextUrl.searchParams.get("code");
  // Só caminhos deste site: monta o endereço completo e confere se continua no mesmo site
  // (texto como "/\t/outro-site" vira "//outro-site" depois de montado, por isso não basta olhar o começo).
  const pedido = new URL(request.nextUrl.searchParams.get("proximo") ?? "/negocios", request.url);
  const destino = pedido.origin === request.nextUrl.origin ? `${pedido.pathname}${pedido.search}` : "/negocios";

  if (codigo) {
    const supabase = await supabaseServidor();
    const { error } = await supabase.auth.exchangeCodeForSession(codigo);
    if (!error) return NextResponse.redirect(new URL(destino, request.url));
  }
  return NextResponse.redirect(new URL("/entrar", request.url));
}

import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Páginas que abrem sem login.
const PUBLICAS = ["/entrar", "/esqueci-senha", "/cadastro", "/auth", "/convite", "/termos", "/privacidade", "/sw.js"];

// Roda antes de cada página: renova o login (cookies) e manda quem não está logado para /entrar.
// A proteção de verdade dos dados é o RLS no banco; isto só evita mostrar telas vazias.
export async function proxy(request: NextRequest) {
  let resposta = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(lista, cabecalhos) {
          lista.forEach(({ name, value }) => request.cookies.set(name, value));
          resposta = NextResponse.next({ request });
          lista.forEach(({ name, value, options }) => resposta.cookies.set(name, value, options));
          Object.entries(cabecalhos ?? {}).forEach(([nome, valor]) => resposta.headers.set(nome, valor));
        },
      },
    },
  );

  const { data } = await supabase.auth.getClaims();
  const caminho = request.nextUrl.pathname;
  const publica = caminho === "/" || PUBLICAS.some((p) => caminho === p || caminho.startsWith(`${p}/`));

  // Página inicial: visitante vê o site da Lumi; quem já está logado vai direto para o CRM.
  if (caminho === "/" && data?.claims) return NextResponse.redirect(new URL("/negocios", request.url));

  if (!data?.claims && !publica) {
    return NextResponse.redirect(new URL("/entrar", request.url));
  }
  return resposta;
}

export const config = {
  // Não roda para arquivos estáticos e imagens.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};

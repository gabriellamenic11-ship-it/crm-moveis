import { Suspense } from "react";
import Link from "next/link";
import { supabaseServidor } from "@/lib/supabase/servidor";
import AceitarConvite from "./AceitarConvite";

// Página do link de convite: mostra a loja, e pede para entrar/criar conta com o e-mail convidado e aceitar.
async function Convite({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = await supabaseServidor();
  const valido = /^[0-9a-f-]{36}$/i.test(token);
  const [{ data: info }, { data: login }] = await Promise.all([
    valido ? supabase.rpc("info_convite", { p_token: token }).maybeSingle() : Promise.resolve({ data: null }),
    supabase.auth.getClaims(),
  ]);
  const convite = info as { loja: string; email: string; papel: string; valido: boolean } | null;

  if (!convite || !convite.valido) {
    return (
      <div className="flex flex-col gap-3">
        <h1 className="text-2xl font-bold tracking-tight">Convite inválido</h1>
        <p className="text-sm text-cinza">Este convite não existe, já foi usado ou venceu. Peça um novo link ao dono da loja.</p>
      </div>
    );
  }

  const emailLogado = (login?.claims.email as string | undefined)?.toLowerCase();
  const papel = convite.papel === "dono" ? "dono" : convite.papel === "gerente" ? "gerente" : "vendedor";

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold tracking-tight">Você foi convidado!</h1>
      <p className="text-sm text-cinza">
        Para entrar na equipe da <strong className="text-texto">{convite.loja}</strong> como <strong className="text-texto">{papel}</strong>,
        use o e-mail <strong className="text-texto">{convite.email}</strong>.
      </p>
      {!emailLogado ? (
        <div className="flex flex-col gap-2">
          <Link href={`/cadastro?convite=${token}&email=${encodeURIComponent(convite.email)}`} className="flex h-11 items-center justify-center rounded-lg bg-azul text-sm font-semibold text-white">
            Criar minha conta
          </Link>
          <Link href={`/entrar?convite=${token}`} className="flex h-11 items-center justify-center rounded-lg border border-linha text-sm font-semibold">
            Já tenho conta: entrar
          </Link>
        </div>
      ) : emailLogado !== convite.email ? (
        <p className="rounded-lg bg-alerta-claro px-3 py-2 text-[13px] text-[#7c2d12]">
          Você está logado como <strong>{emailLogado}</strong>, mas o convite é para <strong>{convite.email}</strong>. Saia da conta e entre com o e-mail convidado.
        </p>
      ) : (
        <AceitarConvite token={token} />
      )}
    </div>
  );
}

export default function PaginaConvite({ params }: PageProps<"/convite/[token]">) {
  return (
    <Suspense fallback={<p className="text-sm text-cinza">Carregando o convite…</p>}>
      <Convite params={params} />
    </Suspense>
  );
}

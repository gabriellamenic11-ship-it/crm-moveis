import { Suspense } from "react";
import FormCadastro from "./FormCadastro";

// Cadastro normal (cria a loja) ou por convite (?convite=…&email=…, entra na loja de quem convidou).
async function ComConvite({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { convite, email } = await searchParams;
  const token = typeof convite === "string" && /^[0-9a-f-]{36}$/i.test(convite) ? convite : null;
  return <FormCadastro convite={token} emailConvite={token && typeof email === "string" ? email : ""} />;
}

export default function Cadastro({ searchParams }: PageProps<"/cadastro">) {
  return (
    <Suspense fallback={<p className="text-sm text-cinza">Carregando…</p>}>
      <ComConvite searchParams={searchParams} />
    </Suspense>
  );
}

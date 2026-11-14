import Link from "next/link";
import type { ReactNode } from "react";
import { EMPRESA } from "@/lib/empresa";
import LogoLumi from "./LogoLumi";

// Moldura das páginas públicas de Termos de uso e Política de privacidade.
export default function PaginaLegal({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <main className="flex-1 overflow-auto bg-fundo">
      <article className="mx-auto flex max-w-3xl flex-col gap-4 px-5 py-10 text-[15px] leading-7 text-texto [&_h2]:mt-4 [&_h2]:text-lg [&_h2]:font-bold [&_li]:ml-5 [&_li]:list-disc">
        <Link href="/entrar" className="flex items-center gap-2.5 self-start">
          <span className="flex size-9 items-center justify-center rounded-lg bg-marinho">
            <LogoLumi className="h-4 w-auto" />
          </span>
          <span className="font-bold">{EMPRESA.produto}</span>
        </Link>
        <h1 className="text-[28px] font-bold tracking-tight">{titulo}</h1>
        <p className="text-sm text-cinza">Última atualização: {EMPRESA.atualizadoEm}</p>
        {children}
        <p className="mt-6 border-t border-linha pt-4 text-sm text-cinza">
          {EMPRESA.razaoSocial} · CNPJ {EMPRESA.cnpj} · {EMPRESA.email} ·{" "}
          <Link href="/termos" className="text-azul">Termos de uso</Link> · <Link href="/privacidade" className="text-azul">Política de privacidade</Link>
        </p>
      </article>
    </main>
  );
}

import Link from "next/link";
import LogoLumi from "@/components/LogoLumi";
import { EMPRESA } from "@/lib/empresa";

// Telas de entrada (sem menu lateral): fundo azul-marinho e um cartão branco no centro.
// O rodapé mostra a empresa dona do Lumi CRM (a Meta confere a razão social no site).
export default function LayoutAcesso({ children }: LayoutProps<"/">) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 bg-marinho p-4">
      <div className="flex w-full max-w-sm flex-col gap-5 rounded-2xl bg-white p-8">
        <div className="flex items-center gap-2.5">
          <span className="flex size-10 items-center justify-center rounded-xl bg-marinho">
            <LogoLumi className="h-5 w-auto" />
          </span>
          <span className="text-lg font-bold">Lumi CRM</span>
        </div>
        {children}
      </div>
      <footer className="flex max-w-md flex-col items-center gap-1 text-center text-xs text-menu-texto">
        <p>
          <Link href="/termos" className="hover:underline">Termos de uso</Link> · <Link href="/privacidade" className="hover:underline">Política de privacidade</Link>
        </p>
        <p>
          {EMPRESA.produto} é um produto de {EMPRESA.razaoSocial} · CNPJ {EMPRESA.cnpj} · {EMPRESA.cidadeUf} · {EMPRESA.email}
        </p>
      </footer>
    </main>
  );
}

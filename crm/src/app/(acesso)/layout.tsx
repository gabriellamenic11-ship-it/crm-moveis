import Link from "next/link";

// Telas de entrada (sem menu lateral): fundo azul-marinho e um cartão branco no centro.
export default function LayoutAcesso({ children }: LayoutProps<"/">) {
  return (
    <main className="relative flex flex-1 items-center justify-center bg-marinho p-4 pb-12">
      <div className="flex w-full max-w-sm flex-col gap-5 rounded-2xl bg-white p-8">
        <div className="flex items-center gap-2.5">
          <div className="flex size-9 items-center justify-center rounded-lg bg-marinho text-base font-extrabold text-white">L</div>
          <span className="text-lg font-bold">Lumi CRM</span>
        </div>
        {children}
      </div>
      <p className="absolute bottom-4 text-xs text-menu-texto">
        <Link href="/termos" className="hover:underline">Termos de uso</Link> · <Link href="/privacidade" className="hover:underline">Política de privacidade</Link>
      </p>
    </main>
  );
}

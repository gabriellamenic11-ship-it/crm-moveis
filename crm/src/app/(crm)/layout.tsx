import { Suspense } from "react";
import AvisoMensagens from "@/components/AvisoMensagens";
import Esqueleto from "@/components/Esqueleto";
import Menu from "@/components/Menu";
import { minhaLoja } from "@/lib/loja";

async function MenuDaLoja() {
  const loja = await minhaLoja();
  return <Menu lojaNome={loja.lojaNome} meuNome={loja.meuNome} papel={loja.papel} />;
}

export default function LayoutCrm({ children }: LayoutProps<"/">) {
  return (
    <>
      <AvisoMensagens />
      <Suspense fallback={<nav className="h-14 shrink-0 bg-marinho md:h-auto md:w-58" />}>
        <MenuDaLoja />
      </Suspense>
      {/* relative: elementos invisíveis (sr-only, ex.: escolher arquivo) ficam presos à rolagem do main e não esticam a página. */}
      <main className="relative flex min-w-0 flex-1 flex-col overflow-auto">
        <Suspense fallback={<Esqueleto />}>{children}</Suspense>
      </main>
    </>
  );
}

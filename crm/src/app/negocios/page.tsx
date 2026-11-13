import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import QuadroNegocios from "./QuadroNegocios";

export const metadata: Metadata = { title: "Negócios · Móvel CRM" };

// O alerta de "parado" depende da data de hoje, então o quadro é gerado a cada visita.
async function QuadroDeHoje() {
  await connection();
  return <QuadroNegocios />;
}

export default function NegociosPage() {
  return (
    <Suspense fallback={<p className="px-8 py-7 text-sm text-cinza">Carregando negócios…</p>}>
      <QuadroDeHoje />
    </Suspense>
  );
}

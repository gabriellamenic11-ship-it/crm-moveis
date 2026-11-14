import type { ReactNode } from "react";
import { estiloDaCor, type CorTag } from "@/lib/tipos";

// Etiqueta de tag pintada com a cor escolhida pela loja.
export default function Etiqueta({ cor, className = "", children }: { cor: CorTag; className?: string; children: ReactNode }) {
  const estilo = estiloDaCor(cor);
  return <span className={`${className} ${estilo.className}`} style={estilo.style}>{children}</span>;
}

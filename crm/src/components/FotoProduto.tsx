import Image from "next/image";
import { urlFoto } from "@/lib/tipos";

// Miniatura quadrada da foto do produto; sem foto, mostra um quadrado cinza com um ícone de móvel.
export default function FotoProduto({ caminho, nome, tamanho = 48 }: { caminho: string | null; nome: string; tamanho?: number }) {
  if (!caminho) {
    return (
      <span style={{ width: tamanho, height: tamanho }} className="flex shrink-0 items-center justify-center rounded-lg bg-[#dce6f2]" aria-hidden>
        <svg width={tamanho / 2} height={tamanho / 2} viewBox="0 0 24 24" fill="none" stroke="#8a94a3" strokeWidth="1.8">
          <path d="M4 10h16v8H4zM6 10V7a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v3M6 18v2M18 18v2" />
        </svg>
      </span>
    );
  }
  return (
    <Image
      src={urlFoto(caminho)}
      alt={`Foto de ${nome}`}
      width={tamanho}
      height={tamanho}
      style={{ width: tamanho, height: tamanho }}
      className="shrink-0 rounded-lg border border-linha bg-white object-cover"
    />
  );
}

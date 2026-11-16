"use client";

import { useEffect, useState } from "react";

// Troca a palavra a cada 2,2 s ("móveis" → "decoração" → …), com um leve deslizar.
export default function PalavraGirando({ palavras }: { palavras: string[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % palavras.length), 2200);
    return () => clearInterval(t);
  }, [palavras.length]);
  return (
    <span key={i} className="inline-block animate-[surgir_0.45s_ease-out] bg-gradient-to-r from-[#6fe3ec] to-[#e9c76b] bg-clip-text text-transparent">
      {palavras[i]}
    </span>
  );
}

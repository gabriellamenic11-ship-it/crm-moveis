import { useId } from "react";

// Símbolo da marca Lumi: um traço só que forma o "L" e segue em onda, do azul-turquesa ao dourado.
export const TRACO_LUMI =
  "M3 3 V47 H18 C26 47 30 38 34 29 C38 20 41 15 46 15 C51 15 54 22 57 32 C60 42 62 47 66 47 C71 47 73 37 76 25 C79 11 81 3 86 3 C90 3 92 11 99 47";

export default function LogoLumi({ className = "h-6 w-auto" }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 102 50" fill="none" className={className} role="img" aria-label="Lumi">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="102" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#6fe3ec" />
          <stop offset="0.55" stopColor="#6fe3ec" />
          <stop offset="0.85" stopColor="#e9c76b" />
        </linearGradient>
      </defs>
      <path d={TRACO_LUMI} stroke={`url(#${id})`} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

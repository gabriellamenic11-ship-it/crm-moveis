"use client";

import { useState } from "react";

// Campo de formulário com rótulo, no padrão visual do CRM.
export default function Campo({ rotulo, ...props }: { rotulo: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
      {rotulo}
      <input {...props} className="h-10 rounded-lg border border-linha px-3 text-sm font-normal outline-azul" />
    </label>
  );
}

// Campo de dinheiro: "R$" na frente e aceita vírgula nos centavos (ler com lerValor, de regras.ts).
export function CampoValor({ rotulo, ...props }: { rotulo: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
      {rotulo}
      <span className="flex h-10 items-center rounded-lg border border-linha focus-within:outline-2 focus-within:outline-azul">
        <span className="pl-3 text-sm font-semibold text-cinza">R$</span>
        <input {...props} type="text" inputMode="decimal" placeholder={props.placeholder ?? "0,00"} className="h-full min-w-0 flex-1 rounded-r-lg px-2 text-sm font-normal outline-none" />
      </span>
    </label>
  );
}

export function BotaoPrincipal({ children, className = "", ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button {...props} className={`h-11 rounded-lg bg-azul px-4 text-sm font-semibold text-white disabled:opacity-60 ${className}`}>
      {children}
    </button>
  );
}

export function Erro({ texto }: { texto: string | null }) {
  if (!texto) return null;
  return (
    <p role="alert" className="rounded-lg bg-perdido-claro px-3 py-2 text-[13px] text-perdido">
      {texto}
    </p>
  );
}

// Campo de senha com o botão "Ver"/"Ocultar" para conferir o que foi digitado.
export function CampoSenha({ rotulo, ...props }: { rotulo: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const [ver, setVer] = useState(false);
  return (
    <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
      {rotulo}
      <span className="relative flex">
        <input {...props} type={ver ? "text" : "password"} className="h-10 w-full rounded-lg border border-linha pr-20 pl-3 text-sm font-normal outline-azul" />
        <button type="button" onClick={() => setVer(!ver)} aria-pressed={ver} className="absolute inset-y-0 right-0 px-3 text-xs font-semibold text-azul">
          {ver ? "Ocultar" : "Ver senha"}
        </button>
      </span>
    </label>
  );
}

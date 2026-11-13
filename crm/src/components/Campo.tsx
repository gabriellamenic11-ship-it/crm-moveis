// Campo de formulário com rótulo, no padrão visual do CRM.
export default function Campo({ rotulo, ...props }: { rotulo: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
      {rotulo}
      <input {...props} className="h-10 rounded-lg border border-linha px-3 text-sm font-normal outline-azul" />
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

"use client";

// Painel que abre pela direita sobre a tela (Novo negócio, Editar produto, Novo contato…).
// Só fecha no ×: clicar fora ou apertar Esc não fecha, para não perder o que foi digitado.
// `aoLadoDoTitulo`: botão pequeno logo depois do título (ex.: lápis para editar o nome).
export default function Gaveta({ titulo, aoFechar, aoLadoDoTitulo, children }: { titulo: string; aoFechar: () => void; aoLadoDoTitulo?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div role="dialog" aria-modal="true" aria-label={titulo} className="fixed inset-0 z-10 flex justify-end bg-black/40">
      {/* Rola por dentro quando a tela é baixa, mas sem mostrar barras (painel mais limpo). */}
      <div className="flex h-full w-full max-w-md flex-col gap-4 overflow-x-hidden overflow-y-auto bg-white p-5 shadow-xl [scrollbar-width:none] md:p-7 [&::-webkit-scrollbar]:hidden">
        <div className="flex items-center justify-between">
          <div className="flex min-w-0 items-center gap-1.5">
            <h2 className="truncate text-xl font-bold">{titulo}</h2>
            {aoLadoDoTitulo}
          </div>
          <button type="button" onClick={aoFechar} aria-label="Fechar" className="text-2xl leading-none text-cinza">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

// Caixa de escolha no padrão dos campos do CRM.
export function Escolha({ rotulo, children, ...props }: { rotulo: string } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
      {rotulo}
      <select {...props} className="h-10 w-full min-w-0 rounded-lg border border-linha bg-white px-3 text-sm font-normal">
        {children}
      </select>
    </label>
  );
}

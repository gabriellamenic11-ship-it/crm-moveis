"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ABAS } from "@/lib/abas";
import { supabaseNavegador } from "@/lib/supabase/navegador";

// Desenhos dos ícones (traço 24x24), um por aba.
const ICONES: Record<string, React.ReactNode> = {
  dashboard: (
    <>
      <rect x="3" y="3" width="7" height="9" rx="1" />
      <rect x="14" y="3" width="7" height="5" rx="1" />
      <rect x="14" y="12" width="7" height="9" rx="1" />
      <rect x="3" y="16" width="7" height="5" rx="1" />
    </>
  ),
  conversas: <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />,
  negocios: (
    <>
      <rect x="3" y="4" width="5" height="16" rx="1" />
      <rect x="10" y="4" width="5" height="11" rx="1" />
      <rect x="17" y="4" width="4" height="7" rx="1" />
    </>
  ),
  contatos: (
    <>
      <circle cx="9" cy="8" r="4" />
      <path d="M2 21c0-4 3-6 7-6s7 2 7 6M17 4a4 4 0 0 1 0 8M22 21c0-3-2-5-4-5.5" />
    </>
  ),
  orcamentos: <path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8zM14 3v5h5M9 13h6M9 17h4" />,
  catalogo: <path d="M4 10h16v8H4zM6 10V7a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v3M6 18v2M18 18v2" />,
  funil: <path d="M3 4h18l-7 9v6l-4 2v-8z" />,
  admin: <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />,
};

function ItemMenu({ rota, nome }: { rota: string; nome: string }) {
  const ativo = usePathname().startsWith(`/${rota}`);
  return (
    <Link
      href={`/${rota}`}
      aria-current={ativo ? "page" : undefined}
      className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm ${
        ativo ? "bg-azul font-semibold text-white" : "font-medium text-menu-texto hover:bg-white/10"
      }`}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        {ICONES[rota]}
      </svg>
      {nome}
    </Link>
  );
}

function iniciais(nome: string) {
  return nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("");
}

type Props = { lojaNome: string; meuNome: string; papel: "dono" | "vendedor" };

export default function Menu({ lojaNome, meuNome, papel }: Props) {
  const router = useRouter();
  const principais = ABAS.filter((a) => a.rota !== "admin");

  async function sair() {
    await supabaseNavegador().auth.signOut();
    router.replace("/entrar");
    router.refresh();
  }

  return (
    <nav className="flex w-58 shrink-0 flex-col gap-7 bg-marinho px-4 py-6">
      <div className="flex items-center gap-2.5 px-2">
        <div className="flex size-8 items-center justify-center rounded-lg bg-white text-[15px] font-extrabold text-marinho">
          M
        </div>
        <div>
          <div className="text-[15px] font-bold text-white">Móvel CRM</div>
          <div className="text-xs text-menu-icone">{lojaNome}</div>
        </div>
      </div>

      <div className="flex flex-col gap-0.5">
        {principais.map((a) => (
          <ItemMenu key={a.rota} rota={a.rota} nome={a.nome} />
        ))}
      </div>

      <div className="mt-auto flex flex-col gap-2">
        <ItemMenu rota="admin" nome="Admin" />
        <div className="flex items-center gap-2.5 border-t border-white/15 p-3">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-azul-claro text-xs font-bold text-marinho">
            {iniciais(meuNome)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-semibold text-white">{meuNome}</div>
            <div className="text-xs text-menu-icone">{papel === "dono" ? "Dono da loja" : "Vendedor"}</div>
          </div>
          <button type="button" onClick={sair} className="text-xs font-semibold text-menu-texto hover:text-white">
            Sair
          </button>
        </div>
      </div>
    </nav>
  );
}

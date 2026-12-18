"use client";

import { iniciais } from "@/lib/regras";
import { NOME_PAPEL, type Papel } from "@/lib/tipos";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import LogoLumi from "@/components/LogoLumi";
import { ABAS } from "@/lib/abas";
import { apagarArquivosLocais } from "@/lib/arquivo-local";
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
  assistente: <path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" />,
  orcamentos: <path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8zM14 3v5h5M9 13h6M9 17h4" />,
  catalogo: <path d="M4 10h16v8H4zM6 10V7a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v3M6 18v2M18 18v2" />,
  funil: <path d="M3 4h18l-7 9v6l-4 2v-8z" />,
  admin: <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />,
};

function ItemMenu({ rota, nome, aoClicar, recolhido }: { rota: string; nome: string; aoClicar: () => void; recolhido: boolean }) {
  const ativo = usePathname().startsWith(`/${rota}`);
  return (
    <Link
      href={`/${rota}`}
      onClick={aoClicar}
      aria-current={ativo ? "page" : undefined}
      title={recolhido ? nome : undefined}
      className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm ${recolhido ? "md:justify-center md:px-0" : ""} ${
        ativo ? "bg-azul font-semibold text-white" : "font-medium text-menu-texto hover:bg-white/10"
      }`}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden className="shrink-0">
        {ICONES[rota]}
      </svg>
      <span className={recolhido ? "md:sr-only" : ""}>{nome}</span>
    </Link>
  );
}


type Props = { lojaNome: string; meuNome: string; papel: Papel };

export default function Menu({ lojaNome, meuNome, papel }: Props) {
  const router = useRouter();
  const principais = ABAS.filter((a) => a.rota !== "admin");
  const [aberto, setAberto] = useState(false); // menu do celular
  const fechar = () => setAberto(false);
  // Computador: o menu pode ser recolhido (só os ícones), para sobrar espaço na tela. Fica guardado neste navegador.
  const [recolhido, setRecolhido] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- preferência guardada no navegador (não existe no servidor)
    setRecolhido(localStorage.getItem("lumi-menu-recolhido") === "1");
  }, []);
  function recolher(sim: boolean) {
    setRecolhido(sim);
    localStorage.setItem("lumi-menu-recolhido", sim ? "1" : "0");
  }

  async function sair() {
    await apagarArquivosLocais(); // computador compartilhado: não deixa fotos e áudios das conversas guardados
    await supabaseNavegador().auth.signOut();
    router.replace("/entrar");
    router.refresh();
  }

  const logo = (
    <LogoLumi className="h-6 w-auto shrink-0" />
  );

  return (
    <>
      {/* Celular: barra no topo com o botão ☰ que abre o menu por cima da tela. */}
      <header className="flex h-14 shrink-0 items-center gap-3 bg-marinho px-4 md:hidden">
        <button type="button" onClick={() => setAberto(true)} aria-label="Abrir menu" aria-expanded={aberto} className="-ml-1 p-1 text-white">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
        {logo}
        <div className="min-w-0">
          <div className="text-[15px] font-bold leading-tight text-white">Lumi CRM</div>
          <div className="truncate text-xs text-menu-icone">{lojaNome}</div>
        </div>
      </header>
      {aberto && <div className="fixed inset-0 z-20 bg-black/40 md:hidden" onClick={fechar} aria-hidden />}

    <nav
      className={`${aberto ? "fixed inset-y-0 left-0 z-30 flex w-64 overflow-auto shadow-xl" : "hidden"} shrink-0 flex-col gap-7 bg-marinho px-4 py-6 md:static md:flex md:shadow-none ${recolhido ? "md:w-16 md:px-2" : "md:w-58"}`}
    >
      <div className={`flex items-center gap-2.5 px-2 ${recolhido ? "md:flex-col md:px-0" : ""}`}>
        {logo}
        <div className={`min-w-0 flex-1 ${recolhido ? "md:hidden" : ""}`}>
          <div className="text-[15px] font-bold text-white">Lumi CRM</div>
          <div className="truncate text-xs text-menu-icone">{lojaNome}</div>
        </div>
        <button type="button" onClick={fechar} aria-label="Fechar menu" className="text-2xl leading-none text-menu-texto md:hidden">×</button>
        <button
          type="button"
          onClick={() => recolher(!recolhido)}
          title={recolhido ? "Mostrar o menu" : "Recolher o menu"}
          aria-label={recolhido ? "Mostrar o menu" : "Recolher o menu"}
          className="hidden size-7 shrink-0 items-center justify-center rounded-md text-lg leading-none text-menu-texto hover:bg-white/10 hover:text-white md:flex"
        >
          {recolhido ? "»" : "«"}
        </button>
      </div>

      <div className="flex flex-col gap-0.5">
        {principais.map((a) => (
          <ItemMenu key={a.rota} rota={a.rota} nome={a.nome} aoClicar={fechar} recolhido={recolhido} />
        ))}
      </div>

      <div className="mt-auto flex flex-col gap-2">
        <ItemMenu rota="admin" nome="Admin" aoClicar={fechar} recolhido={recolhido} />
        <div className={`flex items-center gap-2.5 border-t border-white/15 p-3 ${recolhido ? "md:flex-col md:px-0" : ""}`}>
          <div title={recolhido ? meuNome : undefined} className="flex size-8 shrink-0 items-center justify-center rounded-full bg-azul-claro text-xs font-bold text-marinho">
            {iniciais(meuNome)}
          </div>
          <div className={`min-w-0 flex-1 ${recolhido ? "md:hidden" : ""}`}>
            <div className="truncate text-[13px] font-semibold text-white">{meuNome}</div>
            <div className="text-xs text-menu-icone">{papel === "dono" ? "Dono da loja" : NOME_PAPEL[papel]}</div>
          </div>
          <button type="button" onClick={sair} className="text-xs font-semibold text-menu-texto hover:text-white">
            Sair
          </button>
        </div>
      </div>
    </nav>
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Sora } from "next/font/google";
import LogoLumi from "@/components/LogoLumi";
import { EMPRESA } from "@/lib/empresa";
import EfeitosPagina from "./EfeitosPagina";
import PalavraGirando from "./PalavraGirando";

// Página inicial pública (lumidev.com.br): apresenta o Lumi CRM e a empresa dona dele.
// Quem já está logado nem vê esta página: o proxy manda direto para o CRM.
const sora = Sora({ subsets: ["latin"], weight: ["600", "700", "800"] });

export const metadata: Metadata = {
  title: "Lumi CRM · CRM com WhatsApp para lojas de móveis e decoração",
  description: "Atenda pelo WhatsApp oficial, organize a equipe num funil e envie orçamentos em minutos. Um produto da Lumidev, de Campinas/SP.",
};

const RAMOS = ["Móveis", "Decoração", "Luminárias", "Tapetes", "Cortinas", "Marmorarias"];


const RECURSOS = [
  { titulo: "Conversas do WhatsApp", texto: "A equipe toda atende pelo número oficial da loja, com fotos, áudios, orçamentos e catálogos.", icone: "M4 5h16v11H8l-4 4z" },
  { titulo: "Funil com alerta", texto: "Cada cliente numa etapa. O CRM avisa quem está parado sem resposta antes de esfriar.", icone: "M4 5h16l-6 7v6l-4 2v-8z" },
  { titulo: "Orçamento em minutos", texto: "Produtos do catálogo, descontos e várias formas de pagamento, em texto ou PDF com a sua logo.", icone: "M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h4" },
  { titulo: "Catálogo e fornecedores", texto: "Produtos com foto, acabamento e cor, e os catálogos dos fornecedores num lugar só.", icone: "M4 7l8-4 8 4-8 4zM4 12l8 4 8-4M4 17l8 4 8-4" },
  { titulo: "Mensagens modelo", texto: "Retome o cliente depois de 24 h com mensagens aprovadas pela Meta, já com nome e orçamento.", icone: "M5 4h14v12H9l-4 4zM9 9h6M9 12h4" },
  { titulo: "Relatório da equipe", texto: "Leads, vendas e conversão de cada vendedor por dia, semana ou mês, com planilha.", icone: "M5 20V10M12 20V4M19 20v-7" },
];

const PASSOS = [
  { titulo: "Conectamos o seu WhatsApp", texto: "O mesmo número da loja continua funcionando no celular, e as conversas passam a aparecer no CRM." },
  { titulo: "Montamos o funil e o catálogo", texto: "Criamos as etapas do seu jeito, cadastramos os produtos e convidamos a equipe." },
  { titulo: "Sua equipe atende e vende", texto: "No computador ou no celular, cada vendedor com os seus clientes e o dono acompanhando tudo." },
];

const Icone = ({ d }: { d: string }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
);

const titulo = `${sora.className} font-bold tracking-[-0.02em] text-[#eaf1fa]`;
const rotulo = "text-[13px] font-semibold uppercase tracking-[0.14em] text-[#6fe3ec]";

// Prévia do CRM ao lado do título: um funil com cartões e uma mensagem de WhatsApp chegando.
function PreviaCrm() {
  const coluna = (nome: string, cor: string, cartoes: { cliente: string; item: string; valor: string; tag?: string }[]) => (
    <div className="flex min-w-0 flex-1 flex-col gap-2.5">
      <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#9db2cc]">
        <span className={`ponto-luz size-2 rounded-full ${cor}`} />{nome}
      </p>
      {cartoes.map((c) => (
        <div key={c.cliente} className="cartao-luz flex flex-col gap-1.5 rounded-xl border border-[#1c3a63] bg-[#0f2a4c] p-3">
          <p className="truncate text-[13px] font-semibold text-[#eaf1fa]">{c.cliente}</p>
          <p className="truncate text-[11px] text-[#9db2cc]">{c.item}</p>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-bold text-[#eaf1fa]">{c.valor}</span>
            {c.tag && <span className="rounded-full bg-[#6fe3ec]/15 px-2 py-0.5 text-[10px] font-semibold text-[#6fe3ec]">{c.tag}</span>}
          </div>
        </div>
      ))}
    </div>
  );
  return (
    <div className="relative w-full max-w-[560px]">
      <div className="absolute -inset-6 rounded-[32px] bg-[radial-gradient(closest-side,rgba(111,227,236,0.22),transparent)] blur-2xl" aria-hidden />
      <div className="relative overflow-hidden rounded-2xl border border-[#1c3a63] bg-[#0b1f3a] shadow-[0_30px_80px_-20px_rgba(0,0,0,0.6)]">
        <div className="flex items-center gap-2 border-b border-[#1c3a63] px-4 py-3">
          <span className="size-2.5 rounded-full bg-[#ff5f57]" /><span className="size-2.5 rounded-full bg-[#febc2e]" /><span className="size-2.5 rounded-full bg-[#28c840]" />
          <span className="ml-3 rounded-md bg-[#0f2a4c] px-2.5 py-1 text-[11px] text-[#9db2cc]">lumidev.com.br/negocios</span>
        </div>
        <div className="flex gap-3 p-4">
          {coluna("Primeiro contato", "bg-[#8fb3de]", [
            { cliente: "Marcos Tavares", item: "Sofá retrátil 2,30 m", valor: "R$ 5.680", tag: "Meta" },
            { cliente: "Aline Rocha", item: "Mesa de jantar 6 lugares", valor: "R$ 3.290" },
          ])}
          {coluna("Proposta enviada", "bg-[#4f86c6]", [
            { cliente: "Eduardo Nunes", item: "Tapete 2,5 × 3 m", valor: "R$ 1.940", tag: "Porta" },
            { cliente: "Júlia Campos", item: "Luminária pendente", valor: "R$ 890" },
          ])}
          {coluna("Vendido", "bg-[#4cc37a]", [{ cliente: "Rafael Lima", item: "Cabeceira + criados", valor: "R$ 4.150" }])}
        </div>
      </div>
      <div className="absolute -bottom-7 -left-8 flex w-64 items-start gap-3 rounded-2xl border border-[#1c3a63] bg-[#0f2a4c] p-3.5 shadow-[0_20px_50px_-10px_rgba(0,0,0,0.6)]">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#25d366] text-[13px] font-bold text-[#07162b]">MT</span>
        <div className="min-w-0">
          <p className="text-[12px] font-semibold text-[#eaf1fa]">Marcos · WhatsApp <span className="font-normal text-[#9db2cc]">agora</span></p>
          <p className="text-[12px] leading-[17px] text-[#c9d7e8]">Oi! Vi o anúncio do sofá. Tem em cinza?</p>
        </div>
      </div>
    </div>
  );
}

export default function PaginaInicial() {
  return (
    <div className="w-full flex-1 overflow-auto bg-[#07162b] text-[#c9d7e8]">
      <EfeitosPagina />
      {/* ===== Menu ===== */}
      <header className="sticky top-0 z-20 border-b border-[#9db2cc]/10 bg-[#07162b]/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 md:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-[10px] border border-[#1c3a63] bg-[#0f2a4c]"><LogoLumi className="h-4 w-auto" /></span>
            <span className={`${sora.className} text-[17px] font-bold text-[#eaf1fa]`}>Lumi CRM</span>
          </Link>
          <nav className="hidden items-center gap-8 text-sm font-medium text-[#9db2cc] md:flex">
            <a href="#recursos" className="hover:text-[#eaf1fa]">Recursos</a>
            <a href="#como-funciona" className="hover:text-[#eaf1fa]">Como funciona</a>
            <a href="#quem-somos" className="hover:text-[#eaf1fa]">Quem somos</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/entrar" className="flex h-10 items-center rounded-[10px] border border-[#1c3a63] px-4 text-sm font-semibold text-[#eaf1fa] hover:bg-[#0f2a4c]">Entrar</Link>
            <Link href="/cadastro" className="botao-luz hidden h-10 items-center rounded-[10px] bg-[#6fe3ec] px-4 text-sm font-bold text-[#07162b] sm:flex">Criar minha conta</Link>
          </div>
        </div>
      </header>

      {/* ===== Destaque ===== */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute -top-40 right-[-10%] h-[700px] w-[800px] rounded-full bg-[radial-gradient(closest-side,rgba(111,227,236,0.14),transparent)]" aria-hidden />
        <div className="relative mx-auto flex max-w-6xl flex-col items-center gap-16 px-5 pt-16 pb-24 md:px-8 lg:flex-row lg:pt-24 lg:pb-32">
          <div className="flex flex-1 animate-[surgir_0.8s_ease-out_both] flex-col gap-7">
            <div className="flex flex-wrap gap-2">
              {RAMOS.map((r) => <span key={r} className="rounded-full border border-[#1c3a63] bg-[#0b1f3a] px-3 py-1 text-xs font-medium text-[#9db2cc]">{r}</span>)}
            </div>
            <h1 className={`${titulo} text-[44px] leading-[48px] md:text-[60px] md:leading-[64px]`}>
              Nenhum cliente da loja esquecido <span className="bg-gradient-to-r from-[#6fe3ec] to-[#e9c76b] bg-clip-text text-transparent">no WhatsApp.</span>
            </h1>
            <p className="max-w-[540px] text-[18px] leading-[29px]">
              O CRM das lojas de <PalavraGirando palavras={["móveis", "decoração", "luminárias", "tapetes", "cortinas", "marmorarias"]} />: atende pelo WhatsApp oficial, organiza a equipe num funil e manda orçamento em minutos.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link href="/cadastro" className="botao-luz flex h-[52px] items-center rounded-xl bg-[#6fe3ec] px-6 text-[15px] font-bold text-[#07162b] shadow-[0_10px_30px_-8px_rgba(111,227,236,0.6)]">Criar minha conta</Link>
              <Link href="/entrar" className="flex h-[52px] items-center rounded-xl border border-[#1c3a63] px-6 text-[15px] font-semibold text-[#eaf1fa] hover:bg-[#0f2a4c]">Entrar no CRM</Link>
            </div>
            <ul className="flex flex-wrap gap-x-6 gap-y-2 text-[13px] text-[#9db2cc]">
              {["WhatsApp oficial da Meta", "Funciona no celular", "Os dados de cada loja ficam separados"].map((t) => (
                <li key={t} className="flex items-center gap-2"><span className="text-[#6fe3ec]">✓</span>{t}</li>
              ))}
            </ul>
          </div>
          <div className="flex w-full flex-1 animate-[surgir_0.8s_ease-out_0.15s_both] justify-center lg:justify-end">
            <PreviaCrm />
          </div>
        </div>
      </section>

      {/* ===== O problema ===== */}
      <section className="mx-auto flex max-w-6xl flex-col gap-10 px-5 py-20 md:px-8">
        <h2 className={`revelar ${titulo} max-w-3xl text-[32px] leading-[40px] md:text-[42px] md:leading-[50px]`}>O cliente chama. O que acontece depois, ninguém vê.</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {[
            { hora: "21:40", destaque: "O cliente pergunta o preço do sofá.", resto: "A loja já fechou e o celular ficou na gaveta do balcão.", cor: "text-[#eaf1fa]" },
            { hora: "10:15", destaque: "Alguém responde no dia seguinte.", resto: "Sem saber que o colega já tinha mandado outro orçamento.", cor: "text-[#eaf1fa]" },
            { hora: "Fim do mês", destaque: "Ninguém sabe quantos viraram venda.", resto: "Nem qual vendedor converte mais, nem de onde vieram os clientes.", cor: "text-[#e9c76b]" },
          ].map((m, i) => (
            <div key={m.hora} className="revelar cartao-luz flex flex-col gap-3 rounded-2xl border border-[#1c3a63] bg-[#0b1f3a] p-7" style={{ "--atraso": `${i * 120}ms` } as React.CSSProperties}>
              <p className={`${sora.className} text-[30px] font-bold ${m.cor}`}>{m.hora}</p>
              <p className="text-[15px] leading-6"><strong className="text-[#eaf1fa]">{m.destaque}</strong> {m.resto}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ===== Recursos ===== */}
      <section id="recursos" className="mx-auto flex max-w-6xl scroll-mt-24 flex-col gap-12 px-5 py-20 md:px-8">
        <div className="flex flex-col gap-4">
          <p className={rotulo}>Recursos</p>
          <h2 className={`revelar ${titulo} max-w-3xl text-[32px] leading-[40px] md:text-[42px] md:leading-[50px]`}>Atender, orçar e vender no mesmo lugar.</h2>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {RECURSOS.map((r, i) => (
            <div key={r.titulo} className="revelar cartao-luz flex flex-col gap-3 rounded-2xl border border-[#1c3a63] bg-[#0b1f3a]/60 p-6" style={{ "--atraso": `${(i % 3) * 110}ms` } as React.CSSProperties}>
              <span className="flex size-10 items-center justify-center rounded-xl bg-[#6fe3ec]/10 text-[#6fe3ec]"><Icone d={r.icone} /></span>
              <h3 className="text-[17px] font-semibold text-[#eaf1fa]">{r.titulo}</h3>
              <p className="text-[15px] leading-6 text-[#9db2cc]">{r.texto}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ===== Como funciona ===== */}
      <section id="como-funciona" className="scroll-mt-24 border-y border-[#1c3a63] bg-[#0b1f3a]">
        <div className="mx-auto flex max-w-6xl flex-col gap-14 px-5 py-20 md:px-8 lg:flex-row">
          <div className="flex flex-1 flex-col gap-5">
            <p className={rotulo}>Como funciona</p>
            <h2 className={`revelar ${titulo} text-[32px] leading-[40px] md:text-[42px] md:leading-[50px]`}>Sua loja vendendo pelo CRM em poucos dias.</h2>
            <p className="max-w-md text-[16px] leading-[26px] text-[#9db2cc]">A gente faz a implantação junto com você. Sem instalar nada: funciona no navegador do computador e do celular.</p>
          </div>
          <ol className="flex flex-1 flex-col">
            {PASSOS.map((p, i) => (
              <li key={p.titulo} className="revelar relative flex gap-5 pb-9 last:pb-0" style={{ "--atraso": `${i * 150}ms` } as React.CSSProperties}>
                {i < PASSOS.length - 1 && <span className="absolute top-11 bottom-0 left-[19px] w-px bg-[#1c3a63]" aria-hidden />}
                <span className={`${sora.className} ponto-luz flex size-10 shrink-0 items-center justify-center rounded-full border bg-[#07162b] text-[15px] font-bold ${i === 2 ? "border-[#e9c76b]/60 text-[#e9c76b] shadow-[0_0_18px_rgba(233,199,107,0.35)]" : "border-[#6fe3ec]/60 text-[#6fe3ec] shadow-[0_0_18px_rgba(111,227,236,0.35)]"}`}>{i + 1}</span>
                <div className="flex flex-col gap-1.5 pt-1.5">
                  <h3 className="text-[17px] font-semibold text-[#eaf1fa]">{p.titulo}</h3>
                  <p className="text-[15px] leading-6 text-[#9db2cc]">{p.texto}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ===== Quem somos ===== */}
      <section id="quem-somos" className="mx-auto flex max-w-6xl scroll-mt-24 flex-col gap-12 px-5 py-20 md:px-8 lg:flex-row lg:items-center">
        <div className="flex flex-1 flex-col gap-5">
          <p className={rotulo}>Quem somos</p>
          <h2 className={`revelar ${titulo} text-[32px] leading-[40px] md:text-[40px] md:leading-[48px]`}>
            O Lumi CRM é um produto da <span className="bg-gradient-to-r from-[#6fe3ec] to-[#e9c76b] bg-clip-text text-transparent">Lumidev</span>, de Campinas/SP.
          </h2>
          <p className="max-w-md text-[16px] leading-[26px] text-[#9db2cc]">Criamos tecnologia para lojas que vendem produto pronto e querem atender melhor, com a equipe organizada e o dono no controle.</p>
        </div>
        <dl className="revelar cartao-luz flex flex-1 flex-col gap-5 rounded-2xl border border-[#1c3a63] bg-[#0b1f3a] p-7">
          <div className="flex flex-col gap-1">
            <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#9db2cc]">Razão social</dt>
            <dd className="text-[18px] font-semibold text-[#eaf1fa]">{EMPRESA.razaoSocial.replace(" (Lumidev)", "")}</dd>
            <dd className="text-[13px] text-[#9db2cc]">Nome comercial: Lumidev</dd>
          </div>
          <div className="flex flex-wrap gap-x-10 gap-y-5">
            <div className="flex flex-col gap-1"><dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#9db2cc]">CNPJ</dt><dd className="text-[15px] font-semibold text-[#eaf1fa]">{EMPRESA.cnpj}</dd></div>
            <div className="flex flex-col gap-1"><dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#9db2cc]">E-mail</dt><dd><a href={`mailto:${EMPRESA.email}`} className="text-[15px] font-semibold text-[#6fe3ec]">{EMPRESA.email}</a></dd></div>
          </div>
          <div className="flex flex-col gap-1"><dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#9db2cc]">Cidade</dt><dd className="text-[15px] font-semibold text-[#eaf1fa]">{EMPRESA.cidadeUf}</dd></div>
        </dl>
      </section>

      {/* ===== Chamada final ===== */}
      <section className="mx-auto max-w-6xl px-5 pb-20 md:px-8">
        <div className="revelar relative flex flex-col items-start gap-6 overflow-hidden rounded-3xl border border-[#1c3a63] bg-[#0f2a4c] p-10 md:flex-row md:items-center md:justify-between md:p-14">
          <div className="pointer-events-none absolute -right-20 -bottom-40 h-[420px] w-[420px] rounded-full bg-[radial-gradient(closest-side,rgba(233,199,107,0.18),transparent)]" aria-hidden />
          <h2 className={`${titulo} relative max-w-xl text-[30px] leading-[38px] md:text-[36px] md:leading-[44px]`}>Pronto para não perder mais nenhum cliente?</h2>
          <Link href="/cadastro" className="botao-luz relative flex h-[52px] shrink-0 items-center rounded-xl bg-[#6fe3ec] px-6 text-[15px] font-bold text-[#07162b]">Criar minha conta</Link>
        </div>
      </section>

      {/* ===== Rodapé ===== */}
      <footer className="border-t border-[#1c3a63]">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-8 text-[13px] text-[#9db2cc] md:flex-row md:items-center md:justify-between md:px-8">
          <p>© 2026 Lumidev · {EMPRESA.razaoSocial.replace(" (Lumidev)", "")} · CNPJ {EMPRESA.cnpj}</p>
          <p className="flex flex-wrap gap-5">
            <Link href="/privacidade" className="hover:text-[#eaf1fa]">Política de privacidade</Link>
            <Link href="/termos" className="hover:text-[#eaf1fa]">Termos de uso</Link>
            <a href={`mailto:${EMPRESA.email}`} className="hover:text-[#eaf1fa]">{EMPRESA.email}</a>
          </p>
        </div>
      </footer>
    </div>
  );
}

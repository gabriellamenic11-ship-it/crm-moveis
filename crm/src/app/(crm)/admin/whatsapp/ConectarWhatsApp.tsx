"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Script from "next/script";
import { useRouter } from "next/navigation";
import { Erro } from "@/components/Campo";
import { formatarData, formatarTelefone } from "@/lib/regras";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { chamarModelos, type Modelo } from "@/lib/whatsapp";

// SDK do Facebook (carregado só nesta tela) para abrir a janela oficial "Conectar com a Meta" (Embedded Signup).
type RespostaLogin = { authResponse?: { code?: string } | null };
declare global {
  interface Window {
    FB?: {
      init: (o: Record<string, unknown>) => void;
      login: (cb: (r: RespostaLogin) => void, o: Record<string, unknown>) => void;
    };
  }
}

type Conexao = { telefone: string; modo: "coexistencia" | "api"; conectadoEm: string } | null;
type Props = { lojaId: string; lojaNome: string; souDono: boolean; conexao: Conexao; appId: string | null; configId: string | null };

const QUALIDADE: Record<string, { texto: string; cor: string }> = {
  GREEN: { texto: "Alta", cor: "text-ganho" },
  YELLOW: { texto: "Média", cor: "text-alerta" },
  RED: { texto: "Baixa", cor: "text-perdido" },
  UNKNOWN: { texto: "Ainda sem avaliação", cor: "text-cinza" }, // número novo: a Meta avalia depois das primeiras conversas
};

const telefoneBonito = (t: string) => (t.startsWith("55") && t.length >= 12 ? formatarTelefone(t.slice(2)) : `+${t}`);

export default function ConectarWhatsApp({ lojaId, lojaNome, souDono, conexao, appId, configId }: Props) {
  const router = useRouter();
  const [modo, setModo] = useState<"coexistencia" | "api">("coexistencia");
  const [sdkPronto, setSdkPronto] = useState(false);
  const [conectando, setConectando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [qualidade, setQualidade] = useState<string | null>(null);
  const [caiu, setCaiu] = useState(false); // a conexão com a Meta deixou de valer: precisa reconectar
  const [aprovados, setAprovados] = useState<number | null>(null);
  const evento = useRef<{ wabaId?: string; phoneNumberId?: string } | null>(null);
  const configurado = !!(appId && configId);

  // Conectado: busca a qualidade do número e quantos modelos estão aprovados.
  useEffect(() => {
    if (!conexao) return;
    supabaseNavegador().functions.invoke("whatsapp-conectar", { body: { lojaId, acao: "situacao" } }).then(({ data }) => {
      setQualidade(data?.qualidade ?? null);
      setCaiu(!!data?.caiu);
    });
    chamarModelos<{ modelos: Modelo[] }>(lojaId, "listar").then((r) => r.ok && setAprovados(r.modelos.filter((m) => m.status === "APPROVED").length));
  }, [conexao, lojaId]);

  // A janela da Meta avisa, por mensagem, qual conta e qual número a loja escolheu.
  useEffect(() => {
    const ouvir = (e: MessageEvent) => {
      if (!e.origin.endsWith("facebook.com")) return;
      try {
        const dados = typeof e.data === "string" ? JSON.parse(e.data) : e.data;
        if (dados?.type !== "WA_EMBEDDED_SIGNUP") return;
        if (String(dados.event).startsWith("FINISH")) evento.current = { wabaId: dados.data?.waba_id, phoneNumberId: dados.data?.phone_number_id };
        else if (dados.event === "CANCEL") setErro("A conexão foi cancelada na janela da Meta. Quando quiser, clique em “Conectar com a Meta” de novo.");
        else if (dados.event === "ERROR") setErro(`A Meta informou um erro: ${dados.data?.error_message ?? "tente de novo"}.`);
      } catch {
        // mensagens de outras partes da página do Facebook: ignora
      }
    };
    window.addEventListener("message", ouvir);
    return () => window.removeEventListener("message", ouvir);
  }, []);

  function conectar() {
    if (!window.FB || !appId || !configId) return;
    setErro(null);
    setConectando(true);
    evento.current = null;
    // Se a janela da Meta não abrir (pop-up bloqueado), a página não perde o foco: avisa em vez de ficar em "Conectando…".
    let abriu = false;
    const aoSair = () => { abriu = true; };
    window.addEventListener("blur", aoSair, { once: true });
    setTimeout(() => {
      window.removeEventListener("blur", aoSair);
      if (!abriu) {
        setConectando(false);
        setErro("A janela da Meta não abriu. O navegador pode ter bloqueado: clique no ícone de pop-up bloqueado na barra de endereço, escolha “Sempre permitir” e tente de novo.");
      }
    }, 6000);
    // A Meta só aceita uma função comum (não "async") como resposta do login: o trabalho assíncrono fica dentro dela.
    window.FB.login(
      (resposta) => void (async () => {
        abriu = true;
        const code = resposta.authResponse?.code;
        if (!code) {
          setConectando(false);
          setErro("A janela da Meta foi fechada antes de terminar. Quando quiser, clique em “Conectar com a Meta” de novo.");
          return;
        }
        // Espera um pouquinho o aviso com a conta escolhida (às vezes ele chega depois do código).
        for (let i = 0; i < 20 && !evento.current?.wabaId; i++) await new Promise((r) => setTimeout(r, 250));
        const { data, error } = await supabaseNavegador().functions.invoke("whatsapp-conectar", {
          body: { lojaId, acao: "conectar", code, modo, wabaId: evento.current?.wabaId, phoneNumberId: evento.current?.phoneNumberId },
        });
        setConectando(false);
        if (error || !data?.ok) return setErro(data?.erro ?? "Não foi possível conectar. Tente de novo.");
        router.refresh();
      })(),
      {
        config_id: configId,
        response_type: "code",
        override_default_response_type: true,
        extras: { setup: {}, sessionInfoVersion: "3", ...(modo === "coexistencia" ? { featureType: "whatsapp_business_app_onboarding" } : {}) },
      },
    );
  }

  async function desconectar() {
    if (!confirm("Desconectar o WhatsApp do Lumi CRM? As conversas continuam salvas, mas o CRM para de enviar e receber mensagens até conectar de novo.")) return;
    const { data, error } = await supabaseNavegador().functions.invoke("whatsapp-conectar", { body: { lojaId, acao: "desconectar" } });
    if (error || !data?.ok) return setErro(data?.erro ?? "Não foi possível desconectar. Tente de novo.");
    router.refresh();
  }

  const opcao = (valor: "coexistencia" | "api", titulo: string, texto: string, itens: string[], recomendado = false) => {
    const ativa = modo === valor;
    return (
      <button
        type="button"
        role="radio"
        aria-checked={ativa}
        disabled={!souDono}
        onClick={() => setModo(valor)}
        className={`flex flex-1 basis-64 flex-col gap-3 rounded-xl p-5 text-left ${ativa ? "border-2 border-azul bg-azul-claro" : "border border-linha"}`}
      >
        <span className="flex items-center justify-between">
          <span className={`flex size-5 items-center justify-center rounded-full border-2 ${ativa ? "border-azul" : "border-[#c7d0dc]"}`}>
            {ativa && <span className="size-2.5 rounded-full bg-azul" />}
          </span>
          {recomendado && <span className="rounded-full bg-azul px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">Recomendado</span>}
        </span>
        <span className="text-[15px] font-bold">{titulo}</span>
        <span className="text-[13px] leading-5 text-texto">{texto}</span>
        <span className="flex flex-col gap-1.5 text-xs text-cinza">{itens.map((i) => <span key={i}>✓ {i}</span>)}</span>
      </button>
    );
  };

  return (
    <div className="flex flex-col gap-5 px-4 py-5 md:px-8 md:py-7">
      {/* Carrega sempre para o dono (não só quando a tela abre desconectada): assim, depois de "Desconectar",
          o botão já fica pronto sem precisar atualizar a página. onReady roda a cada vez que a tela monta. */}
      {configurado && souDono && (
        <Script
          src="https://connect.facebook.net/pt_BR/sdk.js"
          strategy="afterInteractive"
          onReady={() => {
            window.FB?.init({ appId, autoLogAppEvents: true, xfbml: false, version: "v27.0" });
            setSdkPronto(true);
          }}
        />
      )}
      <header className="flex flex-col gap-1.5">
        <p className="text-xs font-semibold uppercase tracking-widest text-cinza">
          <Link href="/admin" className="hover:text-azul">Admin</Link> › {lojaNome} · só o dono conecta o WhatsApp
        </p>
        <h1 className="text-[28px] font-bold tracking-tight">WhatsApp</h1>
      </header>
      <Erro texto={erro} />
      {conexao && caiu && (
        <p role="alert" className="rounded-lg border border-perdido bg-perdido-claro px-4 py-3 text-[13px] text-perdido">
          <strong>A conexão com o WhatsApp caiu.</strong> O acesso do Lumi CRM foi removido ou venceu na Meta, e as mensagens não estão sendo enviadas.
          {souDono ? " Clique em “Desconectar” e depois em “Conectar com a Meta” de novo." : " Avise o dono da loja para reconectar o WhatsApp."}
        </p>
      )}

      <div className="flex flex-wrap items-start gap-5">
        {/* ===== Como conectar ===== */}
        {!conexao && (
          <section className="flex min-w-[min(100%,560px)] flex-[1.5] flex-col gap-5 rounded-[14px] border border-linha bg-white p-6">
            <div>
              <h2 className="text-base font-bold">Conectar o WhatsApp da loja</h2>
              <p className="text-[13px] text-cinza">Escolha como a loja quer usar. Dá para mudar depois, reconfigurando o número.</p>
            </div>
            <div role="radiogroup" aria-label="Como usar o WhatsApp" className="flex flex-wrap gap-4">
              {opcao("coexistencia", "Usar meu WhatsApp Business atual", "A loja continua usando o aplicativo no celular. Tudo que chega e sai aparece aqui no CRM.", ["Mensagens enviadas pelo celular são grátis", "Traz o histórico dos últimos meses", "Grupos e ligações ficam só no celular"], true)}
              {opcao("api", "Número só para o CRM", "Para muito volume e campanhas. O número não pode estar em uso no aplicativo do WhatsApp.", ["Mais capacidade de envio, para alto volume", "Vários vendedores no mesmo número", "Ideal para lojas com muitos anúncios"])}
            </div>
            {modo === "coexistencia" && (
              <p className="rounded-lg bg-fundo px-4 py-3 text-xs text-cinza">
                Ao conectar, a Meta desliga no aplicativo do celular algumas funções: listas de transmissão (ficam só para leitura),
                mensagens temporárias, de visualização única e localização em tempo real. Conversas, fotos, áudios, grupos e ligações continuam normais.
              </p>
            )}
            <div className="flex flex-wrap items-center gap-4 border-t border-linha pt-5">
              <button
                type="button"
                onClick={conectar}
                disabled={!souDono || !configurado || !sdkPronto || conectando}
                className="flex h-11 items-center gap-2 rounded-lg bg-azul px-5 text-sm font-semibold text-white disabled:opacity-50"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M4 5h16v11H8l-4 4z" /></svg>
                {conectando ? "Conectando…" : "Conectar com a Meta"}
              </button>
              <p className="max-w-sm flex-1 text-xs text-cinza">
                {!souDono
                  ? "Só o dono da loja pode conectar o WhatsApp."
                  : !configurado
                    ? "O botão é liberado assim que a Meta aprovar o Lumi CRM. Até lá, as mensagens ficam guardadas aqui no CRM."
                    : "Abre a janela oficial da Meta. Você entra com o Facebook da loja e escolhe o número. A Lumi nunca vê sua senha."}
              </p>
            </div>
          </section>
        )}

        {/* ===== Depois de conectar / quanto custa ===== */}
        <section className="flex min-w-[min(100%,340px)] flex-1 flex-col gap-4 rounded-[14px] border border-linha bg-white p-6">
          {conexao ? (
            <>
              <p className="flex items-center gap-2 text-sm font-semibold text-ganho"><span className="size-2.5 rounded-full bg-ganho" aria-hidden />Conectado</p>
              <div>
                <p className="text-2xl font-bold">{telefoneBonito(conexao.telefone)}</p>
                <p className="text-[13px] text-cinza">{lojaNome} · {conexao.modo === "coexistencia" ? "WhatsApp Business no celular + CRM" : "Número só para o CRM"}</p>
              </div>
              <dl className="flex flex-col gap-2.5 border-t border-linha pt-4 text-[13px]">
                <div className="flex justify-between"><dt className="text-cinza">Qualidade do número</dt><dd className={`font-semibold ${qualidade ? (QUALIDADE[qualidade]?.cor ?? "") : "text-cinza"}`}>{qualidade ? (QUALIDADE[qualidade]?.texto ?? qualidade) : "—"}</dd></div>
                <div className="flex justify-between"><dt className="text-cinza">Mensagens modelo aprovadas</dt><dd className="font-semibold">{aprovados ?? "—"}</dd></div>
                <div className="flex justify-between"><dt className="text-cinza">Conectado desde</dt><dd className="font-semibold">{formatarData(new Date(conexao.conectadoEm))}</dd></div>
              </dl>
            </>
          ) : (
            <p className="text-[11px] font-bold uppercase tracking-widest text-cinza">Antes de conectar</p>
          )}
          <div className="flex flex-col gap-2 rounded-[10px] bg-fundo px-4 py-3.5 text-[13px]">
            <p className="font-bold">Quanto custa</p>
            <p>Responder o cliente em até 24 h: <strong>grátis</strong>.</p>
            <p>Mensagem modelo (depois de 24 h): cobrada pela Meta, no cartão da conta da loja.</p>
          </div>
          {conexao && (
            <div className="flex items-center justify-between">
              <Link href="/admin/mensagens-modelo" className="text-[13px] font-semibold text-azul">Ver mensagens modelo →</Link>
              {souDono && <button type="button" onClick={desconectar} className="text-[13px] font-semibold text-perdido">Desconectar</button>}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

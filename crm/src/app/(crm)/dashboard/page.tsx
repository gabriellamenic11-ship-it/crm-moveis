import type { Metadata } from "next";
import Link from "next/link";
import { mesAtualBR, nomeDoPeriodo, periodoDashboard, resumoDashboard, type FaseDash, type NegocioDash } from "@/lib/dashboard";
import { minhaLoja } from "@/lib/loja";
import { corDaFase } from "@/lib/tipos";
import { formatarReal, textoDias } from "@/lib/regras";
import { supabaseServidor } from "@/lib/supabase/servidor";
import AtivarNotificacoes from "@/components/AtivarNotificacoes";
import BotaoTema from "@/components/BotaoTema";
import FiltrosDashboard from "./FiltrosDashboard";
import VerVendas from "./VerVendas";

export const metadata: Metadata = { title: "Dashboard · Lumi CRM" };


function saudacao(hora: number) {
  return hora < 12 ? "Bom dia" : hora < 18 ? "Boa tarde" : "Boa noite";
}

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const params = await searchParams;
  const loja = await minhaLoja();
  const supabase = await supabaseServidor();

  const agora = new Date();
  // Período: hoje, ontem, esta semana ou um mês (?periodo=…; ?mes= é o endereço antigo). Sempre no horário de Brasília.
  const escolha = typeof params.periodo === "string" ? params.periodo : typeof params.mes === "string" ? params.mes : mesAtualBR(agora);
  const { periodo, anterior, no, comparado } = periodoDashboard(escolha, agora);
  // Vendedor vê só os próprios números; dono e gerente escolhem entre a equipe toda ou um vendedor.
  const vendedor = !loja.admin ? loja.usuarioId : typeof params.vendedor === "string" ? params.vendedor : "";

  const [negocios, fases, equipe, orcamentos, agencias] = await Promise.all([
    supabase
      .from("negocios")
      .select("id, valor, fase_id, vendedor_id, criado_em, fase_desde, ultima_resposta, contato:contatos(id, nome, origem, agencia)")
      .eq("loja_id", loja.lojaId),
    supabase.from("fases").select("id, nome, tipo, alerta_dias, cor").eq("loja_id", loja.lojaId).order("ordem"),
    supabase.from("membros").select("usuario_id, nome, papel").eq("loja_id", loja.lojaId).order("nome"),
    supabase
      .from("orcamentos")
      .select("id, negocio_id, criado_por", { count: "exact" })
      .eq("loja_id", loja.lojaId)
      .eq("status", "enviado")
      .gte("enviado_em", periodo.inicio.toISOString())
      .lt("enviado_em", periodo.fim.toISOString()),
    supabase.from("tags").select("id", { count: "exact", head: true }).eq("loja_id", loja.lojaId).eq("grupo", "agencia"),
  ]);
  const falha = negocios.error ?? fases.error ?? equipe.error ?? orcamentos.error;
  if (falha || !negocios.data || !fases.data || !equipe.data || !orcamentos.data) {
    throw new Error(`Não foi possível carregar o Dashboard: ${falha?.message}`);
  }

  const lista: NegocioDash[] = negocios.data
    .map((n) => {
      const c = n.contato as unknown as { id: string; nome: string; origem: string | null; agencia: string | null };
      return {
        id: n.id,
        valor: n.valor == null ? null : Number(n.valor),
        faseId: n.fase_id,
        vendedorId: n.vendedor_id,
        criadoEm: new Date(n.criado_em),
        faseDesde: new Date(n.fase_desde),
        ultimaResposta: new Date(n.ultima_resposta),
        origem: c.origem,
        agencia: c.agencia,
        cliente: c.nome,
        contatoId: c.id,
      };
    })
    .filter((n) => !vendedor || n.vendedorId === vendedor);
  const enviados = vendedor ? orcamentos.data.filter((o) => o.criado_por === vendedor).length : orcamentos.data.length;

  const fasesDash = fases.data.map((f): FaseDash => ({ id: f.id, nome: f.nome, tipo: f.tipo, alertaDias: f.alerta_dias }));
  const r = resumoDashboard(lista, fasesDash, enviados, periodo, anterior, agora);
  const corEscolhida = new Map(fases.data.map((f) => [f.id, f.cor as string | null]));
  const nomeVendedor = new Map(equipe.data.map((m) => [m.usuario_id, m.nome]));
  // Todos os vendedores aparecem no quadro da equipe, mesmo sem venda (0). Dono e gerente só entram quando vendem.
  const semVenda = equipe.data
    .filter((m) => m.papel === "vendedor" && (!vendedor || m.usuario_id === vendedor) && !r.equipe.some((e) => e.vendedorId === m.usuario_id))
    .map((m) => ({ vendedorId: m.usuario_id as string | null, vendas: 0, valor: 0 }));
  const equipeCompleta = [...r.equipe, ...semVenda];
  const maiorFase = Math.max(1, ...r.funil.map((f) => f.quantidade));

  const opcoes = [
    { valor: "hoje", rotulo: "Hoje" },
    { valor: "ontem", rotulo: "Ontem" },
    { valor: "semana", rotulo: "Esta semana" },
    ...Array.from({ length: 6 }, (_, i) => {
      const valor = mesAtualBR(agora, i);
      const [a, m] = valor.split("-").map(Number);
      return { valor, rotulo: i === 0 ? "Este mês" : new Date(a, m - 1, 15).toLocaleDateString("pt-BR", { month: "long", year: "numeric" }) };
    }),
  ];

  let posicaoAberta = 0;
  return (
    <div className="flex flex-col gap-6 px-4 md:px-8 py-5 md:py-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <p className="text-xs font-semibold uppercase tracking-widest text-cinza">
            {saudacao(Number(agora.toLocaleString("pt-BR", { hour: "numeric", hourCycle: "h23", timeZone: "America/Sao_Paulo" })))}, {loja.meuNome.split(" ")[0]} · {agora.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo" })}
          </p>
          <h1 className="text-[28px] font-bold tracking-tight">Dashboard</h1>
        </div>
        <div className="flex items-center gap-2">
          <FiltrosDashboard opcoes={opcoes} periodo={escolha} padrao={mesAtualBR(agora)} equipe={loja.admin ? equipe.data.map((m) => ({ id: m.usuario_id, nome: m.nome })) : []} vendedor={vendedor} />
          <BotaoTema />
        </div>
      </header>

      <AtivarNotificacoes />

      <section className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(220px,1fr))]">
        <div className="flex flex-col gap-2 rounded-xl border border-linha bg-white p-5">
          <p className="text-[13px] text-cinza">Vendas {no}</p>
          <p className="text-[30px] font-bold tracking-tight text-ganho">{formatarReal(r.vendasMes)}</p>
          <p className={`text-xs font-semibold ${r.variacao == null ? "text-cinza" : r.variacao >= 0 ? "text-ganho" : "text-perdido"}`}>
            {r.variacao == null ? `${r.vendasQuantidade} venda(s)` : `${r.variacao >= 0 ? "+" : ""}${r.variacao}% vs. ${comparado}`}
          </p>
          {r.vendas.length > 0 && (
            <VerVendas
              vendas={r.vendas.map((v) => ({ id: v.id, cliente: v.cliente, origem: v.origem, valor: v.valor, dia: v.faseDesde.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" }) }))}
              total={r.vendasMes}
              titulo={`Vendas ${nomeDoPeriodo(escolha, agora)}`}
              link={`/negocios?vendas=${encodeURIComponent(escolha)}${vendedor ? `&vendedor=${vendedor}` : ""}`}
            />
          )}
        </div>
        <div className="flex flex-col gap-2 rounded-xl border border-linha bg-white p-5">
          <p className="text-[13px] text-cinza">Leads novos {no}</p>
          <p className="text-[30px] font-bold tracking-tight">{r.leadsNovos}</p>
          <p className="text-xs text-cinza">{r.pctAnuncio == null ? `nenhum lead ${no}` : `${r.pctAnuncio}% vindos de anúncios`}</p>
        </div>
        <div className="flex flex-col gap-2 rounded-xl border border-linha bg-white p-5">
          <p className="text-[13px] text-cinza">Taxa de fechamento</p>
          <p className="text-[30px] font-bold tracking-tight">{r.taxaFechamento == null ? "—" : `${r.taxaFechamento}%`}</p>
          <p className="text-xs text-cinza">vendas ÷ orçamentos enviados {no}</p>
        </div>
        <div className="flex flex-col gap-2 rounded-xl border border-[#fad9c4] bg-alerta-claro p-5">
          <p className="text-[13px] font-semibold text-[#7c2d12]">Negócios parados</p>
          <p className="text-[30px] font-bold tracking-tight text-alerta">{r.parados.length}</p>
          <p className="text-xs font-semibold text-alerta">{formatarReal(r.valorEmRisco)} em risco</p>
          {r.parados.length > 0 && (
            <Link href={`/negocios?parados=1${vendedor ? `&vendedor=${vendedor}` : ""}`} className="mt-1 self-start rounded-lg border border-alerta bg-alerta-claro px-3 py-1.5 text-xs font-semibold text-alerta transition-colors hover:bg-alerta hover:text-white">
              Ver negócios parados →
            </Link>
          )}
        </div>
      </section>

      <div className="flex flex-wrap items-start gap-4">
        <section className="flex min-w-[min(100%,480px)] flex-[1.3] flex-col gap-4 rounded-xl border border-linha bg-white p-6">
          <div className="flex items-baseline justify-between">
            <h2 className="text-base font-bold">Funil agora</h2>
            <p className="text-xs text-cinza">quantidade de negócios em cada etapa</p>
          </div>
          <ul className="flex flex-col gap-3">
            {r.funil.map((f) => {
              const cor = corDaFase({ tipo: f.tipo, cor: corEscolhida.get(f.id) }, f.tipo === "aberta" ? posicaoAberta++ : 0);
              return (
                <li key={f.id} className="flex items-center gap-3">
                  <span className="w-36 shrink-0 text-[13px]">{f.nome}</span>
                  <span className="flex h-6 flex-1">
                    <span className="h-full rounded" style={{ backgroundColor: cor, width: `${Math.max(f.quantidade ? 2 : 0, (f.quantidade / maiorFase) * 100)}%` }} />
                  </span>
                  <span className="w-10 shrink-0 text-right text-[13px] font-bold">{f.quantidade}</span>
                </li>
              );
            })}
          </ul>
          {((agencias.count ?? 0) > 0 || r.agencias.some((a) => a.agencia)) && (
            <div className="flex flex-col gap-2.5 border-t border-linha pt-4">
              <div className="flex items-baseline justify-between">
                <h2 className="text-base font-bold">Agências {no}</h2>
                <p className="text-xs text-cinza">leads que chegaram · vendas fechadas</p>
              </div>
              {r.agencias.length === 0 ? (
                <p className="text-[13px] text-cinza">Nenhum lead nem venda {no} ainda.</p>
              ) : (
                r.agencias.map((a) => (
                  <p key={a.agencia ?? "sem"} className="flex justify-between text-[13px]">
                    <span className={a.agencia ? "" : "text-cinza"}>{a.agencia ?? "Sem agência"}</span>
                    <span className="text-cinza">
                      {a.leads} lead(s) · {a.vendas} venda(s) · <strong className="text-texto">{formatarReal(a.valor)}</strong>
                    </span>
                  </p>
                ))
              )}
            </div>
          )}
          {loja.admin && (
          <div className="flex flex-col gap-2.5 border-t border-linha pt-4">
            <h2 className="text-base font-bold">Equipe {no}</h2>
            {equipeCompleta.length === 0 ? (
              <p className="text-[13px] text-cinza">Nenhuma venda {no} ainda.</p>
            ) : (
              equipeCompleta.map((e) => (
                <p key={e.vendedorId ?? "sem"} className="flex justify-between text-[13px]">
                  <span>{e.vendedorId ? (nomeVendedor.get(e.vendedorId) ?? "Ex-membro") : "Sem responsável"}</span>
                  <span className="text-cinza">{e.vendas} venda(s) · <strong className="text-texto">{formatarReal(e.valor)}</strong></span>
                </p>
              ))
            )}
          </div>
          )}
        </section>

        <section className="flex min-w-[min(100%,320px)] flex-1 flex-col gap-1 rounded-xl border border-linha bg-white p-6">
          <div className="flex items-baseline justify-between pb-2.5">
            <h2 className="text-base font-bold">Retomar hoje</h2>
            <span className="text-xs font-semibold text-alerta">{r.parados.length} parado(s)</span>
          </div>
          {r.parados.length === 0 && <p className="text-[13px] text-cinza">Ninguém parado. Bom trabalho! 🎉</p>}
          {r.parados.slice(0, 6).map((n) => (
            <div key={n.id} className="flex items-center gap-3 border-b border-[#f1f3f6] py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{n.cliente}</p>
                <p className="text-xs text-cinza">{n.valor != null ? `${formatarReal(n.valor)} · ` : ""}cliente não responde há {textoDias(n.dias)}</p>
              </div>
              <Link href={`/conversas?contato=${n.contatoId}`} className="shrink-0 rounded-md bg-azul px-2.5 py-1.5 text-xs font-semibold text-white">
                Abrir conversa
              </Link>
            </div>
          ))}
          {r.parados.length > 6 && (
            <Link href="/negocios" className="pt-3 text-[13px] font-semibold text-azul">Ver todos em Negócios →</Link>
          )}
        </section>
      </div>
    </div>
  );
}

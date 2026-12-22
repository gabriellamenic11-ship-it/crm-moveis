import type { Metadata } from "next";
import Link from "next/link";
import { formatarData, formatarTelefone } from "@/lib/regras";
import { minhaLoja } from "@/lib/loja";
import { supabaseServidor } from "@/lib/supabase/servidor";
import DadosEmpresa, { type Empresa } from "./DadosEmpresa";
import Equipe, { type Convite, type Pessoa } from "./Equipe";
import ApresentacaoOrcamento from "./ApresentacaoOrcamento";
import BoasVindas from "./BoasVindas";
import DistribuicaoLeads, { type Folga, type Modo } from "./DistribuicaoLeads";
import NomeLoja from "./NomeLoja";
import Permissoes, { type ConfigLoja } from "./Permissoes";
import RelatorioEquipe, { type NegocioRelatorio } from "./RelatorioEquipe";

export const metadata: Metadata = { title: "Admin · Lumi CRM" };

export default async function AdminPage() {
  const loja = await minhaLoja();
  const supabase = await supabaseServidor();
  const souDono = loja.admin;

  // Dia de hoje em Brasília ("2026-12-24"), o mesmo que o banco usa para pular quem está de folga.
  const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());

  const [empresas, membros, convites, config, negocios, fases, whatsapp, ia, folgas] = await Promise.all([
    supabase.from("empresas").select("id, razao_social, cnpj").eq("loja_id", loja.lojaId).order("criada_em"),
    supabase.from("membros").select("usuario_id, nome, papel, email, criado_em").eq("loja_id", loja.lojaId).order("criado_em").order("usuario_id"),
    // Só o dono enxerga os convites (o banco devolve vazio para vendedor).
    supabase.from("convites").select("id, email, papel, token, expira_em").eq("loja_id", loja.lojaId).is("aceito_em", null).order("criado_em", { ascending: false }),
    supabase.from("lojas").select("vendedor_ve_so_proprios, vendedor_edita_funil, desconto_max_vendedor, desconto_max_vendedor_parcelado, vendedor_exporta, logo, apresentacao_orcamento, distribuicao, ultimo_vendedor_lead, boas_vindas_ativa, boas_vindas").eq("id", loja.lojaId).single(),
    // Relatório da equipe: só o dono vê (vendedor não carrega esses dados).
    souDono ? supabase.from("negocios").select("valor, fase_id, vendedor_id, criado_em, fase_desde").eq("loja_id", loja.lojaId) : null,
    souDono ? supabase.from("fases").select("id, nome, tipo, alerta_dias").eq("loja_id", loja.lojaId) : null,
    supabase.from("whatsapp_numeros").select("telefone, modo, conectado_em").eq("loja_id", loja.lojaId).maybeSingle(),
    supabase.from("ia_config").select("ligada").eq("loja_id", loja.lojaId).maybeSingle(),
    // Folgas de toda semana e as datas de hoje em diante (as que já passaram não aparecem).
    supabase.from("folgas").select("id, usuario_id, dia_semana, dia").eq("loja_id", loja.lojaId).or(`dia.is.null,dia.gte.${hoje}`),
  ]);
  const falha = empresas.error ?? membros.error ?? convites.error ?? config.error ?? negocios?.error ?? fases?.error ?? folgas.error;
  if (falha || !empresas.data || !membros.data || !convites.data || !config.data) {
    throw new Error(`Não foi possível carregar o Admin: ${falha?.message}`);
  }

  // Fila da distribuição automática: vendedores na ordem em que entraram na equipe (igual ao banco).
  const fila = membros.data.filter((m) => m.papel === "vendedor").map((m) => ({ id: m.usuario_id, nome: m.nome }));

  return (
    <div className="flex flex-col gap-5 px-4 md:px-8 py-5 md:py-7">
      <header className="flex flex-col gap-1.5">
        <p className="text-xs font-semibold uppercase tracking-widest text-cinza">{loja.lojaNome}{souDono ? "" : " · só o dono ou o gerente alteram estas configurações"}</p>
        <h1 className="text-[28px] font-bold tracking-tight">Admin</h1>
      </header>
      <div className="flex flex-wrap items-start gap-4">
        <div className="flex min-w-[min(100%,560px)] flex-[1.6] flex-col gap-4">
          <NomeLoja nomeInicial={loja.lojaNome} lojaId={loja.lojaId} souDono={souDono} />
          <Equipe
            pessoasIniciais={membros.data.map((m): Pessoa => ({ id: m.usuario_id, nome: m.nome, papel: m.papel, email: m.email }))}
            convitesIniciais={convites.data.map((c): Convite => ({ id: c.id, email: c.email, papel: c.papel, token: c.token, expiraEm: c.expira_em }))}
            lojaId={loja.lojaId}
            euId={loja.usuarioId}
            souDono={souDono}
            souDonoDaLoja={loja.papel === "dono"}
          />
          {souDono && negocios?.data && fases?.data && (
            <RelatorioEquipe
              negocios={negocios.data.map((n): NegocioRelatorio => ({
                valor: n.valor == null ? null : Number(n.valor),
                faseId: n.fase_id,
                vendedorId: n.vendedor_id,
                criadoEm: n.criado_em,
                faseDesde: n.fase_desde,
              }))}
              fases={fases.data.map((f) => ({ id: f.id, nome: f.nome, tipo: f.tipo, alertaDias: f.alerta_dias }))}
              pessoas={membros.data.map((m) => ({ id: m.usuario_id, nome: m.nome }))}
              lojaNome={loja.lojaNome}
            />
          )}
          <DadosEmpresa
            empresasIniciais={empresas.data.map((e): Empresa => ({ id: e.id, razaoSocial: e.razao_social, cnpj: e.cnpj }))}
            logoInicial={config.data.logo}
            lojaId={loja.lojaId}
            souDono={souDono}
          />
        </div>
        <div className="flex min-w-[min(100%,320px)] flex-1 flex-col gap-4">
        <section className="flex flex-col gap-3 rounded-xl border border-linha bg-white p-6">
          <h2 className="text-base font-bold">WhatsApp</h2>
          {whatsapp.data ? (
            <>
              <p className="flex items-center gap-2 text-sm font-semibold text-ganho"><span className="size-2.5 rounded-full bg-ganho" aria-hidden />Conectado</p>
              <p className="text-xl font-bold">{formatarTelefone(whatsapp.data.telefone.replace(/^55/, ""))}</p>
              <p className="text-xs text-cinza">
                {whatsapp.data.modo === "coexistencia" ? "WhatsApp Business no celular + CRM" : "Número só para o CRM"} · desde {formatarData(new Date(whatsapp.data.conectado_em))}
              </p>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                <Link href="/admin/whatsapp" className="text-[13px] font-semibold text-azul">Gerenciar conexão →</Link>
                <Link href="/admin/mensagens-modelo" className="text-[13px] font-semibold text-azul">Mensagens modelo →</Link>
              </div>
            </>
          ) : (
            <>
              <p className="text-sm text-cinza">Ainda não conectado. Até conectar, as mensagens ficam guardadas aqui no CRM.</p>
              <Link href="/admin/whatsapp" className="text-[13px] font-semibold text-azul">Conectar o WhatsApp →</Link>
            </>
          )}
        </section>
        <BoasVindas
          ativaInicial={config.data.boas_vindas_ativa}
          textoInicial={config.data.boas_vindas ?? ""}
          iaLigada={!!ia.data?.ligada}
          whatsappLigado={!!whatsapp.data}
          lojaId={loja.lojaId}
          souDono={souDono}
        />
        <DistribuicaoLeads inicial={config.data.distribuicao as Modo} vendedores={fila} ultimoId={config.data.ultimo_vendedor_lead} folgasIniciais={(folgas.data ?? []).map((f): Folga => ({ id: f.id, vendedorId: f.usuario_id, diaSemana: f.dia_semana, dia: f.dia }))} hoje={hoje} lojaId={loja.lojaId} souDono={souDono} />
        <ApresentacaoOrcamento inicial={config.data.apresentacao_orcamento ?? ""} lojaId={loja.lojaId} souDono={souDono} />
        {/* As regras dos vendedores são decididas pelo dono ou gerente: o vendedor não vê esta parte. */}
        {souDono && (
        <Permissoes
          inicial={{
            veSoProprios: config.data.vendedor_ve_so_proprios,
            editaFunil: config.data.vendedor_edita_funil,
            descontoMax: config.data.desconto_max_vendedor == null ? null : Number(config.data.desconto_max_vendedor),
            descontoMaxParcelado: config.data.desconto_max_vendedor_parcelado == null ? null : Number(config.data.desconto_max_vendedor_parcelado),
            exporta: config.data.vendedor_exporta,
          } satisfies ConfigLoja}
          lojaId={loja.lojaId}
          souDono={souDono}
        />
        )}
        </div>
      </div>
    </div>
  );
}

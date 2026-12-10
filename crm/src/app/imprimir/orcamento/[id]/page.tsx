import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import { minhaLoja } from "@/lib/loja";
import { carregarOrcamento } from "@/lib/orcamento";
import { detalhesDoItem, numeroOrcamento, textoPagamento } from "@/lib/orcamento-tipos";
import { supabaseServidor } from "@/lib/supabase/servidor";
import { urlFoto } from "@/lib/tipos";
import { calcularOrcamento, formatarCnpj, formatarData, formatarReal, formatarTelefone } from "@/lib/regras";
import Imprimir from "./Imprimir";

export const metadata: Metadata = { title: "Orçamento · Lumi CRM" };

// Versão do orçamento para imprimir ou salvar em PDF (Ctrl+P → "Salvar como PDF"), sem o menu do CRM.
async function Documento({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const loja = await minhaLoja();
  const [{ orcamento: o, empresas }, { data: dadosLoja }] = await Promise.all([
    carregarOrcamento(id, loja.lojaId),
    (await supabaseServidor()).from("lojas").select("logo, apresentacao_orcamento").eq("id", loja.lojaId).single(),
  ]);
  const empresa = empresas.find((e) => e.id === o.empresaId);
  const parcelas = o.formasPagamento.includes("cartao") ? o.parcelas : 1;
  const conta = calcularOrcamento(o.itens, o.descontoGeralPct, o.frete, parcelas);

  return (
    <article className="mx-auto flex w-full max-w-[800px] flex-col gap-6 bg-white p-10 text-sm text-texto print:p-0">
      <Imprimir />
      <header className="flex items-start justify-between border-b-2 border-marinho pb-5">
        <div className="flex items-center gap-4">
          {dadosLoja?.logo && (
            <Image src={urlFoto(dadosLoja.logo)} alt={`Logo ${loja.lojaNome}`} width={160} height={64} loading="eager" className="h-16 w-auto max-w-40 object-contain" />
          )}
          <div>
            <h1 className="text-2xl font-bold">{loja.lojaNome}</h1>
            {empresa && (
              <p className="text-cinza">{empresa.razaoSocial} · CNPJ {formatarCnpj(empresa.cnpj)}</p>
            )}
          </div>
        </div>
        <div className="text-right">
          <p className="text-xs font-bold uppercase tracking-widest text-cinza">Orçamento</p>
          <p className="text-xl font-bold">{numeroOrcamento(o.numero)}</p>
          <p className="text-cinza">Emitido em {formatarData(new Date(o.criadoEm))}</p>
        </div>
      </header>

      <section className="grid grid-cols-2 gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-cinza">Cliente</p>
          <p className="font-semibold">{o.clienteNome}</p>
          {o.clienteTelefone && <p className="text-cinza">{formatarTelefone(o.clienteTelefone)}</p>}
        </div>
        {o.arquiteto && (
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-cinza">Arquiteto</p>
            <p className="font-semibold">{o.arquiteto}</p>
          </div>
        )}
      </section>

      <table className="w-full text-left">
        <thead className="border-b border-linha text-[11px] font-bold uppercase tracking-wider text-cinza">
          <tr>
            <th className="py-2">Item</th>
            <th className="py-2 pl-3">Descrição</th>
            <th className="py-2 text-center">Qtd.</th>
            <th className="py-2 text-right">Preço un.</th>
            <th className="py-2 text-right">Total</th>
          </tr>
        </thead>
        <tbody>
          {o.itens.map((i) => (
            <tr key={i.chave} className="border-b border-[#f1f3f6]">
              <td className="py-2.5">
                <span className="flex items-center gap-3">
                  {i.foto && (
                    <Image src={urlFoto(i.foto)} alt="" width={48} height={48} loading="eager" className="size-12 shrink-0 rounded-md border border-linha object-cover" />
                  )}
                  {i.descricao}
                </span>
              </td>
              <td className="max-w-60 whitespace-pre-line py-2.5 pl-3 text-xs text-cinza">{detalhesDoItem(i).join("\n") || "—"}</td>
              <td className="py-2.5 text-center">{i.quantidade}</td>
              <td className="py-2.5 text-right">{formatarReal(i.precoUnit)}</td>
              <td className="py-2.5 text-right font-semibold">{formatarReal(i.quantidade * i.precoUnit * (1 - i.descontoPct / 100))}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <section className="ml-auto flex w-72 flex-col gap-1.5">
        <div className="flex justify-between"><span className="text-cinza">Subtotal</span><span>{formatarReal(conta.subtotal)}</span></div>
        {conta.descontoItens > 0 && <div className="flex justify-between"><span className="text-cinza">Descontos nos itens</span><span>− {formatarReal(conta.descontoItens)}</span></div>}
        {/* O desconto geral não aparece para o cliente: ele só vê o total. */}
        {o.frete > 0 && <div className="flex justify-between"><span className="text-cinza">Frete e montagem</span><span>{formatarReal(o.frete)}</span></div>}
        <div className="mt-1 flex justify-between border-t border-texto pt-2 text-lg font-bold"><span>Total</span><span>{formatarReal(conta.total)}</span></div>
        {parcelas > 1 && <p className="text-right text-cinza">ou em até {parcelas}x de {formatarReal(conta.parcela)} no cartão</p>}
      </section>

      <footer className="flex flex-col gap-1 border-t border-linha pt-4 text-cinza">
        <p><strong className="text-texto">Formas de pagamento:</strong> {textoPagamento(o.formasPagamento, parcelas, formatarReal(conta.parcela))}</p>
        <p><strong className="text-texto">Validade:</strong> até {formatarData(new Date(`${o.validade}T12:00:00`))}</p>
        {o.prazoEntrega && <p><strong className="text-texto">Entrega:</strong> {o.prazoEntrega}</p>}
        {o.brinde && <p><strong className="text-texto">Brinde:</strong> {o.brinde}</p>}
        {dadosLoja?.apresentacao_orcamento && <p className="mt-4 whitespace-pre-line italic text-marinho">{dadosLoja.apresentacao_orcamento}</p>}
      </footer>
    </article>
  );
}

export default function ImprimirOrcamento({ params }: PageProps<"/imprimir/orcamento/[id]">) {
  return (
    <main className="flex-1 overflow-auto bg-fundo py-8 print:bg-white print:py-0">
      <Suspense fallback={<p className="p-10 text-sm text-cinza">Preparando o orçamento…</p>}>
        <Documento params={params} />
      </Suspense>
    </main>
  );
}

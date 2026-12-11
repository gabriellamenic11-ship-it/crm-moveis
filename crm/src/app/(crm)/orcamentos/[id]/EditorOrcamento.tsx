"use client";

import { useState } from "react";
import Link from "next/link";
import { EntradaDinheiro, Erro } from "@/components/Campo";
import Gaveta from "@/components/Gaveta";
import FotoProduto from "@/components/FotoProduto";
import { FORMAS_PAGAMENTO, detalhesDoItem, numeroOrcamento, textoPagamento, type EmpresaOrcamento, type FormaPagamento, type ItemOrcamento, type Orcamento } from "@/lib/orcamento-tipos";
import { useRouter } from "next/navigation";
import { calcularOrcamento, descontoMaximo, descontoTotalItem, formatarCnpj, formatarData, formatarReal, formatarTelefone } from "@/lib/regras";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { dataDaquiA } from "@/lib/criar-orcamento";
import { IconeLixeira, apagarOrcamento } from "@/lib/apagar-orcamento";
import { enviarPeloWhatsApp } from "@/lib/whatsapp";
import { gerarPdfOrcamento } from "@/lib/pdf-orcamento";
import { urlFoto } from "@/lib/tipos";

export type ProdutoBusca = {
  id: string; nome: string; sku: string; preco: number; estoque: number; foto: string | null;
  detalhes: string | null; acabamento: string | null; cor: string | null; fornecedor: string | null;
};

type Props = {
  inicial: Orcamento;
  empresas: EmpresaOrcamento[];
  catalogo: ProdutoBusca[];
  lojaId: string;
  lojaNome: string;
  usuarioId: string;
  fasePropostaId: string | null;
  limiteDesconto: number | null; // limite do vendedor à vista (null = sem limite, ou é o dono)
  limiteParcelado: number | null; // limite do vendedor no cartão em 2x ou mais
  logo: string | null; // logo da loja (pasta pública "fotos-produtos"), para o PDF
  apresentacao: string; // texto fixo da loja (Admin), entra em todo orçamento
};

const VALIDADES = [7, 15, 30];
const numeroCampo = "h-8 rounded-md border border-linha bg-white px-2 text-center text-sm font-semibold";

export default function EditorOrcamento({ inicial, empresas, catalogo, lojaId, lojaNome, usuarioId, fasePropostaId, limiteDesconto: limiteAVista, limiteParcelado, logo, apresentacao }: Props) {
  const router = useRouter();
  const [o, setO] = useState(inicial);
  const [busca, setBusca] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [gerandoPdf, setGerandoPdf] = useState(false);
  const [alterado, setAlterado] = useState(false);
  // Mensagem pronta aberta para revisar/editar antes de enviar ao cliente.
  const [revisando, setRevisando] = useState<{ formato: "texto" | "pdf"; texto: string } | null>(null);

  const mudar = (campos: Partial<Orcamento>) => {
    setO((atual) => ({ ...atual, ...campos }));
    setAlterado(true);
    setAviso(null);
  };
  const mudarItem = (chave: string, campos: Partial<ItemOrcamento>) =>
    mudar({ itens: o.itens.map((i) => (i.chave === chave ? { ...i, ...campos } : i)) });

  const parcelas = o.formasPagamento.includes("cartao") ? o.parcelas : 1;
  const conta = calcularOrcamento(o.itens, o.descontoGeralPct, o.frete, parcelas);
  const limiteDesconto = parcelas > 1 ? limiteParcelado : limiteAVista;
  // Com limite, os campos de desconto não deixam passar dele (contando preço baixado e o outro desconto).
  const precoCatalogo = (id: string | null) => catalogo.find((p) => p.id === id)?.preco ?? null;
  const maxGeral = limiteDesconto == null ? 100 : Math.min(limiteDesconto, ...o.itens.map((i) => descontoMaximo(limiteDesconto, precoCatalogo(i.produtoId), i.precoUnit, i.descontoPct)));
  const maxItem = (i: (typeof o.itens)[number]) => (limiteDesconto == null ? 100 : descontoMaximo(limiteDesconto, precoCatalogo(i.produtoId), i.precoUnit, o.descontoGeralPct));
  const travar = (valor: number, max: number) => Math.max(0, Math.min(max, Number.isFinite(valor) ? valor : 0));
  const tipoLimite = parcelas > 1 ? "no parcelado" : "à vista";
  const empresa = empresas.find((e) => e.id === o.empresaId);

  const termo = busca.trim().toLowerCase();
  const resultados = termo ? catalogo.filter((p) => p.nome.toLowerCase().includes(termo) || p.sku.toLowerCase().includes(termo) || (p.fornecedor ?? "").toLowerCase().includes(termo)).slice(0, 8) : [];

  function adicionarProduto(p: ProdutoBusca) {
    mudar({ itens: [...o.itens, { chave: crypto.randomUUID(), produtoId: p.id, descricao: p.nome, sku: p.sku || null, foto: p.foto, detalhes: p.detalhes, acabamento: p.acabamento, cor: p.cor, fornecedor: p.fornecedor, quantidade: 1, precoUnit: p.preco, descontoPct: 0 }] });
    setBusca("");
  }

  function validar(): string | null {
    if (!o.clienteNome.trim()) return "Preencha o nome do cliente.";
    if (o.descontoGeralPct < 0 || o.descontoGeralPct > 100) return "O desconto geral deve ser de 0% a 100%.";
    if (limiteDesconto != null) {
      // Mesma conta do banco: preço abaixo do catálogo + desconto do item + desconto geral, somados.
      const passou = o.itens.find((i) => descontoTotalItem(precoCatalogo(i.produtoId), i.precoUnit, i.descontoPct, o.descontoGeralPct) > limiteDesconto + 0.005);
      if (passou || o.descontoGeralPct > limiteDesconto) {
        return `Desconto acima do limite de ${limiteDesconto}% ${tipoLimite} para vendedores${passou ? ` em "${passou.descricao}" (contando preço baixado e descontos somados)` : ""}. Peça ao dono da loja para dar esse desconto.`;
      }
    }
    if (o.frete < 0) return "O frete não pode ser negativo.";
    if (o.formasPagamento.length === 0) return "Escolha pelo menos uma forma de pagamento.";
    for (const i of o.itens) {
      if (!i.descricao.trim()) return "Todo item precisa de uma descrição.";
      if (!Number.isInteger(i.quantidade) || i.quantidade < 1 || i.quantidade > 9999) return `Quantidade inválida em "${i.descricao}".`;
      if (i.precoUnit < 0) return `Preço inválido em "${i.descricao}".`;
      if (i.descontoPct < 0 || i.descontoPct > 100) return `O desconto de "${i.descricao}" deve ser de 0% a 100%.`;
    }
    return null;
  }

  // Salva o orçamento. Itens: primeiro grava os da tela (novos e alterados) e só depois apaga os que saíram,
  // assim uma falha no meio do caminho nunca deixa o orçamento sem itens.
  async function salvar(): Promise<boolean> {
    const problema = validar();
    if (problema) {
      setErro(problema);
      return false;
    }
    setSalvando(true);
    setErro(null);
    const supabase = supabaseNavegador();
    const dados = {
      cliente_nome: o.clienteNome.trim(),
      arquiteto: o.arquiteto.trim() || null,
      empresa_id: o.empresaId,
      formas_pagamento: o.formasPagamento,
      forma_pagamento: o.formasPagamento[0], // coluna antiga, mantida igual à primeira opção
      parcelas,
      validade: o.validade,
      desconto_geral_pct: o.descontoGeralPct,
      frete: o.frete,
      prazo_entrega: o.prazoEntrega.trim() || null,
      brinde: o.brinde.trim() || null,
    };
    const passo1 = await supabase.from("orcamentos").update(dados).eq("id", o.id);
    const passo2 =
      passo1.error || o.itens.length === 0
        ? passo1
        : await supabase.from("orcamento_itens").upsert(
            o.itens.map((i, ordem) => ({
              id: i.chave, // itens já salvos mantêm o id; os novos usam o id gerado na tela
              loja_id: lojaId,
              orcamento_id: o.id,
              produto_id: i.produtoId,
              descricao: i.descricao.trim(),
              quantidade: i.quantidade,
              preco_unit: i.precoUnit,
              desconto_pct: i.descontoPct,
              ordem,
            })),
          );
    const removidos = supabase.from("orcamento_itens").delete().eq("orcamento_id", o.id);
    const passo3 = passo2.error
      ? passo2
      : o.itens.length === 0
        ? await removidos
        : await removidos.not("id", "in", `(${o.itens.map((i) => i.chave).join(",")})`);
    setSalvando(false);
    const falha = passo1.error ?? passo2.error ?? passo3.error;
    if (falha) {
      setErro(
        falha.message.includes("DESCONTO_ACIMA_DO_LIMITE")
          ? `Desconto acima do limite de ${limiteDesconto}% ${tipoLimite} para vendedores. Peça ao dono da loja para dar esse desconto.`
          : "Não foi possível salvar o orçamento. Confira sua internet e tente de novo.",
      );
      return false;
    }
    setAlterado(false);
    return true;
  }

  // Primeiro salva e abre a mensagem pronta para a pessoa conferir e personalizar.
  async function revisar(formato: "texto" | "pdf") {
    if (o.itens.length === 0) return setErro("Adicione pelo menos um item antes de enviar.");
    if (!o.contatoId) return setErro("Este orçamento não está ligado a um cliente do CRM.");
    if (!(await salvar())) return;
    setRevisando({ formato, texto: montarMensagem(formato) });
  }

  function montarMensagem(formato: "texto" | "pdf") {
    const linhas = o.itens.map((i) => {
      const totalItem = i.quantidade * i.precoUnit * (1 - i.descontoPct / 100);
      const extras = [i.acabamento?.trim(), i.cor?.trim()].filter(Boolean).join(", ");
      return `• ${i.quantidade}x ${i.descricao}${extras ? ` (${extras})` : ""}${i.descontoPct ? ` (${i.descontoPct}% de desconto)` : ""}: ${formatarReal(totalItem)}`;
    });
    const saudacao = `Olá, ${o.clienteNome.split(" ")[0]}! Segue o orçamento ${numeroOrcamento(o.numero)} da ${lojaNome}`;
    return formato === "pdf" ? `${saudacao} em PDF.` : [
      `${saudacao}:`,
      "",
      ...linhas,
      // O desconto geral não aparece para o cliente: ele só vê o total.
      ...(o.frete ? [`Frete e montagem: ${formatarReal(o.frete)}`] : []),
      `Total: ${formatarReal(conta.total)}${parcelas > 1 ? ` (em ${parcelas}x de ${formatarReal(conta.parcela)})` : ""}`,
      `Formas de pagamento: ${textoPagamento(o.formasPagamento, parcelas, formatarReal(conta.parcela))}`,
      ...(o.prazoEntrega.trim() ? [`Entrega: ${o.prazoEntrega.trim()}`] : []),
      ...(o.brinde.trim() ? [`🎁 Brinde: ${o.brinde.trim()}`] : []),
      `Válido até ${formatarData(new Date(`${o.validade}T12:00:00`))}.`,
      ...(apresentacao.trim() ? ["", apresentacao.trim()] : []),
      ...(empresa ? ["", `${empresa.razaoSocial} · CNPJ ${formatarCnpj(empresa.cnpj)}`] : []),
    ].join("\n");
  }

  // O mesmo PDF que vai para o cliente (para conferir antes ou enviar).
  function montarPdf() {
    return gerarPdfOrcamento({
      lojaNome,
      logoUrl: logo ? urlFoto(logo) : null,
      empresa: empresa ? { razaoSocial: empresa.razaoSocial, cnpj: formatarCnpj(empresa.cnpj) } : null,
      numero: numeroOrcamento(o.numero),
      emitidoEm: formatarData(new Date(o.criadoEm)),
      cliente: o.clienteNome,
      telefone: o.clienteTelefone ? formatarTelefone(o.clienteTelefone) : null,
      arquiteto: o.arquiteto.trim(),
      itens: o.itens.map((i) => ({
        descricao: i.descricao, detalhes: detalhesDoItem(i), fotoUrl: i.foto ? urlFoto(i.foto) : null,
        quantidade: i.quantidade, precoUnit: i.precoUnit, descontoPct: i.descontoPct,
      })),
      ...conta,
      frete: o.frete,
      prazoEntrega: o.prazoEntrega.trim(),
      brinde: o.brinde.trim(),
      apresentacao: apresentacao.trim(),
      parcelas,
      valorParcela: conta.parcela,
      pagamento: textoPagamento(o.formasPagamento, parcelas, formatarReal(conta.parcela)),
      validade: formatarData(new Date(`${o.validade}T12:00:00`)),
    });
  }

  // Abre o PDF numa aba nova só para conferir; nada é enviado.
  async function verPdf() {
    const aba = window.open("", "_blank"); // abre antes de esperar, senão o navegador bloqueia
    setGerandoPdf(true);
    try {
      const arquivo = await montarPdf();
      const url = URL.createObjectURL(arquivo);
      if (aba) aba.location.href = url;
      else window.open(url, "_blank");
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      aba?.close();
      setErro("Não foi possível montar o PDF do orçamento. Tente de novo.");
    }
    setGerandoPdf(false);
  }

  async function enviar(formato: "texto" | "pdf", mensagem: string) {
    if (!o.contatoId) return;
    setRevisando(null);
    const supabase = supabaseNavegador();

    // Em PDF: o CRM monta o arquivo e guarda na pasta privada da conversa; ele vai para o cliente como documento.
    let anexo: { anexo: string; anexo_nome: string; anexo_tipo: string } | null = null;
    if (formato === "pdf") {
      setGerandoPdf(true);
      try {
        const arquivo = await montarPdf();
        const caminho = `${lojaId}/${o.contatoId}/orcamento-${o.numero}-${crypto.randomUUID()}.pdf`;
        const envio = await supabase.storage.from("anexos").upload(caminho, arquivo, { contentType: "application/pdf" });
        if (envio.error) throw envio.error;
        anexo = { anexo: caminho, anexo_nome: `Orcamento ${numeroOrcamento(o.numero)} - ${lojaNome}.pdf`.slice(0, 200), anexo_tipo: "application/pdf" };
      } catch {
        setGerandoPdf(false);
        return setErro("Não foi possível montar o PDF do orçamento. Tente de novo ou use “Enviar em texto”.");
      }
      setGerandoPdf(false);
    }

    // O orçamento vai para a conversa do cliente dentro do CRM.
    const { data: gravada, error: erroMensagem } = await supabase
      .from("mensagens")
      .insert({ loja_id: lojaId, contato_id: o.contatoId, tipo: formato === "pdf" ? "orcamento_pdf" : "orcamento", orcamento_id: o.id, texto: mensagem, enviado_por: usuarioId, ...anexo })
      .select("id")
      .single();
    if (erroMensagem || !gravada) return setErro("Não foi possível enviar o orçamento para a conversa. Tente de novo.");
    await enviarPeloWhatsApp(gravada.id); // o resultado (✓ ou o motivo) aparece na conversa

    const agora = new Date().toISOString();
    await supabase.from("orcamentos").update({ status: "enviado", enviado_em: agora }).eq("id", o.id);
    // O negócio passa a ter o valor do orçamento e vai para "Proposta enviada".
    if (o.negocioId) {
      await supabase
        .from("negocios")
        .update({ valor: conta.total, ...(fasePropostaId ? { fase_id: fasePropostaId } : {}) })
        .eq("id", o.negocioId);
    }
    router.push(`/conversas?contato=${o.contatoId}`);
  }

  async function baixarPdf() {
    const aba = window.open("", "_blank");
    if (!(await salvar())) {
      aba?.close();
      return;
    }
    if (aba) aba.location.href = `/imprimir/orcamento/${o.id}`;
  }

  return (
    <div className="flex min-h-full flex-wrap">
      <div className="flex min-w-0 flex-[1_1_640px] flex-col gap-5 px-4 md:px-8 py-5 md:py-7">
        <div className="flex flex-col gap-1.5">
          <p className="text-xs font-semibold uppercase tracking-widest text-cinza">
            <Link href="/orcamentos" className="hover:text-azul">Orçamentos</Link> › {numeroOrcamento(o.numero)}
            {o.status === "enviado" && <span className="ml-2 rounded-full bg-ganho-claro px-2 py-0.5 text-ganho normal-case tracking-normal">Enviado</span>}
          </p>
          <h1 className="text-[28px] font-bold tracking-tight">{o.status === "enviado" ? "Orçamento enviado" : "Novo orçamento"}</h1>
        </div>

        <section className="flex flex-col gap-4 rounded-xl border border-linha bg-white p-4">
          {o.clienteTelefone && (
            <p className="text-[13px]">
              <span className="font-bold uppercase tracking-widest text-cinza">Para o lead</span>{" "}
              <span className="font-semibold">{inicial.clienteNome} · {formatarTelefone(o.clienteTelefone)}</span>
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <label className="flex min-w-56 flex-1 flex-col gap-1.5 text-xs font-semibold">
              Nome do cliente *
              <input value={o.clienteNome} onChange={(e) => mudar({ clienteNome: e.target.value })} maxLength={120} className="h-10 rounded-lg border border-linha px-3 text-sm font-normal" />
            </label>
            <label className="flex min-w-56 flex-1 flex-col gap-1.5 text-xs font-semibold">
              <span>Arquiteto <span className="font-normal text-cinza">(opcional)</span></span>
              <input value={o.arquiteto} onChange={(e) => mudar({ arquiteto: e.target.value })} maxLength={120} placeholder="Nome do arquiteto" className="h-10 rounded-lg border border-linha px-3 text-sm font-normal" />
            </label>
          </div>
          <label className="flex flex-col gap-1.5 text-xs font-semibold">
            Empresa (razão social e CNPJ)
            {empresas.length === 0 ? (
              <span className="rounded-lg bg-alerta-claro px-3 py-2 text-[13px] font-normal text-[#7c2d12]">
                Nenhuma empresa cadastrada. O dono pode cadastrar em <Link href="/admin" className="font-semibold underline">Admin</Link>.
              </span>
            ) : (
              <select value={o.empresaId ?? ""} onChange={(e) => mudar({ empresaId: e.target.value || null })} className="h-10 rounded-lg border border-linha bg-white px-3 text-sm font-normal">
                <option value="">Sem empresa</option>
                {empresas.map((e) => (
                  <option key={e.id} value={e.id}>{e.razaoSocial} · CNPJ {formatarCnpj(e.cnpj)}</option>
                ))}
              </select>
            )}
          </label>
        </section>

        <div className="relative flex gap-2.5">
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar produto do catálogo: digite o nome ou o SKU…"
            aria-label="Buscar produto no catálogo"
            className="h-[42px] flex-1 rounded-lg border-[1.5px] border-azul bg-white px-3.5 text-sm outline-none"
          />
          <button
            type="button"
            onClick={() => mudar({ itens: [...o.itens, { chave: crypto.randomUUID(), produtoId: null, descricao: "", sku: null, quantidade: 1, precoUnit: 0, descontoPct: 0 }] })}
            className="h-[42px] rounded-lg border border-linha bg-white px-3.5 text-[13px] font-semibold"
          >
            + Item avulso
          </button>
          {termo && (
            <ul className="absolute top-12 left-0 z-10 w-[calc(100%-130px)] overflow-hidden rounded-lg border border-linha bg-white shadow-lg">
              {resultados.map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => adicionarProduto(p)} className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-sm hover:bg-fundo">
                    <span className="flex items-center gap-3"><FotoProduto caminho={p.foto} nome={p.nome} tamanho={36} /><span><strong>{p.nome}</strong> <span className="text-xs text-cinza">{p.sku ? `SKU ${p.sku} · ` : ""}{p.estoque} em estoque{p.fornecedor ? ` · ${p.fornecedor}` : ""}</span></span></span>
                    <span className="font-semibold">{formatarReal(p.preco)}</span>
                  </button>
                </li>
              ))}
              {resultados.length === 0 && <li className="px-3.5 py-2.5 text-sm text-cinza">Nenhum produto encontrado. Use “+ Item avulso”.</li>}
            </ul>
          )}
        </div>

        <section className="overflow-x-auto rounded-xl border border-linha bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-fundo text-[11px] font-bold uppercase tracking-wider text-cinza">
              <tr>
                <th className="px-4 py-3">Produto</th>
                <th className="w-20 px-2 py-3 text-center">Qtd.</th>
                <th className="w-32 px-2 py-3 text-right">Preço un.</th>
                <th className="w-24 px-2 py-3 text-center">Desc. %</th>
                <th className="w-32 px-4 py-3 text-right">Total</th>
                <th className="w-10" />
              </tr>
            </thead>
            <tbody>
              {o.itens.map((i) => (
                <tr key={i.chave} className="border-t border-[#f1f3f6]">
                  <td className="px-4 py-2.5">
                    {i.produtoId ? (
                      <span className="flex items-center gap-3">
                        <FotoProduto caminho={i.foto ?? null} nome={i.descricao} tamanho={40} />
                        <span className="min-w-0">
                          <span className="block font-semibold">{i.descricao}</span>
                          {i.sku && <span className="block text-xs text-cinza">SKU {i.sku}</span>}
                          {(i.acabamento || i.cor) && <span className="block text-xs text-cinza">{[i.acabamento, i.cor].filter(Boolean).join(" · ")}</span>}
                          {i.fornecedor && <span className="block text-xs font-semibold text-alerta" title="Só a equipe vê o fornecedor">Fornecedor: {i.fornecedor} (só a equipe vê)</span>}
                        </span>
                      </span>
                    ) : (
                      <input value={i.descricao} onChange={(e) => mudarItem(i.chave, { descricao: e.target.value })} placeholder="Descrição do item (ex.: Instalação da cortina)" maxLength={200} aria-label="Descrição do item" className="h-8 w-full rounded-md border border-linha px-2 text-sm" />
                    )}
                  </td>
                  <td className="px-2 py-2.5 text-center">
                    <input type="number" min={1} max={9999} step={1} value={i.quantidade} onChange={(e) => mudarItem(i.chave, { quantidade: Math.trunc(Number(e.target.value)) })} aria-label={`Quantidade de ${i.descricao}`} className={`${numeroCampo} w-16`} />
                  </td>
                  <td className="px-2 py-2.5 text-right">
                    <EntradaDinheiro valor={i.precoUnit} aoMudar={(n) => mudarItem(i.chave, { precoUnit: n })} aria-label={`Preço de ${i.descricao}`} className="w-32" />
                  </td>
                  <td className="px-2 py-2.5 text-center">
                    <input type="number" min={0} max={maxItem(i)} step="0.5" value={i.descontoPct} onChange={(e) => mudarItem(i.chave, { descontoPct: travar(Number(e.target.value), maxItem(i)) })} title={limiteDesconto != null ? `Até ${maxItem(i)}% neste item` : undefined} aria-label={`Desconto em % de ${i.descricao}`} className={`${numeroCampo} w-16`} />
                  </td>
                  <td className="px-4 py-2.5 text-right font-bold whitespace-nowrap">{formatarReal(i.quantidade * i.precoUnit * (1 - i.descontoPct / 100))}</td>
                  <td className="pr-3 text-right">
                    <button type="button" onClick={() => mudar({ itens: o.itens.filter((x) => x.chave !== i.chave) })} aria-label={`Remover ${i.descricao}`} className="text-lg text-cinza hover:text-perdido">×</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {o.itens.length === 0 && <p className="px-4 py-5 text-sm font-bold text-texto">Digite o nome do produto no campo acima para buscar no catálogo, ou clique em “+ Item avulso”.</p>}
        </section>
      </div>

      <aside className="flex w-full flex-col gap-4 border-l border-linha bg-white px-6 py-5 md:py-7 lg:sticky lg:top-0 lg:h-screen lg:w-80 lg:overflow-auto">
        <p className="text-[11px] font-bold uppercase tracking-widest text-cinza">Resumo</p>
        <div className="flex justify-between text-sm"><span className="text-cinza">Subtotal</span><span>{formatarReal(conta.subtotal)}</span></div>
        <div className="flex justify-between text-sm"><span className="text-cinza">Descontos nos itens</span><span className="text-ganho">− {formatarReal(conta.descontoItens)}</span></div>
        <label className="flex items-center justify-between text-sm">
          <span className="text-cinza">
            Desconto geral (%)
            {limiteDesconto != null && <span className="block text-[11px]">seu limite: até {maxGeral.toLocaleString("pt-BR")}%</span>}
          </span>
          <input type="number" min={0} max={maxGeral} step="0.5" value={o.descontoGeralPct} onChange={(e) => mudar({ descontoGeralPct: travar(Number(e.target.value), maxGeral) })} className={`${numeroCampo} w-20`} />
        </label>
        {conta.descontoGeral > 0 && <p className="-mt-2 text-right text-xs text-ganho">− {formatarReal(conta.descontoGeral)}</p>}
        <label className="flex items-center justify-between gap-3 text-sm">
          <span className="shrink-0 text-cinza">Entrega</span>
          <input value={o.prazoEntrega} onChange={(e) => mudar({ prazoEntrega: e.target.value })} maxLength={100} placeholder="Ex.: 20/01 ou 30 dias úteis" className="h-9 w-44 min-w-0 rounded-lg border border-linha px-2.5 text-right text-sm" />
        </label>
        <label className="flex items-center justify-between gap-3 text-sm">
          <span className="shrink-0 text-cinza">Brinde <span className="text-[11px]">(opcional)</span></span>
          <input value={o.brinde} onChange={(e) => mudar({ brinde: e.target.value })} maxLength={200} placeholder="Ex.: almofadas" className="h-9 w-44 min-w-0 rounded-lg border border-linha px-2.5 text-right text-sm" />
        </label>
        <label className="flex items-center justify-between text-sm">
          <span className="text-cinza">Frete e montagem</span>
          <EntradaDinheiro valor={o.frete} aoMudar={(n) => mudar({ frete: n })} className="w-32" />
        </label>
        <div className="flex flex-col gap-1 border-t border-linha pt-4">
          <span className="text-[13px] text-cinza">Total</span>
          <span className="text-[32px] font-bold tracking-tight">{formatarReal(conta.total)}</span>
          {parcelas > 1 && <span className="text-[13px] text-cinza">ou {parcelas}x de {formatarReal(conta.parcela)}</span>}
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="pb-2 text-[13px] font-semibold">Formas de pagamento <span className="font-normal text-cinza">(escolha uma ou mais)</span></legend>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(FORMAS_PAGAMENTO) as FormaPagamento[]).map((f) => {
              const marcada = o.formasPagamento.includes(f);
              return (
                <button key={f} type="button" aria-pressed={marcada}
                  onClick={() => mudar({ formasPagamento: marcada ? o.formasPagamento.filter((x) => x !== f) : (Object.keys(FORMAS_PAGAMENTO) as FormaPagamento[]).filter((x) => x === f || o.formasPagamento.includes(x)) })}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold ${marcada ? "border-[1.5px] border-azul bg-azul-claro text-azul" : "border border-linha"}`}>
                  {marcada ? "✓ " : ""}{FORMAS_PAGAMENTO[f]}
                </button>
              );
            })}
          </div>
          {o.formasPagamento.includes("cartao") && (
            <select value={o.parcelas} onChange={(e) => mudar({ parcelas: Number(e.target.value) })} aria-label="Parcelas" className="h-9 rounded-lg border border-linha bg-white px-3 text-[13px]">
              {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>{n === 1 ? "À vista" : `Em até ${n}x sem juros`}</option>
              ))}
            </select>
          )}
        </fieldset>

        <fieldset className="flex flex-col gap-2">
          <legend className="pb-2 text-[13px] font-semibold">Validade do orçamento</legend>
          <div className="flex gap-1.5">
            {VALIDADES.map((d) => (
              <button key={d} type="button" aria-pressed={o.validade === dataDaquiA(d)} onClick={() => mudar({ validade: dataDaquiA(d) })}
                className={`h-9 flex-1 rounded-lg text-xs font-semibold ${o.validade === dataDaquiA(d) ? "border-[1.5px] border-azul bg-azul-claro text-azul" : "border border-linha"}`}>
                {d} dias
              </button>
            ))}
          </div>
          <span className="text-xs text-cinza">Válido até {formatarData(new Date(`${o.validade}T12:00:00`))}</span>
        </fieldset>

        <Erro texto={erro} />
        {aviso && <p role="status" className="rounded-lg bg-ganho-claro px-3 py-2 text-[13px] font-semibold text-ganho">{aviso}</p>}

        <div className="mt-auto flex flex-col gap-2.5 pt-2">
          <p className="whitespace-nowrap text-center text-xs text-cinza">Envie o orçamento diretamente para o cliente:</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => revisar("texto")} disabled={salvando} className="h-11 flex-1 rounded-lg bg-azul text-sm font-semibold text-white disabled:opacity-60">
              {salvando ? "Salvando…" : "Enviar em texto"}
            </button>
            <button type="button" onClick={() => revisar("pdf")} disabled={salvando || gerandoPdf} className="h-11 flex-1 rounded-lg border-2 border-azul text-sm font-semibold text-azul disabled:opacity-60">
              {gerandoPdf ? "Montando PDF…" : "Enviar em PDF"}
            </button>
          </div>
          <p className="text-center text-xs text-cinza">Vai para a conversa do cliente no CRM e, com o WhatsApp conectado, chega no WhatsApp dele.</p>
          <div className="flex gap-2">
            <button type="button" onClick={salvar} disabled={salvando || !alterado} className="h-10 flex-1 rounded-lg border border-linha text-[13px] font-semibold disabled:opacity-50">
              {alterado ? "Salvar" : "Salvo ✓"}
            </button>
            <button type="button" onClick={baixarPdf} disabled={salvando} className="h-10 flex-1 rounded-lg border border-linha text-[13px] font-semibold">Baixar PDF</button>
          </div>
          <button
            type="button"
            onClick={async () => {
              const r = await apagarOrcamento({ id: o.id, numero: o.numero, cliente: o.clienteNome, enviado: o.status === "enviado" });
              if (r === "apagado") router.push("/orcamentos");
              else if (r !== "cancelado") setErro(r);
            }}
            disabled={salvando}
            className="flex h-10 items-center justify-center gap-1.5 rounded-lg text-[13px] font-semibold text-perdido hover:bg-perdido-claro disabled:opacity-50"
          >
            <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={IconeLixeira} /></svg>
            Excluir orçamento
          </button>
        </div>
      </aside>

      {revisando && (
        <Gaveta titulo={revisando.formato === "pdf" ? "Mensagem que vai com o PDF" : "Revisar a mensagem"} aoFechar={() => setRevisando(null)}>
          <p className="text-[13px] text-cinza">
            Confira e, se quiser, personalize antes de enviar. A mudança vale só para este envio. Para um texto que entre em todo orçamento, use{" "}
            <strong>Admin → Apresentação no orçamento</strong>.
          </p>
          <textarea
            value={revisando.texto}
            onChange={(e) => setRevisando({ ...revisando, texto: e.target.value })}
            rows={revisando.formato === "pdf" ? 5 : 18}
            maxLength={4000}
            aria-label="Mensagem para o cliente"
            className="w-full resize-y rounded-lg border border-linha px-3 py-2.5 text-sm leading-6 outline-azul"
          />
          <div className="flex gap-2">
            <button type="button" onClick={() => setRevisando(null)} className="h-11 flex-1 rounded-lg border border-linha text-sm font-semibold">Voltar</button>
            {revisando.formato === "pdf" && (
              <button type="button" onClick={verPdf} disabled={gerandoPdf} className="h-11 flex-1 rounded-lg border-2 border-azul text-sm font-semibold text-azul disabled:opacity-60">
                {gerandoPdf ? "Montando…" : "Ver PDF"}
              </button>
            )}
            <button
              type="button"
              onClick={() => enviar(revisando.formato, revisando.texto.trim())}
              disabled={!revisando.texto.trim()}
              className="h-11 flex-[1.4] rounded-lg bg-azul text-sm font-semibold text-white disabled:opacity-50"
            >
              Enviar ao cliente
            </button>
          </div>
        </Gaveta>
      )}
    </div>
  );
}

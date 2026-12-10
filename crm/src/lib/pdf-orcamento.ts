// Monta o PDF do orçamento no navegador (para enviar ao cliente pelo WhatsApp como arquivo).
// Mesmo conteúdo da versão para imprimir: logo, empresa, cliente, itens com foto, totais, pagamento e validade.
// O jsPDF só é carregado na hora de gerar, para não pesar a tela do orçamento.

export type DadosPdfOrcamento = {
  lojaNome: string;
  logoUrl: string | null;
  empresa: { razaoSocial: string; cnpj: string } | null;
  numero: string; // "#1004"
  emitidoEm: string; // "15/11/2026"
  cliente: string;
  telefone: string | null;
  arquiteto: string;
  itens: { descricao: string; detalhes: string[]; fotoUrl: string | null; quantidade: number; precoUnit: number; descontoPct: number }[];
  subtotal: number;
  descontoItens: number;
  descontoGeral: number; // não aparece para o cliente (só o total)
  frete: number;
  prazoEntrega: string;
  brinde: string;
  apresentacao: string; // texto fixo da loja (Admin)
  total: number;
  parcelas: number;
  valorParcela: number;
  pagamento: string;
  validade: string; // "30/11/2026"
};

const real = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// Foto (JPG, PNG ou WEBP) → JPEG em texto, que o jsPDF aceita. Devolve as medidas para manter a proporção.
async function carregarImagem(url: string): Promise<{ dados: string; largura: number; altura: number } | null> {
  try {
    const arquivo = await fetch(url).then((r) => (r.ok ? r.blob() : Promise.reject()));
    const bitmap = await createImageBitmap(arquivo);
    const escala = Math.min(1, 600 / Math.max(bitmap.width, bitmap.height)); // reduz para o PDF ficar leve
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * escala);
    canvas.height = Math.round(bitmap.height * escala);
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return { dados: canvas.toDataURL("image/jpeg", 0.85), largura: canvas.width, altura: canvas.height };
  } catch {
    return null;
  }
}

export async function gerarPdfOrcamento(d: DadosPdfOrcamento): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  const M = 15; // margem
  const L = 210 - M; // limite direito
  const cinza: [number, number, number] = [91, 102, 117];
  const escuro: [number, number, number] = [14, 23, 38];
  const marinho: [number, number, number] = [15, 42, 76];
  const texto = (t: string, x: number, y: number, o: { tam?: number; negrito?: boolean; cor?: [number, number, number]; alinhar?: "left" | "right" | "center" } = {}) => {
    pdf.setFont("helvetica", o.negrito ? "bold" : "normal");
    pdf.setFontSize(o.tam ?? 10);
    pdf.setTextColor(...(o.cor ?? escuro));
    pdf.text(t, x, y, { align: o.alinhar ?? "left" });
  };

  const [logo, ...fotos] = await Promise.all([d.logoUrl ? carregarImagem(d.logoUrl) : null, ...d.itens.map((i) => (i.fotoUrl ? carregarImagem(i.fotoUrl) : null))]);

  // ===== Cabeçalho =====
  let x = M;
  if (logo) {
    const proporcao = logo.largura / logo.altura;
    const larg = Math.min(40, proporcao * 16); // até 40 mm de largura e 16 mm de altura
    pdf.addImage(logo.dados, "JPEG", M, 14, larg, larg / proporcao);
    x = M + larg + 5;
  }
  texto(d.lojaNome, x, 21, { tam: 16, negrito: true });
  if (d.empresa) texto(`${d.empresa.razaoSocial} · CNPJ ${d.empresa.cnpj}`, x, 27, { tam: 9, cor: cinza });
  texto("ORÇAMENTO", L, 16, { tam: 8, negrito: true, cor: cinza, alinhar: "right" });
  texto(d.numero, L, 23, { tam: 16, negrito: true, alinhar: "right" });
  texto(`Emitido em ${d.emitidoEm}`, L, 28.5, { tam: 9, cor: cinza, alinhar: "right" });
  pdf.setDrawColor(...marinho);
  pdf.setLineWidth(0.7);
  pdf.line(M, 34, L, 34);

  // ===== Cliente =====
  texto("CLIENTE", M, 42, { tam: 8, negrito: true, cor: cinza });
  texto(d.cliente, M, 47.5, { tam: 11, negrito: true });
  if (d.telefone) texto(d.telefone, M, 52.5, { tam: 9, cor: cinza });
  if (d.arquiteto) {
    texto("ARQUITETO", 110, 42, { tam: 8, negrito: true, cor: cinza });
    texto(d.arquiteto, 110, 47.5, { tam: 11, negrito: true });
  }

  // ===== Itens =====
  const col = { item: M, desc: 88, qtd: 145, preco: 172, total: L };
  const cabecalhoTabela = (y: number) => {
    texto("ITEM", col.item, y, { tam: 7.5, negrito: true, cor: cinza });
    texto("DESCRIÇÃO", col.desc, y, { tam: 7.5, negrito: true, cor: cinza });
    texto("QTD.", col.qtd, y, { tam: 7.5, negrito: true, cor: cinza, alinhar: "center" });
    texto("PREÇO UN.", col.preco, y, { tam: 7.5, negrito: true, cor: cinza, alinhar: "right" });
    texto("TOTAL", col.total, y, { tam: 7.5, negrito: true, cor: cinza, alinhar: "right" });
    pdf.setDrawColor(227, 232, 239);
    pdf.setLineWidth(0.3);
    pdf.line(M, y + 2.5, L, y + 2.5);
    return y + 8;
  };
  let y = cabecalhoTabela(63);
  d.itens.forEach((item, n) => {
    const foto = fotos[n];
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9.5);
    const larguraNome = foto ? 52 : 68;
    const nome: string[] = pdf.splitTextToSize(item.descricao, larguraNome);
    pdf.setFontSize(8);
    const detalhes: string[] = item.detalhes.length ? item.detalhes.flatMap((t) => pdf.splitTextToSize(t, 52)) : ["—"];
    const altura = Math.max(foto ? 14 : 8, nome.length * 4.4 + 2, detalhes.length * 3.8 + 2);
    if (y + altura > 270) {
      pdf.addPage();
      y = cabecalhoTabela(20);
    }
    let xNome = col.item;
    if (foto) {
      const lado = 12;
      const proporcao = foto.largura / foto.altura;
      const [w, h] = proporcao > 1 ? [lado, lado / proporcao] : [lado * proporcao, lado];
      pdf.addImage(foto.dados, "JPEG", col.item, y - 3.5, w, h);
      xNome = col.item + 15;
    }
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9.5);
    pdf.setTextColor(...escuro);
    pdf.text(nome, xNome, y);
    pdf.setFontSize(8);
    pdf.setTextColor(...cinza);
    pdf.text(detalhes, col.desc, y);
    const totalItem = item.quantidade * item.precoUnit * (1 - item.descontoPct / 100);
    texto(String(item.quantidade), col.qtd, y, { tam: 9.5, alinhar: "center" });
    texto(real(item.precoUnit), col.preco, y, { tam: 9.5, alinhar: "right" });
    texto(real(totalItem), col.total, y, { tam: 9.5, negrito: true, alinhar: "right" });
    if (item.descontoPct) texto(`${String(item.descontoPct).replace(".", ",")}% de desconto`, col.total, y + 4, { tam: 7.5, cor: cinza, alinhar: "right" });
    y += altura;
    pdf.setDrawColor(241, 243, 246);
    pdf.line(M, y - 3, L, y - 3);
    y += 3;
  });

  // ===== Totais =====
  if (y > 230) {
    pdf.addPage();
    y = 20;
  }
  const linhaTotal = (rotulo: string, valor: string, o: { negrito?: boolean; tam?: number } = {}) => {
    texto(rotulo, 125, y, { tam: o.tam ?? 9.5, negrito: o.negrito, cor: o.negrito ? escuro : cinza });
    texto(valor, L, y, { tam: o.tam ?? 9.5, negrito: o.negrito, alinhar: "right" });
    y += o.tam ? 7 : 5.5;
  };
  y += 2;
  linhaTotal("Subtotal", real(d.subtotal));
  if (d.descontoItens > 0) linhaTotal("Descontos nos itens", `- ${real(d.descontoItens)}`);
  if (d.frete > 0) linhaTotal("Frete e montagem", real(d.frete));
  pdf.setDrawColor(...escuro);
  pdf.setLineWidth(0.4);
  pdf.line(125, y - 2, L, y - 2);
  y += 3;
  linhaTotal("Total", real(d.total), { negrito: true, tam: 13 });
  if (d.parcelas > 1) texto(`ou em até ${d.parcelas}x de ${real(d.valorParcela)} no cartão`, L, y - 3, { tam: 8.5, cor: cinza, alinhar: "right" });

  // ===== Pagamento e validade =====
  y += 6;
  pdf.setDrawColor(227, 232, 239);
  pdf.setLineWidth(0.3);
  pdf.line(M, y, L, y);
  y += 7;
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(9.5);
  pdf.setTextColor(...escuro);
  pdf.text("Formas de pagamento:", M, y);
  pdf.setFont("helvetica", "normal");
  pdf.setTextColor(...cinza);
  pdf.text(pdf.splitTextToSize(d.pagamento, 140), M + 40, y);
  y += 6;
  pdf.setFont("helvetica", "bold");
  pdf.setTextColor(...escuro);
  pdf.text("Validade:", M, y);
  pdf.setFont("helvetica", "normal");
  pdf.setTextColor(...cinza);
  pdf.text(`até ${d.validade}`, M + 40, y);
  const info = (rotulo: string, valor: string) => {
    y += 6;
    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(...escuro);
    pdf.text(rotulo, M, y);
    pdf.setFont("helvetica", "normal");
    pdf.setTextColor(...cinza);
    const linhas: string[] = pdf.splitTextToSize(valor, 140);
    pdf.text(linhas, M + 40, y);
    y += (linhas.length - 1) * 4.5;
  };
  if (d.prazoEntrega) info("Entrega:", d.prazoEntrega);
  if (d.brinde) info("Brinde:", d.brinde);

  // ===== Apresentação da loja (texto fixo do Admin) =====
  if (d.apresentacao) {
    pdf.setFont("helvetica", "italic");
    pdf.setFontSize(9.5);
    const linhas: string[] = pdf.splitTextToSize(d.apresentacao, L - M);
    if (y + 12 + linhas.length * 4.5 > 285) {
      pdf.addPage();
      y = 10;
    }
    y += 12;
    pdf.setTextColor(...marinho);
    pdf.text(linhas, M, y);
  }

  return pdf.output("blob");
}

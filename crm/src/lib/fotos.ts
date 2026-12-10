// Diminui fotos grandes no próprio navegador antes de enviar, mantendo boa qualidade (JPEG 85%).
// Usado no WhatsApp (recusa foto acima de 5 MB), no Catálogo (limite de 5 MB) e na logo (limite de 2 MB).
export async function reduzirFoto(arquivo: File, limiteBytes = 4.5 * 1024 * 1024, maiorLado = 2560): Promise<File> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(arquivo.type) || arquivo.size <= limiteBytes) return arquivo;
  try {
    const imagem = await createImageBitmap(arquivo);
    let escala = Math.min(1, maiorLado / Math.max(imagem.width, imagem.height));
    // Tenta algumas vezes, diminuindo um pouco mais, até caber no limite.
    for (let tentativa = 0; tentativa < 4; tentativa++) {
      const tela = document.createElement("canvas");
      tela.width = Math.round(imagem.width * escala);
      tela.height = Math.round(imagem.height * escala);
      const ctx = tela.getContext("2d");
      if (!ctx) return arquivo;
      ctx.fillStyle = "#fff"; // PNG com fundo transparente fica com fundo branco no JPEG
      ctx.fillRect(0, 0, tela.width, tela.height);
      ctx.drawImage(imagem, 0, 0, tela.width, tela.height);
      const blob = await new Promise<Blob | null>((ok) => tela.toBlob(ok, "image/jpeg", 0.85));
      if (!blob) return arquivo;
      if (blob.size <= limiteBytes || tentativa === 3) {
        return new File([blob], arquivo.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
      }
      escala *= 0.75;
    }
    return arquivo;
  } catch {
    return arquivo; // se o navegador não conseguir, segue com a foto original
  }
}

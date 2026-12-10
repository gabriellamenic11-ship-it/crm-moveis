// Prepara vídeos para o WhatsApp no próprio navegador: converte para MP4 (o único que toca na conversa)
// e diminui para caber em 16 MB, com qualidade parecida com a do próprio WhatsApp (até 720p).
// Usa o Mediabunny (https://mediabunny.dev, MPL-2.0); só é carregado quando há vídeo para preparar.

import type { BufferTarget, Conversion, Mp4OutputFormat, Output } from "mediabunny"; // só tipos: não pesa a tela

const LIMITE = 16 * 1024 * 1024;
const ALVO_BYTES = 14.5 * 1024 * 1024; // folga para o cabeçalho do arquivo
const AUDIO_BPS = 96_000;
const MAIOR_LADO = 1280; // 720p

/** Todo vídeo passa por prepararVideo (ele devolve o próprio arquivo quando já está no formato do WhatsApp). */
export function precisaPrepararVideo(arquivo: File) {
  return arquivo.type.startsWith("video/");
}

/**
 * Deixa o vídeo no formato que o WhatsApp aceita: MP4 com vídeo H.264 e som AAC, até 16 MB.
 * Celulares novos gravam em H.265 (HEVC), que o WhatsApp recusa (erro 131053), então esses são convertidos.
 * `aoProgredir` recebe de 0 a 1. Lança erro com mensagem pronta para mostrar.
 */
export async function prepararVideo(arquivo: File, aoProgredir: (fracao: number) => void): Promise<File> {
  const mb = await import("mediabunny");
  const input = new mb.Input({ source: new mb.BlobSource(arquivo), formats: mb.ALL_FORMATS });
  try {
    const [video, audio] = await Promise.all([input.getPrimaryVideoTrack(), input.getPrimaryAudioTrack()]);
    const formatoCerto = arquivo.type === "video/mp4" && video?.codec === "avc" && (!audio || audio.codec === "aac");
    if (formatoCerto && arquivo.size <= LIMITE) return arquivo; // já serve: envia como está

    if (!(await mb.canEncodeVideo("avc")) || !(await mb.canEncodeAudio("aac"))) {
      const [v, a] = [await mb.canEncodeVideo("avc"), await mb.canEncodeAudio("aac")];
      throw new Error(`Este navegador não consegue converter vídeos (vídeo: ${v ? "sim" : "não"}, som: ${a ? "sim" : "não"}). Use o Chrome ou o Edge atualizados.`);
    }
    const duracao = await input.computeDuration();
    if (!duracao) throw new Error("Não foi possível ler este vídeo.");
    // Divide o tamanho que cabe pela duração: vídeo curto fica com boa qualidade; longo demais não cabe.
    const videoBps = Math.min(2_500_000, Math.floor((ALVO_BYTES * 8) / duracao - AUDIO_BPS));
    if (videoBps < 350_000) {
      throw new Error(`O vídeo é longo demais para o WhatsApp (${Math.round(duracao)} s). Envie um trecho de até uns 3 minutos.`);
    }

    // Taxa do vídeo: alguns Android só aceitam taxa constante; testa e usa a primeira que o aparelho aceitar.
    const opcoesTaxa = [
      new mb.Quality({ bitrate: videoBps, bitrateMode: "variable" }),
      new mb.Quality({ bitrate: videoBps, bitrateMode: "constant" }),
      new mb.Quality("medium"),
    ];
    let taxa = opcoesTaxa[0];
    for (const opcao of opcoesTaxa) {
      if (await mb.canEncodeVideo("avc", { width: 1280, height: 720, quality: opcao }).catch(() => false)) {
        taxa = opcao;
        break;
      }
    }

    // Tenta em 720p; se o aparelho não codificar nesse tamanho, tenta menor. Nunca envia vídeo sem imagem.
    let saida: { output: Output<Mp4OutputFormat, BufferTarget>; conversao: Conversion } | null = null;
    let motivo = "";
    // Vídeo em 60 quadros por segundo vira 30 (metade do trabalho, e o WhatsApp não precisa de mais).
    const quadrosPorSegundo = video ? (await video.computePacketStats(120)).averagePacketRate : 30;
    // No celular converte em 540p (como o próprio WhatsApp costuma mandar): bem mais rápido que 720p.
    const celular = typeof navigator !== "undefined" && /Android|iPhone|iPad/i.test(navigator.userAgent);
    for (const maiorLado of celular ? [960, 640] : [MAIOR_LADO, 960, 640]) {
      const output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: "in-memory" }), target: new mb.BufferTarget() });
      const conversao = await mb.Conversion.init({
        input,
        output,
        tracks: "primary",
        video: (faixa) => {
          const escala = Math.min(1, maiorLado / Math.max(faixa.displayWidth, faixa.displayHeight));
          // Lados em número par: exigência do formato de vídeo do WhatsApp (H.264).
          const par = (n: number) => Math.max(2, Math.round((n * escala) / 2) * 2);
          return { codec: "avc", width: par(faixa.displayWidth), height: par(faixa.displayHeight), fit: "contain", quality: taxa, ...(quadrosPorSegundo > 32 ? { frameRate: 30 } : {}), forceTranscode: true };
        },
        // Som que já está em AAC é só copiado (mais rápido); outros são convertidos.
      audio: { codec: "aac", quality: new mb.Quality(AUDIO_BPS) },
        showWarnings: false,
      });
      const imagemFora = conversao.discardedTracks.find((d) => d.track.isVideoTrack());
      if (conversao.isValid && !imagemFora) {
        saida = { output, conversao };
        break;
      }
      motivo = imagemFora?.reason ?? "conversão inválida";
      if (motivo === "undecodable_source_codec") {
        throw new Error("Este celular não consegue ler o formato deste vídeo (provavelmente HEVC). Na câmera, desligue “Vídeos de alta eficiência” (HEVC) e grave de novo, ou envie pelo computador.");
      }
    }
    if (!saida) {
      // Diagnóstico: quais tamanhos o aparelho aceita (D = deitado, E = em pé; s = sim, n = não).
      const testes = await Promise.all(
        [[1280, 720], [720, 1280], [640, 360], [360, 640]].map(async ([w, h]) => {
          const ok = await mb.canEncodeVideo("avc", { width: w, height: h }).catch(() => false);
          const okTaxa = await mb.canEncodeVideo("avc", { width: w, height: h, quality: new mb.Quality(videoBps) }).catch(() => false);
          return `${w > h ? "D" : "E"}${Math.max(w, h)}:${ok ? "s" : "n"}${okTaxa ? "s" : "n"}`;
        }),
      );
      throw new Error(`Este celular não consegue converter a imagem do vídeo (${motivo}; ${testes.join(" ")}; ${Math.round(videoBps / 1000)}k). Tente pelo computador.`);
    }
    const { output, conversao } = saida;
    conversao.onProgress = (p) => aoProgredir(p);
    await conversao.execute();

    const dados = output.target.buffer;
    if (!dados) throw new Error("Não foi possível converter este vídeo.");
    if (dados.byteLength > LIMITE) throw new Error("Mesmo diminuído, o vídeo passou de 16 MB. Envie um trecho menor.");
    return new File([dados], arquivo.name.replace(/\.\w+$/, "") + ".mp4", { type: "video/mp4" });
  } catch (e) {
    if (e instanceof Error && /^(O vídeo|Mesmo|Não foi|Este navegador|Este celular)/.test(e.message)) throw e;
    throw new Error(`Não foi possível converter este vídeo: ${e instanceof Error ? e.message.slice(0, 120) : "erro desconhecido"}`);
  } finally {
    input.dispose();
  }
}

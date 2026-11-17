// Áudio gravado no CRM → formato que o WhatsApp mostra como MENSAGEM DE VOZ (OGG com Opus, mono, 48 kHz).
// O Chrome grava MP4 (que a Meta recusa); aqui o som é recodificado em Opus pelo próprio navegador (WebCodecs)
// e embalado num arquivo OGG. Navegador sem esse recurso: vira MP3 (chega como arquivo de áudio, mas chega).

const TAXA = 48000;

// ===================== OGG: embalagem dos pedaços de som =====================
const TABELA_CRC = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let r = i << 24;
    for (let j = 0; j < 8; j++) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1;
    t[i] = r >>> 0;
  }
  return t;
})();

function crc(bytes: Uint8Array): number {
  let c = 0;
  for (const b of bytes) c = ((c << 8) ^ TABELA_CRC[((c >>> 24) ^ b) & 0xff]) >>> 0;
  return c;
}

// Uma "página" OGG com um pacote só. tipo: 2 = primeira página, 4 = última, 0 = do meio.
function pagina(pacote: Uint8Array, tipo: number, posicao: number, serie: number, numero: number): Uint8Array {
  const segmentos: number[] = [];
  let resto = pacote.length;
  while (resto >= 255) { segmentos.push(255); resto -= 255; }
  segmentos.push(resto);
  const p = new Uint8Array(27 + segmentos.length + pacote.length);
  const v = new DataView(p.buffer);
  p.set([0x4f, 0x67, 0x67, 0x53]); // "OggS"
  p[5] = tipo;
  v.setUint32(6, posicao % 2 ** 32, true);
  v.setUint32(10, Math.floor(posicao / 2 ** 32), true);
  v.setUint32(14, serie, true);
  v.setUint32(18, numero, true);
  p[26] = segmentos.length;
  p.set(segmentos, 27);
  p.set(pacote, 27 + segmentos.length);
  v.setUint32(22, crc(p), true);
  return p;
}

function cabecalhoOpus(preSkip: number): Uint8Array {
  const h = new Uint8Array(19);
  const v = new DataView(h.buffer);
  h.set(new TextEncoder().encode("OpusHead"));
  h[8] = 1; // versão
  h[9] = 1; // mono
  v.setUint16(10, preSkip, true);
  v.setUint32(12, TAXA, true);
  return h;
}

function etiquetasOpus(): Uint8Array {
  const fornecedor = new TextEncoder().encode("Lumi CRM");
  const t = new Uint8Array(8 + 4 + fornecedor.length + 4);
  const v = new DataView(t.buffer);
  t.set(new TextEncoder().encode("OpusTags"));
  v.setUint32(8, fornecedor.length, true);
  t.set(fornecedor, 12);
  return t; // últimos 4 bytes = 0 comentários
}

// Som decodificado em mono, 48 kHz.
async function somMono(audio: Blob): Promise<Float32Array> {
  const contexto = new AudioContext({ sampleRate: TAXA });
  try {
    const som = await contexto.decodeAudioData(await audio.arrayBuffer());
    const canais = Array.from({ length: som.numberOfChannels }, (_, i) => som.getChannelData(i));
    const mono = new Float32Array(som.length);
    for (let i = 0; i < som.length; i++) mono[i] = canais.reduce((s, c) => s + c[i], 0) / canais.length;
    return mono;
  } finally {
    contexto.close().catch(() => {});
  }
}

export async function paraOggOpus(audio: Blob): Promise<Blob | null> {
  if (typeof AudioEncoder === "undefined") return null;
  const config: AudioEncoderConfig = { codec: "opus", sampleRate: TAXA, numberOfChannels: 1, bitrate: 32000 };
  if (!(await AudioEncoder.isConfigSupported(config)).supported) return null;
  const mono = await somMono(audio);

  const pacotes: { dados: Uint8Array; amostras: number }[] = [];
  let falha: unknown = null;
  const codificador = new AudioEncoder({
    output: (pedaco) => {
      const dados = new Uint8Array(pedaco.byteLength);
      pedaco.copyTo(dados);
      pacotes.push({ dados, amostras: Math.round(((pedaco.duration ?? 20000) * TAXA) / 1e6) });
    },
    error: (e) => { falha = e; },
  });
  codificador.configure(config);
  const QUADRO = 960; // 20 ms
  for (let i = 0; i < mono.length; i += QUADRO) {
    const trecho = mono.slice(i, i + QUADRO);
    const dado = new AudioData({ format: "f32", sampleRate: TAXA, numberOfFrames: trecho.length, numberOfChannels: 1, timestamp: Math.round((i / TAXA) * 1e6), data: trecho });
    codificador.encode(dado);
    dado.close();
  }
  await codificador.flush();
  codificador.close();
  if (falha || !pacotes.length) return null;

  const PRE_SKIP = 312; // atraso padrão do codificador Opus
  const serie = Math.floor(Math.random() * 2 ** 31);
  const paginas: Uint8Array[] = [pagina(cabecalhoOpus(PRE_SKIP), 2, 0, serie, 0), pagina(etiquetasOpus(), 0, 0, serie, 1)];
  let posicao = PRE_SKIP;
  pacotes.forEach((p, i) => {
    posicao += p.amostras;
    paginas.push(pagina(p.dados, i === pacotes.length - 1 ? 4 : 0, posicao, serie, i + 2));
  });
  return new Blob(paginas as BlobPart[], { type: "audio/ogg" });
}

// ===================== MP3 (reserva para navegadores sem Opus) =====================
export async function paraMp3(audio: Blob): Promise<Blob | null> {
  const { Mp3Encoder } = await import("@breezystack/lamejs");
  const mono = await somMono(audio);
  const amostras = new Int16Array(mono.length);
  for (let i = 0; i < mono.length; i++) amostras[i] = Math.max(-32768, Math.min(32767, Math.round(mono[i] * 32767)));
  const codificador = new Mp3Encoder(1, TAXA, 64);
  const partes: Uint8Array[] = [];
  for (let i = 0; i < amostras.length; i += 1152) partes.push(codificador.encodeBuffer(amostras.subarray(i, i + 1152)));
  partes.push(codificador.flush());
  return new Blob(partes as BlobPart[], { type: "audio/mpeg" });
}

// Escolhe o melhor formato: OGG/Opus (mensagem de voz) → MP3 → o original, se nada funcionar.
export async function audioParaWhatsApp(audio: Blob): Promise<{ arquivo: Blob; extensao: string }> {
  if (audio.type === "audio/ogg") return { arquivo: audio, extensao: "ogg" }; // Firefox já grava assim
  for (const [converter, extensao] of [[paraOggOpus, "ogg"], [paraMp3, "mp3"]] as const) {
    try {
      const arquivo = await converter(audio);
      if (arquivo) return { arquivo, extensao };
    } catch {
      // tenta o próximo formato
    }
  }
  return { arquivo: audio, extensao: audio.type === "audio/mp4" ? "m4a" : "webm" };
}

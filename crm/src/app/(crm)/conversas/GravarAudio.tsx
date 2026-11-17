"use client";

import { useEffect, useRef, useState } from "react";
import PlayerAudio from "./PlayerAudio";

const MAX_SEGUNDOS = 5 * 60;
// Formatos que o WhatsApp toca como áudio: MP4 com AAC (Chrome novo e Safari) e OGG com Opus (Firefox).
// Se o navegador só gravar WebM, o áudio ainda vai, mas chega para o cliente como arquivo.
const FORMATOS = ["audio/mp4;codecs=mp4a.40.2", "audio/ogg;codecs=opus", "audio/mp4", "audio/webm;codecs=opus", "audio/webm"];
const EXTENSAO: Record<string, string> = { "audio/ogg": "ogg", "audio/mp4": "m4a", "audio/webm": "webm" };

// O MP4 que o Chrome grava vem "fatiado" e a Meta recusa (erro 131053). Antes de enviar, o áudio vira MP3,
// formato que o WhatsApp sempre aceita. O conversor só é carregado na hora de enviar. Se falhar, vai o original.
async function paraMp3(audio: Blob): Promise<Blob | null> {
  try {
    const { Mp3Encoder } = await import("@breezystack/lamejs");
    const contexto = new AudioContext();
    const som = await contexto.decodeAudioData(await audio.arrayBuffer());
    contexto.close().catch(() => {});
    if (![32000, 44100, 48000].includes(som.sampleRate)) return null;
    // Junta os canais num só (mono) e passa para números inteiros de 16 bits.
    const canais = Array.from({ length: som.numberOfChannels }, (_, i) => som.getChannelData(i));
    const amostras = new Int16Array(som.length);
    for (let i = 0; i < som.length; i++) {
      const v = canais.reduce((soma, c) => soma + c[i], 0) / canais.length;
      amostras[i] = Math.max(-32768, Math.min(32767, Math.round(v * 32767)));
    }
    const codificador = new Mp3Encoder(1, som.sampleRate, 64);
    const partes: Uint8Array[] = [];
    for (let i = 0; i < amostras.length; i += 1152) partes.push(codificador.encodeBuffer(amostras.subarray(i, i + 1152)));
    partes.push(codificador.flush());
    return new Blob(partes as BlobPart[], { type: "audio/mpeg" });
  } catch {
    return null;
  }
}

const relogio = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

type Props = { desativado: boolean; aoGravar: (arquivo: File) => void; aoErro: (texto: string) => void };

// Botão do microfone; ao gravar, vira a barra vermelha por cima da caixa de mensagem:
// gravando = apagar, tempo, onda, pausar e enviar; pausado = ouvir o que já gravou, continuar gravando e enviar.
export default function GravarAudio({ desativado, aoGravar, aoErro }: Props) {
  const [gravando, setGravando] = useState(false);
  const [pausado, setPausado] = useState(false);
  const [previa, setPrevia] = useState<string | null>(null); // link do áudio gravado até a pausa, para ouvir
  const [segundos, setSegundos] = useState(0);
  const [niveis, setNiveis] = useState<number[]>([]);
  const gravador = useRef<MediaRecorder | null>(null);
  const pedacos = useRef<Blob[]>([]);
  const formato = useRef("");
  const enviarAoParar = useRef(false);
  const tempo = useRef(0);
  const limpeza = useRef<() => void>(() => {});

  useEffect(() => () => limpeza.current(), []); // saiu da tela: desliga o microfone
  useEffect(() => () => { if (previa) URL.revokeObjectURL(previa); }, [previa]); // libera a memória da prévia antiga

  const tipoDoAudio = () => (gravador.current?.mimeType || formato.current || "audio/webm").split(";")[0];

  async function comecar() {
    let fluxo: MediaStream;
    try {
      fluxo = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      return aoErro("Não foi possível usar o microfone. Libere o acesso ao microfone no navegador (ícone do cadeado ao lado do endereço) e tente de novo.");
    }
    formato.current = FORMATOS.find((f) => MediaRecorder.isTypeSupported(f)) ?? "";
    const rec = new MediaRecorder(fluxo, formato.current ? { mimeType: formato.current } : undefined);
    pedacos.current = [];
    enviarAoParar.current = false;

    // Onda do som: mede o volume do microfone 10 vezes por segundo.
    const contexto = new AudioContext();
    const analisador = contexto.createAnalyser();
    analisador.fftSize = 256;
    contexto.createMediaStreamSource(fluxo).connect(analisador);
    const amostra = new Uint8Array(analisador.fftSize);
    const medir = setInterval(() => {
      if (rec.state !== "recording") return;
      analisador.getByteTimeDomainData(amostra);
      const volume = Math.sqrt(amostra.reduce((s, v) => s + ((v - 128) / 128) ** 2, 0) / amostra.length);
      setNiveis((n) => [...n.slice(-39), Math.min(1, volume * 4)]);
    }, 100);
    const contar = setInterval(() => {
      if (rec.state !== "recording") return;
      tempo.current += 1;
      setSegundos(tempo.current);
      if (tempo.current >= MAX_SEGUNDOS) parar(true); // chegou a 5 minutos: envia o que gravou
    }, 1000);

    limpeza.current = () => {
      clearInterval(medir);
      clearInterval(contar);
      fluxo.getTracks().forEach((t) => t.stop());
      contexto.close().catch(() => {});
    };
    rec.ondataavailable = (e) => {
      if (e.data.size) pedacos.current.push(e.data);
      // Acabou de pausar: monta a prévia com tudo que foi gravado até agora.
      if (rec.state === "paused") setPrevia(URL.createObjectURL(new Blob(pedacos.current, { type: tipoDoAudio() })));
    };
    rec.onstop = () => {
      limpeza.current();
      setGravando(false);
      setPausado(false);
      setPrevia(null);
      if (!enviarAoParar.current || pedacos.current.length === 0) return;
      const original = new Blob(pedacos.current, { type: tipoDoAudio() });
      const agora = new Date();
      const base = `audio-${agora.toLocaleDateString("pt-BR").replace(/\//g, "-")}-${agora.toTimeString().slice(0, 5).replace(":", "h")}`;
      paraMp3(original).then((mp3) =>
        aoGravar(mp3 ? new File([mp3], `${base}.mp3`, { type: "audio/mpeg" }) : new File([original], `${base}.${EXTENSAO[original.type] ?? "webm"}`, { type: original.type })),
      );
    };

    gravador.current = rec;
    rec.start(250);
    tempo.current = 0;
    setSegundos(0);
    setNiveis([]);
    setGravando(true);
  }

  function parar(enviar: boolean) {
    enviarAoParar.current = enviar;
    if (gravador.current && gravador.current.state !== "inactive") gravador.current.stop();
  }

  function pausar() {
    const rec = gravador.current;
    if (rec?.state !== "recording") return;
    rec.pause();
    rec.requestData(); // entrega o que falta, e aí a prévia para ouvir fica pronta
    setPausado(true);
  }

  function continuar() {
    const rec = gravador.current;
    if (rec?.state !== "paused") return;
    setPrevia(null);
    rec.resume();
    setPausado(false);
  }

  if (!gravando) {
    return (
      <button
        type="button"
        onClick={comecar}
        disabled={desativado}
        title="Gravar áudio (até 5 minutos)"
        aria-label="Gravar áudio"
        className="flex size-[42px] shrink-0 items-center justify-center rounded-lg border border-linha disabled:opacity-50"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label={pausado ? "Áudio pausado" : "Gravando áudio"}
      title="Gravando pelo microfone do computador ou do celular. Até 5 minutos. O cliente recebe como áudio de WhatsApp."
      className="absolute inset-x-3 top-1/2 z-10 flex h-[56px] -translate-y-1/2 items-center gap-3 rounded-xl border-[1.5px] border-perdido/30 bg-perdido-claro pr-2 pl-3 md:inset-x-6"
    >
      <button type="button" onClick={() => parar(false)} aria-label="Apagar áudio" title="Apagar" className="flex size-9 shrink-0 items-center justify-center rounded-lg text-perdido">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></svg>
      </button>

      {pausado ? (
        // Pausado: ouvir o que já foi gravado antes de continuar ou enviar.
        <span className="flex min-w-0 flex-1 items-center gap-2">
          {previa ? <PlayerAudio key={previa} src={previa} tom="claro" /> : <span className="text-xs text-cinza">Preparando para ouvir…</span>}
        </span>
      ) : (
        <>
          <span className="size-2.5 shrink-0 animate-pulse rounded-full bg-[#d92d20]" aria-hidden />
          <span className="w-11 shrink-0 text-[15px] font-bold text-perdido">{relogio(segundos)}</span>
          <span className="flex h-7 min-w-0 flex-1 items-center gap-[3px] overflow-hidden" aria-hidden>
            {Array.from({ length: 40 }, (_, i) => {
              const nivel = niveis[niveis.length - 40 + i];
              return <span key={i} className={`w-[3px] shrink-0 rounded-full ${nivel == null ? "bg-linha" : "bg-perdido/50"}`} style={{ height: `${nivel == null ? 4 : 4 + nivel * 24}px` }} />;
            })}
          </span>
        </>
      )}

      {pausado ? (
        <button type="button" onClick={continuar} aria-label="Continuar gravando" title="Continuar gravando" className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-perdido/40 bg-white px-2.5 text-xs font-semibold text-perdido">
          <span className="size-2.5 rounded-full bg-[#d92d20]" aria-hidden />
          <span className="hidden sm:inline">Continuar</span>
        </button>
      ) : (
        <button type="button" onClick={pausar} aria-label="Pausar e ouvir" title="Pausar (dá para ouvir o que gravou)" className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-linha bg-white text-texto">
          <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden><rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" /><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" /></svg>
        </button>
      )}
      <button type="button" onClick={() => parar(true)} className="flex h-[38px] shrink-0 items-center gap-2 rounded-[10px] bg-azul px-4 text-[13px] font-semibold text-white">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden><path d="M4 12l16-8-6 16-2-7z" /></svg>
        <span className="hidden sm:inline">Enviar áudio</span>
      </button>
    </div>
  );
}

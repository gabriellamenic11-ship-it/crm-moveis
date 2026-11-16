"use client";

import { useEffect, useRef, useState } from "react";

const BARRAS = 36;
const VELOCIDADES = [1, 1.5, 2];
const tempo = (s: number) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "0:00");

// Onda do áudio: lê o som e guarda a altura de cada barrinha (de 0 a 1). Se não der para ler, usa uma onda genérica.
async function lerOnda(src: string): Promise<{ picos: number[]; duracao: number | null }> {
  try {
    const dados = await fetch(src).then((r) => r.arrayBuffer());
    const contexto = new AudioContext();
    const som = await contexto.decodeAudioData(dados);
    contexto.close().catch(() => {});
    const canal = som.getChannelData(0);
    const passo = Math.floor(canal.length / BARRAS) || 1;
    const picos = Array.from({ length: BARRAS }, (_, i) => {
      let soma = 0;
      for (let j = i * passo; j < Math.min((i + 1) * passo, canal.length); j++) soma += canal[j] * canal[j];
      return Math.sqrt(soma / passo);
    });
    const maior = Math.max(...picos, 0.0001);
    return { picos: picos.map((p) => Math.max(0.12, p / maior)), duracao: som.duration };
  } catch {
    return { picos: Array.from({ length: BARRAS }, (_, i) => 0.3 + 0.5 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6))), duracao: null };
  }
}

// Player no estilo do WhatsApp: play redondo, onda que se pinta enquanto toca, tempo e velocidade (1x, 1,5x, 2x).
// tom "azul" = dentro do balão azul (mensagem da loja); "claro" = balão branco (cliente) ou prévia antes de enviar.
export default function PlayerAudio({ src, tom, duracaoConhecida }: { src: string; tom: "azul" | "claro"; duracaoConhecida?: number }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [tocando, setTocando] = useState(false);
  const [atual, setAtual] = useState(0);
  const [duracao, setDuracao] = useState(duracaoConhecida ?? 0);
  const [velocidade, setVelocidade] = useState(1);
  const [onda, setOnda] = useState<number[] | null>(null);

  useEffect(() => {
    let ativo = true;
    lerOnda(src).then(({ picos, duracao: lida }) => {
      if (!ativo) return;
      setOnda(picos);
      // Gravação do navegador às vezes não informa a duração: usa a que veio da leitura do som.
      if (lida) setDuracao((d) => (d && Number.isFinite(d) ? d : lida));
    });
    return () => {
      ativo = false;
    };
  }, [src]);

  function tocar() {
    const a = audio.current;
    if (!a) return;
    if (a.paused) a.play().catch(() => {});
    else a.pause();
  }

  function mudarVelocidade() {
    const proxima = VELOCIDADES[(VELOCIDADES.indexOf(velocidade) + 1) % VELOCIDADES.length];
    setVelocidade(proxima);
    if (audio.current) audio.current.playbackRate = proxima;
  }

  // Clicar na onda pula para aquele ponto do áudio.
  function pular(e: React.MouseEvent<HTMLButtonElement>) {
    const a = audio.current;
    if (!a || !duracao) return;
    const caixa = e.currentTarget.getBoundingClientRect();
    a.currentTime = Math.min(duracao, Math.max(0, ((e.clientX - caixa.left) / caixa.width) * duracao));
  }

  const progresso = duracao ? atual / duracao : 0;
  const azul = tom === "azul";
  return (
    <span className="flex w-64 max-w-full items-center gap-2.5 py-0.5">
      <audio
        ref={audio}
        src={src}
        preload="metadata"
        onPlay={() => setTocando(true)}
        onPause={() => setTocando(false)}
        onEnded={() => { setTocando(false); setAtual(0); }}
        onTimeUpdate={(e) => setAtual(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => Number.isFinite(e.currentTarget.duration) && setDuracao(e.currentTarget.duration)}
        onDurationChange={(e) => Number.isFinite(e.currentTarget.duration) && setDuracao(e.currentTarget.duration)}
      />
      <button
        type="button"
        onClick={tocar}
        aria-label={tocando ? "Pausar áudio" : "Ouvir áudio"}
        className={`flex size-[34px] shrink-0 items-center justify-center rounded-full ${azul ? "bg-[#ffffff] text-[#1f5aa6]" : "bg-azul text-white"}`}
      >
        {tocando ? (
          <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden><rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" /><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" /></svg>
        ) : (
          <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10-6.5a1 1 0 0 0 0-1.7l-10-6.6A1 1 0 0 0 8 5.5z" fill="currentColor" /></svg>
        )}
      </button>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <button type="button" onClick={pular} aria-label="Escolher o ponto do áudio" className="flex h-6 w-full items-center gap-[2px]">
          {(onda ?? Array(BARRAS).fill(0.15)).map((altura, i) => {
            const tocada = (i + 0.5) / BARRAS <= progresso;
            const cor = azul ? (tocada ? "bg-[#ffffff]" : "bg-white/40") : tocada ? "bg-azul" : "bg-[#b8c4d4]";
            return <span key={i} className={`min-w-[2px] flex-1 rounded-full ${cor}`} style={{ height: `${Math.round(altura * 22) + 2}px` }} />;
          })}
        </button>
        <span className={`flex justify-between text-[11px] leading-none ${azul ? "text-white/80" : "text-cinza"}`}>
          <span>{tempo(tocando || atual ? atual : duracao)}</span>
          <button type="button" onClick={mudarVelocidade} className={`rounded-full px-1.5 font-bold ${azul ? "bg-white/20" : "bg-[#eef1f5]"}`} aria-label="Mudar a velocidade">
            {String(velocidade).replace(".", ",")}x
          </button>
        </span>
      </span>
    </span>
  );
}

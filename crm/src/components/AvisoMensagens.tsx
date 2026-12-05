"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { prepararTempoReal, supabaseNavegador } from "@/lib/supabase/navegador";
import { ligarAvisosNoAparelho } from "@/lib/push";

export const EVENTO_NOVA_MENSAGEM = "crm:nova-mensagem";

// Barulhinho curto de duas notas, feito pelo navegador (sem arquivo de áudio).
function tocarAviso() {
  try {
    const audio = new AudioContext();
    [880, 1175].forEach((freq, i) => {
      const nota = audio.createOscillator();
      const volume = audio.createGain();
      nota.frequency.value = freq;
      volume.gain.setValueAtTime(0.15, audio.currentTime + i * 0.15);
      volume.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + i * 0.15 + 0.3);
      nota.connect(volume).connect(audio.destination);
      nota.start(audio.currentTime + i * 0.15);
      nota.stop(audio.currentTime + i * 0.15 + 0.3);
    });
  } catch {
    // navegador sem som liberado: segue só com a notificação
  }
}

// Fica ligado em todas as telas do CRM: quando chega mensagem de cliente, toca o aviso,
// mostra a notificação do computador (se ativada) e o contador "(2)" no título da aba.
export default function AvisoMensagens() {
  const router = useRouter();

  // Notificações já liberadas: garante que este aparelho recebe os avisos com o CRM fechado.
  useEffect(() => {
    ligarAvisosNoAparelho();
  }, []);

  useEffect(() => {
    let naoLidas = 0;
    const tituloSemContador = () => document.title.replace(/^\(\d+\)\s*/, "");
    const atualizarTitulo = () => {
      document.title = naoLidas ? `(${naoLidas}) ${tituloSemContador()}` : tituloSemContador();
    };
    const aoVoltar = () => {
      if (document.visibilityState === "visible") {
        naoLidas = 0;
        atualizarTitulo();
      }
    };
    document.addEventListener("visibilitychange", aoVoltar);

    const supabase = supabaseNavegador();
    let canal: ReturnType<typeof supabase.channel> | null = null;
    let ativo = true;
    // Só liga depois de passar o login para a conexão ao vivo (senão o banco não entrega nada).
    prepararTempoReal(supabase).then(() => {
      if (!ativo) return;
      canal = supabase
      .channel("mensagens-recebidas")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "mensagens", filter: "direcao=eq.entrada" }, ({ new: m }) => {
        // Histórico importado na coexistência já chega lido: não toca som nem avisa (seriam centenas de uma vez).
        if (m.lida_em) return;
        window.dispatchEvent(new CustomEvent(EVENTO_NOVA_MENSAGEM, { detail: m }));
        tocarAviso();
        if (document.visibilityState !== "visible") {
          naoLidas += 1;
          atualizarTitulo();
        }
        if ("Notification" in window && Notification.permission === "granted" && document.visibilityState !== "visible") {
          const aviso = new Notification("Nova mensagem de lead", { body: String(m.texto ?? "").slice(0, 120), tag: String(m.contato_id) });
          aviso.onclick = () => {
            window.focus();
            router.push(`/conversas?contato=${m.contato_id}`);
            aviso.close();
          };
        }
      })
      .subscribe();
    });

    return () => {
      ativo = false;
      document.removeEventListener("visibilitychange", aoVoltar);
      if (canal) supabase.removeChannel(canal);
    };
  }, [router]);

  return null;
}

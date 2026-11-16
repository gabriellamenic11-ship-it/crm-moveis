"use client";

import { useState, useSyncExternalStore } from "react";
import { ligarAvisosNoAparelho } from "@/lib/push";

type Estado = NotificationPermission | "sem-suporte";

const lerPermissao = (): Estado => ("Notification" in window ? Notification.permission : "sem-suporte");
const nada = () => () => {};

// Cartão para ligar as notificações do computador. Some quando já estão ativadas.
export default function AtivarNotificacoes() {
  // No servidor não existe "Notification": finge "granted" para não mostrar o cartão antes da hora.
  const inicial = useSyncExternalStore(nada, lerPermissao, () => "granted" as Estado);
  const [escolhida, setEscolhida] = useState<Estado | null>(null);
  const permissao = escolhida ?? inicial;

  if (permissao === "granted" || permissao === "sem-suporte") return null;

  return (
    <div className="flex gap-3 rounded-xl border border-linha bg-azul-claro p-4">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white text-azul" aria-hidden>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0" /></svg>
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="text-sm font-bold text-marinho">Ativar notificação de leads</p>
        {permissao === "denied" ? (
          <p className="text-xs leading-5 text-cinza">As notificações estão bloqueadas neste navegador. Clique no cadeado ao lado do endereço do site e libere “Notificações”.</p>
        ) : (
          <>
            <p className="text-xs leading-5 text-cinza">Assim você sabe que chegou mensagem mesmo com o CRM em outra aba ou fechado.</p>
            <button
              type="button"
              onClick={async () => {
                const resposta = await Notification.requestPermission();
                setEscolhida(resposta);
                if (resposta === "granted") ligarAvisosNoAparelho();
              }}
              className="mt-1 self-start rounded-lg bg-azul px-3.5 py-1.5 text-xs font-semibold text-white"
            >
              Ativar
            </button>
          </>
        )}
      </div>
    </div>
  );
}

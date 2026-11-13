import { ABAS } from "@/lib/abas";

// Tela aprovada no Paper que ainda não foi construída: mostra em qual etapa do plano ela chega.
export default function EmBreve({ rota }: { rota: (typeof ABAS)[number]["rota"] }) {
  const info = ABAS.find((a) => a.rota === rota)!;
  return (
    <div className="flex flex-1 flex-col gap-2 px-8 py-7">
      <h1 className="text-[28px] font-bold tracking-tight">{info.nome}</h1>
      <p className="text-sm text-cinza">
        Esta tela já foi aprovada no Paper e será construída na <strong>etapa {info.etapa}</strong> do plano.
      </p>
    </div>
  );
}

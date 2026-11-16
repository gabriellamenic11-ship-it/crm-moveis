"use client";

// Peças visuais da Assistente IA (no padrão azul e branco do Lumi).

export type Horario = Record<string, [string, string]>;
const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

export function Interruptor({ ligado, aoMudar, rotulo, desligado = false }: { ligado: boolean; aoMudar: (v: boolean) => void; rotulo: string; desligado?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={ligado}
      aria-label={rotulo}
      disabled={desligado}
      onClick={() => aoMudar(!ligado)}
      className={`flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition disabled:opacity-50 ${ligado ? "bg-azul" : "bg-[#c7d0dc]"}`}
    >
      <span className={`size-5 rounded-full bg-white shadow transition ${ligado ? "translate-x-5" : ""}`} />
    </button>
  );
}

// Linha com título, explicação e um controle à direita (interruptor, número…).
export function Linha({ titulo, texto, children }: { titulo: string; texto?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
      <div className="flex min-w-[min(100%,260px)] flex-1 flex-col gap-0.5">
        <p className="text-sm font-bold">{titulo}</p>
        {texto && <p className="max-w-xl text-[13px] text-cinza">{texto}</p>}
      </div>
      {children}
    </div>
  );
}

export function Caixa({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`flex flex-col divide-y divide-linha rounded-[14px] border border-linha bg-white ${className}`}>{children}</div>;
}

// Cabeçalho de cada seção do menu interno.
export function Titulo({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <div className="flex flex-col gap-1">
      <h2 className="text-xl font-bold tracking-tight">{titulo}</h2>
      <p className="max-w-2xl text-[13px] text-cinza">{texto}</p>
    </div>
  );
}

// Lista "Como ele faz" à direita das seções.
export function ListaCuidados({ titulo, itens }: { titulo: string; itens: string[] }) {
  return (
    <aside className="flex min-w-[min(100%,260px)] flex-1 flex-col gap-3 rounded-[14px] border border-linha bg-azul-claro/40 p-5">
      <p className="text-[11px] font-bold uppercase tracking-widest text-cinza">{titulo}</p>
      <ul className="flex flex-col gap-2.5 text-[13px]">
        {itens.map((i) => (
          <li key={i} className="flex gap-2"><span className="text-ganho" aria-hidden>✓</span>{i}</li>
        ))}
      </ul>
    </aside>
  );
}

export function Numero({ valor, aoMudar, min, max, unidade, rotulo, desligado = false }: { valor: number; aoMudar: (v: number) => void; min: number; max: number; unidade?: string; rotulo: string; desligado?: boolean }) {
  return (
    <label className="flex items-center gap-2 text-[13px] text-cinza">
      <input
        type="number"
        aria-label={rotulo}
        min={min}
        max={max}
        value={valor}
        disabled={desligado}
        onChange={(e) => aoMudar(Math.min(max, Math.max(min, Number(e.target.value) || 0)))}
        className="h-10 w-20 rounded-lg border border-linha px-3 text-sm text-texto outline-azul"
      />
      {unidade}
    </label>
  );
}

export function Horarios({ valor, aoMudar, desligado = false }: { valor: Horario; aoMudar: (h: Horario) => void; desligado?: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      {DIAS.map((dia, i) => {
        const aberto = !!valor[i];
        const trocar = (novo: [string, string] | null) => {
          const copia = { ...valor };
          if (novo) copia[i] = novo;
          else delete copia[i];
          aoMudar(copia);
        };
        return (
          <div key={dia} className="flex flex-wrap items-center gap-3 text-[13px]">
            <label className="flex w-28 items-center gap-2 font-semibold">
              <input type="checkbox" checked={aberto} disabled={desligado} onChange={(e) => trocar(e.target.checked ? ["09:00", "18:00"] : null)} />
              {dia}
            </label>
            {aberto ? (
              <span className="flex items-center gap-2">
                <input type="time" aria-label={`${dia}: começa`} value={valor[i][0]} disabled={desligado} onChange={(e) => trocar([e.target.value, valor[i][1]])} className="h-9 rounded-lg border border-linha px-2" />
                às
                <input type="time" aria-label={`${dia}: termina`} value={valor[i][1]} disabled={desligado} onChange={(e) => trocar([valor[i][0], e.target.value])} className="h-9 rounded-lg border border-linha px-2" />
              </span>
            ) : (
              <span className="text-cinza">Fechado</span>
            )}
          </div>
        );
      })}
    </div>
  );
}

export const horarioValido = (h: Horario) => Object.values(h).every(([a, b]) => a && b && a < b);

const campo = "rounded-lg border border-linha px-3 text-sm font-normal outline-azul disabled:bg-fundo";
export function CampoTexto({ rotulo, valor, aoMudar, dica, obrigatorio = false, faltando = false, linhas, max = 500, placeholder, desligado = false }: {
  rotulo: string; valor: string; aoMudar: (v: string) => void; dica?: string; obrigatorio?: boolean; faltando?: boolean;
  linhas?: number; max?: number; placeholder?: string; desligado?: boolean;
}) {
  const borda = faltando ? "border-perdido" : "";
  return (
    <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
      <span>{rotulo}{obrigatorio && <span className="text-perdido"> *</span>}</span>
      {linhas ? (
        <textarea rows={linhas} maxLength={max} value={valor} placeholder={placeholder} disabled={desligado} onChange={(e) => aoMudar(e.target.value)} className={`${campo} ${borda} py-2`} />
      ) : (
        <input maxLength={max} value={valor} placeholder={placeholder} disabled={desligado} onChange={(e) => aoMudar(e.target.value)} className={`${campo} ${borda} h-10`} />
      )}
      {dica && <span className="text-xs font-normal text-cinza">{dica}</span>}
    </label>
  );
}

export function Escolha<T extends string>({ rotulo, valor, opcoes, aoMudar, desligado = false, escondido = false }: { rotulo: string; valor: T; opcoes: { valor: T; texto: string }[]; aoMudar: (v: T) => void; desligado?: boolean; escondido?: boolean }) {
  return (
    <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
      <span className={escondido ? "sr-only" : ""}>{rotulo}</span>
      <select value={valor} disabled={desligado} onChange={(e) => aoMudar(e.target.value as T)} className={`${campo} h-10 bg-white`}>
        {opcoes.map((o) => <option key={o.valor} value={o.valor}>{o.texto}</option>)}
      </select>
    </label>
  );
}

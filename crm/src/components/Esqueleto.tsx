// "Esqueleto" cinza mostrado na hora em que se troca de aba, enquanto os dados chegam do banco.
export default function Esqueleto() {
  return (
    <div className="flex animate-pulse flex-col gap-5 px-4 md:px-8 py-5 md:py-7" aria-busy="true" aria-label="Carregando">
      <div className="h-8 w-56 rounded-lg bg-linha" />
      <div className="flex gap-3">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="flex min-w-44 flex-1 flex-col gap-2.5">
            <div className="h-4 w-3/4 rounded bg-linha" />
            <div className="h-24 rounded-xl bg-linha/70" />
            <div className="h-24 rounded-xl bg-linha/50" />
          </div>
        ))}
      </div>
    </div>
  );
}

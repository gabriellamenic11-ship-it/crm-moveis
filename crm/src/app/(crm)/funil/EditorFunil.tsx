"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BotaoPrincipal, Erro } from "@/components/Campo";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import SeletorCor from "@/components/SeletorCor";
import { CORES_FASE, corDaFase, estiloDaCor, type CorTag, type Fase, type Tag } from "@/lib/tipos";

type FaseEditavel = Fase & { nova?: boolean };

const GRUPOS = { andamento: "Andamento", origem: "Origem (de onde o lead veio)", agencia: "Agência (quem trouxe o lead)" } as const;


type Props = { fasesIniciais: Fase[]; tagsIniciais: Tag[]; lojaId: string; podeEditar: boolean };

export default function EditorFunil({ fasesIniciais, tagsIniciais, lojaId, podeEditar }: Props) {
  const router = useRouter();
  const [fases, setFases] = useState<FaseEditavel[]>(fasesIniciais);
  const [salvas, setSalvas] = useState<FaseEditavel[]>(fasesIniciais); // como estava no último "Salvar"
  const [removidas, setRemovidas] = useState<FaseEditavel[]>([]);
  const [tags, setTags] = useState(tagsIniciais);
  const [corNova, setCorNova] = useState<CorTag>("azul"); // cor da próxima tag criada
  const [mudandoCor, setMudandoCor] = useState<string | null>(null); // id da tag com as cores abertas
  const [corDaEtapa, setCorDaEtapa] = useState<string | null>(null); // id da etapa com as cores abertas
  const salvarCor = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [erroTag, setErroTag] = useState<{ grupo: Tag["grupo"]; texto: string } | null>(null); // aparece logo abaixo do "Criar"
  const [aviso, setAviso] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const abertas = fases.filter((f) => f.tipo === "aberta");
  const fixas = fases.filter((f) => f.tipo !== "aberta"); // Vendido e Perdido ficam sempre no fim
  const temMudanca = removidas.length > 0 || JSON.stringify(fases) !== JSON.stringify(salvas);

  // Volta as etapas para como estavam no último "Salvar alterações" (as tags são salvas na hora e não entram aqui).
  function desfazer() {
    setFases(salvas);
    setRemovidas([]);
    setErro(null);
    setAviso("Alterações desfeitas: as etapas voltaram a ficar como estavam.");
  }

  function mudar(id: string, campo: Partial<FaseEditavel>) {
    setFases((lista) => lista.map((f) => (f.id === id ? { ...f, ...campo } : f)));
    setAviso(null);
  }

  // Move uma etapa aberta para cima/baixo, sem passar de Vendido e Perdido.
  function mover(indice: number, direcao: -1 | 1) {
    const nova = [...abertas];
    [nova[indice], nova[indice + direcao]] = [nova[indice + direcao], nova[indice]];
    setFases([...nova, ...fixas]);
    setAviso(null);
  }

  function adicionar() {
    const nova: FaseEditavel = { id: crypto.randomUUID(), nome: "Nova etapa", alertaDias: 3, tipo: "aberta", nova: true };
    setFases([...abertas, nova, ...fixas]);
    setAviso(null);
  }

  function remover(f: FaseEditavel) {
    setFases((lista) => lista.filter((x) => x.id !== f.id));
    if (!f.nova) setRemovidas((lista) => [...lista, f]);
    setAviso(null);
  }

  async function salvar() {
    if (fases.some((f) => !f.nome.trim() || f.nome.trim().length > 60)) return setErro("Toda etapa precisa de um nome (até 60 letras).");
    if (fases.some((f) => f.alertaDias != null && (f.alertaDias < 1 || f.alertaDias > 365))) {
      return setErro("O alerta de parado deve ser de 1 a 365 dias, ou vazio para não ter alerta.");
    }
    setSalvando(true);
    setErro(null);
    const supabase = supabaseNavegador();

    for (const f of removidas) {
      const { error } = await supabase.from("fases").delete().eq("id", f.id);
      if (error) {
        setSalvando(false);
        return setErro(
          error.code === "23503"
            ? `A etapa "${f.nome}" ainda tem negócios. Mova esses negócios para outra etapa antes de apagá-la.`
            : `Não foi possível apagar a etapa "${f.nome}". Tente de novo.`,
        );
      }
    }
    setRemovidas([]);

    const ordenadas = [...abertas, ...fixas];
    for (const [i, f] of ordenadas.entries()) {
      const dados = { nome: f.nome.trim(), ordem: i + 1, alerta_dias: f.alertaDias, cor: f.cor ?? null };
      const { error } = f.nova
        ? await supabase.from("fases").insert({ ...dados, id: f.id, loja_id: lojaId, tipo: "aberta" })
        : await supabase.from("fases").update(dados).eq("id", f.id);
      if (error) {
        setSalvando(false);
        return setErro(`Não foi possível salvar a etapa "${f.nome}". Tente de novo.`);
      }
    }
    const salvasAgora = ordenadas.map((f) => ({ ...f, nova: false }));
    setFases(salvasAgora);
    setSalvas(salvasAgora);
    setSalvando(false);
    setAviso("Alterações salvas.");
    router.refresh();
  }

  async function criarTag(grupo: Tag["grupo"], form: FormData) {
    const nome = String(form.get("nome")).trim();
    const falhou = (texto: string) => setErroTag({ grupo, texto });
    if (!nome) return falhou("Digite o nome da tag.");
    if (tags.some((t) => t.grupo === grupo && t.nome.toLowerCase() === nome.toLowerCase())) return falhou(`A tag "${nome}" já existe.`);
    const { data, error } = await supabaseNavegador().from("tags").insert({ loja_id: lojaId, grupo, nome, ...(grupo === "andamento" ? { cor: corNova } : {}) }).select("id, grupo, nome, cor").single();
    if (error) {
      return falhou(
        error.code === "23505" ? `A tag "${nome}" já existe.`
        : error.code === "42501" ? "Você não tem permissão para criar tags. Peça ao dono da loja."
        : error.code === "23514" ? "Nome ou cor inválidos. Use até 100 letras e escolha a cor de novo."
        : "Não foi possível criar a tag. Confira sua internet e tente de novo.",
      );
    }
    setTags((lista) => [...lista, data as Tag]);
    setErroTag(null);
  }

  // Muda a cor na tela na hora; salva no banco quando a pessoa para de mexer na paleta (evita salvar a cada arrasto).
  function mudarCor(t: Tag, cor: CorTag) {
    setTags((lista) => lista.map((x) => (x.id === t.id ? { ...x, cor } : x)));
    if (salvarCor.current) clearTimeout(salvarCor.current);
    salvarCor.current = setTimeout(async () => {
      const { error } = await supabaseNavegador().from("tags").update({ cor }).eq("id", t.id);
      if (error) setErro("Não foi possível mudar a cor. Tente de novo.");
    }, 500);
  }

  async function apagarTag(t: Tag) {
    if (!confirm(`Apagar a tag "${t.nome}"? Os negócios que já usam essa tag continuam mostrando o nome dela.`)) return;
    const { error } = await supabaseNavegador().from("tags").delete().eq("id", t.id);
    if (error) return setErro("Não foi possível apagar a tag. Tente de novo.");
    setTags((lista) => lista.filter((x) => x.id !== t.id));
  }

  const linhaFase = (f: FaseEditavel, indiceAberta: number | null) => (
    <li key={f.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-linha bg-white p-3">
      <div className="flex w-14 shrink-0 gap-1">
        {indiceAberta != null && (
          <>
            <button type="button" onClick={() => mover(indiceAberta, -1)} disabled={indiceAberta === 0} aria-label={`Subir ${f.nome}`}
              className="size-6 rounded border border-linha text-xs disabled:opacity-30">↑</button>
            <button type="button" onClick={() => mover(indiceAberta, 1)} disabled={indiceAberta === abertas.length - 1} aria-label={`Descer ${f.nome}`}
              className="size-6 rounded border border-linha text-xs disabled:opacity-30">↓</button>
          </>
        )}
      </div>
      {podeEditar ? (
        <button
          type="button"
          onClick={() => setCorDaEtapa(corDaEtapa === f.id ? null : f.id)}
          title="Mudar a cor"
          aria-label={`Mudar a cor de "${f.nome}"`}
          aria-expanded={corDaEtapa === f.id}
          className="size-5 shrink-0 rounded ring-offset-1 hover:ring-2 hover:ring-linha"
          style={{ backgroundColor: corDaFase(f, indiceAberta ?? 0) }}
        />
      ) : (
        <span className="size-3.5 shrink-0 rounded" style={{ backgroundColor: corDaFase(f, indiceAberta ?? 0) }} aria-hidden />
      )}
      <input
        value={f.nome}
        onChange={(e) => mudar(f.id, { nome: e.target.value })}
        aria-label="Nome da etapa"
        maxLength={60}
        className="min-w-0 flex-1 rounded-md border border-transparent px-2 py-1 text-sm font-semibold hover:border-linha focus:border-azul focus:outline-none"
      />
      <label className="flex w-44 shrink-0 items-center gap-1.5 text-[13px] text-cinza">
        após
        <input
          type="number"
          min={1}
          max={365}
          value={f.alertaDias ?? ""}
          placeholder="—"
          onChange={(e) => mudar(f.id, { alertaDias: e.target.value ? Number(e.target.value) : null })}
          aria-label={`Dias até "${f.nome}" ficar parado`}
          className="w-14 rounded-md border border-linha px-2 py-1 text-sm text-texto"
        />
        dias
      </label>
      <div className="w-16 shrink-0 text-right">
        {f.tipo === "aberta" && (
          <button type="button" onClick={() => remover(f)} className="text-xs font-semibold text-perdido hover:underline">Apagar</button>
        )}
      </div>
      {corDaEtapa === f.id && (
        // Cores da etapa: muda na tela na hora e vale depois de "Salvar alterações", junto com o resto do funil.
        <div role="radiogroup" aria-label={`Cor de "${f.nome}"`} className="flex w-full flex-wrap items-center gap-1.5 pl-[68px]">
          {CORES_FASE.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={corDaFase(f, indiceAberta ?? 0) === c}
              aria-label={c}
              onClick={() => { mudar(f.id, { cor: c }); setCorDaEtapa(null); }}
              className={`size-6 rounded ${corDaFase(f, indiceAberta ?? 0) === c ? "ring-2 ring-texto ring-offset-1" : ""}`}
              style={{ backgroundColor: c }}
            />
          ))}
          <label title="Escolher outra cor" className="relative size-6 cursor-pointer overflow-hidden rounded" style={{ background: "conic-gradient(red, yellow, lime, cyan, blue, magenta, red)" }}>
            <input type="color" value={corDaFase(f, indiceAberta ?? 0)} onChange={(e) => mudar(f.id, { cor: e.target.value.toLowerCase() })} aria-label="Outra cor" className="absolute inset-0 cursor-pointer opacity-0" />
          </label>
          {f.cor && (
            <button type="button" onClick={() => { mudar(f.id, { cor: null }); setCorDaEtapa(null); }} className="ml-1 text-xs font-semibold text-cinza hover:underline">Cor automática</button>
          )}
        </div>
      )}
    </li>
  );

  return (
    // Sem permissão (o dono desligou "editar funil" para vendedores), tudo aparece só para consulta.
    <fieldset disabled={!podeEditar} className="flex min-w-0 flex-col gap-5 px-4 md:px-8 py-5 md:py-7">
      {!podeEditar && (
        <p className="rounded-lg bg-azul-claro px-3 py-2 text-[13px] text-marinho">Só o dono da loja pode mudar as etapas e as tags do funil. Você pode consultar.</p>
      )}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <p className="text-xs font-semibold uppercase tracking-widest text-cinza">Configuração da loja</p>
          <h1 className="text-[28px] font-bold tracking-tight">Funil</h1>
        </div>
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={desfazer}
            disabled={salvando || !temMudanca}
            className="h-11 rounded-lg border border-linha bg-white px-4 text-sm font-semibold text-texto disabled:opacity-50"
          >
            Desfazer alterações
          </button>
          <BotaoPrincipal onClick={salvar} disabled={salvando || !temMudanca}>{salvando ? "Salvando…" : "Salvar alterações"}</BotaoPrincipal>
        </div>
      </header>

      <Erro texto={erro} />
      {aviso && <p role="status" className="rounded-lg bg-ganho-claro px-3 py-2 text-[13px] font-semibold text-ganho">{aviso}</p>}

      <div className="flex flex-wrap items-start gap-4">
        <section className="flex min-w-[min(100%,560px)] flex-[1.5] flex-col gap-3 rounded-xl border border-linha bg-white p-6">
          <div className="flex items-baseline justify-between">
            <h2 className="text-base font-bold">Etapas do funil</h2>
            <p className="text-xs text-cinza">Alerta de parado: dias sem resposta do cliente (vazio = sem alerta)</p>
          </div>
          <ol className="flex flex-col gap-2">
            {abertas.map((f, i) => linhaFase(f, i))}
            {fixas.map((f) => linhaFase(f, null))}
          </ol>
          <button type="button" onClick={adicionar} className="h-11 rounded-lg border border-dashed border-[#c7d0dc] text-[13px] font-semibold text-azul">
            + Adicionar etapa
          </button>
          <p className={`text-xs ${temMudanca ? "font-semibold text-alerta" : "text-cinza"}`}>
            {temMudanca
              ? "Você tem mudanças não salvas: clique em “Salvar alterações” ou em “Desfazer alterações”."
              : "As mudanças nas etapas só valem depois de clicar em “Salvar alterações”."}
          </p>
        </section>

        <section className="flex min-w-[min(100%,320px)] flex-1 flex-col gap-5 rounded-xl border border-linha bg-white p-6">
          <div>
            <h2 className="text-base font-bold">Tags da loja</h2>
            <p className="text-[13px] text-cinza">Criadas e apagadas na hora. Clique no nome de uma tag para mudar a cor. A data de entrada é colocada sozinha em cada lead.</p>
          </div>
          {(Object.keys(GRUPOS) as Tag["grupo"][]).map((grupo) => (
            <div key={grupo} className="flex flex-col gap-2">
              <h3 className="text-[11px] font-bold uppercase tracking-widest text-cinza">{GRUPOS[grupo]}</h3>
              <ul className="flex flex-wrap gap-1.5">
                {tags.filter((t) => t.grupo === grupo).map((t) => (
                  <li
                    key={t.id}
                    className={`flex items-center gap-1 rounded-full py-1 pr-1.5 pl-3 text-xs font-semibold ${grupo === "andamento" ? estiloDaCor(t.cor).className : "bg-[#f1f3f6]"}`}
                    style={grupo === "andamento" ? estiloDaCor(t.cor).style : undefined}
                  >
                    {grupo === "andamento" ? (
                      <button type="button" onClick={() => setMudandoCor(mudandoCor === t.id ? null : t.id)} title="Mudar a cor" className="hover:underline">{t.nome}</button>
                    ) : (
                      t.nome
                    )}
                    <button type="button" onClick={() => apagarTag(t)} aria-label={`Apagar tag ${t.nome}`} className="rounded-full px-1 text-cinza hover:text-perdido">×</button>
                  </li>
                ))}
              </ul>
              {grupo === "andamento" && mudandoCor && tags.some((t) => t.id === mudandoCor) && (
                <div className="flex flex-col gap-1.5 rounded-lg bg-fundo p-2.5">
                  <p className="text-xs text-cinza">Cor da tag <strong className="text-texto">{tags.find((t) => t.id === mudandoCor)?.nome}</strong>:</p>
                  <SeletorCor valor={tags.find((t) => t.id === mudandoCor)!.cor} aoMudar={(cor) => mudarCor(tags.find((t) => t.id === mudandoCor)!, cor)} />
                </div>
              )}
              {grupo === "andamento" && (
                <div className="flex items-center gap-2 text-xs text-cinza">Cor da nova tag: <SeletorCor valor={corNova} aoMudar={setCorNova} /></div>
              )}
              <form action={(form) => criarTag(grupo, form)} className="flex gap-2">
                <input name="nome" maxLength={100} placeholder="Nova tag…" aria-label={`Nova tag de ${GRUPOS[grupo]}`}
                  className="h-9 min-w-0 flex-1 rounded-lg border border-linha px-3 text-[13px]" />
                <button className="h-9 rounded-lg bg-azul px-3 text-xs font-semibold text-white">Criar</button>
              </form>
              {erroTag?.grupo === grupo && <p role="alert" className="text-xs font-semibold text-perdido">{erroTag.texto}</p>}
            </div>
          ))}
        </section>
      </div>
    </fieldset>
  );
}

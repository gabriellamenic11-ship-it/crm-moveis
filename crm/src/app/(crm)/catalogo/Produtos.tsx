"use client";

import { useEffect, useMemo, useState } from "react";
import FotoProduto from "@/components/FotoProduto";
import Campo, { BotaoPrincipal, CampoValor, Erro } from "@/components/Campo";
import Gaveta from "@/components/Gaveta";
import SeletorCategoria from "@/components/SeletorCategoria";
import { formatarReal, lerValor, valorParaCampo } from "@/lib/regras";
import { reduzirFoto } from "@/lib/fotos";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { AMBIENTES, type Categoria, type TipoProduto } from "@/lib/tipos";

export type Produto = {
  id: string;
  nome: string;
  descricao: string;
  acabamento: string;
  cor: string;
  fornecedor: string; // só para a equipe (não vai para o cliente)
  sku: string; // "" = sem SKU
  categoriaId: string;
  tipoId: string;
  ambiente: string;
  estoque: number;
  preco: number;
  foto: string; // caminho no Storage ("" = sem foto)
};

const PASTA_FOTOS = "fotos-produtos";
const MAX_FOTO = 5 * 1024 * 1024;
const TIPOS_FOTO = ["image/jpeg", "image/png", "image/webp"];

export const ESTOQUE_BAIXO = 2; // até 2 unidades aparece em laranja

type Comum = {
  lojaId: string;
  admin: boolean; // vendedor só vê; dono e gerente cadastram
  categorias: Categoria[];
  tipos: TipoProduto[];
  nomeCategoria: (categoriaId: string, tipoId: string) => string;
  aoCriarCategoria: (c: Categoria) => void;
  aoCriarTipo: (t: TipoProduto) => void;
  aoExcluirCategoria: (id: string) => void;
  aoExcluirTipo: (id: string) => void;
};

function FormProduto({ produto, ambientes, fornecedores, aoSalvar, aoApagar, aoFechar, ...comum }: Comum & {
  produto: Produto | null; // null = novo
  ambientes: string[];
  fornecedores: string[];
  aoSalvar: (p: Produto) => void;
  aoApagar: (id: string) => void;
  aoFechar: () => void;
}) {
  const [categoriaId, setCategoriaId] = useState(produto?.categoriaId ?? "");
  const [tipoId, setTipoId] = useState(produto?.tipoId ?? "");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [foto, setFoto] = useState(produto?.foto ?? ""); // caminho salvo ("" = sem foto)
  const [novaFoto, setNovaFoto] = useState<File | null>(null);
  // Prévia da foto escolhida antes de salvar; libera a memória quando troca ou fecha.
  const previa = useMemo(() => (novaFoto ? URL.createObjectURL(novaFoto) : null), [novaFoto]);
  useEffect(() => () => { if (previa) URL.revokeObjectURL(previa); }, [previa]);

  async function escolherFoto(escolhida: File | undefined) {
    setErro(null);
    if (!escolhida) return;
    if (!TIPOS_FOTO.includes(escolhida.type)) return setErro("A foto precisa ser JPG, PNG ou WEBP.");
    const f = await reduzirFoto(escolhida); // foto grande é diminuída aqui mesmo, com boa qualidade
    if (f.size > MAX_FOTO) return setErro("Não foi possível diminuir essa foto para 5 MB. Tente outra.");
    setNovaFoto(f);
  }

  async function salvar(form: FormData) {
    const preco = lerValor(String(form.get("preco")));
    const estoque = Number(form.get("estoque") || 0);
    if (preco == null || Number.isNaN(preco)) return setErro("Preço inválido: use números, por exemplo 1.500,90.");
    if (!Number.isInteger(estoque) || estoque < 0) return setErro("Estoque inválido: use um número inteiro.");
    const texto = (campo: string) => String(form.get(campo) ?? "").trim();
    const dados = {
      nome: texto("nome"),
      sku: texto("sku").toUpperCase() || null,
      descricao: texto("descricao"),
      acabamento: texto("acabamento") || null,
      cor: texto("cor") || null,
      fornecedor: texto("fornecedor") || null,
      categoria_id: comum.categorias.some((c) => c.id === categoriaId) ? categoriaId : null,
      tipo_id: comum.tipos.some((t) => t.id === tipoId) ? tipoId : null,
      ambiente: texto("ambiente") || null,
      estoque,
      preco,
    };
    setEnviando(true);
    setErro(null);
    const supabase = supabaseNavegador();
    const id = produto?.id ?? crypto.randomUUID();

    // Foto nova: envia antes e guarda o caminho; se o produto não salvar, apaga a foto enviada.
    let caminhoFoto = foto;
    if (novaFoto) {
      caminhoFoto = `${comum.lojaId}/${id}-${Date.now()}.${novaFoto.type.split("/")[1]}`;
      const envio = await supabase.storage.from(PASTA_FOTOS).upload(caminhoFoto, novaFoto, { contentType: novaFoto.type });
      if (envio.error) {
        setEnviando(false);
        return setErro("Não foi possível enviar a foto. Tente de novo.");
      }
    }
    const comFoto = { ...dados, foto: caminhoFoto || null };
    const resposta = produto
      ? await supabase.from("produtos").update(comFoto).eq("id", id).select("id").single()
      : await supabase.from("produtos").insert({ ...comFoto, id, loja_id: comum.lojaId }).select("id").single();
    setEnviando(false);
    if (resposta.error) {
      if (novaFoto) await supabase.storage.from(PASTA_FOTOS).remove([caminhoFoto]);
      return setErro(resposta.error.code === "23505" ? "Já existe um produto com esse SKU." : "Não foi possível salvar o produto. Tente de novo.");
    }
    // Foto trocada ou removida: apaga a antiga.
    if (produto?.foto && produto.foto !== caminhoFoto) await supabase.storage.from(PASTA_FOTOS).remove([produto.foto]);
    aoSalvar({
      id: resposta.data.id,
      nome: dados.nome,
      sku: dados.sku ?? "",
      descricao: dados.descricao,
      acabamento: dados.acabamento ?? "",
      cor: dados.cor ?? "",
      fornecedor: dados.fornecedor ?? "",
      categoriaId,
      tipoId,
      ambiente: dados.ambiente ?? "",
      estoque,
      preco,
      foto: caminhoFoto,
    });
  }

  async function apagar() {
    if (!produto || !confirm(`Apagar o produto ${produto.nome}? Orçamentos antigos continuam com o item salvo.`)) return;
    const { error } = await supabaseNavegador().from("produtos").delete().eq("id", produto.id);
    if (error) return setErro("Não foi possível apagar. Tente de novo.");
    if (produto.foto) await supabaseNavegador().storage.from(PASTA_FOTOS).remove([produto.foto]);
    aoApagar(produto.id);
  }

  return (
    <Gaveta titulo={produto ? "Editar produto" : "Novo produto"} aoFechar={aoFechar}>
      <form action={salvar} className="flex flex-1 flex-col gap-4">
        <div className="flex items-center gap-4">
          {previa ? (
            // eslint-disable-next-line @next/next/no-img-element -- prévia local (blob:) não passa pelo otimizador de imagens
            <img src={previa} alt="Prévia da foto" className="size-20 shrink-0 rounded-lg border border-linha object-cover" />
          ) : (
            <FotoProduto caminho={foto || null} nome={produto?.nome ?? "produto"} tamanho={80} />
          )}
          <div className="flex flex-col gap-1.5">
            <label className="cursor-pointer rounded-lg border border-linha px-3 py-2 text-[13px] font-semibold text-azul hover:bg-fundo">
              {foto || novaFoto ? "Trocar foto" : "Adicionar foto"}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => escolherFoto(e.target.files?.[0])} />
            </label>
            {(foto || novaFoto) && (
              <button type="button" onClick={() => { setFoto(""); setNovaFoto(null); }} className="text-left text-xs font-semibold text-perdido">
                Remover foto
              </button>
            )}
            <span className="text-xs text-cinza">JPG, PNG ou WEBP. Fotos grandes são diminuídas sozinhas</span>
          </div>
        </div>
        <Campo rotulo="Nome *" name="nome" required maxLength={150} defaultValue={produto?.nome} autoFocus={!produto} />
        <div className="flex gap-3">
          <div className="min-w-0 flex-1"><Campo rotulo="SKU (opcional)" name="sku" maxLength={40} defaultValue={produto?.sku} /></div>
          <div className="min-w-0 flex-1">
            {/* Escolhe um ambiente da lista ou digita um novo (ex.: Varanda gourmet). */}
            <Campo rotulo="Ambiente" name="ambiente" list="lista-ambientes" maxLength={40} defaultValue={produto?.ambiente} placeholder="Escolha ou crie" />
            <datalist id="lista-ambientes">
              {ambientes.map((a) => <option key={a} value={a} />)}
            </datalist>
          </div>
        </div>
        <Campo rotulo="Descrição" name="descricao" maxLength={300} defaultValue={produto?.descricao} placeholder="Ex.: sofá 3 lugares · 2,30 m" />
        <div className="flex gap-3">
          <div className="min-w-0 flex-1"><Campo rotulo="Acabamento (opcional)" name="acabamento" maxLength={80} defaultValue={produto?.acabamento} placeholder="Ex.: laca fosca" /></div>
          <div className="min-w-0 flex-1"><Campo rotulo="Cor (opcional)" name="cor" maxLength={60} defaultValue={produto?.cor} placeholder="Ex.: cinza" /></div>
        </div>
        <div className="flex flex-col gap-1">
          <Campo rotulo="Fornecedor (opcional)" name="fornecedor" list="lista-fornecedores-produto" maxLength={80} defaultValue={produto?.fornecedor} />
          <datalist id="lista-fornecedores-produto">
            {fornecedores.map((f) => <option key={f} value={f} />)}
          </datalist>
          <span className="text-xs text-cinza">Só a equipe vê. Não aparece no orçamento enviado ao cliente.</span>
        </div>
        <SeletorCategoria
          {...comum}
          categoriaId={categoriaId}
          tipoId={tipoId}
          aoMudar={(c, t) => {
            setCategoriaId(c);
            setTipoId(t);
          }}
        />
        <div className="flex gap-3">
          <div className="min-w-0 flex-1"><Campo rotulo="Estoque" name="estoque" type="number" min={0} step={1} defaultValue={produto?.estoque ?? 0} /></div>
          <div className="min-w-0 flex-1"><CampoValor rotulo="Preço *" name="preco" required defaultValue={valorParaCampo(produto?.preco ?? null)} /></div>
        </div>
        <Erro texto={erro} />
        <div className="mt-auto flex flex-col gap-2">
          <BotaoPrincipal disabled={enviando}>{enviando ? "Salvando…" : "Salvar produto"}</BotaoPrincipal>
          {produto && (
            <button type="button" onClick={apagar} className="h-10 rounded-lg text-sm font-semibold text-perdido">Apagar produto</button>
          )}
        </div>
      </form>
    </Gaveta>
  );
}

export default function Produtos({ produtosIniciais, ...comum }: Comum & { produtosIniciais: Produto[] }) {
  const [produtos, setProdutos] = useState(produtosIniciais);
  const [aberto, setAberto] = useState<Produto | "novo" | null>(null);
  const [busca, setBusca] = useState("");
  const [categoriaId, setCategoriaId] = useState("");
  const [tipoId, setTipoId] = useState("");
  const [ambiente, setAmbiente] = useState("");
  const [soBaixo, setSoBaixo] = useState(false);

  // Ambientes prontos + os criados pela loja nos produtos; fornecedores já usados, para sugerir ao digitar.
  const ambientes = [...new Set([...AMBIENTES, ...produtos.map((p) => p.ambiente).filter(Boolean)])].sort((a, b) => a.localeCompare(b));
  const fornecedores = [...new Set(produtos.map((p) => p.fornecedor).filter(Boolean))].sort((a, b) => a.localeCompare(b));

  const termo = busca.trim().toLowerCase();
  const visiveis = produtos.filter(
    (p) =>
      (!termo || p.nome.toLowerCase().includes(termo) || p.sku.toLowerCase().includes(termo) || p.fornecedor.toLowerCase().includes(termo)) &&
      (!categoriaId || p.categoriaId === categoriaId) &&
      (!tipoId || p.tipoId === tipoId) &&
      (!ambiente || p.ambiente === ambiente) &&
      (!soBaixo || p.estoque <= ESTOQUE_BAIXO),
  );
  const filtrando = termo || categoriaId || tipoId || ambiente || soBaixo;
  const filtro = "h-[38px] rounded-lg border border-linha bg-white px-3 text-sm";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-linha bg-white p-3">
        <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Nome, SKU ou fornecedor…" aria-label="Buscar produto" className={`${filtro} w-56`} />
        <select value={categoriaId} onChange={(e) => { setCategoriaId(e.target.value); setTipoId(""); }} aria-label="Filtrar por categoria" className={filtro}>
          <option value="">Todas as categorias</option>
          {comum.categorias.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </select>
        <select value={tipoId} onChange={(e) => setTipoId(e.target.value)} disabled={!categoriaId} aria-label="Filtrar por tipo" className={`${filtro} disabled:bg-fundo disabled:text-cinza`}>
          <option value="">{categoriaId ? "Todos os tipos" : "Tipo (escolha a categoria)"}</option>
          {comum.tipos.filter((t) => t.categoriaId === categoriaId).map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
        </select>
        <select value={ambiente} onChange={(e) => setAmbiente(e.target.value)} aria-label="Filtrar por ambiente" className={filtro}>
          <option value="">Todos os ambientes</option>
          {ambientes.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
        <label className="flex cursor-pointer items-center gap-2 rounded-lg bg-alerta-claro px-3 py-2 text-[13px] font-semibold text-alerta">
          <input type="checkbox" checked={soBaixo} onChange={(e) => setSoBaixo(e.target.checked)} />
          Estoque baixo
        </label>
        {comum.admin && (
          <button type="button" onClick={() => setAberto("novo")} className="ml-auto h-[38px] rounded-lg bg-azul px-4 text-sm font-semibold text-white">
            + Novo produto
          </button>
        )}
      </div>

      {filtrando && (
        <p className="text-[13px] text-cinza">
          Mostrando <strong className="text-texto">{visiveis.length}</strong> de {produtos.length} produtos ·{" "}
          <button type="button" onClick={() => { setBusca(""); setCategoriaId(""); setTipoId(""); setAmbiente(""); setSoBaixo(false); }} className="font-semibold text-azul">
            Limpar filtros
          </button>
        </p>
      )}

      {produtos.length === 0 ? (
        <p className="text-sm text-cinza">Nenhum produto cadastrado ainda.{comum.admin ? " Clique em “+ Novo produto”." : " O dono ou o gerente cadastram os produtos."}</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-linha bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-fundo text-[11px] font-bold uppercase tracking-wider text-cinza">
              <tr>
                {["Produto", "Categoria → Tipo", "SKU", "Ambiente", "Estoque", "Preço"].map((t, i) => (
                  <th key={t} className={`px-5 py-3 whitespace-nowrap ${i >= 4 ? "text-right" : ""}`}>{t}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visiveis.map((p) => (
                <tr key={p.id} onClick={() => comum.admin && setAberto(p)} className={`${comum.admin ? "cursor-pointer" : ""} border-t border-[#f1f3f6] hover:bg-fundo`}>
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <FotoProduto caminho={p.foto || null} nome={p.nome} />
                      <div>
                        <p className="font-semibold">{p.nome}</p>
                        {p.descricao && <p className="text-xs text-cinza">{p.descricao}</p>}
                        {(p.acabamento || p.cor) && <p className="text-xs text-cinza">{[p.acabamento, p.cor].filter(Boolean).join(" · ")}</p>}
                        {p.fornecedor && <p className="text-xs text-cinza">Fornecedor: {p.fornecedor}</p>}
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3">
                    {comum.categorias.some((c) => c.id === p.categoriaId) ? (
                      <span className="rounded-full bg-azul-claro px-2.5 py-0.5 text-xs font-semibold text-azul">{comum.nomeCategoria(p.categoriaId, p.tipoId)}</span>
                    ) : (
                      <span className="text-cinza">—</span>
                    )}
                  </td>
                  <td className="px-5 py-3 font-mono text-[13px]">{p.sku || "—"}</td>
                  <td className="px-5 py-3 text-cinza">{p.ambiente || "—"}</td>
                  <td className={`px-5 py-3 text-right font-semibold ${p.estoque <= ESTOQUE_BAIXO ? "text-alerta" : ""}`}>{p.estoque} un.</td>
                  <td className="px-5 py-3 text-right font-bold whitespace-nowrap">{formatarReal(p.preco)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {visiveis.length === 0 && <p className="px-5 py-4 text-sm text-cinza">Nenhum produto com esses filtros.</p>}
        </div>
      )}

      {aberto && (
        <FormProduto
          {...comum}
          key={aberto === "novo" ? "novo" : aberto.id}
          produto={aberto === "novo" ? null : aberto}
          ambientes={ambientes}
          fornecedores={fornecedores}
          aoFechar={() => setAberto(null)}
          aoSalvar={(p) => {
            setProdutos((lista) => (lista.some((x) => x.id === p.id) ? lista.map((x) => (x.id === p.id ? p : x)) : [...lista, p]));
            setAberto(null);
          }}
          aoApagar={(id) => {
            setProdutos((lista) => lista.filter((x) => x.id !== id));
            setAberto(null);
          }}
        />
      )}
    </div>
  );
}

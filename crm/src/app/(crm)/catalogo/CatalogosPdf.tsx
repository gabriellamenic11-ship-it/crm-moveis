"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Campo, { BotaoPrincipal, Erro } from "@/components/Campo";
import EscolherContato from "@/components/EscolherContato";
import Gaveta from "@/components/Gaveta";
import SeletorCategoria from "@/components/SeletorCategoria";
import { formatarData } from "@/lib/regras";
import { enviarPeloWhatsApp } from "@/lib/whatsapp";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { ARQUIVOS_CATALOGO, extensao, type Categoria, type ContatoSimples, type TipoProduto } from "@/lib/tipos";

export type CatalogoPdf = {
  id: string;
  fornecedor: string;
  titulo: string;
  categoriaId: string;
  tipoId: string;
  arquivo: string; // caminho no Storage
  tamanhoBytes: number;
  criadoEm: string;
};

const PASTA = "catalogos";
const MAX_BYTES = 50 * 1024 * 1024; // limite do plano grátis do Supabase por arquivo
const ACEITOS = Object.keys(ARQUIVOS_CATALOGO).map((e) => `.${e}`).join(",");

const tamanho = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB` : `${Math.ceil(bytes / 1024)} KB`);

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

function SubirCatalogo({ usuarioId, fornecedores, aoSubir, aoFechar, ...comum }: Comum & {
  usuarioId: string;
  fornecedores: string[];
  aoSubir: (c: CatalogoPdf) => void;
  aoFechar: () => void;
}) {
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [titulo, setTitulo] = useState("");
  const [categoriaId, setCategoriaId] = useState("");
  const [tipoId, setTipoId] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  function escolherArquivo(f: File | undefined) {
    setErro(null);
    if (!f) return setArquivo(null);
    if (!ARQUIVOS_CATALOGO[extensao(f.name)]) return setErro("Use PDF, imagem (JPG, PNG, WEBP), Word, Excel ou PowerPoint.");
    if (f.size > MAX_BYTES) return setErro("O arquivo passa de 50 MB. Tente uma versão menor do catálogo.");
    setArquivo(f);
    if (!titulo) setTitulo(f.name.replace(/\.[^.]+$/, ""));
  }

  async function subir(form: FormData) {
    if (!arquivo) return setErro("Escolha o arquivo do catálogo.");
    const id = crypto.randomUUID();
    const ext = extensao(arquivo.name);
    const caminho = `${comum.lojaId}/${id}.${ext}`;
    const fornecedor = String(form.get("fornecedor")).trim();
    setEnviando(true);
    setErro(null);
    const supabase = supabaseNavegador();

    const envio = await supabase.storage.from(PASTA).upload(caminho, arquivo, { contentType: ARQUIVOS_CATALOGO[ext] });
    if (envio.error) {
      setEnviando(false);
      return setErro("Não foi possível enviar o arquivo. Confira sua internet e tente de novo.");
    }
    const registro = await supabase
      .from("catalogos_fornecedor")
      .insert({
        id,
        loja_id: comum.lojaId,
        fornecedor,
        titulo: titulo.trim(),
        categoria_id: comum.categorias.some((c) => c.id === categoriaId) ? categoriaId : null,
        tipo_id: comum.tipos.some((t) => t.id === tipoId) ? tipoId : null,
        arquivo: caminho,
        tamanho_bytes: arquivo.size,
        enviado_por: usuarioId,
      })
      .select("criado_em")
      .single();
    if (registro.error) {
      await supabase.storage.from(PASTA).remove([caminho]); // não deixa arquivo solto sem registro
      setEnviando(false);
      return setErro("Não foi possível salvar o catálogo. Tente de novo.");
    }
    setEnviando(false);
    aoSubir({ id, fornecedor, titulo: titulo.trim(), categoriaId, tipoId, arquivo: caminho, tamanhoBytes: arquivo.size, criadoEm: registro.data.criado_em });
  }

  return (
    <Gaveta titulo="Subir catálogo do fornecedor" aoFechar={aoFechar}>
      <form action={subir} className="flex flex-1 flex-col gap-4">
        <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
          Arquivo * <span className="font-normal text-cinza">(PDF, imagem, Word, Excel ou PowerPoint, até 50 MB)</span>
          <input
            type="file"
            accept={ACEITOS}
            required
            onChange={(e) => escolherArquivo(e.target.files?.[0])}
            className="rounded-lg border border-dashed border-[#c7d0dc] p-3 text-sm font-normal file:mr-3 file:rounded-md file:border-0 file:bg-azul-claro file:px-3 file:py-1.5 file:font-semibold file:text-azul"
          />
        </label>
        <Campo rotulo="Fornecedor *" name="fornecedor" required maxLength={80} list="lista-fornecedores" placeholder="Ex.: Móveis Estrela" />
        <datalist id="lista-fornecedores">
          {fornecedores.map((f) => <option key={f} value={f} />)}
        </datalist>
        <Campo rotulo="Título *" value={titulo} onChange={(e) => setTitulo(e.target.value)} required maxLength={120} placeholder="Ex.: Linha Sala 2026" />
        <SeletorCategoria
          {...comum}
          semTipo
          categoriaId={categoriaId}
          tipoId={tipoId}
          aoMudar={(c, t) => {
            setCategoriaId(c);
            setTipoId(t);
          }}
        />
        <Erro texto={erro} />
        <div className="mt-auto">
          <BotaoPrincipal disabled={enviando || !arquivo} className="w-full">{enviando ? "Enviando arquivo…" : "Subir catálogo"}</BotaoPrincipal>
        </div>
      </form>
    </Gaveta>
  );
}

function EnviarParaCliente({ catalogo, contatos, lojaId, usuarioId, lojaNome, aoFechar }: {
  catalogo: CatalogoPdf;
  contatos: ContatoSimples[];
  lojaId: string;
  usuarioId: string;
  lojaNome: string;
  aoFechar: () => void;
}) {
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  // Coloca o catálogo na conversa do cliente dentro do CRM (o PDF vai como anexo, sem link no texto) e abre a conversa.
  async function enviar(c: ContatoSimples) {
    if (enviando) return;
    setEnviando(true);
    const primeiroNome = c.nome.split(" ")[0];
    const texto = `Olá, ${primeiroNome}! Aqui é da ${lojaNome}. Segue o catálogo "${catalogo.titulo}" do fornecedor ${catalogo.fornecedor}.`;
    const envio = await supabaseNavegador()
      .from("mensagens")
      .insert({ loja_id: lojaId, contato_id: c.id, tipo: "catalogo", catalogo_id: catalogo.id, texto, enviado_por: usuarioId })
      .select("id")
      .single();
    if (envio.error || !envio.data) {
      setEnviando(false);
      return setErro("Não foi possível colocar o catálogo na conversa. Tente de novo.");
    }
    await enviarPeloWhatsApp(envio.data.id); // o resultado (✓ ou o motivo) aparece na conversa
    setEnviando(false);
    aoFechar();
    router.push(`/conversas?contato=${c.id}`);
  }

  return (
    <Gaveta titulo="Enviar catálogo para o cliente" aoFechar={aoFechar}>
      <p className="-mt-2 text-sm text-cinza">
        <strong className="text-texto">{catalogo.titulo}</strong> · {catalogo.fornecedor}
      </p>
      <p className="rounded-lg bg-azul-claro px-3 py-2 text-[13px] text-marinho">
        O catálogo vai para a conversa do cliente no CRM e, com o WhatsApp conectado, chega no WhatsApp dele.
      </p>
      <EscolherContato contatos={contatos} aoEscolher={enviar} />
      <Erro texto={erro} />
    </Gaveta>
  );
}

export default function CatalogosPdf({ pdfsIniciais, contatos, usuarioId, lojaNome, ...comum }: Comum & {
  pdfsIniciais: CatalogoPdf[];
  contatos: ContatoSimples[];
  usuarioId: string;
  lojaNome: string;
}) {
  const [pdfs, setPdfs] = useState(pdfsIniciais);
  const [subindo, setSubindo] = useState(false);
  const [enviando, setEnviando] = useState<CatalogoPdf | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [busca, setBusca] = useState("");
  const [fornecedor, setFornecedor] = useState("");
  const [categoriaId, setCategoriaId] = useState("");

  const fornecedores = [...new Set(pdfs.map((p) => p.fornecedor))].sort((a, b) => a.localeCompare(b));
  const termo = busca.trim().toLowerCase();
  const visiveis = pdfs.filter(
    (p) =>
      (!termo || p.titulo.toLowerCase().includes(termo) || p.fornecedor.toLowerCase().includes(termo)) &&
      (!fornecedor || p.fornecedor === fornecedor) &&
      (!categoriaId || p.categoriaId === categoriaId),
  );

  async function abrir(p: CatalogoPdf) {
    const aba = window.open("", "_blank");
    const { data, error } = await supabaseNavegador().storage.from(PASTA).createSignedUrl(p.arquivo, 60 * 10);
    if (error || !data) {
      aba?.close();
      return setErro("Não foi possível abrir o arquivo. Tente de novo.");
    }
    if (aba) aba.location.href = data.signedUrl;
  }

  async function apagar(p: CatalogoPdf) {
    if (!confirm(`Apagar o catálogo "${p.titulo}" (${p.fornecedor})? Links já enviados a clientes param de funcionar.`)) return;
    const supabase = supabaseNavegador();
    const { error } = await supabase.from("catalogos_fornecedor").delete().eq("id", p.id);
    if (error) return setErro("Não foi possível apagar. Tente de novo.");
    await supabase.storage.from(PASTA).remove([p.arquivo]);
    setPdfs((lista) => lista.filter((x) => x.id !== p.id));
  }

  const filtro = "h-[38px] rounded-lg border border-linha bg-white px-3 text-sm";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-linha bg-white p-3">
        <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Título ou fornecedor…" aria-label="Buscar catálogo" className={`${filtro} w-56`} />
        <select value={fornecedor} onChange={(e) => setFornecedor(e.target.value)} aria-label="Filtrar por fornecedor" className={filtro}>
          <option value="">Todos os fornecedores</option>
          {fornecedores.map((f) => <option key={f} value={f}>{f}</option>)}
        </select>
        <select value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)} aria-label="Filtrar por categoria" className={filtro}>
          <option value="">Todas as categorias</option>
          {comum.categorias.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </select>
        {comum.admin && (
          <button type="button" onClick={() => setSubindo(true)} className="ml-auto h-[38px] rounded-lg bg-azul px-4 text-sm font-semibold text-white">
            + Subir catálogo
          </button>
        )}
      </div>

      <Erro texto={erro} />

      {pdfs.length === 0 ? (
        <p className="text-sm text-cinza">Nenhum catálogo ainda.{" "}{comum.admin ? "Suba os catálogos dos fornecedores (PDF, imagem, Word, Excel ou PowerPoint) para encontrar tudo num lugar só." : "O dono ou o gerente sobem os catálogos dos fornecedores."}</p>
      ) : (
        <ul className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(280px,1fr))]">
          {visiveis.map((p) => (
            <li key={p.id} className="flex flex-col gap-3 rounded-xl border border-linha bg-white p-4">
              <div className="flex items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-perdido-claro text-[11px] font-bold uppercase text-perdido">{extensao(p.arquivo)}</span>
                <div className="min-w-0">
                  <p className="truncate font-semibold" title={p.titulo}>{p.titulo}</p>
                  <p className="text-[13px] text-cinza">{p.fornecedor}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                {comum.categorias.some((c) => c.id === p.categoriaId) && <span className="rounded-full bg-azul-claro px-2 py-0.5 text-azul">{comum.nomeCategoria(p.categoriaId, "")}</span>}
                <span className="rounded-full border border-linha px-2 py-0.5 text-cinza">{tamanho(p.tamanhoBytes)}</span>
                <span className="rounded-full border border-linha px-2 py-0.5 text-cinza">{formatarData(new Date(p.criadoEm))}</span>
              </div>
              <div className="mt-auto flex gap-2">
                <button type="button" onClick={() => abrir(p)} className="h-9 flex-1 rounded-lg border border-linha text-[13px] font-semibold">Abrir</button>
                <button type="button" onClick={() => setEnviando(p)} className="h-9 flex-[1.4] rounded-lg bg-azul text-[13px] font-semibold text-white">Enviar ao cliente</button>
                {comum.admin && <button type="button" onClick={() => apagar(p)} aria-label={`Apagar ${p.titulo}`} className="h-9 rounded-lg px-2 text-[13px] font-semibold text-perdido">Apagar</button>}
              </div>
            </li>
          ))}
          {visiveis.length === 0 && <li className="text-sm text-cinza">Nenhum catálogo com esses filtros.</li>}
        </ul>
      )}

      {subindo && (
        <SubirCatalogo
          {...comum}
          usuarioId={usuarioId}
          fornecedores={fornecedores}
          aoFechar={() => setSubindo(false)}
          aoSubir={(c) => {
            setPdfs((lista) => [c, ...lista]);
            setSubindo(false);
          }}
        />
      )}
      {enviando && (
        <EnviarParaCliente catalogo={enviando} contatos={contatos} lojaId={comum.lojaId} usuarioId={usuarioId} lojaNome={lojaNome} aoFechar={() => setEnviando(null)} />
      )}
    </div>
  );
}

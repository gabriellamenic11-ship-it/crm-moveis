"use client";

import { useState } from "react";
import { BotaoPrincipal, Erro } from "@/components/Campo";
import { formatarData } from "@/lib/regras";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import { NOME_PAPEL, type Papel } from "@/lib/tipos";

export type Pessoa = { id: string; nome: string; papel: Papel; email: string | null };
export type Convite = { id: string; email: string; papel: Papel; token: string; expiraEm: string };

const ERROS: Record<string, string> = {
  ULTIMO_DONO: "A loja precisa ter pelo menos um dono. Promova outra pessoa a dono antes.",
  SO_DONO_MEXE_EM_DONO: "Só o dono da loja pode tornar alguém dono, mudar o papel de um dono ou removê-lo.",
  SO_DONO: "Só o dono ou o gerente podem mudar a equipe.",
};
const mensagemErro = (texto: string) => ERROS[Object.keys(ERROS).find((k) => texto.includes(k)) ?? ""] ?? "Não foi possível salvar. Tente de novo.";

function iniciais(nome: string) {
  return nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("");
}

// souDono = dono ou gerente (administram a equipe); souDonoDaLoja = só o dono (único que mexe em donos).
type Props = { pessoasIniciais: Pessoa[]; convitesIniciais: Convite[]; lojaId: string; euId: string; souDono: boolean; souDonoDaLoja: boolean };

export default function Equipe({ pessoasIniciais, convitesIniciais, lojaId, euId, souDono, souDonoDaLoja }: Props) {
  const [pessoas, setPessoas] = useState(pessoasIniciais);
  const [convites, setConvites] = useState(convitesIniciais);
  const [emailStatus, setEmailStatus] = useState<Record<string, "enviando" | "enviado" | "erro">>({});
  const [erro, setErro] = useState<string | null>(null);
  const [copiado, setCopiado] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const linkConvite = (token: string) => `${window.location.origin}/convite/${token}`;

  async function mudarPapel(p: Pessoa, papel: Pessoa["papel"]) {
    setErro(null);
    const { error } = await supabaseNavegador().rpc("alterar_papel", { p_loja: lojaId, p_usuario: p.id, p_papel: papel });
    if (error) return setErro(mensagemErro(error.message));
    setPessoas((lista) => lista.map((x) => (x.id === p.id ? { ...x, papel } : x)));
  }

  async function remover(p: Pessoa) {
    if (!confirm(`Remover ${p.nome} da equipe? A pessoa perde o acesso ao CRM desta loja. Os negócios dela ficam sem responsável.`)) return;
    setErro(null);
    const { error } = await supabaseNavegador().rpc("remover_membro", { p_loja: lojaId, p_usuario: p.id });
    if (error) return setErro(mensagemErro(error.message));
    setPessoas((lista) => lista.filter((x) => x.id !== p.id));
  }

  async function convidar(form: FormData) {
    const email = String(form.get("email")).trim().toLowerCase();
    const papel = String(form.get("papel")) as Pessoa["papel"];
    if (pessoas.some((p) => p.email === email)) return setErro("Essa pessoa já está na equipe.");
    setEnviando(true);
    setErro(null);
    const { data, error } = await supabaseNavegador()
      .from("convites")
      .insert({ loja_id: lojaId, email, papel })
      .select("id, email, papel, token, expira_em")
      .single();
    setEnviando(false);
    if (error) return setErro("Não foi possível criar o convite. Confira o e-mail e tente de novo.");
    const novo = { id: data.id, email: data.email, papel: data.papel, token: data.token, expiraEm: data.expira_em };
    setConvites((lista) => [novo, ...lista]);
    enviarEmail(novo);
  }

  // Manda o convite por e-mail (Zoho). Se não der, o "Copiar link" continua funcionando.
  async function enviarEmail(c: Convite) {
    setEmailStatus((st) => ({ ...st, [c.id]: "enviando" }));
    const { data, error } = await supabaseNavegador().functions.invoke("enviar-convite", { body: { conviteId: c.id } });
    if (error || !data?.ok) {
      setEmailStatus((st) => ({ ...st, [c.id]: "erro" }));
      return setErro(data?.erro ?? "Não foi possível enviar o e-mail agora. Copie o link e envie para a pessoa.");
    }
    setEmailStatus((st) => ({ ...st, [c.id]: "enviado" }));
  }

  async function copiar(c: Convite) {
    await navigator.clipboard.writeText(linkConvite(c.token));
    setCopiado(c.id);
    setTimeout(() => setCopiado(null), 2500);
  }

  async function cancelar(c: Convite) {
    if (!confirm(`Cancelar o convite de ${c.email}? O link para de funcionar.`)) return;
    const { error } = await supabaseNavegador().from("convites").delete().eq("id", c.id);
    if (error) return setErro("Não foi possível cancelar. Tente de novo.");
    setConvites((lista) => lista.filter((x) => x.id !== c.id));
  }

  return (
    <section className="flex flex-col gap-4 rounded-xl border border-linha bg-white p-6">
      <div className="flex items-baseline justify-between">
        <h2 className="text-base font-bold">Equipe</h2>
        <span className="text-xs text-cinza">{pessoas.length} pessoa(s)</span>
      </div>

      <ul className="flex flex-col divide-y divide-[#f1f3f6] rounded-lg border border-linha">
        {pessoas.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
            <span className={`flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${p.papel !== "vendedor" ? "bg-marinho text-white" : "bg-[#dce6f2] text-marinho"}`}>
              {iniciais(p.nome)}
            </span>
            <div className="min-w-0 flex-1 basis-40">
              <p className="text-sm font-semibold">{p.nome}{p.id === euId && <span className="font-normal text-cinza"> (você)</span>}</p>
              <p className="break-all text-xs text-cinza">{p.email ?? "—"}</p>
            </div>
            <div className="ml-12 flex items-center gap-3 sm:ml-0">
            {souDono && (souDonoDaLoja || p.papel !== "dono") ? (
              <select value={p.papel} onChange={(e) => mudarPapel(p, e.target.value as Pessoa["papel"])} aria-label={`Papel de ${p.nome}`} className="h-8 rounded-md border border-linha bg-white px-2 text-[13px] font-semibold">
                {souDonoDaLoja && <option value="dono">Dono</option>}
                <option value="gerente">Gerente</option>
                <option value="vendedor">Vendedor</option>
              </select>
            ) : (
              <span className="text-[13px] font-semibold">{NOME_PAPEL[p.papel]}</span>
            )}
            <span className="w-16 shrink-0 text-right">
              {souDono && p.id !== euId && (souDonoDaLoja || p.papel !== "dono") && (
                <button type="button" onClick={() => remover(p)} className="text-xs font-semibold text-perdido hover:underline">Remover</button>
              )}
            </span>
            </div>
          </li>
        ))}
      </ul>

      {souDono && (
        <div className="flex flex-col gap-3 border-t border-linha pt-4">
          <h3 className="text-sm font-bold">Convidar pessoa</h3>
          <p className="text-[13px] text-cinza">
            A pessoa recebe o convite <strong>por e-mail</strong>, cria a conta com <strong>o mesmo e-mail</strong> e entra na loja. Se o e-mail não chegar, use “Copiar link” e mande pelo WhatsApp. O convite vale 7 dias.
          </p>
          <form action={convidar} className="flex flex-wrap items-end gap-2.5">
            <label className="flex min-w-60 flex-1 flex-col gap-1.5 text-[13px] font-semibold">
              E-mail da pessoa
              <input name="email" type="email" required className="h-10 rounded-lg border border-linha px-3 text-sm font-normal" placeholder="vendedor@email.com" />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              Papel
              <select name="papel" defaultValue="vendedor" className="h-10 rounded-lg border border-linha bg-white px-3 text-sm font-normal">
                <option value="vendedor">Vendedor</option>
                <option value="gerente">Gerente</option>
                {souDonoDaLoja && <option value="dono">Dono</option>}
              </select>
            </label>
            <BotaoPrincipal disabled={enviando}>{enviando ? "Enviando…" : "Enviar convite"}</BotaoPrincipal>
          </form>

          {convites.length > 0 && (
            <ul className="flex flex-col gap-2">
              {convites.map((c) => {
                const vencido = new Date(c.expiraEm) < new Date();
                return (
                  <li key={c.id} className="flex flex-wrap items-center gap-2 rounded-lg bg-fundo px-3 py-2.5 text-[13px]">
                    <span className="flex-1 font-semibold">{c.email}</span>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${vencido ? "bg-perdido-claro text-perdido" : "bg-[#fff7e0] text-[#92600a]"}`}>
                      {vencido
                        ? "Vencido"
                        : emailStatus[c.id] === "enviando"
                          ? "Enviando e-mail…"
                          : emailStatus[c.id] === "enviado"
                            ? `E-mail enviado · vale até ${formatarData(new Date(c.expiraEm))}`
                            : emailStatus[c.id] === "erro"
                              ? "E-mail não foi · copie o link"
                              : `Convite pendente · vale até ${formatarData(new Date(c.expiraEm))}`}
                    </span>
                    {!vencido && (
                      <button type="button" disabled={emailStatus[c.id] === "enviando"} onClick={() => enviarEmail(c)} className="rounded-md border border-linha bg-white px-2.5 py-1 text-xs font-semibold text-azul disabled:opacity-50">
                        {emailStatus[c.id] === "enviado" ? "Reenviar e-mail" : "Enviar e-mail"}
                      </button>
                    )}
                    {!vencido && (
                      <button type="button" onClick={() => copiar(c)} className="rounded-md border border-linha bg-white px-2.5 py-1 text-xs font-semibold text-azul">
                        {copiado === c.id ? "✓ Link copiado" : "Copiar link"}
                      </button>
                    )}
                    <button type="button" onClick={() => cancelar(c)} className="text-xs font-semibold text-perdido">Cancelar</button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
      <Erro texto={erro} />
    </section>
  );
}

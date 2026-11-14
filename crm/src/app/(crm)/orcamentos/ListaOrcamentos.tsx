"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Erro } from "@/components/Campo";
import EscolherContato from "@/components/EscolherContato";
import Gaveta from "@/components/Gaveta";
import { criarOrcamento } from "@/lib/criar-orcamento";
import { numeroOrcamento } from "@/lib/orcamento-tipos";
import { formatarData, formatarReal } from "@/lib/regras";

export type ResumoOrcamento = {
  id: string;
  numero: number;
  cliente: string;
  status: string;
  criadoEm: string;
  validade: string; // AAAA-MM-DD
  total: number;
};

export type LeadParaOrcamento = { negocioId: string; nome: string; telefone: string };

type Props = { orcamentos: ResumoOrcamento[]; leads: LeadParaOrcamento[]; lojaId: string; usuarioId: string };

export default function ListaOrcamentos({ orcamentos, leads, lojaId, usuarioId }: Props) {
  const router = useRouter();
  const [escolhendo, setEscolhendo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const criando = useRef(false);

  // Cria o orçamento (rascunho) para o lead escolhido e abre o editor.
  async function criar(lead: LeadParaOrcamento) {
    if (criando.current) return; // evita criar dois com clique duplo
    criando.current = true;
    const id = await criarOrcamento({ lojaId, negocioId: lead.negocioId, clienteNome: lead.nome, usuarioId });
    criando.current = false;
    if (!id) return setErro("Não foi possível criar o orçamento. Tente de novo.");
    router.push(`/orcamentos/${id}`);
  }

  return (
    <div className="flex flex-col gap-5 px-4 md:px-8 py-5 md:py-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-baseline gap-3.5">
          <h1 className="text-[28px] font-bold tracking-tight">Orçamentos</h1>
          <span className="text-sm text-cinza">{orcamentos.length} orçamentos</span>
        </div>
        <button type="button" onClick={() => setEscolhendo(true)} className="h-[38px] rounded-lg bg-azul px-4 text-sm font-semibold text-white">
          + Novo orçamento
        </button>
      </header>
      <Erro texto={erro} />

      {orcamentos.length === 0 ? (
        <p className="text-sm text-cinza">Nenhum orçamento ainda. Clique em “+ Novo orçamento” e escolha o cliente, ou use “Criar orçamento” no painel de um negócio.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-linha bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-fundo text-[11px] font-bold uppercase tracking-wider text-cinza">
              <tr>
                {["Nº", "Cliente", "Situação", "Criado em", "Validade", "Total"].map((t, i) => (
                  <th key={t} className={`px-5 py-3 whitespace-nowrap ${i === 5 ? "text-right" : ""}`}>{t}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {orcamentos.map((o) => (
                <tr key={o.id} className="border-t border-[#f1f3f6] hover:bg-fundo">
                  <td className="px-5 py-3 font-mono text-[13px]">
                    <Link href={`/orcamentos/${o.id}`} className="font-semibold text-azul hover:underline">{numeroOrcamento(o.numero)}</Link>
                  </td>
                  <td className="px-5 py-3 font-semibold">{o.cliente}</td>
                  <td className="px-5 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${o.status === "enviado" ? "bg-ganho-claro text-ganho" : "bg-[#f1f3f6] text-cinza"}`}>
                      {o.status === "enviado" ? "Enviado" : "Rascunho"}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-cinza">{formatarData(new Date(o.criadoEm))}</td>
                  <td className="px-5 py-3 text-cinza">{formatarData(new Date(`${o.validade}T12:00:00`))}</td>
                  <td className="px-5 py-3 text-right font-bold whitespace-nowrap">{formatarReal(o.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {escolhendo && (
        <Gaveta titulo="Novo orçamento: para qual cliente?" aoFechar={() => setEscolhendo(false)}>
          <p className="-mt-2 text-[13px] text-cinza">Aparecem os clientes que têm um negócio no funil. Para um cliente novo, crie o negócio em Negócios.</p>
          <EscolherContato
            contatos={leads.map((l) => ({ id: l.negocioId, nome: l.nome, telefone: l.telefone }))}
            aoEscolher={(c) => criar({ negocioId: c.id, nome: c.nome, telefone: c.telefone })}
          />
        </Gaveta>
      )}
    </div>
  );
}

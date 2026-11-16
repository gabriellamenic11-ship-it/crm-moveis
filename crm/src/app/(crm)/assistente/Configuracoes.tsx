"use client";

import { useState } from "react";
import Link from "next/link";
import { formatarTelefone } from "@/lib/regras";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import type { PropsSecao, Visita } from "./tipos";
import { Caixa, Escolha, Horarios, Interruptor, Linha, ListaCuidados, Numero, Titulo } from "./ui";

const avisoDesligada = (cfg: PropsSecao["cfg"]) =>
  !cfg.ligada && <p className="text-xs text-cinza">Para valer, ligue antes a resposta automática.</p>;

// ===================== Resposta automática =====================
const MODOS = [
  { valor: "fora_horario", titulo: "Só com a loja fechada", texto: "À noite, fim de semana e feriado. No horário da loja quem responde é a equipe." },
  { valor: "primeiro_contato", titulo: "Só no primeiro contato", texto: "Recebe todo cliente novo e para assim que alguém da equipe responder." },
  { valor: "sempre", titulo: "Sempre", texto: "Responde a qualquer hora. Fica quieta por 2 h quando alguém da equipe está conversando." },
] as const;

export function RespostaAutomatica({ cfg, mudar, souDono, whatsappLigado }: PropsSecao & { whatsappLigado: boolean }) {
  const ed = !souDono;
  const funcao = (f: string, ligar: boolean) => mudar({ funcoes: ligar ? [...new Set([...cfg.funcoes, f])] : cfg.funcoes.filter((x) => x !== f) });
  return (
    <div className="flex flex-col gap-5">
      <Titulo titulo="Resposta automática" texto="Liga a assistente e escolhe quando e como ela responde os clientes no WhatsApp." />
      {!whatsappLigado && (
        <p className="rounded-lg bg-alerta-claro px-4 py-3 text-[13px] text-alerta">
          O WhatsApp da loja ainda não está conectado. Ela só responde depois de conectar em <Link href="/admin/whatsapp" className="font-semibold underline">Admin › WhatsApp</Link>.
        </p>
      )}
      <Caixa>
        <Linha titulo="Responder automaticamente os clientes" texto="A assistente responde sozinha as mensagens novas e passa para uma pessoa quando não consegue ajudar. A equipe pode clicar em “Assumir conversa” a qualquer momento.">
          <Interruptor rotulo="Responder automaticamente" ligado={cfg.ligada} desligado={ed} aoMudar={(v) => mudar({ ligada: v })} />
        </Linha>
      </Caixa>

      <div className="flex flex-col gap-3">
        <h3 className="text-[15px] font-bold">Quando ela responde</h3>
        <div role="radiogroup" aria-label="Quando a assistente responde" className="grid gap-2 md:grid-cols-3">
          {MODOS.map((m) => {
            const ativo = cfg.modo === m.valor;
            return (
              <button key={m.valor} type="button" role="radio" aria-checked={ativo} disabled={ed} onClick={() => mudar({ modo: m.valor })}
                className={`flex flex-col gap-1 rounded-xl bg-white p-4 text-left ${ativo ? "border-2 border-azul bg-azul-claro" : "border border-linha"}`}>
                <span className="text-sm font-bold">{m.titulo}</span>
                <span className="text-[13px] text-texto">{m.texto}</span>
              </button>
            );
          })}
        </div>
      </div>

      <Caixa className="p-5 [&>*]:border-0">
        <div className="flex flex-col gap-3">
          <h3 className="text-[15px] font-bold">Horário de funcionamento da loja</h3>
          <p className="text-[13px] text-cinza">Ela informa este horário aos clientes{cfg.modo === "fora_horario" ? " e só responde quando a loja está fechada" : ""}.</p>
          <Horarios valor={cfg.horario_loja} desligado={ed} aoMudar={(h) => mudar({ horario_loja: h })} />
        </div>
      </Caixa>

      <div className="flex flex-col gap-3">
        <h3 className="text-[15px] font-bold">Como ela responde</h3>
        <Caixa>
          <Linha titulo="Tamanho da resposta" texto="Curta é o recomendado para WhatsApp: o cliente está lendo no celular, entre outras coisas.">
            <div className="w-56"><Escolha rotulo="Tamanho da resposta" escondido valor={cfg.tamanho} desligado={ed} aoMudar={(v) => mudar({ tamanho: v })} opcoes={[{ valor: "curta", texto: "Curta (1 a 3 frases)" }, { valor: "media", texto: "Média (até 6 frases)" }]} /></div>
          </Linha>
          <Linha titulo="Tempo de espera antes de responder" texto="Espera o cliente terminar de escrever, para não responder no mesmo segundo nem responder cada pedacinho.">
            <Numero rotulo="Segundos de espera" valor={cfg.espera_segundos} min={2} max={60} unidade="segundos" desligado={ed} aoMudar={(v) => mudar({ espera_segundos: v })} />
          </Linha>
          <Linha titulo="Máximo de respostas por conversa" texto="Chegou nesse número, ela passa a conversa para a equipe. Use 0 para não ter limite.">
            <Numero rotulo="Máximo de respostas" valor={cfg.max_respostas} min={0} max={100} desligado={ed} aoMudar={(v) => mudar({ max_respostas: v })} />
          </Linha>
        </Caixa>
      </div>

      <div className="flex flex-col gap-3">
        <h3 className="text-[15px] font-bold">O que ela pode fazer</h3>
        <Caixa>
          <Linha titulo="Entender o que o cliente procura" texto="Pergunta produto, ambiente, medidas e prazo, e anota no negócio.">
            <Interruptor rotulo="Qualificar" ligado={cfg.funcoes.includes("qualificar")} desligado={ed} aoMudar={(v) => funcao("qualificar", v)} />
          </Linha>
          <Linha titulo="Informar preços do catálogo" texto="Desligado, ela diz que o vendedor passa os valores.">
            <Interruptor rotulo="Informar preços" ligado={cfg.funcoes.includes("precos")} desligado={ed} aoMudar={(v) => funcao("precos", v)} />
          </Linha>
          <Linha titulo="Montar orçamento simples" texto="Soma os produtos do catálogo. Desconto e pagamento ficam com o vendedor. Precisa de “Informar preços”.">
            <Interruptor rotulo="Montar orçamento" ligado={cfg.funcoes.includes("orcamento")} desligado={ed} aoMudar={(v) => funcao("orcamento", v)} />
          </Linha>
        </Caixa>
      </div>
    </div>
  );
}

// ===================== Passar para a equipe =====================
export function PassarEquipe({ cfg, mudar, souDono, membros }: PropsSecao & { membros: { usuario_id: string; nome: string }[] }) {
  return (
    <div className="flex flex-col gap-5">
      <Titulo titulo="Passar para a equipe" texto="Quando não deve seguir sozinha, a assistente avisa o cliente que vai chamar alguém, para de responder e entrega a conversa." />
      <div className="flex flex-wrap items-start gap-5">
        <Caixa className="min-w-[min(100%,420px)] flex-[1.5]">
          <Linha titulo="Passar para" texto="A conversa vai para esta pessoa (se o negócio ainda não tiver responsável) e a equipe recebe um aviso com o motivo.">
            <div className="w-64">
              <Escolha rotulo="Passar para" escondido valor={cfg.passar_para ?? ""} desligado={!souDono} aoMudar={(v) => mudar({ passar_para: v || null })}
                opcoes={[{ valor: "", texto: "Fila (qualquer um da equipe pega)" }, ...membros.map((m) => ({ valor: m.usuario_id, texto: m.nome }))]} />
            </div>
          </Linha>
          <Linha titulo="Depois de passar" texto="A assistente fica pausada naquela conversa. Para devolver, clique em “Devolver para a IA” na conversa.">
            <span className="text-xs font-semibold text-ganho">Automático</span>
          </Linha>
        </Caixa>
        <ListaCuidados titulo="Quando ela passa a conversa" itens={[
          "O cliente pede para falar com uma pessoa",
          "O cliente está chateado ou reclamando",
          "Falta uma informação que não está nas instruções",
          "É negociação, desconto ou fechamento de venda",
          "Chegou no limite de respostas por conversa",
        ]} />
      </div>
      {avisoDesligada(cfg)}
    </div>
  );
}

// ===================== Agendamento =====================
const SITUACAO: Record<Visita["situacao"], { texto: string; cor: string }> = {
  marcada: { texto: "Marcada", cor: "bg-azul-claro text-azul" },
  compareceu: { texto: "Veio", cor: "bg-ganho-claro text-ganho" },
  faltou: { texto: "Faltou", cor: "bg-perdido-claro text-perdido" },
  cancelada: { texto: "Cancelada", cor: "bg-fundo text-cinza" },
};
const dataBonita = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export function Agendamento({ cfg, mudar, souDono, fases, visitasIniciais, aoErro }: PropsSecao & { fases: { id: string; nome: string }[]; visitasIniciais: Visita[]; aoErro: (e: string) => void }) {
  const [visitas, setVisitas] = useState(visitasIniciais);
  const ligado = cfg.funcoes.includes("agendar");
  async function mudarVisita(id: string, situacao: Visita["situacao"]) {
    const { error } = await supabaseNavegador().from("agendamentos").update({ situacao }).eq("id", id);
    if (error) return aoErro("Não foi possível atualizar a visita.");
    setVisitas(visitas.map((v) => (v.id === id ? { ...v, situacao } : v)));
  }
  return (
    <div className="flex flex-col gap-5">
      <Titulo titulo="Agendamento" texto="A assistente combina o dia e o horário da visita com o cliente, confirma e registra no CRM. Só os donos são avisados." />
      <div className="flex flex-wrap items-start gap-5">
        <Caixa className="min-w-[min(100%,420px)] flex-[1.5]">
          <Linha titulo="Agendar visitas" texto="Deixa a assistente fechar dia e horário com o cliente. Desligado, ela passa para a equipe na hora de marcar.">
            <Interruptor rotulo="Agendar visitas" ligado={ligado} desligado={!souDono} aoMudar={(v) => mudar({ funcoes: v ? [...new Set([...cfg.funcoes, "agendar"])] : cfg.funcoes.filter((x) => x !== "agendar") })} />
          </Linha>
          <Linha titulo="Etapa do funil quando ela agendar" texto="O negócio vai para esta etapa e recebe a tag “Agendado”. Deixe em “não mover” para só registrar.">
            <div className="w-56">
              <Escolha rotulo="Etapa quando agendar" escondido valor={cfg.etapa_agendado ?? ""} desligado={!souDono} aoMudar={(v) => mudar({ etapa_agendado: v || null })}
                opcoes={[{ valor: "", texto: "Não mover o negócio" }, ...fases.map((f) => ({ valor: f.id, texto: f.nome }))]} />
            </div>
          </Linha>
          {ligado && (
            <div className="flex flex-col gap-3 px-5 py-4">
              <p className="text-sm font-bold">Horário de visitas</p>
              <Horarios valor={cfg.horario_visitas} desligado={!souDono} aoMudar={(h) => mudar({ horario_visitas: h })} />
            </div>
          )}
        </Caixa>
        <ListaCuidados titulo="Como ela agenda" itens={[
          "Oferece horários dentro do horário de visitas",
          "Repete dia, data e hora e pede para o cliente confirmar",
          "Só depois do sim ela agenda e manda o endereço",
          "A visita entra no CRM e os donos recebem o aviso",
        ]} />
      </div>
      {avisoDesligada(cfg)}

      {souDono && (
        <Caixa>
          <div className="px-5 py-4">
            <h3 className="text-[15px] font-bold">Visitas agendadas</h3>
            <p className="text-[13px] text-cinza">Só os donos veem esta lista.</p>
          </div>
          {visitas.length === 0 ? (
            <p className="px-5 py-4 text-[13px] text-cinza">Nenhuma visita por enquanto.</p>
          ) : (
            visitas.map((v) => (
              <div key={v.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <span className="w-36 text-sm font-bold capitalize">{dataBonita(v.quando)}</span>
                <div className="flex min-w-48 flex-1 flex-col">
                  {v.contato && <Link href={`/conversas?contato=${v.contato.id}`} className="text-[13px] font-semibold text-azul">{v.contato.nome} · {v.contato.telefone.length <= 11 ? formatarTelefone(v.contato.telefone) : `+${v.contato.telefone}`}</Link>}
                  {v.observacao && <span className="text-xs text-cinza">{v.observacao}</span>}
                </div>
                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${SITUACAO[v.situacao].cor}`}>{SITUACAO[v.situacao].texto}</span>
                <span className="flex gap-3 text-xs font-semibold">
                  {(["compareceu", "faltou", "cancelada"] as const).filter((s) => s !== v.situacao).map((s) => (
                    <button key={s} type="button" onClick={() => mudarVisita(v.id, s)} className="text-cinza hover:text-azul">{s === "compareceu" ? "Veio" : s === "faltou" ? "Faltou" : "Cancelar"}</button>
                  ))}
                </span>
              </div>
            ))
          )}
        </Caixa>
      )}
    </div>
  );
}

// ===================== Retomar cliente parado =====================
export function Retomar({ cfg, mudar, souDono }: PropsSecao) {
  const ed = !souDono;
  return (
    <div className="flex flex-col gap-5">
      <Titulo titulo="Retomar cliente parado" texto="Se a assistente falou por último e o cliente sumiu, ela volta na conversa sozinha, com uma mensagem nova." />
      <div className="flex flex-wrap items-start gap-5">
        <Caixa className="min-w-[min(100%,420px)] flex-[1.5]">
          <Linha titulo="Retomar cliente que sumiu" texto="Antes de escrever, ela lê a conversa e fica quieta quando não há o que retomar (o cliente se despediu, já agendou ou disse que volta depois).">
            <Interruptor rotulo="Retomar cliente" ligado={cfg.retomar} desligado={ed} aoMudar={(v) => mudar({ retomar: v })} />
          </Linha>
          <Linha titulo="Esperar antes de retomar" texto="Tempo de silêncio do cliente antes da primeira retomada. Máximo de 23 h, que é até onde o WhatsApp deixa escrever sem mensagem modelo paga.">
            <Numero rotulo="Minutos de espera" valor={cfg.retomar_minutos} min={30} max={1380} unidade="minutos" desligado={ed} aoMudar={(v) => mudar({ retomar_minutos: v })} />
          </Linha>
          <Linha titulo="Retomadas por conversa" texto="Quantas vezes no máximo. A contagem zera sozinha quando o cliente volta a falar.">
            <Numero rotulo="Retomadas por conversa" valor={cfg.retomar_max} min={1} max={3} desligado={ed} aoMudar={(v) => mudar({ retomar_max: v })} />
          </Linha>
        </Caixa>
        <ListaCuidados titulo="Os cuidados que ela já tem" itens={[
          "Fica quieta se o cliente se despediu, já agendou ou disse que volta depois",
          "Não repete a mesma pergunta nem começa com “Olá” de novo",
          "Espera cada vez mais entre uma retomada e outra",
          "Nunca escreve depois que a equipe assumiu a conversa",
        ]} />
      </div>
      {avisoDesligada(cfg)}
    </div>
  );
}

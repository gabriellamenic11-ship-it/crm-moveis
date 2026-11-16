"use client";

import { useState } from "react";
import { OFERECE_SUGESTOES, camposFaltando, montarInstrucoes, type Ficha } from "@/lib/instrucoes-ia";
import type { PropsSecao } from "./tipos";
import { CampoTexto, Escolha, Interruptor, Linha, Titulo } from "./ui";

function Bloco({ numero, titulo, faltam, children }: { numero: number; titulo: string; faltam?: number; children: React.ReactNode }) {
  return (
    <section className="flex flex-col rounded-[14px] border border-linha bg-white">
      <header className="flex items-center gap-3 border-b border-linha px-5 py-4">
        <span className="flex size-7 items-center justify-center rounded-full bg-azul-claro text-xs font-bold text-azul">{numero}</span>
        <h3 className="flex-1 text-[15px] font-bold">{titulo}</h3>
        {!!faltam && <span className="rounded-full border border-alerta px-2.5 py-0.5 text-[11px] font-semibold text-alerta">{faltam === 1 ? "Falta 1 campo" : `Faltam ${faltam} campos`}</span>}
      </header>
      <div className="flex flex-col gap-4 p-5">{children}</div>
    </section>
  );
}

const duas = "grid gap-4 md:grid-cols-2";

export default function Instrucoes({ cfg, mudar, souDono, lojaNome }: PropsSecao & { lojaNome: string }) {
  const [verTexto, setVerTexto] = useState(false);
  const [novoItem, setNovoItem] = useState("");
  const f = cfg.ficha;
  const ed = !souDono;
  const mf = (parte: Partial<Ficha>) => mudar({ ficha: { ...f, ...parte } });
  const dados = { nome: cfg.nome, lojaNome, ficha: f, temHorario: Object.keys(cfg.horario_loja).length > 0 };
  const faltando = camposFaltando(dados);
  const gerado = montarInstrucoes(dados);
  const livre = cfg.modo_instrucoes === "livre";

  function trocarModo(modo: "ficha" | "livre") {
    // Ao abrir o texto livre pela primeira vez, ele começa com o que a ficha gera.
    mudar({ modo_instrucoes: modo, ...(modo === "livre" && !cfg.instrucoes.trim() ? { instrucoes: gerado } : {}) });
  }

  return (
    <div className="flex flex-col gap-5">
      <Titulo titulo="Instruções" texto="Aqui você conta quem é a assistente, como é a loja e como ela deve atender. Ela lê isto antes de cada resposta." />

      <div className="flex flex-col gap-2">
        <div role="tablist" aria-label="Como escrever as instruções" className="flex w-fit rounded-lg border border-linha bg-white p-1">
          {(["ficha", "livre"] as const).map((m) => (
            <button key={m} type="button" role="tab" aria-selected={cfg.modo_instrucoes === m} disabled={ed} onClick={() => trocarModo(m)}
              className={`rounded-md px-3.5 py-1.5 text-[13px] font-semibold ${cfg.modo_instrucoes === m ? "bg-azul text-white" : "text-cinza"}`}>
              {m === "ficha" ? "Ficha guiada" : "Texto livre"}
            </button>
          ))}
        </div>
        <p className="text-xs text-cinza">
          {livre ? "Você escreve as instruções do seu jeito. As regras de segurança da Lumi continuam valendo." : "Você responde a ficha e o Lumi escreve as instruções num modelo pensado para lojas de móveis e decoração."}
        </p>
      </div>

      {livre ? (
        <div className="flex flex-col gap-2">
          <textarea value={cfg.instrucoes} maxLength={30000} rows={24} disabled={ed} onChange={(e) => mudar({ instrucoes: e.target.value })}
            className="rounded-[14px] border border-linha bg-white p-4 font-mono text-[13px] leading-5 outline-azul" aria-label="Instruções da assistente" />
          <div className="flex justify-between text-xs text-cinza">
            {souDono && <button type="button" onClick={() => confirm("Trocar o texto pelo que a ficha gera? O que você escreveu aqui será substituído.") && mudar({ instrucoes: gerado })} className="font-semibold text-azul">Recomeçar a partir da ficha</button>}
            <span>{cfg.instrucoes.length.toLocaleString("pt-BR")} de 30.000 caracteres</span>
          </div>
        </div>
      ) : (
        <>
          {faltando.length > 0 && (
            <p role="status" className="rounded-lg border border-alerta bg-alerta-claro px-4 py-3 text-[13px] text-alerta">
              ⚠ Para a assistente atender bem, preencha: <strong>{faltando.join(", ")}</strong>
            </p>
          )}

          <Bloco numero={1} titulo="Quem é a assistente" faltam={cfg.nome.trim() ? 0 : 1}>
            <div className={duas}>
              <CampoTexto rotulo="Nome da assistente" obrigatorio faltando={!cfg.nome.trim()} valor={cfg.nome} max={40} placeholder="Ex.: Lia" desligado={ed} aoMudar={(v) => mudar({ nome: v })} />
              <Escolha rotulo="Ela se apresenta como" valor={f.apresentacao} desligado={ed} aoMudar={(v) => mf({ apresentacao: v })}
                opcoes={[{ valor: "assistente virtual", texto: "Assistente virtual" }, { valor: "consultora", texto: "Consultora" }, { valor: "consultor", texto: "Consultor" }, { valor: "atendente", texto: "Atendente" }]} />
            </div>
            <CampoTexto rotulo="Sobre a loja" linhas={2} max={400} valor={f.sobre} desligado={ed} aoMudar={(v) => mf({ sobre: v })}
              placeholder="Ex.: loja de móveis e decoração com 15 anos em São Paulo, showroom com mais de 300 peças." dica="Opcional. Uma ou duas frases." />
            <div className={duas}>
              <Escolha rotulo="Jeito de falar" valor={f.jeito} desligado={ed} aoMudar={(v) => mf({ jeito: v })}
                opcoes={[{ valor: "acolhedor", texto: "Acolhedor e próximo" }, { valor: "profissional", texto: "Profissional e cordial" }, { valor: "descontraido", texto: "Descontraído e leve" }]} />
              <div className="flex items-center justify-between gap-3 rounded-lg border border-linha px-4 py-3">
                <span className="flex flex-col"><span className="text-[13px] font-semibold">Usar emoji com moderação</span><span className="text-xs text-cinza">😊 😉 e 📍 no endereço</span></span>
                <Interruptor rotulo="Usar emoji" ligado={f.emoji} desligado={ed} aoMudar={(v) => mf({ emoji: v })} />
              </div>
            </div>
            <CampoTexto rotulo="Saudação" linhas={2} max={400} valor={f.saudacao} desligado={ed} aoMudar={(v) => mf({ saudacao: v })}
              placeholder={`Olá! Que bom receber seu contato com a ${lojaNome}. Me chamo ${cfg.nome || "Lia"} e vou te ajudar por aqui.`}
              dica="Opcional. Em branco, ela usa uma saudação padrão com o nome da loja." />
          </Bloco>

          <Bloco numero={2} titulo="A loja" faltam={[!f.endereco.trim(), !dados.temHorario].filter(Boolean).length}>
            <CampoTexto rotulo="Endereço" obrigatorio faltando={!f.endereco.trim()} valor={f.endereco} max={200} desligado={ed} aoMudar={(v) => mf({ endereco: v })} placeholder="Ex.: Av. Paulista, 1000, Bela Vista, São Paulo/SP" />
            <CampoTexto rotulo="Como chegar" valor={f.comoChegar} max={200} desligado={ed} aoMudar={(v) => mf({ comoChegar: v })} placeholder="Ex.: ao lado do metrô Trianon. Estacionamento gratuito na frente da loja." />
            <p className="text-xs text-cinza">
              Horários: a assistente usa o <strong>horário da loja</strong> e o <strong>horário de visitas</strong> configurados em “Resposta automática” e “Agendamento”.
              {!dados.temHorario && <span className="font-semibold text-perdido"> O horário da loja ainda está vazio.</span>}
            </p>
            <CampoTexto rotulo="Região que a loja atende" valor={f.regiao} max={200} desligado={ed} aoMudar={(v) => mf({ regiao: v })} placeholder="Ex.: entregamos em toda a Grande São Paulo." />
            <div className={duas}>
              <CampoTexto rotulo="Telefone fixo" valor={f.telefone} max={30} desligado={ed} aoMudar={(v) => mf({ telefone: v })} dica="Opcional, só para quem pedir um número para ligar. Número de WhatsApp ela nunca passa." />
              <CampoTexto rotulo="Instagram ou site" valor={f.site} max={120} desligado={ed} aoMudar={(v) => mf({ site: v })} placeholder="Ex.: instagram.com/sualoja" />
            </div>
          </Bloco>

          <Bloco numero={3} titulo="O que a loja oferece">
            <div className="flex flex-col gap-2">
              <p className="text-[13px] font-semibold">Produtos que a loja vende</p>
              <div className="flex flex-wrap gap-2">
                {[...new Set([...OFERECE_SUGESTOES, ...f.oferece])].map((item) => {
                  const ativo = f.oferece.includes(item);
                  return (
                    <button key={item} type="button" aria-pressed={ativo} disabled={ed} onClick={() => mf({ oferece: ativo ? f.oferece.filter((x) => x !== item) : [...f.oferece, item] })}
                      className={`rounded-full border px-3 py-1 text-xs font-semibold ${ativo ? "border-azul bg-azul-claro text-azul" : "border-linha text-cinza"}`}>
                      {ativo ? "✓ " : "+ "}{item}
                    </button>
                  );
                })}
              </div>
              {souDono && (
                <form className="flex gap-2" onSubmit={(e) => {
                  e.preventDefault();
                  const v = novoItem.trim().slice(0, 40);
                  if (v && !f.oferece.includes(v)) mf({ oferece: [...f.oferece, v] });
                  setNovoItem("");
                }}>
                  <input value={novoItem} onChange={(e) => setNovoItem(e.target.value)} placeholder="Outro produto" aria-label="Outro produto" className="h-10 flex-1 rounded-lg border border-linha px-3 text-sm outline-azul" />
                  <button type="submit" className="rounded-lg border border-linha px-4 text-[13px] font-semibold">Adicionar</button>
                </form>
              )}
            </div>
            <CampoTexto rotulo="O que a loja não faz" valor={f.naoFaz} max={300} desligado={ed} aoMudar={(v) => mf({ naoFaz: v })} placeholder="Ex.: móveis planejados sob medida e eletrodomésticos." />
            <CampoTexto rotulo="Diferenciais" linhas={2} max={500} valor={f.diferenciais} desligado={ed} aoMudar={(v) => mf({ diferenciais: v })} placeholder="Ex.: pronta-entrega em 48 h, montagem grátis, showroom com estacionamento." />
            <p className="rounded-lg bg-fundo px-4 py-3 text-xs text-cinza">Prazo, entrega, garantia e pagamento: o que você preencher, ela responde direto. O que ficar em branco ela não inventa: diz que o vendedor confirma.</p>
            <div className={duas}>
              <CampoTexto rotulo="Prazo de entrega" valor={f.prazo} max={200} desligado={ed} aoMudar={(v) => mf({ prazo: v })} placeholder="Ex.: pronta-entrega em até 3 dias úteis; encomenda em 30 dias." />
              <CampoTexto rotulo="Garantia" valor={f.garantia} max={200} desligado={ed} aoMudar={(v) => mf({ garantia: v })} placeholder="Ex.: 1 ano contra defeitos de fabricação." />
            </div>
            <CampoTexto rotulo="Entrega e montagem" valor={f.entrega} max={300} desligado={ed} aoMudar={(v) => mf({ entrega: v })} placeholder="Ex.: entrega grátis em São Paulo acima de R$ 2.000; montagem inclusa." />
            <CampoTexto rotulo="Formas de pagamento" linhas={2} max={300} valor={f.pagamento} desligado={ed} aoMudar={(v) => mf({ pagamento: v })} placeholder="Ex.: Pix, cartão em até 10x sem juros e boleto." />
          </Bloco>

          <Bloco numero={4} titulo="Atender e conduzir">
            <Escolha rotulo="Objetivo da conversa" valor={f.objetivo} desligado={ed} aoMudar={(v) => mf({ objetivo: v })}
              opcoes={[{ valor: "visita", texto: "Agendar uma visita à loja" }, { valor: "orcamento", texto: "Enviar orçamento pelo WhatsApp" }, { valor: "qualificar", texto: "Entender o cliente e passar para o vendedor" }]} />
            {f.objetivo === "visita" && !cfg.funcoes.includes("agendar") && (
              <div className="flex flex-wrap items-center gap-3 rounded-lg border border-alerta bg-alerta-claro px-4 py-3 text-[13px] text-alerta">
                <span className="flex-1">O agendamento está desligado: na hora de marcar, ela passa a conversa para a equipe em vez de fechar o horário.</span>
                {souDono && <button type="button" onClick={() => mudar({ funcoes: [...cfg.funcoes, "agendar"] })} className="rounded-lg bg-azul px-3 py-1.5 text-xs font-semibold text-white">Ligar o agendamento</button>}
              </div>
            )}
            <div className="flex flex-col gap-2">
              <p className="text-[13px] font-semibold">O que descobrir, em ordem</p>
              {f.perguntas.map((p, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="w-5 text-right text-xs text-cinza">{i + 1}.</span>
                  <input value={p} maxLength={200} disabled={ed} aria-label={`Pergunta ${i + 1}`} onChange={(e) => mf({ perguntas: f.perguntas.map((x, j) => (j === i ? e.target.value : x)) })}
                    className="h-10 flex-1 rounded-lg border border-linha px-3 text-sm outline-azul" />
                  {souDono && (
                    <span className="flex text-cinza">
                      <button type="button" aria-label="Subir" disabled={i === 0} onClick={() => { const n = [...f.perguntas]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; mf({ perguntas: n }); }} className="p-1.5 disabled:opacity-30">↑</button>
                      <button type="button" aria-label="Descer" disabled={i === f.perguntas.length - 1} onClick={() => { const n = [...f.perguntas]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; mf({ perguntas: n }); }} className="p-1.5 disabled:opacity-30">↓</button>
                      <button type="button" aria-label="Tirar" onClick={() => mf({ perguntas: f.perguntas.filter((_, j) => j !== i) })} className="p-1.5 hover:text-perdido">×</button>
                    </span>
                  )}
                </div>
              ))}
              {souDono && f.perguntas.length < 12 && (
                <button type="button" onClick={() => mf({ perguntas: [...f.perguntas, ""] })} className="w-fit rounded-lg border border-linha px-3 py-1.5 text-[13px] font-semibold">+ Adicionar pergunta</button>
              )}
              <p className="text-xs text-cinza">Uma pergunta por vez, sem virar questionário. A primeira vai na abertura.</p>
            </div>
            <div className="flex flex-col divide-y divide-linha rounded-lg border border-linha">
              <Linha titulo="Perguntar quanto pretende investir" texto="Só depois de entender o que o cliente procura. Preço ela nunca inventa.">
                <Interruptor rotulo="Perguntar investimento" ligado={f.perguntarInvestimento} desligado={ed} aoMudar={(v) => mf({ perguntarInvestimento: v })} />
              </Linha>
              <Linha titulo="Convidar assim que souber o produto e a cidade" texto="Convida para o próximo passo mais cedo, sem esperar todas as perguntas. O vendedor descobre o resto.">
                <Interruptor rotulo="Convidar cedo" ligado={f.convidarCedo} desligado={ed} aoMudar={(v) => mf({ convidarCedo: v })} />
              </Linha>
            </div>
          </Bloco>

          <Bloco numero={5} titulo="Regras">
            <div className="flex flex-col divide-y divide-linha rounded-lg border border-linha">
              <Linha titulo="Quem já é cliente vai direto para a equipe" texto="Entrega, montagem, assistência ou troca, sem triagem.">
                <Interruptor rotulo="Cliente direto para a equipe" ligado={f.clienteDiretoEquipe} desligado={ed} aoMudar={(v) => mf({ clienteDiretoEquipe: v })} />
              </Linha>
            </div>
            <CampoTexto rotulo="Quando mais passar para a equipe" linhas={3} max={800} valor={f.quandoPassar} desligado={ed} aoMudar={(v) => mf({ quandoPassar: v })} placeholder="Uma situação por linha. Ex.: cliente pede compra para empresa (CNPJ)." />
            <CampoTexto rotulo="Outras regras da loja" linhas={3} max={1500} valor={f.outrasRegras} desligado={ed} aoMudar={(v) => mf({ outrasRegras: v })} placeholder="Ex.: nunca fale de concorrente pelo nome." />
          </Bloco>

          <section className="rounded-[14px] border border-linha bg-white">
            <button type="button" onClick={() => setVerTexto(!verTexto)} aria-expanded={verTexto} className="flex w-full items-center justify-between px-5 py-4 text-sm font-bold">
              <span>{verTexto ? "Esconder as instruções" : "Ver as instruções que a ficha gera"}</span>
              <span className="text-xs font-normal text-cinza">{gerado.length.toLocaleString("pt-BR")} caracteres</span>
            </button>
            {verTexto && <pre className="max-h-[480px] overflow-auto border-t border-linha p-5 text-[13px] leading-5 whitespace-pre-wrap">{gerado}</pre>}
          </section>
        </>
      )}
    </div>
  );
}

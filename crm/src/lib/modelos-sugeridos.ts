// Modelos de mensagem prontos, todos de UTILIDADE (mais baratos): textos neutros sobre o atendimento do próprio
// cliente, sem oferta, terminando com uma pergunta ("Posso enviar?"). Quando o cliente responde, abre a janela
// de 24 h e o vendedor manda fotos, vídeos e ofertas de graça. Usam só os campos que o CRM preenche sozinho.

export type ModeloSugerido = { grupo: string; titulo: string; texto: string; botoes: string[] };

// Em ordem de prioridade: primeiro os de cliente "quente" (retomar atendimento e orçamento), por último os de entrega.
export const MODELOS_SUGERIDOS: ModeloSugerido[] = [
  {
    grupo: "Antes do orçamento",
    titulo: "Continuar atendimento",
    texto: "Olá, {{nome}}! 😊 Aqui é da {{loja}}, dando continuidade ao seu atendimento. Separei algumas fotos e informações sobre o que você procurou. Posso enviar?",
    botoes: ["Pode enviar", "Agora não"],
  },
  {
    grupo: "Antes do orçamento",
    titulo: "Atendimento em aberto",
    texto: "Olá, {{nome}}! Aqui é da {{loja}}. Seu atendimento ficou em aberto e não quero te deixar sem resposta. Ainda posso te ajudar?",
    botoes: ["Sim, pode ajudar", "Não preciso mais"],
  },
  {
    grupo: "Depois do orçamento",
    titulo: "Acompanhar orcamento",
    texto: "Olá, {{nome}}! Tudo bem? Aqui é da {{loja}}, acompanhando o orçamento {{orcamento}} que enviamos para você. Ficou alguma dúvida ou quer ajustar algum item?",
    botoes: ["Tenho dúvidas", "Quero ajustar", "Está tudo certo"],
  },
  {
    grupo: "Antes do orçamento",
    titulo: "Orcamento pronto",
    texto: "Olá, {{nome}}! 📋 O orçamento que você pediu na {{loja}} já está pronto. Posso enviar por aqui?",
    botoes: ["Pode enviar", "Agora não"],
  },
  {
    grupo: "Depois do orçamento",
    titulo: "Fotos e video do orcamento",
    texto: "Olá, {{nome}}! 📷 Sobre o orçamento {{orcamento}} da {{loja}}, tenho fotos e um vídeo dos produtos que podem te ajudar a decidir. Posso enviar?",
    botoes: ["Pode enviar", "Agora não"],
  },
  {
    grupo: "Depois do orçamento",
    titulo: "Ajustar orcamento",
    texto: "Olá, {{nome}}! Sobre o orçamento {{orcamento}}, consigo revisar itens, medidas ou forma de pagamento para ficar do jeito que você precisa. Posso te mandar uma nova versão?",
    botoes: ["Pode mandar", "Agora não"],
  },
  {
    grupo: "Antes do orçamento",
    titulo: "Detalhes para o orçamento",
    texto: "Olá, {{nome}}! 📋 Aqui é da {{loja}}. Para preparar o seu orçamento, preciso confirmar alguns detalhes, como medidas e cor. Posso te fazer algumas perguntas rápidas?",
    botoes: ["Pode perguntar", "Agora não"],
  },
  {
    grupo: "Antes do orçamento",
    titulo: "Depois da visita a loja",
    texto: "Olá, {{nome}}! 🛋️ Obrigado pela visita à {{loja}}. Fiquei de te passar mais detalhes sobre os produtos que você viu. Posso enviar agora?",
    botoes: ["Pode enviar", "Agora não"],
  },
  {
    grupo: "Depois da venda",
    titulo: "Pedido confirmado",
    texto: "Olá, {{nome}}! ✅ Seu pedido na {{loja}} foi confirmado. Posso te enviar os detalhes e a previsão de entrega?",
    botoes: ["Pode enviar"],
  },
  {
    grupo: "Depois da venda",
    titulo: "Entrega do pedido",
    texto: "Olá, {{nome}}! 🚚 Aqui é da {{loja}}. Temos uma atualização sobre a entrega do seu pedido. Posso te passar a data e o horário?",
    botoes: ["Pode passar"],
  },
];

/** Mesmo nome técnico que a Meta guarda ("Orcamento pronto" → "orcamento_pronto"), para saber se a loja já criou. */
export const nomeTecnicoModelo = (titulo: string) =>
  titulo.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 60);

/** Lista de modelos da loja na mesma ordem dos sugeridos; os criados pela loja vêm depois, em ordem alfabética. */
export function ordenarModelos<T extends { nome: string }>(modelos: T[]): T[] {
  const posicao = new Map(MODELOS_SUGERIDOS.map((m, i) => [nomeTecnicoModelo(m.titulo), i]));
  const lugar = (m: T) => posicao.get(m.nome) ?? MODELOS_SUGERIDOS.length;
  return [...modelos].sort((a, b) => lugar(a) - lugar(b) || a.nome.localeCompare(b.nome, "pt-BR"));
}

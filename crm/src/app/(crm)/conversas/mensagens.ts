// Formato das mensagens da conversa, usado no servidor (primeira carga) e na tela (ao trocar de conversa).

export type Mensagem = {
  id: string;
  direcao: "saida" | "entrada";
  tipo: "texto" | "orcamento" | "orcamento_pdf" | "catalogo" | "arquivo" | "modelo";
  texto: string;
  status: "aguardando_whatsapp" | "enviada" | "entregue" | "lida" | "erro";
  erro: string | null; // motivo quando o WhatsApp não entregou
  criadaEm: string;
  orcamentoId: string | null;
  // Catálogo em PDF anexado (vai como arquivo para o cliente quando o WhatsApp estiver conectado).
  catalogo: { titulo: string; fornecedor: string; arquivo: string } | null;
  // Arquivo enviado na conversa (imagem, vídeo, PDF…), guardado na pasta privada "anexos".
  anexo: { caminho: string; nome: string; tipo: string } | null;
  pelaIa: boolean; // escrita pela Assistente IA (selo "IA")
  // Lead que veio de anúncio do Facebook/Instagram: dados do anúncio (o servidor preenche).
  anuncio: { titulo: string | null; texto: string | null; link: string | null; tipo: string | null; midia: string | null; imagem: string | null } | null;
  reacaoLoja: string | null; // emoji que a equipe pôs na mensagem
  reacaoCliente: string | null; // emoji que o cliente pôs
  respondeA: string | null; // id da mensagem que esta responde ("Responder", como no WhatsApp)
};

export const CAMPOS_MENSAGEM = "id, direcao, tipo, texto, status, erro, pela_ia, criada_em, orcamento_id, anexo, anexo_nome, anexo_tipo, anuncio, reacao_loja, reacao_cliente, responde_a, catalogo:catalogos_fornecedor(titulo, fornecedor, arquivo)";

export function paraMensagem(m: {
  id: string; direcao: string; tipo: string; texto: string; status: string; erro?: string | null; criada_em: string; orcamento_id: string | null;
  anexo?: string | null; anexo_nome?: string | null; anexo_tipo?: string | null;
  catalogo?: unknown; pela_ia?: boolean | null; anuncio?: unknown; reacao_loja?: string | null; reacao_cliente?: string | null; responde_a?: string | null;
}): Mensagem {
  return {
    id: m.id,
    direcao: m.direcao as Mensagem["direcao"],
    tipo: m.tipo as Mensagem["tipo"],
    // Mensagens antigas de catálogo tinham o link longo no texto: ele some da tela (o PDF abre pelo cartão).
    texto: m.tipo === "catalogo" ? m.texto.replace(/\s*https?:\/\/\S+/g, "").replace(/\s*O link vale por 7 dias\./, "").trim() : m.texto,
    status: m.status as Mensagem["status"],
    erro: m.erro ?? null,
    criadaEm: m.criada_em,
    orcamentoId: m.orcamento_id,
    catalogo: (m.catalogo as Mensagem["catalogo"]) ?? null,
    anexo: m.anexo ? { caminho: m.anexo, nome: m.anexo_nome ?? "arquivo", tipo: m.anexo_tipo ?? "" } : null,
    pelaIa: !!m.pela_ia,
    anuncio: (m.anuncio as Mensagem["anuncio"]) ?? null,
    reacaoLoja: m.reacao_loja ?? null,
    reacaoCliente: m.reacao_cliente ?? null,
    respondeA: m.responde_a ?? null,
  };
}

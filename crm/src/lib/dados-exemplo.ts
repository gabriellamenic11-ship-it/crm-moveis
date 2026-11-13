// shortcut: dados fictícios só para a etapa 1 (visual); na etapa 2 vêm do banco, separados por loja.

export type Origem = "Meta" | "Google" | "Site" | "Indicação";
export type Andamento = "Primeiro contato" | "Agendado" | "Follow-up";

export type Negocio = {
  id: number;
  cliente: string;
  telefone: string;
  valor: number | null;
  faseId: string;
  nota: string;
  origem: Origem;
  andamento?: Andamento;
  entrada: Date;
  ultimaResposta: Date;
  vendedor: string;
};

function diasAtras(dias: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - dias);
  return d;
}

export const NEGOCIOS: Negocio[] = [
  { id: 1, cliente: "Juliana Prado", telefone: "(11) 99120-4471", valor: null, faseId: "primeiro-contato", nota: "“Vocês fazem cozinha sob medida?”", origem: "Meta", andamento: "Primeiro contato", entrada: diasAtras(0), ultimaResposta: diasAtras(0), vendedor: "Renata Moura" },
  { id: 2, cliente: "Carlos Henrique", telefone: "(11) 97310-2256", valor: null, faseId: "primeiro-contato", nota: "“Quero orçamento de guarda-roupa.”", origem: "Site", andamento: "Primeiro contato", entrada: diasAtras(0), ultimaResposta: diasAtras(0), vendedor: "Diego Fonseca" },
  { id: 3, cliente: "Patrícia Lemos", telefone: "(11) 94022-6619", valor: null, faseId: "primeiro-contato", nota: "“Tem sofá retrátil 3 lugares?”", origem: "Google", entrada: diasAtras(1), ultimaResposta: diasAtras(1), vendedor: "Renata Moura" },
  { id: 4, cliente: "Fernanda Alves", telefone: "(11) 97455-0923", valor: 18900, faseId: "em-contato", nota: "Medição agendada", origem: "Google", andamento: "Agendado", entrada: diasAtras(2), ultimaResposta: diasAtras(1), vendedor: "Diego Fonseca" },
  { id: 5, cliente: "Roberto Siqueira", telefone: "(11) 96688-1402", valor: 32500, faseId: "em-contato", nota: "Projeto 3D em revisão", origem: "Indicação", entrada: diasAtras(3), ultimaResposta: diasAtras(2), vendedor: "Camila Reis" },
  { id: 6, cliente: "Marcos Tavares", telefone: "(11) 98742-1180", valor: 24750, faseId: "proposta-enviada", nota: "Cozinha em MDF branco + nicho", origem: "Meta", andamento: "Follow-up", entrada: diasAtras(7), ultimaResposta: diasAtras(4), vendedor: "Renata Moura" },
  { id: 7, cliente: "Aline Rocha", telefone: "(11) 95531-7764", valor: 41300, faseId: "proposta-enviada", nota: "Apartamento completo", origem: "Site", andamento: "Follow-up", entrada: diasAtras(11), ultimaResposta: diasAtras(6), vendedor: "Renata Moura" },
  { id: 8, cliente: "Lúcia Bastos", telefone: "(11) 99803-3317", valor: 6480, faseId: "proposta-enviada", nota: "Retornar amanhã", origem: "Google", entrada: diasAtras(2), ultimaResposta: diasAtras(1), vendedor: "Diego Fonseca" },
  { id: 9, cliente: "Sônia Martins", telefone: "(11) 94177-5208", valor: 15200, faseId: "em-negociacao", nota: "Volta à loja sábado", origem: "Indicação", andamento: "Agendado", entrada: diasAtras(15), ultimaResposta: diasAtras(1), vendedor: "Camila Reis" },
  { id: 10, cliente: "Eduardo Nunes", telefone: "(11) 96310-7788", valor: 27600, faseId: "follow-up", nota: "Pediu 8% à vista", origem: "Meta", entrada: diasAtras(9), ultimaResposta: diasAtras(1), vendedor: "Camila Reis" },
  { id: 11, cliente: "Paulo Meireles", telefone: "(11) 98265-4091", valor: 9870, faseId: "follow-up", nota: "Retornar amanhã", origem: "Google", entrada: diasAtras(13), ultimaResposta: diasAtras(3), vendedor: "Diego Fonseca" },
  { id: 12, cliente: "Thiago Ramos", telefone: "(11) 95218-3304", valor: 22300, faseId: "vendido", nota: "Montagem em 02/12", origem: "Indicação", entrada: diasAtras(23), ultimaResposta: diasAtras(1), vendedor: "Renata Moura" },
  { id: 13, cliente: "Gustavo Lima", telefone: "(11) 97029-8846", valor: 19800, faseId: "perdido", nota: "Motivo: preço", origem: "Google", entrada: diasAtras(28), ultimaResposta: diasAtras(20), vendedor: "Diego Fonseca" },
];

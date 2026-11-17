// Abas do menu lateral.
export const ABAS = [
  { rota: "dashboard", nome: "Dashboard" },
  { rota: "conversas", nome: "Conversas" },
  { rota: "negocios", nome: "Negócios" },
  { rota: "contatos", nome: "Contatos" },
  // Assistente IA fora do menu até a Meta aprovar o app (a tela continua em /assistente). Para voltar: descomentar.
  // { rota: "assistente", nome: "Assistente IA" },
  { rota: "orcamentos", nome: "Orçamentos" },
  { rota: "catalogo", nome: "Catálogo" },
  { rota: "funil", nome: "Funil" },
  { rota: "admin", nome: "Admin" },
] as const;

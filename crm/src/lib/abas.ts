// Abas do menu lateral. "etapa" = em qual etapa do plano a tela passa a funcionar (Negócios, Contatos e Funil já prontos).
export const ABAS = [
  { rota: "dashboard", nome: "Dashboard", etapa: 6 },
  { rota: "conversas", nome: "Conversas", etapa: 5 },
  { rota: "negocios", nome: "Negócios", etapa: 1 },
  { rota: "contatos", nome: "Contatos", etapa: 3 },
  { rota: "orcamentos", nome: "Orçamentos", etapa: 4 },
  { rota: "catalogo", nome: "Catálogo", etapa: 4 },
  { rota: "funil", nome: "Funil", etapa: 3 },
  { rota: "admin", nome: "Admin", etapa: 6 },
] as const;

# CRM Móveis

## Objetivo

Um CRM para lojas que vendem **produto pronto e serviço já definido**: móveis convencionais
(pronta-entrega, mostruário, catálogo), decoração, luminárias, tapetes, cabeceiras, mesas, marmorarias,
cortinas e materiais de construção. **Móveis planejados não são o foco** (decisão de 2026-11-14).
Ele deve organizar clientes, atendimentos, orçamentos e o acompanhamento de cada venda.

## Como falar comigo

- Sempre em **português do Brasil**.
- Sou iniciante em programação: quando eu precisar fazer algo, explique **um passo por vez**,
  dizendo onde clicar ou o que digitar, e espere eu terminar antes do próximo passo.

## Onde consultar o contexto

| Arquivo | O que tem |
|---|---|
| `contexto/sobre-mim.md` | Quem sou, com o que trabalho e meu objetivo. **Fica só no meu computador** (não vai para o GitHub). |
| `contexto/produto.md` | Quem usa o CRM, quais problemas resolve, diferenças entre convencional e planejado. |
| `contexto/decisoes.md` | Decisões tomadas e telas aprovadas (com data). |
| `ferramentas/README.md` | Como usar o Paper com este projeto e como abrir a prévia no VS Code. |

Leia esses arquivos antes de propor telas ou escrever código. Atualize-os conforme eu responder.

## Ordem de trabalho (não pular etapas)

1. **Entender a rotina** das lojas — perguntar, ouvir e registrar em `contexto/produto.md`.
2. **Desenhar no Paper** — usar a skill `design-crm-moveis` e me apresentar as propostas no arquivo **CRM-Moveis** do Paper.
3. **Receber minha aprovação** — só é aprovado quando eu disser claramente. Registrar em `contexto/decisoes.md`.
4. **Implementar** — a programação **só começa depois** que eu aprovar as interfaces no Paper.

## Código

- O app (**Lumi CRM**) fica em **`crm/`**: Next.js 16 (App Router) + Tailwind 4 + TypeScript.
  `cacheComponents`/`partialPrefetching` ficam **desligados** (travavam na Cloudflare).
  Leia `crm/AGENTS.md` e a documentação em `crm/node_modules/next/dist/docs/` antes de usar APIs do Next.
- Cores aprovadas como tokens em `crm/src/app/globals.css` (`bg-marinho`, `bg-azul`, `text-alerta`…).
- Regras do negócio (fases, alerta de parado, formatação) em `crm/src/lib/regras.ts`, com testes em `regras.test.ts` (`npm --prefix crm test`).
- Banco: Supabase (projeto "Lumi CRM"). Migrações em `crm/supabase/migrations/`; **toda tabela nova precisa de RLS por loja**
  (`eh_membro(loja_id)`) e grants explícitos. A CLI do Supabase não conecta nesta rede: aplicar as migrações colando no SQL Editor.
  Depois de mudar permissões, rodar `crm/supabase/testes/isolamento_lojas.sql` (resultado esperado: "Success").
- Chaves em `crm/.env.local` (fora do GitHub): só a publishable. Nunca usar a secret/service_role no app.
- Como abrir a prévia: `ferramentas/README.md`.
- Hospedagem: **Cloudflare Workers** (https://lumidev.com.br) com o adaptador OpenNext (`wrangler.jsonc`, `open-next.config.ts`).
  Testar localmente como na Cloudflare: `npm --prefix crm run preview` (http://localhost:8787).

## Skills deste projeto (`.claude/skills/`)

| Skill | Quando usar | Origem |
|---|---|---|
| `design-crm-moveis` | Ao desenhar telas no Paper | Criada para este projeto |
| `ponytail` (e `ponytail-*`) | Na implementação: código simples, legível, aproveitando o que já existe | https://github.com/DietrichGebert/ponytail (MIT) |
| `security-audit` | Quando houver código: revisar a segurança do CRM, com atenção a **quem pode ver ou alterar clientes e orçamentos de cada loja** | https://github.com/cloudflare/security-audit-skill (MIT) |

Detalhes de versão e instalação estão em `contexto/decisoes.md`.

## Preferências visuais

- Cores: **azul e branco**. Tom escolhido: **Azul A (Marinho)**, com menu `#0F2A4C` e destaque `#1F5AA6`
  (paleta completa em `contexto/decisoes.md`).

## GitHub

- Repositório **privado**: `crm-moveis`. **Deve continuar privado sempre**: nunca torná-lo público, nem para publicar o site
  (a hospedagem se conecta ao repositório privado).
- Quero salvar no GitHub **uma versão a cada etapa aprovada** (um commit + envio por etapa).
- Nunca enviar: `contexto/sobre-mim.md`, senhas, credenciais, arquivos `.env` ou configurações pessoais
  (ver `.gitignore`). Conferir a lista de arquivos antes de cada envio.

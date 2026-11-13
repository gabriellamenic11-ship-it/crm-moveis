# CRM Móveis

## Objetivo

Um CRM para **lojas de móveis convencionais** (pronta-entrega, mostruário, catálogo) e
**lojas de móveis planejados** (sob medida, com projeto, medição e montagem).
Ele deve organizar clientes, atendimentos, orçamentos e o acompanhamento de cada venda,
respeitando a rotina diferente de cada tipo de loja.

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

## Skills deste projeto (`.claude/skills/`)

| Skill | Quando usar | Origem |
|---|---|---|
| `design-crm-moveis` | Ao desenhar telas no Paper | Criada para este projeto |
| `ponytail` (e `ponytail-*`) | Na implementação: código simples, legível, aproveitando o que já existe | https://github.com/DietrichGebert/ponytail (MIT) |
| `security-audit` | Quando houver código: revisar a segurança do CRM, com atenção a **quem pode ver ou alterar clientes e orçamentos de cada loja** | https://github.com/cloudflare/security-audit-skill (MIT) |

Detalhes de versão e instalação estão em `contexto/decisoes.md`.

## Preferências visuais

- Cores: **azul e branco**. O tom de azul ainda está **em aberto**.
- No design, mostrar **duas opções de azul aplicadas à mesma tela** no Paper para eu escolher.

## GitHub

- Repositório **privado**: `crm-moveis`.
- Quero salvar no GitHub **uma versão a cada etapa aprovada** (um commit + envio por etapa).
- Nunca enviar: `contexto/sobre-mim.md`, senhas, credenciais, arquivos `.env` ou configurações pessoais
  (ver `.gitignore`). Conferir a lista de arquivos antes de cada envio.

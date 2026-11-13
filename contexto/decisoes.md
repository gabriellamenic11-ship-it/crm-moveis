# Decisões

> Registro das decisões e das telas aprovadas. Cada item tem data. Só entra como
> "aprovado" o que eu aprovar explicitamente.

## Decisões gerais

- **2026-11-12** — Ordem de trabalho: entender a rotina → desenhar no Paper → aprovação → implementar.
- **2026-11-12** — Visual em **azul e branco**. Tom de azul **em aberto**: mostrar duas opções de azul na mesma tela no Paper para escolha.
- **2026-11-12** — Código fica em repositório **privado** `crm-moveis` no GitHub; uma versão salva a cada etapa aprovada.
- **2026-11-12** — `contexto/sobre-mim.md` fica só no computador (fora do GitHub).

## Skills instaladas no projeto

| Skill | Origem | Versão (commit) | Como foi instalada |
|---|---|---|---|
| `design-crm-moveis` | Criada para este projeto | — | Escrita à mão em `.claude/skills/design-crm-moveis/` |
| `ponytail`, `ponytail-audit`, `ponytail-debt`, `ponytail-gain`, `ponytail-help`, `ponytail-review` | https://github.com/DietrichGebert/ponytail (MIT) | `96608e0` (2026-11-12) | `npx skills add https://github.com/DietrichGebert/ponytail --skill '*' --agent claude-code --copy -y` |
| `security-audit` | https://github.com/cloudflare/security-audit-skill (MIT) | `c1c8a8c` (2026-11-12) | `npx skills add https://github.com/cloudflare/security-audit-skill --skill security-audit --agent claude-code --copy -y` |

- Instaladas em `.claude/skills/` (escopo do projeto) com o Skills CLI, que é o método de instalação indicado nos dois READMEs.
  O arquivo `skills-lock.json` guarda a origem e o hash de cada uma (`npx skills update -p` atualiza).
- Usar `ponytail` na implementação; `security-audit` na revisão de segurança quando houver código,
  focando em isolamento entre lojas (quem vê/altera clientes e orçamentos). Pode-se usar um segundo agente para revisar os achados.

## Telas aprovadas

_(nenhuma ainda)_

| Data | Tela | Arquivo/página no Paper | Observações |
|---|---|---|---|

---
name: design-crm-moveis
description: Desenha e apresenta telas do CRM Móveis no Paper (arquivo CRM-Moveis), a partir da rotina real de lojas de móveis convencionais e planejados. Use sempre que for propor, ajustar ou revisar uma interface do CRM, antes de qualquer código.
---

# Design do CRM Móveis

Você desenha as telas do CRM no **Paper**, para aprovação. Não escreva código de aplicação nesta etapa.

## Antes de desenhar

1. Leia `contexto/produto.md`, `contexto/decisoes.md` e `contexto/sobre-mim.md` (se existir).
2. Confirme que já se sabe **quem usa a tela** e **qual tarefa da rotina** ela resolve.
   Se não souber, pergunte (no máximo 3 perguntas curtas, em português do Brasil) e espere a resposta.
3. Diga se a tela serve a loja **convencional**, **planejada** ou **ambas** — e o que muda entre elas
   (ex.: planejados têm medição, ambientes, versões de projeto, produção e montagem).

## No Paper

1. Carregue o guia do Paper uma vez por sessão: `get_guide({ topic: "paper-mcp-instructions" })`.
2. Use o arquivo **CRM-Moveis** (`get_basic_info`; se não for o aberto, `list_resources`).
3. Chame `get_font_family_info` antes do primeiro texto. Prefira fontes já usadas no arquivo.
4. Escreva um breve antes de desenhar: paleta, escala de tipo, espaçamentos, direção.
5. Desenhe um grupo visual por vez com `write_html`; revise com `get_screenshot`.
6. Nomeie cada quadro de forma clara: `<Tela> — <variação>` (ex.: `Orçamentos — lista (Azul A)`).
7. Ao terminar, chame `finish_working_on_nodes`. Nunca mostre IDs internos ao usuário.

## Regras visuais

- **Azul e branco.** Enquanto o tom não estiver aprovado em `contexto/decisoes.md`,
  entregue **duas opções de azul aplicadas à mesma tela**, lado a lado (Azul A e Azul B),
  com o mesmo conteúdo, para comparação justa.
- Depois que um azul for aprovado, use só ele e registre o valor (hex) em `contexto/decisoes.md`.
- Texto em português do Brasil, com dados de exemplo realistas de lojas de móveis
  (nomes, ambientes como "Cozinha", "Dormitório casal", valores em R$, datas dd/mm/aaaa).
- Contraste legível (texto escuro sobre branco; branco sobre azul só se o azul for escuro o bastante).
- Telas pensadas para uso rápido no balcão e no celular do vendedor: ações principais visíveis,
  poucos campos obrigatórios, status da venda sempre claro.
- Mostre quais dados são **só da loja** — cada loja vê apenas os próprios clientes e orçamentos.

## Como apresentar

1. Diga em poucas linhas: qual tela, para quem, qual problema resolve.
2. Liste os quadros criados (pelo nome) e o que comparar entre eles.
3. Pergunte o que ajustar ou se aprova. **Só registre como aprovado** quando o usuário disser claramente.
4. Ao aprovar: registre data, tela e quadro em `contexto/decisoes.md` e salve uma versão no GitHub.

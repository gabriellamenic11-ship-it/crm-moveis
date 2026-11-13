# Produto — CRM Móveis

> Atualizado conforme as conversas sobre a rotina das lojas. O que ainda não foi confirmado
> está marcado como **hipótese**.

## Modelo do produto

- CRM vendido para **várias lojas** (convencionais e planejados). Cada loja é um cliente separado
  e só enxerga os próprios dados.

## Quem vai usar o CRM no dia a dia

- **Vendedores** — usuários principais, no dia a dia.
- **Donos da loja** — usam quando quiserem falar com os leads e acompanhar a equipe.

## Problemas que o CRM precisa resolver

1. **Primeiro problema (prioridade): clientes que somem depois do orçamento.**
   O CRM precisa lembrar o vendedor de voltar a falar com quem recebeu orçamento e não fechou,
   e mostrar ao dono quais orçamentos estão parados.
2. Outros: _(a preencher)_

## Rotina atual (respostas de 2026-11-12)

- O lead chega pelos **anúncios** e o vendedor conversa pelo **WhatsApp**.
- O cliente conta como **"sumido" depois de 3 dias sem resposta** ao orçamento. Esse prazo pode mudar depois, então deve ser configurável.
- Hoje as lojas registram os orçamentos em **algum sistema** (qual sistema: a confirmar).

## Abas do CRM (pedidas em 2026-11-12)

| Aba | O que faz |
|---|---|
| **Dashboard** | Visão geral da loja (indicadores a definir). |
| **Conversas** | Recebe os leads que chegam e permite ao vendedor mandar mensagens (WhatsApp). |
| **Catálogo** | Produtos com SKU, quantidade etc. Usado principalmente pelas lojas de móveis convencionais. |
| **Orçamentos** | Monta o orçamento puxando itens do catálogo. O vendedor define preços e descontos. |
| **Negócios** | Mostra em que etapa cada lead está, em **kanban** ou em **lista**. |
| **Contatos** | Todos os leads, com a opção de adicionar um novo contato. |
| **Funil** | O vendedor ou o dono altera as **etapas** e as **tags** do funil da própria loja. |
| **Admin** | Controla quem tem acesso e permite convidar pessoas para o CRM. |

### Recursos de Conversas (pedidos em 2026-11-12)

- **Áudio:** o vendedor grava e envia áudio para o cliente direto pelo CRM.
- **Desfazer envio:** cada mensagem espera **5 segundos** antes de sair, com um botão "Desfazer" para o vendedor corrigir se mandou errado.

### Fases do lead (pedidas em 2026-11-12)

Primeiro contato → Em contato → Proposta enviada → Em negociação → **Follow-up** (laranja) → **Vendido** (verde) / **Perdido** (vermelho, pede o motivo).
Follow-up é uma fase própria, logo depois de "Em negociação" (pedido de 2026-11-12). Também existe uma tag "Follow-up" para marcar leads em outras fases.

### Tags (pedidas em 2026-11-12)

- **Andamento:** Primeiro contato, Agendado, Follow-up.
- **Origem** (de onde o lead veio): Meta, Google, Site, Indicação.
- **Data de entrada:** dia/mês/ano, criada automaticamente quando o lead chega, para controle.
- As tags aparecem nos cartões de Negócios, na lista de Conversas e na ficha do lead.

### Outros pedidos (2026-11-12)

- **Conversas:** filtrar por tag e por data; atribuir o lead a um vendedor na ficha do lead.
- **Orçamentos:** o orçamento é feito para um lead selecionado. O botão "**Enviar orçamento**" manda o orçamento para esse lead dentro do CRM (na conversa dele).
  O desconto é sempre em **porcentagem**, tanto por item quanto no desconto geral.
- **Orçamentos (campos):**
  - **Nome do cliente** (obrigatório) e **Arquiteto** (opcional), porque às vezes o cliente vem com arquiteto.
  - **Razão social e CNPJ da empresa:** são os dados **da loja** que envia o orçamento ao cliente (confirmado em 2026-11-12). Se a loja tiver mais de um CNPJ, escolhe qual usar.
  - Os dados da empresa (razão social e CNPJ, um ou mais) são cadastrados **uma vez no Admin** e já aparecem preenchidos no orçamento (aprovado em 2026-11-12).
    **Pendente no Paper:** desenhar a seção "Dados da empresa" no Admin.
  - **Forma de pagamento:** Pix, Cartão de crédito (com número de parcelas), Boleto ou Dinheiro.
  - **Validade:** 7, 15 ou 30 dias, mostrando a data final.

### Negócios: como mexer no quadro (pedidos em 2026-11-12)

- **Mudar a fase arrastando o cartão** para outra coluna. Perto da borda da tela, o quadro rola sozinho.
- **"Mãozinha":** clicar no fundo do quadro, segurar e arrastar rola para os lados.
- Na visão **Lista**, a fase pode ser trocada numa caixinha (alternativa para teclado e celular).
- **Busca** por nome (sem diferenciar acentos) ou por **telefone**, em qualquer formato, porque o número é único.

### Catálogo (pedido em 2026-11-12)

- ~~Cada produto tem uma tag de tipo solta.~~ Substituído no mesmo dia: com muitos produtos, as tags soltas ficariam bagunçadas.
- **Classificação em dois níveis:**
  1. **Categoria** do produto: Mesa, Cadeira, Sofá, Rack, Guarda-roupa…
  2. **Tipo** dentro da categoria. Exemplo: Mesa → Mesa de lâmina, Mesa de vidro, Mesa de madeira maciça…
- **Filtro:** primeiro escolhe a categoria e depois o tipo. A lista de tipos só mostra os tipos daquela categoria. Também dá para filtrar só pela categoria.
- **Cadastro de produto:** campo Categoria e depois campo Tipo, que depende da categoria. Dá para criar um tipo novo dentro da categoria escolhida.
- O filtro por **ambiente** e por estoque baixo continua.
- **Pendente no Paper:** a tela ainda mostra a versão com tags soltas. Atualizar quando o limite do Paper renovar.

### Pontos em aberto

- Como funciona o orçamento de **móveis planejados**, que não vem de um catálogo pronto (ambientes, medidas, projeto).
- O vendedor também pode alterar o funil, ou só o dono? Por enquanto ficou "vendedor ou dono".
- Ligação real com o WhatsApp: exige a API oficial do WhatsApp Business (Meta). Decidir na implementação, não afeta o desenho.

## Convencional x Planejado

| | Móveis convencionais | Móveis planejados |
|---|---|---|
| Venda | _(hipótese)_ produto pronto, de mostruário ou catálogo | _(hipótese)_ projeto sob medida |
| Etapas comuns | _(hipótese)_ atendimento → orçamento → venda → entrega | _(hipótese)_ atendimento → medição → projeto → orçamento → aprovação → produção → montagem |
| Orçamento | _(hipótese)_ itens e quantidades | _(hipótese)_ ambientes, versões do projeto, medidas |
| Prazo | _(hipótese)_ curto, depende de estoque | _(hipótese)_ longo, depende de fábrica e montagem |
| Pós-venda | _(hipótese)_ entrega e assistência | _(hipótese)_ montagem, ajustes, assistência |

_A confirmar com a rotina real das lojas._

## Regras importantes

- Cada loja só pode ver e alterar **os próprios** clientes e orçamentos.

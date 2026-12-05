# Decisões

> Registro das decisões e das telas aprovadas. Cada item tem data. Só entra como
> "aprovado" o que eu aprovar explicitamente.

## Decisões gerais

- **2026-11-12** — Ordem de trabalho: entender a rotina → desenhar no Paper → aprovação → implementar.
- **2026-11-12** — Visual em **azul e branco**. Tom de azul **em aberto**: mostrar duas opções de azul na mesma tela no Paper para escolha.
- **2026-11-12** — **Azul escolhido: Azul A (Marinho).** Menu lateral `#0F2A4C`, destaque/botões `#1F5AA6`, fundo claro `#EAF1F9`.
  Base: branco `#FFFFFF`, texto `#0E1726`, cinza `#5B6676`, linhas `#E3E8EF`, fundo de página `#F6F8FB`.
  Alertas: âmbar `#C2410C` ("parado"), verde `#15803D` ("ganho"). O Azul B (Cobalto) foi descartado.
- **2026-11-12** — Código fica em repositório **privado** `crm-moveis` no GitHub; uma versão salva a cada etapa aprovada.
- **2026-11-12** — `contexto/sobre-mim.md` fica só no computador (fora do GitHub).

- **2026-11-12** — Primeiro problema a resolver: **clientes que somem depois do orçamento** (follow-up de orçamentos).
- **2026-11-12** — Usuários: vendedores (principal) e donos da loja.
- **2026-11-14** — **Novo foco do CRM:** lojas que vendem **produto pronto e serviço já definido** — móveis convencionais,
  decoração, luminárias, tapetes, cabeceiras, mesas, marmorarias, cortinas e materiais de construção.
  **Móveis planejados saem do foco.** O campo "Interesse" (planejado/convencional) foi retirado dos Contatos e do banco.
- **2026-11-14** — **Etapa 5 (WhatsApp):** usar só a **API oficial da Meta**, com os dois modos no mesmo botão
  "Conectar WhatsApp": **coexistência** (a loja continua usando o WhatsApp Business no celular) e **número só da API**.
  Lojas que não conectarem continuam usando o CRM sem WhatsApp. Conexão não oficial (QR Code/WhatsApp Web) descartada
  (risco de bloqueio do número). A empresa do CRM ("Lume") será aberta como **MEI** e vai pedir o programa
  **Tech Provider** da Meta; enquanto a Meta analisa, a etapa 5 é programada e testada com o número de teste da Meta.
- **2026-11-14** — Empresa do CRM: **Lumi**, aberta primeiro como MEI no nome do sócio, com a ideia de passar para **ME**
  (mesmo CNPJ) assim que possível, com contador. Prioridade agora: **CRM no ar** para fechar a primeira loja.
- **2026-11-14** — Nome do produto: **Lumi CRM**. Hospedagem: **Cloudflare** (Workers + OpenNext), testada no computador
  com todas as telas funcionando; para isso o `cacheComponents` do Next.js foi desligado.
- **2026-11-15** — Endereço do CRM: **https://lumidev.com.br** (domínio do registro.br com DNS na Cloudflare, ligado ao Worker
  `lumi-crm`). O workers.dev continua ligado como reserva. Supabase (Site URL e Redirect URLs) e Turnstile atualizados.
  Portfólio da Meta: **Lumidev**; nas páginas legais aparece o nome empresarial do MEI + "(Lumidev)".
- **2026-11-15** — E-mail profissional **contato@lumidev.com.br** no **Zoho** (plano Standard pago, ~R$ 16/mês; o plano grátis
  não está disponível para a conta). O repasse grátis da Cloudflare foi descartado porque não envia e-mails.
- **2026-11-15** — Verificação da empresa na Meta **enviada** (CCMEI para o nome; Cartão CNPJ para o telefone; confirmação por
  e-mail @lumidev.com.br e WhatsApp). A Receita mostra o celular sem o 9 da frente; se a Meta recusar por isso, reenviar.
- **2026-11-15** — Ajustes no CRM: relatório da equipe (diário, semanal e mensal, com planilha, só o dono vê); filtros e
  páginas de 50 em Orçamentos; várias formas de pagamento; acabamento, cor e fornecedor (só a equipe vê) nos produtos; SKU
  opcional; ambiente personalizado; catálogos de fornecedor sem "tipo" e aceitando imagens e Office (até 50 MB, limite do
  Supabase grátis); barra lateral só fecha no ×; "ver senha"; botões do tema escuro corrigidos.
- **2026-11-15** — Meta **recusou** a 1ª verificação da empresa: a razão social não aparecia no site. Correção: rodapé da tela de
  entrar com razão social, CNPJ, cidade e e-mail; domínio **lumidev.com.br verificado** no portfólio (registro TXT na Cloudflare).
  Verificação **reenviada** no mesmo dia.
- **2026-11-15** — Etapa 5, parte 1 (receber mensagens) programada: função `whatsapp-webhook` na Supabase, webhook ligado no app
  Lumi CRM (campo `messages`), número de teste (+1 555 151-8768) ligado à loja de testes "Lumi móveis". O número de teste
  **não envia** para celulares do Brasil (erro 130497); para testar envio, usar um **chip brasileiro** da Lumi. Mensagens reais
  só chegam depois de **publicar o app** (ícone em `ferramentas/lumi-crm-icone-1024.png`).
- **2026-11-16** — Etapa 5 avançou (programado e aplicado): enviar pelo WhatsApp (✓✓, janela de 24 h), receber fotos/áudios/arquivos,
  mensagens modelo (Admin › Mensagens modelo), gravar áudio com pausar/ouvir e player no estilo do WhatsApp, orçamento em PDF como
  documento, Admin › WhatsApp com "Conectar com a Meta" (Embedded Signup, coexistência e número só do CRM) e avisos com o CRM fechado
  (Web Push, respeitando "ver só os próprios leads"). Falta: aprovação da Meta, publicar o app, chip brasileiro + token, configuração do
  "Login do Facebook para Empresas" (NEXT_PUBLIC_META_APP_ID e NEXT_PUBLIC_META_CONFIG_ID na Cloudflare), e-mail pelo Zoho (SMTP).
  A importação do histórico e dos contatos da coexistência (webhooks history e smb_app_state_sync) ainda não grava no CRM.
- **2026-11-16** — **Assistente de IA no WhatsApp (próxima etapa)**, aprovada sem desenho no Paper (a usuária pediu para ver
  direto no servidor local e publicar depois). Requisitos:
  - Cada loja liga/desliga e escolhe **quando** a IA responde: sempre, só fora do horário da loja, ou só no primeiro contato
    (até passar para o vendedor), com horários configuráveis.
  - Funções que o dono escolhe ligar: qualificar o lead (tags), mostrar produtos e preços, montar orçamento, agendar visita,
    passar para humano (pedido do cliente, reclamação, desconto acima do limite, lead pronto).
  - **Agendamento:** a IA escolhe com o cliente o melhor dia/horário dentro do horário de visitas da loja e confirma;
    o negócio vai para "Agendado" e **só os donos** são avisados/veem.
  - Mensagens da IA marcadas com selo "IA"; botão "Assumir conversa" para o vendedor; a IA se apresenta como assistente
    virtual; só fala da loja (regra da Meta contra IA de uso geral); responde só dentro da janela de 24 h.
  - Modelo: Claude (Anthropic) pela API, chave só nos segredos da Supabase. Sugestão de teste: Claude Sonnet 5.5
    (custo estimado ~R$ 0,30–0,40 por conversa de ~10 recados; Haiku 5.5 ~R$ 0,02; Opus 5.5 ~R$ 0,60–0,80).
  - LGPD: incluir o fornecedor de IA como operador na Política de privacidade.
- **2026-11-16** — **Assistente IA aprovada pela prévia local** (sem Paper, a pedido da usuária), com referência em prints de outro CRM
  e no arquivo de instruções da usuária (adaptado de planejados para produto pronto). Aba "Assistente IA" logo abaixo de Contatos,
  com menu interno: Visão geral (números de 30 dias e situação de cada parte), Testar a assistente (sem gravar nem enviar),
  Instruções (ficha guiada em 5 blocos que gera o texto, ou texto livre), Resposta automática (quando, horário da loja, tamanho,
  espera, máximo de respostas, funções), Passar para a equipe (fila ou vendedor), Agendamento (horário de visitas, etapa do funil,
  visitas só para donos), Retomar cliente parado (a cada 10 min pelo pg_cron, segredo no Vault), Base de conhecimento e Consumo.
  Conversas: selo "✦ IA" e botão "Assumir conversa"/"Devolver para a IA". Regras fixas da Lumi ficam no servidor
  (`whatsapp-webhook/ia.ts`). Modelo escolhido pela usuária: Claude Haiku 5.5 (~R$ 0,02 por conversa), trocável pelo segredo IA_MODELO.
- **2026-11-16** — Assistente IA fica **pausada até o primeiro cliente** (a Lumi paga os créditos da Anthropic e não vai investir
  antes disso). A aba continua no CRM como vitrine. Faltam para ligar: chave ANTHROPIC_API_KEY, publicar a função whatsapp-webhook
  nova, migração do agendador + segredo IA_CRON_SEGREDO. Mais para frente: limite de mensagens de IA por plano (referência: planos
  com 2.000 / 5.000 / 10.000 mensagens de IA por mês).
- **2026-11-17** — Número oficial da Lumi (+55 19 99030-2116, chip novo) cadastrado como "Número só para o CRM" na conta de
  WhatsApp real da Lumidev (WABA 2043422429698240) e ligado à loja Lumi móveis com token permanente de usuário do sistema
  ("Lumi CRM Servidor"). O "Conectar com a Meta" mostra "Lumidev não pode integrar clientes" até a análise do app ser aprovada.
  Áudio do CRM sai em OGG/Opus com voice: true (chega como mensagem de voz). Análise do app (Tech Provider independente) preenchida
  com 2 vídeos. **Aba "Assistente IA" escondida do menu até a aprovação** (src/lib/abas.ts; a tela continua em /assistente).
- **2026-11-17** — Token de 60 dias resolvido na raiz: nova configuração do "Login do Facebook para Empresas"
  ("Conectar WhatsApp permanente", ID 1805254920595158) com token de usuário do sistema que **nunca expira**, só WhatsApp Cloud API,
  permissão de ativo padrão (Gerenciar). NEXT_PUBLIC_META_CONFIG_ID trocado na Cloudflare e no .env.local. Admin › WhatsApp avisa
  "A conexão com o WhatsApp caiu" quando a Meta recusa o token (ex.: loja removeu o acesso). A configuração antiga (60 dias) ficou sem uso.
- **2026-11-17** — E-mails do login saem pelo **Zoho** (contato@lumidev.com.br, SMTP smtppro.zoho.com:465, senha de aplicativo
  só no painel da Supabase), resolvendo o limite do e-mail padrão da Supabase (importante para o avaliador da Meta conseguir se
  cadastrar). Modelos em português com a marca (crm/supabase/emails): confirmar cadastro ("Olá, {nome}!"), redefinir senha e trocar
  e-mail. Nos e-mails a marca é feminina ("na Lumi CRM"); no CRM e no site fica como está. "Esqueci minha senha" feito (/esqueci-senha → e-mail → /nova-senha).
- **2026-12-05** — **Meta APROVOU a análise do app Lumi CRM** (whatsapp_business_messaging, whatsapp_business_management e
  public_profile). O "Conectar com a Meta" (Embedded Signup, coexistência e número só do CRM) fica liberado para qualquer loja.
  Aba "Assistente IA" de volta ao menu. Pendente: remover a conta de teste do analista da equipe da Lumi móveis.
- **2026-12-05** — Coexistência completa: o webhook grava o **histórico** (até 6 meses, chega uma vez só, em lotes; entra como
  lido e sem avisos) e os **contatos do celular** (nome só substitui contato salvo apenas com o número; remover no celular não apaga
  do CRM). Contatos vindos do histórico não viram negócio no funil sozinhos. Testado com simulação no banco. Campos do webhook
  assinados no app: messages, smb_message_echoes, history, smb_app_state_sync, account_update (antes só messages e account_update).
- **2026-12-04** — O Zoho bloqueou o envio por SMTP ("554 5.7.8 Access Restricted"); o Zoho continua só como caixa de e-mail.
  E-mails do sistema passam a sair pelo **Resend** (domínio lumidev.com.br verificado, região São Paulo; registros DKIM/SPF/DMARC
  na Cloudflare; SMTP smtp.resend.com:465, usuário "resend", chave só nos segredos). Convite da equipe agora chega **por e-mail**
  (função enviar-convite, segredo RESEND_API_KEY); "Copiar link" fica de reserva. Cadastro mostra o motivo real do erro.
  Conta de teste para o analista da Meta (Gmail próprio, dona da loja Lumi móveis) colocada nas instruções de teste do app;
  **remover da equipe depois da aprovação**.
- **2026-12-02** — Cliente para fechar antes da aprovação da Meta: caminho combinado é o **app próprio da loja** (app criado na BM
  da cliente, uso próprio, sem análise), número só para o CRM, e ligar o número à loja pelo SQL (como o número da Lumi). Se depois
  migrar para coexistência, o histórico continua no CRM (o app do celular começa vazio).
- **2026-11-16** — Prévia local: o antivírus do computador inspeciona HTTPS e o Node não confiava no certificado (login voltava
  para /entrar). Solução: `NODE_OPTIONS=--use-system-ca` no `.claude/launch.json`.
- **2026-11-16** — Conversas abre só com a lista (a conversa abre ao clicar); bolinha verde com o número de mensagens não lidas,
  zerada para a equipe toda ao abrir (função marcar_conversa_lida). Abrir no CRM não manda "visto" ao cliente.
- **2026-11-16** — Pendente: conectar o número da Lumi (já no WhatsApp Business) pelo "Conectar com a Meta" em modo coexistência
  na loja Lumi móveis (substitui o número de teste); tratar o vencimento do token de 60 dias.
- **2026-11-16** — App Lumi CRM **publicado** na Meta. Conta de teste assinada no app (POST /{waba}/subscribed_apps): as mensagens
  reais passaram a chegar no CRM. "Login do Facebook para Empresas": configuração criada pelo modelo do Cadastro Incorporado do
  WhatsApp (token do usuário do sistema, **expira em 60 dias**), ID 2046313612713360; NEXT_PUBLIC_META_APP_ID e
  NEXT_PUBLIC_META_CONFIG_ID na Cloudflare. Pendente: tratar o vencimento do token (avisar o dono para reconectar).
- **2026-11-16** — ✅ **Verificação da empresa APROVADA pela Meta** (portfólio Lumidev, CNPJ do MEI). Próximos passos: publicar o app,
  configurar o "Login do Facebook para Empresas", análise do app (vídeo + permissões) e verificação de acesso (Tech Provider).
- **2026-11-16** — Verificação da empresa **reenviada pela 3ª vez**, com o site novo e confirmação por **verificação de domínio**.
- **2026-11-16** — Meta **recusou de novo** a verificação (razão social no site). Decisão: página inicial pública em lumidev.com.br
  apresentando o Lumi CRM e a empresa (razão social, nome comercial Lumidev, CNPJ, e-mail, Campinas/SP; **sem o endereço da casa**).
  Visitante vê o site; quem está logado vai direto para o CRM. Estilo inspirado no site de referência viamotriz.com.br (sem copiar).
- **2026-11-15** — **Telas da etapa 5 aprovadas** (4 quadros no Paper, ver "Telas aprovadas"). Liberado programar a etapa 5.

## Etapas concluídas

- **2026-11-13 — Etapa 1 aprovada (base do app).** Código em `crm/` (Next.js + Tailwind): menu lateral, cores aprovadas e tela Negócios
  com 7 fases, tags, alerta de parados, kanban e lista, arrastar cartões entre fases (com rolagem automática perto da borda),
  "mãozinha" no fundo, troca de fase pela lista e busca por nome ou telefone. Dados ainda de exemplo.
- **2026-11-13 — Etapa 2 aprovada (banco e login).** Supabase com tabelas lojas, membros, fases, contatos e negócios,
  RLS por loja em todas (teste `crm/supabase/testes/isolamento_lojas.sql` passou), cadastro da loja com confirmação de e-mail,
  login/sair, "+ Novo negócio" e mudança de fase salvos no banco, colunas ocupando a tela toda e "mãozinha" nos botões.
  Migrações em `crm/supabase/migrations/`, aplicadas pelo SQL Editor do Supabase (a CLI não conectou nesta rede).
- **2026-11-14 — Etapa 3 aprovada (Contatos, Funil e editar negócios).** Painel de edição ao clicar no cartão
  (fase, valor, tag, vendedor, observação, apagar) e botão "Cliente respondeu hoje" (zera o alerta de parado).
  Aba Contatos (lista, busca, novo contato com origem, interesse e observação). Aba Funil (renomear, reordenar,
  prazo de alerta, adicionar/apagar etapas, "Desfazer alterações") e tags da loja editáveis (tabela `tags` com RLS).
  Troca de aba com esqueleto de carregamento. Teste de isolamento ampliado (tags, fases, loja duplicada) passou.
- **2026-11-14 — Etapa 4 aprovada (Catálogo, Orçamentos e Conversas no CRM).**
  - Admin: Dados da empresa (razão social e CNPJ validado; só o dono altera).
  - Catálogo: produtos com foto, SKU, estoque, preço e Categoria → Tipo, com filtros; catálogos de fornecedores em PDF
    (pasta privada no Storage) com filtros e envio ao cliente.
  - Orçamentos: lista, editor (itens do catálogo ou avulsos, desconto em %, frete, empresa, arquiteto, pagamento, validade),
    numeração por loja, PDF para impressão. "Enviar orçamento" coloca na conversa do lead e leva o negócio a "Proposta enviada".
  - Conversas (adiantada da etapa 5, sem WhatsApp): lista com filtros por tag e data, mensagens com 5 s para desfazer,
    cartões de orçamento e catálogo, ficha com fase e vendedor. Mensagens ficam "aguardando WhatsApp" até a etapa 5.
  - Teste de isolamento ampliado (empresas, produtos, orçamentos, catálogos, mensagens) passou.
- A **etapa 5** passa a ser só a **conexão com o WhatsApp oficial** (enviar e receber de verdade, áudio, PDF anexo).
- **2026-11-14 — Etapa 6 concluída (feita antes da 5).**
  - Admin: equipe (papéis, remover; a loja nunca fica sem dono), convites por link (7 dias, só o e-mail convidado aceita),
    permissões dos vendedores garantidas pelo banco (ver só os próprios leads, editar funil, limite de desconto, exportar).
  - Dashboard: vendas do mês com comparação, leads novos e % de anúncios, taxa de fechamento, parados e valor em risco,
    funil agora, ranking da equipe e "Retomar hoje"; filtros por mês e vendedor (contas com testes).
  - Contatos com "Exportar planilha"; Funil só leitura sem permissão; orçamento não perde itens se a gravação falhar.
  - Revisão de segurança com correções (tabela acima). Teste de isolamento com vendedor convidado passou.
- **Próximo:** etapa 5 (WhatsApp oficial) e as pendências de publicação (CAPTCHA, limites de pedidos, hospedagem).

## Revisão de segurança (2026-11-14, skill security-audit em modo focado + segundo agente independente)

Escopo: quem pode ver ou alterar dados de cada loja (RLS), convites, permissões de vendedor, Storage e rotas.
**Resultado: nenhuma loja consegue ler ou alterar dados de outra; nenhum visitante sem login lê dados.**

| Achado | Gravidade | Correção |
|---|---|---|
| "Ver só os próprios leads" escondia só negócios; vendedor ainda via contatos, conversas e orçamentos dos colegas | média (dentro da loja) | RLS com `ve_contato` / `ve_orcamento` (migração `…211944`) |
| Limite de desconto burlável baixando o preço ou somando desconto do item + geral | média (dentro da loja) | `desconto_total_item` no gatilho do banco + mesma conta na tela |
| Histórico das conversas editável; mensagem falsa "do cliente"; autor e data da fase forjáveis | baixa | sem UPDATE/DELETE em mensagens; envio só como loja → cliente em nome de quem está logado; `fase_desde` e `criado_por` definidos pelo banco |
| Redirecionamento para outro site no link de confirmação de e-mail (`/\t/…`) | baixa | `auth/callback` confere a origem com `new URL` |
| Funções de permissão respondiam sobre outra loja (só 2 configurações, sem dados) | informativa | `eh_membro` no começo de `ve_negocio` e `pode_editar_funil` |
| "Exportar contatos" só esconde o botão | informativa | texto do Admin deixa isso claro |
| Convite confia no e-mail da conta | resolvido | "Secure email change" ligado (conferido no painel); "Confirm email" ligado (o cadastro exigiu confirmar o e-mail). Senha mínima no Supabase passou de 6 para 8, igual à tela |

**Pendências antes de publicar o CRM para as lojas (rate limit):**
- Login/cadastro: o Supabase Auth já tem limites de tentativas; conferir os valores em Authentication → Rate Limits.
- Ligar CAPTCHA (Turnstile ou hCaptcha, suportados pelo Supabase) no login e no cadastro, contra criação de contas em massa.
- Configurar limite de pedidos por pessoa na hospedagem quando o app for publicado. Hoje não há limite no app/API;
  o risco é menor porque um usuário logado só alcança os dados da própria loja (RLS).

## Banco de dados (Supabase)

- **2026-11-13** — Projeto Supabase **"Lumi CRM"** (nome provisório; "Lumi" é candidato a nome do produto), região **West US (Oregon)**.
  Motivo: o painel do Supabase só oferece regiões gerais (Americas/Europe/Asia-Pacific), sem opção de São Paulo. Pode ficar um pouco mais lento.
- O projeto foi criado com "Automatically expose new tables" marcado. A primeira migração desfaz isso
  (`alter default privileges ... revoke`), e cada tabela recebe acesso explícito, com RLS por loja.
- A senha do banco fica só com o usuário. As chaves do projeto ficam em `crm/.env.local`, fora do GitHub.

## Plano de implementação (aprovado em 2026-11-12)

Tecnologia sugerida: **Next.js** (site/app em React) + **Tailwind** (estilos) + **Supabase** (banco Postgres, login,
arquivos de áudio e regras que isolam os dados de cada loja).

1. **Base do app:** menu lateral, cores e telas com dados de exemplo, começando por Negócios. Roda no computador, sem nenhuma conta.
2. **Banco e login:** lojas, usuários, papéis (dono/vendedor) e isolamento entre lojas. Precisa de conta grátis no Supabase.
3. **Contatos, Negócios e Funil** funcionando de verdade, com tags, fases e o alerta de 3 dias.
4. **Catálogo e Orçamentos:** Categoria → Tipo, desconto em %, dados da empresa e PDF.
5. **Conversas com WhatsApp:** API oficial do WhatsApp Business (Meta), com áudio e 5 s para desfazer. Exige conta Meta e pode ter custo.
6. **Dashboard, Admin e revisão de segurança** com a skill `security-audit`.

Cada etapa termina com sua aprovação e uma versão salva no GitHub.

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

## Histórico das propostas (aprovadas em 2026-11-12, ver abaixo)

**2026-11-12** — Primeira versão das telas, na página **"CRM — Telas v1"** do arquivo CRM-Moveis no Paper.
A estrutura foi inspirada na Kommo (menu lateral, funil em kanban, conversas no centro), com visual e marca próprios.

- **Opções de azul**, aplicadas à mesma tela (Negócios):
  - `Negócios — kanban (Azul A)`, Marinho: menu `#0F2A4C`, destaque `#1F5AA6`.
  - `Negócios — kanban (Azul B)`, Cobalto: menu `#0B2FA8`, destaque `#2F6BFF`.
- **Demais telas** (no Azul A, até a escolha do tom): `Conversas`, `Dashboard`, `Contatos — lista`,
  `Orçamentos — novo`, `Catálogo`, `Funil — etapas e tags`, `Admin — equipe e acessos`.
- A tela Conversas inclui envio de áudio e a espera de 5 segundos com o botão "Desfazer".
- **Ajustes de 2026-11-12:** Negócios com 6 fases (Perdido em vermelho); tags de andamento, origem e data;
  filtro por tag e data e atribuição de vendedor em Conversas; Orçamentos com lead selecionado, botão
  "Enviar orçamento" e desconto em %. Funil, Dashboard e Contatos foram alinhados às novas fases.
- **2026-11-12** — Orçamentos ganhou: nome do cliente, arquiteto (opcional), razão social e CNPJ da empresa, forma de pagamento e validade.
  Confirmado: a razão social e o CNPJ são **da loja**, que os passa para o cliente no orçamento.
- **2026-11-12** — Os dados da empresa são cadastrados uma vez no **Admin** e vêm preenchidos no orçamento.
  *Ainda não aplicado no Paper*; fazer quando o limite renovar.
- **2026-11-12** — Catálogo ganhou o filtro por tipo de produto, a coluna "Tipo" e o painel "Novo produto" com a tag de tipo.
- **2026-11-12** — Catálogo vai usar **Categoria → Tipo** (ex.: Mesa → Mesa de vidro) em vez de tags soltas.
  *Ainda não aplicado no Paper* por causa do limite semanal; fazer quando o limite renovar.
- **2026-11-12** — Nova fase **Follow-up** depois de "Em negociação" (7 fases no total), aplicada em Negócios, Funil, Dashboard e Contatos.

## Telas aprovadas

**2026-11-12** — Aprovadas todas as telas da página "CRM — Telas v1", no Azul A (Marinho), com a liberação para começar a programar.
Duas mudanças também foram aprovadas e entram direto no código, sem passar antes pelo Paper (limite semanal):
o Catálogo com **Categoria → Tipo** e a seção **Dados da empresa** no Admin.

| Data | Tela | Quadro no Paper ("CRM — Telas v1") | Observações |
|---|---|---|---|
| 2026-11-12 | Dashboard | `Dashboard (Azul A)` | Gráfico com 7 fases + Perdido |
| 2026-11-12 | Conversas | `Conversas (Azul A)` | Áudio, 5 s para desfazer, filtro por tag/data, atribuir vendedor |
| 2026-11-12 | Negócios | `Negócios — kanban (Azul A)` | 7 fases; Perdido em vermelho; tags de andamento, origem e data |
| 2026-11-12 | Contatos | `Contatos — lista (Azul A)` | Painel "Novo contato" |
| 2026-11-12 | Orçamentos | `Orçamentos — novo (Azul A)` | Lead, cliente, arquiteto, empresa, pagamento, validade, desconto em % |
| 2026-11-12 | Catálogo | `Catálogo (Azul A)` | No código: Categoria → Tipo em vez de tags soltas |
| 2026-11-12 | Funil | `Funil — etapas e tags (Azul A)` | Etapas com alerta de parado; tags |
| 2026-11-12 | Admin | `Admin — equipe e acessos (Azul A)` | No código: + seção Dados da empresa |
| 2026-11-15 | Etapa 5: conectar WhatsApp | `Admin — Conectar WhatsApp (Azul A)` | Coexistência (recomendado) ou número só do CRM; botão "Conectar com a Meta" |
| 2026-11-15 | Etapa 5: janela fechada | `Conversas — WhatsApp ligado, janela fechada (Azul A)` | Status ✓✓; aviso de 24 h; escolher mensagem modelo. Uma tela só para os dois modos (variação "responder pelo celular" descartada) |
| 2026-11-15 | Etapa 5: gravar áudio | `Conversas — gravando áudio (Azul A)` | Tempo, onda, apagar, pausar, "Enviar áudio"; janela aberta em verde |
| 2026-11-15 | Etapa 5: mensagens modelo | `Admin — Mensagens modelo (Azul A)` | Lista com tipo, custo e situação (aprovada, em análise, recusada) + prévia com campos automáticos |
| 2026-11-16 | Site público (página inicial) | Prévia local no navegador (o Paper atingiu o limite semanal; a usuária escolheu aprovar pela prévia) | Fundo marinho escuro, degradê do logo, prévia do CRM, problema em 3 momentos, recursos, 3 passos, quem somos com razão social/CNPJ/e-mail/cidade (sem endereço), botões para cadastro e login, efeitos de luz, brilho e rolagem |

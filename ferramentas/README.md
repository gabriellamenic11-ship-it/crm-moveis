# Ferramentas

## Paper (desenho das telas)

O Paper é onde as telas do CRM são desenhadas **antes** de qualquer código.

- Arquivo usado: **CRM-Moveis** (no Paper).
- O Claude desenha as propostas direto nesse arquivo, usando a skill `design-crm-moveis`.
- Cada tela fica em um quadro (artboard) com nome claro, por exemplo `Clientes — lista (Azul A)`.

### Como revisar uma proposta

1. Abra o aplicativo Paper e o arquivo **CRM-Moveis**.
2. Procure os quadros que o Claude avisou na conversa.
3. Para comentar algo específico, use os comentários do Paper sobre o próprio quadro,
   ou escreva na conversa com o Claude.
4. Quando estiver tudo certo, diga claramente na conversa: **"aprovo a tela X"**.
   O Claude registra em `contexto/decisoes.md` e salva uma versão no GitHub.

> Para o Claude conseguir mexer no arquivo, o Paper precisa estar aberto no computador.

## Prévia no VS Code (quando houver código)

_Ainda não há código: a programação só começa depois da aprovação das telas._
Quando houver, os passos serão:

1. Abra o **VS Code**.
2. Menu **File → Open Folder…** e escolha a pasta `CRM-Moveis`.
3. Abra o terminal do VS Code: menu **Terminal → New Terminal**.
4. Digite o comando de prévia que o Claude indicar (será registrado aqui, por exemplo `npm run dev`).
5. Abra no navegador o endereço que aparecer (algo como `http://localhost:5173`).

Esta seção será atualizada com o comando exato quando o projeto tiver código.

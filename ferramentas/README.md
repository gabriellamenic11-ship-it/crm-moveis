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

## Prévia no VS Code

O código do app fica na pasta **`crm/`** (Next.js + Tailwind).

1. Abra o **VS Code**.
2. Menu **File → Open Folder…** (em português: **Arquivo → Abrir Pasta…**) e escolha a pasta `CRM-Moveis`.
3. Abra o terminal do VS Code: menu **Terminal → New Terminal** (**Terminal → Novo Terminal**).
4. Digite este comando e aperte Enter:
   ```
   npm.cmd --prefix crm run dev
   ```
   Use `npm.cmd` (e não só `npm`): no Windows, o terminal PowerShell bloqueia o `npm.ps1` por segurança.
   O `npm.cmd` faz a mesma coisa sem precisar mudar nenhuma configuração do computador.
5. Quando aparecer `Ready`, abra no navegador: **http://localhost:3000**
   (no VS Code, segure **Ctrl** e clique no endereço que aparece no terminal).
6. Para desligar a prévia: clique no terminal e aperte **Ctrl + C**.

Na primeira vez em um computador novo, rode antes `npm.cmd --prefix crm install` para baixar as bibliotecas.

### Outros comandos

| Comando | Para quê |
|---|---|
| `npm.cmd --prefix crm test` | Roda os testes das regras (alerta de 3 dias, datas, valores) |
| `npm.cmd --prefix crm run build` | Confere se o app compila sem erros |

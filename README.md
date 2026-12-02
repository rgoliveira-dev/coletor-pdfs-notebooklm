# 📄 Coletor de PDFs para NotebookLM

Gera **PDFs pesquisáveis** a partir de páginas web para você importar manualmente como fontes no [NotebookLM](https://notebooklm.google.com). Feito para páginas que o NotebookLM não consegue importar diretamente (por exemplo, quando ele encontra a tela "Just a moment…" do Cloudflare).

Funciona em **macOS** e **Windows**, usando o Google Chrome já instalado no computador.

---

## Índice

1. [Para que serve](#1-para-que-serve)
2. [Como funciona](#2-como-funciona)
3. [O que ele NÃO faz](#3-o-que-ele-não-faz)
4. [Estrutura do projeto](#4-estrutura-do-projeto)
5. [Pré-requisitos](#5-pré-requisitos)
6. [Instalação no macOS](#6-instalação-no-macos)
7. [Instalação no Windows](#7-instalação-no-windows)
8. [O que muda no Windows](#8-o-que-muda-no-windows)
9. [Perfil exclusivo do Chrome](#9-perfil-exclusivo-do-chrome)
10. [Configurando o arquivo .env](#10-configurando-o-arquivo-env)
11. [Executando o projeto](#11-executando-o-projeto)
12. [Login, CAPTCHA e verificações manuais](#12-login-captcha-e-verificações-manuais)
13. [Arquivos gerados](#13-arquivos-gerados)
14. [Importando os PDFs no NotebookLM](#14-importando-os-pdfs-no-notebooklm)
15. [Atualizando os PDFs no futuro](#15-atualizando-os-pdfs-no-futuro)
16. [Interpretando o relatório JSON](#16-interpretando-o-relatório-json)
17. [Personalizando as URLs coletadas](#17-personalizando-as-urls-coletadas)
18. [Solução de problemas](#18-solução-de-problemas)
19. [Segurança e privacidade](#19-segurança-e-privacidade)

---

## 1. Para que serve

O NotebookLM é excelente para estudar e consultar fontes, mas ele falha ao importar sites protegidos por verificações antibot (Cloudflare e similares) ou com conteúdo carregado dinamicamente por JavaScript.

Este projeto resolve isso de forma transparente e sem burlar nenhuma proteção:

- abre o **Google Chrome real, em modo visível**, no seu computador;
- visita uma lista fixa de URLs (configurada em `src/sources.js`);
- quando um site pede verificação humana, **pausa e espera VOCÊ resolver** manualmente;
- extrai o **texto real** da página (não é screenshot);
- gera um **PDF pesquisável e com texto selecionável** por URL, pronto para o NotebookLM.

Por padrão vem configurado com 14 fontes sobre IA: The Rundown AI, The Neuron Daily, 11 páginas do Futurepedia e Product Hunt.

## 2. Como funciona

Para cada URL da lista, o fluxo é:

```
Abrir página no Chrome visível
        │
        ▼
Detectou "Just a moment…" / CAPTCHA / login?
        │ sim → pausa e pede sua intervenção → você resolve e pressiona ENTER
        ▼
Rola a página gradualmente (carrega conteúdo dinâmico)
        │
        ▼
Extrai o conteúdo textual (JSON-LD → <main> → <article> → seções → cards → listas)
        │
        ▼
Gera um PDF A4 pesquisável, com links clicáveis e numeração de páginas
        │
        ▼
Registra o resultado no relatório JSON e segue para a próxima URL
```

A falha de uma URL **não** interrompe as demais. Ao final, são gerados também um **PDF de índice** com a tabela de todas as fontes e um **relatório JSON** da execução.

## 3. O que ele NÃO faz

- ❌ Não automatiza o NotebookLM (a importação dos PDFs é manual).
- ❌ Não resolve CAPTCHA automaticamente nem contorna Cloudflare/antibot.
- ❌ Não automatiza login do Google.
- ❌ Não usa plugins stealth, proxies rotativos ou falsificação de fingerprint.
- ❌ Não segue links internos ou externos (não é um crawler).
- ❌ Não salva cookies, tokens, senhas ou credenciais.
- ❌ Não usa screenshots como substituto de texto.

## 4. Estrutura do projeto

```
coletor-pdfs-notebooklm/
├── package.json              # Dependências (playwright, dotenv) e script "start"
├── .env.example              # Modelo de configuração (copie para .env)
├── src/
│   ├── index.js              # Orquestrador: fluxo completo da coleta
│   ├── config.js             # Leitura e validação do .env
│   ├── sources.js            # ★ Lista das URLs coletadas (edite aqui)
│   ├── browser.js            # Abertura do Chrome (visível) e do gerador de PDF (headless)
│   ├── challenge-detector.js # Detecta telas de verificação e espera o ENTER
│   ├── page-loader.js        # Navegação e rolagem gradual da página
│   ├── extractor.js          # Extração semântica do conteúdo textual
│   ├── content-cleaner.js    # Limpeza, deduplicação e seção JSON-LD
│   ├── pdf-generator.js      # HTML limpo → PDF A4 pesquisável
│   └── report.js             # Relatório JSON da execução
└── output/                   # PDFs e relatório (criado automaticamente)
```

## 5. Pré-requisitos

| Requisito | Detalhe |
|---|---|
| Google Chrome | Instalado no local padrão do sistema |
| Node.js | Versão 18 LTS ou superior |
| npm | Vem junto com o Node.js |
| Internet | Apenas durante a coleta (os PDFs funcionam offline) |

> Não é necessário `npx playwright install`: o projeto usa o Chrome do seu computador (`channel: "chrome"`), sem baixar navegador extra.

## 6. Instalação no macOS

**Instalar o Node.js** (escolha uma opção):

```bash
# Opção A — Homebrew
brew install node

# Opção B — instalador oficial: https://nodejs.org (versão LTS)
```

**Confirmar as versões:**

```bash
node -v   # deve mostrar v18 ou superior
npm -v
uname -m  # arm64 = Apple Silicon | x86_64 = Intel (ambos funcionam)
```

**Baixar o projeto e instalar as dependências:**

```bash
git clone https://github.com/rgoliveira-dev/coletor-pdfs-notebooklm.git
cd coletor-pdfs-notebooklm
npm install
cp .env.example .env
```

## 7. Instalação no Windows

**Instalar o Node.js** (escolha uma opção):

```powershell
# Opção A — winget (Windows 10/11, no PowerShell)
winget install OpenJS.NodeJS.LTS

# Opção B — instalador oficial: https://nodejs.org (versão LTS, arquivo .msi)
```

Feche e reabra o PowerShell após instalar, então confirme:

```powershell
node -v
npm -v
```

**Baixar o projeto e instalar as dependências:**

```powershell
git clone https://github.com/rgoliveira-dev/coletor-pdfs-notebooklm.git
cd coletor-pdfs-notebooklm
npm install
Copy-Item .env.example .env
```

> Se não tiver o Git instalado, baixe o projeto pelo botão **Code → Download ZIP** no GitHub e extraia a pasta.

## 8. O que muda no Windows

**Boa notícia: o código não precisa de nenhuma alteração.** O Playwright localiza o Chrome automaticamente em ambos os sistemas. As diferenças estão apenas nos caminhos e comandos:

| Item | macOS | Windows |
|---|---|---|
| User Data Directory do Chrome | `/Users/você/Library/Application Support/Google/Chrome` | `C:\Users\você\AppData\Local\Google\Chrome\User Data` |
| Copiar o .env | `cp .env.example .env` | `Copy-Item .env.example .env` |
| Editar o .env | `open -e .env` | `notepad .env` |
| Fechar o Chrome completamente | `Cmd+Q` | Ícone do Chrome na bandeja → Sair, ou `taskkill /IM chrome.exe /F` |
| Terminal | Terminal.app | PowerShell |

**Exemplo de `.env` no Windows** (modo perfil nomeado — veja a seção 9):

```
CHROME_USER_DATA_DIR=C:\Users\SeuNome\AppData\Local\Google\Chrome\User Data
CHROME_PROFILE_NAME=Profile 2
```

> Use o caminho exatamente como aparece em `chrome://version`, com barras invertidas (`\`) mesmo. No modo recomendado (variáveis vazias), nada disso é necessário.

## 9. Perfil exclusivo do Chrome

**Nunca use seu perfil principal do Chrome com automação.**

### Modo recomendado (zero configuração)

Deixe `CHROME_USER_DATA_DIR` e `CHROME_PROFILE_NAME` **vazios** no `.env`. O projeto cria e reutiliza automaticamente um perfil exclusivo dentro da pasta do projeto (`./chrome-profile`). Nesse modo, **seu Chrome normal pode ficar aberto** — são dados totalmente separados.

### Modo alternativo (perfil nomeado do Chrome)

Se preferir usar um perfil criado dentro do seu Chrome:

1. **Criar o perfil:** Chrome → clique no seu avatar (canto superior direito) → **Adicionar** → "Continuar sem uma conta" → dê um nome como `Automacao NotebookLM`.
2. **Abrir `chrome://version`:** na janela do perfil novo, digite `chrome://version` na barra de endereço.
3. **Localizar o "Profile Path"** (Caminho do perfil). Exemplos:
   - macOS: `/Users/rodrigo/Library/Application Support/Google/Chrome/Profile 2`
   - Windows: `C:\Users\Rodrigo\AppData\Local\Google\Chrome\User Data\Profile 2`
4. **User Data Directory** = o Profile Path **sem o último componente** (a pasta-mãe de todos os perfis).
5. **Profile Directory** = o **último componente** do Profile Path (ex.: `Profile 2`).
6. Preencha os dois valores no `.env`.
7. **Feche completamente o Chrome antes de executar** (obrigatório neste modo — veja a tabela da seção 8).

> **Diferença entre os dois conceitos:** o *User Data Directory* é a pasta onde o Chrome guarda **todos** os perfis; o *Profile Directory* é a subpasta de **um** perfil específico (`Default`, `Profile 1`, `Profile 2`…).

## 10. Configurando o arquivo .env

Todas as variáveis já vêm com valores adequados no `.env.example`:

| Variável | Padrão | Função |
|---|---|---|
| `CHROME_USER_DATA_DIR` | *(vazio)* | Pasta de dados do Chrome. Vazio = perfil exclusivo automático |
| `CHROME_PROFILE_NAME` | *(vazio)* | Nome da pasta do perfil (ex.: `Profile 2`). Vazio = `Default` |
| `OUTPUT_DIR` | `output` | Pasta de saída dos PDFs e do relatório |
| `NAVIGATION_TIMEOUT_MS` | `60000` | Tempo máximo de carregamento por página |
| `MANUAL_VERIFICATION_TIMEOUT_MS` | `300000` | Tempo máximo de espera pela sua intervenção (5 min) |
| `DELAY_BETWEEN_PAGES_MS` | `5000` | Pausa entre uma URL e a próxima |
| `MAX_SCROLLS` | `20` | Máximo de rolagens por página |
| `SCROLL_DELAY_MS` | `1500` | Pausa entre rolagens |
| `MAX_ITEMS_PER_PAGE` | `500` | Máximo de itens capturados por página |

## 11. Executando o projeto

```bash
npm start
```

Uma janela do Chrome abrirá e visitará as URLs em sequência. Acompanhe o progresso no Terminal/PowerShell. **Não feche o Chrome nem o Terminal durante a execução.**

Tempo estimado com as 14 URLs padrão: 8 a 15 minutos, dependendo das verificações manuais.

## 12. Login, CAPTCHA e verificações manuais

Quando o Terminal exibir:

```
Conclua manualmente a verificação no Chrome e pressione ENTER para continuar.
```

1. Vá até a janela do Chrome aberta pelo script.
2. Resolva a verificação (desafio do Cloudflare, CAPTCHA ou login, conforme o caso).
3. Espere a página real carregar por completo.
4. Volte ao Terminal e pressione **ENTER**.

Se o site continuar bloqueando mesmo depois disso, a falha é registrada no relatório e o script segue para a próxima URL.

> ⚠️ **Limitação conhecida:** alguns sites (ex.: Product Hunt) podem entrar em *loop* de verificação com navegadores controlados por automação, mesmo com resolução manual. Isso é uma decisão do próprio site — este projeto não tenta contornar. Alternativa: abra o site no seu Chrome normal e use `Ctrl+P`/`Cmd+P` → "Salvar como PDF".

## 13. Arquivos gerados

Tudo fica em `output/`:

```
output/00-indice-das-fontes.pdf      ← tabela com todas as fontes, status e links
output/01-the-rundown.pdf
output/02-the-neuron-daily.pdf
output/03-futurepedia-home.pdf
output/04-futurepedia-productivity.pdf
...
output/14-producthunt.pdf
output/relatorio-da-coleta.json      ← relatório detalhado da execução
output/execucao.log                  ← log completo com data/hora de cada etapa
```

Cada PDF contém, na primeira página: nome da fonte, URL original, data/hora da captura, quantidade de itens e o aviso de que se trata de uma captura estática. Todos têm texto pesquisável/selecionável, links clicáveis, formato A4 e numeração de páginas.

## 14. Importando os PDFs no NotebookLM

1. Acesse [notebooklm.google.com](https://notebooklm.google.com) e entre com sua conta Google.
2. Abra um caderno existente ou clique em **Criar novo**.
3. No painel **Fontes**, clique em **Adicionar** (+).
4. Escolha **PDF** (ou simplesmente arraste os arquivos) e selecione os PDFs da pasta `output/`.
5. Dica: importe também o `00-indice-das-fontes.pdf` para o caderno ter um mapa das fontes.

## 15. Atualizando os PDFs no futuro

1. Rode `npm start` novamente — os PDFs em `output/` são sobrescritos com a captura mais recente.
2. No NotebookLM, remova as fontes antigas (menu ⋮ da fonte → **Remover**) e importe os PDFs novos.
3. A data e a hora da captura estão sempre na primeira página de cada PDF.

## 16. Interpretando o relatório JSON

O `output/relatorio-da-coleta.json` traz totais gerais e um registro por URL:

| Campo | Significado |
|---|---|
| `source_name` / `source_url` / `output_file` | Identificação da fonte |
| `status` | `sucesso`, `falha` ou `nao_executado` |
| `started_at` / `finished_at` / `duration_ms` | Tempos da coleta |
| `items_found` | Quantidade de itens (cards/blocos) capturados |
| `verification_detected` | Se uma tela de verificação foi detectada |
| `manual_intervention_used` | Se houve intervenção manual |
| `scrolls_performed` | Rolagens feitas para carregar conteúdo dinâmico |
| `error_type` / `error_message` | Detalhe da falha, quando houver |

Tipos de erro possíveis: `timeout_navegacao`, `verificacao_nao_resolvida`, `pagina_vazia`, `erro_navegador`, `erro_pdf`, `erro_desconhecido`, `nao_executado`.

## 17. Personalizando as URLs coletadas

Edite o arquivo `src/sources.js`. Cada fonte tem quatro campos:

```js
{
  order: 15,                              // posição na fila e no índice
  name: 'Nome da Fonte',                  // aparece no PDF e no relatório
  url: 'https://exemplo.com/pagina',      // URL a capturar
  outputFile: '15-exemplo.pdf'            // nome do PDF gerado em output/
}
```

Adicione, remova ou reordene entradas livremente. O índice e o relatório se ajustam sozinhos.

## 18. Solução de problemas

| Problema | Causa provável | Solução |
|---|---|---|
| "O Google Chrome parece estar aberto usando este mesmo perfil" | Chrome aberto com o mesmo User Data Directory | Feche o Chrome completamente (seção 8) ou use o modo de perfil automático |
| "O diretório informado em CHROME_USER_DATA_DIR não existe" | Caminho errado no `.env` | Confira o Profile Path em `chrome://version` (seção 9) |
| "O perfil X não foi encontrado" | `CHROME_PROFILE_NAME` incorreto | Use o último componente exato do Profile Path |
| "O Google Chrome não foi encontrado" | Chrome não instalado no local padrão | Instale em [google.com/chrome](https://google.com/chrome) |
| Falha `timeout_navegacao` | Site lento ou fora do ar | Aumente `NAVIGATION_TIMEOUT_MS` no `.env` |
| Falha `verificacao_nao_resolvida` | Cloudflare continuou bloqueando | Rode de novo; resolva com calma antes do ENTER. Veja a limitação na seção 12 |
| Falha `pagina_vazia` | Página não carregou conteúdo | Teste a URL no navegador e rode novamente |
| `npm start` não faz nada / erro de módulo | Dependências não instaladas | Rode `npm install` na pasta do projeto |
| PDF com poucos itens | Conteúdo exige mais rolagem | Aumente `MAX_SCROLLS` e `SCROLL_DELAY_MS` |
| Windows: `npm` não é reconhecido | PATH não atualizado após instalar o Node | Feche e reabra o PowerShell (ou reinicie o PC) |
| Windows: erro de política de execução no PowerShell | Restrição do PowerShell para scripts do npm | Use o **Prompt de Comando (cmd)** ou rode `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` |

## 19. Segurança e privacidade

- O perfil usado pela automação guarda o estado do navegador (inclusive sessões criadas nele). Use sempre um perfil exclusivo, sem suas contas pessoais principais.
- O projeto **não lê nem exporta** cookies, tokens ou senhas. Ainda assim, evite logar contas sensíveis no perfil de automação.
- O arquivo `.env` contém caminhos do seu usuário; ele está no `.gitignore` e **não** é enviado ao repositório.
- As pastas `output/` e `chrome-profile/` também ficam fora do Git (dados locais seus).
- Os PDFs contêm o conteúdo público das páginas na data da captura; revise antes de compartilhar.
- Respeite os termos de uso dos sites: o script visita apenas as URLs configuradas, em ritmo lento, com pausas entre páginas, e não contorna mecanismos de proteção.

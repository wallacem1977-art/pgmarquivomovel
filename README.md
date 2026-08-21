# Sistema de Arquivo Móvel

Este é um sistema de controle e gestão de Processos Administrativos (PAs) desenvolvido puramente com **HTML, CSS e JavaScript Vanilla** (Frontend) integrado a um backend em **Google Apps Script** utilizando o Google Sheets como banco de dados.

## Funcionalidades
- **Registro de Entradas e Saídas** de Processos no arquivo móvel.
- **Consulta de Histórico** de movimentações.
- **Gestão de Usuários** com controle de acesso baseado em Roles (Administrador, Usuário Normal, Consulta).
- **Backend Portátil** que independe de um servidor Node.js ou PHP.
- **Interface Responsiva** e com **Modo Escuro (Dark Mode)** integrado.

## Arquitetura do Sistema

O sistema foi pensado para ser hospedado gratuitamente e executado em qualquer ambiente web, como **GitHub Pages** ou provedores de hospedagem estática. 

- **Frontend (`index.html`, `dashboard.html` e pasta `js/`)**: Onde a interface e as lógicas de cliente residem. As credenciais e token da API ficam salvos no `localStorage` do navegador do usuário.
- **Backend (`backend/CodigoGSheets.gs`)**: Um código que deve ser inserido em seu Google Sheets via extensão "Apps Script" e publicado como Web App, tornando-se uma API RESTful particular.

## Como Configurar seu Próprio Sistema

### Passo 1: Configurando o Banco de Dados no Google Sheets
1. Crie uma nova planilha vazia no [Google Sheets](https://docs.google.com/spreadsheets/).
2. No menu superior da planilha, vá em **Extensões > Apps Script**.
3. Copie todo o conteúdo arquivo `backend/CodigoGSheets.gs` deste repositório e cole sobrepondo o código que vem na página do Apps Script.
4. Salve o arquivo no ícone de disquete.
5. No canto superior direito, clique em **Implantar (Deploy) > Nova implantação**.
6. Em "Selecionar tipo", clique na engrenagem e escolha **App da Web (Web App)**.
7. Escreva uma descrição (ex: Versão 1), verifique se "Executar como" está como "Você" e em "Quem pode acessar" selecione **Qualquer Pessoa**.
8. Clique em **Implantar** e autorize as permissões necessárias para o script manipular sua planilha do Google (ele indicará que o aplicativo não foi verificado; basta ir em Avançado -> Acessar projeto (inseguro)).
9. Você receberá uma **URL do Web App** (`https://script.google.com/macros/s/...`). **Copie essa URL!**

### Passo 2: Configurando o Frontend
1. Caso você esteja rodando este repositório localmente ou via **GitHub Pages**, abra o sistema no link oficial ou localmente através do arquivo `index.html`.
2. Para entrar a primeira vez, é necessário contornar o login padrão. Acesse diretamente `dashboard.html` caso esteja fazendo testes locais e acesse o menu **"Configurar API"**. (Na versão em produção o ideal é ter essa URL pré-configurada se o acesso for privado para seus colaboradores ou deixar que cada cliente final adicione sua URL da API).
3. Na janela de "Configurar API", cole a **URL do Web App** que você copiou no Passo 1 e salve. A URL ficará estocada no seu navegador.
4. Volte para a tela inicial. O login padrão (se for acessado pela primeira vez) sempre será o primeiro usuário criado na planilha de forma invisível. Tente logar com `admin` e `admin`.

### Passo 3: Criar um README do zero! 🎉
Seu sistema de Arquivos está pronto! Ele criará magicamente duas abas na sua planilha do Google ("Historico" e "Usuarios") assim que você ou o sistema enviar as primeiras requisições. Você pode customizar as cores pelo `css/style.css` e adicionar a logo da sua instituição substituindo o arquivo `logo.png`.

## Contribuindo
Sinta-se à vontade para enviar _Issues_ ou _Pull Requests_ sugerindo melhorias como otimizações de requisições, novos filtros ou novos níveis de permissão.

## Licença
Este sistema foi desenvolvido como uma solução de código aberto.

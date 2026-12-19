# 📸 Foto Festa

**Álbum colaborativo de festas, direto no seu Google Drive.** Os convidados leem um QR Code, tiram fotos pelo celular e elas caem numa pasta organizada por participante. Sem aplicativo, sem conta Google para o convidado e sem custo.

**Site dos convidados:** https://naiffnet.github.io/photofesta/<br>
**Painel do organizador:** https://naiffnet.github.io/photofesta/admin (atalho para o `…/exec?admin=1` do Apps Script)

## Criando uma festa

1. Abra o **painel** (link acima). No primeiro acesso, crie a senha de administrador. Depois disso, é só entrar com ela.
2. Uma única vez, em **Site dos convidados**, salve `https://naiffnet.github.io/photofesta/`.
3. Em **Nova festa**, preencha o nome (ex.: *15 anos da Mariana*) e, se quiser, mude a frase da selfie. Em seguida, clique em **Criar festa e gerar QR Code**.
4. **Baixe o cartão** com o QR Code para imprimir ou **copie o link** para mandar por WhatsApp.
5. No fim da festa, clique em **Encerrar envios**. Dá para reabrir quando quiser.

---

## Como funciona para o convidado

1. Lê o **QR Code** que está na mesa da festa.
2. Digita o **nome** e tira uma **selfie de entrada**. A selfie serve para identificar quem tirou as fotos.
3. Tira fotos ou escolhe da galeria. Elas ficam na tela, marcadas.
4. Toca numa foto para desmarcar ou marcar de novo. Depois toca em **Enviar**.

A tela mostra um contador e conquistas ("Fotógrafo(a) oficial", "Lente de ouro"…) para incentivar o convidado a fotografar mais.

## Como fica no Google Drive

```text
Foto Festa/                         ← pasta principal (criada sozinha)
  15 anos da Mariana/               ← uma pasta por festa
    Ana Souza/                      ← uma pasta por participante (fotógrafo)
      00_SELFIE_Ana-Souza_….jpg     ← selfie de entrada: identifica quem fotografou
      2026-12-19_21-03-10_Ana-Souza_x1y2.jpg
    Bruno/
    Ana Souza (2)/                  ← mesmo nome, outra pessoa
```

O celular lembra qual é a pasta do participante. Assim, todas as fotos de uma pessoa ficam juntas, mesmo que ela envie em vários momentos da festa.

## Recursos

- **Várias festas**, cada uma com pasta própria, QR Code exclusivo e um botão para encerrar ou reabrir os envios.
- **Cartão com QR Code** pronto para imprimir (1200×1700 px), gerado pelo painel.
- **Fotos otimizadas no celular**: são reduzidas para até 2560 px em JPEG antes do envio, o que deixa o envio rápido no 4G.
- **Fila com 3 tentativas** automáticas. Se ainda assim falhar, é só tocar na foto para reenviar.
- **Aviso ao sair da página** quando ainda há fotos marcadas que não foram enviadas.
- **Senha de administrador** criada no primeiro acesso. O sistema guarda só o hash SHA-256 com *salt*, nunca a senha em si.
- **Sem a faixa de aviso do Google**: a página dos convidados fica no GitHub Pages, e o Apps Script só recebe as fotos e grava no Drive.

## Arquitetura

```mermaid
flowchart LR
  QR[QR Code] --> Site["Site dos convidados<br/>GitHub Pages · docs/"]
  Site -- "GET ?api=event" --> GAS["Google Apps Script<br/>Code.gs"]
  Site -- "POST foto (JSON)" --> GAS
  GAS --> Drive[(Google Drive)]
  Admin["Painel ?admin=1<br/>Admin.html"] --> GAS
```

| Parte | Onde roda | O que faz |
|---|---|---|
| `docs/index.html` | GitHub Pages | Tela dos convidados. Busca os dados da festa e envia as fotos ao Apps Script com `fetch`. |
| `Code.gs` | Google Apps Script | Recebe as fotos (`doPost`), cria as pastas no Drive, responde à API (`?api=event`) e atende o painel. |
| `Admin.html` | Google Apps Script | Painel do organizador: criar festas, gerar os QR Codes, encerrar envios e configurar o site. |
| `Index.html` | Google Apps Script | Versão da tela dos convidados servida pelo próprio Google. Só é usada se o site externo não estiver configurado. |

Quando o endereço do site está salvo no painel, os links antigos (`…/exec?e=ID`) redirecionam sozinhos para o GitHub Pages. Por isso, os QR Codes já impressos continuam funcionando.

## Estrutura do repositório

```text
Code.gs               servidor (Apps Script)
Admin.html            painel do organizador
Index.html            tela dos convidados servida pelo Google (alternativa)
appsscript.json       manifesto do Apps Script (executa como você, acesso anônimo)
docs/                 site dos convidados publicado no GitHub Pages
  index.html
PASSO_A_PASSO.md      guia rápido de uso
opcoes-de-fundo.html  protótipo das opções visuais de fundo (não é publicado)
package.json          scripts do clasp (push/deploy)
```

## Instalação do zero

Pré-requisitos: uma conta Google, [Node.js](https://nodejs.org) e uma conta no GitHub.

```powershell
git clone https://github.com/naiffnet/photofesta.git
cd photofesta
npm install
npx clasp login
```

1. **Crie o projeto Apps Script** com `npx clasp create --type webapp --title "Foto Festa" --rootDir .`. O comando gera o `.clasp.json`, que não vai para o Git.
2. **Envie o código** com `npx clasp push --force`.
3. **Implante como App da Web**: em script.google.com, vá em **Implantar → Nova implantação → App da Web**, com *Executar como: Eu* e *Quem pode acessar: Qualquer pessoa*. Copie o URL que termina em `/exec`.
4. **Aponte o site para o seu Apps Script**: em `docs/index.html`, troque a linha `const API = '…/exec'` pelo seu URL.
5. **Ative o GitHub Pages** no seu fork: em **Settings → Pages**, escolha *Deploy from a branch*, ramo `main` e pasta `/docs`.
6. **Abra o painel** (`…/exec?admin=1`) e crie a senha. Em **Site dos convidados**, cole `https://SEU-USUARIO.github.io/photofesta/`.
7. Crie a primeira festa e baixe o cartão com o QR Code.

## Atualizando

| Mudou… | Faça |
|---|---|
| `Code.gs`, `Admin.html` ou `Index.html` | `npm run deploy`. O comando envia o código e atualiza a implantação de produção sem mudar o link `/exec`. |
| `docs/index.html` | `git push`. O GitHub Pages publica em 1 ou 2 minutos. |

> O `npm run deploy` usa o ID da implantação que está em `package.json`. Num fork, troque esse ID pelo da sua implantação.

As telas `docs/index.html` e `Index.html` são parecidas. Se você mudar a experiência do convidado, ajuste as duas.

## Limites e cuidados

- O Apps Script gratuito tem [cotas diárias](https://developers.google.com/apps-script/guides/services/quotas). Para festas de porte normal, elas são suficientes.
- Cada foto pode ter no máximo 25 MB. Na prática, depois de otimizadas, as fotos ficam com 1 a 3 MB.
- As fotos ocupam o espaço do **seu** Google Drive (15 GB grátis).
- O link do painel é público, mas tudo nele exige a senha. As tentativas erradas têm atraso para dificultar quem tenta adivinhar.

## Problemas comuns

- **Esqueci a senha do painel:** no editor do Apps Script, execute a função `resetarSenhaAdmin` e acesse `?admin=1` de novo.
- **"Festa não encontrada":** o QR Code é de outra implantação, ou o código da festa foi alterado.
- **A foto não sobe:** verifique a internet e toque na foto com contorno vermelho para reenviar.
- **Autorizar o acesso ao Drive:** no editor do Apps Script, execute a função `testarPasta` uma vez.

---

Feito com Google Apps Script, Google Drive e GitHub Pages: tudo gratuito.

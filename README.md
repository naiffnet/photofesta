# 📸 Foto Festa

**Álbum colaborativo de festas, direto no seu Google Drive.** Os convidados leem um QR Code, tiram fotos pelo celular e elas caem numa pasta organizada por participante. Sem aplicativo, sem conta Google para o convidado e sem custo.

**Página de apresentação:** https://naiffnet.github.io/photofesta/conheca/<br>
**Site dos convidados:** https://naiffnet.github.io/photofesta/<br>
**Painel do organizador:** https://naiffnet.github.io/photofesta/admin (atalho para o `…/exec?admin=1` do Apps Script)

Veja também a [pesquisa de concorrentes](PESQUISA_CONCORRENTES.md) e o [roadmap de próximas implementações](ROADMAP.md).

## Criando uma festa

1. Abra o **painel** (link acima). No primeiro acesso, crie a senha de administrador. Depois disso, é só entrar com ela.
2. Em **Nova festa**, preencha o nome (ex.: *15 anos da Mariana*).
3. Escolha o que vai valer nesta festa usando as chaves **Ligado / Desligado** (veja a tabela abaixo) e preencha o que estiver ligado.
4. Clique em **Criar festa e gerar QR Code**. **Baixe o cartão** para imprimir ou **copie o link** para mandar por WhatsApp.
5. Para mudar algo depois, inclusive ligar ou desligar um recurso no meio da festa, clique em **Editar** na lista. A mudança aparece na hora para os convidados.
6. No fim da festa, clique em **Encerrar envios** (dá para reabrir) ou em **Excluir**. Ao excluir, a pasta vai para a lixeira do Drive e pode ser recuperada por 30 dias.

### Recursos que você liga e desliga por festa

| Recurso | Ligado | Desligado | Numa festa nova |
|---|---|---|---|
| **Selfie de entrada** | O convidado tira uma selfie que identifica quem fotografou. Você escolhe a frase do convite. | O convidado só digita o nome e já começa a fotografar. | Ligado |
| **Horário de envio** | O site só aceita fotos entre o **começo** e o **fim**. Dá para preencher só um dos dois. | As fotos são aceitas enquanto a festa estiver aberta. | Desligado |
| **Trilha de desafios** | Aparece uma lista numerada de momentos para fotografar. Você digita os desafios ou escolhe o **tipo de festa** e marca as sugestões que quiser (12 por tipo: Chá de bebê, Bebê 1º aninho, Infantil, Adolescente, 15 anos, 18 anos, Aniversário jovem, Aniversário adulto, Casamento, Formatura, Corporativo, Festa em geral). Dá para misturar com desafios criados por você (até 20). | A trilha não aparece para o convidado. | Desligado |
| **Recompensas** | São liberadas com N fotos ou N desafios e podem ter um prêmio opcional (ex.: *"Mostre esta tela no bar e ganhe um drink"*). | O convidado vê só o contador de fotos. | Ligado, com 3 recompensas prontas |
| **Melhor foto da festa** | Você toca em **Começar agora** (ou agenda um horário). Os fotógrafos têm alguns minutos, com contagem regressiva no celular, para escolher a sua melhor foto: é só tocar na estrela ☆ no canto da foto, que fica dourada (★). No fim da contagem abre a votação: qualquer convidado vota de 1 a 5 estrelas, sem saber quem tirou. | Sem escolha nem votação. | Desligado |

- **Desligar não apaga nada.** Ao religar, o horário, os desafios e as recompensas voltam como estavam.
- **Ligar algo vazio já deixa um ponto de partida**: a trilha ganha um desafio em branco, e as recompensas ganham as 3 padrão.
- Se um recurso estiver **ligado e vazio**, o painel avisa ao salvar. Preencha ou desligue.
- Recompensas do tipo *desafios* só aparecem para o convidado quando a trilha está ligada.
- A lista de festas mostra só o que está ligado, por exemplo *"3 desafios · 2 recompensas · sem selfie"*.

---

## Como funciona para o convidado

1. Lê o **QR Code** que está na mesa da festa.
2. Digita o **nome** e, se a selfie estiver ligada, tira a **selfie de entrada**, que identifica quem tirou as fotos.
3. Tira fotos ou escolhe da galeria. Se a trilha estiver ligada, também pode tocar num **desafio da trilha** para fotografar aquele momento. As fotos ficam na tela, marcadas.
4. Toca numa foto para desmarcar ou marcar de novo. Depois toca em **Enviar**.
5. Com as recompensas ligadas, avança nelas a cada foto enviada e a cada desafio cumprido. Ao liberar uma, aparece a comemoração na tela com o prêmio.

Com o horário ligado, o site avisa quando o envio abre (e recarrega sozinho na hora) e mostra até quando dá para enviar. Na última hora, mostra a contagem regressiva.

## Votação da melhor foto

1. **Escolha da foto.** Quando você toca em **Começar agora** (no editor da festa ou no botão **Votação**), começa uma contagem regressiva: 1 minuto, ou o tempo que você definir. No celular de cada fotógrafo abre sozinha a tela **Escolha a sua melhor foto**, com as fotos que ele enviou em miniatura e o tempo correndo. Ele toca numa foto, e ela vai para a votação (essa tela só abre sozinha para quem ainda não escolheu). Em **Suas fotos**, cada foto enviada tem uma estrela ☆ no canto de cima, à direita. Tocar nela escolhe aquela foto como a melhor, e a estrela fica dourada (★). Isso funciona desde que a votação está ligada, antes mesmo de você tocar em **Começar agora**. Dá para trocar até o fim da contagem; depois fica só a ★ dourada na foto escolhida.

   > A estrela só aparece quando a chave **Melhor foto da festa** está **Ligada** no painel. Se ela estiver desligada, o convidado não vê a estrela nem a seção "Melhor foto da festa". Para ligar: painel → editar a festa → **Melhor foto da festa** → Ligado → Salvar. O celular do convidado mostra a estrela ao recarregar a página. Também dá para agendar um horário em vez de começar na hora.
2. **Votação.** No fim da contagem, a votação abre sozinha. **Encerrar votação** fecha na hora. A votação tem o seu próprio **QR Code**, diferente do QR das fotos. Ele aparece em dois lugares do painel: no editor da festa, dentro de **Melhor foto da festa** (com **Copiar link** e **Baixar cartão da votação**), e no botão **Votação** da lista. O cartão pode ser projetado no telão ou colocado nas mesas, e pode ser divulgado antes da hora: até a votação abrir, a página mostra "aguarde". Qualquer convidado pode votar, mesmo quem não tirou fotos. As fotos aparecem em carrossel: uma por tela, horizontal ou vertical, em ordem embaralhada. Embaixo, numa faixa transparente, ficam as 5 estrelas. Ninguém vê quem tirou a foto, e ninguém consegue votar na própria foto.
3. **Resultado.** Ao fechar, o mesmo link mostra o ranking, da foto mais votada (no topo) para a menos votada. A ordem é pela média de estrelas, e o empate fica com quem tem mais votos. No painel, o ranking mostra também o nome de quem tirou cada foto.

Cada celular tem um voto por foto e pode mudar a nota enquanto a votação estiver aberta. Os votos ficam no arquivo `votacao.json`, dentro da pasta da festa, e a cópia de cada foto escolhida fica na pasta `Votação - melhor foto`.

## Excluir uma foto já enviada

Em **Suas fotos**, cada foto enviada tem uma lixeira 🗑 no canto de baixo. O site pede confirmação e então a foto sai do álbum. No Drive, ela vai para a lixeira, e o organizador ainda consegue recuperar.

- Só dá para excluir as próprias fotos. A selfie de entrada não aparece ali e não pode ser excluída.
- Se era a foto escolhida para a votação, ela sai da votação junto com os votos que recebeu. Durante a contagem, dá para escolher outra.
- O contador, a trilha de desafios e as recompensas são recalculados pelo que ficou no álbum. Assim, ninguém envia e apaga só para ganhar recompensa.

## Se o fotógrafo sair e voltar

O celular guarda o código da pasta do participante. Se a pessoa fechar o site, perder a conexão ou o celular reiniciar, é só abrir o link de novo, **no mesmo celular e navegador**. As fotos que ela já enviou voltam para a tela em miniatura, e o contador também volta. Ela pode escolher qualquer uma delas para a votação, mesmo que o envio de fotos já tenha sido encerrado.

## Como fica no Google Drive

```text
Foto Festa/                         ← pasta principal (criada sozinha)
  15 anos da Mariana/               ← uma pasta por festa
    Ana Souza/                      ← uma pasta por participante (fotógrafo)
      00_SELFIE_Ana-Souza_….jpg     ← selfie de entrada: identifica quem fotografou
      2026-12-19_21-03-10_Ana-Souza_x1y2.jpg
      2026-12-19_21-40-02_Ana-Souza_DESAFIO-O-brinde_k3m9.jpg   ← foto de desafio
    Bruno/
    Ana Souza (2)/                  ← mesmo nome, outra pessoa
    Votação - melhor foto/          ← cópias das fotos indicadas (se a votação estiver ligada)
    votacao.json                    ← indicações e votos
```

O celular lembra qual é a pasta do participante. Assim, todas as fotos de uma pessoa ficam juntas, mesmo que ela envie em vários momentos da festa.

## Recursos

- **Várias festas**, cada uma com pasta própria, QR Code exclusivo, edição a qualquer momento, encerrar/reabrir e excluir.
- **Liga/desliga por festa** para a selfie de entrada, o horário de envio, a trilha de desafios, as recompensas e a votação.
- **Votação da melhor foto** com QR Code próprio, carrossel com estrelas, voto anônimo e ranking.
- **Horário de envio** por festa: agendada (o site avisa quando abre e recarrega sozinho), aberta ou encerrada.
- **Trilha de desafios** e **recompensas** configuráveis pelo painel, com comemoração na tela e prêmio opcional.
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
| `docs/votar/index.html` | GitHub Pages | Votação da melhor foto: carrossel com estrelas e, no fim, o ranking. |
| `Code.gs` | Google Apps Script | Recebe as fotos (`doPost`), cria as pastas no Drive, responde à API (`?api=event`) e atende o painel. |
| `Admin.html` | Google Apps Script | Painel do organizador: criar, editar e excluir festas, horário, desafios, recompensas e QR Codes. |

Links antigos (`…/exec?e=ID`) redirecionam sozinhos para o site. Por isso, os QR Codes já impressos continuam funcionando.

O progresso de cada convidado (fotos enviadas, desafios cumpridos, recompensas liberadas) fica guardado no próprio celular dele.

## Estrutura do repositório

```text
Code.gs               servidor (Apps Script)
Admin.html            painel do organizador
appsscript.json       manifesto do Apps Script (executa como você, acesso anônimo)
docs/                 site dos convidados publicado no GitHub Pages
  index.html
  votar/index.html    página da votação da melhor foto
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
4. **Aponte o site para o seu Apps Script**: em `docs/index.html` e `docs/admin/index.html`, troque o URL `…/exec` pelo seu. Em `Code.gs`, troque `DEFAULT_SITE_URL` pelo endereço do seu site.
5. **Ative o GitHub Pages** no seu fork: em **Settings → Pages**, escolha *Deploy from a branch*, ramo `main` e pasta `/docs`.
6. **Abra o painel** (`…/exec?admin=1`) e crie a senha.
7. Crie a primeira festa e baixe o cartão com o QR Code.

## Atualizando

| Mudou… | Faça |
|---|---|
| `Code.gs` ou `Admin.html` | `npm run deploy`. O comando envia o código e atualiza a implantação de produção sem mudar o link `/exec`. |
| `docs/index.html` | `git push`. O GitHub Pages publica em 1 ou 2 minutos. |

> O `npm run deploy` usa o ID da implantação que está em `package.json`. Num fork, troque esse ID pelo da sua implantação.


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

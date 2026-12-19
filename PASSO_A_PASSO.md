# Foto Festa — Guia de Produção

Tudo gratuito: usa apenas o seu **Google Drive** e o **Google Apps Script**.
Os convidados **não precisam** de conta Google.

## O que esta versão de produção faz automaticamente
- **Pasta automática no Drive:** cria (ou reutiliza) sozinha a pasta `Foto Festa` no seu Google Drive — não é mais necessário copiar ID de pasta no código.
- **Senha criptografada:** no primeiro acesso ao painel (`?admin=1`), você define sua senha na tela e apenas o hash SHA-256 com *salt* fica salvo nas propriedades seguras do Google.
- **Otimização para celulares:** fotos comprimidas para até `2560 px` JPEG antes do envio, liberação automática de memória RAM a cada foto e fila com 3 tentativas automáticas.
- **Cartão QR Code corrigido:** geração em alta resolução (`1200×1700 px`) com download via `Blob` compatível com o iframe do Google Apps Script.

---

## Como atualizar no futuro via terminal (Clasp)

Se você editar os arquivos locais (`Code.gs`, `Admin.html`):

```powershell
npm.cmd run push
```
E depois, em **script.google.com → Implantar → Gerenciar implantações → lápis → Versão: Nova versão → Implantar** (assim o link e os QR Codes já impressos continuam valendo).

---

## Como usar em cada festa

1. Abra o painel em **https://naiffnet.github.io/photofesta/admin** (atalho para `https://script.google.com/macros/s/.../exec?admin=1`) e entre com sua senha.
2. Digite o **nome da festa** (ex.: *15 anos da Mariana*).
3. Use as chaves **Ligado / Desligado** para escolher o que vale nesta festa e preencha o que estiver ligado:
   - **Selfie de entrada**: identifica o fotógrafo. Se desligada, o convidado entra só com o nome.
   - **Horário de envio**: começo e/ou fim. Se desligado, aceita fotos enquanto a festa estiver aberta.
   - **Trilha de desafios**: momentos para fotografar. Escolha uma *trilha pronta* (Aniversário, 15 anos, Casamento, Formatura, Chá de bebê, Corporativo ou Festa em geral) e ajuste como quiser.
   - **Recompensas**: por número de fotos ou de desafios, com prêmio opcional.

   Desligar não apaga o que você preencheu: ao religar, tudo volta.
4. Clique em **Criar festa e gerar QR Code**.
5. Clique em **Baixar cartão**, imprima e coloque nas mesas.
6. Para mudar algo depois, clique em **Editar** na lista.
7. Quando o evento terminar, clique em **Encerrar envios** (pode reabrir quando quiser) ou em **Excluir**. Ao excluir, a pasta vai para a lixeira do Drive e pode ser recuperada por 30 dias.

Estrutura criada automaticamente no seu Google Drive:

```text
Foto Festa/
  15 anos da Mariana/          ← pasta central da festa
    Ana Souza/                 ← uma pasta por participante (fotógrafo)
      00_SELFIE_Ana-Souza_...jpg   ← selfie de entrada: só identifica quem tirou
      2026-12-19_21-03-10_Ana-Souza_x1y2.jpg
    Bruno/
    Ana Souza (2)/             ← mesmo nome, outra pessoa
```

O convidado tira as fotos, elas ficam na tela marcadas e só sobem quando ele toca em **Enviar**. Tocar numa foto desmarca (ou marca de novo).

Festas criadas antes desta versão ainda têm as pastas antigas `Selfies dos convidados/` e `Fotos do evento/`: elas ficam como estão, e as fotos novas já entram nas pastas por participante.

## Site dos convidados sem o aviso do Google (grátis)

Páginas abertas em `script.google.com` mostram a faixa "Este aplicativo foi criado por um usuário do Google Apps Script". Para sumir com ela, a tela dos convidados fica na pasta `docs/` e é publicada de graça pelo **GitHub Pages** em:

**https://naiffnet.github.io/photofesta/**

O Apps Script continua recebendo as fotos e salvando no Drive.

- Esse endereço já vem fixo no `Code.gs` (`DEFAULT_SITE_URL`): os QR Codes novos apontam para o site, e os já impressos são redirecionados para ele. Ao comprar um domínio, troque em **Configurações**, no fim do painel.
- Para atualizar o site: edite `docs/index.html` e faça `git push`. Em 1–2 minutos o GitHub publica sozinho.
- Se um dia mudar o link `/exec` do Apps Script, troque a linha `const API = …` em `docs/index.html`.

### Esqueceu a senha do painel?
Abra o projeto em **script.google.com**, selecione a função `resetarSenhaAdmin` no topo e clique em **Executar**. Depois acesse novamente o link `?admin=1` para definir uma nova senha.

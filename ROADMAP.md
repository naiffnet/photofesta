# Roadmap — Foto Festa

Plano de evolução baseado na [pesquisa de concorrentes](PESQUISA_CONCORRENTES.md) de 24/12/2026.

---

## Concluído

- [x] **Landing page de captação (`docs/conheca/`)** — feita e otimizada em 24/12/2026.
  - Reposicionada com foco em interatividade, link no grupo de WhatsApp, simulador de trilha, mockup interativo, galeria de fotos reais, fundo de mosaico, logo SVG próprio, conformidade LGPD (7 dias / 1.000 fotos) e WhatsApp configurado (`5551985985362`).
- [x] **Telão ao vivo (`docs/telao/` + `Code.gs` + `Admin.html`)** — feito em 24/12/2026.
  - Slideshow em tempo real em tela cheia com fundo desfocado para fotos verticais, fila prioritária para fotos recém-chegadas (`✨ Acabou de chegar!`), crédito do fotógrafo + desafio cumprido, QR Code dinâmico (muda automaticamente para votação quando aberta) e atalhos de teclado (`Espaço`, `←/→`, `Q`, `F`).
- [x] **Perfis e ambientes separados (`Admin.html`, `docs/painel/`, `docs/aniversariante/`, `Code.gs`)** — feito em 24/12/2026.
  - **Administrador Geral (`Admin.html`)** cria e dá manutenção em todos os eventos e gera o link exclusivo de cada festa.
  - **Administrador da Festa (`docs/painel/`)** alterna entre **Aniversariante** ou **Produtor da festa**, gerencia só aquele evento e libera o ambiente do aniversariante no modo Produtor.
  - **Ambiente do Aniversariante (`docs/aniversariante/`)** exibe fotos aleatórias tiradas pelos convidados sem nenhuma identificação (ativo no modo Produtor).

---

## Próximas implementações (por prioridade)

1. **Vídeos curtos**
   - Suporte a envio de clipes curtos pelos convidados (presente em MandaFoto, Kululu, Lense e outros).

2. **Galeria da festa com moderação opcional**
   - Permitir que os convidados vejam fotos da festa em conjunto, com opção para o organizador aprovar antes de publicar.

3. **Download em ZIP pelo painel**
   - Facilitar para o organizador baixar todas as fotos da festa direto pelo painel, sem precisar compactar manualmente no Drive.

4. **"Encontre suas fotos" pela selfie de entrada**
   - Aproveitar a selfie já registrada na entrada para reconhecimento facial — um diferencial forte em uma solução gratuita.

---

## Ideias futuras

- **Modo câmera descartável / revelação adiada** (estilo POV e Lense): limite de fotos por convidado e revelação programada.
- **Marca própria:** personalização de logo e cores por festa ou organizador.
- **Vários organizadores:** permitir co-hosts gerenciando a mesma festa no painel.

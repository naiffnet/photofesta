/**
 * FOTO FESTA — servidor (Google Apps Script)
 *
 * Plataforma gratuita para várias festas usando Google Apps Script + Google Drive:
 *  - No primeiro acesso ao painel (?admin=1), você define sua senha de administrador
 *    e a pasta principal "Foto Festa" é criada automaticamente no seu Google Drive.
 *  - Cada festa cadastrada ganha sua própria subpasta no Drive e um QR Code exclusivo.
 *  - Convidados não precisam de conta Google para enviar fotos.
 */

// Opcional: se quiser forçar o ID de uma pasta já existente no Drive, cole abaixo.
// Se deixar vazio, o sistema cria/usa automaticamente a pasta "Foto Festa" no seu Drive.
const ROOT_FOLDER_ID = '';

// Opcional: senha fixa legada. Recomendado deixar vazio e definir a senha pelo painel (?admin=1),
// que salva apenas o hash SHA-256 com salt nas propriedades seguras do script.
const ADMIN_SENHA = '';

const ROOT_FOLDER_NAME = 'Foto Festa';
const DEFAULT_APP_URL = 'https://script.google.com/macros/s/AKfycbxcByXi0IIXT2rtjwplyhMcydy1gcu5T_YJpySF_320Tk_DTjOjxjzkB0gwmvSOGsA/exec';
// Site dos convidados (GitHub Pages). Usado sempre, a menos que outro endereço seja salvo no painel
// (Configurações). Ao comprar um domínio, basta trocar aqui ou salvar o novo endereço no painel.
const DEFAULT_SITE_URL = 'https://naiffnet.github.io/photofesta/';
const SELFIE_PADRAO = 'Para sabermos quem tirou as fotos.';
const WELCOME_PADRAO = 'Faça parte do álbum desta noite. Suas fotos vão direto para o álbum da festa.';
const THEMES = { gold: true, pink: true, violet: true, blue: true, emerald: true, rose: true };
const MAX_BYTES = 25 * 1024 * 1024;
const DEFAULT_MAX_PHOTOS = 1000;
const DEFAULT_RETENTION_DAYS = 7;
const MAX_RETENTION_DAYS = 30;

// ---------------------------------------------------------------- páginas

function doGet(e) {
  const p = (e && e.parameter) || {};

  if (p.admin) {
    const t = HtmlService.createTemplateFromFile('Admin');
    t.appUrl = getAppUrl_();
    t.selfiePadrao = SELFIE_PADRAO;
    t.needsSetup = !hasPassword_();
    return t.evaluate()
      .setTitle('Foto Festa – Painel de festas')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  }

  // API usada pelo site dos convidados hospedado fora do Google (sem a faixa de aviso).
  if (p.api === 'event') {
    const info = p.e ? getEvent_(p.e) : null;
    if (!info) return json_({ ok: false, error: 'Festa não encontrada.' });
    ensureLimits_(p.e, info);
    const cfg = liveConfig_(info);
    const st = eventStatus_(info);
    return json_({
      ok: true,
      name: info.name,
      status: st,
      active: st === 'open', // versão anterior do site lê este campo
      maxPhotos: info.maxPhotos || DEFAULT_MAX_PHOTOS,
      photoCount: info.photoCount || 0,
      expiresAt: info.expiresAt || '',
      theme: cfg.theme,
      welcomeText: cfg.welcomeText,
      hasLogo: !!info.brandLogoId,
      selfie: cfg.selfie,
      selfieText: cfg.selfieText,
      startsAt: cfg.startsAt,
      endsAt: cfg.endsAt,
      challenges: cfg.challenges,
      rewards: cfg.rewards,
      voting: cfg.voting ? Object.assign({ status: votingStatus_(info) }, cfg.voting) : null,
    });
  }

  // Votação da melhor foto, Telão ao vivo, Painel da festa e Ambiente do Aniversariante.
  if (
    p.api === 'candidates' || p.api === 'photo' || p.api === 'mine' || p.api === 'thumb' ||
    p.api === 'wall' || p.api === 'wallphoto' || p.api === 'brandlogo' ||
    p.api === 'host_get' || p.api === 'host_votephoto' || p.api === 'host_wall' || p.api === 'host_thumb' ||
    p.api === 'honoree_photos' || p.api === 'honoree_photo'
  ) {
    try {
      const info = p.e ? getEvent_(p.e) : null;
      if (!info) throw new Error('Festa não encontrada.');
      if (p.api === 'mine') return json_(myPhotos_(p.e, info, p.f));
      if (p.api === 'thumb') return json_(myThumb_(info, p.f, p.id));
      if (p.api === 'wall') return json_(wallList_(p.e, info, p.w));
      if (p.api === 'wallphoto') return json_(wallPhoto_(info, p.id, p.w, p.thumb === '1'));
      if (p.api === 'brandlogo') return json_(brandLogo_(p.e, info));
      if (p.api === 'host_get') return json_(hostGet_(p.e, info, p.k));
      if (p.api === 'host_votephoto') return json_(hostVotePhoto_(p.e, info, p.k, p.id));
      if (p.api === 'host_wall') return json_(hostWall_(p.e, info, p.k));
      if (p.api === 'host_thumb') return json_(hostThumb_(p.e, info, p.k, p.id));
      if (p.api === 'honoree_photos') return json_(honoreePhotos_(info, p.t));
      if (p.api === 'honoree_photo') return json_(honoreePhoto_(info, p.t, p.id, p.thumb === '1'));
      return json_(p.api === 'photo'
        ? votePhoto_(p.e, info, p.id)
        : listCandidates_(p.e, info, p.f, p.v));
    } catch (err) {
      return json_({ ok: false, error: (err && err.message) || 'Erro.' });
    }
  }

  // A tela dos convidados fica no site (GitHub Pages). Links …/exec?e=ID vão para ele.
  if (p.e) return redirect_(eventLink_(getSiteUrl_(), p.e));
  return message_('Foto Festa', 'Leia o QR Code da festa para enviar suas fotos. 📸');
}

function message_(title, text) {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  return HtmlService.createHtmlOutput(
    '<div style="font-family:system-ui,sans-serif;text-align:center;padding:60px 24px;color:#2b2340">' +
    '<div style="font-size:56px">🎉</div><h1 style="font-size:1.6rem">' + esc(title) + '</h1>' +
    '<p style="color:#7a7290;font-size:1.1rem">' + esc(text) + '</p></div>')
    .setTitle('Foto Festa')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function redirect_(url) {
  const safe = JSON.stringify(url).replace(/</g, '\\u003c');
  const attr = String(url).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  return HtmlService.createHtmlOutput(
    '<base target="_top"><div style="font-family:system-ui,sans-serif;text-align:center;padding:60px 24px;color:#2b2340">' +
    '<div style="font-size:56px">📸</div><p style="font-size:1.1rem">Abrindo o álbum da festa…</p>' +
    '<a href="' + attr + '" style="display:inline-block;margin-top:12px;padding:14px 26px;border-radius:999px;background:#111;color:#fff;text-decoration:none;font-weight:600">Abrir álbum</a></div>' +
    '<script>try{window.top.location.replace(' + safe + ')}catch(e){}</script>')
    .setTitle('Foto Festa')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/**
 * Recebe as fotos enviadas pelo site dos convidados (fora do Google).
 * Corpo: texto JSON { action: 'upload', ...payload de uploadPhoto }.
 */
function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (body.action === 'upload') return json_(uploadPhoto(body));
    if (body.action === 'nominate') return json_(nominatePhoto_(body));
    if (body.action === 'vote') return json_(castVote_(body));
    if (body.action === 'delete') return json_(deletePhoto_(body));
    if (body.action === 'host_update') return json_(hostUpdate_(body));
    if (body.action === 'host_voting') return json_(hostVoting_(body));
    if (body.action === 'host_moderate') return json_(hostModerate_(body));
    if (body.action === 'host_accept_terms') return json_(hostAcceptTerms_(body));
    if (body.action === 'host_upload_logo') return json_(hostUploadLogo_(body));
    throw new Error('Ação inválida.');
  } catch (err) {
    return json_({ ok: false, error: (err && err.message) || 'Erro ao enviar.' });
  }
}

// ---------------------------------------------------------------- convidados

/**
 * Recebe uma foto e salva na pasta do participante, dentro da pasta da festa:
 *   Foto Festa / <Festa> / <Participante> / fotos...
 * A selfie de entrada só identifica o fotógrafo: fica na pasta dele, com nome "00_SELFIE_...".
 * Fotos de um desafio da trilha ganham o nome do desafio no arquivo: "..._DESAFIO-Brinde_...".
 * payload = { event, data (base64), mimeType, guest, folderId?, kind: 'selfie' | 'evento', challenge? }
 * Retorna { ok, folderId, challenge } — o celular guarda o folderId e manda de volta nos próximos envios.
 */
function uploadPhoto(payload) {
  if (!payload) throw new Error('Foto vazia.');
  const ev = getEvent_(payload.event);
  if (!ev) throw new Error('Código da festa inválido. Leia o QR Code de novo.');
  ensureLimits_(payload.event, ev);
  const isSelfie = payload.kind === 'selfie';
  const status = eventStatus_(ev);
  if (status === 'expired') throw new Error('O prazo de 7 dias deste álbum foi encerrado.');
  if (status === 'soon') throw new Error('O envio de fotos ainda não começou.');
  if (status === 'full' && !isSelfie) {
    throw new Error('Esta festa atingiu o limite de ' + (ev.maxPhotos || DEFAULT_MAX_PHOTOS) + ' fotos.');
  }
  if (status !== 'open' && !(status === 'full' && isSelfie)) {
    throw new Error('O envio de fotos desta festa foi encerrado.');
  }
  if (!payload.data) throw new Error('Foto vazia.');

  const mimeType = String(payload.mimeType || '');
  if (!/^image\//.test(mimeType)) throw new Error('Só é possível enviar imagens.');

  const bytes = Utilities.base64Decode(payload.data);
  if (bytes.length > MAX_BYTES) throw new Error('Foto grande demais.');

  const guest = sanitize_(payload.guest) || 'convidado';
  const stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd_HH-mm-ss');
  const rand = Math.random().toString(36).slice(2, 6);
  const challenge = !isSelfie && payload.challenge
    ? liveConfig_(ev).challenges.filter(c => c.id === payload.challenge)[0] || null
    : null;
  const tag = challenge ? '_DESAFIO-' + (sanitize_(challenge.title) || challenge.id) : '';
  const name = (isSelfie ? '00_SELFIE_' + guest + '_' + stamp : stamp + '_' + guest + tag) +
    '_' + rand + '.' + extension_(mimeType);

  const folder = getGuestFolder_(ev, payload.folderId, String(payload.guest || '').trim());

  // Reserva slot atomicamente (~50ms) e faz o upload para o Drive FORA do lock (alta vazão)
  let photoCount = ev.photoCount || 0;
  let maxPhotos = ev.maxPhotos || DEFAULT_MAX_PHOTOS;
  if (!isSelfie) {
    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      const fresh = getEvent_(payload.event) || ev;
      ensureLimits_(payload.event, fresh);
      const cur = fresh.photoCount || 0;
      maxPhotos = fresh.maxPhotos || DEFAULT_MAX_PHOTOS;
      if (isExpired_(fresh)) throw new Error('O prazo de 7 dias deste álbum foi encerrado.');
      if (cur >= maxPhotos) throw new Error('Esta festa atingiu o limite de ' + maxPhotos + ' fotos.');
      fresh.photoCount = cur + 1;
      saveEvent_(payload.event, fresh);
      photoCount = fresh.photoCount;
    } finally {
      lock.releaseLock();
    }
    try {
      const file = folder.createFile(Utilities.newBlob(bytes, mimeType, name));
      clearWallCache_(payload.event);
      return { ok: true, folderId: folder.getId(), fileId: file.getId(), challenge: challenge ? challenge.id : null, photoCount: photoCount, maxPhotos: maxPhotos };
    } catch (err) {
      const rbLock = LockService.getScriptLock();
      try {
        rbLock.waitLock(5000);
        const fresh = getEvent_(payload.event);
        if (fresh && typeof fresh.photoCount === 'number' && fresh.photoCount > 0) {
          fresh.photoCount--;
          saveEvent_(payload.event, fresh);
        }
      } catch (_) {} finally { try { rbLock.releaseLock(); } catch (_) {} }
      throw err;
    }
  }

  const file = folder.createFile(Utilities.newBlob(bytes, mimeType, name));
  return { ok: true, folderId: folder.getId(), fileId: file.getId(), challenge: null, photoCount: photoCount, maxPhotos: maxPhotos };
}

/**
 * Devolve a pasta do participante. Reaproveita a pasta já criada para este celular
 * (folderId) se ela estiver dentro da festa; senão cria uma nova com o nome da pessoa.
 * Dois convidados com o mesmo nome ganham pastas separadas: "Ana", "Ana (2)"...
 */
function getGuestFolder_(ev, folderId, guestName) {
  const eventFolder = DriveApp.getFolderById(ev.folderId);
  if (folderId && /^[A-Za-z0-9_-]{10,}$/.test(folderId)) {
    try {
      const f = DriveApp.getFolderById(folderId);
      if (!f.isTrashed()) {
        const parents = f.getParents();
        while (parents.hasNext()) {
          if (parents.next().getId() === ev.folderId) return f;
        }
      }
    } catch (_) { /* pasta apagada ou sem acesso: cria outra */ }
  }

  const base = guestName.replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, ' ').slice(0, 40).trim() || 'Convidado';
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    let name = base;
    for (let n = 2; eventFolder.getFoldersByName(name).hasNext(); n++) name = base + ' (' + n + ')';
    return eventFolder.createFolder(name);
  } finally {
    lock.releaseLock();
  }
}

// ---------------------------------------------------------------- votação da melhor foto
//
// Cada participante indica UMA das fotos que enviou. Uma cópia reduzida (feita no celular)
// vai para a subpasta "Votação - melhor foto" da festa. No horário definido no painel,
// qualquer convidado vota de 1 a 5 estrelas em cada foto, sem saber quem tirou.
// Indicações e votos ficam no arquivo "votacao.json" dentro da pasta da festa.

const VOTE_FILE = 'votacao.json';
const VOTE_FOLDER = 'Votação - melhor foto';

/**
 * 'off' (desligada), 'waiting' (aguardando o organizador), 'nominating' (os fotógrafos
 * escolhem a foto: os X minutos antes da abertura), 'open' (votando) ou 'closed'.
 */
function votingStatus_(ev) {
  const v = liveConfig_(ev).voting;
  if (!v) return 'off';
  if (!v.start) return 'waiting';
  const now = Date.now(), start = Date.parse(v.start);
  if (now < start - v.pick * 60000) return 'waiting';
  if (now < start) return 'nominating';
  if (v.end && now >= Date.parse(v.end)) return 'closed';
  return 'open';
}

/** Painel: começa agora. Os fotógrafos têm "minutos" para escolher a foto; depois abre a votação. */
function startVotingNow(senha, id, minutes) {
  checkSenha_(senha);
  return changeEvent_(id, ev => {
    const pick = Math.max(1, Math.min(60, parseInt(minutes, 10) || 1));
    ev.features = Object.assign({}, eventFeatures_(ev), { voting: true });
    ev.votingPick = pick;
    ev.votingStart = new Date(Date.now() + pick * 60000).toISOString();
    if (ev.votingEnd && Date.parse(ev.votingEnd) <= Date.parse(ev.votingStart)) ev.votingEnd = '';
  });
}

/** Painel: encerra a votação agora (o ranking final aparece para todos). */
function endVotingNow(senha, id) {
  checkSenha_(senha);
  return changeEvent_(id, ev => {
    const now = Date.now();
    if (!ev.votingStart || Date.parse(ev.votingStart) > now) ev.votingStart = new Date(now - 1000).toISOString();
    ev.votingEnd = new Date(now).toISOString();
  });
}

function changeEvent_(id, change) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ev = getEvent_(id);
    if (!ev) throw new Error('Festa não encontrada.');
    change(ev);
    saveEvent_(id, ev);
    return publicEvent_(id, ev);
  } finally {
    lock.releaseLock();
  }
}

/** Pasta do participante, conferindo que é desta festa. */
function guestFolder_(ev, folderId) {
  folderId = String(folderId || '');
  if (!/^[A-Za-z0-9_-]{10,}$/.test(folderId)) throw new Error('Participante não encontrado.');
  const folder = DriveApp.getFolderById(folderId);
  if (folder.isTrashed() || !isInFolder_(folder, ev.folderId)) throw new Error('Participante não encontrado nesta festa.');
  return folder;
}

/**
 * Fotos que o participante já enviou (para ele ver de novo se sair e voltar).
 * Quem tem o folderId é o próprio celular que enviou as fotos.
 */
function myPhotos_(id, ev, folderId) {
  const folder = guestFolder_(ev, folderId);
  const out = [];
  const it = folder.getFiles();
  while (it.hasNext()) {
    const f = it.next();
    if (f.isTrashed() || f.getName().indexOf('00_SELFIE') === 0 || !/^image\//.test(f.getMimeType())) continue;
    out.push({ id: f.getId(), at: f.getDateCreated().toISOString() });
  }
  out.sort((a, b) => (a.at < b.at ? 1 : -1));
  const cand = (readVotes_(ev).data.candidates || {})[folder.getId()];
  return { ok: true, photos: out.slice(0, 300), best: cand ? cand.orig : '' };
}

/**
 * O participante exclui uma foto que ele mesmo enviou. Ela vai para a lixeira do Drive
 * (o organizador ainda consegue recuperar). Se era a foto dele na votação, sai da votação
 * junto com os votos. Devolve quantas fotos sobraram e quais desafios ainda têm foto,
 * para o celular recalcular a contagem, a trilha e as recompensas.
 */
function deletePhoto_(body) {
  const ev = getEvent_(body.event);
  if (!ev) throw new Error('Festa não encontrada.');
  const folder = guestFolder_(ev, body.folderId);
  const folderId = folder.getId();
  const fileId = String(body.fileId || '');
  let file;
  try { file = DriveApp.getFileById(fileId); } catch (_) { throw new Error('Foto não encontrada.'); }
  if (!isInFolder_(file, folderId) || file.getName().indexOf('00_SELFIE') === 0) {
    throw new Error('Só dá para excluir uma foto que você enviou.');
  }
  if (!file.isTrashed()) {
    file.setTrashed(true);
    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      const fresh = getEvent_(body.event);
      if (fresh && typeof fresh.photoCount === 'number' && fresh.photoCount > 0) {
        fresh.photoCount = fresh.photoCount - 1;
        saveEvent_(body.event, fresh);
      }
    } finally {
      lock.releaseLock();
    }
  }

  const cand = (readVotes_(ev).data.candidates || {})[folderId];
  if (cand && cand.orig === fileId) {
    updateVotes_(body.event, ev, data => {
      const c = data.candidates[folderId];
      if (!c || c.orig !== fileId) return;
      try { DriveApp.getFileById(c.copy).setTrashed(true); } catch (_) {}
      Object.keys(data.votes).forEach(v => { delete data.votes[v][c.copy]; });
      delete data.candidates[folderId];
    });
  }

  // O que sobrou na pasta (o Drive pode demorar a tirar da lista a foto que foi para a lixeira).
  const challenges = liveConfig_(ev).challenges;
  const left = {};
  let photos = 0;
  const it = folder.getFiles();
  while (it.hasNext()) {
    const f = it.next();
    const name = f.getName();
    if (f.getId() === fileId || f.isTrashed() || name.indexOf('00_SELFIE') === 0 || !/^image\//.test(f.getMimeType())) continue;
    photos++;
    challenges.forEach(c => {
      if (name.indexOf('_DESAFIO-' + (sanitize_(c.title) || c.id) + '_') >= 0) left[c.id] = true;
    });
  }
  return { ok: true, photos: photos, challenges: Object.keys(left) };
}

/** Miniatura de uma foto do próprio participante. */
function myThumb_(ev, folderId, fileId) {
  const folder = guestFolder_(ev, folderId);
  const file = DriveApp.getFileById(String(fileId || ''));
  if (!isInFolder_(file, folder.getId())) throw new Error('Foto não encontrada.');
  let blob = null;
  try { blob = file.getThumbnail(); } catch (_) {}
  if (!blob) {
    if (file.getSize() > 3 * 1024 * 1024) throw new Error('Miniatura indisponível.');
    blob = file.getBlob();
  }
  return { ok: true, mime: blob.getContentType() || 'image/jpeg', data: Utilities.base64Encode(blob.getBytes()) };
}

function readVotes_(ev) {
  if (ev.voteFileId) {
    try {
      const f = DriveApp.getFileById(ev.voteFileId);
      if (!f.isTrashed()) return { file: f, data: JSON.parse(f.getBlob().getDataAsString() || '{}') };
    } catch (_) { /* arquivo apagado: começa de novo */ }
  }
  return { file: null, data: {} };
}

/** Lê, altera e grava o votacao.json com trava, para votos simultâneos não se perderem. */
function updateVotes_(id, ev, change) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const fresh = getEvent_(id) || ev;
    const st = readVotes_(fresh);
    const data = st.data;
    data.candidates = data.candidates || {};
    data.votes = data.votes || {};
    const result = change(data);
    const text = JSON.stringify(data);
    if (st.file) {
      st.file.setContent(text);
    } else {
      const f = DriveApp.getFolderById(fresh.folderId).createFile(VOTE_FILE, text, 'application/json');
      fresh.voteFileId = f.getId();
      saveEvent_(id, fresh);
    }
    return result;
  } finally {
    lock.releaseLock();
  }
}

function isInFolder_(item, folderId) {
  const parents = item.getParents();
  while (parents.hasNext()) if (parents.next().getId() === folderId) return true;
  return false;
}

/**
 * Participante indica a sua melhor foto (a estrela no canto da foto). Vale antes da votação
 * abrir: enquanto aguarda o organizador e durante a contagem. Uma nova indicação substitui a anterior.
 */
function nominatePhoto_(body) {
  const ev = getEvent_(body.event);
  if (!ev) throw new Error('Festa não encontrada.');
  const status = votingStatus_(ev);
  if (status === 'off') throw new Error('Esta festa não tem votação.');
  // Dá para escolher (com a estrela) a qualquer momento antes da votação abrir.
  if (status !== 'waiting' && status !== 'nominating') throw new Error('O tempo para escolher a foto acabou: a votação começou.');

  if (!body.folderId) throw new Error('Envie uma foto antes de indicar.');
  const guestFolder = guestFolder_(ev, body.folderId);
  const folderId = guestFolder.getId();

  const origId = String(body.fileId || '');
  const orig = DriveApp.getFileById(origId);
  if (!isInFolder_(orig, folderId) || !/^image\//.test(orig.getMimeType()) || orig.getName().indexOf('00_SELFIE') === 0) {
    throw new Error('Só dá para indicar uma foto que você enviou.');
  }

  const eventFolder = DriveApp.getFolderById(ev.folderId);
  const it = eventFolder.getFoldersByName(VOTE_FOLDER);
  const voteFolder = it.hasNext() ? it.next() : eventFolder.createFolder(VOTE_FOLDER);
  const copy = orig.makeCopy(guestFolder.getName() + ' - ' + orig.getName(), voteFolder);

  return updateVotes_(body.event, ev, data => {
    const old = data.candidates[folderId];
    if (old && old.copy !== copy.getId()) {
      try { DriveApp.getFileById(old.copy).setTrashed(true); } catch (_) {}
      // Votos na indicação antiga deixam de valer.
      Object.keys(data.votes).forEach(v => { delete data.votes[v][old.copy]; });
    }
    data.candidates[folderId] = { copy: copy.getId(), orig: origId, at: new Date().toISOString() };
    return { ok: true, candidate: copy.getId(), fileId: origId };
  });
}

/** Voto de 1 a 5 estrelas. Cada celular tem um voto por foto (pode mudar a nota). */
function castVote_(body) {
  const ev = getEvent_(body.event);
  if (!ev) throw new Error('Festa não encontrada.');
  const status = votingStatus_(ev);
  if (status === 'waiting' || status === 'nominating') throw new Error('A votação ainda não começou.');
  if (status !== 'open') throw new Error('A votação está encerrada.');
  const voter = String(body.voter || '');
  if (!/^[a-z0-9]{8,32}$/.test(voter)) throw new Error('Votante inválido.');
  const stars = parseInt(body.stars, 10);
  if (!(stars >= 1 && stars <= 5)) throw new Error('Escolha de 1 a 5 estrelas.');
  const cand = String(body.candidate || '');

  return updateVotes_(body.event, ev, data => {
    const owner = Object.keys(data.candidates).filter(k => data.candidates[k].copy === cand)[0];
    if (!owner) throw new Error('Foto não encontrada na votação.');
    if (owner === String(body.folderId || '')) throw new Error('Não dá para votar na sua própria foto.');
    data.votes[voter] = data.votes[voter] || {};
    data.votes[voter][cand] = stars;
    return { ok: true };
  });
}

/** Ranking: maior média primeiro; empate decide quem tem mais votos. */
function ranking_(data) {
  const cands = data.candidates || {}, votes = data.votes || {};
  return Object.keys(cands).map(owner => {
    const id = cands[owner].copy;
    let sum = 0, count = 0;
    Object.keys(votes).forEach(v => { const s = votes[v][id]; if (s) { sum += s; count++; } });
    return { id: id, owner: owner, avg: count ? Math.round((sum / count) * 100) / 100 : 0, count: count, at: cands[owner].at };
  }).sort((a, b) => b.avg - a.avg || b.count - a.count || (a.at < b.at ? -1 : 1));
}

/** Para a página de votação: fotos (sem dizer de quem são) e, no fim, o ranking. */
function listCandidates_(id, ev, folderId, voter) {
  const status = votingStatus_(ev);
  const v = liveConfig_(ev).voting;
  const out = { ok: true, name: ev.name, status: status, start: v ? v.start : '', end: v ? v.end : '', pick: v ? v.pick : 1 };
  if (status === 'off' || status === 'waiting' || status === 'nominating') return out;
  const data = readVotes_(ev).data;
  const mine = (data.candidates || {})[String(folderId || '')];
  const myVotes = ((data.votes || {})[String(voter || '')]) || {};
  if (status === 'closed') {
    out.ranking = ranking_(data).map((r, i) => ({ id: r.id, pos: i + 1, avg: r.avg, count: r.count, mine: !!mine && mine.copy === r.id }));
  } else {
    out.candidates = Object.keys(data.candidates || {}).map(k => {
      const c = data.candidates[k].copy;
      return { id: c, mine: !!mine && mine.copy === c, stars: myVotes[c] || 0 };
    });
  }
  return out;
}

/** Entrega a cópia reduzida de uma foto candidata (sem abrir o Drive para ninguém). */
function votePhoto_(id, ev, copyId, skipStatus) {
  if (!skipStatus) {
    const status = votingStatus_(ev);
    if (status === 'off' || status === 'waiting' || status === 'nominating') throw new Error('A votação ainda não começou.');
  }
  const data = readVotes_(ev).data;
  const ok = Object.keys(data.candidates || {}).some(k => data.candidates[k].copy === copyId);
  if (!ok) throw new Error('Foto não encontrada.');
  const blob = DriveApp.getFileById(copyId).getBlob();
  return { ok: true, mime: blob.getContentType(), data: Utilities.base64Encode(blob.getBytes()) };
}

/** Painel: situação da votação e ranking com o nome de quem tirou cada foto. */
function getVoting(senha, id) {
  checkSenha_(senha);
  const ev = getEvent_(id);
  if (!ev) throw new Error('Festa não encontrada.');
  const data = readVotes_(ev).data;
  const v = liveConfig_(ev).voting;
  const names = {};
  const ranking = ranking_(data).map((r, i) => {
    if (!(r.owner in names)) {
      try { names[r.owner] = DriveApp.getFolderById(r.owner).getName(); } catch (_) { names[r.owner] = '—'; }
    }
    return { id: r.id, pos: i + 1, avg: r.avg, count: r.count, guest: names[r.owner] };
  });
  return {
    status: votingStatus_(ev),
    start: v ? v.start : '', end: v ? v.end : '', pick: v ? v.pick : 1,
    voters: Object.keys(data.votes || {}).length,
    ranking: ranking,
    voteLink: eventLink_(getSiteUrl_() + 'votar/', id),
  };
}

/** Painel: foto de uma candidata (miniatura do ranking). */
function getVotePhoto(senha, id, copyId) {
  checkSenha_(senha);
  const ev = getEvent_(id);
  if (!ev) throw new Error('Festa não encontrada.');
  return votePhoto_(id, ev, copyId, true);
}

// ---------------------------------------------------------------- telão ao vivo

function clearWallCache_(id) {
  try { CacheService.getScriptCache().remove('wall_' + id); } catch (_) {}
}

function checkWallKey_(id, ev, wallKey) {
  ensureKeys_(id, ev);
  if (!wallKey || !timingSafeEqual_(ev.wallKey, String(wallKey))) {
    Utilities.sleep(500);
    throw new Error('Link do Telão inválido. Abra pelo Painel da festa.');
  }
}

function scanEventPhotos_(ev) {
  const eventFolder = DriveApp.getFolderById(ev.folderId);
  const challenges = eventConfig_(ev).challenges || [];
  const chBySlug = {};
  challenges.forEach(c => {
    const slug = sanitize_(c.title) || c.id;
    chBySlug[slug] = c.title;
  });

  const photos = [];
  let guestsWithPhotos = 0;
  const folders = eventFolder.getFolders();
  while (folders.hasNext()) {
    const gf = folders.next();
    if (gf.isTrashed() || gf.getName() === VOTE_FOLDER) continue;
    const guestName = gf.getName();
    let count = 0;
    const files = gf.getFiles();
    while (files.hasNext()) {
      const f = files.next();
      const fname = f.getName();
      if (f.isTrashed() || fname.indexOf('00_SELFIE') === 0 || !/^image\//.test(f.getMimeType())) continue;
      count++;
      let chTitle = '';
      const m = fname.match(/_DESAFIO-([^_]+)_/);
      if (m && m[1]) chTitle = chBySlug[m[1]] || m[1].replace(/-/g, ' ');
      photos.push({
        id: f.getId(),
        guest: guestName,
        challenge: chTitle,
        at: f.getDateCreated().toISOString(),
      });
    }
    if (count > 0) guestsWithPhotos++;
  }
  photos.sort((a, b) => (a.at < b.at ? 1 : -1));
  return { photos: photos, guests: guestsWithPhotos };
}

/** Lista as fotos da festa para o Telão ao vivo (exige wallKey + respeita moderação + cache 15s). */
function wallList_(id, ev, wallKey) {
  checkWallKey_(id, ev, wallKey);
  if (isExpired_(ev)) return { ok: false, expired: true, error: 'O prazo de 7 dias desta festa foi encerrado.' };

  const cache = CacheService.getScriptCache();
  const cached = cache.get('wall_' + id);
  if (cached) {
    try { return JSON.parse(cached); } catch (_) {}
  }

  const scan = scanEventPhotos_(ev);
  const hidden = {};
  (ev.hiddenPhotos || []).forEach(fid => { hidden[fid] = true; });
  const approved = {};
  (ev.approvedPhotos || []).forEach(fid => { approved[fid] = true; });
  const mod = !!ev.moderateWall;

  const visible = scan.photos.filter(p => !hidden[p.id] && (!mod || approved[p.id]));
  const site = getSiteUrl_();
  const base = site + (/\/$/.test(site) ? '' : '/');
  const out = {
    ok: true,
    name: ev.name,
    theme: eventConfig_(ev).theme,
    hasLogo: !!ev.brandLogoId,
    status: eventStatus_(ev),
    votingStatus: votingStatus_(ev),
    moderateWall: mod,
    guestLink: eventLink_(site, id),
    voteLink: eventLink_(base + 'votar/', id),
    total: visible.length,
    guests: scan.guests,
    photos: visible.slice(0, 300),
  };
  try {
    const raw = JSON.stringify(out);
    if (raw.length < 90000) cache.put('wall_' + id, raw, 15);
  } catch (_) {}
  return out;
}

/** Entrega uma foto da festa para o Telão ao vivo (valida wallKey e pertencimento). */
function wallPhoto_(ev, fileId, wallKey, preferThumb, skipKeyCheck) {
  if (!skipKeyCheck) {
    if (!wallKey || !ev.wallKey || !timingSafeEqual_(ev.wallKey, String(wallKey))) {
      Utilities.sleep(500);
      throw new Error('Acesso negado ao Telão.');
    }
  }
  fileId = String(fileId || '');
  if (!/^[A-Za-z0-9_-]{10,}$/.test(fileId)) throw new Error('Foto inválida.');
  const file = DriveApp.getFileById(fileId);
  if (file.isTrashed() || file.getName().indexOf('00_SELFIE') === 0 || !/^image\//.test(file.getMimeType())) {
    throw new Error('Foto indisponível.');
  }
  let belongs = false;
  const parents = file.getParents();
  while (parents.hasNext()) {
    const p = parents.next();
    if (!p.isTrashed() && p.getName() !== VOTE_FOLDER && isInFolder_(p, ev.folderId)) {
      belongs = true;
      break;
    }
  }
  if (!belongs) throw new Error('Foto não encontrada nesta festa.');

  let blob = null;
  if (preferThumb) {
    try { blob = file.getThumbnail(); } catch (_) {}
  }
  if (!blob) {
    if (file.getSize() <= 6 * 1024 * 1024) {
      blob = file.getBlob();
    } else {
      try { blob = file.getThumbnail(); } catch (_) {}
      if (!blob) blob = file.getBlob();
    }
  }
  return { ok: true, mime: blob.getContentType() || 'image/jpeg', data: Utilities.base64Encode(blob.getBytes()) };
}

// ---------------------------------------------------------------- painel da festa e ambiente do aniversariante

function ensureKeys_(id, ev) {
  let dirty = false;
  if (!ev.hostKey) { ev.hostKey = Utilities.getUuid().replace(/-/g, '').slice(0, 16); dirty = true; }
  if (!ev.honoreeKey) { ev.honoreeKey = Utilities.getUuid().replace(/-/g, '').slice(0, 16); dirty = true; }
  if (!ev.wallKey) { ev.wallKey = Utilities.getUuid().replace(/-/g, '').slice(0, 16); dirty = true; }
  if (ev.adminRole !== 'producer' && ev.adminRole !== 'host') { ev.adminRole = 'host'; dirty = true; }
  if (dirty) saveEvent_(id, ev);
  return ev;
}

function checkHostKey_(id, ev, key) {
  ensureKeys_(id, ev);
  if (!key || !timingSafeEqual_(ev.hostKey, String(key))) {
    Utilities.sleep(600);
    throw new Error('Link de acesso ao painel da festa inválido.');
  }
}

function hostGet_(id, ev, key) {
  checkHostKey_(id, ev, key);
  const pub = publicEvent_(id, ev);
  const data = readVotes_(ev).data;
  const names = {};
  const ranking = ranking_(data).map((r, i) => {
    if (!(r.owner in names)) {
      try { names[r.owner] = DriveApp.getFolderById(r.owner).getName(); } catch (_) { names[r.owner] = '—'; }
    }
    return { id: r.id, pos: i + 1, avg: r.avg, count: r.count, guest: names[r.owner] };
  });
  return {
    ok: true,
    event: pub,
    voting: {
      status: votingStatus_(ev),
      voters: Object.keys(data.votes || {}).length,
      ranking: ranking,
    },
  };
}

function hostVotePhoto_(id, ev, key, copyId) {
  checkHostKey_(id, ev, key);
  return votePhoto_(id, ev, copyId, true);
}

/** Painel da festa: lista fotos recentes para moderação do Telão. */
function hostWall_(id, ev, key) {
  checkHostKey_(id, ev, key);
  const scan = scanEventPhotos_(ev);
  const hidden = {};
  (ev.hiddenPhotos || []).forEach(fid => { hidden[fid] = true; });
  const approved = {};
  (ev.approvedPhotos || []).forEach(fid => { approved[fid] = true; });
  return {
    ok: true,
    moderateWall: !!ev.moderateWall,
    photos: scan.photos.slice(0, 48).map(p => ({
      id: p.id,
      guest: p.guest,
      challenge: p.challenge,
      at: p.at,
      hidden: !!hidden[p.id],
      approved: !!approved[p.id],
    })),
  };
}

function hostThumb_(id, ev, key, fileId) {
  checkHostKey_(id, ev, key);
  return wallPhoto_(ev, fileId, '', true, true);
}

function hostModerate_(body) {
  const id = String(body.event || '');
  const ev = getEvent_(id);
  if (!ev) throw new Error('Festa não encontrada.');
  checkHostKey_(id, ev, body.key);
  const fileId = String(body.fileId || '');
  if (!/^[A-Za-z0-9_-]{10,}$/.test(fileId)) throw new Error('Foto inválida.');

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const fresh = getEvent_(id);
    const hidden = (fresh.hiddenPhotos || []).filter(x => x !== fileId);
    const approved = (fresh.approvedPhotos || []).filter(x => x !== fileId);
    if (body.mode === 'hide') {
      hidden.push(fileId);
    } else if (body.mode === 'approve') {
      approved.push(fileId);
    }
    fresh.hiddenPhotos = hidden.slice(-200);
    fresh.approvedPhotos = approved.slice(-200);
    saveEvent_(id, fresh);
    clearWallCache_(id);
    return { ok: true, hidden: body.mode === 'hide', approved: body.mode === 'approve' };
  } finally {
    lock.releaseLock();
  }
}

function hostAcceptTerms_(body) {
  const id = String(body.event || '');
  const ev = getEvent_(id);
  if (!ev) throw new Error('Festa não encontrada.');
  checkHostKey_(id, ev, body.key);
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const fresh = getEvent_(id);
    fresh.termsAcceptedAt = new Date().toISOString();
    saveEvent_(id, fresh);
    return { ok: true, termsAcceptedAt: fresh.termsAcceptedAt };
  } finally {
    lock.releaseLock();
  }
}

/** Logo/capa personalizada da festa ou empresa (salva na pasta da festa, máx 500 KB). */
function hostUploadLogo_(body) {
  const id = String(body.event || '');
  const ev = getEvent_(id);
  if (!ev) throw new Error('Festa não encontrada.');
  checkHostKey_(id, ev, body.key);

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const fresh = getEvent_(id);
    if (body.remove) {
      if (fresh.brandLogoId) {
        try { DriveApp.getFileById(fresh.brandLogoId).setTrashed(true); } catch (_) {}
      }
      fresh.brandLogoId = '';
      saveEvent_(id, fresh);
      clearWallCache_(id);
      try { CacheService.getScriptCache().remove('logo_' + id); } catch (_) {}
      return { ok: true, hasLogo: false };
    }
    const mimeType = String(body.mimeType || 'image/jpeg');
    if (!/^image\//.test(mimeType)) throw new Error('Envie uma imagem válida.');
    const bytes = Utilities.base64Decode(String(body.data || ''));
    if (!bytes.length || bytes.length > 600 * 1024) throw new Error('Imagem do logo muito grande (máx. 600 KB).');
    if (fresh.brandLogoId) {
      try { DriveApp.getFileById(fresh.brandLogoId).setTrashed(true); } catch (_) {}
    }
    const folder = DriveApp.getFolderById(fresh.folderId);
    const file = folder.createFile(Utilities.newBlob(bytes, mimeType, '00_LOGO_FESTA.' + extension_(mimeType)));
    fresh.brandLogoId = file.getId();
    saveEvent_(id, fresh);
    clearWallCache_(id);
    try { CacheService.getScriptCache().remove('logo_' + id); } catch (_) {}
    return { ok: true, hasLogo: true };
  } finally {
    lock.releaseLock();
  }
}

function brandLogo_(id, ev) {
  if (!ev.brandLogoId) return { ok: false, error: 'Sem logo.' };
  const cache = CacheService.getScriptCache();
  const cached = cache.get('logo_' + id);
  if (cached) {
    try { return JSON.parse(cached); } catch (_) {}
  }
  const file = DriveApp.getFileById(ev.brandLogoId);
  if (file.isTrashed()) return { ok: false, error: 'Sem logo.' };
  const blob = file.getBlob();
  const out = { ok: true, mime: blob.getContentType() || 'image/jpeg', data: Utilities.base64Encode(blob.getBytes()) };
  try {
    const raw = JSON.stringify(out);
    if (raw.length < 95000) cache.put('logo_' + id, raw, 3600);
  } catch (_) {}
  return out;
}

function hostUpdate_(body) {
  const id = String(body.event || '');
  const ev = getEvent_(id);
  if (!ev) throw new Error('Festa não encontrada.');
  checkHostKey_(id, ev, body.key);

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const fresh = getEvent_(id);
    if (!fresh) throw new Error('Festa não encontrada.');
    if (typeof body.active === 'boolean') fresh.active = body.active;
    if (typeof body.moderateWall === 'boolean') { fresh.moderateWall = body.moderateWall; clearWallCache_(id); }
    if (body.cfg) {
      const cfg = body.cfg;
      const name = String(cfg.name || fresh.name || '').trim().slice(0, 80);
      if (name.length < 3) throw new Error('Escreva o nome da festa (mínimo 3 letras).');
      const clean = cleanConfig_(cfg);
      if (name !== fresh.name) {
        try { DriveApp.getFolderById(fresh.folderId).setName(name); } catch (_) {}
      }
      // Limite de fotos e data de expiração só podem ser alterados pelo Administrador Geral
      const keepMax = fresh.maxPhotos || DEFAULT_MAX_PHOTOS;
      const keepExp = fresh.expiresAt || defaultExpiresAt_(fresh.created, fresh.endsAt);
      Object.assign(fresh, clean, { name: name, maxPhotos: keepMax, expiresAt: keepExp });
    } else if (body.adminRole === 'producer' || body.adminRole === 'host') {
      fresh.adminRole = body.adminRole;
    }
    ensureKeys_(id, fresh);
    saveEvent_(id, fresh);
    return hostGet_(id, fresh, fresh.hostKey);
  } finally {
    lock.releaseLock();
  }
}

function hostVoting_(body) {
  const id = String(body.event || '');
  const ev = getEvent_(id);
  if (!ev) throw new Error('Festa não encontrada.');
  checkHostKey_(id, ev, body.key);

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const fresh = getEvent_(id);
    if (body.mode === 'start') {
      const pick = Math.max(1, Math.min(60, parseInt(body.minutes, 10) || fresh.votingPick || 1));
      fresh.features = Object.assign({}, eventFeatures_(fresh), { voting: true });
      fresh.votingPick = pick;
      fresh.votingStart = new Date(Date.now() + pick * 60000).toISOString();
      if (fresh.votingEnd && Date.parse(fresh.votingEnd) <= Date.parse(fresh.votingStart)) fresh.votingEnd = '';
    } else if (body.mode === 'end') {
      const now = Date.now();
      if (!fresh.votingStart || Date.parse(fresh.votingStart) > now) fresh.votingStart = new Date(now - 1000).toISOString();
      fresh.votingEnd = new Date(now).toISOString();
    } else {
      throw new Error('Ação de votação inválida.');
    }
    saveEvent_(id, fresh);
    return hostGet_(id, fresh, fresh.hostKey);
  } finally {
    lock.releaseLock();
  }
}

/** Ambiente do Aniversariante (somente quando adminRole === 'producer'): fotos aleatórias SEM identificação. */
function honoreePhotos_(ev, token) {
  if (isExpired_(ev)) {
    return { ok: false, expired: true, name: ev.name, error: 'O prazo de 7 dias desta festa foi encerrado.' };
  }
  if (ev.adminRole !== 'producer') {
    return { ok: false, disabled: true, name: ev.name, error: 'Este ambiente só fica ativo quando a festa é administrada pelo produtor.' };
  }
  if (!token || !ev.honoreeKey || !timingSafeEqual_(ev.honoreeKey, String(token))) {
    Utilities.sleep(600);
    throw new Error('Link do ambiente do aniversariante inválido.');
  }
  const eventFolder = DriveApp.getFolderById(ev.folderId);
  const ids = [];
  const folders = eventFolder.getFolders();
  while (folders.hasNext()) {
    const gf = folders.next();
    if (gf.isTrashed() || gf.getName() === VOTE_FOLDER) continue;
    const files = gf.getFiles();
    while (files.hasNext()) {
      const f = files.next();
      const fname = f.getName();
      if (f.isTrashed() || fname.indexOf('00_SELFIE') === 0 || !/^image\//.test(f.getMimeType())) continue;
      ids.push(f.getId());
    }
  }
  // Embaralha aleatoriamente (Fisher-Yates) e não envia NENHUM dado de autoria
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = ids[i]; ids[i] = ids[j]; ids[j] = tmp;
  }
  return {
    ok: true,
    name: ev.name,
    total: ids.length,
    photos: ids.slice(0, 60).map(fid => ({ id: fid })),
  };
}

function honoreePhoto_(ev, token, fileId, preferThumb) {
  if (ev.adminRole !== 'producer') throw new Error('Ambiente do aniversariante desativado.');
  if (!token || !ev.honoreeKey || !timingSafeEqual_(ev.honoreeKey, String(token))) {
    Utilities.sleep(600);
    throw new Error('Acesso inválido.');
  }
  return wallPhoto_(ev, fileId, '', !!preferThumb, true);
}

// ---------------------------------------------------------------- administração

/** Configura a senha inicial no primeiro acesso ao painel e prepara a pasta no Drive. */
function setupPassword(novaSenha, appUrlHint) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    if (hasPassword_()) throw new Error('A senha de administrador já foi configurada.');
    const s = String(novaSenha || '');
    if (s.length < 6) throw new Error('Escolha uma senha com pelo menos 6 caracteres.');

    const props = PropertiesService.getScriptProperties();
    const salt = Utilities.getUuid();
    props.setProperties({
      admin_salt: salt,
      admin_hash: hashPassword_(salt, s),
    });
    if (isValidExecUrl_(appUrlHint)) {
      props.setProperty('app_url', appUrlHint);
    }

    const root = getRootFolder_();
    return {
      rootFolderUrl: 'https://drive.google.com/drive/folders/' + root.getId(),
      appUrl: getAppUrl_(),
      events: listEventsInternal_(),
    };
  } finally {
    lock.releaseLock();
  }
}

/** Retorna dados gerais do painel e lista de festas. */
function getAdminData(senha, appUrlHint) {
  checkSenha_(senha);
  ensureCleanupTrigger_();
  if (isValidExecUrl_(appUrlHint)) {
    const props = PropertiesService.getScriptProperties();
    if (!props.getProperty('app_url')) props.setProperty('app_url', appUrlHint);
  }
  const root = getRootFolder_();
  return {
    rootFolderUrl: 'https://drive.google.com/drive/folders/' + root.getId(),
    appUrl: getAppUrl_(),
    siteUrl: getSiteUrl_(),
    events: listEventsInternal_(),
  };
}

/** Atualiza o URL público (/exec) usado na geração dos QR Codes, se necessário. */
function setPublicAppUrl(senha, url) {
  checkSenha_(senha);
  const clean = String(url || '').trim().split('?')[0];
  if (!isValidExecUrl_(clean)) {
    throw new Error('Informe o URL público do App da Web terminado em /exec.');
  }
  PropertiesService.getScriptProperties().setProperty('app_url', clean);
  return { appUrl: clean, events: listEventsInternal_() };
}

/**
 * Salva o endereço do site dos convidados (ex.: https://foto-festa.netlify.app).
 * Com ele, os QR Codes novos apontam para o site e os antigos são redirecionados.
 * Enviar vazio volta ao DEFAULT_SITE_URL.
 */
function setSiteUrl(senha, url) {
  checkSenha_(senha);
  const clean = String(url || '').trim().split(/[?#]/)[0].replace(/\/index\.html$/, '').replace(/\/+$/, '');
  const props = PropertiesService.getScriptProperties();
  if (!clean) {
    props.deleteProperty('site_url');
  } else {
    if (!/^https:\/\/[A-Za-z0-9.-]+\.[A-Za-z]{2,}(\/[A-Za-z0-9._~\/-]*)?$/.test(clean)) {
      throw new Error('Informe o endereço do site começando com https://');
    }
    props.setProperty('site_url', clean + '/');
  }
  return { siteUrl: getSiteUrl_(), events: listEventsInternal_() };
}

/**
 * Cria uma festa: pasta própria no Drive + código único para o QR Code.
 * cfg = { name, selfieText, startsAt, endsAt, challenges: [{id?, title}], rewards: [{kind, n, title, prize}] }
 */
function createEvent(senha, cfg) {
  checkSenha_(senha);
  cfg = cfg || {};
  const name = String(cfg.name || '').trim().slice(0, 80);
  if (name.length < 3) throw new Error('Escreva o nome da festa (mínimo 3 letras).');
  const clean = cleanConfig_(cfg);

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const root = getRootFolder_();
    const folder = root.createFolder(name);
    const nowIso = new Date().toISOString();
    const ev = Object.assign({
      name: name,
      folderId: folder.getId(),
      active: true,
      photoCount: 0,
      hostKey: Utilities.getUuid().replace(/-/g, '').slice(0, 16),
      honoreeKey: Utilities.getUuid().replace(/-/g, '').slice(0, 16),
      created: nowIso,
    }, clean);
    if (!ev.expiresAt) ev.expiresAt = defaultExpiresAt_(nowIso, ev.endsAt);
    const id = Utilities.getUuid().replace(/-/g, '').slice(0, 16);
    saveEvent_(id, ev);
    ensureCleanupTrigger_();
    return publicEvent_(id, ev);
  } finally {
    lock.releaseLock();
  }
}

/** Altera nome, frase da selfie, horário, desafios e recompensas de uma festa. */
function updateEvent(senha, id, cfg) {
  checkSenha_(senha);
  cfg = cfg || {};
  const name = String(cfg.name || '').trim().slice(0, 80);
  if (name.length < 3) throw new Error('Escreva o nome da festa (mínimo 3 letras).');
  const clean = cleanConfig_(cfg);

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ev = getEvent_(id);
    if (!ev) throw new Error('Festa não encontrada.');
    if (name !== ev.name) {
      try { DriveApp.getFolderById(ev.folderId).setName(name); } catch (_) { /* pasta sem acesso */ }
    }
    Object.assign(ev, clean, { name: name });
    if (!ev.expiresAt) ev.expiresAt = defaultExpiresAt_(ev.created, ev.endsAt);
    if (ev.expiresAt && Date.parse(ev.expiresAt) > Date.now()) ev.expiredHandled = false;
    saveEvent_(id, ev);
    return publicEvent_(id, ev);
  } finally {
    lock.releaseLock();
  }
}

/**
 * Exclui a festa: o QR Code deixa de funcionar e a pasta (com todas as fotos)
 * vai para a lixeira do Google Drive, de onde pode ser recuperada por 30 dias.
 */
function deleteEvent(senha, id) {
  checkSenha_(senha);
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ev = getEvent_(id);
    if (!ev) throw new Error('Festa não encontrada.');
    let trashed = false;
    try { DriveApp.getFolderById(ev.folderId).setTrashed(true); trashed = true; } catch (_) { /* pasta já apagada */ }
    PropertiesService.getScriptProperties().deleteProperty('ev_' + id);
    return { trashed: trashed, events: listEventsInternal_() };
  } finally {
    lock.releaseLock();
  }
}

/** Lista as festas cadastradas, da mais nova para a mais antiga. */
function listEvents(senha) {
  checkSenha_(senha);
  return listEventsInternal_();
}

/** Abre ou encerra o envio de fotos de uma festa. */
function setEventActive(senha, id, active) {
  checkSenha_(senha);
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ev = getEvent_(id);
    if (!ev) throw new Error('Festa não encontrada.');
    ev.active = !!active;
    saveEvent_(id, ev);
    return publicEvent_(id, ev);
  } finally {
    lock.releaseLock();
  }
}

/** Estende o prazo de disponibilidade da festa (+7 dias ou até o máximo de 30 dias após a festa). */
function extendEventRetention(senha, id, mode) {
  checkSenha_(senha);
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ev = getEvent_(id);
    if (!ev) throw new Error('Festa não encontrada.');
    ensureLimits_(id, ev);
    const maxMs = Date.parse(maxExpiresAt_(ev));
    let targetMs = maxMs;
    if (mode === 'plus7') {
      const base = Math.max(Date.now(), Date.parse(ev.expiresAt || '') || Date.now());
      targetMs = Math.min(maxMs, base + 7 * 86400000);
    }
    ev.expiresAt = new Date(targetMs).toISOString();
    if (targetMs > Date.now()) {
      ev.expiredHandled = false;
      try {
        const folder = DriveApp.getFolderById(ev.folderId);
        if (folder.isTrashed()) folder.setTrashed(false);
      } catch (_) {}
    }
    saveEvent_(id, ev);
    clearWallCache_(id);
    return publicEvent_(id, ev);
  } finally {
    lock.releaseLock();
  }
}

// ---------------------------------------------------------------- segurança e pastas

function getRootFolder_() {
  const props = PropertiesService.getScriptProperties();
  const manualId = ROOT_FOLDER_ID && ROOT_FOLDER_ID !== 'COLE_AQUI_O_ID_DA_PASTA' ? ROOT_FOLDER_ID.trim() : '';
  const savedId = manualId || props.getProperty('root_folder_id') || '';

  if (savedId) {
    try {
      const f = DriveApp.getFolderById(savedId);
      if (!f.isTrashed()) return f;
    } catch (_) {
      if (manualId) throw new Error('ROOT_FOLDER_ID inválido ou sem permissão no Drive.');
    }
  }

  const existing = DriveApp.getRootFolder().getFoldersByName(ROOT_FOLDER_NAME);
  while (existing.hasNext()) {
    const f = existing.next();
    if (!f.isTrashed()) {
      props.setProperty('root_folder_id', f.getId());
      return f;
    }
  }

  const created = DriveApp.createFolder(ROOT_FOLDER_NAME);
  props.setProperty('root_folder_id', created.getId());
  return created;
}

function getAppUrl_() {
  const saved = PropertiesService.getScriptProperties().getProperty('app_url');
  if (saved) return saved;
  const auto = ScriptApp.getService().getUrl() || '';
  if (auto && /\/exec$/.test(auto)) return auto;
  return DEFAULT_APP_URL || auto;
}

function getSiteUrl_() {
  const saved = PropertiesService.getScriptProperties().getProperty('site_url');
  return saved && saved !== 'none' ? saved : DEFAULT_SITE_URL;
}

// ---------------------------------------------------------------- horário, desafios e recompensas

// Recompensas usadas quando a festa não tem nenhuma configurada.
const DEFAULT_REWARDS = [
  { kind: 'fotos', n: 5, title: 'Fotógrafo(a) oficial da festa', prize: '' },
  { kind: 'fotos', n: 10, title: 'Olhar de artista', prize: '' },
  { kind: 'fotos', n: 20, title: 'Lente de ouro', prize: '' },
];

/** Situação do envio: 'open', 'soon', 'ended', 'full' (limite de fotos), 'expired' (7 dias) ou 'closed'. */
function isExpired_(ev) {
  if (!ev) return false;
  if (ev.expiredHandled) return true;
  return !!(ev.expiresAt && Date.now() > Date.parse(ev.expiresAt));
}

function eventBaseMs_(createdIso, endsAtIso, startsAtIso) {
  const pick = (endsAtIso && !isNaN(Date.parse(endsAtIso))) ? endsAtIso
    : (startsAtIso && !isNaN(Date.parse(startsAtIso))) ? startsAtIso
      : createdIso;
  return pick && !isNaN(Date.parse(pick)) ? Date.parse(pick) : Date.now();
}

function defaultExpiresAt_(createdIso, endsAtIso, startsAtIso) {
  return new Date(eventBaseMs_(createdIso, endsAtIso, startsAtIso) + DEFAULT_RETENTION_DAYS * 86400000).toISOString();
}

function maxExpiresAt_(ev) {
  return new Date(eventBaseMs_(ev.created, ev.endsAt, ev.startsAt) + MAX_RETENTION_DAYS * 86400000).toISOString();
}

function countEventPhotos_(ev) {
  let total = 0;
  try {
    const eventFolder = DriveApp.getFolderById(ev.folderId);
    const folders = eventFolder.getFolders();
    while (folders.hasNext()) {
      const gf = folders.next();
      if (gf.isTrashed() || gf.getName() === VOTE_FOLDER) continue;
      const files = gf.getFiles();
      while (files.hasNext()) {
        const f = files.next();
        if (!f.isTrashed() && f.getName().indexOf('00_SELFIE') !== 0 && /^image\//.test(f.getMimeType())) total++;
      }
    }
  } catch (_) {}
  return total;
}

function ensureLimits_(id, ev) {
  let dirty = false;
  if (!(ev.maxPhotos >= 1)) { ev.maxPhotos = DEFAULT_MAX_PHOTOS; dirty = true; }
  if (!ev.expiresAt) { ev.expiresAt = defaultExpiresAt_(ev.created, ev.endsAt, ev.startsAt); dirty = true; }
  if (typeof ev.photoCount !== 'number') { ev.photoCount = countEventPhotos_(ev); dirty = true; }
  if (dirty && id) saveEvent_(id, ev);
  return ev;
}

/** Gatilho diário automático: encerra festas vencidas (7 dias) e move a pasta para a lixeira. */
function limparFestasExpiradas() {
  const props = PropertiesService.getScriptProperties();
  const all = props.getProperties();
  let cleaned = 0;
  Object.keys(all).filter(k => k.indexOf('ev_') === 0).forEach(k => {
    const id = k.slice(3);
    let ev;
    try { ev = JSON.parse(all[k]); } catch (_) { return; }
    if (!ev.expiresAt) {
      ev.expiresAt = defaultExpiresAt_(ev.created, ev.endsAt);
      saveEvent_(id, ev);
    }
    if (!ev.expiredHandled && ev.expiresAt && Date.now() > Date.parse(ev.expiresAt)) {
      ev.active = false;
      ev.expiredHandled = true;
      ev.expiredAt = new Date().toISOString();
      try {
        const folder = DriveApp.getFolderById(ev.folderId);
        if (!folder.isTrashed()) folder.setTrashed(true);
      } catch (_) {}
      saveEvent_(id, ev);
      cleaned++;
    } else if (ev.expiredHandled && ev.expiredAt && Date.now() - Date.parse(ev.expiredAt) > 35 * 86400000) {
      props.deleteProperty(k);
    }
  });
  Logger.log('limparFestasExpiradas: ' + cleaned + ' festa(s) encerrada(s).');
  return cleaned;
}

/** Cria o gatilho diário automático (04h) se ainda não existir. */
function ensureCleanupTrigger_() {
  try {
    const exists = ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'limparFestasExpiradas');
    if (!exists) {
      ScriptApp.newTrigger('limparFestasExpiradas').timeBased().everyDays(1).atHour(4).create();
    }
  } catch (_) { /* ignora se não houver permissão de trigger ainda */ }
}

function eventStatus_(ev) {
  if (isExpired_(ev)) return 'expired';
  if (!ev.active) return 'closed';
  const cfg = liveConfig_(ev);
  const now = Date.now();
  if (cfg.startsAt && now < Date.parse(cfg.startsAt)) return 'soon';
  if (cfg.endsAt && now > Date.parse(cfg.endsAt)) return 'ended';
  if (typeof ev.photoCount === 'number' && ev.photoCount >= (ev.maxPhotos || DEFAULT_MAX_PHOTOS)) return 'full';
  return 'open';
}

/**
 * Liga/desliga de cada recurso da festa. Desligar não apaga a configuração:
 * ao religar, horário, desafios e recompensas voltam como estavam.
 * Festas antigas (sem "features") ficam com o comportamento de antes.
 */
function eventFeatures_(ev) {
  const f = ev.features || {};
  const on = (v, dflt) => (typeof v === 'boolean' ? v : dflt);
  return {
    selfie: on(f.selfie, true),
    schedule: on(f.schedule, !!(ev.startsAt || ev.endsAt)),
    challenges: on(f.challenges, !!(ev.challenges && ev.challenges.length)),
    rewards: on(f.rewards, true),
    voting: on(f.voting, false),
  };
}

/** Configuração completa, como foi salva (para o painel). */
function eventConfig_(ev) {
  return {
    theme: THEMES[ev.theme] ? ev.theme : 'gold',
    welcomeText: ev.welcomeText || WELCOME_PADRAO,
    features: eventFeatures_(ev),
    selfieText: ev.selfieText || SELFIE_PADRAO,
    startsAt: ev.startsAt || '',
    endsAt: ev.endsAt || '',
    challenges: ev.challenges || [],
    rewards: ev.rewards || DEFAULT_REWARDS,
    votingStart: ev.votingStart || '',
    votingEnd: ev.votingEnd || '',
    votingPick: ev.votingPick || 1,
  };
}

/** Configuração em vigor (para os convidados): o que está desligado fica vazio. */
function liveConfig_(ev) {
  const c = eventConfig_(ev), f = c.features;
  return {
    theme: c.theme,
    welcomeText: c.welcomeText,
    selfie: f.selfie,
    selfieText: c.selfieText,
    startsAt: f.schedule ? c.startsAt : '',
    endsAt: f.schedule ? c.endsAt : '',
    challenges: f.challenges ? c.challenges : [],
    rewards: f.rewards ? c.rewards.filter(r => r.kind !== 'desafios' || f.challenges) : [],
    voting: f.voting ? { start: c.votingStart, end: c.votingEnd, pick: c.votingPick } : null,
  };
}

/** Valida e limpa o que vem do painel. */
function cleanConfig_(cfg) {
  const str = (v, max) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max);
  const when = v => {
    if (!v) return '';
    const t = Date.parse(v);
    if (isNaN(t)) throw new Error('Data ou hora inválida.');
    return new Date(t).toISOString();
  };

  const startsAt = when(cfg.startsAt);
  const endsAt = when(cfg.endsAt);
  if (startsAt && endsAt && Date.parse(endsAt) <= Date.parse(startsAt)) {
    throw new Error('O fim do envio precisa ser depois do início.');
  }

  const used = {};
  const challenges = (Array.isArray(cfg.challenges) ? cfg.challenges : [])
    .map(c => ({ id: String((c && c.id) || ''), title: str(c && c.title, 60) }))
    .filter(c => c.title)
    .slice(0, 20)
    .map(c => {
      let id = /^[a-z0-9]{1,12}$/.test(c.id) && !used[c.id] ? c.id : '';
      while (!id || used[id]) id = Math.random().toString(36).slice(2, 8);
      used[id] = true;
      return { id: id, title: c.title };
    });

  const rewards = (Array.isArray(cfg.rewards) ? cfg.rewards : [])
    .map(r => ({
      kind: r && r.kind === 'desafios' ? 'desafios' : 'fotos',
      n: Math.max(1, Math.min(999, parseInt(r && r.n, 10) || 0)),
      title: str(r && r.title, 50),
      prize: str(r && r.prize, 120),
    }))
    .filter(r => r.title)
    .slice(0, 12)
    .sort((a, b) => (a.kind === b.kind ? a.n - b.n : a.kind === 'fotos' ? -1 : 1));

  const fin = cfg.features || {};
  const features = {
    selfie: fin.selfie !== false,
    schedule: !!fin.schedule,
    challenges: !!fin.challenges,
    rewards: !!fin.rewards,
    voting: !!fin.voting,
  };
  const votingStart = when(cfg.votingStart);
  const votingEnd = when(cfg.votingEnd);
  const votingPick = Math.max(1, Math.min(60, parseInt(cfg.votingPick, 10) || 1));
  if (votingStart && votingEnd && Date.parse(votingEnd) <= Date.parse(votingStart)) {
    throw new Error('O fim da votação precisa ser depois do início.');
  }
  if (features.schedule && !startsAt && !endsAt) {
    throw new Error('Horário de envio ligado: preencha o começo, o fim ou os dois (ou desligue).');
  }
  if (features.challenges && !challenges.length) {
    throw new Error('Trilha de desafios ligada: adicione pelo menos um desafio (ou desligue).');
  }
  if (features.rewards && !rewards.length) {
    throw new Error('Recompensas ligadas: adicione pelo menos uma recompensa (ou desligue).');
  }
  if (features.rewards && features.challenges) {
    const tooMany = rewards.filter(r => r.kind === 'desafios' && r.n > challenges.length)[0];
    if (tooMany) {
      throw new Error('A recompensa "' + tooMany.title + '" pede ' + tooMany.n +
        ' desafios, mas a trilha tem ' + challenges.length + '.');
    }
  }

  const maxPhotos = Math.max(10, Math.min(10000, parseInt(cfg.maxPhotos, 10) || DEFAULT_MAX_PHOTOS));
  const expiresAt = when(cfg.expiresAt);

  return {
    adminRole: cfg.adminRole === 'producer' ? 'producer' : 'host',
    theme: THEMES[cfg.theme] ? cfg.theme : 'gold',
    welcomeText: str(cfg.welcomeText, 140) || WELCOME_PADRAO,
    maxPhotos: maxPhotos,
    expiresAt: expiresAt,
    features: features,
    votingStart: votingStart,
    votingEnd: votingEnd,
    votingPick: votingPick,
    selfieText: str(cfg.selfieText, 120) || SELFIE_PADRAO,
    startsAt: startsAt,
    endsAt: endsAt,
    challenges: challenges,
    rewards: rewards,
  };
}

function saveEvent_(id, ev) {
  const raw = JSON.stringify(ev);
  if (raw.length > 8500) throw new Error('Configuração grande demais. Use menos desafios ou textos mais curtos.');
  PropertiesService.getScriptProperties().setProperty('ev_' + id, raw);
}

function eventLink_(base, id) {
  return base + (base.indexOf('?') >= 0 ? '&' : '?') + 'e=' + id;
}

function isValidExecUrl_(url) {
  return /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(String(url || '').trim());
}

function hasPassword_() {
  if (ADMIN_SENHA && ADMIN_SENHA !== 'troque-esta-senha') return true;
  return !!PropertiesService.getScriptProperties().getProperty('admin_hash');
}

function hashPassword_(salt, senha) {
  const digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    salt + ':' + senha,
    Utilities.Charset.UTF_8
  );
  return digest.map(b => ('0' + (b & 0xff).toString(16)).slice(-2)).join('');
}

function timingSafeEqual_(a, b) {
  const sa = String(a || '');
  const sb = String(b || '');
  if (sa.length !== sb.length) return false;
  let diff = 0;
  for (let i = 0; i < sa.length; i++) {
    diff |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
  }
  return diff === 0;
}

function checkSenha_(senha) {
  if (!hasPassword_()) throw new Error('Configure a senha inicial recarregando o painel.');
  const props = PropertiesService.getScriptProperties();
  const hash = props.getProperty('admin_hash');
  const salt = props.getProperty('admin_salt');

  let ok = false;
  if (hash && salt) {
    ok = timingSafeEqual_(hashPassword_(salt, String(senha || '')), hash);
  } else if (ADMIN_SENHA && ADMIN_SENHA !== 'troque-esta-senha') {
    ok = timingSafeEqual_(String(senha || ''), ADMIN_SENHA);
  }

  if (!ok) {
    Utilities.sleep(1500);
    throw new Error('Senha incorreta.');
  }
}

// ---------------------------------------------------------------- utilidades

function listEventsInternal_() {
  const all = PropertiesService.getScriptProperties().getProperties();
  const baseUrl = getAppUrl_();
  return Object.keys(all)
    .filter(k => k.indexOf('ev_') === 0)
    .map(k => publicEvent_(k.slice(3), JSON.parse(all[k]), baseUrl))
    .sort((a, b) => (a.created < b.created ? 1 : -1));
}

function publicEvent_(id, ev, baseUrl) {
  ensureKeys_(id, ev);
  ensureLimits_(id, ev);
  const url = getSiteUrl_() || baseUrl || getAppUrl_();
  const base = url + (/\/$/.test(url) ? '' : '/');
  const cfg = eventConfig_(ev);
  return {
    id: id,
    name: ev.name,
    adminRole: ev.adminRole === 'producer' ? 'producer' : 'host',
    theme: cfg.theme,
    welcomeText: cfg.welcomeText,
    hasLogo: !!ev.brandLogoId,
    maxPhotos: ev.maxPhotos || DEFAULT_MAX_PHOTOS,
    photoCount: ev.photoCount || 0,
    expiresAt: ev.expiresAt || '',
    maxExpiresAt: maxExpiresAt_(ev),
    expired: isExpired_(ev),
    moderateWall: !!ev.moderateWall,
    termsAcceptedAt: ev.termsAcceptedAt || '',
    features: cfg.features,
    selfieText: cfg.selfieText,
    startsAt: cfg.startsAt,
    endsAt: cfg.endsAt,
    challenges: cfg.challenges,
    rewards: cfg.rewards,
    status: eventStatus_(ev),
    votingStart: cfg.votingStart,
    votingEnd: cfg.votingEnd,
    votingPick: cfg.votingPick,
    votingStatus: votingStatus_(ev),
    active: ev.active,
    created: ev.created,
    link: eventLink_(url, id),
    voteLink: eventLink_(base + 'votar/', id),
    screenLink: base + 'telao/?e=' + id + '&w=' + ev.wallKey,
    hostPanelLink: base + 'painel/?e=' + id + '&k=' + ev.hostKey,
    honoreeLink: base + 'aniversariante/?e=' + id + '&t=' + ev.honoreeKey,
    folderUrl: 'https://drive.google.com/drive/folders/' + ev.folderId,
  };
}

function getEvent_(id) {
  if (!id || !/^[a-f0-9]{16}$/.test(id)) return null;
  const raw = PropertiesService.getScriptProperties().getProperty('ev_' + id);
  return raw ? JSON.parse(raw) : null;
}

/** Deixa só letras, números, espaço e hífen no nome do convidado. */
function sanitize_(s) {
  return String(s || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9 -]/g, '')
    .trim().replace(/\s+/g, '-')
    .slice(0, 30);
}

function extension_(mimeType) {
  const map = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/heic': 'heic',
                'image/heif': 'heif', 'image/webp': 'webp', 'image/gif': 'gif' };
  return map[mimeType] || 'jpg';
}

/**
 * Rode esta função pelo editor do Apps Script para autorizar o acesso ao Drive
 * e criar/verificar a pasta principal "Foto Festa".
 */
function testarPasta() {
  const f = getRootFolder_();
  Logger.log('Pasta OK: ' + f.getName() + ' (https://drive.google.com/drive/folders/' + f.getId() + ')');
}

/**
 * Caso esqueça a senha de administrador no futuro, abra o editor do Apps Script
 * e execute esta função para permitir criar uma nova senha no painel (?admin=1).
 */
function resetarSenhaAdmin() {
  const props = PropertiesService.getScriptProperties();
  props.deleteProperty('admin_hash');
  props.deleteProperty('admin_salt');
  Logger.log('Senha resetada. Acesse o link ?admin=1 para cadastrar uma nova senha.');
}

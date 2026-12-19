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
const MAX_BYTES = 25 * 1024 * 1024;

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
    const cfg = liveConfig_(info);
    return json_({
      ok: true,
      name: info.name,
      status: eventStatus_(info),
      active: eventStatus_(info) === 'open', // versão anterior do site lê este campo
      selfie: cfg.selfie,
      selfieText: cfg.selfieText,
      startsAt: cfg.startsAt,
      endsAt: cfg.endsAt,
      challenges: cfg.challenges,
      rewards: cfg.rewards,
    });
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
    if (body.action !== 'upload') throw new Error('Ação inválida.');
    return json_(uploadPhoto(body));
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
  const status = eventStatus_(ev);
  if (status === 'soon') throw new Error('O envio de fotos ainda não começou.');
  if (status !== 'open') throw new Error('O envio de fotos desta festa foi encerrado.');
  if (!payload.data) throw new Error('Foto vazia.');

  const mimeType = String(payload.mimeType || '');
  if (!/^image\//.test(mimeType)) throw new Error('Só é possível enviar imagens.');

  const bytes = Utilities.base64Decode(payload.data);
  if (bytes.length > MAX_BYTES) throw new Error('Foto grande demais.');

  const isSelfie = payload.kind === 'selfie';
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
  folder.createFile(Utilities.newBlob(bytes, mimeType, name));
  return { ok: true, folderId: folder.getId(), challenge: challenge ? challenge.id : null };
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
    const ev = Object.assign({
      name: name,
      folderId: folder.getId(),
      active: true,
      created: new Date().toISOString(),
    }, clean);
    const id = Utilities.getUuid().replace(/-/g, '').slice(0, 16);
    saveEvent_(id, ev);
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

/** Situação do envio: 'open', 'soon' (ainda não começou), 'ended' (horário acabou) ou 'closed' (encerrada no painel). */
function eventStatus_(ev) {
  if (!ev.active) return 'closed';
  const cfg = liveConfig_(ev);
  const now = Date.now();
  if (cfg.startsAt && now < Date.parse(cfg.startsAt)) return 'soon';
  if (cfg.endsAt && now > Date.parse(cfg.endsAt)) return 'ended';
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
  };
}

/** Configuração completa, como foi salva (para o painel). */
function eventConfig_(ev) {
  return {
    features: eventFeatures_(ev),
    selfieText: ev.selfieText || SELFIE_PADRAO,
    startsAt: ev.startsAt || '',
    endsAt: ev.endsAt || '',
    challenges: ev.challenges || [],
    rewards: ev.rewards || DEFAULT_REWARDS,
  };
}

/** Configuração em vigor (para os convidados): o que está desligado fica vazio. */
function liveConfig_(ev) {
  const c = eventConfig_(ev), f = c.features;
  return {
    selfie: f.selfie,
    selfieText: c.selfieText,
    startsAt: f.schedule ? c.startsAt : '',
    endsAt: f.schedule ? c.endsAt : '',
    challenges: f.challenges ? c.challenges : [],
    rewards: f.rewards ? c.rewards.filter(r => r.kind !== 'desafios' || f.challenges) : [],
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
  };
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

  return {
    features: features,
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
  const url = getSiteUrl_() || baseUrl || getAppUrl_();
  const cfg = eventConfig_(ev);
  return {
    id: id,
    name: ev.name,
    features: cfg.features,
    selfieText: cfg.selfieText,
    startsAt: cfg.startsAt,
    endsAt: cfg.endsAt,
    challenges: cfg.challenges,
    rewards: cfg.rewards,
    status: eventStatus_(ev),
    active: ev.active,
    created: ev.created,
    link: eventLink_(url, id),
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

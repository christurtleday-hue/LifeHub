const CACHE = 'lifehub-v44';
try { importScripts('./import-core.js'); } catch (e) {}
const SHARE_CACHE = 'lifehub-share';
const BG_CACHE = 'lifehub-bg';
const ASSETS = ['./', './index.html', './styles.css', './app.js', './i18n.js', './safety.js', './time-core.js', './import-core.js', './levelup-core.js', './billing-core.js', './lock-core.js', './feedback-core.js', './lang/en.json', './lang/es.json', './lang/fr.json', './lang/de.json', './lang/it.json', './lang/pt-BR.json', './lang/pt-PT.json', './lang/nl.json', './lang/ar.json', './lang/he.json', './lang/fa.json', './lang/ur.json', './lang/hi.json', './lang/bn.json', './lang/id.json', './lang/tr.json', './lang/ru.json', './lang/uk.json', './lang/pl.json', './lang/vi.json', './lang/th.json', './lang/zh-CN.json', './lang/zh-TW.json', './lang/ja.json', './lang/ko.json', './manifest.webmanifest', './version.json', './businesses.json', './data/apps.json', './privacy.html', './terms.html', './support.html', './delete-account.html', './delete.html', './favicon.ico', './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-192.png', './icons/icon-maskable-512.png', './places-map.js', './friends-core.js', './friends.js', './vendor/leaflet/leaflet.js', './vendor/leaflet/leaflet.css', './vendor/leaflet/images/marker-icon.png', './vendor/leaflet/images/marker-icon-2x.png', './vendor/leaflet/images/marker-shadow.png', './vendor/leaflet/images/layers.png', './vendor/leaflet/images/layers-2x.png', './vendor/maplibre/maplibre-gl.js', './vendor/maplibre/maplibre-gl.css', './vendor/maplibre/leaflet-maplibre-gl.js'];

let profileId = '';
async function currentProfile() {
  if (profileId) return profileId;
  try {
    const cache = await caches.open(BG_CACHE);
    const res = await cache.match('./active-profile');
    if (res) profileId = (await res.text()).trim();
  } catch (e) {}
  return profileId || '';
}
function openDb() {
  return currentProfile().then(id => new Promise((res, rej) => {
    const r = indexedDB.open(id ? 'lifehub-media-' + id : 'lifehub-media', 2);
    r.onupgradeneeded = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains('images')) db.createObjectStore('images');
      if (!db.objectStoreNames.contains('files')) db.createObjectStore('files');
      if (!db.objectStoreNames.contains('inbox')) db.createObjectStore('inbox');
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }));
}

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(ASSETS.map(async path => {
      try {
        const res = await fetch(new URL(path, self.registration.scope), { cache: 'no-store' });
        if (res && res.ok) await cache.put(path, res);
      } catch (err) {}
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const ks = await caches.keys();
    await Promise.all(ks.filter(k => k !== CACHE && k !== SHARE_CACHE && k !== BG_CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
    const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    open.forEach(c => { try { c.postMessage({ type: 'lh-update' }); } catch (err) {} });
  })());
});

self.addEventListener('message', e => {
  if (!e.data) return;
  if (e.data.type === 'skipWaiting') self.skipWaiting();
  if (e.data.type === 'lh-profile') profileId = e.data.id || '';
});

async function backgroundRefresh() {
  const at = Date.now();
  try {
    const cache = await caches.open(BG_CACHE);
    const key = new Request(new URL('./version.json', self.registration.scope));
    const prev = await cache.match(key);
    const headers = {};
    if (prev) {
      const et = prev.headers.get('etag');
      const lm = prev.headers.get('last-modified');
      if (et) headers['If-None-Match'] = et;
      if (lm) headers['If-Modified-Since'] = lm;
    }
    const res = await fetch(key, { cache: 'no-store', headers });
    if (res.status === 304) return;
    if (res.ok) await cache.put(key, res.clone());
    await cache.put(new Request(new URL('./bg-refresh.json', self.registration.scope)), new Response(JSON.stringify({ at }), { headers: { 'Content-Type': 'application/json' } }));
  } catch (err) { return; }
  const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  open.forEach(c => { try { c.postMessage({ type: 'lh-refresh', at }); } catch (err) {} });
}
self.addEventListener('periodicsync', event => {
  if (event.tag === 'lifehub-refresh') event.waitUntil(backgroundRefresh());
});
self.addEventListener('sync', event => {
  if (event.tag === 'lifehub-refresh') event.waitUntil(backgroundRefresh());
});

function pushPayload(event) {
  if (!event.data) return {};
  try { return event.data.json(); } catch (e) {}
  try { return { body: event.data.text() }; } catch (e) { return {}; }
}
self.addEventListener('push', event => {
  const data = pushPayload(event);
  const emergency = data.kind === 'emergency' || data.emergency === true;
  const title = data.title || 'LifeHub';
  const opts = {
    body: data.body || '',
    icon: 'icons/icon-192.png',
    badge: 'icons/icon-192.png',
    tag: emergency ? 'lifehub-emergency' : (data.tag || 'lifehub-push'),
    renotify: true,
    data: { url: data.url || './', kind: emergency ? 'emergency' : (data.kind || 'message') }
  };
  if (emergency) { opts.requireInteraction = true; opts.vibrate = [400, 120, 400, 120, 800]; }
  else opts.vibrate = [80, 40, 80];
  event.waitUntil(self.registration.showNotification(title, opts));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || './';
  event.waitUntil((async () => {
    const target = new URL(url, self.registration.scope).href;
    const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of open) {
      if ('focus' in c) { await c.focus(); try { c.postMessage({ type: 'lh-open', url: target }); } catch (err) {} return; }
    }
    if (self.clients.openWindow) await self.clients.openWindow(target);
  })());
});

function isSharePost(url) {
  if (url.origin !== location.origin) return false;
  const scopePath = new URL(self.registration.scope).pathname;
  if (!url.pathname.startsWith(scopePath)) return false;
  const rest = url.pathname.slice(scopePath.length);
  return rest === '' || rest === 'index.html';
}

async function stashShare(file) {
  const db = await openDb();
  const id = 'doc_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const meta = { id, name: file.name || 'Shared file', type: file.type || '', size: file.size || 0, added: Date.now() };
  await new Promise((res, rej) => {
    const t = db.transaction(['files', 'inbox'], 'readwrite');
    t.objectStore('files').put(file, id);
    t.objectStore('inbox').put(meta, id);
    t.oncomplete = res;
    t.onerror = () => rej(t.error);
  });
}

function textFromBytes(buf) {
  const u8 = new Uint8Array(buf);
  let ascii = '', utf16 = '';
  for (let i = 0; i < u8.length; i++) ascii += (u8[i] >= 32 && u8[i] < 127) ? String.fromCharCode(u8[i]) : '\n';
  for (let i = 0; i + 1 < u8.length; i += 2) {
    const c = u8[i] | (u8[i + 1] << 8);
    utf16 += (c >= 32 && c < 127) ? String.fromCharCode(c) : '\n';
  }
  return ascii + '\n' + utf16;
}
function isShortcut(file) { return /\.(url|desktop|webloc|lnk)$/i.test(file.name || ''); }

async function handleShare(req) {
  let title = '', text = '', url = '', extra = '';
  const docs = [];
  try {
    const form = await req.formData();
    title = String(form.get('title') || '');
    text = String(form.get('text') || '');
    url = String(form.get('url') || '');
    const files = form.getAll('files').filter(f => f && typeof f.arrayBuffer === 'function' && (f.size || f.name));
    for (const f of files) {
      if (isShortcut(f)) { try { extra += '\n' + (f.name || '') + '\n' + textFromBytes(await f.arrayBuffer()); } catch (e) { extra += '\n' + (f.name || ''); } }
      else docs.push(f);
    }
  } catch (err) {}
  const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const classify = self.LifeHubImportCore && typeof self.LifeHubImportCore.classifyIncomingFiles === 'function'
    ? self.LifeHubImportCore.classifyIncomingFiles
    : null;
  const prepared = [];
  for (const f of docs) {
    let text = '';
    const n = String(f.name || '').toLowerCase();
    const ty = String(f.type || '').toLowerCase();
    const readable = /\.(ics|vcf|csv|qif|ofx|qfx|json|txt|md|markdown)$/.test(n) || /^(text\/|application\/(json|qif|x-ofx|vnd\.intu\.qfx))/.test(ty);
    if (readable && (f.size || 0) < 2 * 1024 * 1024) {
      try { text = await f.text(); } catch (e) { text = ''; }
    }
    prepared.push({ name: f.name, type: f.type, text, file: f });
  }
  const classified = classify
    ? classify(prepared, { title, text, url, extra })
    : { importable: [], documents: prepared, sharedKind: '', mixed: false, destination: docs.length ? 'documents' : 'none' };
  if (!docs.length && classified.sharedKind) {
    const syn = classified.importable[0] || {};
    const body = syn.text || text;
    const file = new File([body], syn.name || (classified.sharedKind === 'ics' ? 'shared.ics' : 'shared.vcf'), { type: syn.type || (classified.sharedKind === 'ics' ? 'text/calendar' : 'text/vcard') });
    await stashShare(file);
    clients.forEach(c => { try { c.postMessage({ type: 'lh-shared' }); } catch (e) {} });
    return Response.redirect(new URL('./#/import', self.registration.scope).href, 303);
  }
  if (!docs.length && (url || text || title || extra.trim())) {
    try {
      const cache = await caches.open(SHARE_CACHE);
      await cache.put(new Request(new URL('./share-intent.json', self.registration.scope)), new Response(JSON.stringify({ title, text, url, extra }), { headers: { 'Content-Type': 'application/json' } }));
    } catch (e) {}
    clients.forEach(c => { try { c.postMessage({ type: 'lh-add-app' }); } catch (e) {} });
    return Response.redirect(new URL('./#/addnew', self.registration.scope).href, 303);
  }
  for (const f of docs) await stashShare(f);
  clients.forEach(c => { try { c.postMessage({ type: 'lh-shared' }); } catch (e) {} });
  const dest = classified.destination === 'import' ? './#/import' : './#/documents';
  return Response.redirect(new URL(dest, self.registration.scope).href, 303);
}

function isAppShell(url, request) {
  if (request.mode === 'navigate') return true;
  const path = url.pathname;
  return /\/(index\.html|sw\.js|app\.js|styles\.css|i18n\.js|safety\.js|time-core\.js|import-core\.js|levelup-core\.js|billing-core\.js|lock-core\.js|feedback-core\.js|places-map\.js|friends\.js|friends-core\.js|version\.json|manifest\.webmanifest)$/.test(path) || /\/sw\.js$/.test(path);
}
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  if (e.request.method === 'POST' && isSharePost(url)) {
    e.respondWith(handleShare(e.request));
    return;
  }
  if (e.request.method !== 'GET') return;
  if (isAppShell(url, e.request)) {
    e.respondWith((async () => {
      try {
        const fresh = await fetch(e.request, { cache: 'no-store' });
        if (fresh && fresh.ok && !/\/sw\.js$/.test(url.pathname)) {
          const cache = await caches.open(CACHE);
          cache.put(e.request, fresh.clone());
        }
        return fresh;
      } catch (err) {
        const cached = await caches.match(e.request) || (e.request.mode === 'navigate' ? caches.match('./index.html') : null);
        if (cached) return cached;
        return new Response('', { status: 504 });
      }
    })());
    return;
  }
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => {
    const copy = res.clone();
    caches.open(CACHE).then(c => c.put(e.request, copy));
    return res;
  }).catch(() => caches.match('./index.html'))));
});

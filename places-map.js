/* Level Up Life test-mode map. Loaded only while that screen has test mode on. */
'use strict';
(function () {
  const STYLES = {
    light: 'https://tiles.openfreemap.org/styles/positron',
    dark: 'https://tiles.openfreemap.org/styles/dark'
  };
  let leafletP = null;
  let stackP = null;
  let op = 0;
  let map = null;
  let glLayer = null;
  let tileUrl = '';
  let pinLayer = null;
  let friendLayer = null;
  let userDot = null;
  let userCircle = null;
  let themeObs = null;
  let moved = false;
  let sig = '';
  let here = null;
  let places = [];
  let friends = [];
  let checkInFn = null;
  let popupFn = null;
  let anyTile = false;
  let tileErrors = 0;
  let resizeBound = false;

  function loadLeaflet() {
    if (window.L && window.L.map && window.L.tileLayer && window.L.circle && window.L.divIcon) return Promise.resolve();
    if (leafletP) return leafletP;
    leafletP = new Promise((resolve, reject) => {
      if (!document.querySelector('link[data-leaflet-local]')) {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = './vendor/leaflet/leaflet.css';
        link.dataset.leafletLocal = '1';
        document.head.appendChild(link);
      }
      const script = document.createElement('script');
      script.src = './vendor/leaflet/leaflet.js';
      script.onload = () => (window.L && window.L.map) ? resolve() : reject(new Error('map'));
    script.onerror = () => reject(new Error('map'));
    document.head.appendChild(script);
  });
  return leafletP;
}
function loadScript(src, ready) {
  return new Promise((resolve, reject) => {
    if (ready()) return resolve();
    const script = document.createElement('script');
    script.src = src;
    script.onload = () => ready() ? resolve() : reject(new Error('map'));
    script.onerror = () => reject(new Error('map'));
    document.head.appendChild(script);
  });
}
function loadStylesheet(href, flag) {
  if (document.querySelector('link[data-' + flag + ']')) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  link.setAttribute('data-' + flag, '1');
  document.head.appendChild(link);
}
function loadMapStack() {
  if (window.L && window.L.maplibreGL && window.maplibregl && window.maplibregl.Map) return Promise.resolve();
  if (stackP) return stackP;
  const pending = loadLeaflet().then(() => {
    loadStylesheet('./vendor/maplibre/maplibre-gl.css', 'maplibre-local');
    return loadScript('./vendor/maplibre/maplibre-gl.js', () => window.maplibregl && window.maplibregl.Map);
  }).then(() => loadScript('./vendor/maplibre/leaflet-maplibre-gl.js', () => window.L && window.L.maplibreGL));
  stackP = pending.catch(err => { stackP = null; throw err; });
  return stackP;
}

  function darkTheme() { return document.documentElement.dataset.theme === 'dark'; }
  function youColor() { return darkTheme() ? '#ff5a5a' : '#d61f1f'; }
  function accuracyRadius(fix) {
    const reported = Number(fix && fix.accuracy);
    const base = isFinite(reported) && reported > 0 ? reported : 150;
    return Math.max(80, base);
  }
  function userIcon() {
    return L.divIcon({ className: 'lvl-you', html: '<span class="lvl-you-dot"></span>', iconSize: [18, 18], iconAnchor: [9, 9] });
  }
  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function friendIcon(f) {
    const color = /^#[0-9a-fA-F]{6}$/.test(f.color || '') ? f.color : '#0f766e';
    const initials = escapeHtml(f.initials || '?');
    const name = escapeHtml(f.name || '');
    return L.divIcon({
      className: 'lvl-friend',
      html: '<span class="lvl-friend-dot" style="background:' + color + '">' + initials + '</span><span class="lvl-friend-name">' + name + '</span>',
      iconSize: [76, 52],
      iconAnchor: [38, 16]
    });
  }
  function pinIcon(sponsored) {
    return L.divIcon({
      className: 'lvl-pin' + (sponsored ? ' sponsored' : ''),
      html: '<span></span>',
      iconSize: [18, 18],
      iconAnchor: [9, 9]
    });
  }
  function setFallback(msg) {
    const el = document.querySelector('#lvlMapSlot .lvl-map-fallback');
    if (!el) return;
    if (!msg) { el.hidden = true; el.textContent = ''; return; }
    el.hidden = false;
    el.textContent = msg;
  }
  function ensureDom(slot, label) {
    let wrap = slot.querySelector('.lvl-map');
    if (!wrap || !wrap.querySelector('.lvl-map-canvas')) {
      slot.replaceChildren();
      wrap = document.createElement('div');
      wrap.className = 'lvl-map';
      wrap.setAttribute('role', 'region');
      const canvas = document.createElement('div');
      canvas.className = 'lvl-map-canvas';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lvl-recenter';
      const note = document.createElement('p');
      note.className = 'lvl-map-fallback small';
      note.hidden = true;
      wrap.append(canvas, btn, note);
      slot.append(wrap);
    }
    if (label) wrap.setAttribute('aria-label', label);
    return wrap;
  }
  function watchTheme() {
    if (themeObs || typeof MutationObserver !== 'function') return;
    themeObs = new MutationObserver(() => {
      if (!map) return;
      applyTiles(lastOpts());
      drawUser();
    });
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }
  let lastTileMsg = '';
  let lastOfflineMsg = '';
  let lastOffline = false;
  function lastOpts() { return { offline: lastOffline, tileMsg: lastTileMsg, offlineMsg: lastOfflineMsg }; }
  function applyTiles(opts) {
    if (!map || !window.L || !L.maplibreGL) return;
    if (opts.offline || navigator.onLine === false) {
      if (glLayer) { map.removeLayer(glLayer); glLayer = null; tileUrl = ''; }
      setFallback(opts.offlineMsg || '');
      return;
    }
    const url = darkTheme() ? STYLES.dark : STYLES.light;
    if (glLayer && tileUrl === url) return;
    if (glLayer) { map.removeLayer(glLayer); glLayer = null; }
    anyTile = false;
    tileErrors = 0;
    setFallback('');
    tileUrl = url;
    glLayer = L.maplibreGL({ style: url }).addTo(map);
    const gl = glLayer.getMaplibreMap && glLayer.getMaplibreMap();
    if (gl) {
      gl.on('load', () => { anyTile = true; tileErrors = 0; setFallback(''); if (gl.resize) gl.resize(); });
      gl.on('error', () => {
        tileErrors++;
        if (!anyTile && tileErrors >= 3) setFallback(opts.tileMsg || '');
      });
    }
    requestAnimationFrame(() => { if (gl && gl.resize) gl.resize(); if (map) map.invalidateSize(); });
  }
  function drawUser() {
    if (!map || !here) return;
    const ll = [here.lat, here.lon];
    const color = youColor();
    const radius = accuracyRadius(here);
    if (!userCircle) userCircle = L.circle(ll, { radius: radius, color: color, weight: 1, fillColor: color, fillOpacity: 0.15, interactive: false }).addTo(map);
    else { userCircle.setLatLng(ll); userCircle.setRadius(radius); userCircle.setStyle({ color: color, fillColor: color }); }
    if (!userDot) userDot = L.marker(ll, { interactive: false, keyboard: false, zIndexOffset: 800, icon: userIcon() }).addTo(map);
    else userDot.setLatLng(ll);
  }
  function drawPins() {
    if (!map) return;
    if (pinLayer) pinLayer.clearLayers();
    else pinLayer = L.layerGroup().addTo(map);
    const ordered = (places || []).slice().sort((a, b) => (a.source === 'list' ? 1 : 0) - (b.source === 'list' ? 1 : 0));
    ordered.forEach(p => {
      const lat = Number(p.lat), lon = Number(p.lon);
      if (!p || !p.id || !isFinite(lat) || !isFinite(lon)) return;
      const sponsored = p.source === 'list';
      const marker = L.marker([lat, lon], {
        icon: pinIcon(sponsored),
        title: p.name || '',
        alt: p.name || '',
        zIndexOffset: sponsored ? 400 : 200
      });
      const html = popupFn ? popupFn(p) : '';
      marker.bindPopup(html || '', { maxWidth: 240, minWidth: 160, autoPanPadding: [12, 12] });
      marker.on('popupopen', e => {
        const root = e.popup && e.popup.getElement();
        if (!root) return;
        const btn = root.querySelector('[data-check]');
        if (!btn) return;
        btn.onclick = ev => {
          ev.preventDefault();
          const id = btn.getAttribute('data-check');
          if (id && checkInFn) checkInFn(id);
        };
      });
      pinLayer.addLayer(marker);
    });
  }
  function drawFriends() {
    if (!map) return;
    if (friendLayer) friendLayer.clearLayers();
    else friendLayer = L.layerGroup().addTo(map);
    (friends || []).forEach(f => {
      const lat = Number(f.lat), lng = Number(f.lng);
      if (!f || !isFinite(lat) || !isFinite(lng)) return;
      const marker = L.marker([lat, lng], {
        icon: friendIcon(f),
        title: f.name || '',
        alt: f.name || '',
        zIndexOffset: 650
      });
      marker.bindPopup(f.popup || '', { maxWidth: 220, minWidth: 140, autoPanPadding: [12, 12] });
      friendLayer.addLayer(marker);
    });
  }
  function placeSig() {
    const pals = (friends || []).map(f => (f.id || '') + '@' + f.lat + ',' + f.lng + '@' + (f.updatedAt || '')).join(';');
    return here.lat + ',' + here.lon + '|' + (places || []).map(p => p.id).join('|') + '|' + pals;
  }
  function frame(force) {
    if (!map || !here) return;
    if (!force && moved) return;
    const pts = [[here.lat, here.lon]];
    (places || []).forEach(p => {
      const lat = Number(p.lat), lon = Number(p.lon);
      if (isFinite(lat) && isFinite(lon)) pts.push([lat, lon]);
    });
    (friends || []).forEach(f => {
      const lat = Number(f.lat), lng = Number(f.lng);
      if (isFinite(lat) && isFinite(lng)) pts.push([lat, lng]);
    });
    if (pts.length > 1) map.fitBounds(pts, { padding: [36, 36], maxZoom: 17, animate: false });
    else map.setView([here.lat, here.lon], 16, { animate: false });
  }
  function onResize() { if (map) map.invalidateSize(); }

  let chain = Promise.resolve();
  function sync(opts) {
    const run = () => syncNow(opts);
    const queued = chain.then(run, run);
    chain = queued.then(function () {}, function () {});
    return queued;
  }
  function syncNow(opts) {
    if (document.hidden) return Promise.resolve();
    const token = op;
    checkInFn = opts && typeof opts.onCheckIn === 'function' ? opts.onCheckIn : null;
    popupFn = opts && typeof opts.popupHTML === 'function' ? opts.popupHTML : null;
    lastTileMsg = opts && opts.tileMsg || '';
    lastOfflineMsg = opts && opts.offlineMsg || '';
    lastOffline = !!(opts && opts.offline);
    return loadMapStack().then(() => {
      if (document.hidden) return;
      if (token !== op) return;
      const slot = opts && opts.slot;
      const fix = opts && opts.here;
      if (!slot || !slot.isConnected || !fix || !isFinite(fix.lat) || !isFinite(fix.lon)) return;
      here = { lat: fix.lat, lon: fix.lon, accuracy: Number(fix.accuracy) || 0 };
      places = Array.isArray(opts.places) ? opts.places : [];
      friends = Array.isArray(opts.friends) ? opts.friends : [];
      const wrap = ensureDom(slot, opts.mapLabel || '');
      const btn = wrap.querySelector('.lvl-recenter');
      const canvas = wrap.querySelector('.lvl-map-canvas');
      btn.textContent = opts.recenterLabel || '';
      btn.onclick = ev => {
        ev.preventDefault();
        if (!map || !here) return;
        moved = false;
        map.setView([here.lat, here.lon], 16, { animate: true });
      };
      if (!map || !map.getContainer || map.getContainer() !== canvas || !canvas.isConnected) {
        if (map) { try { map.remove(); } catch (e) {} }
        map = null;
        glLayer = null;
        tileUrl = '';
        pinLayer = null;
        friendLayer = null;
        userDot = null;
        userCircle = null;
        sig = '';
        moved = false;
        map = L.map(canvas, { zoomControl: true, attributionControl: true, scrollWheelZoom: false }).setView([here.lat, here.lon], 16);
        map.on('dragstart', () => { moved = true; });
        watchTheme();
        if (!resizeBound) { resizeBound = true; window.addEventListener('resize', onResize); }
        requestAnimationFrame(() => { if (map) map.invalidateSize(); });
        setTimeout(() => { if (map && token === op) map.invalidateSize(); }, 200);
      }
      if (token !== op) return;
      applyTiles(opts);
      drawUser();
      const next = placeSig();
      if (next === sig) return;
      sig = next;
      drawPins();
      drawFriends();
      if (!moved) frame(false);
      requestAnimationFrame(() => { if (map && token === op) map.invalidateSize(); });
    });
  }

  function destroy() {
    op++;
    sig = '';
    here = null;
    places = [];
    friends = [];
    checkInFn = null;
    popupFn = null;
    moved = false;
    anyTile = false;
    tileErrors = 0;
    if (themeObs) { themeObs.disconnect(); themeObs = null; }
    if (map) { try { map.remove(); } catch (e) {} }
    map = null;
    glLayer = null;
    tileUrl = '';
    pinLayer = null;
    friendLayer = null;
    userDot = null;
    userCircle = null;
    const slot = document.getElementById('lvlMapSlot');
    if (slot) slot.replaceChildren();
  }

  window.LifeHubMap = { sync: sync, destroy: destroy };
})();

/* Level Up friends. Loaded only while that screen is open. */
'use strict';
(function () {
  const core = window.LifeHubFriendsCore;
  const state = {
    root: null,
    t: function (k) { return k; },
    esc: function (s) { return String(s == null ? '' : s); },
    toast: function () {},
    confirm: function () { return Promise.resolve(false); },
    onLocations: function () {},
    mounted: false,
    hidden: false,
    session: false,
    profile: null,
    friends: [],
    incoming: [],
    outgoing: [],
    lat: NaN,
    lng: NaN,
    lastSentAt: 0,
    lastLat: NaN,
    lastLng: NaN,
    force: false,
    sending: false,
    banner: '',
    hint: '',
    retryUntil: 0,
    retryAfter: 0,
    ghostPending: false,
    externalFix: false,
    watchId: 0,
    pollTimer: 0,
    sendTimer: 0,
    retryTimer: 0,
    dropTimer: 0,
    bootGen: 0
  };

  function t(key, vars) { return state.t(key, vars); }
  function esc(s) { return state.esc(s); }
  function toast(msg) { try { state.toast(msg); } catch (e) {} }

  function save() {
    if (!state.profile) return;
    try { localStorage.setItem(core.STORAGE_KEY, core.writeProfile(state.profile)); } catch (e) {}
  }
  function clearLocal() {
    state.profile = null;
    state.friends = [];
    state.incoming = [];
    state.outgoing = [];
    state.force = false;
    state.ghostPending = false;
    state.hint = '';
    state.lastSentAt = 0;
    try { localStorage.removeItem(core.STORAGE_KEY); } catch (e) {}
  }
  function loadLocal() {
    try { state.profile = core.readProfile(function (k) { return localStorage.getItem(k); }); }
    catch (e) { state.profile = null; }
  }
  function armRetry(sec) {
    const wait = Math.max(1, Number(sec) || 60);
    state.retryAfter = wait;
    state.retryUntil = Date.now() + wait * 1000;
    if (state.retryTimer) clearTimeout(state.retryTimer);
    state.retryTimer = setTimeout(function () {
      state.retryTimer = 0;
      if (!state.mounted || state.hidden) return;
      refreshAll();
    }, wait * 1000 + 250);
  }
  function rateOpen() {
    return state.retryUntil && Date.now() < state.retryUntil;
  }
  async function api(method, path, body, auth) {
    if (rateOpen()) {
      return { ok: false, error: 'rate_limited', retryAfter: Math.max(1, Math.ceil((state.retryUntil - Date.now()) / 1000)), status: 429 };
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return { ok: false, error: 'offline' };
    const headers = {};
    if (auth !== false && state.profile && state.profile.token) headers.Authorization = 'Bearer ' + state.profile.token;
    let payload;
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }
    let res;
    try {
      res = await fetch(core.API + path, { method: method, headers: headers, body: payload });
    } catch (e) {
      return { ok: false, error: 'down' };
    }
    if (res.status === 429) {
      const sec = core.parseRetryAfter(res.headers.get('Retry-After'), Date.now());
      armRetry(sec);
      return { ok: false, error: 'rate_limited', retryAfter: sec, status: 429 };
    }
    let data = null;
    try { data = await res.json(); } catch (e) { data = null; }
    if (res.status === 401 && auth !== false) {
      clearLocal();
      state.banner = 'invalid';
      try { state.onLocations([]); } catch (e) {}
      paint();
      return { ok: false, status: 401, error: 'unauthorized' };
    }
    if (!res.ok) return { ok: false, status: res.status, error: (data && data.error) || 'down' };
    return { ok: true, status: res.status, data: data || {} };
  }
  function note(res) {
    state.banner = res && res.error ? res.error : 'down';
    if (res && res.error === 'rate_limited') armRetry(res.retryAfter);
  }
  function sharingLive() {
    if (!state.profile || state.profile.sharing !== true) return false;
    const until = Date.parse(state.profile.shareUntil);
    return isFinite(until) && until > Date.now();
  }
  function expireShare() {
    if (!state.profile || !state.profile.sharing) return;
    if (sharingLive()) return;
    state.profile.sharing = false;
    state.profile.shareUntil = null;
    state.force = false;
    save();
  }
  function stopOwnWatch() {
    if (state.watchId && navigator.geolocation && navigator.geolocation.clearWatch) {
      try { navigator.geolocation.clearWatch(state.watchId); } catch (e) {}
    }
    state.watchId = 0;
  }
  function ensureWatch() {
    if (state.watchId || state.externalFix || state.hidden || !state.mounted || !sharingLive()) return;
    if (!navigator.geolocation) return;
    state.watchId = navigator.geolocation.watchPosition(function (pos) {
      const c = pos && pos.coords;
      noteFix(c && c.latitude, c && c.longitude);
    }, function () {}, { enableHighAccuracy: false, maximumAge: 120000, timeout: 20000 });
  }
  function stopTimers() {
    if (state.pollTimer) clearInterval(state.pollTimer);
    if (state.sendTimer) clearInterval(state.sendTimer);
    if (state.retryTimer) clearTimeout(state.retryTimer);
    state.pollTimer = 0;
    state.sendTimer = 0;
    state.retryTimer = 0;
  }
  function startTimers() {
    if (!state.pollTimer) {
      state.pollTimer = setInterval(function () {
        if (state.mounted && !state.hidden) refreshAll();
      }, core.POLL_MS);
    }
    if (!state.sendTimer) {
      state.sendTimer = setInterval(function () {
        if (!state.mounted || state.hidden) return;
        if (state.ghostPending) ghost();
        else maybeSend();
      }, 15000);
    }
  }
  async function maybeSend() {
    if (!state.profile || state.sending) return;
    expireShare();
    const now = Date.now();
    const send = core.shouldSend({
      sharing: state.profile.sharing === true,
      screen: state.mounted,
      hidden: state.hidden || document.hidden,
      force: state.force,
      lat: state.lat,
      lng: state.lng,
      shareUntil: state.profile.shareUntil,
      lastSentAt: state.lastSentAt,
      lastLat: state.lastLat,
      lastLng: state.lastLng
    }, now);
    if (!send) return;
    if (rateOpen()) return;
    const lat = core.roundCoord(state.lat);
    const lng = core.roundCoord(state.lng);
    state.sending = true;
    const res = await api('PUT', '/location', { lat: lat, lng: lng, share_until: state.profile.shareUntil });
    state.sending = false;
    if (!state.mounted) return;
    if (res.ok) {
      state.lastSentAt = Date.now();
      state.lastLat = lat;
      state.lastLng = lng;
      state.force = false;
      if (res.data && res.data.share_until) state.profile.shareUntil = res.data.share_until;
      if (state.banner !== 'invalid') state.banner = '';
      state.shareToasted = false;
      save();
      paint();
      return;
    }
    if (res.error === 'bad_share_until') {
      state.profile.sharing = false;
      state.profile.shareUntil = null;
      state.force = false;
      save();
    }
    note(res);
    paint();
    if (!state.shareToasted && res.error !== 'rate_limited' && res.error !== 'offline') {
      state.shareToasted = true;
      toast(t('fr.shareFail'));
    }
  }
  function noteFix(lat, lng) {
    const la = core.roundCoord(lat);
    const ln = core.roundCoord(lng);
    if (!isFinite(la) || !isFinite(ln)) return;
    state.lat = la;
    state.lng = ln;
    maybeSend();
  }
  async function refreshRoster() {
    if (!state.profile) return;
    const res = await api('GET', '/friends');
    if (!state.mounted) return;
    if (!res.ok) { note(res); paint(); return; }
    state.friends = Array.isArray(res.data.friends) ? res.data.friends : [];
    state.incoming = Array.isArray(res.data.incoming) ? res.data.incoming : [];
    state.outgoing = Array.isArray(res.data.outgoing) ? res.data.outgoing : [];
    if (state.banner !== 'invalid') state.banner = '';
    paint();
  }
  async function poll() {
    if (!state.profile) return;
    const res = await api('GET', '/friends/locations');
    if (!state.mounted) return;
    if (!res.ok) { note(res); paint(); return; }
    const rows = Array.isArray(res.data.locations) ? res.data.locations : [];
    try {
      state.onLocations(rows.map(function (row) {
        return { id: row.id, name: row.name, lat: row.lat, lng: row.lng, updatedAt: row.updated_at };
      }));
    } catch (e) {}
    if (state.banner !== 'invalid') state.banner = '';
    paint();
  }
  async function refreshAll() {
    if (!state.profile || !state.mounted || state.hidden) return;
    await refreshRoster();
    if (!state.mounted || state.hidden) return;
    await poll();
  }
  async function boot(reopen) {
    const gen = ++state.bootGen;
    if (state.hidden || document.hidden) return;
    startTimers();
    if (!state.profile) return;
    const me = await api('GET', '/me');
    if (gen !== state.bootGen || !state.mounted || state.hidden) return;
    if (me.ok && me.data) {
      if (me.data.name) state.profile.name = me.data.name;
      if (me.data.code) state.profile.code = me.data.code;
      if (me.data.id) state.profile.id = me.data.id;
      save();
      if (state.banner === 'offline' || state.banner === 'unavailable') state.banner = '';
    } else if (!me.ok && me.error !== 'unauthorized') note(me);
    if (gen !== state.bootGen || !state.mounted || state.hidden) return;
    await refreshRoster();
    if (gen !== state.bootGen || !state.mounted || state.hidden) return;
    await poll();
    if (gen !== state.bootGen || !state.mounted || state.hidden) return;
    if (state.ghostPending) { ghost(); return; }
    if (sharingLive()) {
      if (reopen) state.force = true;
      ensureWatch();
      maybeSend();
    }
  }
  function personButtons(p, kind) {
    const id = esc(p.id || '');
    if (kind === 'in') {
      return '<button type="button" class="btn sm primary" data-fr="accept" data-id="' + id + '">' + esc(t('fr.accept')) + '</button><button type="button" class="btn sm" data-fr="remove" data-id="' + id + '">' + esc(t('fr.decline')) + '</button>';
    }
    if (kind === 'out') return '<button type="button" class="btn sm" data-fr="remove" data-id="' + id + '">' + esc(t('fr.cancelReq')) + '</button>';
    return '<button type="button" class="btn sm" data-fr="remove" data-id="' + id + '">' + esc(t('fr.remove')) + '</button>';
  }
  function people(list, kind, emptyKey) {
    const rows = (list || []).map(function (p) {
      return '<div class="fr-person"><b>' + esc(p.name || '') + '</b><span class="fr-actions">' + personButtons(p, kind) + '</span></div>';
    }).join('');
    const body = rows || '<p class="small muted">' + esc(t(emptyKey)) + '</p>';
    const title = kind === 'in' ? 'fr.incoming' : (kind === 'out' ? 'fr.outgoing' : 'fr.list');
    return '<div class="fr-sec"><b>' + esc(t(title)) + '</b>' + body + '</div>';
  }
  function bannerText() {
    if (state.banner === 'invalid') return t('fr.invalid');
    if (state.banner === 'rate_limited' || rateOpen()) {
      const n = state.retryUntil ? Math.max(1, Math.ceil((state.retryUntil - Date.now()) / 1000)) : (state.retryAfter || 60);
      return t('fr.rate', { n: n });
    }
    if (state.banner === 'offline') return t('fr.offline');
    if (state.banner === 'unauthorized') return t('fr.invalid');
    if (state.banner) return t(core.errorKey(state.banner), { n: state.retryAfter || 60 });
    return '';
  }
  function statusText() {
    if (state.hint === 'pick') return t('fr.pickDur');
    if (sharingLive()) {
      let time = '';
      try { time = new Date(state.profile.shareUntil).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); } catch (e) { time = ''; }
      return t('fr.sharingUntil', { time: time });
    }
    return t('fr.notSharing');
  }
  function durButton(id, key) {
    const on = !!(state.profile && state.profile.duration === id);
    return '<button type="button" class="btn sm" data-fr="dur" data-dur="' + id + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + esc(t(key)) + '</button>';
  }
  function createHTML() {
    return '<h2>' + esc(t('fr.title')) + '</h2><p class="small muted">' + esc(t('fr.privacy')) + '</p><form id="frCreate"><label class="fld"><span>' + esc(t('fr.name')) + '</span><input id="frName" name="name" maxlength="30" autocomplete="nickname" placeholder="' + esc(t('fr.namePh')) + '"></label><p class="small muted">' + esc(t('fr.tokenWarn')) + '</p><button class="btn primary full" type="submit">' + esc(t('fr.create')) + '</button></form><p class="small" id="frErr" role="status"></p>';
  }
  function readyHTML() {
    const shareLabel = (typeof navigator !== 'undefined' && navigator.share) ? t('fr.share') : t('fr.copy');
    return '<h2>' + esc(t('fr.title')) + '</h2><p class="small muted">' + esc(t('fr.privacy')) + '</p><p class="small">' + esc(t('fr.yourCode')) + '</p><p class="fr-code" id="frCode"></p><p class="small muted">' + esc(t('fr.keep')) + '</p><div class="fr-actions"><button type="button" class="btn sm" id="frDoShare" data-fr="share">' + esc(shareLabel) + '</button><button type="button" class="btn sm" data-fr="rotate">' + esc(t('fr.rotate')) + '</button></div><form id="frAdd"><label class="fld"><span>' + esc(t('fr.add')) + '</span><input id="frAddCode" name="code" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="' + esc(t('fr.addPh')) + '"></label><button class="btn full" type="submit">' + esc(t('fr.addBtn')) + '</button></form><div id="frLists"></div><label class="row between fr-share"><span><b>' + esc(t('fr.shareToggle')) + '</b></span><span class="switch"><input type="checkbox" id="frShare" aria-label="' + esc(t('fr.shareToggle')) + '"><i></i></span></label><div class="fr-dur" id="frDurs"></div><p class="small" id="frStatus" role="status"></p><button type="button" class="btn full" data-fr="ghost">' + esc(t('fr.ghost')) + '</button><p class="small" id="frErr" role="status"></p><button type="button" class="btn full danger" data-fr="delete">' + esc(t('fr.delete')) + '</button>';
  }
  function fill(root) {
    const err = root.querySelector('#frErr');
    if (err) err.textContent = bannerText();
    if (!state.profile) return;
    const code = root.querySelector('#frCode');
    if (code) code.textContent = core.formatCode(state.profile.code);
    const lists = root.querySelector('#frLists');
    if (lists) {
      const html = people(state.incoming, 'in', 'fr.noneIn') + people(state.outgoing, 'out', 'fr.noneOut') + people(state.friends, 'friends', 'fr.noneFriends');
      if (lists._html !== html) { lists._html = html; lists.innerHTML = html; }
    }
    const durs = root.querySelector('#frDurs');
    if (durs) {
      const html = durButton('1h', 'fr.dur1') + durButton('4h', 'fr.dur4') + durButton('8h', 'fr.dur8');
      if (durs._html !== html) { durs._html = html; durs.innerHTML = html; }
    }
    const status = root.querySelector('#frStatus');
    if (status) status.textContent = statusText();
    const toggle = root.querySelector('#frShare');
    if (toggle && document.activeElement !== toggle) toggle.checked = sharingLive();
    const shareBtn = root.querySelector('#frDoShare');
    if (shareBtn) shareBtn.textContent = (typeof navigator !== 'undefined' && navigator.share) ? t('fr.share') : t('fr.copy');
  }
  function paint() {
    const root = state.root;
    if (!root || !root.isConnected) return;
    const mode = state.profile ? 'in' : 'out';
    if (root.dataset.mode !== mode) {
      root.innerHTML = mode === 'in' ? readyHTML() : createHTML();
      root.dataset.mode = mode;
      bind(root);
    }
    fill(root);
  }
  function bind(root) {
    const create = root.querySelector('#frCreate');
    if (create) create.onsubmit = function (e) {
      e.preventDefault();
      const input = root.querySelector('#frName');
      register(input ? input.value : '');
    };
    const add = root.querySelector('#frAdd');
    if (add) add.onsubmit = function (e) {
      e.preventDefault();
      const input = root.querySelector('#frAddCode');
      addFriend(input ? input.value : '');
    };
    root.addEventListener('click', onClick);
    root.addEventListener('change', onChange);
  }
  function onChange(e) {
    const el = e.target;
    if (!el || el.id !== 'frShare' || !state.profile) return;
    if (el.checked) {
      if (!state.profile.duration) {
        el.checked = false;
        state.hint = 'pick';
        paint();
        return;
      }
      beginShare(state.profile.duration);
      return;
    }
    ghost();
  }
  function onClick(e) {
    const btn = e.target && e.target.closest ? e.target.closest('[data-fr]') : null;
    if (!btn || !state.root || !state.root.contains(btn)) return;
    const act = btn.getAttribute('data-fr');
    const id = btn.getAttribute('data-id') || '';
    if (act === 'dur') beginShare(btn.getAttribute('data-dur') || '');
    else if (act === 'ghost') ghost();
    else if (act === 'share') shareCode();
    else if (act === 'rotate') rotate();
    else if (act === 'delete') deleteAccount();
    else if (act === 'accept') accept(id);
    else if (act === 'remove') removeFriend(id);
  }
  async function register(name) {
    const clean = core.cleanName(name);
    if (!core.validName(clean)) { toast(t('fr.badName')); return; }
    const res = await api('POST', '/register', { name: clean }, false);
    if (!state.mounted) return;
    if (!res.ok || !res.data || !res.data.token) {
      note(res);
      paint();
      toast(t(res.error === 'rate_limited' ? 'fr.rate' : 'fr.down', { n: res.retryAfter || 60 }));
      return;
    }
    state.profile = {
      token: res.data.token,
      id: res.data.id || '',
      name: res.data.name || clean,
      code: res.data.code || '',
      sharing: false,
      shareUntil: null,
      duration: ''
    };
    state.banner = '';
    save();
    paint();
    refreshAll();
  }
  async function addFriend(code) {
    const norm = core.normalizeCode(code);
    if (norm.length < 8) { toast(t('fr.badCode')); return; }
    const res = await api('POST', '/friends/request', { code: norm });
    if (!state.mounted) return;
    if (!res.ok) { note(res); paint(); toast(t(core.errorKey(res.error), { n: res.retryAfter || 60 })); return; }
    const status = res.data && res.data.status;
    toast(t(status === 'accepted' ? 'fr.already' : 'fr.sent'));
    const input = state.root && state.root.querySelector('#frAddCode');
    if (input) input.value = '';
    state.banner = '';
    await refreshRoster();
    await poll();
  }
  async function accept(id) {
    const res = await api('POST', '/friends/accept', { id: id });
    if (!state.mounted) return;
    if (!res.ok) { note(res); paint(); toast(t(core.errorKey(res.error), { n: res.retryAfter || 60 })); return; }
    toast(t('fr.accepted'));
    await refreshRoster();
    await poll();
  }
  async function removeFriend(id) {
    const res = await api('DELETE', '/friends/' + encodeURIComponent(id));
    if (!state.mounted) return;
    if (!res.ok) { note(res); paint(); toast(t(core.errorKey(res.error), { n: res.retryAfter || 60 })); return; }
    toast(t('fr.removed'));
    await refreshRoster();
    await poll();
  }
  async function shareCode() {
    if (!state.profile) return;
    const code = core.formatCode(state.profile.code);
    const text = t('fr.shareText', { code: code });
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: t('fr.yourCode'), text: text });
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(code);
      toast(t('fr.copied'));
    } catch (e) {
      toast(code);
    }
  }
  async function rotate() {
    let ok = false;
    try { ok = await state.confirm(t('fr.rotateAsk'), t('fr.rotateBody'), t('fr.rotate'), false); } catch (e) { ok = false; }
    if (!ok || !state.profile) return;
    const res = await api('POST', '/code/rotate');
    if (!state.mounted) return;
    if (!res.ok || !res.data || !res.data.code) { note(res); paint(); toast(t(core.errorKey(res.error), { n: res.retryAfter || 60 })); return; }
    state.profile.code = res.data.code;
    save();
    paint();
    toast(t('fr.rotated'));
  }
  function beginShare(duration) {
    if (!state.profile) return;
    const until = core.shareUntilISO(duration, Date.now());
    if (!until) {
      state.hint = 'pick';
      paint();
      return;
    }
    state.hint = '';
    state.profile.duration = duration;
    state.profile.sharing = true;
    state.profile.shareUntil = until;
    state.force = true;
    save();
    paint();
    ensureWatch();
    maybeSend();
  }
  async function ghost() {
    if (!state.profile) return;
    state.profile.sharing = false;
    state.profile.shareUntil = null;
    state.force = false;
    state.hint = '';
    save();
    stopOwnWatch();
    paint();
    const res = await api('DELETE', '/location');
    if (!state.mounted) return;
    if (res.ok) {
      state.ghostPending = false;
      state.ghostToasted = false;
      if (state.banner === 'offline' || state.banner === 'down') state.banner = '';
      paint();
      toast(t('fr.ghosted'));
      return;
    }
    state.ghostPending = true;
    note(res);
    paint();
    if (!state.ghostToasted) {
      state.ghostToasted = true;
      toast(t('fr.hideFail'));
    }
  }
  async function deleteAccount() {
    let ok = false;
    try { ok = await state.confirm(t('fr.deleteAsk'), t('fr.deleteBody'), t('fr.delete'), true); } catch (e) { ok = false; }
    if (!ok) return;
    const res = await api('DELETE', '/account');
    if (!res.ok) { note(res); paint(); toast(t(core.errorKey(res.error), { n: res.retryAfter || 60 })); return; }
    clearLocal();
    try { state.onLocations([]); } catch (e) {}
    paint();
    toast(t('fr.deleted'));
  }
  async function forgetServer() {
    if (!state.profile) loadLocal();
    if (!state.profile || !state.profile.token) return;
    try { await api('DELETE', '/account'); } catch (e) {}
    clearLocal();
  }
  function mount(opts) {
    if (state.dropTimer) { clearTimeout(state.dropTimer); state.dropTimer = 0; }
    const reopen = !state.session;
    state.session = true;
    state.root = opts.root;
    state.t = opts.t || state.t;
    state.esc = opts.esc || state.esc;
    state.toast = opts.toast || state.toast;
    state.confirm = opts.confirm || state.confirm;
    state.onLocations = opts.onLocations || function () {};
    state.mounted = true;
    state.hidden = !!document.hidden;
    if (!state.profile) loadLocal();
    paint();
    if (reopen && sharingLive()) state.force = true;
    if (!state.hidden) boot(reopen);
  }
  function unmount() {
    state.bootGen++;
    state.mounted = false;
    state.hidden = true;
    stopTimers();
    stopOwnWatch();
    state.root = null;
    if (state.dropTimer) clearTimeout(state.dropTimer);
    state.dropTimer = setTimeout(function () {
      state.dropTimer = 0;
      if (!state.mounted) {
        state.session = false;
        state.force = false;
      }
    }, 0);
  }
  function pause() {
    if (!state.mounted) return;
    state.hidden = true;
    if (sharingLive()) state.force = true;
    stopTimers();
    stopOwnWatch();
  }
  function resume() {
    if (!state.mounted) return;
    state.hidden = false;
    boot(true);
  }
  function setExternalFix(on) {
    state.externalFix = !!on;
    if (on) stopOwnWatch();
    else ensureWatch();
  }

  window.LifeHubFriends = {
    mount: mount,
    unmount: unmount,
    pause: pause,
    resume: resume,
    noteFix: noteFix,
    setExternalFix: setExternalFix,
    forgetServer: forgetServer
  };
})();

/* Pure helpers for the Level Up friends client. No network and no DOM. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.LifeHubFriendsCore = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function () {
  'use strict';
  const API = 'https://friends.66-226-151-250.sslip.io/v1';
  const STORAGE_KEY = 'lifehub.friends';
  const POLL_MS = 60000;
  const SEND_MS = 120000;
  const MOVE_M = 150;
  const DURATIONS = { '1h': 3600000, '4h': 14400000, '8h': 28800000 };
  const COLORS = ['#0f766e', '#7c3aed', '#15803d', '#c2410c', '#be185d', '#0369a1', '#a16207', '#4338ca'];

  function normalizeCode(code) {
    return String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  }
  function formatCode(code) {
    const n = normalizeCode(code);
    if (n.length !== 8) return n;
    return n.slice(0, 4) + '-' + n.slice(4);
  }
  function cleanName(name) {
    return String(name || '').replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 30);
  }
  function validName(name) {
    const n = cleanName(name);
    return n.length >= 1 && n.length <= 30;
  }
  function initials(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    const take = word => (word.match(/\p{L}|\p{N}/u) || [''])[0].toUpperCase();
    if (!parts.length) return '?';
    if (parts.length === 1) {
      const chars = [...parts[0].matchAll(/\p{L}|\p{N}/gu)].map(m => m[0].toUpperCase());
      return chars.slice(0, 2).join('') || '?';
    }
    const first = take(parts[0]);
    const last = take(parts[parts.length - 1]);
    return (first + last) || '?';
  }
  function color(id) {
    let h = 0;
    const str = String(id || '');
    for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
    return COLORS[h % COLORS.length];
  }
  function roundCoord(n) {
    const x = Number(n);
    if (!isFinite(x)) return NaN;
    return Math.round(x * 1000) / 1000;
  }
  function shareUntilISO(duration, now) {
    const ms = DURATIONS[duration];
    if (!ms) return null;
    return new Date(now + ms).toISOString();
  }
  function haversine(aLat, aLng, bLat, bLng) {
    const R = 6371000;
    const dLat = (bLat - aLat) * Math.PI / 180;
    const dLng = (bLng - aLng) * Math.PI / 180;
    const s = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * Math.PI / 180) * Math.cos(bLat * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
  }
  function parseRetryAfter(header, now) {
    if (header == null || String(header).trim() === '') return 60;
    const s = String(header).trim();
    if (/^\d+$/.test(s)) return Math.max(1, parseInt(s, 10));
    const when = Date.parse(s);
    if (isFinite(when)) return Math.max(1, Math.ceil((when - now) / 1000));
    return 60;
  }
  function errorKey(code) {
    if (code === 'code_not_found') return 'fr.badCode';
    if (code === 'self') return 'fr.self';
    if (code === 'friend_limit') return 'fr.limit';
    if (code === 'too_many_pending') return 'fr.pending';
    if (code === 'unavailable') return 'fr.unavailable';
    if (code === 'offline') return 'fr.offline';
    if (code === 'rate_limited') return 'fr.rate';
    if (code === 'down') return 'fr.down';
    return 'fr.down';
  }
  function updatedAgo(iso, now) {
    const at = Date.parse(iso);
    if (!isFinite(at)) return { key: 'fr.agoNow', n: 0 };
    const min = Math.floor((now - at) / 60000);
    if (min < 1) return { key: 'fr.agoNow', n: 0 };
    if (min < 60) return { key: 'fr.agoMin', n: min };
    return { key: 'fr.agoHr', n: Math.floor(min / 60) };
  }
  function shouldSend(s, now) {
    if (!s || !s.sharing || !s.screen || s.hidden) return false;
    if (!isFinite(s.lat) || !isFinite(s.lng)) return false;
    const until = Date.parse(s.shareUntil);
    if (!isFinite(until) || until <= now) return false;
    if (s.force) return true;
    if (!s.lastSentAt) return true;
    if (now - s.lastSentAt >= SEND_MS) return true;
    if (!isFinite(s.lastLat) || !isFinite(s.lastLng)) return true;
    if (haversine(s.lastLat, s.lastLng, s.lat, s.lng) > MOVE_M) return true;
    return false;
  }
  function writeProfile(p) {
    return JSON.stringify({
      token: p.token,
      id: p.id || '',
      name: p.name || '',
      code: p.code || '',
      sharing: p.sharing === true,
      shareUntil: p.shareUntil || null,
      duration: p.duration || ''
    });
  }
  function readProfile(getItem) {
    try {
      const raw = getItem(STORAGE_KEY);
      if (!raw) return null;
      const p = JSON.parse(raw);
      if (!p || typeof p.token !== 'string' || !p.token) return null;
      const duration = p.duration === '1h' || p.duration === '4h' || p.duration === '8h' ? p.duration : '';
      return {
        token: p.token,
        id: typeof p.id === 'string' ? p.id : '',
        name: typeof p.name === 'string' ? p.name : '',
        code: typeof p.code === 'string' ? p.code : '',
        sharing: p.sharing === true,
        shareUntil: typeof p.shareUntil === 'string' ? p.shareUntil : null,
        duration: duration
      };
    } catch (e) {
      return null;
    }
  }

  return {
    API: API,
    STORAGE_KEY: STORAGE_KEY,
    POLL_MS: POLL_MS,
    SEND_MS: SEND_MS,
    MOVE_M: MOVE_M,
    normalizeCode: normalizeCode,
    formatCode: formatCode,
    cleanName: cleanName,
    validName: validName,
    initials: initials,
    color: color,
    roundCoord: roundCoord,
    shareUntilISO: shareUntilISO,
    haversine: haversine,
    parseRetryAfter: parseRetryAfter,
    errorKey: errorKey,
    updatedAgo: updatedAgo,
    shouldSend: shouldSend,
    writeProfile: writeProfile,
    readProfile: readProfile
  };
});

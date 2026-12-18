/* Pure Level Up badge rules. No DOM and no storage. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.LifeHubLevelCore = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function () {
  'use strict';

  const BADGES = Object.freeze([
    Object.freeze({ id: 'first', nameKey: 'lvl.badge.first', hintKey: 'lvl.badge.firstHint' }),
    Object.freeze({ id: 'streak3', nameKey: 'lvl.badge.streak3', hintKey: 'lvl.badge.streak3Hint' }),
    Object.freeze({ id: 'streak7', nameKey: 'lvl.badge.streak7', hintKey: 'lvl.badge.streak7Hint' }),
    Object.freeze({ id: 'goal', nameKey: 'lvl.badge.goal', hintKey: 'lvl.badge.goalHint' }),
    Object.freeze({ id: 'week', nameKey: 'lvl.badge.week', hintKey: 'lvl.badge.weekHint' }),
    Object.freeze({ id: 'local', nameKey: 'lvl.badge.local', hintKey: 'lvl.badge.localHint' })
  ]);
  const IDS = BADGES.map(b => b.id);
  const KNOWN = new Set(IDS);

  function pad(n) { return String(n).padStart(2, '0'); }
  function validISO(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    if (!m) return false;
    const y = +m[1], mo = +m[2], d = +m[3];
    const dt = new Date(Date.UTC(y, mo - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
  }
  function addDays(iso, n) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    const dt = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3] + n));
    return dt.getUTCFullYear() + '-' + pad(dt.getUTCMonth() + 1) + '-' + pad(dt.getUTCDate());
  }
  function longestStreak(dates) {
    const days = [];
    const seen = new Set();
    for (const raw of dates || []) {
      const iso = String(raw || '');
      if (!validISO(iso) || seen.has(iso)) continue;
      seen.add(iso);
      days.push(iso);
    }
    days.sort();
    let best = 0, run = 0, prev = '';
    for (const day of days) {
      run = prev && addDays(prev, 1) === day ? run + 1 : 1;
      if (run > best) best = run;
      prev = day;
    }
    return best;
  }
  function goalReached(goals) {
    if (!Array.isArray(goals)) return false;
    return goals.some(g => {
      if (!g || typeof g !== 'object') return false;
      const target = Number(g.target);
      const saved = Number(g.saved);
      return isFinite(target) && target > 0 && isFinite(saved) && saved >= target;
    });
  }
  function challengeDone(done) {
    if (!done || typeof done !== 'object' || Array.isArray(done)) return false;
    return Object.keys(done).some(k => String(done[k] || '').trim());
  }
  function checkinDone(list) {
    if (!Array.isArray(list)) return false;
    return list.some(c => {
      if (!c || typeof c !== 'object') return false;
      return !!(String(c.name || '').trim() || String(c.at || '').trim() || String(c.id || '').trim());
    });
  }
  function qualify(level) {
    const L = level && typeof level === 'object' ? level : {};
    const logs = Array.isArray(L.logs) ? L.logs : [];
    const streak = longestStreak(logs.map(l => l && l.date));
    const got = [];
    if (logs.some(l => l && typeof l === 'object')) got.push('first');
    if (streak >= 3) got.push('streak3');
    if (streak >= 7) got.push('streak7');
    if (goalReached(L.goals)) got.push('goal');
    if (challengeDone(L.done)) got.push('week');
    if (checkinDone(L.checkins)) got.push('local');
    return got;
  }
  function sync(level) {
    const src = level && typeof level === 'object' ? level : {};
    const qualified = new Set(qualify(src));
    const stored = new Set();
    if (Array.isArray(src.badges)) {
      for (const id of src.badges) if (KNOWN.has(id)) stored.add(id);
    }
    return {
      badges: IDS.filter(id => stored.has(id) || qualified.has(id)),
      fresh: IDS.filter(id => qualified.has(id) && !stored.has(id))
    };
  }

  return {
    BADGES: BADGES,
    longestStreak: longestStreak,
    qualify: qualify,
    sync: sync
  };
});

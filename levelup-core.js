/* Pure Level Up badge and cosmetic reward rules. No DOM and no storage. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.LifeHubLevelCore = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function () {
  'use strict';

  const TIERS = Object.freeze([
    Object.freeze({ id: 'basic', labelKey: 'lvl.tier.basic' }),
    Object.freeze({ id: 'advanced', labelKey: 'lvl.tier.advanced' }),
    Object.freeze({ id: 'legend', labelKey: 'lvl.tier.legend' })
  ]);
  const REWARDS = Object.freeze([
    Object.freeze({ id: 'editorial', kind: 'font', nameKey: 'lvl.reward.editorial', badge: 'streak14' }),
    Object.freeze({ id: 'rounded', kind: 'font', nameKey: 'lvl.reward.rounded', badge: 'saves10' }),
    Object.freeze({ id: 'geometric', kind: 'font', nameKey: 'lvl.reward.geometric', badge: 'goals3' }),
    Object.freeze({ id: 'glow', kind: 'celebration', nameKey: 'lvl.reward.glow', badge: 'weeks3' }),
    Object.freeze({ id: 'spark', kind: 'celebration', nameKey: 'lvl.reward.spark', badge: 'locals5' }),
    Object.freeze({ id: 'harbor', kind: 'theme', nameKey: 'lvl.reward.harbor', badge: 'streak30' }),
    Object.freeze({ id: 'ember', kind: 'theme', nameKey: 'lvl.reward.ember', badge: 'saves50' }),
    Object.freeze({ id: 'iris', kind: 'theme', nameKey: 'lvl.reward.iris', badge: 'goals10' }),
    Object.freeze({ id: 'dune', kind: 'theme', nameKey: 'lvl.reward.dune', badge: 'weeks12' }),
    Object.freeze({ id: 'confetti', kind: 'celebration', nameKey: 'lvl.reward.confetti', badge: 'locals20' })
  ]);
  const BADGES = Object.freeze([
    Object.freeze({ id: 'first', tier: 'basic', nameKey: 'lvl.badge.first', hintKey: 'lvl.badge.firstHint', reward: '' }),
    Object.freeze({ id: 'streak3', tier: 'basic', nameKey: 'lvl.badge.streak3', hintKey: 'lvl.badge.streak3Hint', reward: '' }),
    Object.freeze({ id: 'streak7', tier: 'basic', nameKey: 'lvl.badge.streak7', hintKey: 'lvl.badge.streak7Hint', reward: '' }),
    Object.freeze({ id: 'goal', tier: 'basic', nameKey: 'lvl.badge.goal', hintKey: 'lvl.badge.goalHint', reward: '' }),
    Object.freeze({ id: 'week', tier: 'basic', nameKey: 'lvl.badge.week', hintKey: 'lvl.badge.weekHint', reward: '' }),
    Object.freeze({ id: 'local', tier: 'basic', nameKey: 'lvl.badge.local', hintKey: 'lvl.badge.localHint', reward: '' }),
    Object.freeze({ id: 'streak14', tier: 'advanced', nameKey: 'lvl.badge.streak14', hintKey: 'lvl.badge.streak14Hint', reward: 'editorial' }),
    Object.freeze({ id: 'saves10', tier: 'advanced', nameKey: 'lvl.badge.saves10', hintKey: 'lvl.badge.saves10Hint', reward: 'rounded' }),
    Object.freeze({ id: 'goals3', tier: 'advanced', nameKey: 'lvl.badge.goals3', hintKey: 'lvl.badge.goals3Hint', reward: 'geometric' }),
    Object.freeze({ id: 'weeks3', tier: 'advanced', nameKey: 'lvl.badge.weeks3', hintKey: 'lvl.badge.weeks3Hint', reward: 'glow' }),
    Object.freeze({ id: 'locals5', tier: 'advanced', nameKey: 'lvl.badge.locals5', hintKey: 'lvl.badge.locals5Hint', reward: 'spark' }),
    Object.freeze({ id: 'streak30', tier: 'legend', nameKey: 'lvl.badge.streak30', hintKey: 'lvl.badge.streak30Hint', reward: 'harbor' }),
    Object.freeze({ id: 'saves50', tier: 'legend', nameKey: 'lvl.badge.saves50', hintKey: 'lvl.badge.saves50Hint', reward: 'ember' }),
    Object.freeze({ id: 'goals10', tier: 'legend', nameKey: 'lvl.badge.goals10', hintKey: 'lvl.badge.goals10Hint', reward: 'iris' }),
    Object.freeze({ id: 'weeks12', tier: 'legend', nameKey: 'lvl.badge.weeks12', hintKey: 'lvl.badge.weeks12Hint', reward: 'dune' }),
    Object.freeze({ id: 'locals20', tier: 'legend', nameKey: 'lvl.badge.locals20', hintKey: 'lvl.badge.locals20Hint', reward: 'confetti' })
  ]);
  const IDS = BADGES.map(b => b.id);
  const KNOWN = new Set(IDS);
  const REWARD_BY_ID = new Map(REWARDS.map(r => [r.id, r]));
  const REWARD_BY_BADGE = new Map(REWARDS.map(r => [r.badge, r]));
  const DEFAULT_EQUIP = Object.freeze({ theme: 'default', font: 'default', celebration: 'default' });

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
  function countLogs(logs) {
    if (!Array.isArray(logs)) return 0;
    let n = 0;
    for (const row of logs) if (row && typeof row === 'object') n++;
    return n;
  }
  function countGoals(goals) {
    if (!Array.isArray(goals)) return 0;
    let n = 0;
    for (const g of goals) {
      if (!g || typeof g !== 'object') continue;
      const target = Number(g.target);
      const saved = Number(g.saved);
      if (isFinite(target) && target > 0 && isFinite(saved) && saved >= target) n++;
    }
    return n;
  }
  function countChallenges(done) {
    if (!done || typeof done !== 'object' || Array.isArray(done)) return 0;
    let n = 0;
    for (const key of Object.keys(done)) if (String(done[key] || '').trim()) n++;
    return n;
  }
  function countCheckins(list) {
    if (!Array.isArray(list)) return 0;
    let n = 0;
    for (const c of list) {
      if (!c || typeof c !== 'object') continue;
      if (String(c.name || '').trim() || String(c.at || '').trim() || String(c.id || '').trim()) n++;
    }
    return n;
  }
  function stats(level) {
    const L = level && typeof level === 'object' ? level : {};
    const logs = Array.isArray(L.logs) ? L.logs : [];
    return {
      streak: longestStreak(logs.map(l => l && l.date)),
      logs: countLogs(logs),
      goals: countGoals(L.goals),
      challenges: countChallenges(L.done),
      checkins: countCheckins(L.checkins)
    };
  }
  function qualify(level) {
    const s = stats(level);
    const got = [];
    if (s.logs >= 1) got.push('first');
    if (s.streak >= 3) got.push('streak3');
    if (s.streak >= 7) got.push('streak7');
    if (s.goals >= 1) got.push('goal');
    if (s.challenges >= 1) got.push('week');
    if (s.checkins >= 1) got.push('local');
    if (s.streak >= 14) got.push('streak14');
    if (s.logs >= 10) got.push('saves10');
    if (s.goals >= 3) got.push('goals3');
    if (s.challenges >= 3) got.push('weeks3');
    if (s.checkins >= 5) got.push('locals5');
    if (s.streak >= 30) got.push('streak30');
    if (s.logs >= 50) got.push('saves50');
    if (s.goals >= 10) got.push('goals10');
    if (s.challenges >= 12) got.push('weeks12');
    if (s.checkins >= 20) got.push('locals20');
    return IDS.filter(id => got.includes(id));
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
  function rewardFor(badgeId) {
    return REWARD_BY_BADGE.get(badgeId) || null;
  }
  function rewardById(id) {
    return REWARD_BY_ID.get(id) || null;
  }
  function normalizeEquip(equip, badges) {
    const have = new Set(Array.isArray(badges) ? badges : []);
    const src = equip && typeof equip === 'object' && !Array.isArray(equip) ? equip : {};
    const pick = (kind, value) => {
      if (value == null || value === '' || value === 'default') return 'default';
      const reward = REWARD_BY_ID.get(value);
      if (!reward || reward.kind !== kind || !have.has(reward.badge)) return 'default';
      return reward.id;
    };
    return {
      theme: pick('theme', src.theme),
      font: pick('font', src.font),
      celebration: pick('celebration', src.celebration)
    };
  }

  return {
    TIERS: TIERS,
    BADGES: BADGES,
    REWARDS: REWARDS,
    DEFAULT_EQUIP: DEFAULT_EQUIP,
    longestStreak: longestStreak,
    stats: stats,
    qualify: qualify,
    sync: sync,
    rewardFor: rewardFor,
    rewardById: rewardById,
    normalizeEquip: normalizeEquip
  };
});

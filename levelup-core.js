/* Pure Level Up badge, cosmetic, and on-device market rules. No DOM and no storage.
   Coin sales stay on this device. feeQuote is the split a marketplace server can charge later. */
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

  const BUYER_FEE_RATE = 0.03;
  const SELLER_FEE_RATE = 0.03;
  const PRICE_MIN = 1;
  const PRICE_MAX = 9999;
  const PUBLIC_LAUNCH = null;
  const EARLY_BIRD_MONTHS = 6;
  const EARLY_BIRD_ITEM = 'earlybird';
  const TIER_ICONS = Object.freeze([
    Object.freeze({ id: 'basic', tier: 'basic', nameKey: 'lvl.icon.basic' }),
    Object.freeze({ id: 'advanced', tier: 'advanced', nameKey: 'lvl.icon.advanced' }),
    Object.freeze({ id: 'legend', tier: 'legend', nameKey: 'lvl.icon.legend' })
  ]);
  const TIER_BANNERS = Object.freeze([
    Object.freeze({ id: 'basic', tier: 'basic', nameKey: 'lvl.bannerMark.basic' }),
    Object.freeze({ id: 'advanced', tier: 'advanced', nameKey: 'lvl.bannerMark.advanced' }),
    Object.freeze({ id: 'legend', tier: 'legend', nameKey: 'lvl.bannerMark.legend' })
  ]);
  const TITLES = Object.freeze([
    Object.freeze({ id: 'starter', nameKey: 'lvl.title.starter', when: Object.freeze({ badge: 'first' }) }),
    Object.freeze({ id: 'steady', nameKey: 'lvl.title.steady', when: Object.freeze({ badge: 'streak7' }) }),
    Object.freeze({ id: 'keeper', nameKey: 'lvl.title.keeper', when: Object.freeze({ badge: 'goal' }) }),
    Object.freeze({ id: 'explorer', nameKey: 'lvl.title.explorer', when: Object.freeze({ badge: 'local' }) }),
    Object.freeze({ id: 'rooted', nameKey: 'lvl.title.rooted', when: Object.freeze({ tier: 'basic' }) }),
    Object.freeze({ id: 'rising', nameKey: 'lvl.title.rising', when: Object.freeze({ badge: 'streak14' }) }),
    Object.freeze({ id: 'devoted', nameKey: 'lvl.title.devoted', when: Object.freeze({ tier: 'advanced' }) }),
    Object.freeze({ id: 'beacon', nameKey: 'lvl.title.beacon', when: Object.freeze({ badge: 'streak30' }) }),
    Object.freeze({ id: 'mythic', nameKey: 'lvl.title.mythic', when: Object.freeze({ tier: 'legend' }) }),
    Object.freeze({ id: 'whole', nameKey: 'lvl.title.whole', when: Object.freeze({ all: true }) })
  ]);
  const ITEMS = Object.freeze([
    Object.freeze({ id: 'seed', rarity: 'common', value: 10, nameKey: 'lvl.item.seed', when: Object.freeze({ badge: 'first' }) }),
    Object.freeze({ id: 'ribbon', rarity: 'common', value: 16, nameKey: 'lvl.item.ribbon', when: Object.freeze({ badge: 'streak7' }) }),
    Object.freeze({ id: 'keystone', rarity: 'common', value: 14, nameKey: 'lvl.item.keystone', when: Object.freeze({ badge: 'goal' }) }),
    Object.freeze({ id: 'pin', rarity: 'common', value: 14, nameKey: 'lvl.item.pin', when: Object.freeze({ badge: 'local' }) }),
    Object.freeze({ id: 'lantern', rarity: 'uncommon', value: 40, nameKey: 'lvl.item.lantern', when: Object.freeze({ tier: 'basic' }) }),
    Object.freeze({ id: 'quill', rarity: 'uncommon', value: 36, nameKey: 'lvl.item.quill', when: Object.freeze({ badge: 'streak14' }) }),
    Object.freeze({ id: 'crest', rarity: 'rare', value: 80, nameKey: 'lvl.item.crest', when: Object.freeze({ tier: 'advanced' }) }),
    Object.freeze({ id: 'flame', rarity: 'rare', value: 96, nameKey: 'lvl.item.flame', when: Object.freeze({ badge: 'streak30' }) }),
    Object.freeze({ id: 'sigil', rarity: 'legendary', value: 180, nameKey: 'lvl.item.sigil', when: Object.freeze({ tier: 'legend' }) }),
    Object.freeze({ id: 'atlas', rarity: 'legendary', value: 250, nameKey: 'lvl.item.atlas', when: Object.freeze({ all: true }) }),
    Object.freeze({ id: 'earlybird', rarity: 'limited', value: 120, limited: true, nameKey: 'lvl.item.earlybird', when: Object.freeze({ early: true }) })
  ]);
  const SHOP = Object.freeze([
    Object.freeze({ id: 'coinframe', cost: 60, nameKey: 'lvl.shop.coinframe' }),
    Object.freeze({ id: 'sparkpin', cost: 45, nameKey: 'lvl.shop.sparkpin' })
  ]);
  const ITEM_BY_ID = new Map(ITEMS.map(item => [item.id, item]));
  const SHOP_BY_ID = new Map(SHOP.map(item => [item.id, item]));
  const TITLE_BY_ID = new Map(TITLES.map(item => [item.id, item]));
  const DEFAULT_STYLE = Object.freeze({
    theme: 'default', font: 'default', celebration: 'default', icon: '', banner: '', title: ''
  });
  const LEDGER_KINDS = new Set(['quicksell', 'buy', 'payout', 'gift-out', 'gift-in', 'list', 'cancel']);

  function haveSet(badges) {
    return badges instanceof Set ? badges : new Set(Array.isArray(badges) ? badges : []);
  }
  function tierComplete(badges, tier) {
    const have = haveSet(badges);
    const ids = BADGES.filter(b => b.tier === tier).map(b => b.id);
    return ids.length > 0 && ids.every(id => have.has(id));
  }
  function completedTiers(badges) {
    return TIERS.map(t => t.id).filter(id => tierComplete(badges, id));
  }
  function milestoneMet(when, have) {
    if (!when) return false;
    if (when.all) return IDS.every(id => have.has(id));
    if (when.tier) return tierComplete(have, when.tier);
    if (when.badge) return have.has(when.badge);
    return false;
  }
  function titleUnlocked(id, badges) {
    const title = TITLE_BY_ID.get(id);
    if (!title) return false;
    return milestoneMet(title.when, haveSet(badges));
  }
  function unlockedTitles(badges) {
    return TITLES.filter(t => titleUnlocked(t.id, badges)).map(t => t.id);
  }
  function normalizeStyle(equip, badges) {
    const base = normalizeEquip(equip, badges);
    const src = equip && typeof equip === 'object' && !Array.isArray(equip) ? equip : {};
    return {
      theme: base.theme,
      font: base.font,
      celebration: base.celebration,
      icon: tierComplete(badges, src.icon) ? src.icon : '',
      banner: tierComplete(badges, src.banner) ? src.banner : '',
      title: titleUnlocked(src.title, badges) ? src.title : ''
    };
  }
  function itemById(id) { return ITEM_BY_ID.get(id) || null; }
  function shopById(id) { return SHOP_BY_ID.get(id) || null; }
  function asPrice(price) {
    let n = price;
    if (typeof n === 'string' && /^[0-9]+$/.test(n)) n = Number(n);
    if (typeof n !== 'number' || !Number.isInteger(n)) return null;
    if (n < PRICE_MIN || n > PRICE_MAX) return null;
    return n;
  }
  function percentFee(price, rate) {
    const bps = Math.round(rate * 10000);
    const num = price * bps;
    const base = Math.floor(num / 10000);
    const rem = num % 10000;
    return rem >= 5000 ? base + 1 : base;
  }
  function feeQuote(price) {
    const n = asPrice(price);
    if (n == null) return null;
    const buyerFee = percentFee(n, BUYER_FEE_RATE);
    const sellerFee = percentFee(n, SELLER_FEE_RATE);
    return {
      price: n,
      buyerFee: buyerFee,
      sellerFee: sellerFee,
      buyerTotal: n + buyerFee,
      sellerNet: n - sellerFee,
      platformCut: buyerFee + sellerFee
    };
  }
  function normalizeJoinedAt(value, createdMs) {
    if (validISO(value)) return value;
    if (typeof createdMs === 'number' && isFinite(createdMs)) {
      const dt = new Date(createdMs);
      if (!isNaN(dt.getTime())) {
        const iso = dt.toISOString().slice(0, 10);
        if (validISO(iso)) return iso;
      }
    }
    if (value == null) return '';
    return String(value);
  }
  function addMonthsISO(iso, months) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    const idx = (+m[2] - 1) + months;
    const year = +m[1] + Math.floor(idx / 12);
    const month = ((idx % 12) + 12) % 12;
    const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const day = Math.min(+m[3], last);
    return year + '-' + pad(month + 1) + '-' + pad(day);
  }
  function earlyBirdWindow(launchIso) {
    const start = arguments.length ? launchIso : PUBLIC_LAUNCH;
    if (!validISO(start)) return null;
    return Object.freeze({ start: start, end: addMonthsISO(start, EARLY_BIRD_MONTHS) });
  }
  function earlyBirdEligible(iso, launchIso) {
    const window = arguments.length > 1 ? earlyBirdWindow(launchIso) : earlyBirdWindow();
    if (!window || !validISO(iso)) return false;
    return iso >= window.start && iso <= window.end;
  }
  function dropPrematureEarlyBird(market) {
    const uid = 'grant:' + EARLY_BIRD_ITEM;
    if (!market.inventory.some(row => row.uid === uid && row.item === EARLY_BIRD_ITEM)) return;
    if (market.listings.some(row => row.item === EARLY_BIRD_ITEM)) return;
    if (market.ledger.some(row => row.item === EARLY_BIRD_ITEM)) return;
    market.inventory = market.inventory.filter(row => !(row.uid === uid && row.item === EARLY_BIRD_ITEM));
    market.grants = market.grants.filter(id => id !== EARLY_BIRD_ITEM);
  }
  function validNonce(nonce) {
    return /^[a-z0-9]{6,32}$/.test(String(nonce || ''));
  }
  function sigFor(kind, item, price, nonce) {
    const body = 'LH2|' + kind + '|' + item + '|' + price + '|' + nonce + '|lifehub-market-v1';
    let h = 5381;
    for (let i = 0; i < body.length; i++) h = ((h * 33) ^ body.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }
  function makeCode(kind, item, price, nonce) {
    const sig = sigFor(kind, item, price, nonce);
    return 'LH2.' + kind + '.' + item + '.' + price + '.' + nonce + '.' + sig;
  }
  function parseCode(code) {
    const raw = String(code || '').trim();
    const m = /^LH2\.([GSP])\.([a-z0-9]+)\.(\d+)\.([a-z0-9]{6,32})\.([a-z0-9]+)$/i.exec(raw);
    if (!m) return null;
    const kind = m[1].toUpperCase();
    const item = m[2].toLowerCase();
    const price = Number(m[3]);
    const nonce = m[4].toLowerCase();
    const sig = m[5].toLowerCase();
    if (!itemById(item) || !validNonce(nonce)) return null;
    const priced = kind === 'G' ? 0 : price;
    if (kind === 'G' ? price !== 0 : !feeQuote(price)) return null;
    if (sigFor(kind, item, priced, nonce) !== sig) return null;
    return {
      kind: kind,
      item: item,
      price: priced,
      nonce: nonce,
      id: makeCode(kind, item, priced, nonce),
      quote: kind === 'G' ? null : feeQuote(priced)
    };
  }
  function cleanIds(list, cap) {
    const out = [];
    const seen = new Set();
    if (!Array.isArray(list)) return out;
    for (const id of list) {
      const s = String(id || '');
      if (!s || s.length > 120 || seen.has(s)) continue;
      seen.add(s);
      out.push(s);
      if (out.length >= cap) break;
    }
    return out;
  }
  function whole(n) {
    const x = Number(n);
    return Number.isInteger(x) ? x : 0;
  }
  function normalizeMarket(raw) {
    const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const inventory = [];
    const seenUid = new Set();
    if (Array.isArray(src.inventory)) {
      for (const row of src.inventory) {
        if (!row || typeof row !== 'object') continue;
        const item = itemById(row.item);
        const uid = String(row.uid || '');
        if (!item || !uid || uid.length > 80 || seenUid.has(uid)) continue;
        seenUid.add(uid);
        inventory.push({ uid: uid, item: item.id });
      }
    }
    const grants = [];
    const seenGrant = new Set();
    if (Array.isArray(src.grants)) {
      for (const id of src.grants) {
        if (itemById(id) && !seenGrant.has(id)) { seenGrant.add(id); grants.push(id); }
      }
    }
    const listings = [];
    const seenList = new Set();
    if (Array.isArray(src.listings)) {
      for (const row of src.listings) {
        if (!row || typeof row !== 'object') continue;
        const item = itemById(row.item);
        const id = String(row.id || '').toLowerCase();
        const quote = feeQuote(row.price);
        const status = row.status === 'sold' || row.status === 'cancelled' ? row.status : 'open';
        if (!item || !validNonce(id) || !quote || seenList.has(id)) continue;
        seenList.add(id);
        listings.push({
          id: id,
          uid: String(row.uid || '').slice(0, 80),
          item: item.id,
          price: quote.price,
          code: String(row.code || '').slice(0, 160),
          status: status
        });
      }
    }
    const ledger = [];
    if (Array.isArray(src.ledger)) {
      for (const row of src.ledger) {
        if (!row || typeof row !== 'object' || !LEDGER_KINDS.has(row.kind)) continue;
        ledger.push({
          id: String(row.id || '').slice(0, 80),
          kind: row.kind,
          item: itemById(row.item) ? row.item : '',
          price: whole(row.price),
          buyerFee: Math.max(0, whole(row.buyerFee)),
          sellerFee: Math.max(0, whole(row.sellerFee)),
          platformCut: Math.max(0, whole(row.platformCut)),
          coins: whole(row.coins)
        });
        if (ledger.length >= 200) break;
      }
    }
    const shop = [];
    const seenShop = new Set();
    if (Array.isArray(src.shop)) {
      for (const id of src.shop) {
        if (shopById(id) && !seenShop.has(id)) { seenShop.add(id); shop.push(id); }
      }
    }
    const coins = Number(src.coins);
    const cut = Number(src.platformCut);
    return {
      coins: Number.isInteger(coins) && coins >= 0 ? coins : (isFinite(coins) && coins > 0 ? Math.floor(coins) : 0),
      inventory: inventory,
      grants: grants,
      redeemed: cleanIds(src.redeemed, 400),
      claimed: cleanIds(src.claimed, 400),
      listings: listings,
      ledger: ledger,
      platformCut: isFinite(cut) && cut > 0 ? Math.round(cut) : 0,
      shop: shop
    };
  }
  function cloneMarket(market) {
    return normalizeMarket(JSON.parse(JSON.stringify(market)));
  }
  function fail(error) { return { ok: false, error: error }; }
  function pushLedger(market, entry) {
    market.ledger.push(entry);
    if (market.ledger.length > 200) market.ledger.splice(0, market.ledger.length - 200);
    market.platformCut += entry.platformCut || 0;
  }
  function takeItem(market, uid) {
    const i = market.inventory.findIndex(row => row.uid === uid);
    if (i < 0) return null;
    return market.inventory.splice(i, 1)[0];
  }
  function syncRewards(level, joinedAt, launchIso) {
    const src = level && typeof level === 'object' ? level : {};
    const badgeSync = sync(src);
    const badges = badgeSync.badges;
    const have = new Set(badges);
    const market = normalizeMarket(src.market);
    const freshItems = [];
    const granted = new Set(market.grants);
    for (const item of ITEMS) {
      if (item.when.early || granted.has(item.id) || !milestoneMet(item.when, have)) continue;
      granted.add(item.id);
      market.grants.push(item.id);
      const uid = 'grant:' + item.id;
      if (!market.inventory.some(row => row.uid === uid)) market.inventory.push({ uid: uid, item: item.id });
      freshItems.push(item.id);
    }
    const window = arguments.length > 2 ? earlyBirdWindow(launchIso) : earlyBirdWindow();
    if (!window) dropPrematureEarlyBird(market);
    else if (earlyBirdEligible(joinedAt, window.start) && !granted.has(EARLY_BIRD_ITEM)) {
      market.grants.push(EARLY_BIRD_ITEM);
      const uid = 'grant:' + EARLY_BIRD_ITEM;
      if (!market.inventory.some(row => row.uid === uid)) market.inventory.push({ uid: uid, item: EARLY_BIRD_ITEM });
      freshItems.push(EARLY_BIRD_ITEM);
    }
    return {
      badges: badges,
      fresh: badgeSync.fresh,
      market: market,
      freshItems: freshItems,
      style: normalizeStyle(src.equip, badges)
    };
  }
  function exportGift(market, uid, nonce) {
    if (!validNonce(nonce)) return fail('invalid');
    const next = cloneMarket(normalizeMarket(market));
    const row = takeItem(next, uid);
    if (!row) return fail('missing');
    const code = makeCode('G', row.item, 0, nonce);
    pushLedger(next, { id: nonce, kind: 'gift-out', item: row.item, price: 0, buyerFee: 0, sellerFee: 0, platformCut: 0, coins: 0 });
    return { ok: true, market: next, code: code, item: row.item };
  }
  function exportSale(market, uid, price, nonce) {
    const quote = feeQuote(price);
    if (!quote) return fail('price');
    if (!validNonce(nonce)) return fail('invalid');
    const next = cloneMarket(normalizeMarket(market));
    if (next.listings.some(row => row.id === nonce)) return fail('invalid');
    const row = takeItem(next, uid);
    if (!row) return fail('missing');
    const code = makeCode('S', row.item, quote.price, nonce);
    next.listings.push({ id: nonce, uid: row.uid, item: row.item, price: quote.price, code: code, status: 'open' });
    pushLedger(next, {
      id: nonce, kind: 'list', item: row.item, price: quote.price,
      buyerFee: quote.buyerFee, sellerFee: quote.sellerFee, platformCut: 0, coins: 0
    });
    return { ok: true, market: next, code: code, quote: quote, item: row.item };
  }
  function cancelListing(market, listingId) {
    const next = cloneMarket(normalizeMarket(market));
    const listing = next.listings.find(row => row.id === listingId && row.status === 'open');
    if (!listing) return fail('listing');
    listing.status = 'cancelled';
    const uid = listing.uid && !next.inventory.some(row => row.uid === listing.uid) ? listing.uid : 'back:' + listing.id;
    next.inventory.push({ uid: uid, item: listing.item });
    pushLedger(next, { id: listing.id, kind: 'cancel', item: listing.item, price: listing.price, buyerFee: 0, sellerFee: 0, platformCut: 0, coins: 0 });
    return { ok: true, market: next, item: listing.item };
  }
  function redeemOffer(market, code) {
    const parsed = parseCode(code);
    if (!parsed || (parsed.kind !== 'G' && parsed.kind !== 'S')) return fail('invalid');
    const next = cloneMarket(normalizeMarket(market));
    if (next.redeemed.includes(parsed.id)) return fail('replay');
    if (parsed.kind === 'S') {
      if (next.coins < parsed.quote.buyerTotal) return fail('coins');
      next.coins -= parsed.quote.buyerTotal;
    }
    next.redeemed.push(parsed.id);
    next.inventory.push({ uid: 'in:' + parsed.nonce, item: parsed.item });
    if (parsed.kind === 'G') {
      pushLedger(next, { id: parsed.nonce, kind: 'gift-in', item: parsed.item, price: 0, buyerFee: 0, sellerFee: 0, platformCut: 0, coins: 0 });
      return { ok: true, market: next, item: parsed.item };
    }
    const quote = parsed.quote;
    pushLedger(next, {
      id: parsed.nonce, kind: 'buy', item: parsed.item, price: quote.price,
      buyerFee: quote.buyerFee, sellerFee: quote.sellerFee, platformCut: quote.buyerFee, coins: -quote.buyerTotal
    });
    return { ok: true, market: next, item: parsed.item, quote: quote, payout: makeCode('P', parsed.item, quote.price, parsed.nonce) };
  }
  function claimPayout(market, code) {
    const parsed = parseCode(code);
    if (!parsed || parsed.kind !== 'P') return fail('invalid');
    const next = cloneMarket(normalizeMarket(market));
    if (next.claimed.includes(parsed.id)) return fail('replay');
    const listing = next.listings.find(row => row.id === parsed.nonce && row.status === 'open' && row.item === parsed.item && row.price === parsed.price);
    if (!listing) return fail('listing');
    const quote = parsed.quote;
    listing.status = 'sold';
    next.claimed.push(parsed.id);
    next.coins += quote.sellerNet;
    pushLedger(next, {
      id: parsed.nonce, kind: 'payout', item: parsed.item, price: quote.price,
      buyerFee: quote.buyerFee, sellerFee: quote.sellerFee, platformCut: quote.sellerFee, coins: quote.sellerNet
    });
    return { ok: true, market: next, quote: quote };
  }
  function quickSell(market, uid, price) {
    const quote = feeQuote(price);
    if (!quote) return fail('price');
    const next = cloneMarket(normalizeMarket(market));
    const row = takeItem(next, uid);
    if (!row) return fail('missing');
    next.coins += quote.sellerNet;
    pushLedger(next, {
      id: row.uid, kind: 'quicksell', item: row.item, price: quote.price,
      buyerFee: quote.buyerFee, sellerFee: quote.sellerFee, platformCut: quote.platformCut, coins: quote.sellerNet
    });
    return { ok: true, market: next, quote: quote, item: row.item };
  }
  function buyShop(market, shopId) {
    const item = shopById(shopId);
    if (!item) return fail('missing');
    const next = cloneMarket(normalizeMarket(market));
    if (next.shop.includes(item.id)) return fail('owned');
    if (next.coins < item.cost) return fail('coins');
    next.coins -= item.cost;
    next.shop.push(item.id);
    return { ok: true, market: next, shop: item.id };
  }

  return {
    TIERS: TIERS,
    BADGES: BADGES,
    REWARDS: REWARDS,
    DEFAULT_EQUIP: DEFAULT_EQUIP,
    DEFAULT_STYLE: DEFAULT_STYLE,
    TIER_ICONS: TIER_ICONS,
    TIER_BANNERS: TIER_BANNERS,
    TITLES: TITLES,
    ITEMS: ITEMS,
    SHOP: SHOP,
    BUYER_FEE_RATE: BUYER_FEE_RATE,
    SELLER_FEE_RATE: SELLER_FEE_RATE,
    PRICE_MIN: PRICE_MIN,
    PRICE_MAX: PRICE_MAX,
    PUBLIC_LAUNCH: PUBLIC_LAUNCH,
    EARLY_BIRD_START: earlyBirdWindow() ? earlyBirdWindow().start : null,
    EARLY_BIRD_END: earlyBirdWindow() ? earlyBirdWindow().end : null,
    EARLY_BIRD_ITEM: EARLY_BIRD_ITEM,
    longestStreak: longestStreak,
    stats: stats,
    qualify: qualify,
    sync: sync,
    rewardFor: rewardFor,
    rewardById: rewardById,
    normalizeEquip: normalizeEquip,
    tierComplete: tierComplete,
    completedTiers: completedTiers,
    titleUnlocked: titleUnlocked,
    unlockedTitles: unlockedTitles,
    normalizeStyle: normalizeStyle,
    itemById: itemById,
    shopById: shopById,
    feeQuote: feeQuote,
    normalizeJoinedAt: normalizeJoinedAt,
    earlyBirdWindow: earlyBirdWindow,
    earlyBirdEligible: earlyBirdEligible,
    normalizeMarket: normalizeMarket,
    syncRewards: syncRewards,
    exportGift: exportGift,
    exportSale: exportSale,
    cancelListing: cancelListing,
    redeemOffer: redeemOffer,
    claimPayout: claimPayout,
    quickSell: quickSell,
    buyShop: buyShop,
    parseCode: parseCode
  };
});

import assert from 'assert';
import fs from 'fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const core = require('../levelup-core.js');

const BASIC = ['first', 'streak3', 'streak7', 'goal', 'week', 'local'];
const ADVANCED = ['streak14', 'saves10', 'goals3', 'weeks3', 'locals5'];
const LEGEND = ['streak30', 'saves50', 'goals10', 'weeks12', 'locals20'];
const IDS = BASIC.concat(ADVANCED, LEGEND);

assert.deepStrictEqual(core.TIERS.map(t => t.id), ['basic', 'advanced', 'legend']);
assert.deepStrictEqual(core.TIERS.map(t => t.labelKey), [
  'lvl.tier.basic',
  'lvl.tier.advanced',
  'lvl.tier.legend'
]);
assert.deepStrictEqual(core.BADGES.map(b => b.id), IDS);
assert.deepStrictEqual(core.BADGES.filter(b => b.tier === 'basic').map(b => b.id), BASIC);
assert.deepStrictEqual(core.BADGES.filter(b => b.tier === 'advanced').map(b => b.id), ADVANCED);
assert.deepStrictEqual(core.BADGES.filter(b => b.tier === 'legend').map(b => b.id), LEGEND);
assert.deepStrictEqual(core.BADGES.map(b => b.nameKey), [
  'lvl.badge.first',
  'lvl.badge.streak3',
  'lvl.badge.streak7',
  'lvl.badge.goal',
  'lvl.badge.week',
  'lvl.badge.local',
  'lvl.badge.streak14',
  'lvl.badge.saves10',
  'lvl.badge.goals3',
  'lvl.badge.weeks3',
  'lvl.badge.locals5',
  'lvl.badge.streak30',
  'lvl.badge.saves50',
  'lvl.badge.goals10',
  'lvl.badge.weeks12',
  'lvl.badge.locals20'
]);
assert.ok(core.BADGES.every(b => b.tier === 'basic' ? b.reward === '' : typeof b.reward === 'string' && b.reward));

const REWARD_IDS = ['editorial', 'rounded', 'geometric', 'glow', 'spark', 'harbor', 'ember', 'iris', 'dune', 'confetti'];
assert.deepStrictEqual(core.REWARDS.map(r => r.id), REWARD_IDS);
assert.deepStrictEqual(core.REWARDS.map(r => r.kind), [
  'font', 'font', 'font', 'celebration', 'celebration',
  'theme', 'theme', 'theme', 'theme', 'celebration'
]);
assert.deepStrictEqual(core.REWARDS.map(r => r.badge), ADVANCED.concat(LEGEND));
assert.equal(core.rewardFor('first'), null);
assert.equal(core.rewardFor('streak7'), null);
assert.equal(core.rewardFor('missing'), null);
assert.equal(core.rewardFor('streak14').id, 'editorial');
assert.equal(core.rewardFor('streak14').kind, 'font');
assert.equal(core.rewardFor('saves50').id, 'ember');
assert.equal(core.rewardFor('saves50').kind, 'theme');
assert.equal(core.rewardFor('locals20').id, 'confetti');
assert.equal(core.rewardById('harbor').badge, 'streak30');
assert.equal(core.rewardById('nope'), null);
assert.ok(core.REWARDS.every(r => core.BADGES.some(b => b.id === r.badge && b.reward === r.id)));

const en = JSON.parse(fs.readFileSync(new URL('../lang/en.json', import.meta.url), 'utf8'));
for (const b of core.BADGES) {
  assert.equal(typeof en[b.nameKey], 'string', b.nameKey);
  assert.equal(typeof en[b.hintKey], 'string', b.hintKey);
}
for (const tier of core.TIERS) assert.equal(typeof en[tier.labelKey], 'string', tier.labelKey);
for (const r of core.REWARDS) assert.equal(typeof en[r.nameKey], 'string', r.nameKey);
assert.equal(typeof en['lvl.badges'], 'string');
assert.equal(typeof en['lvl.badgesLead'], 'string');
assert.equal(typeof en['lvl.rewards'], 'string');
assert.equal(typeof en['lvl.rewardsLead'], 'string');
assert.equal(typeof en['lvl.reward.default'], 'string');
assert.equal(typeof en['lvl.reward.kind.theme'], 'string');
assert.equal(typeof en['lvl.reward.kind.font'], 'string');
assert.equal(typeof en['lvl.reward.kind.celebration'], 'string');
assert.equal(typeof en['lvl.badge.earned'], 'string');
assert.ok(en['lvl.badge.toast'].includes('{name}'));
assert.ok(en['lvl.badge.toastMany'].includes('{n}'));
assert.ok(en['lvl.badge.toastReward'].includes('{name}') && en['lvl.badge.toastReward'].includes('{reward}'));
assert.ok(en['lvl.reward.unlocks'].includes('{reward}'));
assert.ok(en['lvl.reward.yours'].includes('{reward}'));
assert.ok(en['lvl.reward.needs'].includes('{badge}'));
assert.ok(en['lvl.lead'].toLowerCase().includes('font'));

assert.strictEqual(core.longestStreak([]), 0);
assert.strictEqual(core.longestStreak(null), 0);
assert.strictEqual(core.longestStreak(['2026-12-01', '2026-12-01', 'nope', '2026-02-31']), 1);
assert.strictEqual(core.longestStreak(['2026-12-03', '2026-12-01', '2026-12-02']), 3);
assert.strictEqual(core.longestStreak(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-05', '2026-12-06']), 3);
assert.strictEqual(core.longestStreak(['2026-01-30', '2026-01-31', '2026-02-01']), 3);
assert.strictEqual(core.longestStreak(['2024-02-28', '2024-02-29', '2024-03-01']), 3);
assert.strictEqual(core.longestStreak([
  '2026-03-01', '2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06', '2026-03-07',
  '2026-12-01'
]), 7);

function days(start, n) {
  const [y, m, d] = start.split('-').map(Number);
  const out = [];
  for (let i = 0; i < n; i++) {
    const dt = new Date(Date.UTC(y, m - 1, d + i));
    out.push(dt.toISOString().slice(0, 10));
  }
  return out;
}
function logs(dates) { return dates.map(date => ({ date, amount: 1 })); }
function goals(n) { return Array.from({ length: n }, () => ({ target: 10, saved: 10 })); }
function done(n) {
  const out = {};
  for (let i = 1; i <= n; i++) out['2026-W' + i] = 'nospend';
  return out;
}
function checkins(n) { return Array.from({ length: n }, (_, i) => ({ id: 'c' + i, name: 'Place ' + i })); }

assert.deepStrictEqual(core.stats(null), { streak: 0, logs: 0, goals: 0, challenges: 0, checkins: 0 });
assert.deepStrictEqual(core.stats({
  logs: [null, 'x', { date: '2026-12-01' }, { date: '2026-12-01' }],
  goals: [{ target: 0, saved: 5 }, { target: 10, saved: 10 }, { target: '5', saved: '4' }],
  done: { a: '', b: 'walk', c: '  ' },
  checkins: [{}, { name: '  ' }, { at: '2026-12-01' }, { id: 'z' }]
}), { streak: 1, logs: 2, goals: 1, challenges: 1, checkins: 2 });

assert.deepStrictEqual(core.qualify(null), []);
assert.deepStrictEqual(core.qualify({}), []);
assert.deepStrictEqual(core.qualify({ logs: [] }), []);
assert.deepStrictEqual(core.qualify({ logs: [null, 'x'] }), []);
assert.deepStrictEqual(core.qualify({ logs: [{ date: '2026-12-01', amount: 0 }] }), ['first']);
assert.deepStrictEqual(core.qualify({ logs: logs(['2026-12-01', '2026-12-02', '2026-12-03']) }), ['first', 'streak3']);
assert.deepStrictEqual(core.qualify({
  logs: logs(['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06', '2026-03-07'])
}), ['first', 'streak3', 'streak7']);
assert.deepStrictEqual(core.qualify({ logs: logs(days('2026-01-01', 14)) }), ['first', 'streak3', 'streak7', 'streak14', 'saves10']);
assert.deepStrictEqual(core.qualify({ logs: logs(days('2026-01-01', 30)) }), ['first', 'streak3', 'streak7', 'streak14', 'saves10', 'streak30']);
assert.deepStrictEqual(core.qualify({ logs: logs(days('2026-01-01', 50)) }), ['first', 'streak3', 'streak7', 'streak14', 'saves10', 'streak30', 'saves50']);
assert.deepStrictEqual(core.qualify({ logs: logs(Array.from({ length: 10 }, () => '2026-12-01')) }), ['first', 'saves10']);

assert.deepStrictEqual(core.qualify({ goals: [{ target: 0, saved: 0 }] }), []);
assert.deepStrictEqual(core.qualify({ goals: [{ target: 100, saved: 99 }] }), []);
assert.deepStrictEqual(core.qualify({ goals: [{ target: '100', saved: '100' }] }), ['goal']);
assert.deepStrictEqual(core.qualify({ goals: [{ target: 20, saved: 25 }, { target: 10, saved: 1 }] }), ['goal']);
assert.deepStrictEqual(core.qualify({ goals: null }), []);
assert.deepStrictEqual(core.qualify({ goals: goals(3) }), ['goal', 'goals3']);
assert.deepStrictEqual(core.qualify({ goals: goals(10) }), ['goal', 'goals3', 'goals10']);

assert.deepStrictEqual(core.qualify({ done: {} }), []);
assert.deepStrictEqual(core.qualify({ done: [] }), []);
assert.deepStrictEqual(core.qualify({ done: { '2026-W50': '' } }), []);
assert.deepStrictEqual(core.qualify({ done: { '2026-W50': 'nospend' } }), ['week']);
assert.deepStrictEqual(core.qualify({ done: done(3) }), ['week', 'weeks3']);
assert.deepStrictEqual(core.qualify({ done: done(12) }), ['week', 'weeks3', 'weeks12']);

assert.deepStrictEqual(core.qualify({ checkins: [] }), []);
assert.deepStrictEqual(core.qualify({ checkins: [{}] }), []);
assert.deepStrictEqual(core.qualify({ checkins: [{ name: '  ' }] }), []);
assert.deepStrictEqual(core.qualify({ checkins: [{ name: 'Cafe' }] }), ['local']);
assert.deepStrictEqual(core.qualify({ checkins: [{ at: '2026-12-01' }] }), ['local']);
assert.deepStrictEqual(core.qualify({ checkins: checkins(5) }), ['local', 'locals5']);
assert.deepStrictEqual(core.qualify({ checkins: checkins(20) }), ['local', 'locals5', 'locals20']);

const kept = { logs: [], badges: ['streak7', 'streak3', 'streak3', 'nope', 'saves50'] };
const keptCopy = JSON.parse(JSON.stringify(kept));
const keptOut = core.sync(kept);
assert.deepStrictEqual(kept, keptCopy);
assert.deepStrictEqual(keptOut.badges, ['streak3', 'streak7', 'saves50']);
assert.deepStrictEqual(keptOut.fresh, []);

const backfill = core.sync({
  logs: logs(['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06', '2026-03-07', '2026-12-18']),
  goals: [{ name: 'Holiday', target: 50, saved: 50 }],
  done: { '2026-W51': 'round' },
  checkins: [{ id: 'c1', name: 'Bakery', at: '2026-12-18' }]
});
assert.deepStrictEqual(backfill.badges, BASIC);
assert.deepStrictEqual(backfill.fresh, BASIC);

const again = core.sync({
  logs: logs(['2026-12-18']),
  goals: [],
  done: {},
  checkins: [],
  badges: IDS
});
assert.deepStrictEqual(again.badges, IDS);
assert.deepStrictEqual(again.fresh, []);

const cleared = core.sync({ logs: [], goals: [], done: {}, checkins: [], badges: ['streak30', 'editorial'] });
assert.deepStrictEqual(cleared.badges, ['streak30']);
assert.deepStrictEqual(cleared.fresh, []);
assert.equal(core.normalizeEquip({ theme: 'harbor', font: 'default', celebration: 'default' }, cleared.badges).theme, 'harbor');

const oneNew = core.sync({
  logs: [{ date: '2026-12-01' }],
  badges: ['local']
});
assert.deepStrictEqual(oneNew.badges, ['first', 'local']);
assert.deepStrictEqual(oneNew.fresh, ['first']);

const harderFresh = core.sync({
  logs: logs(days('2026-01-01', 14)),
  badges: BASIC
});
assert.deepStrictEqual(harderFresh.fresh, ['streak14', 'saves10']);
assert.ok(harderFresh.badges.includes('streak14') && harderFresh.badges.includes('saves10'));

assert.deepStrictEqual(core.sync(null), { badges: [], fresh: [] });
assert.deepStrictEqual(core.sync({ badges: 'nope' }).badges, []);

assert.deepStrictEqual(core.normalizeEquip(null, []), { theme: 'default', font: 'default', celebration: 'default' });
assert.deepStrictEqual(core.normalizeEquip({ theme: 'harbor', font: 'editorial', celebration: 'confetti' }, []), {
  theme: 'default', font: 'default', celebration: 'default'
});
assert.deepStrictEqual(core.normalizeEquip({
  theme: 'harbor',
  font: 'editorial',
  celebration: 'glow'
}, ['streak30', 'streak14', 'weeks3']), {
  theme: 'harbor', font: 'editorial', celebration: 'glow'
});
assert.deepStrictEqual(core.normalizeEquip({ theme: 'editorial', font: 'harbor', celebration: 'nope' }, IDS), {
  theme: 'default', font: 'default', celebration: 'default'
});
assert.equal(core.normalizeEquip({ theme: 'ember' }, ['saves50']).theme, 'ember');
assert.equal(core.normalizeEquip({ theme: 'ember' }, ['saves10']).theme, 'default');

const sw = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const version = fs.readFileSync(new URL('../version.json', import.meta.url), 'utf8');
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const app = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const css = fs.readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
assert.match(sw, /'\.\/levelup-core\.js'/);
assert.match(sw, /levelup-core\\.js/);
assert.match(html, /<script src="levelup-core\.js"><\/script>\s*<script src="billing-core\.js"><\/script>\s*<script src="lock-core\.js"><\/script>\s*<script src="feedback-core\.js"><\/script>\s*<script src="app\.js"><\/script>/);

const extrasStart = app.indexOf('function ensureExtras()');
const extrasEnd = app.indexOf('function renderClocks()', extrasStart);
const extras = app.slice(extrasStart, extrasEnd);
assert.ok(extrasStart > 0 && extrasEnd > extrasStart);
assert.match(extras, /settleBadges\(\)/);
assert.equal(extras.includes('toast('), false);
assert.match(app, /lvl\.badge\.toastReward/);
assert.match(app, /data-act="lvlEquip"/);
assert.match(app, /dataset\.reward/);
assert.match(app, /dataset\.font/);

const homeStart = app.indexOf('function renderHome()');
const homeEnd = app.indexOf('function searchResults(', homeStart);
const home = app.slice(homeStart, homeEnd);
assert.equal(home.includes('badgeCard'), false);
assert.equal(home.includes('lvl-badges'), false);
assert.equal(home.includes('lvlRewards'), false);

for (const id of ['harbor', 'ember', 'iris', 'dune']) {
  assert.match(css, new RegExp('data-reward=' + id));
  assert.match(css, new RegExp('data-theme=dark\\]\\[data-reward=' + id));
}
for (const id of ['editorial', 'rounded', 'geometric']) assert.match(css, new RegExp('data-font=' + id));
for (const id of ['glow', 'spark', 'confetti']) assert.match(css, new RegExp('#toast\\.' + id));
assert.equal(/fonts\.google|fonts\.gstatic|@import\s+url\(/.test(css), false);

assert.deepStrictEqual(core.TIER_ICONS.map(i => i.id), ['basic', 'advanced', 'legend']);
assert.deepStrictEqual(core.TIER_BANNERS.map(i => i.tier), ['basic', 'advanced', 'legend']);
assert.equal(core.tierComplete(BASIC, 'basic'), true);
assert.equal(core.tierComplete(BASIC.slice(0, 5), 'basic'), false);
assert.equal(core.tierComplete(BASIC, 'advanced'), false);
assert.equal(core.tierComplete(ADVANCED, 'advanced'), true);
assert.equal(core.tierComplete(LEGEND, 'legend'), true);
assert.deepStrictEqual(core.completedTiers([]), []);
assert.deepStrictEqual(core.completedTiers(BASIC), ['basic']);
assert.deepStrictEqual(core.completedTiers(BASIC.concat(ADVANCED)), ['basic', 'advanced']);
assert.deepStrictEqual(core.completedTiers(IDS), ['basic', 'advanced', 'legend']);
assert.deepStrictEqual(core.unlockedTitles(['first']), ['starter']);
assert.deepStrictEqual(core.unlockedTitles(BASIC), ['starter', 'steady', 'keeper', 'explorer', 'rooted']);
assert.ok(core.unlockedTitles(IDS).includes('whole') && core.unlockedTitles(IDS).includes('mythic'));
assert.equal(core.titleUnlocked('mythic', BASIC), false);
assert.equal(core.titleUnlocked('rooted', BASIC), true);
assert.deepStrictEqual(core.normalizeStyle({ icon: 'basic', banner: 'legend', title: 'rooted', theme: 'harbor' }, BASIC), {
  theme: 'default', font: 'default', celebration: 'default', icon: 'basic', banner: '', title: 'rooted'
});
assert.equal(core.normalizeStyle({ icon: 'legend', banner: 'legend', title: 'mythic' }, LEGEND).banner, 'legend');
assert.equal(core.normalizeStyle({ title: 'starter' }, []).title, '');
assert.equal(core.normalizeStyle({ title: 'whole' }, IDS).title, 'whole');
assert.equal(core.normalizeStyle({ title: '' }, IDS).title, '');
assert.deepStrictEqual(core.normalizeStyle(null, []), {
  theme: 'default', font: 'default', celebration: 'default', icon: '', banner: '', title: ''
});

assert.equal(core.BUYER_FEE_RATE, 0.03);
assert.equal(core.SELLER_FEE_RATE, 0.03);
assert.equal(core.PRICE_MIN, 1);
assert.equal(core.PRICE_MAX, 9999);
assert.deepStrictEqual(core.feeQuote(100), { price: 100, buyerFee: 3, sellerFee: 3, buyerTotal: 103, sellerNet: 97, platformCut: 6 });
assert.deepStrictEqual(core.feeQuote('100'), { price: 100, buyerFee: 3, sellerFee: 3, buyerTotal: 103, sellerNet: 97, platformCut: 6 });
assert.deepStrictEqual(core.feeQuote(1), { price: 1, buyerFee: 0, sellerFee: 0, buyerTotal: 1, sellerNet: 1, platformCut: 0 });
assert.deepStrictEqual(core.feeQuote(16), { price: 16, buyerFee: 0, sellerFee: 0, buyerTotal: 16, sellerNet: 16, platformCut: 0 });
assert.deepStrictEqual(core.feeQuote(17), { price: 17, buyerFee: 1, sellerFee: 1, buyerTotal: 18, sellerNet: 16, platformCut: 2 });
assert.deepStrictEqual(core.feeQuote(50), { price: 50, buyerFee: 2, sellerFee: 2, buyerTotal: 52, sellerNet: 48, platformCut: 4 });
assert.equal(core.feeQuote(0), null);
assert.equal(core.feeQuote(10000), null);
assert.equal(core.feeQuote(1.5), null);
assert.equal(core.feeQuote('100.5'), null);
assert.equal(core.feeQuote(-5), null);

assert.strictEqual(core.PUBLIC_LAUNCH, null);
assert.strictEqual(core.EARLY_BIRD_START, null);
assert.strictEqual(core.EARLY_BIRD_END, null);
assert.equal(core.EARLY_BIRD_ITEM, 'earlybird');
assert.strictEqual(core.earlyBirdWindow(), null);
assert.strictEqual(core.earlyBirdWindow(null), null);
assert.strictEqual(core.earlyBirdWindow(''), null);
assert.strictEqual(core.earlyBirdWindow('nope'), null);
assert.deepStrictEqual(core.earlyBirdWindow('2026-12-18'), { start: '2026-12-18', end: '2027-06-18' });
assert.deepStrictEqual(core.earlyBirdWindow('2026-08-31'), { start: '2026-08-31', end: '2027-02-28' });
assert.deepStrictEqual(core.earlyBirdWindow('2023-08-31'), { start: '2023-08-31', end: '2024-02-29' });
assert.equal(core.normalizeJoinedAt(''), '');
assert.equal(core.normalizeJoinedAt('nope'), 'nope');
assert.equal(core.normalizeJoinedAt('2026-12-18'), '2026-12-18');
assert.equal(core.normalizeJoinedAt('nope', Date.UTC(2027, 6, 1)), '2027-07-01');
assert.equal(core.normalizeJoinedAt('2027-01-04', Date.UTC(2020, 0, 1)), '2027-01-04');
assert.equal(core.earlyBirdEligible('2026-12-18'), false);
assert.equal(core.earlyBirdEligible('2027-01-01'), false);
assert.equal(core.earlyBirdEligible('2027-06-18'), false);
assert.equal(core.earlyBirdEligible(''), false);
assert.equal(core.earlyBirdEligible(null), false);
assert.equal(core.earlyBirdEligible('2027-01-01', null), false);
assert.equal(core.earlyBirdEligible('2026-12-17', '2026-12-18'), false);
assert.equal(core.earlyBirdEligible('2026-12-18', '2026-12-18'), true);
assert.equal(core.earlyBirdEligible('2027-06-18', '2026-12-18'), true);
assert.equal(core.earlyBirdEligible('2027-06-19', '2026-12-18'), false);
assert.equal(core.earlyBirdEligible('2028-01-14', '2028-01-15'), false);
assert.equal(core.earlyBirdEligible('2028-01-15', '2028-01-15'), true);
assert.equal(core.earlyBirdEligible('2028-07-15', '2028-01-15'), true);
assert.equal(core.earlyBirdEligible('2028-07-16', '2028-01-15'), false);

assert.deepStrictEqual(core.ITEMS.map(i => i.rarity), [
  'common', 'common', 'common', 'common', 'uncommon', 'uncommon', 'rare', 'rare', 'legendary', 'legendary', 'limited'
]);
assert.equal(core.ITEMS.find(i => i.id === 'lantern').when.tier, 'basic');
assert.equal(core.ITEMS.find(i => i.id === 'crest').when.tier, 'advanced');
assert.equal(core.ITEMS.find(i => i.id === 'sigil').when.tier, 'legend');
assert.equal(core.ITEMS.find(i => i.id === 'atlas').when.all, true);
assert.equal(core.ITEMS.find(i => i.id === 'earlybird').limited, true);
assert.equal(core.itemById('nope'), null);

const LAUNCH = '2026-12-18';
const prelaunch = core.syncRewards({ badges: ['first', 'local'] }, '2027-01-01');
assert.deepStrictEqual(prelaunch.market.grants, ['seed', 'pin']);
assert.deepStrictEqual(prelaunch.freshItems, ['seed', 'pin']);
assert.equal(prelaunch.market.inventory.some(i => i.item === 'earlybird'), false);
const premature = core.syncRewards({
  badges: ['first', 'local'],
  equip: { title: 'starter' },
  market: {
    coins: 40,
    platformCut: 3,
    grants: ['seed', 'earlybird', 'pin'],
    inventory: [
      { uid: 'grant:seed', item: 'seed' },
      { uid: 'grant:earlybird', item: 'earlybird' },
      { uid: 'grant:pin', item: 'pin' }
    ]
  }
}, '2026-12-18');
assert.deepStrictEqual(premature.market.grants, ['seed', 'pin']);
assert.deepStrictEqual(premature.market.inventory.map(i => i.uid), ['grant:seed', 'grant:pin']);
assert.equal(premature.market.coins, 40);
assert.equal(premature.market.platformCut, 3);
assert.ok(!premature.freshItems.includes('earlybird'));
assert.deepStrictEqual(premature.badges, ['first', 'local']);
assert.equal(premature.style.title, 'starter');
const soldEarly = {
  coins: 116,
  platformCut: 8,
  grants: ['earlybird'],
  inventory: [{ uid: 'grant:seed', item: 'seed' }],
  ledger: [{ id: 'grant:earlybird', kind: 'quicksell', item: 'earlybird', price: 120, buyerFee: 4, sellerFee: 4, platformCut: 8, coins: 116 }]
};
const keptSold = core.syncRewards({ badges: ['first'], market: soldEarly }, '2026-12-18');
assert.equal(keptSold.market.coins, 116);
assert.equal(keptSold.market.platformCut, 8);
assert.ok(keptSold.market.grants.includes('earlybird'));
assert.ok(keptSold.market.inventory.some(i => i.item === 'seed'));
assert.equal(keptSold.market.inventory.some(i => i.item === 'earlybird'), false);
const listedEarly = {
  coins: 0,
  grants: ['earlybird'],
  inventory: [],
  listings: [{ id: 'listbird1', uid: 'grant:earlybird', item: 'earlybird', price: 120, code: 'LH2', status: 'open' }]
};
const keptList = core.syncRewards({ market: listedEarly }, '2026-12-20');
assert.equal(keptList.market.listings.length, 1);
assert.equal(keptList.market.listings[0].status, 'open');
assert.equal(keptList.market.listings[0].item, 'earlybird');
assert.ok(keptList.market.grants.includes('earlybird'));
assert.equal(keptList.market.coins, 0);
const giftedAway = {
  coins: 5,
  grants: ['earlybird'],
  inventory: [],
  ledger: [{ id: 'bird0001', kind: 'gift-out', item: 'earlybird', price: 0, buyerFee: 0, sellerFee: 0, platformCut: 0, coins: 0 }]
};
const keptGiftOut = core.syncRewards({ market: giftedAway }, '2026-12-18');
assert.equal(keptGiftOut.market.coins, 5);
assert.equal(keptGiftOut.market.inventory.some(i => i.item === 'earlybird'), false);
assert.ok(keptGiftOut.market.grants.includes('earlybird'));
const tradedIn = {
  coins: 0,
  grants: [],
  inventory: [{ uid: 'in:bird0001', item: 'earlybird' }],
  ledger: [{ id: 'bird0001', kind: 'gift-in', item: 'earlybird', price: 0, buyerFee: 0, sellerFee: 0, platformCut: 0, coins: 0 }]
};
const keptIn = core.syncRewards({ market: tradedIn }, '2027-08-01');
assert.equal(keptIn.market.inventory.filter(i => i.item === 'earlybird').length, 1);
assert.equal(keptIn.market.inventory[0].uid, 'in:bird0001');
assert.equal(keptIn.market.coins, 0);
const heldOutside = core.syncRewards({
  market: { coins: 1, grants: ['earlybird'], inventory: [{ uid: 'grant:earlybird', item: 'earlybird' }] }
}, '2027-08-01', LAUNCH);
assert.ok(heldOutside.market.grants.includes('earlybird'));
assert.equal(heldOutside.market.inventory.some(i => i.uid === 'grant:earlybird'), true);
assert.equal(heldOutside.market.coins, 1);

const partial = core.syncRewards({ badges: ['first', 'local'] }, '2027-01-01', LAUNCH);
assert.deepStrictEqual(partial.market.grants, ['seed', 'pin', 'earlybird']);
assert.deepStrictEqual(partial.freshItems, ['seed', 'pin', 'earlybird']);
const basicPack = core.syncRewards({ badges: BASIC }, '2027-08-01', LAUNCH);
assert.deepStrictEqual(basicPack.market.grants, ['seed', 'ribbon', 'keystone', 'pin', 'lantern']);
assert.ok(!basicPack.market.grants.includes('earlybird'));
const allPack = core.syncRewards({ badges: IDS }, '2026-12-18', LAUNCH);
assert.ok(allPack.market.grants.includes('atlas') && allPack.market.grants.includes('sigil') && allPack.market.grants.includes('earlybird'));
const edge = core.syncRewards({ badges: [] }, '2027-06-18', LAUNCH);
assert.deepStrictEqual(edge.market.grants, ['earlybird']);
const late = core.syncRewards({ badges: ['first'] }, '2027-06-19', LAUNCH);
assert.deepStrictEqual(late.market.grants, ['seed']);
const opened = core.syncRewards({ badges: [] }, '2028-07-15', '2028-01-15');
assert.deepStrictEqual(opened.market.grants, ['earlybird']);
const beforeOpen = core.syncRewards({ badges: [] }, '2028-01-14', '2028-01-15');
assert.deepStrictEqual(beforeOpen.market.grants, []);
const afterClose = core.syncRewards({ badges: [] }, '2028-07-16', '2028-01-15');
assert.deepStrictEqual(afterClose.market.grants, []);

const soldBird = core.quickSell(edge.market, 'grant:earlybird', 120);
assert.equal(soldBird.ok, true);
assert.equal(soldBird.quote.sellerNet, 116);
assert.equal(soldBird.quote.buyerFee, 4);
assert.equal(soldBird.quote.sellerFee, 4);
assert.equal(soldBird.quote.platformCut, 8);
assert.equal(soldBird.market.coins, 116);
assert.equal(soldBird.market.platformCut, 8);
assert.equal(soldBird.market.inventory.some(i => i.item === 'earlybird'), false);
const noDupSell = core.syncRewards({ badges: [], market: soldBird.market }, '2027-06-18', LAUNCH);
assert.equal(noDupSell.market.inventory.some(i => i.item === 'earlybird'), false);
assert.ok(noDupSell.market.grants.includes('earlybird'));
assert.equal(noDupSell.freshItems.length, 0);

const gifted = core.exportGift(edge.market, 'grant:earlybird', 'bird0001');
assert.equal(gifted.ok, true);
assert.equal(gifted.market.inventory.length, 0);
assert.equal(edge.market.inventory.length, 1);
const noDupGift = core.syncRewards({ market: gifted.market }, '2026-12-20', LAUNCH);
assert.equal(noDupGift.market.inventory.some(i => i.item === 'earlybird'), false);
const received = core.redeemOffer({ coins: 0 }, gifted.code);
assert.equal(received.ok, true);
assert.equal(received.market.inventory[0].item, 'earlybird');
assert.equal(core.redeemOffer(received.market, gifted.code).error, 'replay');
assert.equal(core.redeemOffer({ coins: 0 }, 'nope').error, 'invalid');
assert.equal(core.redeemOffer({ coins: 0 }, gifted.code.slice(0, -1) + 'x').error, 'invalid');
assert.equal(core.parseCode('LH2.G.earlybird.0.bird0001.deadbeef'), null);
const keptTrade = core.syncRewards({ market: received.market }, '2027-08-01', LAUNCH);
assert.equal(keptTrade.market.inventory.filter(i => i.item === 'earlybird').length, 1);
assert.equal(keptTrade.market.grants.includes('earlybird'), false);

const seller = core.syncRewards({ badges: ['first'] }, '2027-08-01').market;
const sellerCopy = JSON.parse(JSON.stringify(seller));
const listed = core.exportSale(seller, 'grant:seed', 100, 'sale0001');
assert.deepStrictEqual(seller, sellerCopy);
assert.equal(listed.ok, true);
assert.equal(listed.quote.buyerTotal, 103);
assert.equal(listed.quote.sellerNet, 97);
assert.equal(listed.market.inventory.some(i => i.item === 'seed'), false);
assert.equal(listed.market.listings[0].status, 'open');
assert.equal(core.exportSale(seller, 'missing', 100, 'sale0002').error, 'missing');
assert.equal(core.exportSale(seller, 'grant:seed', 0, 'sale0002').error, 'price');
const buyer = core.normalizeMarket({ coins: 200 });
const poorWallet = core.normalizeMarket({ coins: 10 });
const poor = core.redeemOffer(poorWallet, listed.code);
assert.equal(poor.ok, false);
assert.equal(poor.error, 'coins');
assert.equal(poorWallet.coins, 10);
assert.deepStrictEqual(poorWallet.redeemed, []);
const bought = core.redeemOffer(buyer, listed.code);
assert.equal(bought.ok, true);
assert.equal(bought.market.coins, 97);
assert.equal(bought.market.platformCut, 3);
assert.equal(bought.quote.platformCut, 6);
assert.ok(bought.market.inventory.some(i => i.item === 'seed'));
assert.equal(core.redeemOffer(bought.market, listed.code).error, 'replay');
assert.equal(core.parseCode(bought.payout).kind, 'P');
const claimed = core.claimPayout(listed.market, bought.payout);
assert.equal(claimed.ok, true);
assert.equal(claimed.market.coins, 97);
assert.equal(claimed.market.platformCut, 3);
assert.equal(claimed.market.listings[0].status, 'sold');
assert.equal(claimed.market.platformCut + bought.market.platformCut, 6);
assert.equal(core.claimPayout(claimed.market, bought.payout).error, 'replay');
assert.equal(core.claimPayout(listed.market, 'LH2.P.seed.100.sale0001.nope').error, 'invalid');
const cancelled = core.cancelListing(listed.market, 'sale0001');
assert.equal(cancelled.ok, true);
assert.equal(cancelled.market.listings[0].status, 'cancelled');
assert.ok(cancelled.market.inventory.some(i => i.item === 'seed'));
assert.equal(core.claimPayout(cancelled.market, bought.payout).error, 'listing');
assert.equal(core.cancelListing(cancelled.market, 'sale0001').error, 'listing');

const quick = core.quickSell(seller, 'grant:seed', 100);
assert.equal(quick.ok, true);
assert.equal(quick.market.coins, 97);
assert.equal(quick.market.platformCut, 6);
assert.equal(quick.market.ledger[0].kind, 'quicksell');
assert.equal(core.quickSell(quick.market, 'grant:seed', 100).error, 'missing');
const shop = core.buyShop(quick.market, 'coinframe');
assert.equal(shop.ok, true);
assert.equal(shop.market.coins, 37);
assert.deepStrictEqual(shop.market.shop, ['coinframe']);
assert.equal(core.buyShop(shop.market, 'coinframe').error, 'owned');
assert.equal(core.buyShop(core.normalizeMarket({ coins: 10 }), 'sparkpin').error, 'coins');
assert.equal(core.buyShop(shop.market, 'nope').error, 'missing');

for (const file of fs.readdirSync(new URL('../lang', import.meta.url)).filter(name => name.endsWith('.json'))) {
  const pack = JSON.parse(fs.readFileSync(new URL('../lang/' + file, import.meta.url), 'utf8'));
  assert.equal(typeof pack['ad.premiumBody'], 'string', file);
  assert.ok(pack['ad.premiumBody'].length > 8 && pack['ad.premiumBody'] !== 'ad.premiumBody', file);
}
for (const row of core.TITLES.concat(core.ITEMS, core.TIER_ICONS, core.TIER_BANNERS, core.SHOP)) {
  assert.equal(typeof en[row.nameKey], 'string', row.nameKey);
}
for (const key of ['lvl.inventory', 'lvl.sell', 'lvl.trade', 'lvl.fee.buyer', 'lvl.fee.seller', 'lvl.fee.platform', 'lvl.item.earlybird', 'lvl.earlybird.when']) {
  assert.equal(typeof en[key], 'string', key);
}
assert.match(en['lvl.earlybird.when'], /public launch/i);
assert.match(en['lvl.earlybird.when'], /first 6 months/);
assert.equal(/2026|2027|December|Dec\b/.test(en['lvl.earlybird.when']), false);

const coreSrc = fs.readFileSync(new URL('../levelup-core.js', import.meta.url), 'utf8');
assert.match(coreSrc, /BUYER_FEE_RATE = 0\.03/);
assert.match(coreSrc, /SELLER_FEE_RATE = 0\.03/);
assert.equal(coreSrc.includes("'2026-12-18'"), false);
assert.equal(coreSrc.includes("'2027-06-18'"), false);
assert.match(app, /id="lvlProfile"/);
assert.match(app, /id="lvlInventory"/);
assert.match(app, /data-act="lvlSell"/);
assert.match(app, /data-act="lvlGift"/);
assert.match(app, /data-act="lvlRedeem"/);
assert.match(app, /feeQuote/);
assert.equal(home.includes('lvlProfile'), false);
assert.equal(home.includes('lvlInventory'), false);
assert.equal(home.includes('lvl.earlybird.when'), false);
assert.equal(home.includes('earlybird'), false);
const inventoryStart = app.indexOf('function inventoryCard(');
const inventoryEnd = app.indexOf('function listingsCard(', inventoryStart);
const inventoryFn = app.slice(inventoryStart, inventoryEnd);
assert.match(inventoryFn, /earlyBirdWindow/);
assert.match(inventoryFn, /lvl\.earlybird\.when/);
assert.match(version, /"version": "1\.9\.4"/);
assert.match(sw, /lifehub-v44/);
assert.match(app, /const APP_VERSION = '1\.9\.4'/);

console.log('levelup-core tests passed');

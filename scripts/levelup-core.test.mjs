import assert from 'assert';
import fs from 'fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const core = require('../levelup-core.js');

const IDS = ['first', 'streak3', 'streak7', 'goal', 'week', 'local'];

assert.deepStrictEqual(core.BADGES.map(b => b.id), IDS);
assert.deepStrictEqual(core.BADGES.map(b => b.nameKey), [
  'lvl.badge.first',
  'lvl.badge.streak3',
  'lvl.badge.streak7',
  'lvl.badge.goal',
  'lvl.badge.week',
  'lvl.badge.local'
]);
assert.deepStrictEqual(core.BADGES.map(b => b.hintKey), [
  'lvl.badge.firstHint',
  'lvl.badge.streak3Hint',
  'lvl.badge.streak7Hint',
  'lvl.badge.goalHint',
  'lvl.badge.weekHint',
  'lvl.badge.localHint'
]);

const en = JSON.parse(fs.readFileSync(new URL('../lang/en.json', import.meta.url), 'utf8'));
for (const b of core.BADGES) {
  assert.equal(typeof en[b.nameKey], 'string', b.nameKey);
  assert.equal(typeof en[b.hintKey], 'string', b.hintKey);
}
assert.equal(typeof en['lvl.badges'], 'string');
assert.equal(typeof en['lvl.badge.earned'], 'string');
assert.ok(en['lvl.badge.toast'].includes('{name}'));
assert.ok(en['lvl.badge.toastMany'].includes('{n}'));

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

function logs(dates) { return dates.map(date => ({ date, amount: 1 })); }

assert.deepStrictEqual(core.qualify(null), []);
assert.deepStrictEqual(core.qualify({}), []);
assert.deepStrictEqual(core.qualify({ logs: [] }), []);
assert.deepStrictEqual(core.qualify({ logs: [null, 'x'] }), []);
assert.deepStrictEqual(core.qualify({ logs: [{ date: '2026-12-01', amount: 0 }] }), ['first']);
assert.deepStrictEqual(core.qualify({ logs: logs(['2026-12-01', '2026-12-02', '2026-12-03']) }), ['first', 'streak3']);
assert.deepStrictEqual(core.qualify({
  logs: logs(['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06', '2026-03-07'])
}), ['first', 'streak3', 'streak7']);

assert.deepStrictEqual(core.qualify({ goals: [{ target: 0, saved: 0 }] }), []);
assert.deepStrictEqual(core.qualify({ goals: [{ target: 100, saved: 99 }] }), []);
assert.deepStrictEqual(core.qualify({ goals: [{ target: '100', saved: '100' }] }), ['goal']);
assert.deepStrictEqual(core.qualify({ goals: [{ target: 20, saved: 25 }, { target: 10, saved: 1 }] }), ['goal']);
assert.deepStrictEqual(core.qualify({ goals: null }), []);

assert.deepStrictEqual(core.qualify({ done: {} }), []);
assert.deepStrictEqual(core.qualify({ done: [] }), []);
assert.deepStrictEqual(core.qualify({ done: { '2026-W50': '' } }), []);
assert.deepStrictEqual(core.qualify({ done: { '2026-W50': 'nospend' } }), ['week']);

assert.deepStrictEqual(core.qualify({ checkins: [] }), []);
assert.deepStrictEqual(core.qualify({ checkins: [{}] }), []);
assert.deepStrictEqual(core.qualify({ checkins: [{ name: '  ' }] }), []);
assert.deepStrictEqual(core.qualify({ checkins: [{ name: 'Cafe' }] }), ['local']);
assert.deepStrictEqual(core.qualify({ checkins: [{ at: '2026-12-01' }] }), ['local']);

const kept = { logs: [], badges: ['streak7', 'streak3', 'streak3', 'nope'] };
const keptCopy = JSON.parse(JSON.stringify(kept));
const keptOut = core.sync(kept);
assert.deepStrictEqual(kept, keptCopy);
assert.deepStrictEqual(keptOut.badges, ['streak3', 'streak7']);
assert.deepStrictEqual(keptOut.fresh, []);

const backfill = core.sync({
  logs: logs(['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06', '2026-03-07', '2026-12-18']),
  goals: [{ name: 'Holiday', target: 50, saved: 50 }],
  done: { '2026-W51': 'round' },
  checkins: [{ id: 'c1', name: 'Bakery', at: '2026-12-18' }]
});
assert.deepStrictEqual(backfill.badges, IDS);
assert.deepStrictEqual(backfill.fresh, IDS);

const again = core.sync({
  logs: logs(['2026-12-18']),
  goals: [],
  done: {},
  checkins: [],
  badges: IDS
});
assert.deepStrictEqual(again.badges, IDS);
assert.deepStrictEqual(again.fresh, []);

const oneNew = core.sync({
  logs: [{ date: '2026-12-01' }],
  badges: ['local']
});
assert.deepStrictEqual(oneNew.badges, ['first', 'local']);
assert.deepStrictEqual(oneNew.fresh, ['first']);

assert.deepStrictEqual(core.sync(null), { badges: [], fresh: [] });
assert.deepStrictEqual(core.sync({ badges: 'nope' }).badges, []);

const sw = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
assert.match(sw, /'\.\/levelup-core\.js'/);
assert.match(sw, /levelup-core\\.js/);
assert.match(html, /<script src="levelup-core\.js"><\/script>\s*<script src="app\.js"><\/script>/);

console.log('levelup-core tests passed');

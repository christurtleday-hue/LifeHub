import { createRequire } from 'module';
import assert from 'assert';

const require = createRequire(import.meta.url);
const core = require('../friends-core.js');

assert.strictEqual(core.API, 'https://friends.66-226-151-250.sslip.io/v1');
assert.strictEqual(core.POLL_MS, 60000);
assert.strictEqual(core.SEND_MS, 120000);
assert.strictEqual(core.MOVE_M, 150);

assert.strictEqual(core.normalizeCode(' k7mq-2xwd '), 'K7MQ2XWD');
assert.strictEqual(core.formatCode('k7mq2xwd'), 'K7MQ-2XWD');
assert.strictEqual(core.formatCode('K7MQ-2XWD'), 'K7MQ-2XWD');

assert.strictEqual(core.cleanName('  Ada\u0000 Lovelace  '), 'Ada Lovelace');
assert.strictEqual(core.cleanName('x'.repeat(40)).length, 30);
assert.strictEqual(core.validName('  '), false);
assert.strictEqual(core.validName('Alex'), true);

assert.strictEqual(core.initials('Ada Lovelace'), 'AL');
assert.strictEqual(core.initials('Alex'), 'AL');
assert.strictEqual(core.initials(''), '?');
assert.strictEqual(core.color('abc'), core.color('abc'));
assert.notStrictEqual(core.color('abc'), core.color('abd'));

assert.strictEqual(core.roundCoord(-41.4394), -41.439);
assert.strictEqual(core.roundCoord(147.1356), 147.136);
assert.ok(Number.isNaN(core.roundCoord('nope')));

const t0 = Date.UTC(2026, 11, 8, 12, 0, 0);
assert.strictEqual(core.shareUntilISO('1h', t0), '2026-12-08T13:00:00.000Z');
assert.strictEqual(core.shareUntilISO('4h', t0), '2026-12-08T16:00:00.000Z');
assert.strictEqual(core.shareUntilISO('8h', t0), '2026-12-08T20:00:00.000Z');
assert.strictEqual(core.shareUntilISO('2h', t0), null);

assert.strictEqual(core.parseRetryAfter('12', t0), 12);
assert.strictEqual(core.parseRetryAfter('0', t0), 1);
assert.strictEqual(core.parseRetryAfter('', t0), 60);
assert.strictEqual(core.parseRetryAfter(null, t0), 60);
assert.strictEqual(core.parseRetryAfter(new Date(t0 + 15000).toUTCString(), t0), 15);

assert.strictEqual(core.errorKey('code_not_found'), 'fr.badCode');
assert.strictEqual(core.errorKey('self'), 'fr.self');
assert.strictEqual(core.errorKey('friend_limit'), 'fr.limit');
assert.strictEqual(core.errorKey('too_many_pending'), 'fr.pending');
assert.strictEqual(core.errorKey('offline'), 'fr.offline');
assert.strictEqual(core.errorKey('rate_limited'), 'fr.rate');
assert.strictEqual(core.errorKey('nope'), 'fr.down');

assert.deepStrictEqual(core.updatedAgo(new Date(t0 - 10000).toISOString(), t0), { key: 'fr.agoNow', n: 0 });
assert.deepStrictEqual(core.updatedAgo(new Date(t0 - 5 * 60000).toISOString(), t0), { key: 'fr.agoMin', n: 5 });
assert.deepStrictEqual(core.updatedAgo(new Date(t0 - 2 * 3600000).toISOString(), t0), { key: 'fr.agoHr', n: 2 });

const base = {
  sharing: true, screen: true, hidden: false, force: false,
  lat: -41.439, lng: 147.135, shareUntil: new Date(t0 + 3600000).toISOString(),
  lastSentAt: t0 - 30000, lastLat: -41.439, lastLng: 147.135
};
assert.strictEqual(core.shouldSend({ ...base, sharing: false }, t0), false);
assert.strictEqual(core.shouldSend({ ...base, hidden: true }, t0), false);
assert.strictEqual(core.shouldSend({ ...base, screen: false }, t0), false);
assert.strictEqual(core.shouldSend({ ...base, lat: NaN }, t0), false);
assert.strictEqual(core.shouldSend({ ...base, shareUntil: new Date(t0 - 1000).toISOString() }, t0), false);
assert.strictEqual(core.shouldSend(base, t0), false);
assert.strictEqual(core.shouldSend({ ...base, force: true }, t0), true);
assert.strictEqual(core.shouldSend({ ...base, lastSentAt: 0 }, t0), true);
assert.strictEqual(core.shouldSend({ ...base, lastSentAt: t0 - 120000 }, t0), true);
assert.strictEqual(core.shouldSend({ ...base, lat: -41.441 }, t0), true);
assert.strictEqual(core.shouldSend({ ...base, lat: -41.440 }, t0), false);

const mem = new Map();
const stored = core.writeProfile({ token: 'tok', id: 'abc', name: 'Ada', code: 'K7MQ2XWD', sharing: false });
mem.set('lifehub.friends', stored);
const read = core.readProfile(k => mem.get(k));
assert.strictEqual(read.token, 'tok');
assert.strictEqual(read.sharing, false);
assert.strictEqual(core.readProfile(() => '{'), null);
assert.strictEqual(core.readProfile(() => '{"name":"Ada"}'), null);
const off = core.readProfile(k => k && '{"token":"t","sharing":1}');
assert.strictEqual(off.sharing, false);

console.log('friends-core tests passed');

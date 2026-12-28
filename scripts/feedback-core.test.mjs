import assert from 'assert';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const core = require('../feedback-core.js');

assert.deepStrictEqual(core.CATEGORIES, ['bug', 'feature', 'improvement', 'general']);
assert.equal(core.MESSAGE_MAX, 2000);
assert.equal(core.CONTACT_MAX, 80);
assert.equal(core.HISTORY_CAP, 40);
assert.equal(core.STORAGE_KEY, 'lifehub.feedback');
assert.equal(core.SUPPORT_EMAIL, 'support@lifehubapp.app');

const empty = core.validateFeedback({});
assert.equal(empty.ok, false);
assert.equal(empty.error, 'badCategory');

assert.equal(core.validateFeedback({ category: 'spam', message: 'Hello there' }).error, 'badCategory');
assert.equal(core.validateFeedback({ category: 'bug', message: '   ' }).error, 'messageRequired');
assert.equal(core.validateFeedback({ category: 'bug', message: '' }).error, 'messageRequired');
assert.equal(core.validateFeedback({ category: 'feature', message: 'x'.repeat(2001) }).error, 'messageTooLong');
assert.equal(core.validateFeedback({ category: 'general', message: 'Looks good', contact: 'x'.repeat(81) }).error, 'contactTooLong');

const valid = core.validateFeedback({
  category: 'improvement',
  message: '  Make the clock easier to tap.  ',
  contact: '  Chris  ',
  includeDevice: false
});
assert.equal(valid.ok, true);
assert.equal(valid.value.category, 'improvement');
assert.equal(valid.value.message, 'Make the clock easier to tap.');
assert.equal(valid.value.contact, 'Chris');
assert.equal(valid.value.includeDevice, false);
assert.equal(valid.value.device, null);

const withDevice = core.validateFeedback({
  category: 'bug',
  message: 'Plan footer wraps on a narrow phone.',
  includeDevice: true
}, {
  version: '1.9.4',
  viewport: { width: 390, height: 844 },
  userAgent: 'Mozilla/5.0 Test',
  language: 'en-AU'
});
assert.equal(withDevice.ok, true);
assert.equal(withDevice.value.includeDevice, true);
assert.equal(withDevice.value.device.version, '1.9.4');
assert.equal(withDevice.value.device.viewport, '390x844');
assert.equal(withDevice.value.device.userAgent, 'Mozilla/5.0 Test');
assert.equal(withDevice.value.device.language, 'en-AU');

const skippedDevice = core.validateFeedback({
  category: 'bug',
  message: 'No extras please',
  includeDevice: false
}, { version: '1.9.4', viewport: { width: 390, height: 844 } });
assert.equal(skippedDevice.value.device, null);

assert.equal(core.endpointFromConfig(null), '');
assert.equal(core.endpointFromConfig({}), '');
assert.equal(core.endpointFromConfig({ feedbackEndpoint: '  https://example.test/feedback  ' }), 'https://example.test/feedback');
assert.equal(core.endpointFromConfig({ feedbackEndpoint: 'javascript:alert(1)' }), '');
assert.equal(core.endpointFromConfig({ feedbackEndpoint: 'ftp://example.test/feedback' }), '');

const entry = core.buildEntry(valid.value, { id: 'fb_test', at: '2026-12-28T05:00:00.000Z' });
assert.equal(entry.id, 'fb_test');
assert.equal(entry.at, '2026-12-28T05:00:00.000Z');
assert.equal(entry.status, 'saved');
assert.equal(entry.message, 'Make the clock easier to tap.');

const text = core.formatFeedbackText(entry);
assert.match(text, /Category: Improvement/);
assert.match(text, /Make the clock easier to tap\./);
assert.match(text, /Contact: Chris/);
assert.doesNotMatch(text, /App version/);

const deviceText = core.formatFeedbackText(core.buildEntry(withDevice.value, { id: 'fb_dev', at: '2026-12-28T05:00:00.000Z' }));
assert.match(deviceText, /App version: 1\.9\.4/);
assert.match(deviceText, /Viewport: 390x844/);
assert.match(deviceText, /Browser: Mozilla\/5\.0 Test/);

const mail = core.buildMailto(entry, core.SUPPORT_EMAIL);
assert.ok(mail.startsWith('mailto:support@lifehubapp.app?'));
assert.match(decodeURIComponent(mail), /LifeHub feedback/);
assert.match(decodeURIComponent(mail), /Make the clock easier to tap\./);

assert.deepStrictEqual(core.normalizeHistory(null), []);
assert.deepStrictEqual(core.normalizeHistory('nope'), []);
assert.deepStrictEqual(core.normalizeHistory({ items: [] }), []);

const store = {
  data: {},
  getItem(k) { return Object.prototype.hasOwnProperty.call(this.data, k) ? this.data[k] : null; },
  setItem(k, v) { this.data[k] = String(v); }
};

assert.deepStrictEqual(core.readHistory(store), []);
core.writeHistory(store, [entry]);
assert.equal(core.readHistory(store).length, 1);
assert.equal(core.readHistory(store)[0].id, 'fb_test');

const added = core.addHistoryItem(core.readHistory(store), core.buildEntry(withDevice.value, { id: 'fb_dev', at: '2026-12-28T06:00:00.000Z' }));
assert.equal(added[0].id, 'fb_dev');
assert.equal(added[1].id, 'fb_test');

const capped = [];
for (let i = 0; i < 45; i++) capped.push({ id: 'n' + i, at: String(i), category: 'general', message: 'm' + i, contact: '', includeDevice: false, device: null, status: 'saved' });
assert.equal(core.addHistoryItem(capped, { id: 'newest', at: 'z', category: 'general', message: 'new', contact: '', includeDevice: false, device: null, status: 'saved' }).length, 40);
assert.equal(core.addHistoryItem(capped, { id: 'newest', at: 'z', category: 'general', message: 'new', contact: '', includeDevice: false, device: null, status: 'saved' })[0].id, 'newest');

const removed = core.removeHistoryItem(added, 'fb_test');
assert.equal(removed.length, 1);
assert.equal(removed[0].id, 'fb_dev');

const local = await core.submitFeedback({
  input: { category: 'general', message: 'Keep going', contact: '', includeDevice: false },
  endpoint: '',
  online: true,
  storage: store,
  now: '2026-12-28T07:00:00.000Z',
  id: 'fb_local'
});
assert.equal(local.ok, true);
assert.equal(local.mode, 'saved');
assert.equal(local.reason, 'local');
assert.equal(local.entry.id, 'fb_local');
assert.equal(core.readHistory(store)[0].id, 'fb_local');

const offline = await core.submitFeedback({
  input: { category: 'bug', message: 'Offline note', includeDevice: false },
  endpoint: 'https://example.test/feedback',
  online: false,
  storage: store,
  fetch: async () => { throw new Error('should not fetch'); },
  now: '2026-12-28T07:01:00.000Z',
  id: 'fb_off'
});
assert.equal(offline.ok, true);
assert.equal(offline.mode, 'saved');
assert.equal(offline.reason, 'offline');

let posted = null;
const uploaded = await core.submitFeedback({
  input: { category: 'feature', message: 'Add a quiet hours setting', includeDevice: true },
  endpoint: 'https://example.test/feedback',
  online: true,
  storage: store,
  device: { version: '1.9.4', viewport: { width: 1280, height: 800 }, userAgent: 'TestAgent', language: 'en' },
  fetch: async (url, opts) => {
    posted = { url, opts };
    return { ok: true, status: 200 };
  },
  now: '2026-12-28T07:02:00.000Z',
  id: 'fb_up'
});
assert.equal(uploaded.ok, true);
assert.equal(uploaded.mode, 'uploaded');
assert.equal(uploaded.entry.status, 'uploaded');
assert.equal(posted.url, 'https://example.test/feedback');
assert.equal(posted.opts.method, 'POST');
assert.equal(posted.opts.headers['Content-Type'], 'application/json');
const body = JSON.parse(posted.opts.body);
assert.equal(body.message, 'Add a quiet hours setting');
assert.equal(body.device.version, '1.9.4');
assert.equal(core.readHistory(store)[0].id, 'fb_up');
assert.equal(core.readHistory(store)[0].status, 'uploaded');

const failed = await core.submitFeedback({
  input: { category: 'bug', message: 'Server down', includeDevice: false },
  endpoint: 'https://example.test/feedback',
  online: true,
  storage: store,
  fetch: async () => ({ ok: false, status: 503 }),
  now: '2026-12-28T07:03:00.000Z',
  id: 'fb_fail'
});
assert.equal(failed.ok, true);
assert.equal(failed.mode, 'saved');
assert.equal(failed.reason, 'failed');
assert.equal(core.readHistory(store)[0].id, 'fb_fail');
assert.equal(core.readHistory(store)[0].status, 'saved');

const thrown = await core.submitFeedback({
  input: { category: 'bug', message: 'Network error', includeDevice: false },
  endpoint: 'https://example.test/feedback',
  online: true,
  storage: store,
  fetch: async () => { throw new Error('network'); },
  now: '2026-12-28T07:04:00.000Z',
  id: 'fb_throw'
});
assert.equal(thrown.mode, 'saved');
assert.equal(thrown.reason, 'failed');

const invalid = await core.submitFeedback({
  input: { category: 'bug', message: '  ' },
  storage: store
});
assert.equal(invalid.ok, false);
assert.equal(invalid.error, 'messageRequired');

core.deleteHistoryItem(store, 'fb_local');
assert.equal(core.readHistory(store).some(item => item.id === 'fb_local'), false);

console.log('feedback-core tests passed');

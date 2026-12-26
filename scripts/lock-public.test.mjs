import assert from 'assert';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const core = require('../lock-core.js');

const state = {
  profile: { name: 'Sofia Morales', region: 'AU', locale: 'en-AU', currency: 'AUD' },
  medical: {
    bloodType: 'O+',
    organDonor: true,
    allergies: [{ id: 'a1', name: 'Penicillin', severity: 'Severe', reaction: 'Hives' }],
    conditions: [{ id: 'c1', name: 'Asthma', notes: '' }],
    medications: [{ id: 'm1', name: 'Ventolin', dose: 'As needed' }],
    doctor: { name: 'Dr Patel', clinic: 'City GP', phone: '03 6000 0000' },
    medicare: { number: '2123 45670 1', irn: '1', expiry: '2029-06' },
    notes: 'Pacemaker',
    showOnLock: true
  },
  contacts: [
    { id: 'ice1', name: 'Camila', phone: '0491 570 156', relation: 'Partner', ice: true, blocked: false },
    { id: 'friend', name: 'Jake', phone: '0491 570 158', relation: 'Friend', ice: false, blocked: false },
    { id: 'blocked', name: 'Old', phone: '0400 000 000', relation: '', ice: true, blocked: true }
  ],
  accounts: [{ id: 'bank', name: 'Everyday', balance: 12 }],
  sample: true
};

const view = core.lockPublicFromState(state);
assert.equal(view.profile.name, 'Sofia Morales');
assert.equal(view.profile.region, 'AU');
assert.equal(view.medical.bloodType, 'O+');
assert.equal(view.medical.allergies.length, 1);
assert.equal(view.medical.showOnLock, true);
assert.equal(view.contacts.length, 1);
assert.equal(view.contacts[0].name, 'Camila');
assert.equal(view.accounts, undefined);
assert.equal(view.sample, false);

const hidden = core.lockPublicFromState({
  ...state,
  medical: { ...state.medical, showOnLock: false }
});
assert.equal(hidden.medical.showOnLock, false);
assert.equal(hidden.medical.bloodType, '');
assert.equal(hidden.medical.allergies.length, 0);
assert.equal(hidden.medical.notes, '');
assert.equal(hidden.contacts.length, 1);

assert.equal(core.lockPublicFromState(null), null);
assert.equal(core.lockPublicFromState({}), null);

const fallback = core.lockPublicFallback({ name: 'Pin QA', region: 'US' });
assert.equal(fallback.profile.name, 'Pin QA');
assert.equal(fallback.profile.region, 'US');
assert.equal(fallback.medical.showOnLock, false);
assert.deepEqual(fallback.contacts, []);

console.log('lock-public tests passed');

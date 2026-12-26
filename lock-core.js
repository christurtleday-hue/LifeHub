/* Public lock-screen snapshot: Emergency and Medical ID without decrypting the profile. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.LifeHubLockCore = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function () {
  'use strict';

  function emptyMedical(showOnLock) {
    return {
      bloodType: '',
      organDonor: false,
      allergies: [],
      conditions: [],
      medications: [],
      doctor: { name: '', clinic: '', phone: '' },
      medicare: { number: '', irn: '', expiry: '' },
      notes: '',
      showOnLock: !!showOnLock
    };
  }

  function copyList(list) {
    return Array.isArray(list) ? list.map(row => Object.assign({}, row)) : [];
  }

  function lockPublicFromState(state) {
    if (!state || !state.profile) return null;
    const medical = state.medical && typeof state.medical === 'object' ? state.medical : {};
    const show = medical.showOnLock !== false;
    const contacts = (Array.isArray(state.contacts) ? state.contacts : [])
      .filter(c => c && c.ice && !c.blocked)
      .map(c => ({
        id: c.id || '',
        name: c.name || '',
        phone: c.phone || '',
        relation: c.relation || '',
        ice: true,
        blocked: false
      }));
    return {
      profile: {
        name: state.profile.name || '',
        region: state.profile.region || 'AU',
        locale: state.profile.locale || '',
        currency: state.profile.currency || ''
      },
      medical: show ? {
        bloodType: medical.bloodType || '',
        organDonor: !!medical.organDonor,
        allergies: copyList(medical.allergies),
        conditions: copyList(medical.conditions),
        medications: copyList(medical.medications),
        doctor: Object.assign({ name: '', clinic: '', phone: '' }, medical.doctor || {}),
        medicare: Object.assign({ number: '', irn: '', expiry: '' }, medical.medicare || {}),
        notes: medical.notes || '',
        showOnLock: true
      } : emptyMedical(false),
      contacts,
      sample: false
    };
  }

  function lockPublicFallback(meta) {
    const src = meta || {};
    return {
      profile: { name: src.name || '', region: src.region || 'AU', locale: '', currency: '' },
      medical: emptyMedical(false),
      contacts: [],
      sample: false
    };
  }

  return { lockPublicFromState, lockPublicFallback };
});

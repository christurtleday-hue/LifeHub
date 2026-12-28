/* Optional user feedback: validation, formatting, local history, and endpoint fallback.
   No DOM. Storage is injected so tests can use a memory stand-in. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.LifeHubFeedbackCore = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function () {
  'use strict';

  const CATEGORIES = Object.freeze(['bug', 'feature', 'improvement', 'general']);
  const CATEGORY_LABELS = Object.freeze({
    bug: 'Bug report',
    feature: 'Feature idea',
    improvement: 'Improvement',
    general: 'General'
  });
  const MESSAGE_MAX = 2000;
  const CONTACT_MAX = 80;
  const HISTORY_CAP = 40;
  const STORAGE_KEY = 'lifehub.feedback';
  const SUPPORT_EMAIL = 'support@lifehubapp.app';

  function trim(value) {
    return String(value == null ? '' : value).trim();
  }
  function clip(value, max) {
    const text = String(value == null ? '' : value);
    return text.length > max ? text.slice(0, max) : text;
  }
  function categoryLabel(id) {
    return CATEGORY_LABELS[id] || CATEGORY_LABELS.general;
  }
  function viewportLabel(viewport) {
    if (!viewport) return '';
    if (typeof viewport === 'string') return trim(viewport);
    const w = Number(viewport.width);
    const h = Number(viewport.height);
    if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return '';
    return Math.round(w) + 'x' + Math.round(h);
  }
  function deviceInfo(source) {
    const src = source && typeof source === 'object' ? source : {};
    return {
      version: trim(src.version),
      viewport: viewportLabel(src.viewport),
      userAgent: clip(trim(src.userAgent), 240),
      language: clip(trim(src.language), 40)
    };
  }
  function validateFeedback(input, deviceSource) {
    const raw = input && typeof input === 'object' ? input : {};
    const category = trim(raw.category);
    if (!CATEGORIES.includes(category)) return { ok: false, error: 'badCategory' };
    const message = trim(raw.message);
    if (!message) return { ok: false, error: 'messageRequired' };
    if (message.length > MESSAGE_MAX) return { ok: false, error: 'messageTooLong' };
    const contact = trim(raw.contact);
    if (contact.length > CONTACT_MAX) return { ok: false, error: 'contactTooLong' };
    const includeDevice = raw.includeDevice === true;
    return {
      ok: true,
      value: {
        category,
        message,
        contact,
        includeDevice,
        device: includeDevice ? deviceInfo(deviceSource) : null
      }
    };
  }
  function buildEntry(value, meta) {
    const info = meta && typeof meta === 'object' ? meta : {};
    const at = trim(info.at) || new Date().toISOString();
    const id = trim(info.id) || ('fb_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8));
    return {
      id,
      at,
      category: value.category,
      message: value.message,
      contact: value.contact || '',
      includeDevice: !!value.includeDevice,
      device: value.device || null,
      status: info.status === 'uploaded' ? 'uploaded' : 'saved'
    };
  }
  function formatFeedbackText(entry) {
    const item = entry && typeof entry === 'object' ? entry : {};
    const lines = [
      'LifeHub feedback',
      'Category: ' + categoryLabel(item.category),
      'When: ' + (item.at || ''),
      '',
      item.message || ''
    ];
    if (item.contact) lines.push('', 'Contact: ' + item.contact);
    if (item.includeDevice && item.device) {
      lines.push('', 'App version: ' + (item.device.version || ''));
      if (item.device.viewport) lines.push('Viewport: ' + item.device.viewport);
      if (item.device.userAgent) lines.push('Browser: ' + item.device.userAgent);
      if (item.device.language) lines.push('Language: ' + item.device.language);
    }
    return lines.join('\n');
  }
  function buildMailto(entry, email) {
    const to = trim(email) || SUPPORT_EMAIL;
    const subject = 'LifeHub feedback (' + categoryLabel(entry && entry.category) + ')';
    const body = formatFeedbackText(entry);
    return 'mailto:' + to + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  }
  function endpointFromConfig(config) {
    const raw = config && typeof config === 'object' ? trim(config.feedbackEndpoint) : '';
    if (!raw) return '';
    try {
      const url = new URL(raw);
      if (url.protocol === 'https:' || url.protocol === 'http:') return url.href;
    } catch (e) {}
    return '';
  }
  function normalizeHistory(raw) {
    const list = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.items) ? raw.items : []);
    return list.filter(item => item && typeof item === 'object' && trim(item.id) && trim(item.message)).map(item => ({
      id: trim(item.id),
      at: trim(item.at),
      category: CATEGORIES.includes(item.category) ? item.category : 'general',
      message: trim(item.message),
      contact: trim(item.contact),
      includeDevice: item.includeDevice === true,
      device: item.includeDevice && item.device && typeof item.device === 'object' ? deviceInfo(item.device) : null,
      status: item.status === 'uploaded' ? 'uploaded' : 'saved'
    }));
  }
  function readHistory(storage) {
    if (!storage || typeof storage.getItem !== 'function') return [];
    try { return normalizeHistory(JSON.parse(storage.getItem(STORAGE_KEY) || '[]')); }
    catch (e) { return []; }
  }
  function writeHistory(storage, items) {
    if (!storage || typeof storage.setItem !== 'function') return normalizeHistory(items);
    const next = normalizeHistory(items).slice(0, HISTORY_CAP);
    storage.setItem(STORAGE_KEY, JSON.stringify(next));
    return next;
  }
  function addHistoryItem(history, entry) {
    const list = normalizeHistory(history).filter(item => item.id !== entry.id);
    list.unshift(entry);
    return list.slice(0, HISTORY_CAP);
  }
  function removeHistoryItem(history, id) {
    const want = trim(id);
    return normalizeHistory(history).filter(item => item.id !== want);
  }
  function deleteHistoryItem(storage, id) {
    return writeHistory(storage, removeHistoryItem(readHistory(storage), id));
  }
  function payloadFromEntry(entry) {
    const body = {
      id: entry.id,
      at: entry.at,
      category: entry.category,
      message: entry.message,
      contact: entry.contact || '',
      includeDevice: !!entry.includeDevice
    };
    if (entry.includeDevice && entry.device) body.device = entry.device;
    return body;
  }
  async function postFeedback(endpoint, entry, fetchFn) {
    const send = typeof fetchFn === 'function' ? fetchFn : (typeof fetch === 'function' ? fetch : null);
    if (!send) throw new Error('fetch unavailable');
    const res = await send(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payloadFromEntry(entry))
    });
    if (!res || res.ok !== true) {
      const err = new Error('feedback upload failed');
      err.status = res && res.status;
      throw err;
    }
    return res;
  }
  async function submitFeedback(opts) {
    const options = opts && typeof opts === 'object' ? opts : {};
    const checked = validateFeedback(options.input, options.device);
    if (!checked.ok) return checked;
    const storage = options.storage;
    const endpoint = trim(options.endpoint);
    const online = options.online !== false;
    let entry = buildEntry(checked.value, { id: options.id, at: options.now, status: 'saved' });
    let mode = 'saved';
    let reason = 'local';
    if (endpoint) {
      if (!online) reason = 'offline';
      else {
        try {
          await postFeedback(endpoint, entry, options.fetch);
          entry = Object.assign({}, entry, { status: 'uploaded' });
          mode = 'uploaded';
          reason = 'uploaded';
        } catch (e) {
          reason = 'failed';
        }
      }
    }
    const history = writeHistory(storage, addHistoryItem(readHistory(storage), entry));
    return { ok: true, mode, reason, entry, history };
  }

  return {
    CATEGORIES,
    CATEGORY_LABELS,
    MESSAGE_MAX,
    CONTACT_MAX,
    HISTORY_CAP,
    STORAGE_KEY,
    SUPPORT_EMAIL,
    validateFeedback,
    buildEntry,
    formatFeedbackText,
    buildMailto,
    endpointFromConfig,
    deviceInfo,
    normalizeHistory,
    readHistory,
    writeHistory,
    addHistoryItem,
    removeHistoryItem,
    deleteHistoryItem,
    payloadFromEntry,
    submitFeedback
  };
});

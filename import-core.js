/* Pure import parsing and deduplication. No DOM and no storage. */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.LifeHubImportCore = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function (root) {
  'use strict';

  function timeApi() {
    if (root && root.LifeHubTime) return root.LifeHubTime;
    if (typeof require === 'function') {
      try { return require('./time-core.js'); } catch (e) {}
    }
    return null;
  }

  function pad(n) { return String(n).padStart(2, '0'); }
  function normalizeText(value) {
    return String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
  }
  function normalizePhone(value) {
    return String(value || '').replace(/\D+/g, '');
  }
  function normalizeEmail(value) {
    return String(value || '').trim().toLowerCase();
  }
  function moneyKey(amount) {
    const n = Number(amount);
    return Number.isFinite(n) ? n.toFixed(2) : '';
  }
  function dayFirstFromLocale(locale, region) {
    const r = String(region || '').toUpperCase();
    const loc = String(locale || '');
    if (r === 'US' || /(^|-)US$/i.test(loc) || /^en-US\b/i.test(loc)) return false;
    return true;
  }
  function validYmd(year, month, day) {
    return year >= 1000 && month >= 1 && month <= 12 && day >= 1 && day <= 31;
  }
  function isoDate(year, month, day) {
    if (!validYmd(year, month, day)) return '';
    return year + '-' + pad(month) + '-' + pad(day);
  }
  function parseQifDate(raw, opts) {
    const dayFirst = !opts || opts.dayFirst !== false;
    const s = String(raw || '').trim();
    if (!s) return '';
    const iso = s.match(/^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})$/);
    if (iso) return isoDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));
    const m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.''](\d{2,4})$/);
    if (!m) return '';
    const a = Number(m[1]), b = Number(m[2]);
    let year = Number(m[3]);
    if (year < 100) year += 2000;
    let day, month;
    if (a > 12 && b >= 1 && b <= 12) { day = a; month = b; }
    else if (b > 12 && a >= 1 && a <= 12) { month = a; day = b; }
    else if (dayFirst) { day = a; month = b; }
    else { month = a; day = b; }
    return isoDate(year, month, day);
  }
  function parseImportDate(value, opts) {
    const s = String(value || '').trim();
    if (!s) return '';
    const isoPref = s.match(/^(\d{4}-\d{2}-\d{2})\b/);
    if (isoPref) return isoPref[1];
    const qif = parseQifDate(s, opts);
    if (qif) return qif;
    return '';
  }

  function parseICS(text, zone) {
    const Time = timeApi();
    if (!Time || typeof Time.parseIcsEvents !== 'function') return [];
    return Time.parseIcsEvents(text, zone).map(e => {
      const row = {
        title: e.title || '',
        start: e.start,
        end: e.end,
        allDay: !!e.allDay,
        loc: e.loc || '',
        notes: e.notes || ''
      };
      if (e.repeat) row.repeat = e.repeat;
      if (e.until) row.until = e.until;
      if (e.count) row.count = e.count;
      return row;
    });
  }

  function parseVCard(text) {
    const out = [];
    const lines = String(text || '').replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/);
    let cur = null;
    for (const ln of lines) {
      const u = ln.toUpperCase();
      if (u.startsWith('BEGIN:VCARD')) cur = { name: '', phone: '', email: '' };
      else if (u.startsWith('END:VCARD')) { if (cur && (cur.name || cur.phone)) out.push(cur); cur = null; }
      else if (cur) {
        const i = ln.indexOf(':');
        if (i < 0) continue;
        const k = ln.slice(0, i).toUpperCase(), v = ln.slice(i + 1).trim();
        if (k.startsWith('FN')) cur.name = v;
        else if (k.startsWith('N') && !k.startsWith('NOTE') && !k.startsWith('NICK') && !cur.name) cur.name = v.split(';').filter(Boolean).reverse().join(' ');
        else if (k.includes('TEL') && !cur.phone) cur.phone = v;
        else if (k.includes('EMAIL') && !cur.email) cur.email = v;
        else if (k.startsWith('BDAY')) { const m = v.match(/(\d{4})-?(\d{2})-?(\d{2})/); cur.birthday = m ? `${m[1]}-${m[2]}-${m[3]}` : ''; }
        else if (k.startsWith('ORG')) cur.org = v.replace(/;/g, ' ');
      }
    }
    return out;
  }

  function parseOFX(text, fallbackDate) {
    return String(text || '').split(/<STMTTRN>/i).slice(1).map(b => {
      const amt = parseFloat(((b.match(/<TRNAMT>([^<\r\n]+)/i) || [])[1] || '').replace(/,/g, ''));
      const name = ((b.match(/<NAME>([^<\r\n]+)/i) || [])[1] || (b.match(/<MEMO>([^<\r\n]+)/i) || [])[1] || 'Imported').trim();
      const dt = (b.match(/<DTPOSTED>(\d{8})/i) || [])[1];
      return { amount: amt, desc: name, date: dt ? dt.slice(0, 4) + '-' + dt.slice(4, 6) + '-' + dt.slice(6, 8) : (fallbackDate || '') };
    }).filter(r => isFinite(r.amount));
  }

  function parseQIF(text, opts) {
    const options = opts || {};
    const fallbackDate = options.fallbackDate || '';
    return String(text || '').split(/\r?\n\^/).map(block => {
      let date = '', desc = 'Imported', amount = NaN, sawDate = false;
      block.split(/\r?\n/).forEach(line => {
        if (!line) return;
        if (line.startsWith('D')) {
          sawDate = true;
          date = parseQifDate(line.slice(1).trim(), options);
        }
        if (line.startsWith('T') || line.startsWith('U')) amount = parseFloat(line.slice(1).replace(/,/g, ''));
        if (line.startsWith('P') || line.startsWith('M')) desc = line.slice(1).trim() || desc;
      });
      if (!sawDate) date = fallbackDate;
      return { date, desc, amount };
    }).filter(r => isFinite(r.amount) && r.date);
  }

  function countUnquoted(line, delim) {
    let n = 0, q = false;
    const s = String(line || '');
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c === '"') { if (q && s[i + 1] === '"') i++; else q = !q; }
      else if (!q && c === delim) n++;
    }
    return n;
  }
  function detectDelimiter(text) {
    const line = String(text || '').split(/\r?\n/).find(l => String(l).trim()) || '';
    const comma = countUnquoted(line, ',');
    const semi = countUnquoted(line, ';');
    const tab = countUnquoted(line, '\t');
    if (tab > comma && tab > semi) return '\t';
    if (semi > comma) return ';';
    return ',';
  }
  function parseTable(text, delim) {
    const rows = []; let row = [], f = '', q = false;
    const t = String(text || '');
    const d = delim || detectDelimiter(t);
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true;
      else if (c === d) { row.push(f); f = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
      else f += c;
    }
    if (f || row.length) { row.push(f); rows.push(row); }
    return rows.map(r => r.map(x => String(x || '').trim())).filter(r => r.some(x => x));
  }
  function parseCSV(text) {
    const rows = parseTable(text);
    const hdr = (rows.shift() || []).map(h => h.trim().toLowerCase().replace(/^\ufeff/, ''));
    return rows.map(r => Object.fromEntries(hdr.map((h, i) => [h, (r[i] || '').trim()])));
  }

  function pick(o, ...keys) {
    for (const k of Object.keys(o || {})) {
      if (keys.some(x => k.includes(x)) && o[k]) return o[k];
    }
    return '';
  }
  function looksMoney(rows) { return Object.keys((rows && rows[0]) || {}).some(k => /amount|debit|credit|value/i.test(k)); }
  function looksContact(rows) { return Object.keys((rows && rows[0]) || {}).some(k => /phone|email|name|tel/i.test(k)); }

  function parseMoneyAmount(raw) {
    let s = String(raw == null ? '' : raw).trim();
    if (!s) return NaN;
    let neg = false;
    if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1).trim(); }
    if (/[-−]/.test(s) || /\bdr\b/i.test(s) || /dr$/i.test(s)) neg = true;
    if (/\bcr\b/i.test(s) || /(?:^|[^a-z])cr$/i.test(s)) neg = false;
    s = s.replace(/[^0-9,.\-]/g, '');
    if (!s || s === '-' || s === '.' || s === ',') return NaN;
    if (s.includes(',') && s.includes('.')) {
      if (s.lastIndexOf(',') > s.lastIndexOf('.')) s = s.replace(/\./g, '').replace(',', '.');
      else s = s.replace(/,/g, '');
    } else if (s.includes(',') && !s.includes('.')) {
      const parts = s.split(',');
      if (parts.length === 2 && parts[1].length > 0 && parts[1].length <= 2) s = parts[0] + '.' + parts[1];
      else s = s.replace(/,/g, '');
    }
    const n = parseFloat(s);
    if (!Number.isFinite(n)) return NaN;
    return neg ? -Math.abs(n) : n;
  }

  const DATE_HEADERS = ['date', 'transaction date', 'trans date', 'posted date', 'posting date', 'post date', 'value date', 'processed date', 'booking date'];
  const DESC_HEADERS = ['description', 'narrative', 'details', 'transaction details', 'memo', 'payee', 'particulars', 'reference', 'transaction description'];
  const MERCHANT_HEADERS = ['merchant name', 'merchant', 'name'];
  const AMOUNT_HEADERS = ['amount', 'transaction amount', 'amt', 'value'];
  const DEBIT_HEADERS = ['debit', 'debit amount', 'withdrawal', 'withdrawals', 'money out', 'spent'];
  const CREDIT_HEADERS = ['credit', 'credit amount', 'deposit', 'deposits', 'money in', 'received'];

  function normHeader(h) {
    return String(h || '').trim().toLowerCase().replace(/^\ufeff/, '').replace(/[_/]+/g, ' ').replace(/\s+/g, ' ');
  }
  function findHeaderIndex(headers, keys) {
    const list = (headers || []).map(normHeader);
    for (const key of keys) {
      const exact = list.findIndex(h => h === key);
      if (exact >= 0) return exact;
    }
    for (const key of keys) {
      const partial = list.findIndex(h => h && h.includes(key));
      if (partial >= 0) return partial;
    }
    return -1;
  }
  function mapBankHeaders(headers) {
    const date = findHeaderIndex(headers, DATE_HEADERS);
    const debit = findHeaderIndex(headers, DEBIT_HEADERS);
    const credit = findHeaderIndex(headers, CREDIT_HEADERS);
    let amount = findHeaderIndex(headers, AMOUNT_HEADERS);
    if (amount >= 0 && (amount === debit || amount === credit)) amount = -1;
    if (amount >= 0) {
      const label = normHeader((headers || [])[amount]);
      if (/\b(debit|credit|balance)\b/.test(label)) amount = -1;
    }
    const merchant = findHeaderIndex(headers, MERCHANT_HEADERS);
    const desc = findHeaderIndex(headers, DESC_HEADERS);
    return { date, amount, debit, credit, merchant, desc };
  }
  function headerLooksBank(headers) {
    const map = mapBankHeaders(headers);
    return map.date >= 0 && (map.amount >= 0 || map.debit >= 0 || map.credit >= 0);
  }
  function cellAmount(row, map) {
    if (map.amount >= 0) return parseMoneyAmount(row[map.amount]);
    const debit = map.debit >= 0 ? parseMoneyAmount(row[map.debit]) : NaN;
    const credit = map.credit >= 0 ? parseMoneyAmount(row[map.credit]) : NaN;
    const d = Number.isFinite(debit) ? Math.abs(debit) : 0;
    const c = Number.isFinite(credit) ? Math.abs(credit) : 0;
    if (!d && !c) return NaN;
    return c - d;
  }
  function cellDesc(row, map) {
    const merchant = map.merchant >= 0 ? String(row[map.merchant] || '').trim() : '';
    const desc = map.desc >= 0 ? String(row[map.desc] || '').trim() : '';
    return merchant || desc || 'Imported';
  }
  function headerlessMap(row, opts) {
    if (!row || row.length < 2) return null;
    if (!parseImportDate(row[0], opts)) return null;
    if (Number.isFinite(parseMoneyAmount(row[1]))) return { date: 0, amount: 1, debit: -1, credit: -1, merchant: -1, desc: row.length > 2 ? 2 : -1 };
    if (row.length > 2 && Number.isFinite(parseMoneyAmount(row[2]))) return { date: 0, amount: 2, debit: -1, credit: -1, merchant: -1, desc: 1 };
    return null;
  }
  function rowsFromMapped(table, start, map, opts) {
    const options = opts || {};
    const out = [];
    for (let i = start; i < table.length; i++) {
      const row = table[i];
      const amount = cellAmount(row, map);
      if (!Number.isFinite(amount)) continue;
      const date = parseImportDate(row[map.date], options) || options.fallbackDate || '';
      if (!date) continue;
      out.push({ date, desc: cellDesc(row, map), amount });
    }
    return out;
  }
  function parseBankCSV(text, opts) {
    const options = opts || {};
    const table = parseTable(text);
    if (!table.length) return [];
    const scan = Math.min(table.length, 25);
    for (let i = 0; i < scan; i++) {
      if (headerLooksBank(table[i])) return rowsFromMapped(table, i + 1, mapBankHeaders(table[i]), options);
    }
    const map = headerlessMap(table[0], options);
    if (map) return rowsFromMapped(table, 0, map, options);
    return [];
  }
  function looksBankCSV(text) {
    return parseBankCSV(text, { dayFirst: true, fallbackDate: '2026-01-01' }).length > 0;
  }

  function csvMoneyRows(rows, opts) {
    const options = opts || {};
    return (rows || []).map(r => {
      const headers = Object.keys(r || {});
      const values = headers.map(h => r[h]);
      const map = mapBankHeaders(headers);
      let amount = NaN;
      if (map.amount >= 0 || map.debit >= 0 || map.credit >= 0) amount = cellAmount(values, map);
      else amount = parseMoneyAmount(pick(r, 'amount', 'value', 'debit', 'credit'));
      const dateRaw = map.date >= 0 ? values[map.date] : pick(r, 'date');
      const date = parseImportDate(dateRaw, options) || options.fallbackDate || '';
      const desc = (map.merchant >= 0 || map.desc >= 0) ? cellDesc(values, map) : (pick(r, 'desc', 'narrative', 'detail', 'payee', 'merchant', 'name') || 'Imported');
      return { amount, desc, date };
    }).filter(r => isFinite(r.amount));
  }
  function csvContactRows(rows) {
    return (rows || []).map(r => ({
      name: r.name || pick(r, 'name'),
      phone: pick(r, 'phone', 'mobile', 'tel'),
      email: pick(r, 'mail')
    }));
  }

  function titleFromName(name) {
    const base = String(name || '').split(/[\\/]/).pop() || 'Note';
    return base.replace(/\.[^.]+$/, '') || 'Note';
  }
  function looksChecklist(text) {
    const lines = String(text || '').split(/\r?\n/).map(l => l.trim()).filter(l => l && !/^#{1,6}\s/.test(l));
    if (!lines.length) return false;
    const items = lines.filter(l => /^(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?.+/.test(l));
    return items.length >= Math.max(1, Math.ceil(lines.length * 0.6));
  }
  function parseNotesFile(name, text) {
    const body = String(text || '');
    if (looksChecklist(body)) {
      const tasks = [];
      body.split(/\r?\n/).forEach(line => {
        const t = line.trim();
        if (!t || /^#{1,6}\s/.test(t)) return;
        const m = t.match(/^(?:[-*+]|\d+[.)])\s+(?:\[([ xX])\]\s+)?(.+)$/);
        if (m) tasks.push({ title: m[2].trim(), done: String(m[1] || '').toLowerCase() === 'x' });
      });
      return { kind: 'tasks', tasks, notes: [] };
    }
    const trimmed = body.trim();
    if (!trimmed) return { kind: 'notes', tasks: [], notes: [] };
    return { kind: 'notes', tasks: [], notes: [{ title: titleFromName(name), body: trimmed }] };
  }
  function looksNotesFile(name, text) {
    const n = String(name || '').toLowerCase();
    if (n.endsWith('.md') || n.endsWith('.markdown')) return true;
    if (n.endsWith('.txt') && !looksBankCSV(text)) {
      const rows = parseCSV(text);
      if (rows.length && (looksMoney(rows) || looksContact(rows))) return false;
      return true;
    }
    return false;
  }

  const BACKUP_FORMAT = 'lifehub-backup';
  const BACKUP_VERSION = 1;
  function packBackup(state, meta) {
    const data = Object.assign({}, state || {});
    delete data.auth;
    return {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      appVersion: (meta && meta.appVersion) || '',
      exportedAt: (meta && meta.exportedAt) || new Date().toISOString(),
      data
    };
  }
  function validateBackup(input) {
    let obj = input;
    if (typeof input === 'string') {
      try { obj = JSON.parse(input); } catch (e) { return { ok: false, error: 'invalid' }; }
    }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, error: 'invalid' };
    if (obj.format === BACKUP_FORMAT) {
      const ver = Number(obj.version);
      if (!Number.isFinite(ver) || ver < 1) return { ok: false, error: 'version' };
      if (ver > BACKUP_VERSION) return { ok: false, error: 'unsupported' };
      if (!obj.data || typeof obj.data !== 'object' || !obj.data.profile) return { ok: false, error: 'invalid' };
      return { ok: true, versioned: true, version: ver, data: obj.data };
    }
    if (obj.format) return { ok: false, error: 'invalid' };
    if (obj.profile) return { ok: true, versioned: false, version: 0, data: obj };
    return { ok: false, error: 'invalid' };
  }
  function mergeRowsById(existing, incoming) {
    const left = Array.isArray(existing) ? existing.slice() : [];
    const seen = new Set(left.map(row => row && row.id).filter(Boolean));
    for (const row of (Array.isArray(incoming) ? incoming : [])) {
      if (row && row.id) {
        if (seen.has(row.id)) continue;
        seen.add(row.id);
      } else if (left.some(item => JSON.stringify(item) === JSON.stringify(row))) continue;
      left.push(row);
    }
    return left;
  }
  function mergeBackupData(current, incoming) {
    const out = Object.assign({}, current || {});
    const src = incoming || {};
    Object.keys(src).forEach(key => {
      if (key === 'auth' || key === 'profile') return;
      if (Array.isArray(src[key])) out[key] = mergeRowsById(out[key], src[key]);
      else if (src[key] && typeof src[key] === 'object') {
        const nested = Object.assign({}, (out[key] && typeof out[key] === 'object' && !Array.isArray(out[key])) ? out[key] : {});
        Object.keys(src[key]).forEach(nk => {
          if (Array.isArray(src[key][nk])) nested[nk] = mergeRowsById(nested[nk], src[key][nk]);
          else if (nested[nk] == null) nested[nk] = src[key][nk];
        });
        out[key] = nested;
      } else if (out[key] == null) out[key] = src[key];
    });
    if (!out.profile && src.profile) out.profile = src.profile;
    return out;
  }

  function importKind(name, text) {
    const n = String(name || '').toLowerCase();
    const txt = String(text || '');
    if (/\.(png|jpe?g|gif|webp|heic|pdf|docx?|rtf)$/i.test(n)) return 'doc';
    if (n.endsWith('.ics') || /BEGIN:VEVENT/i.test(txt) || /BEGIN:VCALENDAR/i.test(txt)) return 'ics';
    if (n.endsWith('.vcf') || /BEGIN:VCARD/i.test(txt)) return 'vcf';
    if (n.endsWith('.ofx') || n.endsWith('.qfx') || /<OFX>/i.test(txt)) return 'ofx';
    if (n.endsWith('.qif') || txt.includes('\n^') || txt.trim().startsWith('!Type')) return 'qif';
    if (n.endsWith('.json') || /^\s*\{/.test(txt)) {
      const checked = validateBackup(txt);
      if (checked.ok) return 'backup';
    }
    if (looksBankCSV(txt)) return 'csv';
    if (n.endsWith('.csv')) return 'csv';
    if (looksNotesFile(n, txt) || n.endsWith('.md') || n.endsWith('.markdown')) return 'notes';
    if (n.endsWith('.txt')) {
      const rows = parseCSV(txt);
      if (rows.length && (looksMoney(rows) || looksContact(rows))) return 'csv';
      return 'notes';
    }
    return 'doc';
  }

  const DOC_EXT = /\.(png|jpe?g|gif|webp|heic|pdf|docx?|rtf|xlsx?|pptx?)$/i;
  const IMPORT_EXT = /\.(ics|vcf|csv|qif|ofx|qfx|json|txt|md|markdown)$/i;
  function looksSharedImportText(text) {
    const s = String(text || '');
    if (/BEGIN:VCALENDAR/i.test(s) || /BEGIN:VEVENT/i.test(s)) return 'ics';
    if (/BEGIN:VCARD/i.test(s)) return 'vcf';
    return '';
  }
  function isDocumentIncoming(file) {
    const name = String((file && file.name) || '');
    const type = String((file && file.type) || '').toLowerCase();
    if (DOC_EXT.test(name)) return true;
    if (type.startsWith('image/') || type === 'application/pdf' || type === 'application/rtf') return true;
    if (/officedocument|msword|ms-excel|ms-powerpoint|application\/vnd\.ms-/.test(type)) return true;
    return false;
  }
  function isImportableIncoming(file) {
    if (!file || isDocumentIncoming(file)) return false;
    const name = String(file.name || '');
    const type = String(file.type || '').toLowerCase();
    const text = file.text != null ? String(file.text) : '';
    if (text) {
      const kind = importKind(name, text);
      if (kind && kind !== 'doc') return true;
      if (looksSharedImportText(text)) return true;
    }
    if (IMPORT_EXT.test(name)) return true;
    if (/calendar|vcard|csv|qif|ofx|qfx|json|markdown/.test(type) || type === 'text/plain') return true;
    return false;
  }
  function classifyIncomingFiles(files, shared) {
    const importable = [];
    const documents = [];
    for (const file of (Array.isArray(files) ? files : [])) {
      if (!file) continue;
      if (isImportableIncoming(file)) importable.push(file);
      else documents.push(file);
    }
    const payload = shared && typeof shared === 'object' ? shared : (typeof shared === 'string' ? { text: shared } : {});
    const blob = [payload.title, payload.text, payload.url, payload.extra].filter(Boolean).join('\n');
    const sharedKind = looksSharedImportText(blob);
    if (sharedKind) {
      const already = importable.some(file => {
        const n = String((file && file.name) || '').toLowerCase();
        const kind = looksSharedImportText(file && file.text);
        if (sharedKind === 'ics') return n.endsWith('.ics') || kind === 'ics';
        return n.endsWith('.vcf') || kind === 'vcf';
      });
      if (!already) {
        importable.push({
          name: sharedKind === 'ics' ? 'shared.ics' : 'shared.vcf',
          type: sharedKind === 'ics' ? 'text/calendar' : 'text/vcard',
          text: String(payload.text || blob),
          shared: true
        });
      }
    }
    const mixed = importable.length > 0 && documents.length > 0;
    let destination = 'none';
    if (importable.length) destination = 'import';
    else if (documents.length) destination = 'documents';
    return { importable, documents, sharedKind, mixed, destination };
  }

  function eventKey(event) {
    const start = String((event && event.start) || '');
    const date = start.slice(0, 10);
    const time = (start.slice(11, 16) || '00:00');
    return normalizeText(event && event.title) + '|' + date + '|' + time;
  }
  function txKey(tx, accountId) {
    const id = accountId || (tx && tx.accountId) || '';
    return id + '|' + String((tx && tx.date) || '') + '|' + moneyKey(tx && tx.amount) + '|' + normalizeText(tx && (tx.desc || tx.description));
  }
  function phonesMatch(a, b) {
    const da = normalizePhone(a), db = normalizePhone(b);
    if (!da || !db) return false;
    if (da === db) return true;
    const sa = da.replace(/^0+/, ''), sb = db.replace(/^0+/, '');
    if (sa.length >= 8 && sb.length >= 8 && (sa === sb || sa.endsWith(sb) || sb.endsWith(sa))) return true;
    return false;
  }
  function sameContact(a, b) {
    if (normalizeText(a && a.name) !== normalizeText(b && b.name)) return false;
    if (phonesMatch(a && a.phone, b && b.phone)) return true;
    const ea = normalizeEmail(a && a.email), eb = normalizeEmail(b && b.email);
    if (ea && eb && ea === eb) return true;
    if (!normalizePhone(a && a.phone) && !normalizePhone(b && b.phone) && !ea && !eb) return true;
    return false;
  }

  function dedupeEvents(existing, incoming) {
    const seen = new Set((existing || []).map(eventKey));
    const added = [];
    let skipped = 0;
    for (const row of incoming || []) {
      const key = eventKey(row);
      if (seen.has(key)) { skipped++; continue; }
      seen.add(key);
      added.push(row);
    }
    return { added, skipped };
  }
  function dedupeTransactions(existing, incoming, accountId) {
    const seen = new Set((existing || []).map(tx => txKey(tx, tx.accountId)));
    const added = [];
    let skipped = 0;
    for (const row of incoming || []) {
      const key = txKey(row, accountId);
      if (seen.has(key)) { skipped++; continue; }
      seen.add(key);
      added.push(row);
    }
    return { added, skipped };
  }
  function dedupeContacts(existing, incoming) {
    const kept = (existing || []).slice();
    const added = [];
    let skipped = 0;
    for (const row of incoming || []) {
      if (!row || !(row.name || row.phone)) { skipped++; continue; }
      if (kept.some(c => sameContact(c, row))) { skipped++; continue; }
      kept.push(row);
      added.push(row);
    }
    return { added, skipped };
  }
  function taskKey(task) { return normalizeText(task && (task.title || task.text)); }
  function noteKey(note) { return normalizeText(note && note.title) + '|' + normalizeText(note && note.body); }
  function dedupeTasks(existing, incoming) {
    const seen = new Set((existing || []).map(taskKey).filter(Boolean));
    const added = [];
    let skipped = 0;
    for (const row of incoming || []) {
      const key = taskKey(row);
      if (!key || seen.has(key)) { skipped++; continue; }
      seen.add(key);
      added.push(row);
    }
    return { added, skipped };
  }
  function dedupeNotes(existing, incoming) {
    const seen = new Set((existing || []).map(noteKey));
    const added = [];
    let skipped = 0;
    for (const row of incoming || []) {
      if (!row || !(row.title || row.body)) { skipped++; continue; }
      const key = noteKey(row);
      if (seen.has(key)) { skipped++; continue; }
      seen.add(key);
      added.push(row);
    }
    return { added, skipped };
  }

  return {
    normalizeText, normalizePhone, normalizeEmail, moneyKey, dayFirstFromLocale,
    parseQifDate, parseImportDate, parseICS, parseVCard, parseOFX, parseQIF, parseCSV,
    parseMoneyAmount, parseBankCSV, looksBankCSV,
    pick, looksMoney, looksContact, csvMoneyRows, csvContactRows, importKind,
    looksSharedImportText, classifyIncomingFiles,
    parseNotesFile, looksChecklist, packBackup, validateBackup, mergeBackupData,
    eventKey, txKey, phonesMatch, sameContact, dedupeEvents, dedupeTransactions, dedupeContacts,
    dedupeTasks, dedupeNotes, BACKUP_FORMAT, BACKUP_VERSION
  };
});

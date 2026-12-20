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
    return Time.parseIcsEvents(text, zone).map(e => ({
      title: e.title || '',
      start: e.start,
      end: e.end,
      allDay: !!e.allDay,
      loc: e.loc || ''
    }));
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

  function parseCSV(text) {
    const rows = []; let row = [], f = '', q = false;
    const t = String(text || '');
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true;
      else if (c === ',') { row.push(f); f = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
      else f += c;
    }
    if (f || row.length) { row.push(f); rows.push(row); }
    const hdr = (rows.shift() || []).map(h => h.trim().toLowerCase().replace(/^\ufeff/, ''));
    return rows.filter(r => r.some(x => String(x).trim())).map(r => Object.fromEntries(hdr.map((h, i) => [h, (r[i] || '').trim()])));
  }

  function pick(o, ...keys) {
    for (const k of Object.keys(o || {})) {
      if (keys.some(x => k.includes(x)) && o[k]) return o[k];
    }
    return '';
  }
  function looksMoney(rows) { return Object.keys((rows && rows[0]) || {}).some(k => /amount|debit|credit|value/i.test(k)); }
  function looksContact(rows) { return Object.keys((rows && rows[0]) || {}).some(k => /phone|email|name|tel/i.test(k)); }

  function csvMoneyRows(rows, opts) {
    const options = opts || {};
    return (rows || []).map(r => {
      const amount = parseFloat(String(pick(r, 'amount', 'value', 'debit', 'credit')).replace(/[^\d.-]/g, ''));
      const date = parseImportDate(pick(r, 'date'), options) || options.fallbackDate || '';
      return { amount, desc: pick(r, 'desc', 'narrative', 'detail', 'payee', 'name') || 'Imported', date };
    }).filter(r => isFinite(r.amount));
  }
  function csvContactRows(rows) {
    return (rows || []).map(r => ({
      name: r.name || pick(r, 'name'),
      phone: pick(r, 'phone', 'mobile', 'tel'),
      email: pick(r, 'mail')
    }));
  }

  function importKind(name, text) {
    const n = String(name || '').toLowerCase();
    const txt = String(text || '');
    if (/\.(png|jpe?g|gif|webp|heic|pdf|docx?|rtf)$/i.test(n)) return 'doc';
    if (n.endsWith('.ics') || /BEGIN:VEVENT/i.test(txt) || /BEGIN:VCALENDAR/i.test(txt)) return 'ics';
    if (n.endsWith('.vcf') || /BEGIN:VCARD/i.test(txt)) return 'vcf';
    if (n.endsWith('.ofx') || n.endsWith('.qfx') || /<OFX>/i.test(txt)) return 'ofx';
    if (n.endsWith('.qif') || txt.includes('\n^') || txt.trim().startsWith('!Type')) return 'qif';
    if (n.endsWith('.csv') || n.endsWith('.txt')) return 'csv';
    return 'doc';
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

  return {
    normalizeText, normalizePhone, normalizeEmail, moneyKey, dayFirstFromLocale,
    parseQifDate, parseImportDate, parseICS, parseVCard, parseOFX, parseQIF, parseCSV,
    pick, looksMoney, looksContact, csvMoneyRows, csvContactRows, importKind,
    eventKey, txKey, phonesMatch, sameContact, dedupeEvents, dedupeTransactions, dedupeContacts
  };
});

/* Civil dates and wall-clock times in any IANA zone. No DOM. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.LifeHubTime = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null), function () {
  'use strict';

  const formatters = new Map();

  function deviceZone() {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; }
    catch (e) { return 'UTC'; }
  }
  function formatter(zone) {
    let fmt = formatters.get(zone);
    if (!fmt) {
      fmt = new Intl.DateTimeFormat('en-US', {
        timeZone: zone, hourCycle: 'h23',
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit'
      });
      formatters.set(zone, fmt);
    }
    return fmt;
  }
  function validZone(zone) {
    if (!zone || typeof zone !== 'string') return false;
    try { formatter(zone); return true; }
    catch (e) { return false; }
  }
  function pad(n) { return String(n).padStart(2, '0'); }
  function parts(date, zone) {
    const d = date instanceof Date ? date : new Date(date);
    const tz = validZone(zone) ? zone : 'UTC';
    const o = {};
    for (const p of formatter(tz).formatToParts(d)) if (p.type !== 'literal') o[p.type] = p.value;
    let hour = Number(o.hour);
    if (hour === 24) hour = 0;
    const year = Number(o.year), month = Number(o.month), day = Number(o.day);
    return {
      year, month, day, hour, minute: Number(o.minute), second: Number(o.second),
      iso: year + '-' + pad(month) + '-' + pad(day),
      hh: pad(hour),
      mm: pad(o.minute)
    };
  }
  function dayISO(date, zone) { return parts(date, zone).iso; }
  function addDays(iso, n) {
    const [y, m, d] = String(iso || '').split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + n));
    return dt.getUTCFullYear() + '-' + pad(dt.getUTCMonth() + 1) + '-' + pad(dt.getUTCDate());
  }
  function offsetMs(zone, utcMs) {
    const p = parts(new Date(utcMs), zone);
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - utcMs;
  }
  function splitStamp(stamp) {
    const m = String(stamp || '').match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2}))?)?$/);
    if (!m) return null;
    return { y: +m[1], mo: +m[2], d: +m[3], hh: +(m[4] || 0), mm: +(m[5] || 0), ss: +(m[6] || 0), iso: m[1] + '-' + m[2] + '-' + m[3] };
  }
  function sameWall(utcMs, bits, zone) {
    const p = parts(new Date(utcMs), zone);
    return p.iso === bits.iso && p.hour === bits.hh && p.minute === bits.mm && p.second === bits.ss;
  }
  /* Wall clock in `zone` to UTC milliseconds. DST folds keep the earlier instant.
     A missing civil time (spring forward) lands on the first real minute after the gap. */
  function wallToUtc(stamp, zone) {
    const bits = splitStamp(stamp);
    if (!bits) return NaN;
    const z = validZone(zone) ? zone : 'UTC';
    const localAsUtc = Date.UTC(bits.y, bits.mo - 1, bits.d, bits.hh, bits.mm, bits.ss);
    const off0 = offsetMs(z, localAsUtc);
    let utc = localAsUtc - off0;
    const off1 = offsetMs(z, utc);
    if (off1 !== off0) utc = localAsUtc - off1;
    const off2 = offsetMs(z, utc);
    if (off2 === off1 && sameWall(utc, bits, z) && offsetMs(z, utc - 7200000) === off1 && offsetMs(z, utc + 7200000) === off1) return utc;
    const offs = new Set([off0, off1, off2]);
    for (const dm of [-180, -120, -90, -60, -30, 30, 60, 90, 120, 180]) offs.add(offsetMs(z, utc + dm * 60000));
    const hits = [];
    offs.forEach(off => {
      const cand = localAsUtc - off;
      if (sameWall(cand, bits, z)) hits.push(cand);
    });
    if (hits.length) return Math.min.apply(null, hits);
    const target = bits.hh * 60 + bits.mm;
    for (let dm = -180; dm <= 180; dm++) {
      const cand = utc + dm * 60000;
      const p = parts(new Date(cand), z);
      if (p.iso === bits.iso && (p.hour * 60 + p.minute) >= target) return cand - p.second * 1000;
    }
    return utc;
  }
  function reminderUtc(stamp, minutesBefore, zone) {
    const mins = Number(minutesBefore);
    if (Number.isNaN(mins)) return NaN;
    return wallToUtc(stamp, zone) - mins * 60000;
  }
  function span(date, start, end) {
    const endDate = end <= start ? addDays(date, 1) : date;
    return { start: date + 'T' + start, end: endDate + 'T' + end };
  }
  function makeTimed(date, start, end, reminderMin, zone) {
    const sp = span(date, start, end);
    return { start: sp.start, end: sp.end, allDay: false, reminderUtc: reminderUtc(sp.start, reminderMin, zone) };
  }
  /* Keep the written calendar date. A UTC round-trip shifts evenings and early mornings. */
  function calendarDate(value, zone) {
    const s = String(value ?? '').trim();
    const pref = s.match(/^(\d{4}-\d{2}-\d{2})\b/);
    if (pref) return pref[1];
    const dt = value instanceof Date ? value : new Date(s);
    if (!s || Number.isNaN(dt.getTime())) return '';
    return dayISO(dt, zone);
  }
  function readIcsStamp(raw, zone) {
    const text = String(raw || '').trim();
    const m = text.match(/(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?)?/);
    if (!m) return null;
    const date = m[1] + '-' + m[2] + '-' + m[3];
    if (!m[4]) return { date, time: '00:00', allDay: true };
    const rest = text.slice((m.index || 0) + m[0].length);
    const off = rest.match(/^([+-])(\d{2}):?(\d{2})/);
    if (/^z/i.test(rest) || off) {
      let utc = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0));
      if (off) utc -= (off[1] === '-' ? -1 : 1) * ((+off[2]) * 60 + (+off[3])) * 60000;
      const p = parts(new Date(utc), zone);
      return { date: p.iso, time: p.hh + ':' + p.mm, allDay: false };
    }
    return { date, time: m[4] + ':' + m[5], allDay: false };
  }
  function plusMinutes(hm, mins) {
    const bits = String(hm || '').split(':').map(Number);
    const t = Math.min(bits[0] * 60 + (bits[1] || 0) + mins, 23 * 60 + 59);
    return pad(Math.floor(t / 60)) + ':' + pad(t % 60);
  }
  function unfoldIcs(text) {
    return String(text || '').replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '');
  }
  function unescapeIcs(value) {
    return String(value || '').replace(/\\([\\;,nN])/g, (_, ch) => (ch === 'n' || ch === 'N') ? '\n' : ch);
  }
  function icsProp(lines, name) {
    const key = String(name || '').toUpperCase();
    const ln = (lines || []).find(l => {
      const u = String(l || '').toUpperCase();
      return u.startsWith(key + ':') || u.startsWith(key + ';');
    });
    if (!ln) return '';
    const i = ln.indexOf(':');
    return i < 0 ? '' : unescapeIcs(ln.slice(i + 1).trim());
  }
  function parseIcsRrule(raw) {
    const text = String(raw || '').trim();
    if (!text) return null;
    const parts = {};
    text.split(';').forEach(bit => {
      const i = bit.indexOf('=');
      if (i < 0) return;
      parts[bit.slice(0, i).trim().toUpperCase()] = bit.slice(i + 1).trim();
    });
    const freq = String(parts.FREQ || '').toUpperCase();
    const interval = Number(parts.INTERVAL || 1) || 1;
    const days = String(parts.BYDAY || '').toUpperCase().split(',').map(d => d.replace(/^[+-]?\d+/, '').trim()).filter(Boolean);
    const weekdays = days.length === 5 && ['MO', 'TU', 'WE', 'TH', 'FR'].every(d => days.indexOf(d) >= 0);
    let repeat = '';
    if (freq === 'DAILY') repeat = 'daily';
    else if (freq === 'WEEKLY' && weekdays) repeat = 'weekdays';
    else if (freq === 'WEEKLY' && interval === 2) repeat = 'fortnightly';
    else if (freq === 'WEEKLY') repeat = 'weekly';
    else if (freq === 'MONTHLY') repeat = 'monthly';
    else if (freq === 'YEARLY') repeat = 'yearly';
    if (!repeat) return null;
    const out = { repeat };
    const count = Number(parts.COUNT);
    if (Number.isFinite(count) && count >= 1) out.count = count;
    const until = String(parts.UNTIL || '').match(/(\d{4})(\d{2})(\d{2})/);
    if (until) out.until = until[1] + '-' + until[2] + '-' + until[3];
    return out;
  }
  function parseIcsEvents(text, zone) {
    const out = [];
    const z = validZone(zone) ? zone : 'UTC';
    unfoldIcs(text).split(/BEGIN:VEVENT/i).slice(1).forEach(block => {
      const lines = block.split(/END:VEVENT/i)[0].split(/\r?\n/);
      const val = k => icsProp(lines, k);
      const a = readIcsStamp(val('DTSTART'), z);
      if (!a) return;
      const b = val('DTEND') ? readIcsStamp(val('DTEND'), z) : null;
      let start, end, allDay;
      if (a.allDay) {
        allDay = true;
        start = a.date + 'T00:00';
        end = (b && b.allDay ? b.date : addDays(a.date, 1)) + 'T00:00';
        if (end <= start) end = addDays(a.date, 1) + 'T00:00';
      } else {
        allDay = false;
        start = a.date + 'T' + a.time;
        end = b && !b.allDay ? b.date + 'T' + b.time : span(a.date, a.time, plusMinutes(a.time, 60)).end;
        if (end <= start) end = addDays(a.date, 1) + 'T' + (b && b.time ? b.time : a.time);
      }
      const row = { title: val('SUMMARY') || '', start, end, allDay, loc: val('LOCATION'), notes: val('DESCRIPTION') };
      const rule = parseIcsRrule(val('RRULE'));
      if (rule) {
        row.repeat = rule.repeat;
        if (rule.until) row.until = rule.until;
        if (rule.count) row.count = rule.count;
      }
      out.push(row);
    });
    return out;
  }
  /* 'update' and 'same' follow the device. 'keep' and 'none' leave the saved zone. */
  function nextHomeZone(current, device, action) {
    const dev = validZone(device) ? device : (validZone(current) ? current : 'UTC');
    if (action === 'update' || action === 'same') return dev;
    return validZone(current) ? current : dev;
  }
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function shortMonth(p, locale) {
    try {
      const bits = new Intl.DateTimeFormat(locale || 'en', { month: 'short', timeZone: 'UTC' }).formatToParts(new Date(Date.UTC(p.year, p.month - 1, p.day)));
      const hit = bits.find(x => x.type === 'month');
      if (hit && hit.value) return hit.value.replace(/\.$/, '');
    } catch (e) {}
    return MONTHS[p.month - 1];
  }
  /* date style: auto (locale order), dmon (17 Dec 2026), dmy, mdy, iso. */
  function formatDate(date, zone, style, locale) {
    const d = date instanceof Date ? date : new Date(date);
    const z = validZone(zone) ? zone : 'UTC';
    const p = parts(d, z);
    const st = style || 'auto';
    if (st === 'dmy') return p.day + '/' + p.month + '/' + p.year;
    if (st === 'mdy') return p.month + '/' + p.day + '/' + p.year;
    if (st === 'iso') return p.iso;
    if (st === 'dmon') return p.day + ' ' + shortMonth(p, locale) + ' ' + p.year;
    try {
      return new Intl.DateTimeFormat(locale || undefined, { day: 'numeric', month: 'short', year: 'numeric', timeZone: z }).format(d);
    } catch (e) {
      return p.day + ' ' + MONTHS[p.month - 1] + ' ' + p.year;
    }
  }
  /* hour: '' follows the locale. 'h12' and 'h23' (or 'h24') are explicit. */
  function formatTime(date, zone, hourCycle, locale) {
    const d = date instanceof Date ? date : new Date(date);
    const z = validZone(zone) ? zone : 'UTC';
    const opt = { hour: 'numeric', minute: '2-digit', timeZone: z };
    if (hourCycle === 'h12' || hourCycle === 'h23') opt.hourCycle = hourCycle;
    else if (hourCycle === 'h24') opt.hourCycle = 'h23';
    try { return new Intl.DateTimeFormat(locale || undefined, opt).format(d); }
    catch (e) { const p = parts(d, z); return p.hh + ':' + p.mm; }
  }
  function clockText(date, zone, opts) {
    const o = opts || {};
    const z = validZone(zone) ? zone : 'UTC';
    const d = date instanceof Date ? date : new Date(date);
    return { time: formatTime(d, z, o.hour, o.locale), day: formatDate(d, z, o.date, o.locale), zone: z };
  }
  /* LifeHub emergency regions that follow a device zone. Empty means no region switch. */
  function regionForZone(z) {
    if (typeof z !== 'string' || !z) return '';
    if (/^Australia\//.test(z)) return 'AU';
    if (z === 'Pacific/Auckland' || z === 'Pacific/Chatham') return 'NZ';
    if (z === 'Europe/London' || z === 'Europe/Belfast') return 'UK';
    if (z === 'Pacific/Honolulu' || /^America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Detroit|Boise|Indiana|Kentucky|North_Dakota|Adak|Nome|Sitka|Juneau|Yakutat|Metlakatla)/.test(z)) return 'US';
    if (/^Europe\/(Paris|Berlin|Rome|Madrid|Amsterdam|Brussels|Vienna|Dublin|Lisbon|Helsinki|Stockholm|Copenhagen|Warsaw|Prague|Athens|Budapest|Bucharest|Sofia|Zagreb|Ljubljana|Bratislava|Vilnius|Riga|Tallinn|Luxembourg)$/.test(z)) return 'EU';
    return '';
  }
  /* A Settings or Emergency pick follows the device only when it matches that zone's region. */
  function regionFollowsDevice(device, chosen) {
    const mapped = regionForZone(device);
    if (!mapped || !chosen) return true;
    return chosen === mapped;
  }
  /* Apply a device-zone change the way Update used to, with no prompt.
     Keep (keptZones) leaves the saved zone and region alone.
     regionFollow === false keeps an explicit region and still moves the home zone.
     Currency and locale are not part of this result. */
  function applyDeviceZone(state, device) {
    const src = state || {};
    const kept = Array.isArray(src.keptZones) ? src.keptZones.filter(validZone) : [];
    const home = validZone(src.homeZone) ? src.homeZone : '';
    const region = typeof src.region === 'string' ? src.region : '';
    const follow = src.regionFollow !== false;
    const seen = typeof src.seenZone === 'string' ? src.seenZone : '';
    const decision = zoneChange(home, device, kept);
    if (!decision.prompt) {
      return {
        homeZone: home, region, seenZone: seen, keptZones: kept, regionFollow: follow,
        changed: false, regionChanged: false, prompt: false
      };
    }
    const nextHome = nextHomeZone(home, device, 'update');
    const mapped = regionForZone(device);
    const nextRegion = (follow && mapped && mapped !== region) ? mapped : region;
    const regionChanged = nextRegion !== region;
    return {
      homeZone: nextHome,
      region: nextRegion,
      seenZone: validZone(device) ? device : seen,
      keptZones: kept.filter(x => x !== device),
      regionFollow: regionChanged ? true : follow,
      changed: true,
      regionChanged,
      prompt: false
    };
  }
  /* Ask only when the device zone differs from the saved home zone and Keep was not chosen for it. */
  function zoneChange(saved, device, kept) {
    const dev = validZone(device) ? device : '';
    const home = validZone(saved) ? saved : '';
    const list = Array.isArray(kept) ? kept.filter(validZone) : [];
    if (!dev || !home || dev === home || list.indexOf(dev) !== -1) return { prompt: false, zone: dev, saved: home };
    return { prompt: true, zone: dev, saved: home };
  }
  function rememberKeep(kept, zone) {
    const list = Array.isArray(kept) ? kept.filter(validZone) : [];
    if (validZone(zone) && list.indexOf(zone) < 0) list.push(zone);
    return list;
  }

  return {
    deviceZone, validZone, parts, dayISO, addDays, wallToUtc, reminderUtc, span, makeTimed,
    calendarDate, readIcsStamp, parseIcsEvents, parseIcsRrule, nextHomeZone, formatDate, formatTime, clockText,
    zoneChange, rememberKeep, regionForZone, regionFollowsDevice, applyDeviceZone
  };
});

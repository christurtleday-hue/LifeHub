import assert from 'assert';
import fs from 'fs';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const Time = require('../time-core.js');
const here = fileURLToPath(import.meta.url);

const ZONES = ['Australia/Hobart', 'America/New_York', 'Asia/Kolkata'];
const MORNING = new Date('2026-12-15T21:00:00Z');
const EVENING = new Date('2026-12-17T01:30:00Z');

assert.equal(Time.dayISO(MORNING, 'Australia/Hobart'), '2026-12-16');
assert.equal(Time.dayISO(MORNING, 'America/New_York'), '2026-12-15');
assert.equal(Time.dayISO(MORNING, 'Asia/Kolkata'), '2026-12-16');
assert.equal(Time.dayISO(MORNING, 'UTC'), '2026-12-15');
assert.equal(Time.dayISO(EVENING, 'America/New_York'), '2026-12-16');
assert.equal(Time.dayISO(EVENING, 'UTC'), '2026-12-17');
assert.equal(Time.dayISO(EVENING, 'Asia/Kolkata'), '2026-12-17');

assert.equal(Time.calendarDate('2026-12-16', 'America/New_York'), '2026-12-16');
assert.equal(Time.calendarDate('2026-12-16T22:00:00', 'America/New_York'), '2026-12-16');
assert.equal(Time.calendarDate('', 'America/New_York'), '');

function oldHobart(stamp) {
  const [ds, ts] = stamp.split('T');
  const [y, m, d] = ds.split('-').map(Number);
  const [hh, mm] = ts.split(':').map(Number);
  for (const off of [11, 10, 12]) {
    const utc = Date.UTC(y, m - 1, d, hh - off, mm);
    const p = Time.parts(new Date(utc), 'Australia/Hobart');
    if (p.iso === ds && p.hour === hh && p.minute === mm) return utc;
  }
  return Date.UTC(y, m - 1, d, hh - 11, mm);
}
let compared = 0;
for (let month = 0; month < 12; month++) {
  const days = new Date(Date.UTC(2026, month + 1, 0)).getUTCDate();
  for (let day = 1; day <= days; day++) {
    for (let hour = 0; hour < 24; hour++) {
      const stamp = `2026-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:30`;
      const next = Time.wallToUtc(stamp, 'Australia/Hobart');
      const back = Time.parts(new Date(next), 'Australia/Hobart');
      const exists = back.iso + 'T' + back.hh + ':' + back.mm === stamp;
      if (exists) assert.equal(next, oldHobart(stamp), stamp);
      else assert.equal(stamp, '2026-10-04T02:30');
      compared++;
    }
  }
}
assert.equal(compared, 365 * 24);
assert.equal(new Date(Time.wallToUtc('2026-10-04T02:30', 'Australia/Hobart')).toISOString(), '2026-10-03T16:00:00.000Z');
assert.equal(Time.parts(new Date(Time.wallToUtc('2026-04-05T02:30', 'Australia/Hobart')), 'Australia/Hobart').iso, '2026-04-05');

const made = {
  'Australia/Hobart': ['2026-12-15T22:00:00.000Z', '2026-12-15T21:30:00.000Z'],
  'America/New_York': ['2026-12-16T14:00:00.000Z', '2026-12-16T13:30:00.000Z'],
  'Asia/Kolkata': ['2026-12-16T03:30:00.000Z', '2026-12-16T03:00:00.000Z']
};
for (const zone of ZONES) {
  const ev = Time.makeTimed('2026-12-16', '09:00', '10:00', 30, zone);
  assert.equal(ev.start, '2026-12-16T09:00');
  assert.equal(ev.end, '2026-12-16T10:00');
  assert.equal(new Date(Time.wallToUtc(ev.start, zone)).toISOString(), made[zone][0], zone + ' start');
  assert.equal(new Date(ev.reminderUtc).toISOString(), made[zone][1], zone + ' reminder');
  const night = Time.makeTimed('2026-07-15', '22:00', '06:00', 60, zone);
  assert.equal(night.end, '2026-07-16T06:00');
  assert.equal(new Date(night.reminderUtc).toISOString(), new Date(Time.wallToUtc(night.start, zone) - 3600000).toISOString());
}

assert.equal(new Date(Time.wallToUtc('2026-07-15T09:00', 'Australia/Hobart')).toISOString(), '2026-07-14T23:00:00.000Z');
assert.equal(new Date(Time.wallToUtc('2026-01-15T09:00', 'Australia/Hobart')).toISOString(), '2026-01-14T22:00:00.000Z');
assert.equal(new Date(Time.wallToUtc('2026-07-15T09:00', 'America/New_York')).toISOString(), '2026-07-15T13:00:00.000Z');
assert.equal(new Date(Time.wallToUtc('2026-01-15T09:00', 'America/New_York')).toISOString(), '2026-01-15T14:00:00.000Z');
assert.equal(new Date(Time.wallToUtc('2026-07-15T09:00', 'Asia/Kolkata')).toISOString(), '2026-07-15T03:30:00.000Z');
assert.equal(new Date(Time.wallToUtc('2026-01-15T09:00', 'Australia/Adelaide')).toISOString(), '2026-01-14T22:30:00.000Z');

const ics = [
  'BEGIN:VCALENDAR',
  'BEGIN:VEVENT',
  'DTSTART:20261216T220000Z',
  'DTEND:20261216T230000Z',
  'SUMMARY:Standup',
  'END:VEVENT',
  'END:VCALENDAR'
].join('\n');
const imported = {
  'Australia/Hobart': ['2026-12-17T09:00', '2026-12-17T10:00'],
  'America/New_York': ['2026-12-16T17:00', '2026-12-16T18:00'],
  'Asia/Kolkata': ['2026-12-17T03:30', '2026-12-17T04:30']
};
for (const zone of ZONES) {
  const rows = Time.parseIcsEvents(ics, zone);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].title, 'Standup');
  assert.equal(rows[0].start, imported[zone][0], zone);
  assert.equal(rows[0].end, imported[zone][1], zone);
  assert.equal(new Date(Time.reminderUtc(rows[0].start, 30, zone)).toISOString(), new Date(Time.wallToUtc(rows[0].start, zone) - 1800000).toISOString());
}
const floating = Time.parseIcsEvents('BEGIN:VEVENT\nDTSTART:20261216T090000\nDTEND:20261216T100000\nSUMMARY:Local\nEND:VEVENT', 'Asia/Kolkata');
assert.equal(floating[0].start, '2026-12-16T09:00');
const shifted = Time.parseIcsEvents('BEGIN:VEVENT\nDTSTART:20261216T090000-0500\nSUMMARY:Offset\nEND:VEVENT', 'Asia/Kolkata');
assert.equal(shifted[0].start, '2026-12-16T19:30');
const allDay = Time.parseIcsEvents('BEGIN:VEVENT\nDTSTART;VALUE=DATE:20261216\nSUMMARY:Holiday\nEND:VEVENT', 'America/New_York');
assert.equal(allDay[0].allDay, true);
assert.equal(allDay[0].start, '2026-12-16T00:00');

/* 1.9.2 real-world ICS fidelity */
const lfFolded = [
  'BEGIN:VEVENT',
  'DTSTART:20261216T090000',
  'DTEND:20261216T100000',
  'SUMMARY:Weekly planning session with the whole',
  '  team',
  'DESCRIPTION:Bring notes\\, slides\\; and a',
  '  laptop',
  'LOCATION:Room 4\\, Level 2',
  'END:VEVENT'
].join('\n');
const lfRows = Time.parseIcsEvents(lfFolded, 'UTC');
assert.equal(lfRows.length, 1);
assert.equal(lfRows[0].title, 'Weekly planning session with the whole team');
assert.equal(lfRows[0].notes, 'Bring notes, slides; and a laptop');
assert.equal(lfRows[0].loc, 'Room 4, Level 2');

const crlfFolded = [
  'BEGIN:VEVENT',
  'DTSTART:20261216T090000',
  'SUMMARY:Standup with',
  '\t the crew',
  'DESCRIPTION:Line one\\nLine two\\\\done',
  'END:VEVENT'
].join('\r\n');
const crlfRows = Time.parseIcsEvents(crlfFolded, 'UTC');
assert.equal(crlfRows[0].title, 'Standup with the crew');
assert.equal(crlfRows[0].notes, 'Line one\nLine two\\done');

const langSummary = Time.parseIcsEvents('BEGIN:VEVENT\nDTSTART:20261216T090000\nSUMMARY;LANGUAGE=en:Clinic visit\nDESCRIPTION;LANGUAGE=en:Ask about results\nEND:VEVENT', 'UTC');
assert.equal(langSummary[0].title, 'Clinic visit');
assert.equal(langSummary[0].notes, 'Ask about results');

const prefixTrap = Time.parseIcsEvents('BEGIN:VEVENT\nDTSTART:20261216T090000\nSUMMARYX:Wrong\nSUMMARY:Right title\nEND:VEVENT', 'UTC');
assert.equal(prefixTrap[0].title, 'Right title');

function rruleEvent(rule) {
  return Time.parseIcsEvents('BEGIN:VEVENT\nDTSTART:20261216T090000\nSUMMARY:Repeat\nRRULE:' + rule + '\nEND:VEVENT', 'UTC')[0];
}
assert.equal(rruleEvent('FREQ=DAILY').repeat, 'daily');
assert.equal(rruleEvent('FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR').repeat, 'weekdays');
assert.equal(rruleEvent('FREQ=WEEKLY;INTERVAL=2').repeat, 'fortnightly');
assert.equal(rruleEvent('FREQ=WEEKLY').repeat, 'weekly');
assert.equal(rruleEvent('FREQ=MONTHLY').repeat, 'monthly');
assert.equal(rruleEvent('FREQ=YEARLY').repeat, 'yearly');
const untilRow = rruleEvent('FREQ=WEEKLY;UNTIL=20270301T000000Z');
assert.equal(untilRow.repeat, 'weekly');
assert.equal(untilRow.until, '2027-03-01');
const countRow = rruleEvent('FREQ=DAILY;COUNT=10');
assert.equal(countRow.repeat, 'daily');
assert.equal(countRow.count, 10);
assert.equal(Time.parseIcsEvents('BEGIN:VEVENT\nDTSTART:20261216T090000\nSUMMARY:Once\nEND:VEVENT', 'UTC')[0].repeat || '', '');

const stored = [{ id: 'a', start: '2026-12-16T09:00', end: '2026-12-16T10:00' }];
assert.equal(Time.nextHomeZone('Australia/Hobart', 'Europe/London', 'keep'), 'Australia/Hobart');
assert.equal(Time.nextHomeZone('Australia/Hobart', 'Europe/London', 'none'), 'Australia/Hobart');
assert.equal(Time.nextHomeZone('Australia/Hobart', 'Europe/London', 'update'), 'Europe/London');
assert.equal(Time.nextHomeZone('America/New_York', 'America/Chicago', 'same'), 'America/Chicago');
assert.deepEqual(stored.map(e => e.start), ['2026-12-16T09:00']);

assert.equal(Time.formatDate(EVENING, 'Australia/Hobart', 'dmon', 'en'), '17 Dec 2026');
assert.equal(Time.formatDate(EVENING, 'Australia/Hobart', 'dmy', 'en'), '17/12/2026');
assert.equal(Time.formatDate(EVENING, 'Australia/Hobart', 'mdy', 'en'), '12/17/2026');
assert.equal(Time.formatDate(EVENING, 'Australia/Hobart', 'iso', 'en'), '2026-12-17');
assert.equal(Time.formatDate(EVENING, 'America/New_York', 'dmon', 'en'), '16 Dec 2026');
assert.equal(Time.formatDate(EVENING, 'America/New_York', 'dmy', 'en'), '16/12/2026');
assert.equal(Time.formatDate(EVENING, 'America/New_York', 'mdy', 'en'), '12/16/2026');
assert.equal(Time.formatDate(EVENING, 'America/New_York', 'iso', 'en'), '2026-12-16');
const autoDay = Time.formatDate(EVENING, 'Australia/Hobart', 'auto', 'en-AU');
assert.ok(autoDay.includes('17') && autoDay.includes('2026'), autoDay);
assert.match(Time.formatTime(new Date('2026-12-17T15:05:00Z'), 'UTC', 'h12', 'en-US'), /3:05\s*PM/);
assert.match(Time.formatTime(new Date('2026-12-17T15:05:00Z'), 'UTC', 'h23', 'en-GB'), /^15:05/);
assert.match(Time.formatTime(new Date('2026-12-17T15:05:00Z'), 'UTC', 'h24', 'en-GB'), /^15:05/);
const shown = Time.clockText(EVENING, 'Europe/London', { hour: 'h23', date: 'iso', locale: 'en-GB' });
assert.equal(shown.day, '2026-12-17');
assert.equal(shown.zone, 'Europe/London');
assert.match(shown.time, /^0?1:30/);

assert.deepEqual(Time.zoneChange('Australia/Hobart', 'Australia/Hobart', []), { prompt: false, zone: 'Australia/Hobart', saved: 'Australia/Hobart' });
assert.deepEqual(Time.zoneChange('Australia/Hobart', 'Europe/London', []), { prompt: true, zone: 'Europe/London', saved: 'Australia/Hobart' });
assert.deepEqual(Time.zoneChange('Australia/Hobart', 'Europe/London', ['Europe/London']), { prompt: false, zone: 'Europe/London', saved: 'Australia/Hobart' });
assert.equal(Time.zoneChange('Australia/Hobart', 'Not/AZone', []).prompt, false);
assert.deepEqual(Time.rememberKeep([], 'Europe/London'), ['Europe/London']);
assert.deepEqual(Time.rememberKeep(['Europe/London'], 'Europe/London'), ['Europe/London']);
assert.deepEqual(Time.rememberKeep(['Europe/Paris'], 'Europe/London'), ['Europe/Paris', 'Europe/London']);
assert.equal(Time.nextHomeZone('Australia/Hobart', 'Europe/London', 'keep'), 'Australia/Hobart');

assert.equal(Time.regionForZone('Australia/Sydney'), 'AU');
assert.equal(Time.regionForZone('Australia/Perth'), 'AU');
assert.equal(Time.regionForZone('Pacific/Auckland'), 'NZ');
assert.equal(Time.regionForZone('Pacific/Chatham'), 'NZ');
assert.equal(Time.regionForZone('Europe/London'), 'UK');
assert.equal(Time.regionForZone('Europe/Belfast'), 'UK');
assert.equal(Time.regionForZone('America/New_York'), 'US');
assert.equal(Time.regionForZone('America/Chicago'), 'US');
assert.equal(Time.regionForZone('America/Los_Angeles'), 'US');
assert.equal(Time.regionForZone('Pacific/Honolulu'), 'US');
assert.equal(Time.regionForZone('Europe/Paris'), 'EU');
assert.equal(Time.regionForZone('Europe/Dublin'), 'EU');
assert.equal(Time.regionForZone('Asia/Tokyo'), '');
assert.equal(Time.regionForZone('America/Toronto'), '');

assert.equal(Time.regionFollowsDevice('Europe/London', 'UK'), true);
assert.equal(Time.regionFollowsDevice('Australia/Hobart', 'AU'), true);
assert.equal(Time.regionFollowsDevice('Australia/Hobart', 'UK'), false);
assert.equal(Time.regionFollowsDevice('Asia/Tokyo', 'AU'), true);

const switched = Time.applyDeviceZone({ homeZone: 'Australia/Hobart', region: 'AU', keptZones: [], seenZone: 'Australia/Hobart' }, 'Europe/London');
assert.equal(switched.prompt, false);
assert.equal(switched.changed, true);
assert.equal(switched.regionChanged, true);
assert.equal(switched.homeZone, 'Europe/London');
assert.equal(switched.region, 'UK');
assert.equal(switched.seenZone, 'Europe/London');
assert.equal(switched.regionFollow, true);
assert.deepEqual(switched.keptZones, []);
assert.equal(switched.currency, undefined);
assert.equal(switched.locale, undefined);

const kept = Time.applyDeviceZone({ homeZone: 'Australia/Hobart', region: 'AU', keptZones: ['Europe/London'], seenZone: 'Europe/London' }, 'Europe/London');
assert.equal(kept.prompt, false);
assert.equal(kept.changed, false);
assert.equal(kept.regionChanged, false);
assert.equal(kept.homeZone, 'Australia/Hobart');
assert.equal(kept.region, 'AU');
assert.deepEqual(kept.keptZones, ['Europe/London']);

const sameRegion = Time.applyDeviceZone({ homeZone: 'America/New_York', region: 'US', keptZones: [] }, 'America/Chicago');
assert.equal(sameRegion.prompt, false);
assert.equal(sameRegion.changed, true);
assert.equal(sameRegion.regionChanged, false);
assert.equal(sameRegion.homeZone, 'America/Chicago');
assert.equal(sameRegion.region, 'US');

const unmapped = Time.applyDeviceZone({ homeZone: 'Australia/Hobart', region: 'AU', keptZones: [] }, 'Asia/Tokyo');
assert.equal(unmapped.prompt, false);
assert.equal(unmapped.changed, true);
assert.equal(unmapped.regionChanged, false);
assert.equal(unmapped.homeZone, 'Asia/Tokyo');
assert.equal(unmapped.region, 'AU');

const still = Time.applyDeviceZone({ homeZone: 'Australia/Hobart', region: 'AU', keptZones: [] }, 'Australia/Hobart');
assert.equal(still.prompt, false);
assert.equal(still.changed, false);
assert.equal(still.region, 'AU');

const manual = Time.applyDeviceZone({ homeZone: 'Australia/Hobart', region: 'UK', regionFollow: false, keptZones: [] }, 'Europe/London');
assert.equal(manual.prompt, false);
assert.equal(manual.changed, true);
assert.equal(manual.regionChanged, false);
assert.equal(manual.homeZone, 'Europe/London');
assert.equal(manual.region, 'UK');
assert.equal(manual.regionFollow, false);

const manualStays = Time.applyDeviceZone({ homeZone: 'Australia/Hobart', region: 'UK', regionFollow: false, keptZones: [] }, 'America/New_York');
assert.equal(manualStays.prompt, false);
assert.equal(manualStays.regionChanged, false);
assert.equal(manualStays.homeZone, 'America/New_York');
assert.equal(manualStays.region, 'UK');

const followsByDefault = Time.applyDeviceZone({ homeZone: 'Australia/Hobart', region: 'UK', keptZones: [] }, 'America/New_York');
assert.equal(followsByDefault.region, 'US');
assert.equal(followsByDefault.regionChanged, true);
assert.equal(followsByDefault.prompt, false);

const badZone = Time.applyDeviceZone({ homeZone: 'Australia/Hobart', region: 'AU', keptZones: [] }, 'Not/AZone');
assert.equal(badZone.prompt, false);
assert.equal(badZone.changed, false);
assert.equal(badZone.homeZone, 'Australia/Hobart');
assert.equal(badZone.region, 'AU');

const toNz = Time.applyDeviceZone({ homeZone: 'Australia/Hobart', region: 'AU', keptZones: ['Europe/Paris'] }, 'Pacific/Auckland');
assert.equal(toNz.region, 'NZ');
assert.equal(toNz.homeZone, 'Pacific/Auckland');
assert.deepEqual(toNz.keptZones, ['Europe/Paris']);
assert.equal(toNz.prompt, false);

const toEu = Time.applyDeviceZone({ homeZone: 'Europe/London', region: 'UK', keptZones: [] }, 'Europe/Paris');
assert.equal(toEu.region, 'EU');
assert.equal(toEu.prompt, false);

const appSrc = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const travelStart = appSrc.indexOf('function watchTravel()');
const travelEnd = appSrc.indexOf('function watchBattery()', travelStart);
const travelFn = appSrc.slice(travelStart, travelEnd);
assert.ok(travelStart > 0 && travelEnd > travelStart, 'watchTravel missing');
assert.equal(travelFn.includes('openSheet'), false);
assert.equal(travelFn.includes('clock.travelTitle'), false);
assert.equal(travelFn.includes('clock.zoneAsk'), false);
assert.equal(travelFn.includes('clock.travelBody'), false);
assert.equal(travelFn.includes('yesR'), false);
assert.equal(travelFn.includes('noR'), false);
assert.equal(travelFn.includes('applyDeviceZone'), true);
assert.match(appSrc, /const APP_VERSION = '1\.9\.2'/);
assert.equal(JSON.parse(fs.readFileSync(new URL('../version.json', import.meta.url), 'utf8')).version, '1.9.2');
assert.match(fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), /const CACHE = 'lifehub-v42'/);

if (process.env.LH_TZ_CHILD) {
  const want = {
    'Australia/Hobart': { morning: '2026-12-16', utcMorning: '2026-12-15' },
    'America/New_York': { evening: '2026-12-16', utcEvening: '2026-12-17' },
    'Asia/Kolkata': { morning: '2026-12-16', utcMorning: '2026-12-15' },
    'Asia/Calcutta': { morning: '2026-12-16', utcMorning: '2026-12-15' }
  };
  const zone = Time.deviceZone();
  const row = want[zone];
  assert.ok(row, 'unexpected device zone ' + zone);
  const oldDay = instant => {
    const x = new Date(instant);
    x.setDate(x.getDate());
    return x.toISOString().slice(0, 10);
  };
  if (row.morning) {
    assert.equal(Time.dayISO(MORNING, zone), row.morning);
    assert.equal(oldDay(MORNING), row.utcMorning);
    assert.notEqual(oldDay(MORNING), row.morning);
    const ev = Time.makeTimed(Time.dayISO(MORNING, zone), '09:00', '10:00', 30, zone);
    assert.equal(ev.start.slice(0, 10), row.morning);
  }
  if (row.evening) {
    assert.equal(Time.dayISO(EVENING, zone), row.evening);
    assert.equal(oldDay(EVENING), row.utcEvening);
    assert.notEqual(oldDay(EVENING), row.evening);
  }
  const key = zone === 'Asia/Calcutta' ? 'Asia/Kolkata' : zone;
  const rows = Time.parseIcsEvents(ics, zone);
  assert.equal(rows[0].start, imported[key][0]);
  console.log('child ok ' + zone);
  process.exit(0);
}

for (const tz of ZONES) {
  const run = spawnSync(process.execPath, [here], {
    env: { ...process.env, TZ: tz, LH_TZ_CHILD: '1' },
    encoding: 'utf8'
  });
  if (run.status !== 0) {
    console.error(run.stdout);
    console.error(run.stderr);
    process.exit(run.status || 1);
  }
  assert.match(run.stdout, new RegExp('child ok ' + tz.replace('/', '\\/') + '|child ok Asia/Calcutta'));
}

console.log('time-core ok');

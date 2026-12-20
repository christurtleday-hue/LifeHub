import assert from 'assert';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const core = require('../import-core.js');
const Time = require('../time-core.js');

const ICS = [
  'BEGIN:VCALENDAR',
  'BEGIN:VEVENT',
  'DTSTART:20261220T090000',
  'DTEND:20261220T100000',
  'SUMMARY:Team standup',
  'LOCATION:Office',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'DTSTART;VALUE=DATE:20261221',
  'SUMMARY:Public holiday',
  'END:VEVENT',
  'END:VCALENDAR'
].join('\n');

const icsRows = core.parseICS(ICS, 'Australia/Hobart');
assert.equal(icsRows.length, 2);
assert.equal(icsRows[0].title, 'Team standup');
assert.equal(icsRows[0].start, '2026-12-20T09:00');
assert.equal(icsRows[0].end, '2026-12-20T10:00');
assert.equal(icsRows[0].loc, 'Office');
assert.equal(icsRows[1].title, 'Public holiday');
assert.equal(icsRows[1].allDay, true);
assert.equal(icsRows[1].start, '2026-12-21T00:00');
assert.deepEqual(core.parseICS('BEGIN:VCALENDAR\nEND:VCALENDAR', 'UTC'), []);
assert.deepEqual(core.parseICS('', 'UTC'), []);
assert.equal(Time.parseIcsEvents(ICS, 'Australia/Hobart').length, 2);

const VCF = [
  'BEGIN:VCARD',
  'VERSION:3.0',
  'FN:Ada Lovelace',
  'TEL:+61 400 111 222',
  'EMAIL:ada@example.com',
  'BDAY:18151210',
  'ORG:Analytical Engines',
  'END:VCARD',
  'BEGIN:VCARD',
  'N:Hopper;Grace;;;',
  'TEL:0411222333',
  'END:VCARD'
].join('\n');
const vcfRows = core.parseVCard(VCF);
assert.equal(vcfRows.length, 2);
assert.equal(vcfRows[0].name, 'Ada Lovelace');
assert.equal(vcfRows[0].phone, '+61 400 111 222');
assert.equal(vcfRows[0].email, 'ada@example.com');
assert.equal(vcfRows[0].birthday, '1815-12-10');
assert.equal(vcfRows[0].org, 'Analytical Engines');
assert.equal(vcfRows[1].name, 'Grace Hopper');
assert.equal(vcfRows[1].phone, '0411222333');
assert.deepEqual(core.parseVCard('BEGIN:VCARD\nEND:VCARD'), []);

const OFX = `
<OFX>
<STMTTRN>
<TRNAMT>-42.50
<DTPOSTED>20261220120000
<NAME>Corner Store
</STMTTRN>
<STMTTRN>
<TRNAMT>1200.00
<DTPOSTED>20261219
<MEMO>Salary
</STMTTRN>
</OFX>`;
const ofxRows = core.parseOFX(OFX, '2026-12-20');
assert.equal(ofxRows.length, 2);
assert.equal(ofxRows[0].amount, -42.5);
assert.equal(ofxRows[0].desc, 'Corner Store');
assert.equal(ofxRows[0].date, '2026-12-20');
assert.equal(ofxRows[1].amount, 1200);
assert.equal(ofxRows[1].desc, 'Salary');
assert.equal(ofxRows[1].date, '2026-12-19');
assert.deepEqual(core.parseOFX('<OFX></OFX>', '2026-12-20'), []);

assert.equal(core.parseQifDate('20/12/2026', { dayFirst: true }), '2026-12-20');
assert.equal(core.parseQifDate('20/12/2026', { dayFirst: false }), '2026-12-20');
assert.equal(core.parseQifDate('12/20/2026', { dayFirst: false }), '2026-12-20');
assert.equal(core.parseQifDate('12/20/2026', { dayFirst: true }), '2026-12-20');
assert.equal(core.parseQifDate('05/06/2026', { dayFirst: true }), '2026-06-05');
assert.equal(core.parseQifDate('05/06/2026', { dayFirst: false }), '2026-05-06');
assert.equal(core.parseQifDate('20-12-2026', { dayFirst: true }), '2026-12-20');
assert.equal(core.parseQifDate("20/12'26", { dayFirst: true }), '2026-12-20');
assert.equal(core.parseQifDate('2026-12-20', { dayFirst: true }), '2026-12-20');
assert.equal(core.parseQifDate('13/13/2026', { dayFirst: true }), '');
assert.equal(core.parseQifDate('32/01/2026', { dayFirst: true }), '');
assert.equal(core.parseQifDate('00/12/2026', { dayFirst: true }), '');
assert.equal(core.dayFirstFromLocale('en-AU', 'AU'), true);
assert.equal(core.dayFirstFromLocale('en-GB', 'GB'), true);
assert.equal(core.dayFirstFromLocale('en-US', 'US'), false);
assert.equal(core.dayFirstFromLocale('en-US', ''), false);

const QIF_AU = [
  '!Type:Bank',
  'D20/12/2026',
  'T-15.40',
  'PBakery',
  '^',
  'D05/06/2026',
  'T-3.00',
  'MCoffee',
  '^'
].join('\n');
const qifAu = core.parseQIF(QIF_AU, { dayFirst: true, fallbackDate: '2026-01-01' });
assert.equal(qifAu.length, 2);
assert.equal(qifAu[0].date, '2026-12-20');
assert.equal(qifAu[0].amount, -15.4);
assert.equal(qifAu[0].desc, 'Bakery');
assert.equal(qifAu[1].date, '2026-06-05');
assert.equal(qifAu[1].desc, 'Coffee');

const QIF_US = [
  '!Type:Bank',
  'D12/20/2026',
  'U-8.25',
  'PPharmacy',
  '^'
].join('\n');
const qifUs = core.parseQIF(QIF_US, { dayFirst: false, fallbackDate: '2026-01-01' });
assert.equal(qifUs.length, 1);
assert.equal(qifUs[0].date, '2026-12-20');
assert.equal(qifUs[0].amount, -8.25);
assert.equal(qifUs[0].desc, 'Pharmacy');
assert.deepEqual(core.parseQIF('!Type:Bank\n^\n', { dayFirst: true, fallbackDate: '2026-01-01' }), []);

const csvMoney = [
  'Date,Description,Amount',
  '2026-12-20,Groceries,-54.10',
  '20/12/2026,Fuel,-80.00'
].join('\n');
const csvRows = core.parseCSV(csvMoney);
assert.equal(csvRows.length, 2);
assert.equal(core.looksMoney(csvRows), true);
assert.equal(core.looksContact(csvRows), false);
const moneyRows = core.csvMoneyRows(csvRows, { dayFirst: true, fallbackDate: '2026-01-01' });
assert.equal(moneyRows.length, 2);
assert.equal(moneyRows[0].date, '2026-12-20');
assert.equal(moneyRows[0].desc, 'Groceries');
assert.equal(moneyRows[0].amount, -54.1);
assert.equal(moneyRows[1].date, '2026-12-20');
assert.equal(moneyRows[1].amount, -80);

const csvContacts = [
  'Name,Phone,Email',
  'Ada Lovelace,0400111222,ada@example.com',
  'Grace Hopper,0411222333,'
].join('\n');
const contactCsv = core.parseCSV(csvContacts);
assert.equal(core.looksContact(contactCsv), true);
const contactRows = core.csvContactRows(contactCsv);
assert.equal(contactRows.length, 2);
assert.equal(contactRows[0].name, 'Ada Lovelace');
assert.equal(contactRows[0].email, 'ada@example.com');
assert.equal(contactRows[1].phone, '0411222333');

assert.equal(core.importKind('cal.ics', ''), 'ics');
assert.equal(core.importKind('export.txt', 'BEGIN:VEVENT\nEND:VEVENT'), 'ics');
assert.equal(core.importKind('people.vcf', ''), 'vcf');
assert.equal(core.importKind('bank.ofx', ''), 'ofx');
assert.equal(core.importKind('bank.qfx', ''), 'ofx');
assert.equal(core.importKind('bank.qif', ''), 'qif');
assert.equal(core.importKind('notes.csv', csvMoney), 'csv');
assert.equal(core.importKind('scan.pdf', ''), 'doc');

const existingEvents = [
  { title: 'Team Standup', start: '2026-12-20T09:00' },
  { title: 'Public holiday', start: '2026-12-21T00:00' }
];
const eventDedup = core.dedupeEvents(existingEvents, [
  { title: '  team   standup ', start: '2026-12-20T09:00:00' },
  { title: 'Dentist', start: '2026-12-22T14:30' },
  { title: 'Dentist', start: '2026-12-22T14:30' }
]);
assert.equal(eventDedup.added.length, 1);
assert.equal(eventDedup.skipped, 2);
assert.equal(eventDedup.added[0].title, 'Dentist');
const emptyEvents = core.dedupeEvents(existingEvents, []);
assert.equal(emptyEvents.added.length, 0);
assert.equal(emptyEvents.skipped, 0);

const existingTx = [
  { accountId: 'acc1', date: '2026-12-20', amount: -42.5, desc: 'Corner Store' }
];
const txDedup = core.dedupeTransactions(existingTx, [
  { date: '2026-12-20', amount: -42.50, desc: '  corner   store ' },
  { date: '2026-12-20', amount: -42.5, desc: 'Corner Store Extra' },
  { date: '2026-12-19', amount: 1200, desc: 'Salary' },
  { date: '2026-12-19', amount: 1200.001, desc: 'Salary' }
], 'acc1');
assert.equal(txDedup.added.length, 2);
assert.equal(txDedup.skipped, 2);
assert.equal(txDedup.added[0].desc, 'Corner Store Extra');
assert.equal(txDedup.added[1].desc, 'Salary');
const otherAccount = core.dedupeTransactions(existingTx, [
  { date: '2026-12-20', amount: -42.5, desc: 'Corner Store' }
], 'acc2');
assert.equal(otherAccount.added.length, 1);
assert.equal(otherAccount.skipped, 0);

const existingContacts = [
  { name: 'Ada Lovelace', phone: '+61 400 111 222', email: 'ada@example.com' }
];
const contactDedup = core.dedupeContacts(existingContacts, [
  { name: '  ada   lovelace ', phone: '0400111222', email: '' },
  { name: 'Ada Lovelace', phone: '', email: 'ADA@example.com' },
  { name: 'Grace Hopper', phone: '0411222333', email: '' },
  { name: 'Grace Hopper', phone: '0411 222 333', email: '' }
]);
assert.equal(contactDedup.added.length, 1);
assert.equal(contactDedup.skipped, 3);
assert.equal(contactDedup.added[0].name, 'Grace Hopper');

assert.equal(core.normalizeText('  Team   STANDUP '), 'team standup');
assert.equal(core.normalizePhone('+61 400 111 222'), '61400111222');
assert.equal(core.moneyKey(-42.5), '-42.50');
assert.equal(core.moneyKey(-42.501), '-42.50');

console.log('import-core tests passed');

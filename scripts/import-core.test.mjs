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

const foldedIcs = [
  'BEGIN:VCALENDAR',
  'BEGIN:VEVENT',
  'DTSTART:20261220T090000',
  'DTEND:20261220T100000',
  'SUMMARY;LANGUAGE=en:Team standup',
  'DESCRIPTION:Agenda\\n1. Updates\\, blockers\\; risks',
  'RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR;UNTIL=20270116T000000Z',
  'LOCATION:Office',
  'END:VEVENT',
  'END:VCALENDAR'
].join('\n');
const foldedRows = core.parseICS(foldedIcs, 'Australia/Hobart');
assert.equal(foldedRows.length, 1);
assert.equal(foldedRows[0].title, 'Team standup');
assert.equal(foldedRows[0].notes, 'Agenda\n1. Updates, blockers; risks');
assert.equal(foldedRows[0].repeat, 'weekdays');
assert.equal(foldedRows[0].until, '2027-01-16');
assert.equal(foldedRows[0].loc, 'Office');
assert.equal(core.parseICS('BEGIN:VEVENT\nDTSTART:20261220T090000\nSUMMARY:Once\nDESCRIPTION:Hi\nEND:VEVENT', 'UTC')[0].notes, 'Hi');
assert.equal(core.parseICS('BEGIN:VEVENT\nDTSTART:20261220T090000\nSUMMARY:Fortnight\nRRULE:FREQ=WEEKLY;INTERVAL=2\nEND:VEVENT', 'UTC')[0].repeat, 'fortnightly');
const stillDeduped = core.dedupeEvents(
  [{ title: 'Team standup', start: '2026-12-20T09:00' }],
  foldedRows
);
assert.equal(stillDeduped.added.length, 0);
assert.equal(stillDeduped.skipped, 1);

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

/* ---------- 1.8.7 CSV auto-mapping ---------- */
assert.equal(core.parseMoneyAmount('-$54.10'), -54.1);
assert.equal(core.parseMoneyAmount('$1,234.56'), 1234.56);
assert.equal(core.parseMoneyAmount('(80.00)'), -80);
assert.equal(core.parseMoneyAmount('54.10 DR'), -54.1);
assert.equal(core.parseMoneyAmount('1.200,50'), 1200.5);
assert.equal(core.parseMoneyAmount(''), NaN);

const westpac = [
  'Bank Account,Date,Narrative,Debit Amount,Credit Amount,Balance',
  '123-456,20/12/2026,WOOLWORTHS,54.10,,1200.00',
  '123-456,21/12/2026,SALARY,,2500.00,3700.00'
].join('\n');
const westpacRows = core.parseBankCSV(westpac, { dayFirst: true, fallbackDate: '2026-01-01' });
assert.equal(westpacRows.length, 2);
assert.equal(westpacRows[0].date, '2026-12-20');
assert.equal(westpacRows[0].desc, 'WOOLWORTHS');
assert.equal(westpacRows[0].amount, -54.1);
assert.equal(westpacRows[1].amount, 2500);
assert.equal(westpacRows[1].desc, 'SALARY');

const nab = [
  'Account details for 12-345-6789',
  '',
  'Date,Amount,Account Number,,Transaction Type,Transaction Details,Balance,Category,Merchant Name',
  '20/12/2026,-12.50,123456,,WDL,POS PURCHASE,100.00,Food,Corner Cafe',
  '2026-12-19,2950.00,123456,,SAL,SALARY,3112.50,Income,'
].join('\n');
const nabRows = core.parseBankCSV(nab, { dayFirst: true, fallbackDate: '2026-01-01' });
assert.equal(nabRows.length, 2);
assert.equal(nabRows[0].date, '2026-12-20');
assert.equal(nabRows[0].amount, -12.5);
assert.equal(nabRows[0].desc, 'Corner Cafe');
assert.equal(nabRows[1].date, '2026-12-19');
assert.equal(nabRows[1].amount, 2950);
assert.equal(nabRows[1].desc, 'SALARY');

const commbank = [
  '20/12/2026,-45.00,"WOOLWORTHS LAUNCESTON",1234.56',
  '21/12/2026,2500.00,"SALARY",3734.56'
].join('\n');
const cbaRows = core.parseBankCSV(commbank, { dayFirst: true, fallbackDate: '2026-01-01' });
assert.equal(cbaRows.length, 2);
assert.equal(cbaRows[0].date, '2026-12-20');
assert.equal(cbaRows[0].amount, -45);
assert.equal(cbaRows[0].desc, 'WOOLWORTHS LAUNCESTON');
assert.equal(cbaRows[1].amount, 2500);

const chase = [
  'Transaction Date,Post Date,Description,Category,Type,Amount,Memo',
  '12/20/2026,12/21/2026,Coffee Shop,Food,Sale,-4.50,'
].join('\n');
const chaseRows = core.parseBankCSV(chase, { dayFirst: false, fallbackDate: '2026-01-01' });
assert.equal(chaseRows.length, 1);
assert.equal(chaseRows[0].date, '2026-12-20');
assert.equal(chaseRows[0].desc, 'Coffee Shop');
assert.equal(chaseRows[0].amount, -4.5);

const intlSemi = [
  'Date;Description;Amount',
  '20/12/2026;Baker;-3,40'
].join('\n');
const intlRows = core.parseBankCSV(intlSemi, { dayFirst: true, fallbackDate: '2026-01-01' });
assert.equal(intlRows.length, 1);
assert.equal(intlRows[0].amount, -3.4);
assert.equal(intlRows[0].desc, 'Baker');

const mappedExisting = core.csvMoneyRows(core.parseCSV(csvMoney), { dayFirst: true, fallbackDate: '2026-01-01' });
assert.equal(mappedExisting[0].amount, -54.1);
assert.equal(mappedExisting[1].date, '2026-12-20');

const reimport = core.dedupeTransactions(
  [{ accountId: 'acc1', date: '2026-12-20', amount: -54.1, desc: 'WOOLWORTHS' }],
  westpacRows,
  'acc1'
);
assert.equal(reimport.added.length, 1);
assert.equal(reimport.skipped, 1);
assert.equal(reimport.added[0].desc, 'SALARY');

assert.equal(core.looksBankCSV(westpac), true);
assert.equal(core.looksBankCSV(commbank), true);
assert.equal(core.looksBankCSV('Name,Phone\nAda,0400'), false);

/* ---------- 1.8.7 tasks & notes ---------- */
const checklist = [
  '# Weekend',
  '- [ ] Buy milk',
  '- [x] Pay rent',
  '* Call mum',
  '1. Book dentist'
].join('\n');
const parsedList = core.parseNotesFile('weekend.md', checklist);
assert.equal(parsedList.kind, 'tasks');
assert.equal(parsedList.tasks.length, 4);
assert.equal(parsedList.tasks[0].title, 'Buy milk');
assert.equal(parsedList.tasks[0].done, false);
assert.equal(parsedList.tasks[1].title, 'Pay rent');
assert.equal(parsedList.tasks[1].done, true);
assert.equal(parsedList.notes.length, 0);

const plain = core.parseNotesFile('ideas.txt', 'Remember the passport.\nAnd the charger.');
assert.equal(plain.kind, 'notes');
assert.equal(plain.notes.length, 1);
assert.equal(plain.notes[0].title, 'ideas');
assert.equal(plain.notes[0].body.includes('passport'), true);
assert.equal(plain.tasks.length, 0);

const taskDedup = core.dedupeTasks(
  [{ title: 'Buy milk', done: false }],
  [{ title: '  buy   milk ', done: true }, { title: 'Call mum', done: false }, { title: 'Call mum', done: false }]
);
assert.equal(taskDedup.added.length, 1);
assert.equal(taskDedup.skipped, 2);
assert.equal(taskDedup.added[0].title, 'Call mum');

const noteDedup = core.dedupeNotes(
  [{ title: 'ideas', body: 'Remember the passport.\nAnd the charger.' }],
  [{ title: 'Ideas', body: 'Remember the passport.\nAnd the charger.' }, { title: 'Other', body: 'New note' }]
);
assert.equal(noteDedup.added.length, 1);
assert.equal(noteDedup.skipped, 1);
assert.equal(noteDedup.added[0].title, 'Other');

assert.equal(core.importKind('weekend.md', checklist), 'notes');
assert.equal(core.importKind('todo.txt', checklist), 'notes');
assert.equal(core.importKind('bank.txt', westpac), 'csv');
assert.equal(core.importKind('export.csv', westpac), 'csv');

/* ---------- 1.8.7 backup / restore ---------- */
const packed = core.packBackup({
  profile: { name: 'Chris' },
  auth: { method: 'pin' },
  tasks: [{ id: 't1', title: 'Buy milk' }],
  notes: [{ id: 'n1', title: 'ideas', body: 'Hi' }]
}, { appVersion: '1.8.7', exportedAt: '2026-12-21T00:00:00.000Z' });
assert.equal(packed.format, 'lifehub-backup');
assert.equal(packed.version, 1);
assert.equal(packed.appVersion, '1.8.7');
assert.equal(packed.data.auth, undefined);
assert.equal(packed.data.profile.name, 'Chris');

const valid = core.validateBackup(JSON.stringify(packed));
assert.equal(valid.ok, true);
assert.equal(valid.data.profile.name, 'Chris');
assert.equal(valid.versioned, true);

const legacy = core.validateBackup(JSON.stringify({ profile: { name: 'Ada' }, contacts: [] }));
assert.equal(legacy.ok, true);
assert.equal(legacy.versioned, false);
assert.equal(legacy.data.profile.name, 'Ada');

assert.equal(core.validateBackup('not json').ok, false);
assert.equal(core.validateBackup(JSON.stringify({ hello: true })).ok, false);
assert.equal(core.validateBackup(JSON.stringify({ format: 'lifehub-backup', version: 99, data: { profile: { name: 'X' } } })).ok, false);
assert.equal(core.validateBackup(JSON.stringify({ format: 'other-app', version: 1, data: { profile: { name: 'X' } } })).ok, false);

const merged = core.mergeBackupData(
  { profile: { name: 'Chris' }, contacts: [{ id: 'c1', name: 'Ada' }], tasks: [{ id: 't1', title: 'Buy milk' }], transactions: [{ id: 'x1', date: '2026-12-20', amount: -1, desc: 'A', accountId: 'a1' }] },
  { profile: { name: 'Other' }, contacts: [{ id: 'c1', name: 'Ada' }, { id: 'c2', name: 'Grace' }], tasks: [{ id: 't2', title: 'Call mum' }], transactions: [{ id: 'x1', date: '2026-12-20', amount: -1, desc: 'A', accountId: 'a1' }, { id: 'x2', date: '2026-12-21', amount: 2, desc: 'B', accountId: 'a1' }] }
);
assert.equal(merged.profile.name, 'Chris');
assert.equal(merged.contacts.length, 2);
assert.equal(merged.tasks.length, 2);
assert.equal(merged.transactions.length, 2);

assert.equal(core.importKind('lifehub-backup.json', JSON.stringify(packed)), 'backup');

/* ---------- 1.8.9 incoming file routing ---------- */
const icsOnly = core.classifyIncomingFiles([{ name: 'cal.ics', type: 'text/calendar', text: ICS }]);
assert.equal(icsOnly.importable.length, 1);
assert.equal(icsOnly.documents.length, 0);
assert.equal(icsOnly.destination, 'import');
assert.equal(icsOnly.mixed, false);

const vcfOnly = core.classifyIncomingFiles([{ name: 'people.vcf', type: 'text/vcard', text: VCF }]);
assert.equal(vcfOnly.importable[0].name, 'people.vcf');
assert.equal(vcfOnly.destination, 'import');

const csvOnly = core.classifyIncomingFiles([{ name: 'bank.csv', type: 'text/csv', text: csvMoney }]);
assert.equal(csvOnly.destination, 'import');
assert.equal(core.classifyIncomingFiles([{ name: 'bank.qif', type: 'application/qif' }]).destination, 'import');
assert.equal(core.classifyIncomingFiles([{ name: 'bank.ofx', type: 'application/x-ofx' }]).destination, 'import');
assert.equal(core.classifyIncomingFiles([{ name: 'bank.qfx', type: 'application/vnd.intu.qfx' }]).destination, 'import');
assert.equal(core.classifyIncomingFiles([{ name: 'lifehub-backup.json', type: 'application/json', text: JSON.stringify(packed) }]).destination, 'import');

const pdfOnly = core.classifyIncomingFiles([{ name: 'scan.pdf', type: 'application/pdf' }]);
assert.equal(pdfOnly.importable.length, 0);
assert.equal(pdfOnly.documents.length, 1);
assert.equal(pdfOnly.destination, 'documents');

const imageOnly = core.classifyIncomingFiles([{ name: 'photo.jpg', type: 'image/jpeg' }]);
assert.equal(imageOnly.documents[0].name, 'photo.jpg');
assert.equal(imageOnly.destination, 'documents');

const officeOnly = core.classifyIncomingFiles([{ name: 'letter.docx', type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }]);
assert.equal(officeOnly.destination, 'documents');

const mixed = core.classifyIncomingFiles([
  { name: 'scan.pdf', type: 'application/pdf' },
  { name: 'cal.ics', type: 'text/calendar', text: ICS },
  { name: 'photo.png', type: 'image/png' },
  { name: 'people.vcf', type: 'text/vcard', text: VCF }
]);
assert.equal(mixed.importable.length, 2);
assert.equal(mixed.documents.length, 2);
assert.equal(mixed.mixed, true);
assert.equal(mixed.destination, 'import');
assert.deepEqual(mixed.importable.map(f => f.name), ['cal.ics', 'people.vcf']);
assert.deepEqual(mixed.documents.map(f => f.name), ['scan.pdf', 'photo.png']);

const structuredMd = core.classifyIncomingFiles([{ name: 'weekend.md', type: 'text/markdown', text: checklist }]);
assert.equal(structuredMd.destination, 'import');
const structuredTxt = core.classifyIncomingFiles([{ name: 'bank.txt', type: 'text/plain', text: westpac }]);
assert.equal(structuredTxt.destination, 'import');

const sharedVcard = core.classifyIncomingFiles([], { text: VCF });
assert.equal(sharedVcard.sharedKind, 'vcf');
assert.equal(sharedVcard.destination, 'import');
assert.equal(sharedVcard.importable.length, 1);
assert.equal(sharedVcard.importable[0].name, 'shared.vcf');

const sharedIcs = core.classifyIncomingFiles([], { text: ICS, title: 'Calendar' });
assert.equal(sharedIcs.sharedKind, 'ics');
assert.equal(sharedIcs.destination, 'import');
assert.equal(sharedIcs.importable[0].name, 'shared.ics');

const sharedPlain = core.classifyIncomingFiles([], { text: 'Meet me at the cafe', url: 'https://example.com' });
assert.equal(sharedPlain.sharedKind, '');
assert.equal(sharedPlain.destination, 'none');
assert.equal(sharedPlain.importable.length, 0);

console.log('import-core tests passed');

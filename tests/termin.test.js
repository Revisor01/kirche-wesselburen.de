// Detailseite eines Termins. Aufruf: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

globalThis.window = { CD_ORG: 2729, CD_TOKEN: '', CD_GEMEINDEN: [] };
require('../assets/js/churchdesk.js');
const termin = require('../assets/js/termin.js');
const lies = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

const text = (nodeValue) => ({ nodeType: 3, nodeValue });
const el = (nodeName, childNodes = [], attr = {}) => ({ nodeType: 1, nodeName, childNodes, getAttribute: (n) => attr[n] ?? null });

const T = {
  id: 7, titel: 'Konzert, Orgel', beginn: new Date('2026-12-24T15:00:00Z'), ende: new Date('2026-12-24T16:30:00Z'),
  zeigtEnde: true, ganztags: false, ort: 'St. Bartholomäus', adresse: 'Marktstr. 2', beschreibung: ''
};

test('Terminnummer kommt aus ?id= oder dem alten Rautenverweis, sonst keine', () => {
  assert.equal(termin.nummerAus('?id=55914747', ''), '55914747');
  assert.equal(termin.nummerAus('?a=1&id=5&b=2', ''), '5');
  assert.equal(termin.nummerAus('', '#55914747'), '55914747');
  assert.equal(termin.nummerAus('?id=5<script>', ''), '');
  assert.equal(termin.nummerAus('', '#inhalt'), '');
});

test('Fremdes HTML: Absätze und sichere Links bleiben, Skripte und Attribute nicht', () => {
  const b = el('BODY', [
    el('P', [text('Hallo & '), el('STRONG', [text('fett')])], { onclick: 'x()' }),
    el('SCRIPT', [text('alert(1)')]),
    el('P', [el('A', [text('gut')], { href: 'https://example.org/"a' }), el('A', [text('böse')], { href: 'javascript:alert(1)' })]),
    el('IMG', [], { src: 'x', onerror: 'alert(1)' }),
    el('P', [text('\u00a0')]),
    text('<b>')
  ]);
  assert.equal(termin.reinigen(b),
    '<p>Hallo &amp; <strong>fett</strong></p><p><a href="https://example.org/&quot;a" rel="noopener">gut</a>böse</p>&lt;b&gt;');
});

test('Datum und Uhrzeit stehen ausgeschrieben, das Ende nur wenn ChurchDesk es zeigt', () => {
  assert.equal(termin.datumText(T), 'Donnerstag, 24. Dezember 2026');
  assert.equal(termin.zeitText(T), '16 bis 17.30 Uhr');
  assert.equal(termin.zeitText({ ...T, zeigtEnde: false }), '16 Uhr');
  assert.equal(termin.zeitText({ ...T, ganztags: true }), 'Ganztägig');
  assert.equal(termin.datumText({ ...T, ganztags: true, ende: new Date('2026-12-25T23:00:00Z') }), '24. bis 26. Dezember 2026');
});

test('Kalenderdatei maskiert Kommas; ganztägige Termine enden am Folgetag', () => {
  const ics = termin.kalenderdatei(T, 'https://example.org/termine/?id=7');
  assert.ok(ics.includes('\r\nSUMMARY:Konzert\\, Orgel\r\n'));
  assert.ok(ics.includes('\r\nDTSTART:' + T.beginn.toISOString().slice(0, 16).replace(/[-:]/g, '') + '00Z\r\n'));
  const tag = termin.kalenderdatei({ ...T, ganztags: true }, 'x');
  assert.ok(tag.includes('DTSTART;VALUE=DATE:20261224\r\nDTEND;VALUE=DATE:20261225\r\n'));
  const herbst = termin.kalenderdatei({ ...T, ganztags: true, beginn: new Date('2027-10-30T22:00:00Z'), ende: new Date('2027-10-30T22:00:00Z') }, 'x');
  assert.ok(herbst.includes('DTSTART;VALUE=DATE:20271031\r\nDTEND;VALUE=DATE:20271101\r\n'));
});

test('Karten, Listenzeilen und Kopf-Folien führen auf die Detailseite', () => {
  const js = lies('assets/js/termine.js');
  assert.equal(js.split("'/termine/?id=' + t.id").length - 1, 3);
  assert.match(lies('assets/js/haupt.js'), /text\.innerHTML = window\.Termine\.folieHtml\(t\);/);
  assert.ok(!js.includes('/termine/#'));
  assert.match(lies('layouts/termine/list.html'), /data-termin-detail/);
});

test('Alte Verweise: eventId gilt wie id, postId führt zu den Geschichten', () => {
  assert.equal(termin.nummerAus('?eventId=69849801', ''), '69849801');
  assert.equal(termin.nummerAus('?x=1&eventId=5', ''), '5');
  assert.equal(termin.nummerAus('?eventId=5abc', ''), '');
  assert.equal(termin.nummerAus('?postId=245777', ''), '');
  assert.equal(termin.umwegAus('?postId=245777'), '/geschichten/?id=245777');
  assert.equal(termin.umwegAus('?a=1&postId=7&b=2'), '/geschichten/?id=7');
  assert.equal(termin.umwegAus('?postId=7"onload='), '');
  assert.equal(termin.umwegAus('?id=7'), '');
  assert.equal(termin.umwegAus('?eventId=7'), '');
  assert.match(lies('layouts/termine/list.html'), /\(\?:id\|eventId\|postId\)=\\d\+/);
});

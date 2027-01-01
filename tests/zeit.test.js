// Ein Zeitformat für alle Terminstellen, fest auf Europe/Berlin. Aufruf: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const WESSEL = { slug: 'wessel', name: 'Wesselburen', churchdeskId: 78941, farbe: '#7A2E3A' };
globalThis.window = { CD_ORG: 2729, CD_TOKEN: '', CD_GEMEINDEN: [WESSEL], CD_MOTIVE: [{ name: 'Mohltied', url: '/besonderes/mohltied/', stichworte: ['Mohltied'], bild: '/m.webp' }], CD_KIRCHEN: {} };
const cd = require('../assets/js/churchdesk.js');
const termine = require('../assets/js/termine.js');
const termin = require('../assets/js/termin.js');
const zeit = cd.zeit;

const roh = (felder) => ({ id: 3, title: 'Mohltied-Gottesdienst', parishes: [{ id: 78941 }], categories: [{ id: 71542, title: 'Gottesdienst' }], summary: '', ...felder });

test('Uhrzeit: volle Stunde ohne Minuten, sonst mit Punkt', () => {
  assert.equal(zeit.uhr(new Date('2027-01-10T10:00:00Z')), '11 Uhr');
  assert.equal(zeit.uhr(new Date('2027-01-10T10:30:00Z')), '11.30 Uhr');
  assert.equal(zeit.uhr(new Date('2027-01-10T08:05:00Z')), '9.05 Uhr');
  assert.equal(zeit.uhr(new Date('2027-01-09T23:00:00Z')), '0 Uhr');
});

test('Sommerzeit: 19 Uhr UTC ist am 27.03.2027 20 Uhr und am 28.03.2027 21 Uhr', () => {
  assert.equal(zeit.uhr(new Date('2027-03-27T19:00:00Z')), '20 Uhr');
  assert.equal(zeit.uhr(new Date('2027-03-28T19:00:00Z')), '21 Uhr');
});

test('Datum kurz und lang; 23 Uhr UTC gehört zum nächsten Berliner Tag', () => {
  const d = new Date('2027-01-10T10:00:00Z');
  assert.equal(zeit.tagKurz(d), 'So, 10. Jan.');
  assert.equal(zeit.tagLang(d), 'Sonntag, 10. Januar 2027');
  const spaet = new Date('2027-01-09T23:00:00Z');
  assert.equal(zeit.tagKurz(spaet), 'So, 10. Jan.');
  assert.equal(zeit.tagLang(spaet), 'Sonntag, 10. Januar 2027');
  assert.equal(zeit.tagSchluessel(spaet), '2027-01-10');
  assert.equal(zeit.tagSchluessel(new Date('2027-06-30T22:00:00Z')), '2027-07-01');
  assert.equal(zeit.tagKurz(new Date('2027-03-07T09:00:00Z')), 'So, 7. März');
  assert.equal(zeit.tagKurz(new Date('2027-09-05T08:00:00Z')), 'So, 5. Sept.');
});

test('Mehrtägig: „10. bis 12. Januar“, über Monats- und Jahresgrenzen ausgeschrieben', () => {
  const t = cd.terminAufbereiten(roh({ startDate: '2027-01-09T23:00:00Z', endDate: '2027-01-11T23:00:00Z', allDay: true }));
  assert.equal(zeit.datum(t, 'kurz'), '10. bis 12. Januar');
  assert.equal(zeit.datum(t, 'lang'), '10. bis 12. Januar 2027');
  const monate = cd.terminAufbereiten(roh({ startDate: '2027-01-30T15:00:00Z', endDate: '2027-02-02T12:00:00Z' }));
  assert.equal(zeit.datum(monate, 'kurz'), '30. Januar bis 2. Februar');
  assert.equal(zeit.datum(monate, 'lang'), '30. Januar bis 2. Februar 2027');
  const jahre = cd.terminAufbereiten(roh({ startDate: '2026-12-30T15:00:00Z', endDate: '2027-01-02T12:00:00Z' }));
  assert.equal(zeit.datum(jahre, 'lang'), '30. Dezember 2026 bis 2. Januar 2027');
  const einTag = cd.terminAufbereiten(roh({ startDate: '2027-01-10T10:00:00Z', endDate: '2027-01-10T11:30:00Z' }));
  assert.equal(zeit.datum(einTag, 'kurz'), 'So, 10. Jan.');
  assert.equal(zeit.datum(einTag, 'lang'), 'Sonntag, 10. Januar 2027');
  /* Ein Abendtermin bis nach Mitternacht bleibt ein Tag. */
  const nacht = cd.terminAufbereiten(roh({ startDate: '2027-01-10T19:00:00Z', endDate: '2027-01-10T23:30:00Z' }));
  assert.equal(zeit.datum(nacht, 'kurz'), 'So, 10. Jan.');
});

test('Zeittext eines Termins: Ende nur auf Wunsch und am selben Tag, ganztägig ausgeschrieben', () => {
  const t = cd.terminAufbereiten(roh({ startDate: '2027-01-10T10:00:00Z', endDate: '2027-01-10T11:30:00Z', showEndtime: true }));
  assert.equal(zeit.zeit(t), '11 Uhr');
  assert.equal(zeit.zeit(t, true), '11 bis 12.30 Uhr');
  assert.equal(zeit.zeit({ ...t, zeigtEnde: false }, true), '11 Uhr');
  assert.equal(zeit.zeit({ ...t, ganztags: true }, true), 'Ganztägig');
});

test('Karte, Zeile, Kopf-Folie, Gottesdienst-Knopf, Markenzeichen und Detailseite nennen dieselbe Uhrzeit und denselben Tag', () => {
  const t = cd.terminAufbereiten(roh({ startDate: '2027-03-28T08:30:00Z', endDate: '2027-03-28T09:30:00Z' }));
  const uhr = '10.30 Uhr';
  assert.equal(zeit.uhr(t.beginn), uhr);
  const stellen = {
    karte: termine.kachelHtml(t),
    zeile: termine.zeileHtml(t),
    folie: termine.alsFolie(t).wann,
    knopf: termine.gottesdienstKnopf([t]).zeilen,
    knopfText: termine.gottesdienstKnopf([t]).text,
    markenzeichen: termine.markenzeichenText(t),
    detail: termin.zeitText(t)
  };
  for (const [name, text] of Object.entries(stellen)) {
    assert.ok(text.includes(uhr), name + ': ' + text);
    assert.doesNotMatch(text, /\d\d\.00 Uhr|\d:\d\d/, name);
  }
  assert.equal(stellen.detail, uhr);
  for (const name of ['karte', 'folie', 'knopfText', 'markenzeichen']) assert.ok(stellen[name].includes('So, 28. März'), name + ': ' + stellen[name]);
  assert.equal(termine.gottesdienstKnopf([t]).tag, 'Sonntag, 28. März 2027');
  assert.equal(termin.datumText(t), 'Sonntag, 28. März 2027');
  assert.equal(stellen.folie, 'So, 28. März · 10.30 Uhr');
  assert.equal(stellen.markenzeichen, 'Nächster Termin: So, 28. März · 10.30 Uhr');
});

test('Die Ausgabe hängt nicht von der Zeitzone des Geräts ab', () => {
  const skript = `
    globalThis.window = { CD_ORG: 1, CD_TOKEN: '', CD_GEMEINDEN: [] };
    const z = require(${JSON.stringify(path.join(__dirname, '../assets/js/churchdesk.js'))}).zeit;
    const a = new Date('2027-03-27T19:00:00Z'), b = new Date('2027-03-28T19:00:00Z'), c = new Date('2027-01-09T23:00:00Z');
    console.log([z.uhr(a), z.uhr(b), z.tagKurz(c), z.tagLang(c), z.tagSchluessel(c), new Date('2027-01-09T23:00:00Z').getDate()].join('|'));`;
  for (const [zone, tagDort] of [['America/New_York', '9'], ['Asia/Tokyo', '10'], ['UTC', '9']]) {
    const aus = execFileSync(process.execPath, ['-e', skript], { env: { ...process.env, TZ: zone }, encoding: 'utf8' }).trim();
    assert.equal(aus, '20 Uhr|21 Uhr|So, 10. Jan.|Sonntag, 10. Januar 2027|2027-01-10|' + tagDort, zone);
  }
});

test('Kein Terminskript rechnet mehr mit der Uhr des Geräts', () => {
  const fs = require('node:fs');
  for (const datei of ['termine.js', 'termin.js']) {
    const js = fs.readFileSync(path.join(__dirname, '../assets/js', datei), 'utf8');
    assert.doesNotMatch(js, /\.get(Hours|Minutes|Day|Date|Month|FullYear)\(/, datei);
    assert.doesNotMatch(js, /toDateString|toLocale/, datei);
  }
});

test('Monat mit Jahr und Tag ohne Wochentag folgen der Ortszeit Berlin', () => {
  assert.equal(zeit.monatJahr(new Date('2026-12-31T23:30:00Z')), 'Januar 2027');
  assert.equal(zeit.tag(new Date('2026-12-31T22:30:00Z')), '31. Dezember 2026');
  assert.equal(zeit.tag(new Date('2027-03-05T11:00:00Z')), '5. März 2027');
});

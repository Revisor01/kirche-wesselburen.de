// Meldungen aus ChurchDesk: Auswahl, Fristen, Zeilen und einzelne Seite. Aufruf: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const WESSEL = { slug: 'wessel', name: 'Wesselburen', churchdeskId: 78941, farbe: '#123B38' };
const NEUEN = { slug: 'neuen', name: 'Neuenkirchen', churchdeskId: 78942, farbe: '#1F3A5C' };
globalThis.window = { CD_ORG: 2729, CD_TOKEN: '', CD_GEMEINDEN: [WESSEL, NEUEN], CD_MOTIVE: [], CD_KIRCHEN: {}, CD_BUERO: { name: 'Kirchenbüro', telefon: '04833 42860' } };
const cd = require('../assets/js/churchdesk.js');
require('../assets/js/termine.js');
require('../assets/js/termin.js');
const geschichten = require('../assets/js/geschichten.js');
const meldungen = require('../assets/js/meldungen.js');
const lies = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

const JETZT = new Date('2027-01-01T12:00:00Z');
const ROH = {
  id: 50, title: 'Gemeindebüro zwischen den Jahren geschlossen', publishDate: '2026-12-28T09:00:00.000Z', scheduleUnpublish: null,
  category: { name: 'Wesselburen' }, image: null, body: '<p>Ab dem 4. Januar sind wir wieder da.</p>',
  summary: '<p>KAT: Meldung</p><p>Das Büro in St. Bartholomäus bleibt bis zum 3. Januar geschlossen. In dringenden Fällen hilft das Pastorat.</p>'
};
const mit = (aenderung) => cd.beitragAufbereiten({ ...ROH, ...aenderung });
const nummern = (liste) => liste.map((b) => b.id);
const LEER = { childNodes: [] };

test('Eine Meldung ist ein Beitrag mit dem Stichwort Meldung, gleich wie geschrieben', () => {
  assert.equal(meldungen.istMeldung(mit({})), true);
  assert.equal(meldungen.istMeldung(mit({ summary: '<p>KAT: Infoscreen, meldung, Wichtig</p>' })), true);
  assert.equal(meldungen.istMeldung(mit({ summary: '<p>KAT: Blog</p><p>Eine Meldung aus dem Büro.</p>' })), false);
  assert.equal(meldungen.istMeldung(mit({ summary: '' })), false);
});

test('Ohne Ablaufdatum ist eine Meldung 14 Tage aktuell, danach ein Jahr vergangen, dann weg', () => {
  const am = (tag) => meldungen.stand(mit({ publishDate: tag }), JETZT);
  assert.equal(am('2026-12-18T12:00:01.000Z'), 'aktuell');
  assert.equal(am('2026-12-18T12:00:00.000Z'), 'vergangen');
  assert.equal(am('2025-12-18T12:00:01.000Z'), 'vergangen');
  assert.equal(am('2025-12-18T12:00:00.000Z'), '');
  assert.equal(am('2027-01-01T12:00:01.000Z'), '');
});

test('Ein Ablaufdatum aus ChurchDesk geht der Frist von 14 Tagen vor, in beide Richtungen', () => {
  assert.equal(meldungen.stand(mit({ publishDate: '2026-11-01T09:00:00.000Z', scheduleUnpublish: '2027-02-01T00:00:00.000Z' }), JETZT), 'aktuell');
  assert.equal(meldungen.stand(mit({ scheduleUnpublish: '2026-12-30T00:00:00.000Z' }), JETZT), 'vergangen');
  assert.equal(meldungen.stand(mit({ publishDate: '2025-06-01T09:00:00.000Z', scheduleUnpublish: '2025-12-31T00:00:00.000Z' }), JETZT), '');
});

test('Meldungen fremder oder ruhender Gemeinden und gewöhnliche Beiträge zählen nicht', () => {
  assert.equal(meldungen.stand(mit({ category: { name: 'Helgoland' } }), JETZT), '');
  assert.equal(meldungen.stand(mit({ summary: '<p>KAT: Blog</p>' }), JETZT), '');
});

test('Die Übersicht trennt aktuelle und vergangene Meldungen, jeweils die neueste zuerst', () => {
  const teile = meldungen.aufteilen([
    mit({ id: 1, publishDate: '2026-12-20T09:00:00.000Z' }), mit({ id: 2, publishDate: '2026-12-30T09:00:00.000Z' }),
    mit({ id: 3, publishDate: '2026-06-01T09:00:00.000Z' }), mit({ id: 4, publishDate: '2026-10-01T09:00:00.000Z' }),
    mit({ id: 5, publishDate: '2025-01-01T09:00:00.000Z' }), mit({ id: 6, summary: '<p>KAT: Blog</p>' })
  ], JETZT);
  assert.deepEqual(nummern(teile.aktuell), [2, 1]);
  assert.deepEqual(nummern(teile.vergangen), [4, 3]);
});

test('Eine Zeile trägt Datum, Gemeinde, Titel, einen Satz und den Verweis auf die eigene Seite', () => {
  assert.equal(meldungen.zeileHtml(mit({})),
    '<a class="meldung" href="/meldungen/?id=50" data-gemeinden="wessel">' +
    '<span class="meldung-datum">28. Dezember 2026 · Wesselburen</span>' +
    '<span class="meldung-titel">Gemeindebüro zwischen den Jahren geschlossen</span>' +
    '<span class="meldung-satz">Das Büro in St. Bartholomäus bleibt bis zum 3. Januar geschlossen.</span>' +
    '<span class="meldung-mehr">Weiterlesen</span></a>');
});

test('Fremder Text in Titel und Anriss bleibt Text', () => {
  const html = meldungen.zeileHtml(mit({ title: '<img src=x onerror=alert(1)>', summary: '<p>KAT: Meldung</p><p>&lt;script&gt;alert(2)&lt;/script&gt; Ende.</p>' }));
  assert.ok(!/<img|<script/.test(html));
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
});

test('Der erste Satz endet nicht an Abkürzung oder Ordnungszahl und bleibt kurz', () => {
  assert.equal(meldungen.ersterSatz('Am 10. Januar feiern wir in St. Jacobi. Danach gibt es Kaffee.'), 'Am 10. Januar feiern wir in St. Jacobi.');
  assert.equal(meldungen.ersterSatz('Kommt ihr mit? Wir fahren früh.'), 'Kommt ihr mit?');
  assert.equal(meldungen.ersterSatz('Ohne Punkt am Ende'), 'Ohne Punkt am Ende');
  assert.equal(meldungen.ersterSatz(''), '');
  const lang = meldungen.ersterSatz('wort '.repeat(60) + 'ende.');
  assert.equal(lang.length, 181);
  assert.ok(lang.endsWith('wort …'));
});

test('Die Übersicht kennt drei Fälle: Meldungen, nur vergangene, gar keine', () => {
  const aktuell = mit({}), alt = mit({ id: 51, publishDate: '2026-10-01T09:00:00.000Z' });
  const beide = meldungen.listeHtml({ aktuell: [aktuell], vergangen: [alt] });
  assert.equal(beide.split('class="meldung"').length - 1, 2);
  assert.ok(beide.indexOf('?id=50') < beide.indexOf('<h2 class="meldungen-zwischen">Vergangene Meldungen</h2>'));
  assert.ok(beide.indexOf('Vergangene Meldungen') < beide.indexOf('?id=51'));
  assert.ok(!meldungen.listeHtml({ aktuell: [aktuell], vergangen: [] }).includes('Vergangene'));
  assert.ok(meldungen.listeHtml({ aktuell: [], vergangen: [alt] }).startsWith('<p class="cd-leer">Zurzeit gibt es keine aktuelle Meldung.</p><h2'));
  assert.equal(meldungen.listeHtml({ aktuell: [], vergangen: [] }), '<p class="cd-leer">Zurzeit gibt es keine Meldungen.</p>');
});

test('Die einzelne Meldung nutzt die Seite der Geschichten und nennt den Tag; Vergangenes ist so gekennzeichnet', () => {
  const alle = [mit({}), mit({ id: 51, publishDate: '2026-10-01T09:00:00.000Z' }), mit({ id: 52, publishDate: '2025-01-01T09:00:00.000Z' }), mit({ id: 53, summary: '<p>KAT: Blog</p>' })];
  const html = meldungen.einzelHtml(meldungen.finden(alle, '50', JETZT), JETZT, LEER);
  assert.ok(html.startsWith('<section class="m-hero"'));
  assert.ok(html.includes('<h1 class="m-title">Gemeindebüro zwischen den Jahren geschlossen</h1>'));
  assert.ok(html.endsWith('<div class="container-x gesch-autor">28. Dezember 2026</div>'));
  assert.ok(meldungen.einzelHtml(meldungen.finden(alle, 51, JETZT), JETZT, LEER).endsWith('>1. Oktober 2026 · nicht mehr aktuell</div>'));
  for (const fehlt of ['52', '53', '99']) {
    assert.equal(meldungen.finden(alle, fehlt, JETZT), null);
  }
  assert.ok(meldungen.einzelHtml(null, JETZT, LEER).includes('Diese Meldung finden wir nicht'));
});

test('Eine Meldung erscheint nicht zusätzlich bei den Geschichten, auch nicht mit Stichwort Blog', () => {
  const alle = [mit({ id: 60, summary: '<p>KAT: Blog, Meldung</p>' }), mit({ id: 61, summary: '<p>KAT: Blog</p>' }), mit({ id: 62 })];
  assert.deepEqual(nummern(geschichten.auswaehlen(alle, [], JETZT)), [61]);
});

test('Die Seite /meldungen/ trägt Ladezustand, Übersicht und einzelne Meldung und ist eingebunden', () => {
  const layout = lies('layouts/meldungen/list.html');
  assert.ok(layout.includes('<p class="cd-lade">Meldungen werden geladen …</p>'));
  assert.ok(layout.includes('data-meldung-inhalt aria-live="polite"'));
  assert.ok(layout.includes('data-meldungen aria-live="polite"'));
  const skripte = lies('layouts/partials/scripts.html');
  assert.ok(skripte.indexOf('js/geschichten.js') < skripte.indexOf('js/meldungen.js'));
  assert.ok(skripte.indexOf('js/meldungen.js') < skripte.indexOf('js/haupt.js'));
  assert.ok(lies('layouts/partials/head.html').includes('"meldungen"'));
});

test('Die Startseite zeigt höchstens drei aktuelle Meldungen, bei gewählter Gemeinde nur deren', () => {
  const tag = (n) => '2026-12-' + n + 'T09:00:00.000Z';
  const alle = [mit({ id: 1, publishDate: tag(28) }), mit({ id: 2, publishDate: tag(29), category: { name: 'Neuenkirchen' } }), mit({ id: 3, publishDate: tag(30) }),
    mit({ id: 4, publishDate: tag(31) }), mit({ id: 5, publishDate: '2026-10-01T09:00:00.000Z' }), mit({ id: 6, publishDate: tag(27), category: { name: 'Neuenkirchen' } })];
  assert.deepEqual(nummern(meldungen.fuerStart(alle, JETZT)), [4, 3, 2]);
  assert.deepEqual(nummern(meldungen.fuerStart(alle, JETZT, 'all')), [4, 3, 2]);
  assert.deepEqual(nummern(meldungen.fuerStart(alle, JETZT, 'neuen')), [2, 6]);
  assert.deepEqual(nummern(meldungen.fuerStart([alle[4]], JETZT)), []);
});

test('Der Abschnitt der Startseite ist zunächst verborgen und steht zwischen Terminen und Geschichten', () => {
  const start = lies('layouts/home.html');
  assert.ok(start.includes('<section class="week meldungen-start" id="meldungen" data-meldungen-start hidden>'));
  assert.ok(start.indexOf('id="woche"') < start.indexOf('data-meldungen-start'));
  assert.ok(start.indexOf('data-meldungen-start') < start.indexOf('partial "geschichten-start.html"'));
  assert.ok(start.indexOf('data-meldungen-start') < start.indexOf('id="besonderes"'));
});

test('Das Band zeigt höchstens eine Meldung: die neueste aktuelle mit dem Stichwort Wichtig', () => {
  const wichtig = '<p>KAT: Meldung, Wichtig</p><p>Kurz.</p>';
  const alle = [mit({ id: 1, summary: wichtig, publishDate: '2026-12-29T09:00:00.000Z' }), mit({ id: 2, summary: wichtig, publishDate: '2026-12-30T09:00:00.000Z' }),
    mit({ id: 3, publishDate: '2026-12-31T09:00:00.000Z' }), mit({ id: 4, summary: wichtig, publishDate: '2026-10-01T09:00:00.000Z' }),
    mit({ id: 5, summary: '<p>KAT: Blog, Wichtig</p>', publishDate: '2026-12-31T10:00:00.000Z' }), mit({ id: 6, summary: wichtig, category: { name: 'Helgoland' }, publishDate: '2026-12-31T11:00:00.000Z' })];
  assert.equal(meldungen.wichtige(alle, JETZT).id, 2);
  assert.equal(meldungen.wichtige([alle[2], alle[3], alle[4], alle[5]], JETZT), null);
});

test('Das Band verweist auf die Meldung, lässt sich schließen und hält fremden Text als Text', () => {
  const html = meldungen.bandHtml(mit({ title: 'Gottesdienst <b>fällt</b> aus' }));
  assert.ok(html.includes('<a class="meldeband-text" href="/meldungen/?id=50"><strong>Wichtig</strong><span>Gottesdienst &lt;b&gt;fällt&lt;/b&gt; aus</span></a>'));
  assert.ok(html.includes('<button type="button" class="meldeband-zu" aria-label="Meldung ausblenden">'));
});

test('Weggeklickt bleibt das Band für diese Meldung weg, für eine neue erscheint es wieder', () => {
  const werte = new Map([['meldeband-zu-50', '1']]);
  const speicher = { getItem: (k) => (werte.has(k) ? werte.get(k) : null) };
  assert.equal(meldungen.bandOffen(mit({}), speicher, ''), false);
  assert.equal(meldungen.bandOffen(mit({ id: 51 }), speicher, ''), true);
  assert.equal(meldungen.bandOffen(mit({ id: 51 }), speicher, '51'), false);
  assert.equal(meldungen.bandOffen(null, speicher, ''), false);
  assert.equal(meldungen.bandOffen(mit({ id: 52 }), { getItem: () => { throw new Error('gesperrt'); } }, ''), true);
});

test('Ein überlanges Wort in einer Meldung bricht um, statt die Seite zu verbreitern', () => {
  const css = lies('assets/css/sektion-meldungen.css');
  assert.match(css, /\.meldung \{[^}]*grid-template-columns: minmax\(0, 1fr\);[^}]*overflow-wrap: anywhere;/);
  assert.match(css, /\.meldeband-text span \{ overflow-wrap: anywhere;/);
});

test('Die Zeile BIS gilt bis zum Ende des Tages vor Ort, im Winter wie im Sommer, und steht nicht im Text', () => {
  const bis = (tag) => mit({ summary: `<p>KAT: Meldung, Wichtig</p><p>BIS: ${tag}</p><p>Das Büro ist zu.</p>` });
  const winter = bis('10.1.2027');
  assert.equal(winter.ablauf.toISOString(), '2027-01-10T23:00:00.000Z');
  assert.equal(bis('10. 07. 2027').ablauf.toISOString(), '2027-07-10T22:00:00.000Z');
  assert.equal(winter.anriss, 'Das Büro ist zu.');
  assert.deepEqual(winter.kategorien, ['Meldung', 'Wichtig']);
  assert.equal(meldungen.stand(winter, new Date('2027-01-10T22:59:00.000Z')), 'aktuell');
  assert.equal(meldungen.stand(winter, new Date('2027-01-10T23:00:00.000Z')), 'vergangen');
});

test('Ein unmögliches Datum hinter BIS zählt nicht, dann gelten 14 Tage', () => {
  assert.equal(mit({ summary: '<p>KAT: Meldung</p><p>BIS: 31.2.2027</p>' }).ablauf, null);
});

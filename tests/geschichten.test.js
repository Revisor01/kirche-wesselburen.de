// Blogbeiträge aus ChurchDesk bei den Geschichten. Aufruf: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const WESSEL = { slug: 'wessel', name: 'Wesselburen', churchdeskId: 78941 };
globalThis.window = { CD_ORG: 2729, CD_TOKEN: '', CD_GEMEINDEN: [WESSEL] };
const cd = require('../assets/js/churchdesk.js');
const termine = require('../assets/js/termine.js');
const { reinigen } = require('../assets/js/termin.js');
const { auswaehlen, kuerzen, seite, fehlerSeite } = require('../assets/js/geschichten.js');
const lies = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

const JETZT = new Date('2026-12-23T12:00:00Z');
const ROH = {
  id: 5, title: 'Mohltied "2027"', publishDate: '2026-12-20T10:00:00.000Z', scheduleUnpublish: null, category: { name: 'Wesselburen' },
  summary: '<p>KAT: Infoscreen, Blog</p><p>EMBED:https://forms.churchdesk.com/f/abc</p><p>URL: https://example.org/x</p><p>Kurz.</p>',
  body: '<p>Lang.</p>', image: null
};
const nummern = (liste) => liste.map((b) => b.id);
const mit = (aenderung) => cd.beitragAufbereiten({ ...ROH, ...aenderung });

test('Beitrag trägt Anriss, Langtext, Verweis und Formular', () => {
  const b = mit({});
  assert.equal(b.titel, 'Mohltied „2027“');
  assert.equal(b.anriss, 'Kurz.');
  assert.equal(mit({ summary: '<p>Für <strong>Jugendliche</strong>, bald.</p><p>Neu.</p>' }).anriss, 'Für Jugendliche, bald. Neu.');
  assert.equal(b.langtext, '<p>Lang.</p>');
  assert.equal(b.link, 'https://example.org/x');
  assert.equal(b.formular, 'https://forms.churchdesk.com/f/abc');
  assert.equal(mit({ summary: '<p>EMBED:https://fremd.example/f</p>' }).formular, '');
});

test('Nur Beiträge mit KAT: Blog erscheinen, Predigten und Infoscreen nicht', () => {
  const alle = [mit({}), mit({ id: 6, summary: '<p>KAT: Predigtarchiv</p>' }), mit({ id: 7, summary: '<p>KAT: Infoscreen</p>' }), mit({ id: 8, summary: '' })];
  assert.deepEqual(nummern(auswaehlen(alle, [], JETZT)), [5]);
});

test('Geplante, abgelaufene, fremde und schon übernommene Beiträge erscheinen nicht', () => {
  const alle = [
    mit({ publishDate: '2026-12-24T10:00:00.000Z' }),
    mit({ id: 6, scheduleUnpublish: '2026-12-22T10:00:00.000Z' }),
    mit({ id: 7, category: { name: 'Anderswo' } }),
    mit({ id: 8 }), mit({ id: 9, scheduleUnpublish: '2026-12-30T10:00:00.000Z' })
  ];
  assert.deepEqual(nummern(auswaehlen(alle, ['8'], JETZT)), [9]);
});

test('Anriss wird am Wort gekürzt', () => {
  assert.equal(kuerzen('kurz', 150), 'kurz');
  assert.equal(kuerzen('a'.repeat(70) + ' ' + 'b'.repeat(100), 150), 'a'.repeat(70) + ' …');
});

test('Bilder im Text nur aus ChurchDesk', () => {
  const img = (src) => ({ childNodes: [{ nodeType: 1, nodeName: 'IMG', childNodes: [], getAttribute: (n) => (n === 'src' ? src : null) }] });
  assert.equal(reinigen(img('https://edge.churchdesk.com/a.jpg')), '<img src="https://edge.churchdesk.com/a.jpg" alt="" loading="lazy">');
  assert.equal(reinigen(img('https://fremd.example/a.jpg')), '');
  assert.equal(reinigen(img('https://edge.churchdesk.com.fremd.example/a.jpg')), '');
});

test('Blogbeiträge aus ChurchDesk kommen zu „Aktuelles“, nie zwischen die Geschichten', () => {
  assert.ok(lies('layouts/aktuelles/list.html').includes('data-geschichten="{{ partial "blognummern.html" . | jsonify }}"'));
  assert.ok(lies('layouts/partials/aktuelles-start.html').includes('data-hoechstens="3"'));
  for (const datei of ['layouts/geschichte/list.html', 'layouts/partials/herz-start.html']) assert.doesNotMatch(lies(datei), /data-geschichten/, datei);
});

test('Jede Geschichte zu einem Lebensfest erscheint auf dessen Seite und führt am Ende dorthin', () => {
  const ordner = path.join(__dirname, '../content/geschichten');
  const feste = fs.readdirSync(ordner).map((d) => (fs.readFileSync(path.join(ordner, d), 'utf8').match(/^lebensfest: (\S+)$/m) || [])[1]).filter(Boolean);
  assert.deepEqual([...feste].sort(), ['abschied', 'konfirmation', 'taufe', 'trauung']);
  for (const f of feste) assert.ok(fs.existsSync(path.join(__dirname, `../content/segen/${f}.md`)), f);
  assert.ok(lies('layouts/segen/single.html').includes('"Params.lebensfest" .File.ContentBaseName'));
  assert.ok(lies('layouts/partials/beitrag.html').includes('site.GetPage (printf "/segen/%s" .)'));
});

test('Die einzelne Geschichte nennt Monat und Jahr nach Ortszeit Berlin, gleich auf welchem Gerät', () => {
  const leer = { childNodes: [] };
  assert.ok(seite(mit({ publishDate: '2026-12-31T23:30:00.000Z' }), leer).endsWith('<div class="container-x gesch-autor">Januar 2027</div>'));
  assert.ok(seite(mit({}), leer).endsWith('<div class="container-x gesch-autor">Dezember 2026</div>'));
});

test('Scheitert der Abruf, steht auf der einzelnen Seite ein Fehler mit Ausweg statt „nicht gefunden“', () => {
  globalThis.window.CD_BUERO = { name: 'Kirchenbüro', telefon: '04833 42860', telefonAnzeige: '04833 42860' };
  const html = fehlerSeite('Die Geschichte lässt sich gerade nicht laden.');
  assert.ok(html.includes('<p class="cd-fehler-text">Die Geschichte lässt sich gerade nicht laden.</p>'));
  assert.ok(html.includes('data-erneut="1"'));
  assert.ok(html.includes('<a href="tel:0483342860">04833 42860</a>'));
  assert.ok(!html.includes('finden wir nicht'));
});

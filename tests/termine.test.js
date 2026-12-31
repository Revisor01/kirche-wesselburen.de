// Karten, Zeilen und Kopf-Folien der Termine. Aufruf: node --test
const test = require('node:test');
const assert = require('node:assert/strict');

const WESSEL = { slug: 'wessel', name: 'Wesselburen', churchdeskId: 78941, farbe: '#7A2E3A' };
globalThis.window = { CD_ORG: 2729, CD_TOKEN: '', CD_GEMEINDEN: [WESSEL], CD_MOTIVE: [], CD_KIRCHEN: {} };
const cd = require('../assets/js/churchdesk.js');
const termine = require('../assets/js/termine.js');

const ERLAUBT = {
  div: ['class', 'data-bildart', 'role'], span: ['class', 'data-gem'], strong: [], h2: ['class'], h3: ['class'], p: ['class'],
  img: ['src', 'alt', 'loading', 'decoding'], a: ['href', 'class'], button: ['type', 'class', 'data-erneut']
};

/* Zerlegt die Ausgabe streng: nur bekannte Tags mit bekannten Attributen in Anführungszeichen, dazwischen Text ohne Sonderzeichen. */
function knoten(html) {
  const tags = [];
  const rest = html.replace(/<(\/?)([a-z0-9]+)((?:\s+[a-z-]+="[^"<>]*")*)>/g, (_, zu, name, attribute) => {
    const namen = [...attribute.matchAll(/\s+([a-z-]+)="/g)].map((m) => m[1]);
    assert.ok(ERLAUBT[name], 'unbekanntes Element <' + name + '>');
    namen.forEach((n) => assert.ok(ERLAUBT[name].includes(n), 'unbekanntes Attribut ' + n + ' an <' + name + '>'));
    if (!zu) tags.push(name);
    return '';
  });
  assert.doesNotMatch(rest, /[<>"]/, 'Sonderzeichen außerhalb der bekannten Elemente: ' + rest);
  return tags;
}

const ROH = {
  id: 9, startDate: '2027-01-10T10:00:00.000Z', parishes: [{ id: 78941 }], categories: [{ id: 5, title: '<b>Art</b>' }],
  title: '<img src=x onerror=alert(1)>', locationName: '"><script>', contributor: '<svg onload=alert(2)>',
  summary: 'URL: /haltung/"onmouseover="alert(3)\nEin Text, der lang genug ist, um als Anriss zu erscheinen <i>oder</i> so.',
  image: { 'span4_16-9': 'https://edge.churchdesk.com/x.jpg" onerror="alert(4)', copyright: '<img src=x onerror=alert(5)>' }
};

test('Präparierter Termin erzeugt in Karte, Zeile, Folie und Gottesdienst-Knopf keinen fremden Knoten', () => {
  const t = cd.terminAufbereiten(ROH);
  assert.equal(t.bild, '');
  assert.equal(t.link, '');
  const mitBild = { ...t, bild: 'https://edge.churchdesk.com/x.jpg', bildNachweis: ROH.image.copyright };
  const karte = termine.kachelHtml(mitBild);
  assert.deepEqual(knoten(karte).filter((n) => n === 'img'), ['img']);
  assert.ok(karte.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(karte.includes('&quot;&gt;&lt;script&gt;'));
  assert.ok(!knoten(termine.zeileHtml(mitBild)).includes('script'));
  assert.deepEqual(knoten(termine.folieHtml(termine.alsFolie(mitBild))), ['p', 'h2', 'span', 'span', 'p', 'span', 'div', 'a', 'a']);
  assert.deepEqual(knoten(termine.gottesdienstZeilenHtml([mitBild])), ['div', 'span', 'span', 'span', 'span']);
});

test('Kaufmanns-Und im Titel steht als Zeichen da, nicht als Zeichenfolge', () => {
  const t = cd.terminAufbereiten({ ...ROH, title: 'Kreuz & Rüben, Kraut & Quer', locationName: 'Kirche', contributor: '', summary: '', image: null });
  for (const html of [termine.kachelHtml(t), termine.zeileHtml(t), termine.folieHtml(termine.alsFolie(t)), termine.gottesdienstZeilenHtml([t])]) {
    assert.ok(html.includes('Kreuz &amp; Rüben, Kraut &amp; Quer'), html);
    assert.ok(!html.includes('&amp;amp;'));
  }
});

test('URL-Zeile lässt nur eigene Pfade und http(s) ohne Anführungszeichen durch', () => {
  assert.equal(cd.sicheresZiel('/haltung/'), '/haltung/');
  assert.equal(cd.sicheresZiel('https://example.org/a?b=1'), 'https://example.org/a?b=1');
  assert.equal(cd.sicheresZiel('http://example.org/'), 'http://example.org/');
  assert.equal(cd.sicheresZiel('//example.org/'), '');
  assert.equal(cd.sicheresZiel('javascript:alert(1)'), '');
  assert.equal(cd.sicheresZiel('/a"onclick="x'), '');
  assert.equal(cd.sicheresZiel("https://example.org/'x"), '');
});

test('Bildadressen nur über https', () => {
  assert.equal(cd.sichereBildadresse('https://edge.churchdesk.com/a.jpg?t=1&org=2'), 'https://edge.churchdesk.com/a.jpg?t=1&org=2');
  assert.equal(cd.sichereBildadresse('http://edge.churchdesk.com/a.jpg'), '');
  assert.equal(cd.sichereBildadresse('javascript:alert(1)'), '');
  assert.equal(cd.sichereBildadresse('https://edge.churchdesk.com/a.jpg" onerror="x'), '');
  assert.equal(cd.sichereBildadresse(null), '');
});

test('Anriss aus dem Langtext: Zeichenkürzel aufgelöst und danach maskiert', () => {
  assert.equal(cd.klartext('<p>Kaffee &amp; Kuchen&nbsp;f&uuml;r &#8222;alle&#x201C; &lt;b&gt;</p>'), ' Kaffee & Kuchen f&uuml;r „alle“ <b> ');
  const t = cd.terminAufbereiten({ ...ROH, title: 'Fest', summary: '', image: null, description: '<p>Kaffee &amp; Kuchen f&#252;r alle, dazu Musik &lt;img src=x onerror=alert(1)&gt; im Saal.</p>' });
  const karte = termine.kachelHtml(t);
  knoten(karte);
  assert.ok(karte.includes('Kaffee &amp; Kuchen für alle, dazu Musik &lt;img src=x onerror=alert(1)&gt; im Saal.'), karte);
});

test('Fehlerzustand nennt Knopf und Telefon des Kirchenbüros; ohne Nummer bleibt nur der Knopf', () => {
  const mit = termine.fehlerHtml({ name: 'Kirchenbüro Wesselburen & Neuenkirchen', telefon: '04833 42860', telefonAnzeige: '04833 · 42 860' });
  assert.deepEqual(knoten(mit), ['div', 'p', 'div', 'button', 'p', 'a']);
  assert.ok(mit.includes('Die Termine lassen sich gerade nicht laden.'));
  assert.ok(mit.includes('>Erneut versuchen</button>'));
  assert.ok(mit.includes('Kirchenbüro Wesselburen &amp; Neuenkirchen: <a href="tel:0483342860">04833 · 42 860</a>'));
  assert.ok(!mit.includes('Zurzeit sind keine Termine eingetragen'));

  for (const ohne of [termine.fehlerHtml(undefined), termine.fehlerHtml({ name: 'Büro', telefon: '' })]) {
    assert.deepEqual(knoten(ohne), ['div', 'p', 'div', 'button']);
    assert.ok(!ohne.includes('tel:'));
  }
  assert.ok(termine.fehlerHtml({ name: 'x', telefon: '+49 4833 428600' }).includes('<a href="tel:+494833428600">+49 4833 428600</a>'));
});

test('Die Telefonnummer kommt aus den Seitendaten, nicht aus dem Skript', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const lies = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
  assert.match(lies('layouts/partials/scripts.html'), /window\.CD_BUERO = /);
  for (const datei of ['churchdesk.js', 'termine.js', 'termin.js']) assert.doesNotMatch(lies('assets/js/' + datei), /04833|42860|428600/);
});

// Aufruf: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const daten = fs.readFileSync(path.join(__dirname, '../data/gemeinden.yaml'), 'utf8');
const gemeinden = daten.split(/^- /m).slice(1).map((block) => {
  const feld = (name) => (block.match(new RegExp(`^\\s*${name}:\\s*"?([^"\\n]*)"?`, 'm')) || [])[1];
  return { slug: feld('slug'), farbe: feld('farbe'), akzent: feld('akzent') };
});

const CI = {
  wessel: ['#123B38', '#B8432A'],
  neuen: ['#1F3A5C', '#A8761E'],
  buesum: ['#0B5C73', '#B08D5C'],
  helgoland: ['#8B5E83', '#3E8E7E'],
};

test('die vier Gemeinden tragen Farbe und Akzent des Kirchspiel-CI', () => {
  for (const [slug, [farbe, akzent]] of Object.entries(CI)) {
    const g = gemeinden.find((x) => x.slug === slug);
    assert.ok(g, `${slug} fehlt in gemeinden.yaml`);
    assert.equal(g.farbe, farbe, `${slug}: Farbe`);
    assert.equal(g.akzent, akzent, `${slug}: Akzent`);
  }
});

test('Gemeindeseite fällt ohne Akzent auf die Farbe zurück', () => {
  const layout = fs.readFileSync(path.join(__dirname, '../layouts/gemeinden/single.html'), 'utf8');
  assert.match(layout, /\{\{ \$akzent := \$farbe \}\}/);
  assert.match(layout, /--a-this: \{\{ \$akzent \}\}/);
});

test('Urlauberseelsorge ist ein eigener Ort mit Farben aus dem CI', () => {
  const u = gemeinden.find((x) => x.slug === 'urlauber');
  assert.ok(u, 'urlauber fehlt');
  assert.equal(u.farbe, '#3E8E7E');
  assert.equal(u.akzent, '#B08D5C');
  const block = daten.split(/^- /m).find((b) => b.startsWith('slug: urlauber'));
  assert.match(block, /^\s*aktiv: true$/m);
  assert.ok(fs.existsSync(path.join(__dirname, '../content/gemeinden/urlauberseelsorge.md')));
});

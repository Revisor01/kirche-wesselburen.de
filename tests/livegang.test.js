// Aufruf: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const wurzel = path.join(__dirname, '..');
const lies = (datei) => fs.readFileSync(path.join(wurzel, datei), 'utf8');
const gemeinde = (slug) => {
  const text = lies('data/gemeinden.yaml');
  const start = text.indexOf(`- slug: ${slug}\n`);
  const ende = text.indexOf('\n- slug:', start + 1);
  return text.slice(start, ende === -1 ? undefined : ende);
};

test('Wesselburen und Neuenkirchen nennen Straße, Anreise und Karte', () => {
  for (const slug of ['wessel', 'neuen']) {
    const g = gemeinde(slug);
    assert.match(g, /^  adresse: \S.* \d+[a-z]?, \d{5} /m, `${slug}: Straße fehlt`);
    assert.doesNotMatch(g, /^  anreise: ""$/m, `${slug}: Anreise fehlt`);
    assert.match(g, /^  karte: https:\/\/www\.openstreetmap\.org\//m, `${slug}: Karte fehlt`);
  }
  assert.match(gemeinde('neuen'), /adresse: Karkenweg 7, 25792 Neuenkirchen/);
});

test('Mohltied nennt Ina Brinkmann als Ansprechperson', () => {
  const mohltied = lies('content/besonderes/mohltied.md');
  assert.match(mohltied, /^kontaktName: Ina Brinkmann$/m);
  assert.match(mohltied, /^  personen:\n  - Ina Brinkmann$/m);
});

test('Kita und Haus der Jugend haben eigene Seiten mit Ansprechperson', () => {
  assert.match(lies('content/kita.md'), /personen:\n  - Ina Brinkmann/);
  assert.match(lies('content/haus-der-jugend.md'), /personen:\n  - Simon Luthe/);
});

const weiterleitungen = [...lies('data/weiterleitungen.yaml').matchAll(/\{von: (\S+), nach: "?([^"}]+)"?\}/g)]
  .map((m) => ({ von: m[1], nach: m[2].trim() }));

test('alte Adressen von Kita, Haus der Jugend und Sünndag führen auf die neuen Seiten', () => {
  const ziel = (von) => (weiterleitungen.find((w) => w.von === von) || {}).nach;
  assert.equal(ziel('/kindergarten'), '/kita/');
  assert.equal(ziel('/haus-der-jugend'), undefined, 'die Seite liegt unter derselben Adresse');
  assert.equal(ziel('/suenndag'), undefined, 'die Übersicht liegt unter derselben Adresse');
});

test('keine Weiterleitung führt auf ihre eigene Adresse', () => {
  const ohneStrich = (pfad) => pfad.replace(/^\/|\/$/g, '');
  for (const { von, nach } of weiterleitungen) {
    assert.notEqual(ohneStrich(von), ohneStrich(nach), `${von} leitet auf sich selbst`);
  }
});

test('alte Links auf einzelne Termine und Beiträge behalten ihre Nummer', () => {
  const regeln = [...lies('data/weiterleitungen.yaml').split('\nhelgoland:')[0].matchAll(/\{von: "?([^",}]+(?:\{[^}]*\}[^",}]*)?)"?, nach: "?([^"}]+)"?\}/g)]
    .filter((m) => m[1].includes('(')).map((m) => [new RegExp(`^${m[1]}/?$`), m[2]]);
  const ziel = (pfad) => { for (const [muster, nach] of regeln) { const t = muster.exec(pfad); if (t) return nach.replace('$1', t[1]); } return null; };
  assert.equal(ziel('/details/event/49779896'), '/termine/?id=49779896');
  assert.equal(ziel('/b/familiengottesdienst-an-heiligabend-mit-den-konfirmand-innen-55914747'), '/termine/?id=55914747');
  assert.equal(ziel('/b/lichterfahrt-2026-43678699/'), '/termine/?id=43678699');
  assert.equal(ziel('/details/blog/248504'), '/geschichten/?id=248504');
  assert.equal(ziel('/b/neues-vom-turm-248504'), '/geschichten/?id=248504');
  assert.equal(ziel('/details/predigt/224560'), '/predigten/');
  assert.equal(ziel('/details/event/abc'), null);
});

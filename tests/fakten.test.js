// Aufruf: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const wurzel = path.join(__dirname, '..');
const lies = (datei) => fs.readFileSync(path.join(wurzel, datei), 'utf8');
const dateien = (ordner, endung) => fs.readdirSync(path.join(wurzel, ordner), { recursive: true })
  .filter((f) => f.endsWith(endung)).map((f) => path.join(ordner, f));

// Jede Schreibweise auf die internationale Form: 04833 · 42 860 und +49 4833 42860 werden +49483342860.
const nummer = (text) => {
  const ziffern = String(text).replace(/[^+0-9]/g, '');
  return ziffern.startsWith('0') ? `+49${ziffern.slice(1)}` : ziffern;
};
const geschrieben = (text) => [...text.matchAll(/(?<![\d+])0\d{2,4}(?:[ ·/–-]+\d+)+/g)].map((m) => nummer(m[0]));

test('jedes Büro wählt die Nummer, die es anzeigt', () => {
  const bloecke = lies('data/bueros.yaml').split(/^- slug: /m).slice(1);
  assert.ok(bloecke.length >= 5);
  for (const block of bloecke) {
    const slug = block.match(/^\S+/)[0];
    const telefon = (block.match(/^  telefon: "?([^"\n]+)"?$/m) || [])[1];
    const anzeige = (block.match(/^  telefonAnzeige: "?([^"\n]+)"?$/m) || [])[1];
    assert.equal(Boolean(telefon), Boolean(anzeige), `${slug}: Nummer und Anzeige gehören zusammen`);
    if (telefon) assert.equal(nummer(telefon), nummer(anzeige), slug);
  }
  const kontakt = lies('data/kontakt.yaml');
  assert.equal(nummer(kontakt.match(/^telefon: "?([^"\n]+)"?$/m)[1]), nummer(kontakt.match(/^telefonAnzeige: (.+)$/m)[1]));
});

test('jeder Anruf-Verweis in Inhalten und Daten führt zu einer Nummer, die dort oder in den Daten steht', () => {
  const daten = dateien('data', '.yaml');
  const bekannt = new Set(daten.flatMap((d) => [...lies(d).matchAll(/^\s*telefon(?:Anzeige)?: "?([^"\n]+)"?$/gm)].map((m) => nummer(m[1]))));
  assert.ok(bekannt.has('+49483342860'), 'Kirchenbüro Wesselburen');
  let gezaehlt = 0;
  for (const datei of [...daten, ...dateien('content', '.md')]) {
    const text = lies(datei);
    const hier = new Set([...bekannt, ...geschrieben(text)]);
    for (const m of text.matchAll(/tel:([+0-9][^)\s"'<]*)/g)) {
      gezaehlt += 1;
      assert.match(m[1], /^\+49[1-9]\d+$/, `${datei}: ${m[0]} nicht in internationaler Form`);
      assert.ok(hier.has(m[1]), `${datei}: ${m[0]} gehört zu keiner bekannten Nummer`);
    }
  }
  assert.ok(gezaehlt >= 5, `nur ${gezaehlt} Anruf-Verweise gefunden`);
});

test('Menschen ohne Telefonnummer bekommen keine leere Anrufzeile', () => {
  const liste = lies('layouts/segen/list.html');
  assert.doesNotMatch(liste, /where hugo\.Data\.personen "telefon" "!=" ""/);
  assert.ok(liste.includes('{{- if and $sichtbar .telefon }}'));
});

test('die Kanäle in der Fußzeile sind die der bisherigen Websites, erfundene Adressen gibt es nicht', () => {
  const bueros = lies('data/bueros.yaml');
  const ziele = [...bueros.matchAll(/^\s+ziel: (\S+)$/gm)].map((m) => m[1]);
  assert.deepEqual(ziele.sort(), [
    'https://www.facebook.com/SanktClemensBuesum',
    'https://www.facebook.com/profile.php?id=100090256391729',
    'https://www.instagram.com/kirche.wesselburen/',
  ]);
  for (const datei of dateien('content', '.md')) {
    assert.doesNotMatch(lies(datei), /(instagram|facebook)\.com\/(kirchewesselburen|kircheneuenkirchen|kirchebuesum)|@kirchewesselburen/, datei);
  }
  assert.ok(lies('layouts/partials/footer.html').includes('{{- with $b.socials }}'));
});

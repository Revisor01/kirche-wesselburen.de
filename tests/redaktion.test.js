// Aufruf: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const wurzel = path.join(__dirname, '..');
const lies = (datei) => fs.readFileSync(path.join(wurzel, datei), 'utf8');
const kopf = (datei) => lies(datei).split(/^---$/m)[1];
const rubriken = ['besonderes', 'geschichten', 'gemeinden', 'predigten', 'termine', 'suenndag'];

test('Übersichtsseiten tragen keine Technik, die beim Speichern in der Redaktion verloren gehen könnte', () => {
  for (const r of rubriken) {
    assert.doesNotMatch(kopf(`content/${r}/_index.md`), /^(cascade|type):/m, r);
  }
  const toml = lies('hugo.toml');
  for (const [typ, pfad] of [['projekt', '{/besonderes,/besonderes/**}'], ['geschichte', '{/geschichten,/geschichten/**}'], ['predigt', '/predigten/**']]) {
    assert.ok(toml.includes(`type = "${typ}"`) && toml.includes(`path = "${pfad}"`), typ);
  }
});

test('Die eigene Gemeinde einer Seite geht den geerbten Gemeinden vor', () => {
  const vorlage = lies('layouts/partials/sichtbar.html');
  assert.ok(vorlage.includes('{{- with .Params.gemeinde }}{{ $liste = slice . }}{{ else }}{{ with .Params.gemeinden }}{{ $liste = $liste | append . }}{{ end }}{{ end -}}'));
  assert.doesNotMatch(vorlage, /with \.Params\.gemeinde \}\}\{\{ \$liste = \$liste \| append/);
});

test('Die Redaktion lädt die Hauptversion 5 ihres Werkzeugs, nicht ungeprüft jede künftige', () => {
  const seite = lies('static/admin/index.html');
  const quellen = [...seite.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(quellen, ['https://unpkg.com/@sveltia/cms@^5/dist/sveltia-cms.js', 'vorschau.js', 'redaktion.js']);
  assert.doesNotMatch(seite, /@latest|@sveltia\/cms\/dist/);
  assert.doesNotMatch(seite, /integrity=/);
});

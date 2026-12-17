// Aufruf: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const wurzel = path.join(__dirname, '..');
const lies = (datei) => fs.readFileSync(path.join(wurzel, datei), 'utf8');
const alleDateien = (ordner, endung) => fs.readdirSync(path.join(wurzel, ordner), { recursive: true })
  .filter((f) => f.endsWith(endung)).map((f) => path.join(ordner, f));

test('Monatsnamen kommen auf Deutsch: kein .Format mit Monatsnamen', () => {
  const treffer = [];
  for (const datei of alleDateien('layouts', '.html')) {
    for (const m of lies(datei).matchAll(/(?<!time)\.Format "([^"]*(?:Jan|January)[^"]*)"/g)) treffer.push(`${datei}: ${m[1]}`);
  }
  assert.deepEqual(treffer, []);
});

const css = alleDateien('assets/css', '.css').map(lies).join('\n');

test('die Gemeindefarbe trägt alle Rubriken der Gemeindeseite, nicht nur den Kirchenabschnitt', () => {
  assert.match(css, /\n\.gemeinde-seite \.section-label \{ color: var\(--a-text, var\(--akzent\)\); \}/);
});

test('die Infozeile bricht nicht bei fünf Angaben um: Spalten richten sich nach der Zahl der Angaben', () => {
  assert.doesNotMatch(css, /\.m-info-grid \{\s*grid-template-columns: repeat\(4, 1fr\);/);
  assert.match(css, /\.m-info-grid \{\s*grid-template-columns: repeat\(auto-fit, minmax\(9rem, 1fr\)\);/);
});

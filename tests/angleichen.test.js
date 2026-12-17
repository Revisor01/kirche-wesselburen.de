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

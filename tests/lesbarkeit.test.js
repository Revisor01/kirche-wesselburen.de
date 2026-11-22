// Aufruf: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const wurzel = path.join(__dirname, '..');
const lies = (datei) => fs.readFileSync(path.join(wurzel, datei), 'utf8');
const alleDateien = (ordner, endung) => fs.readdirSync(path.join(wurzel, ordner), { recursive: true })
  .filter((f) => f.endsWith(endung)).map((f) => path.join(ordner, f));

const css = alleDateien('assets/css', '.css').map(lies).join('\n');
const vorlagen = alleDateien('layouts', '.html').map(lies).join('\n');

// Ausschnitt einer Regel, deren Selektorliste genau so beginnt.
const regel = (quelle, selektor) => {
  const i = quelle.indexOf('\n' + selektor + ' {');
  assert.ok(i >= 0, `Regel ${selektor} fehlt`);
  return quelle.slice(i, quelle.indexOf('}', i));
};

test('jede Themenfarbe --c-… ohne Ersatzwert ist irgendwo festgelegt', () => {
  const benutzt = new Set([...(css + vorlagen).matchAll(/var\(--c-([a-z]+)\)/g)].map((m) => m[1]));
  const gesetzt = new Set([...css.matchAll(/--c-([a-z]+):/g)].map((m) => m[1]));
  // Gemeindefarben schreibt partials/gemeinde-farben.html aus data/gemeinden.yaml.
  for (const m of lies('data/gemeinden.yaml').matchAll(/^- slug: (\S+)/gm)) gesetzt.add(m[1]);
  // Inline am Element gesetzt, nicht im Stylesheet.
  for (const m of vorlagen.matchAll(/--c-([a-z]+):\s*\{\{/g)) gesetzt.add(m[1]);
  const fehlend = [...benutzt].filter((name) => !gesetzt.has(name));
  assert.deepEqual(fehlend, []);
});

test('Projektseiten ohne Gemeinde bekommen die Tinte des Kirchspiels als Kopffarbe', () => {
  assert.match(lies('assets/css/erscheinungsbild.css'), /--c-kirchspiel:\s*#14211F;/);
});

test('die Kirchengeschichte der Gemeindeseite steht hell mit dunkler Schrift', () => {
  const datei = lies('assets/css/sektion-gemeindeseite.css');
  const kasten = regel(datei, '.gemeinde-story');
  assert.match(kasten, /background:\s*var\(--flaeche\)/);
  assert.match(kasten, /color:\s*var\(--fg\)/);
  assert.doesNotMatch(datei, /\.gemeinde-story[^{]*\{[^}]*color:\s*(var\(--surface\)|rgba\(252)/);
});

test('die Kontaktleiste der Gemeindeseite steht hell mit dunkler Schrift', () => {
  const datei = lies('assets/css/sektion-gemeindeseite.css');
  const leiste = regel(datei, '.b-contact-bar');
  assert.match(leiste, /background:\s*var\(--flaeche\)/);
  assert.match(leiste, /color:\s*var\(--fg\)/);
  assert.doesNotMatch(datei, /\.b-contact-[a-z]+[^{]*\{[^}]*color:\s*var\(--(surface|bg)\)/);
});

test('Personenkarten im dunklen Mitmachen-Abschnitt behalten dunkle Schrift auf ihrer hellen Karte', () => {
  const datei = lies('assets/css/sektion-unterseite.css');
  assert.match(regel(datei, '.projekt-mitmachen .member-card'), /color:\s*var\(--fg\)/);
});

test('Anschrift und Zeiten in der Fußzeile sind hell genug', () => {
  const datei = lies('assets/css/sektion-fusszeile.css');
  const zeiten = regel(datei, '.footer-zeiten');
  assert.doesNotMatch(zeiten, /opacity:\s*\.[0-6]/);
  assert.match(regel(datei, '.footer-col span'), /color:\s*rgba\(252, 250, 245, \.(7[2-9]|[89]\d)\)/);
});

test('die Anruf-Karte auf Malve behält ihre helle Schrift', () => {
  const datei = lies('assets/css/sektion-lebensfeste.css');
  assert.doesNotMatch(datei, /\[data-farbwelt="rituale"\] \.ka-call-card/);
  assert.match(datei, /\[data-farbwelt="konfi"\] \.ka-call-card \{ color: var\(--fg\); \}/);
});

test('die Kontaktleiste einer Gemeindeseite nennt das Büro dieser Gemeinde', () => {
  const vorlage = lies('layouts/gemeinden/single.html');
  assert.ok(vorlage.includes('{{ range hugo.Data.bueros }}{{ if and (not $buero) (in .gemeinden $g.slug) }}{{ $buero = . }}{{ end }}{{ end }}'));
  const bueros = lies('data/bueros.yaml');
  for (const slug of ['wessel', 'neuen', 'buesum', 'urlauber', 'helgoland']) {
    assert.match(bueros, new RegExp(`gemeinden: \\[${slug}\\]`), `${slug} hat kein Büro`);
  }
});

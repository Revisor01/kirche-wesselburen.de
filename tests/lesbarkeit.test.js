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

test('Karten und Fußzeile lassen bei fünf, sechs oder neun Einträgen keinen allein in der letzten Reihe', () => {
  const datei = lies('assets/css/erscheinungsbild.css');
  for (const raster of ['.kasu-highlights', '.footer-cols']) {
    for (const n of [5, 6, 9]) {
      assert.ok(datei.includes(`${raster}:has(> :nth-child(${n}):last-child)`), `${raster} mit ${n}`);
    }
  }
  assert.match(datei, /:has\(> :nth-child\(9\):last-child\) \{ grid-template-columns: repeat\(3, 1fr\); \}/);
});

test('farbige Kästen auf Unterseiten haben dieselbe Rundung wie die Karten', () => {
  const datei = lies('assets/css/erscheinungsbild.css');
  assert.match(datei, /\n\.m-help-card, \.ka-call-card, \.kasu-resource \{ border-radius: var\(--rund\); overflow: hidden; \}/);
});

test('die Kontaktleiste steht unter ihrem Titel in drei Spalten mit Fließtextgröße', () => {
  const datei = lies('assets/css/sektion-gemeindeseite.css');
  assert.match(regel(datei, '.b-contact-col'), /font-size:\s*1rem/);
  assert.match(datei, /\.b-contact-title \{ grid-column: 1 \/ -1; \}/);
});

test('auf dem Handy stehen Menschen überall quer über die volle Breite, mit dem Gesicht im Bild', () => {
  const datei = lies('assets/css/erscheinungsbild.css');
  const breit = datei.indexOf('minmax(min(100%, 15rem), 17rem)) !important');
  const schmal = datei.indexOf('.personen-raster.personen-raster, .team .team-grid { grid-template-columns: 1fr !important; gap: .75rem; }');
  assert.ok(breit > 0 && schmal > breit, 'die Handyregel muss die feste Spaltenbreite für beide Raster überstimmen');
  assert.ok(datei.includes('.member-card .member-img img { object-position: var(--member-fokus, center); }'));
  assert.doesNotMatch(lies('assets/css/sektion-gemeindeseite.css'), /\.gemeinde-team \.member-card/);
  const karte = lies('layouts/partials/person-karte.html');
  assert.ok(karte.includes('--member-fokus: {{ . | safeCSS }}'));
  assert.ok(karte.includes('replace . "@" "@<wbr>"'), 'Mailadressen brechen am @, nicht mitten im Wort');
});

test('Formularelemente und der Blätterer nutzen Hausschrift und Tinte', () => {
  const datei = lies('assets/css/erscheinungsbild.css');
  assert.match(datei, /\nbutton, input, select, textarea \{ font-family: inherit; \}/);
  assert.match(datei, /\.df-ui \.df-ui-page, \.df-ui \.df-ui-page label \{ color: var\(--fg\);/);
});

test('Titel der Lebensfest-Karten werden nicht mitten im Wort getrennt', () => {
  assert.match(lies('assets/css/erscheinungsbild.css'), /\n\.kasu-name, \.ka-name \{ hyphens: manual; overflow-wrap: normal; \}/);
});

test('Untergrenzen: Fotonachweis im Farbkopf sichtbar, Tippflächen und Auswahlfeld groß genug, eine Hauptüberschrift', () => {
  const lies = (p) => require('node:fs').readFileSync(require('node:path').join(__dirname, '..', p), 'utf8');
  const css = lies('assets/css/erscheinungsbild.css');
  assert.match(css, /\.m-hero-foto \.bildnachweis \{ font-size: \.8125rem; position: absolute; right: \.6rem; bottom: \.6rem;/);
  assert.match(css, /@media \(pointer: coarse\) \{\s*\.pill, [^{]*\.termin-weg,[^{]*\{ min-height: 2\.75rem; \}/);
  assert.match(css, /@media \(max-width: 699px\) \{ \.switcher-auswahl select \{ font-size: 1rem;/);
  assert.match(lies('layouts/home.html'), /\{\{ if eq \$i 0 \}\}<h1 class="hero-title">\{\{ else \}\}<h2 class="hero-title">\{\{ end \}\}/);
  assert.ok(!lies('assets/js/haupt.js').includes('<h1'));
});

test('Telefon und Mail im Angabenstreifen sind antippbar, Uhrzeiten und Namen brechen nicht auseinander', () => {
  const zeile = lies('layouts/partials/infozeile.html');
  assert.ok(zeile.includes('<a href="mailto:%s">%s</a>'));
  assert.ok(zeile.includes('<a href="tel:%s">%s</a>'));
  assert.ok(zeile.includes('"${1}\\u00a0Uhr"'));
});

test('Das Terminbild im Startkopf erscheint auch auf dem iPhone mit Safari-Leisten', () => {
  const datei = lies('assets/css/nachtrag-termine.css');
  const grenze = datei.match(/@media \(max-width: 899px\) and \(max-height: (\d+)px\), \(max-height: 519px\) \{\n  \.hero-folie\.hero-folie--termin img\.hero-flyer \{ display: none; \}/);
  assert.ok(Number(grenze[1]) < 640, 'iPhones zeigen rund 660 px');
  assert.ok(!lies('assets/js/termine.js').includes('hero-kicker'), 'keine kleine Zeile über dem Termin');
});

test('Das Blätterheft passt auf schmale Bildschirme: Einzelseiten, kurze Leiste', () => {
  const heft = lies('layouts/partials/magazin.html');
  assert.match(heft, /if \(window\.innerWidth < 700\) \{\n\s+DFLIP\.defaults\.pageMode = 1;\n\s+DFLIP\.defaults\.hideControls = /);
});

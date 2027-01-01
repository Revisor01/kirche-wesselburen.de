// Feinschliff der Gestaltung: Lesespalte, Köpfe, Personen, Menü. Aufruf: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const lies = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const css = lies('assets/css/erscheinungsbild.css');

test('Lesetexte: eine Spalte in Textgröße mit höchstens 34rem, auf Predigt, Geschichte und Inhaltsseite mit Randspalte', () => {
  assert.match(css, /\.seite-body > \*, \.kasu-body:not\(\.kasu-wissen__fragen\) > \* \{ max-width: 34rem; \}/);
  assert.match(css, /\.seite-body, \.seite-body p,[^{]*\{ font-size: var\(--t-text\); line-height: 1\.7; \}/);
  assert.match(css, /@media \(min-width: 1100px\) \{\n  \.lese:has\(> \.lese-rand\) \{ grid-template-columns: minmax\(0, 34rem\) minmax\(0, 22rem\); justify-content: space-between; \}\n  \.lese-rand \{ position: sticky;/);
  for (const datei of ['layouts/predigt/single.html', 'layouts/geschichte/single.html', 'layouts/page.html']) {
    const l = lies(datei);
    assert.match(l, /<div class="container-x lese">\n\s+<div class="[^"]*seite-body[^"]*lese-text">/, datei);
    assert.match(l, /<aside class="lese-rand[^"]*" aria-label="[^"]+">/, datei);
  }
});

test('Predigt nennt am Rand Datum, Bibeltext und Prediger:in; die Inhaltsseite ihr Verzeichnis erst ab drei Abschnitten', () => {
  const p = lies('layouts/predigt/single.html');
  for (const feld of ['Gehalten am', 'Anlass', 'Bibeltext', 'Predigt']) assert.ok(p.includes(`<dt>${feld}</dt>`), feld);
  assert.equal(p.match(/Alle Predigten/g).length, 1);
  assert.match(lies('layouts/page.html'), /if ge \(len \(findRE `<h2` \.\)\) 3 \}\}\n\s+<aside class="lese-rand lese-inhalt"/);
});

test('Abschnitte mit Überschrift und Text ohne Bild stehen ab 1100 px zweispaltig', () => {
  assert.ok(lies('layouts/partials/baustein.html').includes('{{ else if and $b.titel $b.text }} kasu-section--text{{ end }}'));
  assert.match(css, /\.kasu-section--text > \.container-x, \.projekt-body:has\(> h2:first-child\) \{ display: grid; grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1fr\);/);
});

test('Gemeindeseite: Kirchenfoto im Farbkopf, keine Anschrift im Kopf, das Kopfbild nicht noch einmal in der Geschichte', () => {
  const l = lies('layouts/gemeinden/single.html');
  assert.match(l, /"knoepfe" \(slice[^\n]+\n\s+"foto" \(cond \(ne \.Params\.hero nil\) \(dict "src" \.Params\.hero/);
  assert.ok(!l.includes('"spalte"'));
  assert.ok(l.includes('{{ with .Params.storyBild }}'));
  assert.ok(!l.includes('.Params.storyBild | default .Params.hero'));
  assert.match(css, /\.gemeinde-story \.m-story-text > \.bild-figur \+ \.bild-figur \{ grid-column: 2; \}/);
});

test('Abschnittskopf: Titel in der großen Stufe über die volle Breite, Anriss darunter mit höchstens 60 Zeichen', () => {
  assert.match(css, /\.kasu-section-head\.kasu-section-head \{ display: block;/);
  assert.match(css, /\.kasu-section-head \.kasu-section-title\.kasu-section-title \{ font-size: var\(--t-gross\);[^}]*text-wrap: balance; \}/);
  assert.match(css, /\.kasu-section-head \.kasu-section-intro\.kasu-section-intro \{[^}]*max-width: 60ch;/);
});

test('Personen erscheinen überall als dieselbe Karte; ohne Foto stehen die Anfangsbuchstaben auf der Gemeindefarbe', () => {
  const b = lies('layouts/partials/baustein.html');
  assert.ok(!b.includes('kasu-contact-card'));
  assert.ok(b.includes('<div class="team-grid personen-raster">'));
  assert.equal(b.match(/partial "person-karte\.html"/g).length, 2);
  const k = lies('layouts/partials/person-karte.html');
  assert.match(k, /\{\{- else \}\}\n[^\n]*\n\s+<span class="member-initialen" aria-hidden="true">\{\{ \$initialen \}\}<\/span>/);
  assert.ok(k.includes('(substr (index $teile 0) 0 1) (cond (gt (len $teile) 1) (substr (index (last 1 $teile) 0) 0 1) "")'));
  assert.match(css, /\.personen-raster\.personen-raster, \.gemeinde-team \.team-grid \{\n  grid-template-columns: repeat\(auto-fit, minmax\(min\(100%, 15rem\), 17rem\)\) !important;/);
  assert.match(css, /\.member-initialen \{ position: absolute; inset: 0; display: grid; place-items: center;/);
});

test('Mitmachen: Text links, Personenkarten in fester Breite rechts', () => {
  const l = lies('layouts/projekt/single.html');
  assert.match(l, /<div class="projekt-mitmachen__text">\n\s+<h2>/);
  assert.ok(l.includes('<div class="team-grid personen-raster projekt-person">'));
  assert.match(css, /@media \(min-width: 900px\) \{\n  \.projekt-mitmachen > \.container-x \{ display: grid; grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1fr\);/);
});

test('Unterseiten auf den fünf Stufen: Titel, Abschnittstitel, Kartentitel, Fließtext und Kleines je eine Regel; kein Fließtext unter der Textstufe', () => {
  const block = css.slice(css.indexOf('/* ---- Unterseiten auf den fünf Schriftstufen'));
  assert.match(block, /\.m-story \.m-story-headline, \.m-karte \.m-karte-titel, \.m-stimmen \.m-stimmen-titel, \.m-help \.m-help-title[^{]*\{ font-size: var\(--t-gross\);/);
  const text = block.match(/\n\.m-story-text\.m-story-text,[^{]*\{ font-size: var\(--t-text\); \}/);
  assert.ok(text);
  for (const klasse of ['.kasu-hl-text', '.kasu-wissen__block', '.frage__antwort', '.m-karte-body', '.b-contact-col']) assert.ok(text[0].includes(klasse), klasse);
  assert.doesNotMatch(block.split('/* Rubrik über Abschnittstiteln')[0], /font-size: (?!var\(--t-(titel|gross|karte|text|klein)\))/);
  assert.match(block, /\.m-label\.m-label, \.m-stimmen \.m-label \{[^}]*color: color-mix\(in srgb, var\(--akzent\) 88%, var\(--fg\)\); \}/);
});

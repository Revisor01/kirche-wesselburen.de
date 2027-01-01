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

const navi = require('../assets/js/navi.js');

test('Menütitel kommt aus der Leiste: Kurzform vor dem ersten Namen, Leerraum bereinigt', () => {
  const logo = (treffer) => ({ querySelector: (s) => (treffer[s] ? { textContent: treffer[s] } : null) });
  assert.equal(navi.titelAusLeiste(logo({ '.nav-logo__kurz': ' Wesselburen ·\n Neuenkirchen ', '.nav-logo__ort': 'Kirchengemeinde Wesselburen' })), 'Wesselburen · Neuenkirchen');
  assert.equal(navi.titelAusLeiste(logo({ '.nav-logo__ort': 'St. Clemens' })), 'St. Clemens');
  assert.equal(navi.titelAusLeiste(logo({})), '');
  assert.equal(navi.titelAusLeiste(null), '');
});

test('Offenes Menü legt den Rest der Seite still, geschlossen sich selbst; Skripte bleiben unberührt', () => {
  const overlay = { tagName: 'DIV', inert: true };
  const kopf = { tagName: 'HEADER', inert: false };
  const inhalt = { tagName: 'MAIN', inert: false };
  const skript = { tagName: 'SCRIPT' };
  navi.stilllegen([kopf, inhalt, skript, overlay], overlay, true);
  assert.deepEqual([kopf.inert, inhalt.inert, overlay.inert, 'inert' in skript], [true, true, false, false]);
  navi.stilllegen([kopf, inhalt, skript, overlay], overlay, false);
  assert.deepEqual([kopf.inert, inhalt.inert, overlay.inert], [false, false, true]);
});

test('Menü: Dialog mit aria-controls am Knopf, Fokus auf den ersten Eintrag und zurück zum Knopf', () => {
  const js = lies('assets/js/navi.js');
  assert.ok(js.includes("burger.setAttribute('aria-controls', 'mobile-nav');"));
  assert.ok(js.includes("overlay.setAttribute('role', 'dialog');"));
  assert.ok(js.includes('if (offen) (ersterEintrag(koerper) || schliessen).focus();'));
  assert.ok(js.includes('else if (zurueck) burger.focus();'));
  assert.ok(!js.includes('Kirchspiel <span>West</span>'));
});

test('Gottesdienstknopf: kein Block im Knopf, Zustand und Ziel benannt, Kennungen unverändert, 44 px hoch', () => {
  const h = lies('layouts/partials/header.html');
  assert.match(h, /<button class="nav-live" id="navLive" type="button" hidden aria-expanded="false" aria-controls="navLivePop">\n\s+<span class="visually-hidden">Nächster Gottesdienst: <\/span><span id="navLiveLabel">Nächster Gottesdienst<\/span>\n\s+<\/button>/);
  for (const id of ['navLivePop', 'navLivePopDate', 'navLivePopRows']) assert.equal(h.split(`id="${id}"`).length, 2, id);
  assert.doesNotMatch(h, /<button class="nav-live"[\s\S]*?<div[\s\S]*?<\/button>/);
  assert.match(css, /\.nav-live \{ min-height: 2\.75rem; \}/);
  assert.match(css, /\.nav-live\.open \+ \.nav-live-pop \{ opacity: 1;/);
  const js = lies('assets/js/navi.js');
  assert.ok(js.includes("live.setAttribute('aria-expanded', live.classList.contains('open') ? 'true' : 'false');"));
  assert.ok(js.includes("if (live && live.classList.contains('open')) { live.classList.remove('open'); live.focus(); }"));
});

test('Kleines: Heftknopf als gewöhnlicher Knopf, Predigtliste im Raster mit umbrechenden Angaben, letzte Predigt zweispaltig', () => {
  const magazin = lies('layouts/partials/magazin.html');
  assert.ok(magazin.includes('<a class="btn" href="{{ . }}" target="_blank" rel="noopener">'));
  assert.ok(!magazin.includes('m-magazine-open'));
  assert.match(css, /\.pred-eintrag\.pred-eintrag \{ grid-template-columns: 5\.5rem minmax\(0, 24rem\) minmax\(0, 1fr\);/);
  assert.match(css, /\.pred-meta\.pred-meta \{ flex-direction: row; flex-wrap: wrap;[^}]*text-align: left;/);
  assert.match(css, /\.pred-meta > \* \{ min-width: 0; overflow-wrap: anywhere; \}/);
  assert.match(css, /\.sermon-grid:not\(:has\(\.sermon-img-wrap\)\) > div \{ display: grid; grid-template-columns: 1fr 1fr;/);
});

test('Predigt: Zwischentitel rücken auf die zweite Ebene, wenn der Text keine hat', () => {
  const v = lies('layouts/predigt/single.html');
  assert.ok(v.includes('{{- if not (findRE `<h2[ >]` $text 1) }}{{ $text = replaceRE `<(/?)h3([ >])` `<${1}h2$2` $text | safeHTML }}{{ end }}'));
  assert.ok(v.includes('<div class="seite-body predigt-text lese-text">{{ $text }}</div>'));
  assert.match(css, /\.predigt-text h2 \{ font-size: var\(--t-karte\);/);
});

test('Sprunglink bleibt in der kleinen Schriftstufe eine Tippfläche von 44 px', () => {
  assert.match(css, /\.skip-link \{ display: inline-flex; align-items: center; min-height: 2\.75rem; \}/);
});

test('Team der Gemeindeseite: genau drei Karten stehen ab 1400 px neben der Überschrift', () => {
  const s = '.gemeinde-team > .container-x:has(.member-card:nth-child(3)):not(:has(.member-card:nth-child(4)))';
  assert.ok(css.includes(`@media (min-width: 1400px) {\n  ${s} { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);`));
  assert.ok(css.includes(`${s} > .team-grid { grid-column: 2; grid-row: 1 / span 3; margin-top: 0; grid-template-columns: repeat(3, minmax(0, 1fr)) !important; }`));
});

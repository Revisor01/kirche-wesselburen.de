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

test('über Abschnittsüberschriften steht keine kleine Zeile: nicht in Vorlagen, Stilen, Inhalten oder der Redaktion', () => {
  const klasse = /class="[^"]*\b(?:kasu-|kw-)?section-label\b|class="m-label\b|ka-overline/;
  for (const datei of alleDateien('layouts', '.html')) assert.doesNotMatch(lies(datei), klasse, datei);
  assert.doesNotMatch(css, /\.(?:kasu-|kw-)?section-label\b|\.m-label\b|\.ka-overline\b/);
  for (const datei of alleDateien('content', '.md')) {
    const kopf = lies(datei).split(/^---$/m)[1] || '';
    assert.doesNotMatch(kopf, /\n  label:/, datei);
    if (datei.endsWith('_index.md')) assert.doesNotMatch(kopf, /\noverline:/, datei);
  }
  const felder = lies('static/admin/config.yml').split('\n').filter((z) => z.includes('Kleine Zeile über der Überschrift'));
  assert.deepEqual(felder, ['    label: Kleine Zeile über der Überschrift'], 'nur im Kopf der einzelnen Seiten');
  assert.doesNotMatch(lies('static/admin/vorschau.js'), /section-label|m-label/);
  for (const datei of alleDateien('content/geschichten', '.md')) assert.doesNotMatch(lies(datei), /^anlass:/m, datei);
  for (const datei of ['layouts/partials/geschichte-karte.html', 'layouts/geschichte/single.html', 'assets/js/geschichten.js']) assert.doesNotMatch(lies(datei), /anlass|karte-label|overline/i, datei);
});

test('die Infozeile bricht nicht bei fünf Angaben um: Spalten richten sich nach der Zahl der Angaben', () => {
  assert.doesNotMatch(css, /\.m-info-grid \{\s*grid-template-columns: repeat\(4, 1fr\);/);
  assert.match(css, /\.m-info-grid \{\s*grid-template-columns: repeat\(auto-fit, minmax\(9rem, 1fr\)\);/);
});

const vorlagen = alleDateien('layouts', '.html').map(lies).join('\n');

test('Lebensfeste stehen höchstens zu dritt in einer Reihe, nie in sechs schmalen Spalten', () => {
  assert.doesNotMatch(css, /grid-template-columns: repeat\(var\(--anzahl\), 1fr\)/);
});

test('Gemeindekacheln ohne Laufnummer, und die Übersicht /gemeinden/ zeigt dieselben Kacheln', () => {
  assert.doesNotMatch(vorlagen, /gem-num/);
  assert.match(lies('layouts/home.html'), /partial "gemeinde-kacheln\.html"/);
  assert.match(lies('layouts/gemeinden/section.html'), /partial "gemeinde-kacheln\.html" \(dict "gemeinden" [^)]+\) "mitClaim" true\)/);
});

test('der Kopf auf dem Telefon nennt die Gemeinden der Website, nicht „Kirchspiel West“', () => {
  assert.doesNotMatch(css, /content: 'Kirchspiel West'/);
  assert.match(lies('layouts/partials/header.html'), /<span class="nav-logo__kurz">\{\{ delimit \(apply \$aktive "index" "\." "name"\) " · " \}\}<\/span>/);
});

test('Lesetext der Gemeinde- und Musikseiten in der Grundschrift, nur der Anriss in Spectral', () => {
  const css = fs.readFileSync(path.join(wurzel, 'assets/css/erscheinungsbild.css'), 'utf8');
  assert.match(css, /\.m-story-text > p:not\(:first-child\), \.m-story-text > ul, \.m-story-text > ol \{\n  font-family: 'Barlow'/);
});

test('Haus der Jugend, Kita und Haltung haben den Farbkopf wie Musik', () => {
  for (const seite of ['haus-der-jugend', 'kita', 'haltung', 'musik']) {
    const text = fs.readFileSync(path.join(wurzel, `content/${seite}.md`), 'utf8');
    assert.match(text.split('---')[1], /^kopf: farbe$/m, seite);
    assert.match(text.split('---')[1], /^kopffarbe: [a-z]+$/m, seite);
  }
});

test('Ansprechpersonen ohne Datensatz bekommen dieselbe Personenkarte', () => {
  assert.ok(!fs.existsSync(path.join(wurzel, 'layouts/partials/person.html')));
  assert.match(lies('layouts/projekt/single.html'), /partial "person-karte\.html" \(dict "person" \(\.daten \| default \(dict "name" \.name "rolle" \.rolle\)\)\)/);
  assert.doesNotMatch(lies('assets/css/haupt.css'), /^\.person \{/m);
});

test('Predigttitel ohne Sonntag oder Anlass, der steht im eigenen Feld', () => {
  const dateien = fs.readdirSync(path.join(wurzel, 'content/predigten')).filter((d) => /^\d/.test(d));
  assert.ok(dateien.length >= 32);
  for (const d of dateien) {
    const titel = lies(`content/predigten/${d}`).match(/^title: (.*)$/m)[1];
    assert.doesNotMatch(titel, / - | — /, d);
  }
  for (const vorlage of ['layouts/predigt/single.html', 'layouts/predigten/list.html', 'layouts/partials/letzte-predigt.html']) {
    assert.match(lies(vorlage), /\.Params\.anlass/, vorlage);
  }
  assert.ok(!fs.existsSync(path.join(wurzel, 'data/predigten.json')));
});

test('Gemeindeseiten zeigen Termine ohne wöchentliche Gruppen, Besonderes zuerst', () => {
  assert.match(lies('layouts/gemeinden/single.html'), /<div class="event-grid" data-termine data-ohne-gruppen data-highlights-zuerst\n/);
  const muster = new RegExp(lies('assets/js/termine.js').match(/var REGELMAESSIG = \/(.*)\/i;/)[1], 'i');
  for (const t of ['Kinderflötenunterricht', 'Pfadfindertreffen', 'Kinderchor', 'Kantorei', 'Café International', 'Café Clemens – dor mutt ick hen!']) assert.ok(muster.test(t), t);
  for (const t of ['Christvesper', 'Gottesdienst zum 4. Advent', 'Orgelführung', 'Mohltied-Gottesdienst']) assert.ok(!muster.test(t), t);
});

test('In der Übersicht führt die neueste Geschichte über die ganze Breite, auch nach dem Filtern', () => {
  const css = lies('assets/css/sektion-geschichten.css');
  assert.ok(css.includes('.gesch-raster:not(.gesch-raster--start) .gesch-karte:nth-child(1 of .gesch-karte:not([hidden])) { grid-column: 1 / -1; }'));
});

test('Eine Geschichte trägt den Farbkopf mit Foto, Monat und Jahr stehen am Ende', () => {
  const v = lies('layouts/geschichte/single.html');
  assert.match(v, /partial "seitenkopf\.html" \(dict "seite" \. "art" "farbe"/);
  assert.ok(v.includes('{{ time.Format "January 2006" .Date -}}'));
  assert.ok(!v.includes('gesch-kopf'));
});

test('Das Bild einer Predigt steht im Farbkopf neben dem Text, nicht darunter', () => {
  const l = lies('layouts/predigt/single.html');
  assert.match(l, /"art" "farbe" "farbe" "var\(--c-predigt\)"[\s\S]*"foto" \(dict "extern" \./);
  assert.doesNotMatch(l, /predigt-bild/);
  assert.match(lies('layouts/partials/seitenkopf.html'), /\{\{ if \.extern \}\}\n\s+<img src="\{\{ \.extern \}\}"/);
});

test('Die Kopffarbe im Farbkopf kommt als CSS an, nicht als ZgotmplZ', () => {
  assert.match(lies('layouts/partials/seitenkopf.html'), /style="--c-this: \{\{ \. \| safeCSS \}\}"/);
});

test('Die Farbe der Personenkarte kommt als CSS an, nicht als ZgotmplZ', () => {
  assert.match(lies('layouts/partials/person-karte.html'), /style="--member-c: \{\{ \$farbe \| default "var\(--fg\)" \| safeCSS \}\}"/);
});

test('Der Hinweis-Knopf in „Gut zu wissen“ darf auf eine Telefonnummer zeigen', () => {
  assert.match(lies('layouts/partials/baustein.html'), /<a class="kasu-wissen__knopf" href="\{\{ \. \| safeURL \}\}"/);
  assert.match(lies('content/segen/abschied.md'), /ziel: tel:\+4948334286/);
});

test('Karten und Köpfe zählen nicht mit 01, 02, 03 durch', () => {
  for (const f of ['layouts/partials/kasualien.html', 'layouts/partials/lebensfest-karte.html', 'layouts/segen/single.html', 'layouts/partials/baustein.html']) {
    assert.ok(!lies(f).includes('%02d'), f);
  }
  assert.ok(!lies('static/admin/vorschau.js').includes("padStart(2, '0') + ' — '"));
});

test('Der Hero trägt keine Koordinaten- und Kirchenkreiszeile und keine Tafel', () => {
  const home = lies('layouts/home.html');
  assert.ok(!home.includes('54.2094'));
  assert.ok(!home.includes('hero-top-right'));
  assert.ok(home.includes('<a href="#woche" class="hero-link">Was diese Woche ansteht</a>'));
  assert.ok(!lies('assets/css/erscheinungsbild.css').includes('background: var(--tafel'));
});

test('Startseiten-Abschnitte wiederholen ihre Überschrift nicht in einer Überzeile', () => {
  for (const [f, zeile] of [['layouts/home.html', 'Als Nächstes'], ['layouts/home.html', 'Was uns ausmacht'], ['layouts/home.html', 'Unsere Kirchen'],
    ['layouts/partials/geschichten-start.html', 'Aktuelles'], ['layouts/partials/letzte-predigt.html', 'Zum Nachlesen'], ['layouts/partials/team.html', 'Wer wir sind']]) {
    assert.ok(!lies(f).includes(`<div class="section-label">${zeile}</div>`), `${f}: ${zeile}`);
  }
  assert.ok(!lies('layouts/partials/geschichten-start.html').includes('nicht in Zahlen'));
});

test('Der Gottesdienstknopf ragt bei zwei Gemeindenamen nicht aus der Leiste', () => {
  assert.match(lies('assets/css/sektion-navigation.css'), /@media \(max-width: 1519px\) \{ \.nav-inner:has\(\.nav-logo--mehrere\) \.nav-live-huelle \{ display: none !important; \} \}/);
});

test('Markenzeichen zeigen den nächsten Termin aus ChurchDesk und tragen keine alten Kartenregeln mehr', () => {
  assert.ok(lies('layouts/partials/projekt-kachel.html').includes('<p class="mz-termin" data-mz-termin hidden></p>'));
  assert.ok(lies('assets/js/termine.js').includes("zeile.textContent = markenzeichenText(t);"));
  assert.ok(lies('assets/js/termine.js').includes("return 'Nächster Termin: ' + wannKurz(t);"));
  for (const f of alleDateien('assets/css', '.css')) assert.ok(!/\.usp-/.test(lies(f)), f);
});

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

const konfig = lies('static/admin/config.yml');
const kopfDerKonfig = konfig.slice(0, konfig.indexOf('\ncollections:'));

test('Speichern geht über einen Pull Request, weil der Hauptzweig keine direkten Änderungen annimmt', () => {
  assert.match(kopfDerKonfig, /^publish_mode: preview$/m);
  assert.match(kopfDerKonfig, /^ {2}squash_merges: true$/m);
  assert.match(kopfDerKonfig, /^ {2}branch: main$/m);
  assert.doesNotMatch(konfig, /direct_publish|direct_asset_changes/);
  assert.doesNotMatch(konfig, /^ {2}publish_mode:/m);
});

test('Änderungen aus der Redaktion tragen eine deutsche Betreffzeile nach Conventional Commits', () => {
  for (const art of ['create', 'update', 'delete', 'uploadMedia', 'updateMedia', 'deleteMedia']) {
    assert.match(kopfDerKonfig, new RegExp(`^ {4}${art}: 'content: .+'$`, 'm'), art);
  }
});

const abschnitt = (anfang, ende) => {
  const von = konfig.indexOf(anfang);
  assert.ok(von >= 0, anfang);
  const bis = ende ? konfig.indexOf(ende, von + anfang.length) : -1;
  return konfig.slice(von, bis > von ? bis : undefined);
};

test('Die Konfiguration nutzt nur Angaben, die die Redaktion auch auswertet', () => {
  assert.doesNotMatch(konfig, /^ {4}description:/m);
  assert.doesNotMatch(konfig, /widget: hidden[^\n]*required|required[^\n]*widget: hidden/);
});

test('Jede Sammlung erklärt in einer Zeile, wofür sie da ist', () => {
  const sammlungen = konfig.split(/^(?=- name: )/m).slice(1);
  assert.equal(sammlungen.length, 13);
  const texte = {};
  for (const s of sammlungen) {
    const name = s.match(/^- name: (.+)$/m)[1];
    const text = s.match(/^ {2}description: '(.+)'$/m);
    assert.ok(text, name);
    assert.ok(text[1].length <= 110, `${name}: ${text[1].length} Zeichen`);
    texte[name] = text[1];
  }
  for (const name of ['startseite', 'geschichten', 'gemeinden', 'predigten']) assert.match(texte[name], /ChurchDesk/, name);
});

test('Anschrift, Öffnungszeit, Anreise und Karte einer Gemeinde lassen sich in der Redaktion pflegen', () => {
  const formular = abschnitt('    file: data/gemeinden.yaml', '\n  - name: bueros');
  for (const feld of ['adresse', 'oeffnung', 'anreise', 'karte']) {
    assert.match(formular, new RegExp(`^ {6}- name: ${feld}\\n(?: {8}.*\\n)*? {8}hint: '.*Gemeindeseite.*'$`, 'm'), feld);
  }
});

test('Gemeinden und Schwerpunkte einer Person lassen sich in der Redaktion pflegen', () => {
  const formular = abschnitt('    file: data/personen.yaml', '\n  - name: kontakt');
  assert.match(formular, /^ {6}- name: gemeinden\n(?: {8}.*\n)*? {8}multiple: true$/m);
  assert.match(formular, /^ {6}- name: fokus$/m);
  for (const kurz of ['wessel', 'neuen', 'buesum', 'urlauber', 'helgoland']) assert.ok(formular.includes(`value: ${kurz}}`), kurz);
});

test('Die Auswahl „Gemeinde“ nennt alle fünf Gemeinden und keine Farben', () => {
  const felder = [...konfig.matchAll(/^ {2}- name: gemeinde\n(?: {4}.*\n)+/gm)].map((m) => m[0]);
  assert.equal(felder.length, 5);
  for (const feld of felder) {
    const werte = [...feld.matchAll(/^ {6}value: (\S+)$/gm)].map((m) => m[1]).filter((w) => w !== "''");
    assert.deepEqual(werte, ['wessel', 'neuen', 'buesum', 'urlauber', 'helgoland']);
  }
  assert.doesNotMatch(konfig, /label: (Wesselburen|Neuenkirchen|Büsum|Urlauberseelsorge|Helgoland) \(/);
});

test('Jedes Bildfeld erinnert an Einwilligung und Bildnachweis', () => {
  const satz = 'Bitte nur Bilder, auf denen niemand zu erkennen ist oder deren Veröffentlichung die Abgebildeten zugestimmt haben (bei Kindern und Jugendlichen immer die Sorgeberechtigten). Bildnachweis eintragen.';
  const bildfelder = konfig.split('widget: image').length - 1;
  assert.equal(bildfelder, 25);
  assert.equal(konfig.split(`${satz}'`).length - 1, bildfelder);
  assert.ok(lies('scripts/pruefe-cms-felder.py').includes(`BILDHINWEIS = '${satz}'`));
});

test('Die Hilfeseite sagt, was hier gepflegt wird und was in ChurchDesk', () => {
  const vm = require('node:vm');
  const seiten = [];
  const h = (art, props, ...kinder) => ({ art, props, kinder: kinder.flat() });
  const CMS = { registerFieldType() {}, registerEditorComponent() {}, registerCustomPage: (seite) => seiten.push(seite) };
  vm.runInNewContext(lies('static/admin/redaktion.js'), { window: { h, CMS }, document: { createElement: () => ({}), head: { appendChild() {} } } });
  assert.equal(seiten.length, 1);
  assert.deepEqual([seiten[0].id, seiten[0].label], ['hilfe', 'Hilfe']);
  const text = JSON.stringify(seiten[0].component());
  for (const wort of ['Entwurf speichern', 'Veröffentlichen', 'Entwürfe', 'Startseite', 'Was uns besonders macht', 'Geschichten', 'Gemeinden', 'Segen', 'Predigten', 'Weitere Seiten', 'Sünndag', 'Verwaltung', 'Sorgeberechtigten', 'Bildnachweis']) {
    assert.ok(text.includes(wort), wort);
  }
  const churchdesk = text.slice(text.indexOf('in ChurchDesk gepflegt'), text.indexOf('"Bilder"'));
  for (const wort of ['Termine', 'Gottesdienste', 'Meldungen', 'Blog', 'Predigten']) assert.ok(churchdesk.includes(wort), wort);
});

test('Die Hilfeseite erklärt jedes Stichwort, das die Website in ChurchDesk-Terminen auswertet', () => {
  const hilfe = lies('static/admin/redaktion.js');
  const abschnitt = hilfe.slice(hilfe.indexOf("['Stichworte in ChurchDesk-Terminen'"), hilfe.indexOf("['Bilder'"));
  for (const wort of ['KAT:', 'Highlight', 'Slider', 'Ausgebucht', 'Geändert', 'ANMELDUNG:', 'URL:', 'Abgesagt:', 'Fällt aus:', 'Entfällt:', 'KAT: Blog', 'sechs Wochen', 'Höchstens drei']) {
    assert.ok(abschnitt.includes(wort), wort);
  }
  const abruf = lies('assets/js/churchdesk.js');
  for (const marke of ["'highlight'", "'slider'", "'ausgebucht'", "'geändert'", 'ANMELDUNG:', 'URL:', 'abgesagt|fällt aus|entfällt', 'var VORLAUF = 42 *', 'var HOECHSTENS_VORN = 3;']) {
    assert.ok(abruf.includes(marke), marke);
  }
});

test('Die Hilfeseite erklärt die Stichworte für Beiträge: Blog, Meldung und Wichtig samt Fristen', () => {
  const hilfe = lies('static/admin/redaktion.js');
  const abschnitt = hilfe.slice(hilfe.indexOf("['Stichworte in ChurchDesk-Beiträgen'"), hilfe.indexOf("['Bilder'"));
  for (const wort of ['KAT: Blog', 'KAT: Meldung', 'KAT: Meldung, Wichtig', '14 Tage', 'zwölf Monate', 'Kategorie der Gemeinde', 'nur eine']) {
    assert.ok(abschnitt.includes(wort), wort);
  }
  const meldungen = lies('assets/js/meldungen.js');
  for (const marke of ["'meldung'", "'wichtig'", 'var FRIST = 14 * TAG;', 'var ARCHIV = 365 * TAG;']) assert.ok(meldungen.includes(marke), marke);
  assert.ok(!hilfe.includes('Meldungen und Blog-Beiträge: Sie erscheinen von selbst zwischen den Geschichten'));
});

// Aufruf: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const wurzel = path.join(__dirname, '..');
const konfig = fs.readFileSync(path.join(wurzel, 'static/admin/config.yml'), 'utf8');

const ladeVorschau = () => {
  const vorlagen = {};
  const stile = [];
  const h = (art, props, ...kinder) => ({ art, props: props || {}, kinder: kinder.flat() });
  const window = {
    h,
    createClass: (spec) => spec,
    CMS: { registerPreviewTemplate: (name, k) => { vorlagen[name] = k; }, registerPreviewStyle: (s) => stile.push(s) },
  };
  const fetch = () => Promise.resolve({ ok: false });
  vm.runInNewContext(fs.readFileSync(path.join(wurzel, 'static/admin/vorschau.js'), 'utf8'), { window, fetch });
  return { vorlagen, stile, bausteine: window.vorschauBausteine };
};

test('Die Vorschau zeichnet jeden Baustein-Typ der Redaktion', () => {
  const block = konfig.slice(konfig.indexOf('&bausteine'), konfig.indexOf('\n- name:', konfig.indexOf('&bausteine')));
  const typen = [...block.matchAll(/^    - name: ([a-z]+)$/gm)].map((m) => m[1]);
  assert.ok(typen.length >= 14, `nur ${typen.length} Typen gefunden`);
  assert.deepEqual([...ladeVorschau().bausteine].sort(), [...typen].sort());
});

test('Jede Sammlung mit Bausteinen hat eine Vorschau mit dem Stylesheet der Website', () => {
  const { vorlagen, stile } = ladeVorschau();
  const sammlungen = [];
  let aktuell = null;
  for (const zeile of konfig.split('\n')) {
    const m = zeile.match(/^- name: ([a-z]+)$/);
    if (m) aktuell = m[1];
    if (/^  - (&|\*)bausteine$/.test(zeile)) sammlungen.push(aktuell);
  }
  assert.deepEqual(sammlungen.sort(), ['besonderes', 'gemeinden', 'segen', 'seiten']);
  for (const s of sammlungen) assert.ok(vorlagen[s], s);
  assert.ok(stile.includes('/admin/vorschau.css'));
  assert.ok(fs.readFileSync(path.join(wurzel, 'static/admin/index.html'), 'utf8').includes('<script src="vorschau.js">'));
  assert.ok(fs.readFileSync(path.join(wurzel, 'layouts/partials/head.html'), 'utf8').includes('partial "vorschau-daten.html"'));
});

test('Die Bausteinliste liest den Typ aus typ', () => {
  assert.match(konfig, /name: bausteine\n(?: {4}.*\n)*? {4}typeKey: typ\n/);
});

test('Ein Klick in die Vorschau führt zum Feld: Bausteine und Seitenkopf tragen ihren Feldpfad', () => {
  const js = fs.readFileSync(path.join(wurzel, 'static/admin/vorschau.js'), 'utf8');
  assert.match(js, /'data-key-path'/);
  assert.match(js, /kp\('bausteine\.' \+ i, erstes\)/);
  for (const feld of ['titel', 'intro', 'text']) assert.ok(js.includes(`kp(p, '${feld}')`), feld);
  for (const feld of ['title', 'body']) assert.ok(js.includes(`kp('', '${feld}')`), feld);
});

test('Der Bearbeitungsbereich ist gegliedert und speichert die Gliederung nicht mit', () => {
  const js = fs.readFileSync(path.join(wurzel, 'static/admin/redaktion.js'), 'utf8');
  assert.match(js, /registerFieldType\('abschnitt'/);
  assert.match(js, /id: 'frage'/);
  assert.ok(fs.readFileSync(path.join(wurzel, 'static/admin/index.html'), 'utf8').includes('<script src="redaktion.js">'));
  assert.match(konfig, /^output:\n  omit_empty_optional_fields: true$/m);
  for (const s of ['segen', 'besonderes', 'gemeinden', 'seiten', 'predigten', 'geschichten']) {
    const ab = konfig.indexOf(`\n- name: ${s}\n`);
    const felder = konfig.slice(konfig.indexOf('\n  fields:', ab) + 1, konfig.indexOf('\n- name:', ab + 5));
    assert.match(felder, /^  fields:(?: &[a-z]+)?\n  - name: abschnitt_kopf\n/, s);
  }
  const abschnitte = [...konfig.matchAll(/- name: (abschnitt_[a-z]+)\n\s+label: [^\n]+\n\s+widget: abschnitt\n\s+required: false\n/g)];
  assert.ok(abschnitte.length >= 25, `nur ${abschnitte.length} Abschnitte`);
});

test('Die Listen der Verwaltung sind ganze Dateien', () => {
  for (const datei of ['gemeinden', 'bueros', 'orte', 'personen']) {
    const ab = konfig.indexOf(`file: data/${datei}.yaml`);
    const ende = konfig.indexOf('\n    file: ', ab + 10);
    const block = konfig.slice(ab, ende === -1 ? undefined : ende);
    assert.match(block, /\n {6}root: true\n/, datei);
  }
});

test('Die Vorschau-Daten einer Ausgabe enthalten nur Menschen und Bilder, die sie selbst zeigt', () => {
  const vorlage = fs.readFileSync(path.join(wurzel, 'layouts/partials/vorschau-daten.html'), 'utf8');
  assert.ok(vorlage.includes('{{- range site.Pages }}{{ if partial "sichtbar.html" . }}'));
  assert.ok(vorlage.includes('{{- if or $aktiv (in $text (printf "%q" $p.name)) -}}'));
  assert.ok(vorlage.includes('(in $verwendet .Name) -}}'));
  const pruefung = fs.readFileSync(path.join(wurzel, 'scripts/pruefe-ruhende-gemeinden.py'), 'utf8');
  assert.ok(pruefung.includes("glob.glob('public/**/*.json', recursive=True)"));
  assert.ok(pruefung.includes("if p.get('gemeinden') and set(p['gemeinden']) <= inaktiv]"));
  assert.ok(pruefung.includes('fremde = [name for name in fremde if name not in genannt]'));
});

test('Menschen stehen in der Vorschau als dieselben Karten wie auf der Website, Karten ohne erfundene Nummer', () => {
  const js = fs.readFileSync(path.join(wurzel, 'static/admin/vorschau.js'), 'utf8');
  const karte = fs.readFileSync(path.join(wurzel, 'layouts/partials/person-karte.html'), 'utf8');
  for (const klasse of ['member-card', 'member-card--zeile', 'member-img', 'member-initialen', 'member-body', 'member-role', 'member-name', 'member-focus', 'member-tel', 'member-mail']) {
    assert.ok(js.includes(klasse), klasse);
    assert.ok(karte.includes(klasse), klasse);
  }
  assert.doesNotMatch(js, /kasu-contact-|kasu-wissen__kreise|padStart/);
  const daten = fs.readFileSync(path.join(wurzel, 'layouts/partials/vorschau-daten.html'), 'utf8');
  for (const feld of ['bild', 'email', 'farbe', 'fokus', 'name', 'rolle', 'telefon']) assert.ok(daten.includes(`"${feld}"`), feld);
});

// Aufruf: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const wurzel = path.join(__dirname, '..');
const lies = (datei) => fs.readFileSync(path.join(wurzel, datei), 'utf8');
const ausgaben = lies('data/suenndag.yaml').split(/^- /m).slice(1).map((block) => ({
  nummer: Number((block.match(/^(?:  )?nummer: (\d+)$/m) || [])[1]),
  jahr: (block.match(/^  jahr: "([^"]+)"$/m) || [])[1],
  titel: (block.match(/^  titel: "([^"]+)"$/m) || [])[1],
  titelbild: (block.match(/^  titelbild: (\S+)$/m) || [])[1],
  pdf: (block.match(/^  pdf: (\S+)$/m) || [])[1],
  themen: (block.match(/^  - stichwort: /gm) || []).length,
}));

test('online stehen die Hefte 15 bis 17, das neueste zuerst, und keine Dateien älterer Hefte', () => {
  assert.deepEqual(ausgaben.map((a) => a.nummer), [17, 16, 15]);
  const gebraucht = (feld) => ausgaben.map((a) => path.basename(a[feld])).sort();
  assert.deepEqual(fs.readdirSync(path.join(wurzel, 'static/suenndag/hefte')).sort(), gebraucht('pdf'));
  assert.deepEqual(fs.readdirSync(path.join(wurzel, 'assets/images/suenndag')).sort(), gebraucht('titelbild'));
});

test('jede Ausgabe hat Jahr, Titelbild und PDF, und die Dateien liegen im Repo', () => {
  for (const a of ausgaben) {
    assert.match(a.jahr, /^20\d\d(\/\d\d)?$/, `#${a.nummer}: Jahr`);
    assert.ok(a.titelbild.startsWith('/images/suenndag/'), `#${a.nummer}: Titelbild`);
    assert.ok(fs.existsSync(path.join(wurzel, 'assets', a.titelbild)), `#${a.nummer}: ${a.titelbild} fehlt`);
    assert.ok(a.pdf.startsWith('/suenndag/hefte/') && a.pdf.endsWith('.pdf'), `#${a.nummer}: PDF`);
    assert.ok(fs.existsSync(path.join(wurzel, 'static', a.pdf)), `#${a.nummer}: ${a.pdf} fehlt`);
  }
});

test('die Redaktion legt Titelbilder und PDFs dort ab, wo die Website sie sucht', () => {
  const cms = lies('static/admin/config.yml');
  const block = cms.slice(cms.indexOf('- name: suenndag'), cms.indexOf('- name: verwaltung'));
  assert.match(block, /file: data\/suenndag\.yaml/);
  assert.match(block, /media_folder: \/assets\/images\/suenndag\n\s+public_folder: \/images\/suenndag/);
  assert.match(block, /media_folder: \/static\/suenndag\/hefte\n\s+public_folder: \/suenndag\/hefte/);
  for (const feld of ['nummer', 'jahr', 'titel', 'untertitel', 'titelbild', 'pdf', 'themen', 'stichwort', 'text']) {
    assert.match(block, new RegExp(`- name: ${feld}\\n`), feld);
  }
});

test('jede Ausgabe heißt wie das Thema auf ihrem Titelbild', () => {
  for (const a of ausgaben) assert.ok(a.titel, `#${a.nummer}: Titelthema fehlt`);
  assert.equal(ausgaben.find((a) => a.nummer === 17).titel, 'Wie heißt du?');
  assert.equal(ausgaben.find((a) => a.nummer === 15).titel, 'Fofftein!');
  assert.match(lies('content/suenndag/_content.gotmpl'), /"title" \(\.titel \| default/);
  assert.match(lies('layouts/suenndag/single.html'), /partial "seitenkopf\.html" \(dict "seite" \. "farbe" "besonderes" "titel" \.Title /);
  assert.doesNotMatch(lies('layouts/suenndag/single.html'), /Ausgabe \{\{ \.Params\.nummer/);
  assert.match(lies('layouts/partials/head.html'), /printf "%s · Sünndag #%d" \$reinerTitel \.Params\.nummer/);
  assert.match(lies('layouts/partials/suenndag-titel.html'), /<span class="sd-heft-titel">\{\{ \.Title \}\}<\/span>/);
});

test('jede Ausgabe hat die vier Themen von ihrem Titelbild', () => {
  for (const a of ausgaben) assert.equal(a.themen, 4, `#${a.nummer}`);
});

test('Hefte über den Jahreswechsel tragen beide Jahre wie auf dem Titelbild', () => {
  const jahre = Object.fromEntries(ausgaben.map((a) => [a.nummer, a.jahr]));
  assert.deepEqual([jahre[15], jahre[16], jahre[17]], ['2026', '2026', '2026/27']);
});

test('jede Ausgabe wird eine eigene Seite mit dem Blätterbuch', () => {
  const adapter = lies('content/suenndag/_content.gotmpl');
  assert.match(adapter, /range hugo\.Data\.suenndag/);
  assert.match(adapter, /"path" \$kennung/);
  const leser = lies('layouts/suenndag/single.html');
  assert.match(leser, /partial "magazin\.html" \(dict "m" \(dict "datei" \.Params\.pdf/);
});

test('Sünndag steht im Menü, nicht aber auf Helgoland', () => {
  assert.match(lies('layouts/partials/header.html'), /site\.GetPage "\/suenndag"/);
  assert.doesNotMatch(lies('content/suenndag/_index.md'), /helgoland/);
});

test('die Prüfung ruhender Gemeinden übergeht nur die Themen der Hefte', () => {
  const pruefung = lies('scripts/pruefe-ruhende-gemeinden.py');
  assert.match(pruefung, /text = re\.sub\(r'<ul class="\?sd-themen\.\*\?<\/ul>', '', text, flags=re\.S\)/);
  assert.match(lies('layouts/suenndag/single.html'), /<ul class="sd-themen sd-themen--gross">/);
  assert.match(lies('layouts/suenndag/list.html'), /<ul class="sd-themen">/);
});

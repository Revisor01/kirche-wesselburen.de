// Aufruf: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const wurzel = path.join(__dirname, '..');
const lies = (datei) => fs.readFileSync(path.join(wurzel, datei), 'utf8');
const vorlagen = (ordner) => fs.readdirSync(path.join(wurzel, ordner), { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? vorlagen(path.join(ordner, e.name)) : e.name.endsWith('.html') ? [path.join(ordner, e.name)] : []);

test('Kopf und Infozeile entstehen nur in ihren beiden Bausteinen', () => {
  const erlaubt = ['layouts/partials/seitenkopf.html', 'layouts/partials/infozeile.html'];
  for (const datei of vorlagen('layouts')) {
    if (erlaubt.includes(datei)) continue;
    assert.doesNotMatch(lies(datei), /class="(kasu-hero|m-hero|projekt-hero|seite-hero|m-info-strip)"/, datei);
  }
  assert.ok(!fs.existsSync(path.join(wurzel, 'layouts/partials/farbkopf.html')));
});

test('Jede Seitenart ruft den gemeinsamen Kopf', () => {
  for (const datei of ['layouts/gemeinden/single.html', 'layouts/projekt/single.html', 'layouts/segen/single.html', 'layouts/page.html',
    'layouts/section.html', 'layouts/predigt/single.html', 'layouts/predigten/list.html', 'layouts/geschichte/list.html',
    'layouts/suenndag/single.html', 'layouts/suenndag/list.html', 'layouts/gemeinden/section.html', 'layouts/projekt/section.html']) {
    assert.match(lies(datei), /partial "seitenkopf\.html"/, datei);
  }
  for (const datei of ['layouts/gemeinden/single.html', 'layouts/projekt/single.html', 'layouts/partials/baustein.html']) {
    assert.match(lies(datei), /partial "infozeile\.html"/, datei);
  }
});

test('Kleine Zeile und Anriss heißen überall overline und lead', () => {
  const cms = lies('static/admin/config.yml');
  const sammlung = (name) => cms.slice(cms.indexOf(`\n- name: ${name}\n`), cms.indexOf('\n- name: ', cms.indexOf(`\n- name: ${name}\n`) + 5));
  for (const name of ['besonderes', 'gemeinden']) {
    assert.doesNotMatch(sammlung(name), /^  - name: (kicker|intro)$/m, name);
  }
  assert.match(sammlung('besonderes'), /^  - name: overline$/m);
  assert.match(sammlung('besonderes'), /^  - name: lead$/m);
  assert.match(sammlung('gemeinden'), /^  - name: lead$/m);
  for (const d of fs.readdirSync(path.join(wurzel, 'content/besonderes'))) {
    assert.doesNotMatch(lies(`content/besonderes/${d}`).split('---')[1], /^(kicker|intro):/m, d);
  }
  for (const datei of vorlagen('layouts')) assert.doesNotMatch(lies(datei), /\.Params\.(kicker|intro)\b/, datei);
});

test('Der Bildkopf nennt den Fotonachweis und wiederholt den Rhythmus nicht', () => {
  const kopf = lies('layouts/partials/seitenkopf.html');
  const bildkopf = kopf.slice(kopf.indexOf('<header class="projekt-hero">'), kopf.indexOf('<section class="m-hero"'));
  assert.match(bildkopf, /class="bildnachweis">Foto: /);
  assert.doesNotMatch(bildkopf, /projekt-rhythmus|\.zusatz/);
});

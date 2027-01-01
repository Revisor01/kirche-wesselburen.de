// Aufruf: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const wurzel = path.join(__dirname, '..');
const lies = (datei) => fs.readFileSync(path.join(wurzel, datei), 'utf8');
const slugs = [...lies('data/gemeinden.yaml').matchAll(/^- slug: (\S+)/gm)].map((m) => m[1]);
const liste = (toml, schluessel) => {
  const m = toml.match(new RegExp(`^\\s*${schluessel} = \\[([^\\]]*)\\]`, 'm'));
  return m ? [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]) : [];
};
const ausgaben = fs.readdirSync(path.join(wurzel, 'config'))
  .map((name) => ({ name, toml: lies(`config/${name}/hugo.toml`) }));

test('es gibt die Ausgaben Wesselburen/Neuenkirchen, Büsum und Helgoland', () => {
  assert.deepEqual(ausgaben.map((a) => a.name).sort(), ['buesum', 'helgoland', 'wesselburen']);
});

test('jede Ausgabe nennt nur Gemeinden, die es gibt, und keine doppelt als nennbar', () => {
  for (const { name, toml } of ausgaben) {
    const nur = liste(toml, 'nurGemeinden');
    assert.ok(nur.length > 0, `${name}: nurGemeinden fehlt`);
    for (const slug of [...nur, ...liste(toml, 'nennbar')]) assert.ok(slugs.includes(slug), `${name}: ${slug} unbekannt`);
    for (const slug of liste(toml, 'nennbar')) assert.ok(!nur.includes(slug), `${name}: ${slug} ist aktiv und nennbar`);
  }
});

test('eine Hausgemeinde gehört zur Ausgabe; Helgoland und Büsum tragen ihr eigenes Farbpaar', () => {
  for (const { name, toml } of ausgaben) {
    const haus = (toml.match(/^\s*hausGemeinde = "([^"]+)"/m) || [])[1];
    if (haus) assert.ok(liste(toml, 'nurGemeinden').includes(haus), `${name}: ${haus} nicht in nurGemeinden`);
  }
  assert.match(lies('config/helgoland/hugo.toml'), /hausGemeinde = "helgoland"/);
  assert.match(lies('config/buesum/hugo.toml'), /hausGemeinde = "buesum"/);
  const farben = lies('layouts/partials/gemeinde-farben.html');
  assert.ok(farben.includes(':root{--akzent:{{ .akzent }};--grund:{{ .farbe }};'));
});

test('der Kopf einer Hausgemeinde zeigt Zeichen, Kirche, Ort und Kirchspiel wie der Briefbogen', () => {
  const kopf = lies('layouts/partials/header.html');
  assert.ok(kopf.includes('class="nav-logo nav-logo--haus"'));
  assert.ok(kopf.includes('<span class="nav-logo__ort">{{ .kirche }}</span>'));
  assert.ok(kopf.includes('<span class="nav-logo__kirche"><b>{{ .name }}</b> · Kirchspiel West</span>'));
  assert.ok(kopf.includes('class="nav-logo__siegel"'));
});

test('der Fußzeilentitel einer Ausgabe hat ein Leerzeichen vor dem zweiten Satz', () => {
  for (const { name, toml } of ausgaben) {
    const titel = (toml.match(/fussTitel = "([^"]*)"/) || [])[1];
    if (titel) assert.doesNotMatch(titel, /\.<em>/, name);
  }
});

test('Wesselburen hat eine eigene Vorschau, Büsum bleibt Artefakt, alle Jobs schreiben die Weiterleitungen', () => {
  const ablauf = lies('.github/workflows/deploy.yml');
  assert.match(ablauf, /\n  wesselburen-ausgabe:\n/);
  assert.match(ablauf, /build-env: \|\n        \$\{\{ secrets\.BUILD_ENV_AUSGABE_WESSELBUREN \}\}\n        \$\{\{ secrets\.UMAMI_ENV_AUSGABE_WESSELBUREN \}\}/);
  assert.match(ablauf, /build-env: \$\{\{ secrets\.BUILD_ENV_HELGOLAND \}\}/, 'Helgoland zählt nicht');
  assert.match(ablauf, /ausgabe: \[buesum\]/);
  assert.equal((ablauf.match(/python3 scripts\/weiterleitungen\.py public/g) || []).length, 3);
  assert.match(ablauf, /HUGO_ENVIRONMENT="\$AUSGABE" python3 scripts\/pruefe-ruhende-gemeinden\.py/);
  assert.match(ablauf, /actions\/upload-artifact@[0-9a-f]{40}/);
});

test('Kontakt und Startzeile einer Ausgabe kommen aus den Redaktionsdaten, nicht aus der Konfiguration', () => {
  for (const { name, toml } of ausgaben) {
    assert.doesNotMatch(toml, /\[params\.(kontakt|buero|start)\]/, name);
  }
  assert.doesNotMatch(lies('hugo.toml'), /\[params\.kontakt\]/);
  const kontakt = lies('layouts/partials/kontakt.html');
  assert.ok(kontakt.includes('{{- with site.Params.hausGemeinde -}}'));
  assert.ok(kontakt.includes('{{- range hugo.Data.bueros -}}'));
  assert.ok(lies('layouts/home.html').includes('{{ with and $haus $haus.kopfzeile }}'));
  assert.match(lies('data/gemeinden.yaml'), /kopfzeile: 54\.1823°N — 7\.8853°E · Nordsee/);
});

test('Geschichten mit Platzhaltern sind Entwurf und erscheinen auf den Gemeinde-Websites nicht', () => {
  const ordner = path.join(wurzel, 'content/geschichten');
  for (const datei of fs.readdirSync(ordner).filter((f) => f.endsWith('.md') && f !== '_index.md')) {
    const text = fs.readFileSync(path.join(ordner, datei), 'utf8');
    if (/\[[^\]\n]{3,}\](?!\()/.test(text)) assert.match(text, /^entwurf: true$/m, datei);
  }
  assert.ok(lies('layouts/partials/sichtbar.html').includes('{{- if and .Params.entwurf site.Params.entwuerfeAusblenden }}{{ $ok = false }}{{ end -}}'));
  assert.match(lies('hugo.toml'), /^\[params\]\n(?:(?!\[).*\n)*?  entwuerfeAusblenden = true$/m, 'Voreinstellung für alle Ausgaben');
  for (const { name, toml } of ausgaben) assert.doesNotMatch(toml, /entwuerfeAusblenden/, `${name} übernimmt die Voreinstellung`);
});

test('die fünf allgemein gehaltenen Geschichten sind fertig und führen auf eine vorhandene Seite', () => {
  for (const name of ['als-die-kirche-voll-war', 'der-tisch-fuer-alle', 'die-frage-die-blieb', 'taufe-am-deich', 'was-am-grab-gesagt-wurde']) {
    const text = lies(`content/geschichten/${name}.md`);
    assert.doesNotMatch(text, /^entwurf: true$/m, name);
    assert.doesNotMatch(text, /\[[^\]\n]{3,}\](?!\()/, name);
    assert.doesNotMatch(text, /<!--/, name);
    const ziele = [...text.matchAll(/\]\((\/[a-z-]+\/(?:[a-z-]+\/)?)\)/g)].map((m) => m[1]);
    assert.ok(ziele.length >= 1, `${name} ohne Verweis`);
    for (const ziel of ziele) {
      const pfad = path.join(wurzel, 'content', ziel);
      assert.ok(fs.existsSync(pfad.replace(/\/$/, '.md')) || fs.existsSync(path.join(pfad, '_index.md')), `${name}: ${ziel}`);
    }
  }
});

test('das Besonderes-Menü wiederholt bei nur einer Gruppe nichts', () => {
  const kopf = lies('layouts/partials/header.html');
  assert.ok(kopf.includes('{{- if gt (len $gruppen) $umbruch }}{{ $spalten = $spalten | append (dict "gruppen" (seq $umbruch (sub (len $gruppen) 1))) }}{{ end }}'));
  assert.doesNotMatch(kopf, /slice \(seq 0 \(sub \$umbruch 1\)\) \(seq \$umbruch/);
});

test('jede alte Adresse von kirche-wesselburen.de und kirche-helgoland.de hat eine Weiterleitung', () => {
  const daten = lies('data/weiterleitungen.yaml');
  const block = (name) => daten.split(/^(\w+):$/m)[daten.split(/^(\w+):$/m).indexOf(name) + 1];
  // Pfade aus der Sitemap der bisherigen Seite (abgerufen 22.11.2026) und der WordPress-Sicherung vom 03.11.2026.
  for (const alt of ['/jugendfreizeit', '/blog', '/gottesdienste', '/jugendarbeit', '/haus-der-jugend', '/kindergarten',
    '/musik/klapmeyer-orgel', '/lebensfeste', '/lebensfeste/taufe', '/lebensfeste/konfizeit-2627', '/lebensfeste/hochzeit',
    '/lebensfeste/trauerfeier', '/mohltied', '/suenndag', '/kontakt', '/schutzkonzept', '/sicherung', '/blog_details',
    '/predigt_details', '/details', '/termin_details', '/blog/zwiebel']) {
    const eigeneSeite = fs.existsSync(path.join(wurzel, 'content', `${alt.slice(1)}.md`))
      || fs.existsSync(path.join(wurzel, 'content', alt.slice(1), '_index.md'));
    assert.ok(eigeneSeite || block('wesselburen').includes(`von: ${alt},`), alt);
  }
  for (const alt of ['/unsere-kirche', '/wir-ueber-uns', '/kirchenmusik', '/traditionen-auf-helgoland', '/gottesdienstetermine',
    '/unser-friedhof', '/datenschutzerklaerung', '/kontakt', '/formulare', '/glockengelaeut']) {
    assert.ok(block('helgoland').includes(`von: ${alt},`), alt);
  }
});

// Aufruf: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const wurzel = path.join(__dirname, '..');
const lies = (datei) => fs.readFileSync(path.join(wurzel, datei), 'utf8');
const dateien = (ordner, endung) => fs.readdirSync(path.join(wurzel, ordner), { recursive: true })
  .filter((f) => f.endsWith(endung)).map((f) => path.join(ordner, f));

// Jede Schreibweise auf die internationale Form: 04833 · 42 860 und +49 4833 42860 werden +49483342860.
const nummer = (text) => {
  const ziffern = String(text).replace(/[^+0-9]/g, '');
  return ziffern.startsWith('0') ? `+49${ziffern.slice(1)}` : ziffern;
};
const geschrieben = (text) => [...text.matchAll(/(?<![\d+])0\d{2,4}(?:[ ·/–-]+\d+)+/g)].map((m) => nummer(m[0]));

test('jedes Büro wählt die Nummer, die es anzeigt', () => {
  const bloecke = lies('data/bueros.yaml').split(/^- slug: /m).slice(1);
  assert.ok(bloecke.length >= 5);
  for (const block of bloecke) {
    const slug = block.match(/^\S+/)[0];
    const telefon = (block.match(/^  telefon: "?([^"\n]+)"?$/m) || [])[1];
    const anzeige = (block.match(/^  telefonAnzeige: "?([^"\n]+)"?$/m) || [])[1];
    assert.equal(Boolean(telefon), Boolean(anzeige), `${slug}: Nummer und Anzeige gehören zusammen`);
    if (telefon) assert.equal(nummer(telefon), nummer(anzeige), slug);
  }
  const kontakt = lies('data/kontakt.yaml');
  assert.equal(nummer(kontakt.match(/^telefon: "?([^"\n]+)"?$/m)[1]), nummer(kontakt.match(/^telefonAnzeige: (.+)$/m)[1]));
});

test('jeder Anruf-Verweis in Inhalten und Daten führt zu einer Nummer, die dort oder in den Daten steht', () => {
  const daten = dateien('data', '.yaml');
  const bekannt = new Set(daten.flatMap((d) => [...lies(d).matchAll(/^\s*telefon(?:Anzeige)?: "?([^"\n]+)"?$/gm)].map((m) => nummer(m[1]))));
  assert.ok(bekannt.has('+49483342860'), 'Kirchenbüro Wesselburen');
  let gezaehlt = 0;
  for (const datei of [...daten, ...dateien('content', '.md')]) {
    const text = lies(datei);
    const hier = new Set([...bekannt, ...geschrieben(text)]);
    for (const m of text.matchAll(/tel:([+0-9][^)\s"'<]*)/g)) {
      gezaehlt += 1;
      assert.match(m[1], /^\+49[1-9]\d+$/, `${datei}: ${m[0]} nicht in internationaler Form`);
      assert.ok(hier.has(m[1]), `${datei}: ${m[0]} gehört zu keiner bekannten Nummer`);
    }
  }
  assert.ok(gezaehlt >= 5, `nur ${gezaehlt} Anruf-Verweise gefunden`);
});

test('Menschen ohne Telefonnummer bekommen keine leere Anrufzeile', () => {
  const liste = lies('layouts/segen/list.html');
  assert.doesNotMatch(liste, /where hugo\.Data\.personen "telefon" "!=" ""/);
  assert.ok(liste.includes('{{- if and $sichtbar .telefon }}'));
});

test('die Kanäle in der Fußzeile sind die der bisherigen Websites, erfundene Adressen gibt es nicht', () => {
  const bueros = lies('data/bueros.yaml');
  const ziele = [...bueros.matchAll(/^\s+ziel: (\S+)$/gm)].map((m) => m[1]);
  assert.deepEqual(ziele.sort(), [
    'https://www.facebook.com/SanktClemensBuesum',
    'https://www.facebook.com/profile.php?id=100090256391729',
    'https://www.instagram.com/kirche.wesselburen/',
  ]);
  for (const datei of dateien('content', '.md')) {
    assert.doesNotMatch(lies(datei), /(instagram|facebook)\.com\/(kirchewesselburen|kircheneuenkirchen|kirchebuesum)|@kirchewesselburen/, datei);
  }
  assert.ok(lies('layouts/partials/footer.html').includes('{{- with $b.socials }}'));
});

// Ausgaben ohne eigene Rechtstexte; Büsum wird noch nicht veröffentlicht, nur als Vorschau gebaut.
const OHNE_RECHTSTEXTE = ['buesum'];
const ausgaben = fs.readdirSync(path.join(wurzel, 'config'));
const eingehaengt = (toml) => [...toml.matchAll(/source = "content\/ausgaben\/([a-z]+)"/g)].map((m) => m[1]);

test('jede Ausgabe hat Impressum und Datenschutz unter /impressum/ und /datenschutz/, für ihre Gemeinden und unten verlinkt', () => {
  assert.deepEqual(eingehaengt(lies('hugo.toml')), ['wesselburen'], 'ohne Ausgabe gilt Wesselburen');
  for (const name of ausgaben) {
    const toml = lies(`config/${name}/hugo.toml`);
    assert.ok(toml.includes('source = "content"\n    target = "content"\n    excludeFiles = "ausgaben/**"'), `${name}: fremde Ausgaben-Ordner ausschließen`);
    assert.doesNotMatch(toml, /menus\.recht/, name);
    if (OHNE_RECHTSTEXTE.includes(name)) {
      assert.deepEqual(eingehaengt(toml), [], name);
      continue;
    }
    assert.deepEqual(eingehaengt(toml), [name], name);
    const nur = [...toml.match(/nurGemeinden = \[([^\]]*)\]/)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
    for (const seite of ['impressum', 'datenschutz']) {
      const text = lies(`content/ausgaben/${name}/${seite}.md`);
      assert.match(text, /^imFuss: true$/m, `${name}/${seite}`);
      assert.doesNotMatch(text, /^(url|slug|draft|entwurf):/m, `${name}/${seite}`);
      const gemeinden = [...text.match(/^gemeinden: \[([^\]]*)\]$/m)[1].matchAll(/[a-z]+/g)].map((m) => m[0]);
      assert.deepEqual(gemeinden.sort(), [...nur].sort(), `${name}/${seite}: Gemeinden der Ausgabe`);
      assert.doesNotMatch(text.split(/^---$/m)[2], /Entwurf|TODO|\[[^\]\n]{3,}\](?!\()/, `${name}/${seite}`);
    }
  }
  for (const seite of ['impressum', 'datenschutz']) assert.ok(!fs.existsSync(path.join(wurzel, `content/${seite}.md`)), `${seite} gehört in den Ordner einer Ausgabe`);
  const fuss = lies('layouts/partials/footer.html');
  assert.ok(fuss.includes('{{- range where site.Pages.ByWeight "Params.imFuss" true }}{{ if partial "sichtbar.html" . }}'));
  assert.doesNotMatch(fuss, /site\.Menus\.recht/);
});

test('das Impressum von Wesselburen nennt Simon Luthe als Vorsitz und Verantwortlichen', () => {
  const text = lies('content/ausgaben/wesselburen/impressum.md');
  assert.ok(text.includes('1\\. Vorsitzender: Pastor Simon Luthe<br>\nTelefon [04833 42862](tel:+49483342862)<br>\n[simon.luthe@kirche-dithmarschen.de](mailto:simon.luthe@kirche-dithmarschen.de)'));
  assert.ok(text.includes('## Verantwortlich für den Inhalt\n\nPastor Simon Luthe<br>'));
  assert.doesNotMatch(text, /Brinkmann/);
});

test('die Redaktion erreicht die Rechtstexte jeder Ausgabe', () => {
  const konfig = lies('static/admin/config.yml');
  for (const name of ausgaben.filter((a) => !OHNE_RECHTSTEXTE.includes(a))) {
    assert.match(konfig, new RegExp(`\\n- name: recht-${name}\\n(?:  .*\\n)*?  folder: content/ausgaben/${name}\\n(?:  .*\\n)*?  fields: \\*seitenfelder\\n`), name);
    assert.ok(lies('static/admin/vorschau.js').includes(`'recht-${name}'`), name);
  }
  assert.match(konfig, /\n  - name: imFuss\n/);
});

test('die Datenschutzhinweise von Wesselburen nennen jeden Dienst, den der Browser erreicht, den Hoster und die Protokolle', () => {
  const text = lies('content/ausgaben/wesselburen/datenschutz.md');
  // Gemessen am 01.01.2027: beim Laden api2, api, edge; nach dem Aufklappen eines Formulars die übrigen.
  for (const host of ['api2.churchdesk.com', 'api.churchdesk.com', 'edge.churchdesk.com', 'forms.churchdesk.com',
    'app-cdn.churchdesk.com', 'translations.churchdesk.com', 'app-health.churchdesk.com', 'sdk.noticeable.io']) {
    assert.ok(text.includes(host), host);
  }
  assert.match(text, /DSG-EKD/);
  assert.match(text, /Sitzungsspeicher/);
  assert.match(text, /öffnet eine Seite dieser Website, nicht ChurchDesk/);
  // Gemessen am 01.01.2027 auf dem Server: Wechsel wöchentlich, vier ältere Stände, IP darin gekürzt; AWStats speichert sie ganz.
  for (const angabe of ['netcup GmbH', 'höchstens eine Woche', 'nach rund fünf Wochen', 'AWStats', 'Hetzner Online GmbH']) assert.ok(text.includes(angabe), angabe);
  assert.doesNotMatch(text, /zählt keine Besuche|nach kurzer Zeit gelöscht/);
  for (const angabe of ['Umami', 'auf unserem eigenen Server', 'wechselt jeden Monat', 'Do Not Track', 'Global Privacy Control', 'data-messung-schalter']) assert.ok(text.includes(angabe), angabe);
  assert.match(lies('hugo.toml'), /^\s*umamiSkript = ""\n\s*umamiWebsiteId = ""$/m, 'Ausgaben ohne diesen Text zählen nicht');
  assert.match(lies('layouts/partials/baustein.html'), /<iframe class="kasu-form-iframe"[^>]*loading="lazy"/s, 'Formulare laden erst beim Aufklappen');
});

test('das Schutzkonzept hat eine eigene Seite mit PDF, ist unten verlinkt und von den Jugendseiten aus erreichbar', () => {
  const seite = lies('content/schutzkonzept.md');
  assert.match(seite, /^gemeinden: \[wessel, neuen\]$/m);
  assert.match(seite, /Für die Konfi-Zeit und die Jugendreise gilt es auch in Büsum\./);
  assert.match(seite, /^imFuss: true$/m);
  assert.match(seite, /ziel: \/dokumente\/schutzkonzept-jugendmassnahmen\.pdf/);
  const pdf = fs.readFileSync(path.join(wurzel, 'static/dokumente/schutzkonzept-jugendmassnahmen.pdf'));
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  assert.equal(pdf.length, 343278);
  assert.match(seite, /Wesselburen und Neuenkirchen, Stand 16\. März 2026, 19 Seiten\./);
  assert.doesNotMatch(seite, /2024/);
  // Belegt am 01.01.2027 auf den Seiten des Kirchenkreises und der Ansprechstelle.
  for (const angabe of ['Ingrid Awanessi und Marie-Luise Maack', 'Lars Wulff', 'tel:+494832972456', 'meldebeauftragung@kirche-dithmarschen.de', 'Jenny Nehrdich', 'tel:+498000220099', 'una@wendepunkt-ev.de']) {
    assert.ok(seite.includes(angabe), angabe);
  }
  for (const datei of ['content/segen/konfirmation.md', 'content/besonderes/jugendreise.md', 'content/besonderes/kinder-kirchen-uebernachtung.md']) {
    assert.ok(lies(datei).includes('/schutzkonzept/'), datei);
  }
  const regeln = lies('data/weiterleitungen.yaml');
  assert.doesNotMatch(regeln, /von: \/schutzkonzept,/, 'die Seite gibt es selbst');
  assert.ok(regeln.includes('von: "/uploads/(uRAtGZyZ|VqBLN3o2)/SchutzkonzeptfurJugendmanahmen\\\\.pdf", nach: /dokumente/schutzkonzept-jugendmassnahmen.pdf'));
});

test('alte Adressen ohne Nachfolger führen weiter, die eigene Fehlerseite wird ausgeliefert, gesperrte Seiten antworten mit 404', () => {
  const regeln = lies('data/weiterleitungen.yaml');
  assert.ok(regeln.includes('{von: /glauben, nach: /gemeinden/wesselburen/}'));
  assert.ok(regeln.includes('{von: /glauben/st-bartholomaeus-wesselburen, nach: /gemeinden/wesselburen/}'));
  assert.ok(regeln.includes('{von: /lebensfeste/konfizeit-2526, nach: /segen/konfirmation/}'));
  const skript = lies('scripts/weiterleitungen.py');
  assert.ok(skript.includes("'ErrorDocument 404 /404.html\\n'"));
  assert.ok(skript.includes("if not (ziel / '404.html').is_file():"));
  assert.ok(skript.includes("if seite.parent != ziel and 'data-ruhend' in seite.read_text("));
  assert.ok(skript.includes("RedirectMatch 404 \"^{re.escape(pfad)}/?$\""));
  assert.ok(lies('layouts/partials/ruhend.html').includes('data-ruhend'), 'daran erkennt das Skript gesperrte Seiten');
  assert.ok(fs.existsSync(path.join(wurzel, 'layouts/404.html')));
});

test('Angaben und Schreibungen sind einheitlich: Kantorei mittwochs, Kirchenmusikdirektor, Musik Festival, Konfi-Zeit', () => {
  // Probe laut ChurchDesk und bisheriger Website: mittwochs 19.30 Uhr.
  assert.match(lies('content/musik.md'), /kicker: Wesselburen · Mittwoch, 19\.30 Uhr\n    titel: "Kantorei"/);
  assert.match(lies('data/personen.yaml'), /- name: Gunnar Sundebo\n  rolle: Kirchenmusikdirektor\n/);
  const inhalte = [...dateien('content', '.md'), ...dateien('data', '.yaml')].filter((d) => !d.startsWith('content/predigten/'));
  for (const datei of inhalte) {
    const text = lies(datei);
    assert.doesNotMatch(text, /kontaktName: Gunnar Sundebo\nkontaktRolle: (?!Kirchenmusikdirektor\n)/, datei);
    assert.doesNotMatch(text, /Musikfestival|Musik-Festival/, datei);
    assert.doesNotMatch(text, /Konfizeit/, datei);
    assert.doesNotMatch(text, /„[^“”"\n]*"/, `${datei}: gerades Schlusszeichen nach „`);
  }
  assert.match(lies('content/segen/abschied.md'), /Die Termine stehen im Sünndag und unter\n    \[Termine\]\(\/termine\/\)\./);
});

test('zwei Ansprechpersonen mit derselben Rolle stehen auf der Karte in der Mehrzahl', () => {
  const kachel = lies('layouts/partials/projekt-kachel.html');
  assert.ok(kachel.includes('{{- $mehrzahl := dict "Pastor" "Pastoren" "Pastorin" "Pastorinnen" }}'));
  assert.ok(kachel.includes('{{- if gt (len (where $kontakte "rolle" $rolle)) 1 }}{{ $rolle = index $mehrzahl $rolle | default $rolle }}{{ end }}'));
  assert.match(lies('content/besonderes/meersegen.md'), /kontaktRolle: Pastor\nweitereKontakte:\n- name: Christian Verwold\n  rolle: Pastor\n/);
});

test('gestrichene Füllsätze kehren nicht zurück, die Wohnzimmerkirche bleibt beim Du', () => {
  const inhalte = dateien('content', '.md').filter((d) => !d.startsWith('content/predigten/')).map(lies).join('\n');
  for (const satz of ['besondere Phase in deinem Leben', 'keine Speisekarte', 'Trauer braucht Form', 'jeder mit eigenem Charakter',
    'Still, warm, geschützt', 'ohne Eile', 'nie eine\n    Rechnung', 'und wir tun es', 'minderwertige Orgel', 'Jede Woche kommt eine neue Stimme dazu',
    'in der etwas entstehen darf', 'wenn der Sound die Kirche füllt']) {
    assert.ok(!inhalte.includes(satz), satz);
  }
  const reise = lies('content/besonderes/jugendreise.md');
  assert.doesNotMatch(reise, /^lead:/m, 'der Anriss kommt aus der Kurzbeschreibung, nicht aus einer Abschrift davon');
  assert.match(lies('content/besonderes/wohnzimmerkirche.md'), /^## Bei euch zu Hause$/m);
});

test('Angaben zu 2027 stehen überall gleich: Jugendreise, Konfirmation, Spendenbescheinigung, Gospelchor', () => {
  const reise = lies('content/besonderes/jugendreise.md');
  assert.match(reise, /11\. bis 24\. Juli 2027/);
  assert.match(reise, /40 Jugendliche zwischen 13 und 16 Jahren/);
  assert.doesNotMatch(reise, /eine Woche|die Woche|Italien/i);
  const konfi = lies('content/segen/konfirmation.md');
  assert.match(konfi, /Konfirmiert wird am 1\. Mai 2027 um 14 Uhr in St\. Clemens Büsum\s+sowie am 8\. und 9\. Mai 2027 um 11 Uhr in St\. Bartholomäus Wesselburen\./);
  assert.doesNotMatch(konfi, /2\. Mai 2027/);
  assert.match(lies('content/besonderes/mohltied.md'), /ab 300 € mit Spendenbescheinigung/);
  assert.match(lies('content/musik.md'), /1\. und 3\. Donnerstag, 19\.30 Uhr\n    titel: "Gospelchor"/);
});

test('Dokumente liegen auf der Website selbst, nicht in einer privaten Cloud', () => {
  const haltung = lies('content/haltung.md');
  const pdfs = [...haltung.matchAll(/\]\((\/dokumente\/haltung\/[^)]+\.pdf)\)/g)].map((m) => m[1]);
  assert.equal(pdfs.length, 2);
  for (const pdf of pdfs) assert.equal(fs.readFileSync(path.join(wurzel, 'static', pdf)).subarray(0, 5).toString(), '%PDF-', pdf);
  const inhalte = fs.readdirSync(path.join(wurzel, 'content'), { recursive: true }).filter((d) => d.endsWith('.md'));
  for (const datei of inhalte) assert.doesNotMatch(lies(`content/${datei}`), /https?:\/\/(?:nextcloud|cloud)\./, datei);
});

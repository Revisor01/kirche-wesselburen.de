// Aufruf: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const css = fs.readFileSync(path.join(__dirname, '../assets/css/erscheinungsbild.css'), 'utf8');
const PALETTE = ['#123B38', '#B8432A', '#1F3A5C', '#A8761E', '#0B5C73', '#B08D5C', '#8B5E83', '#3E8E7E', '#14211F'];
const NEUTRAL = ['#FFFFFF', '#ECF0EC', '#F4F1EA', '#FCFAF5', '#EBE5DA', '#DDD6CB', '#E5DFD4', '#53615D', '#D6DBD5', '#E0E5E0'];

test('Themenfarben stammen nur aus der Palette der Gemeinden', () => {
  const themen = [...css.matchAll(/--c-[a-z]+:\s*(#[0-9A-Fa-f]{6})/g)].map((m) => m[1].toUpperCase());
  assert.equal(themen.length, 9);
  for (const farbe of themen) assert.ok(PALETTE.includes(farbe), `${farbe} gehört nicht zum CI`);
});

test('das Erscheinungsbild nutzt außer der Palette nur Papier, Fläche, Linie und Grautext', () => {
  const alle = [...css.matchAll(/#[0-9A-Fa-f]{6}\b/g)].map((m) => m[0].toUpperCase());
  for (const farbe of alle) assert.ok(PALETTE.includes(farbe) || NEUTRAL.includes(farbe), `${farbe} ist neu`);
});

test('das Erscheinungsbild wird zuletzt eingebunden', () => {
  const kopf = fs.readFileSync(path.join(__dirname, '../layouts/partials/head.html'), 'utf8');
  assert.ok(kopf.indexOf('css/erscheinungsbild.css') > kopf.indexOf('css/haupt.css'));
});

test('Überschriften in den Inhalten tragen kein Kursiv (Sternchen oder <em>) und keinen einzelnen Schlusspunkt', () => {
  const dateien = fs.readdirSync(path.join(__dirname, '../content'), { recursive: true }).filter((f) => f.endsWith('.md'));
  const fehler = [];
  for (const datei of dateien) {
    const text = fs.readFileSync(path.join(__dirname, '../content', datei), 'utf8');
    const kopf = text.startsWith('---') ? text.slice(3, text.indexOf('\n---', 3)) : '';
    for (const m of kopf.matchAll(/^\s*-?\s*(?:title|titel|storyTitel|kachelTitel):\s*["']?(.*?)["']?\s*$/gm)) {
      const wert = m[1];
      if (wert.includes('*') || /<em>/i.test(wert)) fehler.push(`${datei}: ${wert}`);
      if (wert.endsWith('.') && !/[.?!]/.test(wert.slice(0, -1))) fehler.push(`${datei}: ${wert}`);
    }
  }
  assert.deepEqual(fehler, []);
});

test('die Startseite wechselt zwischen Weiß und Fläche, statt durchgehend weiß zu sein', () => {
  const regel = css.match(/([^}]*)\{\s*background:\s*var\(--flaeche\)/);
  assert.ok(regel, 'keine Regel setzt die Fläche als Hintergrund');
  for (const abschnitt of ['.gesch-start', '.kasualien', '.seite-termine', '.gemeinde-story']) {
    assert.ok(regel[1].includes(abschnitt), `${abschnitt} liegt nicht auf der Fläche`);
  }
  assert.match(css, /--bg: #F4F1EA; --surface: #FCFAF5; --flaeche: #EBE5DA;/);
});

test('Abschnittstitel sind wieder groß', () => {
  const regel = css.match(/\n\.week-title, \.usps-title, \.team-title[^{]*\{([^}]*)\}/);
  assert.ok(regel);
  assert.match(regel[1], /font-size:\s*clamp\(2\.8rem, 7vw, 6rem\)/);
});

test('mehr als sechs Lebensfeste stehen in zwei Reihen statt in einer', () => {
  for (const datei of ['../layouts/partials/kasualien.html', '../layouts/segen/list.html']) {
    const vorlage = fs.readFileSync(path.join(__dirname, datei), 'utf8');
    assert.ok(vorlage.includes('--anzahl: {{ cond (le $n 6) $n (int (math.Ceil (div (float $n) 2))) }}'), datei);
  }
});

test('Terminbilder sind rechteckig und ohne Schatten, Termine stehen nicht in Kästen', () => {
  const bild = css.match(/\n\.k-event-image \{([^}]*)\}/);
  assert.ok(bild);
  assert.match(bild[1], /border-radius:\s*0/);
  assert.match(bild[1], /box-shadow:\s*none/);
  const kasten = css.match(/\n\.kasu-card, [^{]*\{/);
  assert.ok(kasten);
  assert.ok(!kasten[0].includes('.event-card') && !kasten[0].includes('.k-event'), kasten[0]);
});

test('Terminkarten tragen das Datum als eigene Zahl, der heutige Tag ein Heute-Zeichen', () => {
  const js = fs.readFileSync(path.join(__dirname, '../assets/js/termine.js'), 'utf8');
  assert.ok(js.includes('<div class="event-kal"><strong>\' + tag.tag + \'</strong>'));
  assert.ok(js.includes('<span class="k-heute">Heute</span>'));
});

test('Startseite: sechs gleichwertige Markenzeichen-Karten, Knöpfe rund', () => {
  const mz = fs.readFileSync(path.join(__dirname, '../assets/css/sektion-usps.css'), 'utf8');
  assert.ok(mz.includes('.usps:not(.usps--uebersicht):not(.gemeinde-usps) .mz:nth-child(n+7 of .mz:not([hidden])) { display: none; }'));
  assert.ok(!mz.includes('.mz:nth-child(1 of'), 'kein Markenzeichen wird herausgehoben');
  assert.match(mz, /\.mz \{[^}]*background: var\(--c-mz, var\(--fg\)\);/);
  assert.match(css, /\.btn, \.pill, \.switcher-auswahl select, \.nav-live \{ border-radius: 999px; \}/);
});

test('kleinste Schrift auf der Startseite ist 13 px', () => {
  const regel = css.match(/\.event-kal span, \.k-event-cat,[^{]*\{([^}]*)\}/);
  assert.ok(regel);
  assert.match(regel[1], /font-size: \.8125rem;/);
});

test('Fußzeile erzeugt keinen Leitspruch, nur ein gesetzter Titel erscheint', () => {
  const fuss = fs.readFileSync(path.join(__dirname, '../layouts/partials/footer.html'), 'utf8');
  assert.ok(!fuss.includes('Ein Glaube'));
  assert.ok(fuss.includes('{{- with site.Params.fussTitel }}'));
});

test('Personen bleiben Kacheln ohne Kreis', () => {
  assert.ok(!/\.member-img \{[^}]*border-radius: 50%/.test(css), 'Porträts sind wieder Kreise');
});

test('Neuenkirchen steht in der Fußzeile als eigener Ort', () => {
  const bueros = fs.readFileSync(path.join(__dirname, '../data/bueros.yaml'), 'utf8');
  assert.match(bueros, /- slug: neuenkirchen\n  titel: Kirchenbüro Neuenkirchen\n  zusatz: St\. Jacobi\n  gemeinden: \[neuen\]/);
  assert.match(bueros, /- slug: wesselburen\n  titel: Kirchenbüro Wesselburen\n  zusatz: St\. Bartholomäus\n  gemeinden: \[wessel\]/);
});

test('Gemeindefilter erreicht Markenzeichen, Lebensfeste und Menschen', () => {
  const lies = (d) => fs.readFileSync(path.join(__dirname, '..', d), 'utf8');
  assert.ok(lies('layouts/partials/projekt-kachel.html').includes('data-gemeinden="{{ .Params.gemeinde }}"'));
  assert.ok(lies('layouts/partials/kasualien.html').includes('data-gemeinden="{{ delimit ($s.Params.gemeinden | default slice) " " }}"'));
  assert.ok(lies('layouts/partials/person-karte.html').includes('data-gemeinden="{{ delimit ($p.gemeinden | default slice) " " }}"'));
  const js = lies('assets/js/haupt.js');
  assert.ok(js.includes("document.querySelectorAll('[data-gemeinden]')"));
  assert.match(css, /\[hidden\] \{ display: none !important; \}/);
});

test('jede Geschichte hat ein Bild mit Beschreibung und Nachweis', () => {
  const ordner = path.join(__dirname, '../content/geschichten');
  for (const datei of fs.readdirSync(ordner).filter((d) => d !== '_index.md')) {
    const text = fs.readFileSync(path.join(ordner, datei), 'utf8');
    const bild = text.match(/^bild: (.+)$/m);
    assert.ok(bild, `${datei} ohne Bild`);
    assert.match(text, /^bildAlt: .{10,}$/m, datei);
    /* Fotos mit erkennbaren Menschen bleiben in ChurchDesk; das Repository ist öffentlich und vergisst nichts. */
    if (bild[1].startsWith('https://')) {
      assert.match(bild[1], /^https:\/\/edge\.churchdesk\.com\/blog-\d+\/span12_16-9\//, datei);
      assert.match(text, /^bildCredit: "[^"]+"$/m, datei);
    } else {
      assert.ok(fs.existsSync(path.join(__dirname, '../assets', bild[1])), `${bild[1]} fehlt`);
      assert.match(text, /^bildCredit: (.+ \/ Unsplash|Christine Raczka|ABE Film)$/m, datei);
    }
  }
});

test('Friedhofswart und Beauftragtengremium stehen nicht mehr bei den Menschen', () => {
  const personen = fs.readFileSync(path.join(__dirname, '../data/personen.yaml'), 'utf8');
  for (const name of ['Axel Grünler', 'Dagmar Domke', 'Nils Schacht']) assert.ok(!personen.includes(name), name);
  assert.ok(personen.includes('name: Gerald Drebes'));
});

test('Lebensfeste nur einer Gemeinde zeigen sich erst bei deren Auswahl', () => {
  const vorlage = fs.readFileSync(path.join(__dirname, '../layouts/partials/kasualien.html'), 'utf8');
  assert.ok(vorlage.includes('{{ if and $mehrere (eq (len (.Params.gemeinden | default slice)) 1) }}'));
  assert.ok(vorlage.includes('kasu-card--auswahl'));
  assert.match(css, /html:not\(\[data-gemeinde\]\) \.kasu-card--auswahl, html\[data-gemeinde="all"\] \.kasu-card--auswahl \{ display: none; \}/);
});

test('Büro Wesselburen hat dieselben Zeiten wie im Briefbogen', () => {
  for (const datei of ['../data/bueros.yaml', '../data/kontakt.yaml']) {
    const text = fs.readFileSync(path.join(__dirname, datei), 'utf8');
    assert.ok(!text.includes('Di–Fr'), datei);
  }
  const bueros = fs.readFileSync(path.join(__dirname, '../data/bueros.yaml'), 'utf8');
  assert.match(bueros, /email: wesselburen@kirche-dithmarschen\.de\n  oeffnung: Di–Do · 10–12 Uhr/);
});

test('Folienstriche stehen unter dem Text und sind weiß', () => {
  assert.match(css, /\.hero-punkte \{\s*position: static; transform: none;/);
  assert.match(css, /\.hero-punkt\.ist-aktiv \{ width: 44px; background-color: #fff; \}/);
});

test('auf dem Handy bleibt der Hero knapp: ohne Vorspann und Textlink', () => {
  const block = css.match(/@media \(max-width: 699px\) \{\s*\.hero-text \{[\s\S]*?\n\}/);
  assert.ok(block);
  assert.match(block[0], /\.hero-sub \{ display: none; \}/);
  assert.match(block[0], /\.hero-actions \.hero-link \{ display: none; \}/);
});

test('Gemeindeauswähler dockt ohne Lücke an die gemessene Leistenhöhe an', () => {
  const js = fs.readFileSync(path.join(__dirname, '../assets/js/haupt.js'), 'utf8');
  assert.ok(js.includes("setProperty('--nav-hoehe', nav.getBoundingClientRect().bottom + 'px')"));
  assert.ok(js.includes("observe(nav, { box: 'border-box' })"));
  assert.match(css, /body:has\(\.nav\.scrolled\) \.switcher-section \{ top: var\(--nav-hoehe, 4\.6rem\); \}/);
});

test('Markenzeichen können mehrere Ansprechpersonen tragen', () => {
  const lies = (d) => fs.readFileSync(path.join(__dirname, '..', d), 'utf8');
  assert.match(lies('content/besonderes/jugendreise.md'), /kontaktName: Simon Luthe\nkontaktRolle: Pastor\nweitereKontakte:\n- name: Ulrike Verwold\n  rolle: Pastorin\n/);
  assert.match(lies('content/besonderes/kaffee-licht-und-leben.md'), /kontaktName: Christian Verwold\nkontaktRolle: Pastor\n/);
  assert.ok(lies('layouts/partials/projekt-kachel.html').includes('partial "projekt-kontakte.html" .'));
  assert.ok(lies('layouts/projekt/single.html').includes('$kontakte := partial "projekt-kontakte.html" .'));
  assert.ok(lies('static/admin/config.yml').includes('name: weitereKontakte'));
});

test('Schleswig-Holstein Musik Festival heißt auch auf der Kachel so und hat ein Bild', () => {
  const text = fs.readFileSync(path.join(__dirname, '../content/besonderes/musikfestival.md'), 'utf8');
  assert.match(text, /^kachelTitel: "Schleswig-Holstein Musik Festival"$/m);
  const bild = text.match(/^kachelBild: (.+)$/m);
  assert.ok(bild && fs.existsSync(path.join(__dirname, '../assets', bild[1])));
  assert.match(text, /^kachelBildCredit: Christine Raczka$/m);
});

test('Fußzeile auf dem Handy kompakt: Anschrift und Zeiten ausgeblendet', () => {
  assert.match(css, /\.footer-col:not\(\[data-g="follow"\]\) > \.footer-zeiten \{ display: none; \}/);
  assert.match(css, /\.footer-col:not\(\[data-g="follow"\]\) \{\s*display: grid; grid-template-columns: 3rem 1fr;/);
});

test('Mohltied ohne Urheberzeile im Kicker', () => {
  const text = fs.readFileSync(path.join(__dirname, '../content/besonderes/mohltied.md'), 'utf8');
  assert.match(text, /^overline: Vesperkirche$/m);
  assert.ok(!text.includes('Eine Idee von'));
});

test('Spenden je Gemeinde und Copyright Kirchspiel West', () => {
  const fuss = fs.readFileSync(path.join(__dirname, '../layouts/partials/footer.html'), 'utf8');
  assert.ok(fuss.includes('{{- range $b.gemeinden }}{{ with partial "gemeinde.html" . }}{{ $g := . }}{{ with $g.spendenIban }}'));
  assert.ok(fuss.includes('(cond (gt (len $aktiveListe) 1) "Kirchspiel West" site.Title)'));
  const gemeinden = fs.readFileSync(path.join(__dirname, '../data/gemeinden.yaml'), 'utf8');
  assert.match(gemeinden, /spendenIban: DE30 2145 0000 0192 0395 43/);
  assert.match(gemeinden, /spendenIban: DE51 5206 0410 0506 4031 07/);
  assert.match(gemeinden, /spendenIban: DE22 5206 0410 3306 4031 07\n  spendenInhaber: Ev\.-Luth\. Kirchenkreis Dithmarschen/);
  assert.ok(!gemeinden.includes('DE92'), 'altes Wesselburener Konto');
});

test('Neuenkirchen verankert das Bild links, Helgoland zeigt die Kirche mit Nachweis', () => {
  const g = fs.readFileSync(path.join(__dirname, '../data/gemeinden.yaml'), 'utf8');
  assert.match(g, /hero: \/images\/neuenkirchen\/st-jacobi\.webp\n  heroCredit: Christine Raczka\n[^\n]*\n  heroFokus: 22% center/);
  assert.match(g, /hero: \/images\/helgoland\/st-nicolai-turm\.jpg\n  heroCredit: Redeemer, CC BY-SA 4\.0, Wikimedia Commons/);
  assert.ok(fs.existsSync(path.join(__dirname, '../assets/images/helgoland/st-nicolai-turm.jpg')));
  const start = fs.readFileSync(path.join(__dirname, '../layouts/home.html'), 'utf8');
  assert.ok(start.includes('(printf "object-position: %s" $g.heroFokus)'));
});

test('Wesselburen zeigt bei „Unsere Gemeinden“ die Kirche von außen', () => {
  const g = fs.readFileSync(path.join(__dirname, '../data/gemeinden.yaml'), 'utf8');
  assert.match(g, /kachelBild: \/images\/wesselburen\/kirche-st-bartholomaeus-8451\.jpg/);
  const kacheln = fs.readFileSync(path.join(__dirname, '../layouts/partials/gemeinde-kacheln.html'), 'utf8');
  assert.ok(kacheln.includes('{{ with ($g.kachelBild | default $g.hero) }}'));
});

test('Kirchenkiste nennt Ulrike Verwold und Malte Jericke', () => {
  const text = fs.readFileSync(path.join(__dirname, '../content/besonderes/kirchenkiste.md'), 'utf8');
  assert.match(text, /kontaktName: Ulrike Verwold\nkontaktRolle: Pastorin\nweitereKontakte:\n- name: Malte Jericke\n  rolle: Pastor\n/);
});

test('Terminfilter übernimmt „Was zeigen wir?“ und gibt seine Wahl zurück', () => {
  const js = fs.readFileSync(path.join(__dirname, '../assets/js/termine.js'), 'utf8');
  assert.ok(js.includes("k.closest('.gem-filter, .switcher-pills, .k-filters')"));
  assert.ok(js.includes("sessionStorage.setItem('gemeindewahl', k.dataset.gem || 'all')"));
  assert.ok(js.includes("gemerkt = sessionStorage.getItem('gemeindewahl')"));
  assert.ok(js.includes("wahl.gemeinde = wahlAusAdresse('?gemeinde=' + encodeURIComponent(gemerkt || '')).gemeinde;"));
});

test('„Was ansteht“ zeigt den Aushang der Gemeindeseiten mit dem nächsten Termin als breiter Zeile', () => {
  const start = fs.readFileSync(path.join(__dirname, '../layouts/home.html'), 'utf8');
  assert.match(start, /data-ohne-gruppen[^>]* data-anzahl="7" data-erste="gross"/);
  const block = css.slice(css.indexOf('Startseite „Was ansteht“ im Aushang'));
  assert.match(block, /\.event-grid\[data-erste="gross"\] \{ grid-template-columns: 1fr 1fr; grid-auto-flow: row; \}/);
  assert.match(block, /\.event-grid\[data-erste="gross"\] > \.event-card\.feature \{ grid-column: 1 \/ -1; grid-row: auto; \}/);
  assert.match(block, /\.event-grid > \.event-card\.feature \{[^}]*background: transparent;/);
  assert.match(block, /\.event-grid > \.event-card\.feature \.event-kal strong \{[^}]*font-size: 4\.2rem;/);
});

test('Büsum und Urlauberseelsorge zeigen im Kopf ihr Zeichen und in der Fußzeile ein freigestelltes weißes Logo', () => {
  const g = fs.readFileSync(path.join(__dirname, '../data/gemeinden.yaml'), 'utf8');
  const b = fs.readFileSync(path.join(__dirname, '../data/bueros.yaml'), 'utf8');
  assert.ok(g.includes('logo: /images/logos/buesum-zeichen.png'));
  assert.ok(g.includes('logo: /images/logos/urlauberseelsorge-zeichen.png'));
  assert.ok(b.includes('- bild: /images/logos/buesum-weiss.png'));
  assert.ok(b.includes('- bild: /images/logos/urlauberseelsorge-zeichen-weiss.png'));
  for (const f of ['buesum-zeichen', 'buesum-weiss', 'urlauberseelsorge-zeichen', 'urlauberseelsorge-zeichen-weiss']) {
    assert.ok(fs.existsSync(path.join(__dirname, `../assets/images/logos/${f}.png`)), f);
  }
});

test('Fußzeile: Spendenkonto in der Spalte seines Büros, kein Sünndag, keine Sammelspalte', () => {
  const fuss = fs.readFileSync(path.join(__dirname, '../layouts/partials/footer.html'), 'utf8');
  const bueroSpalte = fuss.slice(fuss.indexOf('{{- range $bueros }}'), fuss.indexOf('data-g="follow"'));
  assert.ok(bueroSpalte.includes('<div class="footer-spende"><b>Spenden</b>'));
  assert.ok(fuss.includes('$ersatzKonto := and site.Params.spenden.iban (not (where $aktiveListe "spendenIban" "!=" nil))'));
  assert.ok(!fuss.includes('Sünndag'));
  const konfig = fs.readFileSync(path.join(__dirname, '../hugo.toml'), 'utf8');
  assert.match(konfig, /\[params\.magazin\]\n    text = ""\n/);
});

test('Übersicht der Markenzeichen: alle Karten in einem Raster, alphabetisch und vollzählig', () => {
  const v = fs.readFileSync(path.join(__dirname, '../layouts/projekt/section.html'), 'utf8');
  assert.ok(v.includes('{{ partial "gemeinde-switcher.html" . }}'));
  assert.ok(v.includes('<section class="usps usps--uebersicht">'));
  assert.ok(v.includes('{{- $schluessel := lower (replace $titel "*" "") | replaceRE "ä" "a" | replaceRE "ö" "o" | replaceRE "ü" "u" | replaceRE "ß" "ss" }}'));
  assert.ok(v.includes('{{- range sort $liste "schluessel" }}{{ partial "projekt-kachel.html" .seite }}'));
  assert.ok(!v.includes('ka-gruppe'));
});

test('Ansprechpersonen der Markenzeichen nach Absprache, auch ohne Eintrag in der Personenliste', () => {
  const lies = (f) => fs.readFileSync(path.join(__dirname, `../content/besonderes/${f}.md`), 'utf8');
  const erwartet = {
    'konfi-ball': ['Simon Luthe', 'Ulrike Verwold'],
    jugendreise: ['Simon Luthe', 'Ulrike Verwold', 'Swantje Luthe'],
    meersegen: ['Simon Luthe', 'Christian Verwold'],
    'kreuz-und-rueben': ['Ulrike Verwold', 'Christian Verwold'],
    'segen-fuer-dich': ['Ulrike Verwold', 'Simon Luthe'],
    'kinder-kirchen-uebernachtung': ['Ulrike Verwold', 'Simon Luthe'],
  };
  for (const [f, namen] of Object.entries(erwartet)) {
    const text = lies(f);
    assert.match(text, new RegExp(`kontaktName: ${namen[0]}\n`), f);
    for (const n of namen.slice(1)) assert.match(text, new RegExp(`- name: ${n}\n`), `${f}: ${n}`);
  }
  const kontakte = fs.readFileSync(path.join(__dirname, '../layouts/partials/projekt-kontakte.html'), 'utf8');
  assert.ok(kontakte.includes('{{- if and (not $rolle) $daten }}{{ $rolle = index $daten "rolle" | default "" }}{{ end -}}'));
});

test('Swantje Luthe steht in der Personenliste, ohne Gemeinde des Kirchspiels, und fährt bei der Jugendreise mit', () => {
  const p = fs.readFileSync(path.join(__dirname, '../data/personen.yaml'), 'utf8');
  assert.match(p, /- name: Swantje Luthe\n  rolle: Pastorin in Hennstedt\n[^\n]*\n  gemeinden: \[\]\n/);
  assert.ok(fs.existsSync(path.join(__dirname, '../assets/images/personen/swantje-luthe.jpg')));
  const j = fs.readFileSync(path.join(__dirname, '../content/besonderes/jugendreise.md'), 'utf8');
  assert.ok(j.includes('  personen:\n  - Simon Luthe\n  - Ulrike Verwold\n  - Swantje Luthe\n'));
});

test('Navigation: Segen ohne doppelte Taufe und Trauung, Hauptpunkte in der kleinen Schriftstufe', () => {
  const kopf = fs.readFileSync(path.join(__dirname, '../layouts/partials/header.html'), 'utf8');
  assert.ok(kopf.includes('{{- if and $mehrere (eq (len (.Params.gemeinden | default slice)) 1) }}{{ continue }}{{ end }}'));
  assert.match(css, /\n\.nav-links > a, \.nav-links > \.nav-dropdown > a, [^{]*\{ font-size: var\(--t-klein\); \}/);
});

test('Taufseite als Muster: viele Wege, Bild, „Gut zu wissen“ statt Orte, Formular auf Knopfdruck', () => {
  const t = fs.readFileSync(path.join(__dirname, '../content/segen/taufe.md'), 'utf8');
  assert.ok(t.includes('  titel: Viele Wege, Ja zu sagen\n'));
  assert.ok(!t.includes('- typ: orte'));
  assert.ok(t.includes('  titel: Viele Wege, Ja zu sagen\n  bild: /images/uploads/meersegen-tauffest.jpg\n'));
  assert.ok(t.includes('- typ: wissen\n'));
  assert.ok(!t.includes('- typ: personen'));
  assert.ok(!t.includes('- typ: hinweis'));
  const b = fs.readFileSync(path.join(__dirname, '../layouts/partials/baustein.html'), 'utf8');
  assert.ok(b.includes('{{- else if eq $art "wissen" -}}'));
  assert.ok(b.includes('<details class="kasu-form-auf">'));
  assert.ok(css.includes('.kasu-wissen__fragen > * { max-width: none; }'));
  const cms = fs.readFileSync(path.join(__dirname, '../static/admin/config.yml'), 'utf8');
  assert.ok(cms.includes('    - name: wissen\n'));
  const l = fs.readFileSync(path.join(__dirname, '../layouts/segen/single.html'), 'utf8');
  assert.ok(l.includes('{{ if and $mehrere (eq (len (.Params.gemeinden | default slice)) 1) }}{{ continue }}{{ end }}'));
});

test('Taufseite: Bild neben „Viele Wege“, Farbkopf ohne Bild, Begleitung als Karten aller Pastor:innen und Musiker:innen, Taufspruch im neuen Fenster', () => {
  const l = fs.readFileSync(path.join(__dirname, '../layouts/segen/single.html'), 'utf8');
  assert.ok(!l.includes('kasu-hero__bild'), 'Farbkopf bleibt ohne Bild');
  assert.ok(fs.readFileSync(path.join(__dirname, '../layouts/partials/baustein-kopf.html'), 'utf8').includes('<div class="kasu-section-bild">'));
  const b = fs.readFileSync(path.join(__dirname, '../layouts/partials/baustein.html'), 'utf8');
  assert.ok(b.includes('(or (hasPrefix .rolle "Pastor") (and (not $b.ohneMusik) (findRE `(?i)musik|kantor` .rolle)))'));
  assert.ok(b.includes('{{- with $seite.Params.gemeinden }}{{ if not (intersect . ($p.gemeinden | default slice)) }}{{ $aktiv = false }}{{ end }}{{ end }}'));
  assert.ok(b.includes('{{- partial "person-karte.html" (dict "person" . "orte" false "zeile" true) }}'));
  assert.ok(!b.includes('kasu-wissen__kreise'), 'Personen sind Kacheln, keine Kreise');
  assert.ok(b.includes('{{ if hasPrefix . "http" }} target="_blank" rel="noopener"{{ end }}'));
  const t = fs.readFileSync(path.join(__dirname, '../content/segen/taufe.md'), 'utf8');
  assert.ok(!/- typ: wissen[\s\S]*?\n  personen:\n/.test(t.split('- typ: formular')[0]));
  assert.ok(css.includes('.kasu[data-farbwelt] .kasu-section.kasu-wissen.kasu-wissen { background: var(--flaeche);'));
});

test('„Andere Lebensfeste“: alle übrigen als farbige Kacheln, schmal als Zeilen, Kontrast für weißen Text', () => {
  const l = fs.readFileSync(path.join(__dirname, '../layouts/segen/single.html'), 'utf8');
  assert.ok(l.includes('<div class="kasu-xref-grid" style="--anzahl: {{ len $andere }}">'));
  assert.ok(l.includes('{{- range $andere }}'));
  assert.ok(!l.includes('range first 3'));
  assert.ok(css.includes('background: color-mix(in srgb, var(--xc) 80%, #14211F); color: #fff;'));
  assert.match(css, /@media \(min-width: 1100px\) \{\n  \.kasu\[data-farbwelt\] \.kasu-xref-grid \{ grid-template-columns: repeat\(var\(--anzahl, 3\), minmax\(0, 1fr\)\); \}/);
});

test('Konfiseite nach dem Muster: Fotoraster mit vier Fotos, „Gut zu wissen“, Formular auf Knopfdruck', () => {
  const k = fs.readFileSync(path.join(__dirname, '../content/segen/konfirmation.md'), 'utf8');
  const ab = k.indexOf('  bilder:\n', k.indexOf('Erlebe, was Gemeinschaft'));
  const raster = k.slice(ab, k.indexOf('  intro:', ab));
  assert.equal((raster.match(/^  - bild: /gm) || []).length, 4);
  assert.ok(raster.includes('  - bild: /images/uploads/konfis-2025.jpg\n'));
  assert.ok(fs.existsSync(path.join(__dirname, '../assets/images/uploads/konfis-2025.jpg')));
  assert.equal((k.match(/^- typ: wissen$/gm) || []).length, 1);
  assert.ok(!k.includes('- typ: personen'));
  assert.ok(!k.includes('- typ: hinweis'));
  assert.ok(k.includes('  knopf: Zur Konfi-Zeit anmelden\n'));
  const b = fs.readFileSync(path.join(__dirname, '../layouts/partials/baustein-kopf.html'), 'utf8');
  assert.ok(b.includes('<div class="kasu-section-bilder">'));
  assert.match(css, /\.kasu-section-bilder__feld:nth-child\(4n\+1\), \.kasu-section-bilder__feld:nth-child\(4n\) \{ grid-column: span 3; \}/);
  const cms = fs.readFileSync(path.join(__dirname, '../static/admin/config.yml'), 'utf8');
  assert.ok(cms.includes('      - name: bilder\n        label: Fotoraster\n'));
});

test('Konfiseite trägt den Text der bisherigen Website und Simon Luthe und Ulrike Verwold als Begleitung', () => {
  const k = fs.readFileSync(path.join(__dirname, '../content/segen/konfirmation.md'), 'utf8');
  assert.ok(!k.includes('Vier Phasen. Ein Weg.'));
  for (const t of ['  titel: Entdecke, was du glaubst\n', '  titel: Gestalte, wie du ihn gehst\n', '  titel: Erlebe, was Gemeinschaft bedeutet\n']) assert.ok(k.includes(t), t);
  for (const w of ['Sozial & Aktiv', 'Kreativ & Digital', 'Strukturiert & Geplant']) assert.ok(k.includes(`    titel: ${w}\n`), w);
  assert.ok(k.includes('  personen:\n  - Simon Luthe\n  - Ulrike Verwold\n'));
  assert.ok(!k.includes('Ina Brinkmann'));
  assert.match(css, /\.kasu\[data-farbwelt\] \.kasu-body > ul \{ columns: 2;/);
});

test('Fotoraster auch im Text-Baustein; Konfi mit drei Rastern, Trauung nach dem Muster mit dem Text der bisherigen Website', () => {
  const kopf = fs.readFileSync(path.join(__dirname, '../layouts/partials/baustein-kopf.html'), 'utf8');
  assert.ok(kopf.includes('<div class="kasu-section-bilder">'));
  const b = fs.readFileSync(path.join(__dirname, '../layouts/partials/baustein.html'), 'utf8');
  assert.equal((b.match(/partial "baustein-kopf\.html"/g) || []).length, 2);
  assert.ok(b.includes('{{ if hasPrefix $k.ziel "http" }} target="_blank" rel="noopener"{{ end }}'));
  const cms = fs.readFileSync(path.join(__dirname, '../static/admin/config.yml'), 'utf8');
  assert.equal((cms.match(/      - name: bilder\n        label: Fotoraster\n/g) || []).length, 2);
  const k = fs.readFileSync(path.join(__dirname, '../content/segen/konfirmation.md'), 'utf8');
  assert.equal((k.match(/^  bilder:$/gm) || []).length, 3);
  for (const f of ['kerzen-in-der-kirche.jpg', 'mohltied-team.jpg', 'kochtoepfe-mohltied.jpg', 'lebendiger-advent.jpg', 'hochzeitstafel.jpg']) {
    assert.ok(fs.existsSync(path.join(__dirname, '../assets/images/uploads', f)), f);
  }
  const t = fs.readFileSync(path.join(__dirname, '../content/segen/trauung.md'), 'utf8');
  assert.ok(!t.includes('Zwei Kirchen.'));
  assert.ok(!t.includes('Drei Schritte'));
  assert.ok(t.includes('  titel: Individuell gestaltet\n  bilder:\n'));
  assert.ok(t.includes('  titel: Trauungen zwischen Marsch und Meer\n'));
  assert.equal((t.match(/^- typ: wissen$/gm) || []).length, 1);
  assert.ok(!t.includes('- typ: personen'));
  assert.ok(!t.includes('- typ: hinweis'));
  assert.ok(t.includes('  knopf: Trauung anfragen\n'));
});

test('Startseite: Highlights vorn in „Was ansteht“, markierte Termine immer im Kopf', () => {
  const home = fs.readFileSync(path.join(__dirname, '../layouts/home.html'), 'utf8');
  assert.ok(home.includes('data-termine data-ohne-gruppen data-highlights-zuerst data-anzahl="7"'));
  const t = fs.readFileSync(path.join(__dirname, '../assets/js/termine.js'), 'utf8');
  assert.ok(t.includes('window.heroTermineAnhaengen(fuerKopf(alle, new Date()).map(alsFolie));'));
  assert.ok(t.includes('var gewollt = function (t) { return t.sliderMarke || cd.imVorlauf(t, jetzt); };'));
  assert.ok(t.includes('var markiert = ohneBildDoppel(cd.nachVorrang(offen.filter(gewollt), jetzt));'));
});

test('Abschied, Seelsorge, Rituale und die Helgoland-Lebensfeste folgen dem Muster der Taufseite', () => {
  const lies = (n) => fs.readFileSync(path.join(__dirname, '../content/segen', n + '.md'), 'utf8');
  for (const n of ['abschied', 'seelsorge', 'rituale', 'taufe-auf-helgoland', 'trauung-auf-helgoland', 'konfirmation-auf-helgoland', 'abschied-auf-helgoland']) {
    const t = lies(n);
    assert.equal((t.match(/^- typ: wissen$/gm) || []).length, 1, n);
    assert.ok(!t.includes('- typ: personen'), n);
    assert.ok(!t.includes('- typ: hinweis'), n);
    assert.ok(/^  (bild|bilder):/m.test(t), n);
    assert.ok(t.trimEnd().endsWith('---'), n);
  }
  const a = lies('abschied');
  assert.ok(a.includes('  titel: Abschied zwischen Marsch und Meer\n'));
  assert.ok(a.includes('  - kicker: Da-Sein\n    titel: Wir hören zu\n'));
  assert.ok(a.includes('{{< frage titel="Wie meldet man eine Trauerfeier an?" >}}'));
  assert.ok(a.includes('- typ: anruf\n  titel: Wir sind für Sie da\n'));
  for (const n of ['abschied', 'seelsorge']) assert.ok(lies(n).includes('  ohneMusik: true\n'), n);
  for (const n of ['taufe', 'trauung', 'konfirmation']) {
    assert.ok(lies(n + '-auf-helgoland').includes(`    ziel: /dokumente/helgoland/anmeldung-${n}.pdf\n`), n);
  }
  const b = fs.readFileSync(path.join(__dirname, '../layouts/partials/baustein.html'), 'utf8');
  assert.ok(b.includes('(and (not $b.ohneMusik) (findRE `(?i)musik|kantor` .rolle))'));
  const cms = fs.readFileSync(path.join(__dirname, '../static/admin/config.yml'), 'utf8');
  assert.match(cms, /- name: ohneMusik\n +label: Nur Pastor:innen\n +widget: boolean\n/);
});

test('Ina Brinkmann steht unter „Wer wir sind“ bei Wesselburen', () => {
  const p = fs.readFileSync(path.join(__dirname, '../data/personen.yaml'), 'utf8');
  assert.match(p, /- name: Ina Brinkmann\n  rolle: Pastorin\n  gemeinden: \[wessel\]\n/);
});

test('Schrift: keine gesperrten Versalien und keine Schmalschrift, fünf benannte Stufen', () => {
  const ordner = path.join(__dirname, '../assets/css');
  for (const f of fs.readdirSync(ordner).filter((d) => d.endsWith('.css'))) {
    const t = fs.readFileSync(path.join(ordner, f), 'utf8');
    assert.ok(!/text-transform:\s*uppercase/.test(t), `${f}: Versalien`);
    assert.ok(!/letter-spacing:\s*0?\.\d+em/.test(t), `${f}: gesperrt`);
    assert.ok(!/font-family:[^;]*Barlow Condensed[^;]*;[^}]*font-size/.test(t), `${f}: Schmalschrift`);
  }
  for (const stufe of ['titel', 'gross', 'karte', 'text', 'klein']) assert.match(css, new RegExp(`--t-${stufe}: `), stufe);
});

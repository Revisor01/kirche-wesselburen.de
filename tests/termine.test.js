// Karten, Zeilen und Kopf-Folien der Termine. Aufruf: node --test
const test = require('node:test');
const assert = require('node:assert/strict');

const WESSEL = { slug: 'wessel', name: 'Wesselburen', churchdeskId: 78941, farbe: '#7A2E3A' };
globalThis.window = { CD_ORG: 2729, CD_TOKEN: '', CD_GEMEINDEN: [WESSEL], CD_MOTIVE: [], CD_KIRCHEN: {} };
const cd = require('../assets/js/churchdesk.js');
const termine = require('../assets/js/termine.js');

const ERLAUBT = {
  div: ['class', 'data-bildart', 'role'], span: ['class', 'data-gem'], strong: [], h2: ['class'], h3: ['class'], p: ['class'],
  img: ['src', 'alt', 'loading', 'decoding'], a: ['href', 'class'], button: ['type', 'class', 'data-erneut']
};

/* Zerlegt die Ausgabe streng: nur bekannte Tags mit bekannten Attributen in Anführungszeichen, dazwischen Text ohne Sonderzeichen. */
function knoten(html) {
  const tags = [];
  const rest = html.replace(/<(\/?)([a-z0-9]+)((?:\s+[a-z-]+="[^"<>]*")*)>/g, (_, zu, name, attribute) => {
    const namen = [...attribute.matchAll(/\s+([a-z-]+)="/g)].map((m) => m[1]);
    assert.ok(ERLAUBT[name], 'unbekanntes Element <' + name + '>');
    namen.forEach((n) => assert.ok(ERLAUBT[name].includes(n), 'unbekanntes Attribut ' + n + ' an <' + name + '>'));
    if (!zu) tags.push(name);
    return '';
  });
  assert.doesNotMatch(rest, /[<>"]/, 'Sonderzeichen außerhalb der bekannten Elemente: ' + rest);
  return tags;
}

const ROH = {
  id: 9, startDate: '2027-01-10T10:00:00.000Z', parishes: [{ id: 78941 }], categories: [{ id: 5, title: '<b>Art</b>' }],
  title: '<img src=x onerror=alert(1)>', locationName: '"><script>', contributor: '<svg onload=alert(2)>',
  summary: 'URL: /haltung/"onmouseover="alert(3)\nEin Text, der lang genug ist, um als Anriss zu erscheinen <i>oder</i> so.',
  image: { 'span4_16-9': 'https://edge.churchdesk.com/x.jpg" onerror="alert(4)', copyright: '<img src=x onerror=alert(5)>' }
};

test('Präparierter Termin erzeugt in Karte, Zeile, Folie und Gottesdienst-Knopf keinen fremden Knoten', () => {
  const t = cd.terminAufbereiten(ROH);
  assert.equal(t.bild, '');
  assert.equal(t.link, '');
  const mitBild = { ...t, bild: 'https://edge.churchdesk.com/x.jpg', bildNachweis: ROH.image.copyright };
  const karte = termine.kachelHtml(mitBild);
  assert.deepEqual(knoten(karte).filter((n) => n === 'img'), ['img']);
  assert.ok(karte.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(karte.includes('&quot;&gt;&lt;script&gt;'));
  assert.ok(!knoten(termine.zeileHtml(mitBild)).includes('script'));
  assert.deepEqual(knoten(termine.folieHtml(termine.alsFolie(mitBild))), ['p', 'h2', 'span', 'span', 'p', 'span', 'div', 'a', 'a']);
  assert.deepEqual(knoten(termine.gottesdienstZeilenHtml([mitBild])), ['div', 'span', 'span', 'span', 'span']);
});

test('Kaufmanns-Und im Titel steht als Zeichen da, nicht als Zeichenfolge', () => {
  const t = cd.terminAufbereiten({ ...ROH, title: 'Kreuz & Rüben, Kraut & Quer', locationName: 'Kirche', contributor: '', summary: '', image: null });
  for (const html of [termine.kachelHtml(t), termine.zeileHtml(t), termine.folieHtml(termine.alsFolie(t)), termine.gottesdienstZeilenHtml([t])]) {
    assert.ok(html.includes('Kreuz &amp; Rüben, Kraut &amp; Quer'), html);
    assert.ok(!html.includes('&amp;amp;'));
  }
});

test('URL-Zeile lässt nur eigene Pfade und http(s) ohne Anführungszeichen durch', () => {
  assert.equal(cd.sicheresZiel('/haltung/'), '/haltung/');
  assert.equal(cd.sicheresZiel('https://example.org/a?b=1'), 'https://example.org/a?b=1');
  assert.equal(cd.sicheresZiel('http://example.org/'), 'http://example.org/');
  assert.equal(cd.sicheresZiel('//example.org/'), '');
  assert.equal(cd.sicheresZiel('javascript:alert(1)'), '');
  assert.equal(cd.sicheresZiel('/a"onclick="x'), '');
  assert.equal(cd.sicheresZiel("https://example.org/'x"), '');
});

test('Bildadressen nur über https', () => {
  assert.equal(cd.sichereBildadresse('https://edge.churchdesk.com/a.jpg?t=1&org=2'), 'https://edge.churchdesk.com/a.jpg?t=1&org=2');
  assert.equal(cd.sichereBildadresse('http://edge.churchdesk.com/a.jpg'), '');
  assert.equal(cd.sichereBildadresse('javascript:alert(1)'), '');
  assert.equal(cd.sichereBildadresse('https://edge.churchdesk.com/a.jpg" onerror="x'), '');
  assert.equal(cd.sichereBildadresse(null), '');
});

test('Anriss aus dem Langtext: Zeichenkürzel aufgelöst und danach maskiert', () => {
  assert.equal(cd.klartext('<p>Kaffee &amp; Kuchen&nbsp;f&uuml;r &#8222;alle&#x201C; &lt;b&gt;</p>'), ' Kaffee & Kuchen f&uuml;r „alle“ <b> ');
  const t = cd.terminAufbereiten({ ...ROH, title: 'Fest', summary: '', image: null, description: '<p>Kaffee &amp; Kuchen f&#252;r alle, dazu Musik &lt;img src=x onerror=alert(1)&gt; im Saal.</p>' });
  const karte = termine.kachelHtml(t);
  knoten(karte);
  assert.ok(karte.includes('Kaffee &amp; Kuchen für alle, dazu Musik &lt;img src=x onerror=alert(1)&gt; im Saal.'), karte);
});

test('Fehlerzustand nennt Knopf und Telefon des Kirchenbüros; ohne Nummer bleibt nur der Knopf', () => {
  const mit = termine.fehlerHtml({ name: 'Kirchenbüro Wesselburen & Neuenkirchen', telefon: '04833 42860', telefonAnzeige: '04833 · 42 860' });
  assert.deepEqual(knoten(mit), ['div', 'p', 'div', 'button', 'p', 'a']);
  assert.ok(mit.includes('Die Termine lassen sich gerade nicht laden.'));
  assert.ok(mit.includes('>Erneut versuchen</button>'));
  assert.ok(mit.includes('Kirchenbüro Wesselburen &amp; Neuenkirchen: <a href="tel:0483342860">04833 · 42 860</a>'));
  assert.ok(!mit.includes('Zurzeit sind keine Termine eingetragen'));

  for (const ohne of [termine.fehlerHtml(undefined), termine.fehlerHtml({ name: 'Büro', telefon: '' })]) {
    assert.deepEqual(knoten(ohne), ['div', 'p', 'div', 'button']);
    assert.ok(!ohne.includes('tel:'));
  }
  assert.ok(termine.fehlerHtml({ name: 'x', telefon: '+49 4833 428600' }).includes('<a href="tel:+494833428600">+49 4833 428600</a>'));
});

test('Die Telefonnummer kommt aus den Seitendaten, nicht aus dem Skript', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const lies = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
  assert.match(lies('layouts/partials/scripts.html'), /window\.CD_BUERO = /);
  for (const datei of ['churchdesk.js', 'termine.js', 'termin.js']) assert.doesNotMatch(lies('assets/js/' + datei), /04833|42860|428600/);
});

/* 220 Termine über sieben Monate, rund drei Viertel davon wöchentliche Gruppen: die Lage, in der die Liste früher bei 120 abbrach. */
function vieleTermine() {
  const liste = [];
  for (let i = 0; i < 220; i++) {
    const tag = new Date(Date.UTC(2027, 0, 4 + Math.floor(i * 205 / 220), 9 + (i % 8), 0));
    const art = i % 50 === 0 ? 'neuen' : 'wessel';
    const roh = { id: 1000 + i, startDate: tag.toISOString(), parishes: [{ id: art === 'neuen' ? 85154 : 78941 }], summary: '' };
    if (i % 4 === 0) Object.assign(roh, { title: 'Gottesdienst', categories: [{ id: 71542, title: 'Gottesdienst' }] });
    else if (i % 4 === 1) Object.assign(roh, { title: 'Kantorei', categories: [{ id: 71547, title: 'Musikalische Probe' }] });
    else if (i % 4 === 2) Object.assign(roh, { title: 'Singkreis am Abend', categories: [{ id: 71547, title: 'Musikalische Probe' }] });
    else Object.assign(roh, { title: 'Pfadfindertreffen', categories: [{ id: 71544, title: 'Kinder- und Jugendarbeit' }] });
    liste.push(roh);
  }
  return liste;
}

test('Kalender: alle 220 Termine sind über „Weitere Monate zeigen“ erreichbar, nichts wird still abgeschnitten', () => {
  const NEUEN = { slug: 'neuen', name: 'Neuenkirchen', churchdeskId: 85154, farbe: '#1F3A5F' };
  globalThis.window.CD_GEMEINDEN.push(NEUEN);
  const alle = vieleTermine().map(cd.terminAufbereiten);
  const mitGruppen = termine.kalenderAuswahl(alle, { gruppen: true });
  assert.equal(mitGruppen.length, 220);

  let monate = 2, plan = termine.kalenderPlan(mitGruppen, monate), klicks = 0;
  assert.equal(plan.monate.length, 2);
  assert.deepEqual(plan.monate.map((x) => x.titel + ' ' + x.jahr), ['Januar 2027', 'Februar 2027']);
  assert.ok(plan.rest > 0);
  while (plan.rest > 0) {
    monate += 2; klicks++;
    plan = termine.kalenderPlan(mitGruppen, monate);
  }
  const gezeigt = [].concat(...plan.monate.map((x) => x.termine)).map((t) => t.id);
  assert.equal(gezeigt.length, 220);
  assert.equal(new Set(gezeigt).size, 220);
  assert.equal(plan.monate.length, 7);
  assert.equal(klicks, 3);
  assert.equal(plan.weitere, 0);
});

test('Kalender: wöchentliche Gruppen sind zunächst ausgeblendet und kommen mit dem Schalter', () => {
  const alle = vieleTermine().map(cd.terminAufbereiten);
  const ohne = termine.kalenderAuswahl(alle, {});
  assert.equal(ohne.length, 55);
  assert.ok(ohne.every((t) => t.istGottesdienst));
  assert.equal(termine.kalenderAuswahl(alle, { gruppen: true }).length, 220);
  assert.equal(termine.istGruppe(alle[2]), true, 'Probe an der Kategorie erkannt, nicht am Titel');
  assert.equal(termine.istGruppe(alle[3]), true, 'Gruppe am Titel erkannt');
  assert.equal(termine.istGruppe(alle[0]), false);
});

test('Kalender: Gemeinde und Art filtern zusammen', () => {
  const alle = vieleTermine().map(cd.terminAufbereiten);
  assert.equal(termine.kalenderAuswahl(alle, { gemeinde: 'neuen', gruppen: true }).length, 5);
  assert.equal(termine.kalenderAuswahl(alle, { gemeinde: 'wessel', art: 'gottesdienst' }).length, 52);
  assert.equal(termine.kalenderAuswahl(alle, { gemeinde: 'neuen', art: 'gottesdienst', gruppen: true }).length, 3);
});

test('Kalender: der Filterstand steht in der Adresse und kommt von dort zurück', () => {
  assert.deepEqual(termine.wahlAusAdresse('?gemeinde=wessel&art=gottesdienst&gruppen=1&monate=6'), { gemeinde: 'wessel', art: 'gottesdienst', gruppen: true, monate: 6 });
  assert.deepEqual(termine.wahlAusAdresse(''), { gemeinde: '', art: '', gruppen: false, monate: 2 });
  assert.deepEqual(termine.wahlAusAdresse('?gemeinde=<script>&art=alles&gruppen=ja&monate=999'), { gemeinde: '', art: '', gruppen: false, monate: 2 });
  assert.equal(termine.adresseAusWahl({ gemeinde: 'wessel', art: 'gottesdienst', gruppen: true, monate: 6 }), '?gemeinde=wessel&art=gottesdienst&gruppen=1&monate=6');
  assert.equal(termine.adresseAusWahl({ gemeinde: '', art: '', gruppen: false, monate: 2 }), '');
  assert.equal(termine.adresseAusWahl({ gemeinde: 'neuen', art: '', gruppen: false, monate: 2 }), '?gemeinde=neuen');
});

test('Die Terminseite kennt keine feste Obergrenze mehr und trägt den Gruppen-Schalter', () => {
  const html = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'layouts/termine/list.html'), 'utf8');
  assert.doesNotMatch(html, /data-anzahl/);
  assert.match(html, /data-kalender/);
  assert.match(html, /data-gruppen[^>]*aria-pressed="false"[^>]*>Wöchentliche Gruppen zeigen</);
});

test('Der Knopf „Nächster Gottesdienst“ allein genügt, damit eine Seite die Termine holt', () => {
  assert.equal(termine.brauchtTermine({ behaelter: 0, markenzeichen: false, gottesdienstKnopf: true }), true);
  assert.equal(termine.brauchtTermine({ behaelter: 0, markenzeichen: false, gottesdienstKnopf: false }), false);
  assert.equal(termine.brauchtTermine({ behaelter: 2, markenzeichen: false, gottesdienstKnopf: false }), true);
  assert.equal(termine.brauchtTermine({ behaelter: 0, markenzeichen: true, gottesdienstKnopf: false }), true);
  const js = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'assets/js/termine.js'), 'utf8');
  assert.ok(js.includes("gottesdienstKnopf: !!document.getElementById('navLive')"));
});

test('Kalender und Terminseite halten ihren Platz frei, bis die Termine da sind', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const css = fs.readFileSync(path.join(__dirname, '../assets/css/sektion-kalender.css'), 'utf8');
  assert.match(css, /\n\.k-feed \{ min-height: 100svh; \}/);
  assert.match(css, /\n\.ein-termin \.termin-einzeln \{ min-height: 100svh; \}/);
  assert.match(fs.readFileSync(path.join(__dirname, '../layouts/termine/list.html'), 'utf8'), /class="container-x termin-zurueck" data-termin-zurueck hidden>/);
  assert.match(fs.readFileSync(path.join(__dirname, '../layouts/termine/list.html'), 'utf8'), /data-termin-inhalt[^>]*><p class="[^"]*termin-lade"/);
  const js = fs.readFileSync(path.join(__dirname, '../assets/js/termine.js'), 'utf8');
  assert.ok(js.includes('if (einzeln) behaelter = [].filter.call(behaelter, function (b) { return b !== kalender; });'));
});

test('Terminfolie im Kopf: Plakat als ganze Karte neben dem Text, Titel ohne automatische Trennung', () => {
  const lies = (p) => require('node:fs').readFileSync(require('node:path').join(__dirname, '..', p), 'utf8');
  const css = lies('assets/css/nachtrag-termine.css');
  const flyer = /\.hero-folie\.hero-folie--termin img\.hero-flyer \{([^}]*)\}/.exec(css)[1];
  assert.match(flyer, /object-fit: contain;/);
  assert.match(flyer, /width: auto; height: auto;/);
  assert.match(flyer, /rotate\(1\.6deg\)/);
  assert.match(css, /\.hero-folie\.hero-folie--termin::before, \.hero-folie\.hero-folie--termin::after \{ content: none; \}/);
  const titel = /\.hero \.hero-text\.hero-text--termin \.hero-title \{([^}]*)\}/.exec(css)[1];
  assert.match(titel, /hyphens: manual;/);
  assert.match(titel, /text-wrap: balance;/);
  const js = lies('assets/js/haupt.js');
  assert.ok(js.includes("img.className = 'hero-flyer';"));
  assert.ok(js.includes("text.className = 'hero-text hero-text--termin' + (t.bild ? ' hero-text--flyer' : '');"));
  assert.ok(!js.includes('termine.slice(0, 6)'));
  /* Die Gemeindefolien kommen weiter aus dem Layout und tragen keine der neuen Klassen. */
  assert.ok(!lies('layouts/home.html').includes('hero-text--termin'));
});

test('Der Bildwechsel läuft genau eine Runde und ruht dann wieder auf der ersten Folie', () => {
  let stand = { folie: 0, schritte: 0 };
  const gezeigt = [];
  for (let n = 0; n < 4; n++) {
    stand = termine.wechselSchritt(stand, 4);
    gezeigt.push([stand.folie, stand.laeuft]);
  }
  assert.deepEqual(gezeigt, [[1, true], [2, true], [3, true], [0, false]]);
  /* Kommen unterwegs Terminfolien dazu, gehören sie zur selben Runde. */
  assert.deepEqual(termine.wechselSchritt({ folie: 1, schritte: 1 }, 4), { folie: 2, schritte: 2, laeuft: true });
  assert.deepEqual(termine.wechselSchritt({ folie: 1, schritte: 1 }, 2), { folie: 0, schritte: 2, laeuft: false });
});

test('Neben den Punkten steht ein Knopf zum Anhalten, per Tastatur und Finger erreichbar', () => {
  const lies = (p) => require('node:fs').readFileSync(require('node:path').join(__dirname, '..', p), 'utf8');
  const start = lies('layouts/home.html');
  assert.ok(start.includes('<button type="button" class="hero-pause" data-hero-pause data-laeuft="1" aria-label="Bildwechsel anhalten" hidden>'));
  assert.ok(start.indexOf('data-hero-punkte') < start.indexOf('data-hero-pause'));
  const js = lies('assets/js/haupt.js');
  assert.ok(js.includes("pause.setAttribute('aria-label', an ? 'Bildwechsel fortsetzen' : 'Bildwechsel anhalten');"));
  assert.ok(js.includes('if (!ruhig && !ruht && !uhr && folien().length > 1) uhr = setInterval(weiter, DAUER);'));
  assert.ok(js.includes('if (pause) pause.hidden = ruhig || soll < 2;'));
  assert.match(lies('assets/css/nachtrag-termine.css'), /\.hero-pause \{[^}]*width: 44px; height: 44px;/);
});

test('Filterleiste der Terminseite: Papiergrund statt Weiß, linksbündig statt zentriert', () => {
  const css = require('node:fs').readFileSync(require('node:path').join(__dirname, '../assets/css/sektion-kalender.css'), 'utf8');
  const ende = css.slice(css.lastIndexOf('/* Filterleiste auf Papiergrund'));
  assert.match(ende, /\.k-filter-section \{ background: var\(--bg\);/);
  assert.match(ende, /\.k-filter-inner, \.k-filter-inner > div \{ align-items: flex-start; justify-content: flex-start; justify-items: start; \}/);
  assert.match(ende, /\.k-filters \{ justify-content: flex-start; \}/);
  assert.match(ende, /\.k-filter-inner \{ padding-inline: var\(--rand\); \}/);
  assert.doesNotMatch(ende, /center/);
});

test('Die Textschrift wird vorab geladen, damit Filterknöpfe nicht nach dem ersten Bild neu umbrechen', () => {
  const fs = require('node:fs'), path = require('node:path');
  const kopf = fs.readFileSync(path.join(__dirname, '../layouts/partials/head.html'), 'utf8');
  for (const schnitt of ['400', '500']) {
    const datei = '/fonts/barlow-latin-' + schnitt + '-normal.woff2';
    assert.ok(kopf.includes('<link rel="preload" href="' + datei + '" as="font" type="font/woff2" crossorigin>'), datei);
    assert.ok(fs.existsSync(path.join(__dirname, '../static', datei)), datei);
    assert.ok(kopf.indexOf(datei) < kopf.indexOf('/fonts/schriften.css'));
  }
});

test('das Datum klebt nur neben den Terminen, nie darüber, und bleibt unter der Filterleiste sichtbar', () => {
  const css = require('node:fs').readFileSync(require('node:path').join(__dirname, '../assets/css/sektion-kalender.css'), 'utf8');
  assert.doesNotMatch(css.match(/^\.k-day-date \{[^}]*\}/m)[0], /sticky/);
  assert.match(css, /@media \(min-width: 900px\) \{\n  \.k-day-block \{ grid-template-columns: 220px 1fr; gap: 3rem; \}\n(?:  \/\*.*\*\/\n)?  \.k-day-date \{ position: sticky; top: 12rem; \}\n\}/);
});

// Status eines Termins: Absage, Ausgebucht, Geändert, Anmeldung, Highlight. Aufruf: node --test
const test = require('node:test');
const assert = require('node:assert/strict');

const WESSEL = { slug: 'wessel', name: 'Wesselburen', churchdeskId: 78941, farbe: '#7A2E3A' };
globalThis.window = { CD_ORG: 2729, CD_TOKEN: '', CD_GEMEINDEN: [WESSEL], CD_MOTIVE: [{ name: 'Werwolf-Nacht', url: '/besonderes/werwolf/', stichworte: ['Werwolf'], bild: '/w.webp' }], CD_KIRCHEN: {} };
const cd = require('../assets/js/churchdesk.js');
const termine = require('../assets/js/termine.js');
const termin = require('../assets/js/termin.js');

const JETZT = new Date('2027-01-01T08:00:00Z');
const TAG = 24 * 3600 * 1000;
const inTagen = (n) => new Date(JETZT.getTime() + n * TAG).toISOString();
const roh = (felder) => ({ id: 1, title: 'Werwolf-Nacht in der Kirche', startDate: inTagen(3), parishes: [{ id: 78941 }], categories: [{ id: 71542, title: 'Gottesdienst' }], summary: '', ...felder });
const t = (felder) => cd.terminAufbereiten(roh(felder));

test('Absage: cancelledAt oder ein Titel mit „Abgesagt:“, „Fällt aus:“, „Entfällt:“; das Vorwort kommt aus dem Titel', () => {
  for (const titel of ['Abgesagt: Werwolf-Nacht in der Kirche', 'ABGESAGT:Werwolf-Nacht in der Kirche', 'Fällt aus: Werwolf-Nacht in der Kirche', ' entfällt : Werwolf-Nacht in der Kirche']) {
    const a = t({ title: titel });
    assert.equal(a.abgesagt, true, titel);
    assert.equal(a.titel, 'Werwolf-Nacht in der Kirche', titel);
  }
  assert.equal(t({ cancelledAt: '2026-12-30T10:00:00Z' }).abgesagt, true);
  assert.equal(t({}).abgesagt, false);
  assert.equal(t({ title: 'Abgesagt wird nichts: Sommerfest' }).abgesagt, false);
  assert.equal(t({ title: 'Was ausfällt: ein Abend' }).titel, 'Was ausfällt: ein Abend');
});

test('Marken: Fällt aus, Geändert, Ausgebucht, Mit Anmeldung', () => {
  assert.deepEqual(cd.marken(t({})), []);
  assert.deepEqual(cd.marken(t({ title: 'Abgesagt: Fest', summary: 'KAT: Ausgebucht, Geändert\nANMELDUNG: https://example.org/a' })), ['Fällt aus']);
  assert.deepEqual(cd.marken(t({ summary: 'KAT: Infoscreen, Ausgebucht' })), ['Ausgebucht']);
  assert.deepEqual(cd.marken(t({ summary: '<p>KAT: Geändert</p>' })), ['Geändert']);
  assert.deepEqual(cd.marken(t({ summary: 'KAT: geaendert' })), ['Geändert']);
  assert.deepEqual(cd.marken(t({ summary: 'KAT: Geändert\nANMELDUNG: https://example.org/a' })), ['Geändert', 'Mit Anmeldung']);
  assert.deepEqual(cd.marken(t({ summary: 'KAT: Ausgebucht\nANMELDUNG: https://example.org/a' })), ['Ausgebucht']);
});

test('ANMELDUNG: nur https, mailto und tel; die Zeile erscheint nicht im Text', () => {
  const gut = {
    'https://forms.churchdesk.com/f/abc': 'https://forms.churchdesk.com/f/abc',
    'mailto:buero@example.org': 'mailto:buero@example.org',
    'tel:+494833123': 'tel:+494833123',
    'buero@example.org': 'mailto:buero@example.org'
  };
  for (const [ein, aus] of Object.entries(gut)) assert.equal(t({ summary: 'ANMELDUNG: ' + ein + '\nBitte bis Freitag.' }).anmeldung, aus, ein);
  for (const boese of ['javascript:alert(1)', 'http://example.org/', 'data:text/html,x', '//example.org', '/anmeldung/', 'https://example.org/"onclick="x', 'mailto:a@b"x', 'vbscript:x']) {
    assert.equal(t({ summary: 'ANMELDUNG: ' + boese }).anmeldung, '', boese);
  }
  const a = t({ summary: 'KAT: Highlight\nANMELDUNG: https://example.org/a\nBitte bis Freitag anmelden.', description: '<p>ANMELDUNG: https://example.org/a</p><p>Text.</p>' });
  assert.equal(a.beschreibung, 'Bitte bis Freitag anmelden.');
  assert.equal(a.langtext, '<p>Text.</p>');
  assert.equal(a.highlight, true);
  assert.equal(t({ summary: 'KAT: Ausgebucht ANMELDUNG: https://example.org/a' }).ausgebucht, true);
});

test('Marken stehen in Karte und Zeile; Abgesagtes bleibt dort sichtbar', () => {
  const aus = t({ title: 'Abgesagt: Werwolf-Nacht in der Kirche' });
  for (const html of [termine.kachelHtml(aus), termine.zeileHtml(aus)]) {
    assert.ok(html.includes('<span class="marke marke--aus">Fällt aus</span>'), html);
    assert.ok(html.includes('>Werwolf-Nacht in der Kirche<'));
    assert.ok(!html.includes('Abgesagt:'));
  }
  const voll = termine.kachelHtml(t({ summary: 'KAT: Ausgebucht' }));
  assert.ok(voll.includes('<span class="marke">Ausgebucht</span>'));
  assert.ok(termine.zeileHtml(t({ summary: 'ANMELDUNG: tel:+49123' })).includes('<span class="marke">Mit Anmeldung</span>'));
  assert.ok(!termine.kachelHtml(t({})).includes('class="marke'));
  assert.doesNotMatch(require('node:fs').readFileSync(require('node:path').join(__dirname, '../assets/js/termine.js'), 'utf8'), /liste\.filter\(function \(t\) \{ return !t\.abgesagt; \}\)/);
});

test('Abgesagtes erscheint nie in Kopf-Folie, Markenzeichen-Zeile oder Gottesdienst-Knopf', () => {
  const aus = t({ title: 'Abgesagt: Werwolf-Nacht in der Kirche', summary: 'KAT: Highlight, Slider', image: { 'span4_16-9': 'https://edge.churchdesk.com/a.jpg' } });
  const gut = t({ id: 2, title: 'Gottesdienst', startDate: inTagen(5) });
  assert.deepEqual(termine.fuerKopf([aus, gut], JETZT).map((x) => x.id), [2]);
  assert.deepEqual(termine.fuerKopf([aus], JETZT), []);
  assert.deepEqual(termine.fuerGottesdienstKnopf([aus, gut]).map((x) => x.id), [2]);
  assert.equal(termine.fuerMarkenzeichen(aus, JETZT), null);
  assert.equal(termine.fuerMarkenzeichen(t({ id: 3 }), JETZT).url, '/besonderes/werwolf/');
  assert.deepEqual(cd.nachVorrang([aus, gut], JETZT).map((x) => x.id), [1, 2]);
});

test('Detailseite: Absage ohne Kalenderknopf, Anmeldung mit Knopf, Geändert und Ausgebucht als Hinweis', () => {
  const seite = (felder) => termin.aufbauen(t(felder), null, '', JETZT);
  const aus = seite({ title: 'Entfällt: Werwolf-Nacht in der Kirche', summary: 'ANMELDUNG: https://example.org/a' });
  assert.ok(aus.includes('Dieser Termin fällt aus.'));
  assert.ok(!aus.includes('data-termin-kalender'));
  assert.ok(!aus.includes('>Anmelden<'));
  assert.ok(aus.includes('<h1 class="m-title">Werwolf-Nacht in der Kirche</h1>'));

  const offen = seite({ summary: 'ANMELDUNG: https://example.org/a?b=1&c=2' });
  assert.ok(offen.includes('<a class="btn btn-solid" href="https://example.org/a?b=1&amp;c=2" target="_blank" rel="noopener" data-messung="Anmeldung geöffnet">Anmelden</a>'));
  assert.ok(offen.includes('data-termin-kalender'));
  assert.ok(seite({ summary: 'ANMELDUNG: mailto:buero@example.org' }).includes('<a class="btn btn-solid" href="mailto:buero@example.org" data-messung="Anmeldung geöffnet">Anmelden</a>'));
  assert.ok(!seite({}).includes('>Anmelden<'));

  const voll = seite({ summary: 'KAT: Ausgebucht\nANMELDUNG: https://example.org/a' });
  assert.ok(voll.includes('Dieser Termin ist ausgebucht.'));
  assert.ok(!voll.includes('>Anmelden<'));
  assert.ok(seite({ summary: 'KAT: Geändert' }).includes('Bei diesem Termin hat sich etwas geändert.'));
});

test('Highlight steht erst 42 Tage vorher vorn, und höchstens drei auf einmal', () => {
  const h = (id, tage) => t({ id, startDate: inTagen(tage), summary: 'KAT: Highlight' });
  const n = (id, tage) => t({ id, startDate: inTagen(tage) });
  assert.deepEqual(cd.nachVorrang([n(1, 2), h(2, 42), h(3, 43), n(4, 50)], JETZT).map((x) => x.id), [2, 1, 3, 4]);
  assert.deepEqual(cd.nachVorrang([n(1, 1), h(2, 2), h(3, 3), h(4, 4), h(5, 5), n(6, 6)], JETZT).map((x) => x.id), [2, 3, 4, 1, 5, 6]);
  /* Im Kopf: Highlights nur im Vorlauf, ausdrücklich als Slider Markiertes immer. */
  const slider = t({ id: 7, startDate: inTagen(90), summary: 'KAT: Slider' });
  assert.deepEqual(termine.fuerKopf([h(2, 10), h(3, 80), slider], JETZT).map((x) => x.id), [2, 7]);
});

test('Im Kopf steht je Bild nur eine Folie, der frühere Termin, und höchstens zwei Terminfolien', () => {
  const bild = (nummer, datei, name) => ({ 'span4_16-9': 'https://edge.churchdesk.com/event-' + nummer + '/span4_16-9/public/o/2729/' + datei + '?t=1', title: name });
  const spaet = t({ id: 1, startDate: inTagen(9), summary: 'KAT: Slider', image: bild(1, 'tmpab_mohltied-karte_1.jpg', 'Mohltied-Karte.jpg') });
  const frueh = t({ id: 2, startDate: inTagen(2), summary: 'KAT: Slider', image: bild(2, 'tmpab_mohltied-karte.jpg', 'mohltied-karte.jpg') });
  const anders = t({ id: 3, startDate: inTagen(4), summary: 'KAT: Slider', image: bild(3, 'lesung.jpg', 'Lesung.jpg') });
  const dritter = t({ id: 4, startDate: inTagen(5), summary: 'KAT: Slider', image: bild(4, 'konzert.jpg', 'Konzert.jpg') });
  assert.deepEqual(termine.fuerKopf([frueh, anders, spaet], JETZT).map((x) => x.id), [2, 3]);
  assert.deepEqual(termine.fuerKopf([spaet, frueh], JETZT).map((x) => x.id), [2]);
  assert.deepEqual(termine.fuerKopf([frueh, anders, dritter], JETZT).map((x) => x.id), [2, 3]);
  /* Ohne Bildnamen entscheidet der Dateiname, die Nummer des Termins im Pfad zählt nicht. */
  const a = t({ id: 5, startDate: inTagen(2), summary: 'KAT: Slider', image: { 'span4_16-9': 'https://edge.churchdesk.com/event-5/x/flyer.jpg?t=1' } });
  const b = t({ id: 6, startDate: inTagen(3), summary: 'KAT: Slider', image: { 'span4_16-9': 'https://edge.churchdesk.com/event-6/x/flyer.jpg?t=2' } });
  assert.deepEqual(termine.fuerKopf([a, b], JETZT).map((x) => x.id), [5]);
  /* Ein Highlight weicht keinem früheren gewöhnlichen Termin mit demselben Bild; der wiederholt es dann nicht. */
  const alltag = t({ id: 9, startDate: inTagen(1), image: bild(9, 'kirche.jpg', 'Kirche.jpg') });
  const fest = t({ id: 10, startDate: inTagen(20), summary: 'KAT: Highlight', image: bild(10, 'kirche_1.jpg', 'Kirche.jpg') });
  assert.deepEqual(termine.fuerKopf([alltag, fest, anders], JETZT).map((x) => x.id), [10, 3]);
  /* Termine ohne Bild gelten nie als doppelt. */
  assert.deepEqual(termine.fuerKopf([t({ id: 7, summary: 'KAT: Slider' }), t({ id: 8, startDate: inTagen(4), summary: 'KAT: Slider' })], JETZT).map((x) => x.id), [7, 8]);
});

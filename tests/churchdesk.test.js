// Aufruf: node --test
const test = require('node:test');
const assert = require('node:assert/strict');

const HELGOLAND = { slug: 'helgoland', name: 'Helgoland', churchdeskId: 36066, churchdeskOrg: 2934, gottesdienstKategorie: 77440 };
const WESSEL = { slug: 'wessel', name: 'Wesselburen', churchdeskId: 78941 };
globalThis.window = { CD_ORG: 2729, CD_TOKEN: '', CD_GEMEINDEN: [WESSEL, HELGOLAND] };
const cd = require('../assets/js/churchdesk.js');

const widget = {
  id: 65264405,
  title: 'Gottesdienst',
  startDate: '2026-11-08T09:00:00.000Z',
  endDate: '2026-11-08T10:00:00.000Z',
  allDay: false,
  contributor: 'Prädikant Heiko Frubrich',
  summary: '',
  description: null,
  locationName: 'Helgoland | St. Nicolai-Kirche',
  churches: [{ id: 36066, name: 'Helgoland' }],
  eventCategories: [{ id: 77440, title: 'Gottesdienst', color: 28 }],
  image: null
};

test('Widget-Termin landet bei seiner Gemeinde', () => {
  const t = cd.terminAufbereiten(cd.widgetZuRoh(widget));
  assert.equal(t.gemeinde.slug, 'helgoland');
  assert.equal(t.id, 65264405);
  assert.equal(t.beginn.toISOString(), '2026-11-08T09:00:00.000Z');
});

test('Gottesdienst wird an der Kategorie der eigenen Organisation erkannt', () => {
  assert.equal(cd.terminAufbereiten(cd.widgetZuRoh(widget)).istGottesdienst, true);
  const konzert = { ...widget, eventCategories: [{ id: 77446, title: 'Konzerte' }] };
  assert.equal(cd.terminAufbereiten(cd.widgetZuRoh(konzert)).istGottesdienst, false);
});

test('Ort ohne vorangestellten Gemeindenamen, Kategorie mit Namen', () => {
  const t = cd.terminAufbereiten(cd.widgetZuRoh(widget));
  assert.equal(t.ort, 'St. Nicolai-Kirche');
  assert.deepEqual(t.kategorien, ['Gottesdienst']);
  assert.equal(t.personen, 'Prädikant Heiko Frubrich');
});

test('Bild aus dem Widget wird groß angefordert, fehlendes bleibt leer', () => {
  assert.equal(cd.terminAufbereiten(cd.widgetZuRoh(widget)).bild, '');
  const mitBild = { ...widget, image: 'https://edge.churchdesk.com/event/span4_16-9/x.jpg' };
  assert.equal(cd.terminAufbereiten(cd.widgetZuRoh(mitBild)).bild, 'https://edge.churchdesk.com/event/span12_16-9/x.jpg');
});

test('Termin einer ruhenden oder fremden Kirche bekommt keine Gemeinde', () => {
  const fremd = { ...widget, churches: [{ id: 99999, name: 'Anderswo' }] };
  assert.equal(cd.terminAufbereiten(cd.widgetZuRoh(fremd)).gemeinde, null);
});

test('West-Gottesdienst bleibt an Kategorie 71542 erkennbar', () => {
  const roh = { id: 1, title: 'Gottesdienst', startDate: '2026-11-08T09:00:00.000Z', parishes: [{ id: 78941 }], categories: [{ id: 71542, name: 'Gottesdienst' }] };
  const t = cd.terminAufbereiten(roh);
  assert.equal(t.gemeinde.slug, 'wessel');
  assert.equal(t.istGottesdienst, true);
});

test('Highlight und Slider aus der KAT-Zeile; Highlights stehen vorn, sonst bleibt die Zeitfolge', () => {
  const basis = { startDate: '2026-11-14T15:30:00.000Z', parishes: [{ id: 78941 }], categories: [] };
  const helgoland = cd.terminAufbereiten({ ...basis, id: 1, title: 'Helgoland', summary: '' });
  const brahms = cd.terminAufbereiten({ ...basis, id: 2, title: 'Brahms', startDate: '2026-11-14T18:30:00.000Z', summary: 'KAT: Infoscreen, Highlight\n\nText' });
  const slider = cd.terminAufbereiten({ ...basis, id: 3, title: 'Slider', startDate: '2026-11-15T08:30:00.000Z', summary: '<p>KAT: Infoscreen, Slider</p>' });
  const spaet = cd.terminAufbereiten({ ...basis, id: 4, title: 'Spät', startDate: '2026-11-20T08:30:00.000Z', summary: 'KAT: Highlight' });
  assert.equal(helgoland.highlight, false);
  assert.equal(brahms.highlight, true);
  assert.equal(brahms.slider, true);
  assert.equal(slider.highlight, false);
  assert.equal(slider.slider, true);
  assert.equal(brahms.beschreibung, 'Text');
  assert.deepEqual(cd.nachVorrang([helgoland, brahms, slider, spaet]).map((t) => t.id), [2, 4, 1, 3]);
  assert.deepEqual(cd.nachVorrang([helgoland, slider]).map((t) => t.id), [1, 3]);
});

test('URL-Zeile führt die Folie auf eine eigene Seite', () => {
  const roh = Object.assign({}, cd.widgetZuRoh(widget), { summary: 'KAT: Highlight\n\nURL: /haltung/\n\nText' });
  const t = cd.terminAufbereiten(roh);
  assert.equal(t.link, '/haltung/');
  assert.equal(t.slider, true);
});

test('URL-Zeile mit fremdem Schema wird verworfen', () => {
  const roh = Object.assign({}, cd.widgetZuRoh(widget), { summary: 'KAT: Slider\n\nURL: javascript:alert(1)' });
  assert.equal(cd.terminAufbereiten(roh).link, '');
  const ohne = cd.terminAufbereiten(cd.widgetZuRoh(widget));
  assert.equal(ohne.link, '');
});

test('Terminauswahl nach Nummern: nur die genannten, in Zeitfolge; ohne Nummern alle', () => {
  const basis = { parishes: [{ id: 78941 }], categories: [], summary: '' };
  const a = cd.terminAufbereiten({ ...basis, id: 51475106, title: 'A', startDate: '2027-01-13T18:00:00.000Z' });
  const b = cd.terminAufbereiten({ ...basis, id: 55313004, title: 'B', startDate: '2027-01-20T18:00:00.000Z' });
  const c = cd.terminAufbereiten({ ...basis, id: 99, title: 'C', startDate: '2027-01-21T18:00:00.000Z' });
  assert.deepEqual(cd.nachNummern([a, b, c], '55313004, 51475106').map((t) => t.id), [51475106, 55313004]);
  assert.deepEqual(cd.nachNummern([a, b, c], '').map((t) => t.id), [51475106, 55313004, 99]);
  assert.deepEqual(cd.nachNummern([a, b, c], '12345').map((t) => t.id), []);
});

const WEST = {
  id: 7, title: 'Gottesdienst "Gott sprengt Systeme"', startDate: '2026-12-20T10:00:00.000Z', endDate: '2026-12-20T11:00:00.000Z',
  showEndtime: true, cancelledAt: null, price: ' 12 € ', parishes: [{ id: 78941 }], categories: [],
  summary: 'KAT: Slider\nKurz gesagt.', description: '<p>KAT: Slider</p><p>Erster Absatz.</p><p>Zweiter.</p>',
  locationObj: { address: 'Marktstr. 2', zipcode: '25764', city: 'Wesselburen' }
};

test('Termin trägt Langtext, Adresse, Preis und Endzeit für die Detailseite', () => {
  const t = cd.terminAufbereiten(WEST);
  assert.equal(t.langtext, '<p>Erster Absatz.</p><p>Zweiter.</p>');
  assert.equal(t.beschreibung, 'Kurz gesagt.');
  assert.equal(t.adresse, 'Marktstr. 2, 25764 Wesselburen');
  assert.equal(t.preis, '12 €');
  assert.equal(t.zeigtEnde, true);
  assert.equal(t.titel, 'Gottesdienst „Gott sprengt Systeme“');
});

test('Abgesagter Termin ist als abgesagt erkennbar, ein normaler nicht', () => {
  assert.equal(cd.terminAufbereiten(WEST).abgesagt, false);
  assert.equal(cd.terminAufbereiten({ ...WEST, cancelledAt: '2026-12-19T10:00:00.000Z' }).abgesagt, true);
});

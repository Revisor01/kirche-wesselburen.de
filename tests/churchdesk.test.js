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

// Aufruf: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const wurzel = path.join(__dirname, '..');
const lies = (datei) => fs.readFileSync(path.join(wurzel, datei), 'utf8');
global.window = global.window || {};
window.ChurchDesk = { zeit: { tagSchluessel: (d) => d.toISOString().slice(0, 10) } };
const messung = require('../assets/js/messung.js');

test('Filter und Suchreste fallen aus der Adresse, Nummer und Kampagne bleiben', () => {
  assert.equal(messung.adresse('https://beispiel.de/termine/?gemeinde=wessel&art=gottesdienst#x'), '/termine/');
  assert.equal(messung.adresse('/termine/?id=123&gemeinde=wessel'), '/termine/?id=123');
  assert.equal(messung.adresse('/?utm_source=suenndag&name=Erika'), '/?utm_source=suenndag');
  assert.equal(messung.adresse('/termine/?id=abc'), '/termine/');
  assert.equal(messung.adresse(''), '/');
});

test('Herkunft nennt die eigene Seite beim Namen und fremde nur mit der Domain', () => {
  const host = 'beispiel.de';
  assert.equal(messung.herkunft('', host), 'direkt');
  assert.equal(messung.herkunft('https://beispiel.de/', host), 'Startseite');
  assert.equal(messung.herkunft('https://beispiel.de/termine/?art=x', host), 'Kalender');
  assert.equal(messung.herkunft('https://beispiel.de/gemeinden/wesselburen/', host), '/gemeinden/wesselburen/');
  assert.equal(messung.herkunft('https://www.google.com/search?q=privat', host), 'google.com');
});

test('Termine zählen einzeln und als Reihe, der Vorlauf in groben Stufen', () => {
  const t = { titel: 'Wohnzimmerkirche', beginn: new Date('2027-01-03T16:00:00Z'), ende: new Date('2027-01-03T17:00:00Z'), gemeinde: { name: 'Neuenkirchen' }, istGottesdienst: true, kategorien: [] };
  assert.deepEqual(messung.terminDaten(t), { termin: 'Wohnzimmerkirche (03.01.2027)', reihe: 'Wohnzimmerkirche', gemeinde: 'Neuenkirchen', art: 'Gottesdienst' });
  const vor = (tag) => messung.vorlauf(t, new Date(tag));
  assert.equal(vor('2027-01-03T08:00:00Z'), 'am selben Tag');
  assert.equal(vor('2026-12-30T08:00:00Z'), 'in der Woche davor');
  assert.equal(vor('2026-12-10T08:00:00Z'), 'im Monat davor');
  assert.equal(vor('2026-11-10T08:00:00Z'), 'früher');
  assert.equal(vor('2027-01-04T08:00:00Z'), 'vorbei');
});

test('Klicks auf Verweise: dienstliche Adressen ja, private nie, interne Links zählen nicht doppelt', () => {
  const v = (href) => messung.verweis(href, 'beispiel.de', 'Taufe');
  assert.deepEqual(v('tel:+49483342860'), ['Anruf', { nummer: '+49483342860', seite: 'Taufe' }]);
  assert.deepEqual(v('mailto:wesselburen@kirche-dithmarschen.de?subject=Hallo'), ['E-Mail', { an: 'wesselburen@kirche-dithmarschen.de', seite: 'Taufe' }]);
  assert.deepEqual(v('mailto:erika@beispiel.org'), ['E-Mail', { an: 'andere', seite: 'Taufe' }]);
  assert.deepEqual(v('https://beispiel.de/dokumente/plan%20a.pdf'), ['Dokument geöffnet', { dokument: 'plan a.pdf', seite: 'Taufe' }]);
  assert.deepEqual(v('https://forms.churchdesk.com/f/abc'), ['Formular geöffnet', { formular: 'Taufe' }]);
  assert.deepEqual(v('https://www.instagram.com/x/?igsh=1'), ['Link nach außen', { ziel: 'instagram.com', seite: 'Taufe' }]);
  assert.equal(v('https://beispiel.de/musik/'), null);
  assert.equal(v('#kirche'), null);
});

/* Kleiner Ersatz für den Browser: fährt das ganze Skript und hält fest, was es senden würde. */
function fahren({ pfad = '/', suche = '', gpc = false, mitSkript = true } = {}) {
  const hoerer = {}; const gesendet = []; const wecker = [];
  const skript = { addEventListener: (_, f) => { skript.geladen = f; } };
  const document = {
    readyState: 'complete', title: 'Titel', referrer: '',
    addEventListener: (n, f) => { (hoerer[n] = hoerer[n] || []).push(f); },
    querySelector: (s) => (s === 'script[data-website-id]' ? (mitSkript ? skript : null) : null),
  };
  const window = { ChurchDesk: window0.ChurchDesk };
  const kontext = { window, document, navigator: { globalPrivacyControl: gpc }, location: { pathname: pfad, search: suche, hash: '', hostname: 'beispiel.de' }, setTimeout: (f) => wecker.push(f), Date };
  vm.runInNewContext(lies('assets/js/messung.js'), kontext);
  return {
    window, document, gesendet, wecker,
    laden() { window.umami = { track: (...a) => gesendet.push(typeof a[0] === 'function' ? ['Aufruf', a[0]({ url: pfad }).title] : a) }; skript.geladen(); },
    melden: (name, detail) => (hoerer[name] || []).forEach((f) => f({ detail })),
    klick: (element) => hoerer.click.forEach((f) => f({ type: 'click', target: { closest: () => element } })),
  };
}
const window0 = window;
const knopf = (messung, text) => ({ tagName: 'BUTTON', dataset: { messung }, textContent: text || '', closest: () => null });

test('Ein Aufruf je Seite, auch wenn Umami erst später lädt', () => {
  const s = fahren();
  assert.deepEqual(s.gesendet, []);
  s.laden();
  assert.deepEqual(s.gesendet, [['Aufruf', 'Titel']]);
});

test('Ein einzelner Termin zählt erst mit seinem Namen und trägt ihn in jede Handlung', () => {
  const s = fahren({ pfad: '/termine/', suche: '?id=7' });
  s.laden();
  assert.deepEqual(s.gesendet, [], 'vor dem Laden hieße die Seite nur Termine');
  s.document.title = 'Wohnzimmerkirche, 3. Januar';
  s.melden('seite:bereit', { termin: { titel: 'Wohnzimmerkirche', beginn: new Date('2027-01-03T16:00:00Z'), gemeinde: { name: 'Neuenkirchen' }, istGottesdienst: true, kategorien: [] } });
  s.klick(knopf('Termin in Kalender'));
  s.wecker.forEach((f) => f());
  assert.deepEqual(s.gesendet.map((g) => g[0]), ['Aufruf', 'Termin angesehen', 'Termin in Kalender']);
  assert.equal(s.gesendet[0][1], 'Wohnzimmerkirche, 3. Januar');
  assert.equal(s.gesendet[1][1].von, 'direkt');
  assert.equal(s.gesendet[2][1].termin, 'Wohnzimmerkirche (03.01.2027)');
});

test('Seelsorge und Schutzkonzept: nur der Aufruf, keine Klicks, keine Ladezeiten', () => {
  for (const pfad of ['/segen/seelsorge/', '/schutzkonzept/']) {
    const s = fahren({ pfad });
    s.laden();
    s.klick({ tagName: 'A', dataset: {}, href: 'tel:+49483342862', closest: () => null });
    assert.deepEqual(s.gesendet.map((g) => g[0]), ['Aufruf'], pfad);
    assert.equal(s.window.messungVorSenden('performance', { url: pfad }), null);
  }
  const offen = fahren({ pfad: '/segen/taufe/' });
  offen.document.title = 'Taufe — Kirchengemeinden';
  offen.laden();
  offen.klick({ tagName: 'A', dataset: {}, href: 'tel:+49483342862', closest: () => null });
  assert.deepEqual(offen.gesendet.map((g) => g[0]), ['Aufruf', 'Anruf']);
  assert.equal(offen.gesendet[1][1].seite, 'Taufe');
});

test('Global Privacy Control verwirft alles, sonst geht nur die bereinigte Adresse hinaus', () => {
  assert.equal(fahren({ gpc: true }).window.messungVorSenden('event', { url: '/' }), null);
  const p = fahren().window.messungVorSenden('event', { url: '/termine/?gemeinde=wessel', referrer: '/termine/?art=x' });
  assert.deepEqual([p.url, p.referrer], ['/termine/', '/termine/']);
});

test('Ohne Kennung zählt nichts, mit Kennung nur unter der eigenen Adresse', () => {
  const s = fahren({ mitSkript: false });
  assert.equal(s.window.messungVorSenden, undefined);
  const vorlage = lies('layouts/partials/scripts.html');
  assert.ok(vorlage.includes('{{- if and site.Params.umamiWebsiteId site.Params.umamiSkript }}'));
  for (const angabe of ['data-domains="{{ with urls.Parse site.BaseURL }}', 'data-auto-pageview="false"', 'data-before-send="messungVorSenden"', 'data-do-not-track="true"']) assert.ok(vorlage.includes(angabe), angabe);
  assert.ok(vorlage.indexOf('js/messung.js') < vorlage.indexOf('js/termin.js'), 'muss zuhören, bevor Termine melden');
});

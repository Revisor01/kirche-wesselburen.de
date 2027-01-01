// Abruf der Termine: Fehler, Teilerfolg, Zeitlimit, Zwischenspeicher. Aufruf: node --test
const test = require('node:test');
const assert = require('node:assert/strict');

const WESSEL = { slug: 'wessel', name: 'Wesselburen', churchdeskId: 78941 };
const PFAD = require.resolve('../assets/js/churchdesk.js');

/* Jeder Fall bekommt ein frisches Modul, einen leeren Sitzungsspeicher und ein eigenes fetch. */
function frisch(fetchErsatz) {
  delete require.cache[PFAD];
  const speicher = new Map();
  globalThis.window = { CD_ORG: 2729, CD_TOKEN: 'lesen', CD_GEMEINDEN: [WESSEL] };
  globalThis.sessionStorage = { getItem: (k) => (speicher.has(k) ? speicher.get(k) : null), setItem: (k, v) => speicher.set(k, v) };
  globalThis.fetch = fetchErsatz;
  require(PFAD);
  return { cd: globalThis.window.ChurchDesk, speicher };
}

const antwort = (status, daten) => Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(daten) });
const terminRoh = (id, start) => ({ id, title: 'Termin ' + id, startDate: start, parishes: [{ id: 78941 }], categories: [], summary: '' });
const fensterStart = (adresse) => new URL(adresse).searchParams.get('startDate');

test('Scheitert jeder Abruf, meldet die Liste einen Fehler und speichert nichts', async () => {
  for (const ersatz of [() => Promise.reject(new TypeError('Failed to fetch')), () => antwort(500, {}), () => antwort(403, { message: 'access denied' })]) {
    const { cd, speicher } = frisch(ersatz);
    await assert.rejects(cd.termine(), /Termine/);
    assert.deepEqual([...speicher.keys()], []);
  }
});

test('Scheitert eines von sieben Monatsfenstern, erscheinen die übrigen und nichts wird gespeichert', async () => {
  const starts = [];
  const { cd, speicher } = frisch((adresse) => {
    const start = fensterStart(adresse);
    if (!starts.includes(start)) starts.push(start);
    const nummer = starts.indexOf(start);
    return nummer === 2 ? antwort(500, {}) : antwort(200, [terminRoh(100 + nummer, start)]);
  });
  const alle = await cd.termine();
  assert.equal(starts.length, 7);
  assert.deepEqual(alle.map((t) => t.id), [100, 101, 103, 104, 105, 106]);
  assert.equal(alle.teilweise, true);
  assert.deepEqual([...speicher.keys()], []);
});

test('Kein Termin eingetragen ist kein Fehler, wird aber auch nicht gespeichert', async () => {
  const { cd, speicher } = frisch(() => antwort(200, []));
  const alle = await cd.termine();
  assert.equal(alle.length, 0);
  assert.equal(alle.teilweise, false);
  assert.deepEqual([...speicher.keys()], []);
});

test('Ein vollständiges Ergebnis wird gespeichert und beim nächsten Aufruf ohne Abruf geliefert', async () => {
  let abrufe = 0;
  const ersatz = (adresse) => { abrufe++; return antwort(200, [terminRoh(abrufe, fensterStart(adresse))]); };
  const erster = frisch(ersatz);
  assert.equal((await erster.cd.termine()).length, 7);
  assert.deepEqual([...erster.speicher.keys()], ['cd-termine-v9']);
  assert.equal(abrufe, 7);

  delete require.cache[PFAD];
  require(PFAD);
  const wieder = await globalThis.window.ChurchDesk.termine();
  assert.equal(wieder.length, 7);
  assert.equal(abrufe, 7);
  assert.ok(wieder[0].beginn instanceof Date);
});

test('Nach einem Fehler holt der nächste Aufruf neu', async () => {
  let kaputt = true;
  const { cd } = frisch((adresse) => (kaputt ? antwort(500, {}) : antwort(200, [terminRoh(1, fensterStart(adresse))])));
  await assert.rejects(cd.termine());
  kaputt = false;
  assert.equal((await cd.termine()).length, 1);
});

test('Ein hängender Abruf wird nach acht Sekunden abgebrochen', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const signale = [];
  const { cd } = frisch((adresse, optionen) => new Promise((_, ablehnen) => {
    signale.push(optionen.signal);
    optionen.signal.addEventListener('abort', () => ablehnen(new Error('abgebrochen')));
  }));
  const wartet = cd.termine();
  t.mock.timers.tick(7999);
  assert.equal(signale.filter((s) => s.aborted).length, 0);
  t.mock.timers.tick(1);
  assert.equal(signale.length, 7);
  assert.equal(signale.filter((s) => s.aborted).length, 7);
  await assert.rejects(wartet);
});

test('Einzelner Termin: unbekannte Nummer ist leer, ein Fehler bleibt ein Fehler', async () => {
  assert.equal(await frisch(() => antwort(200, {})).cd.termin('1'), null);
  assert.equal((await frisch(() => antwort(200, terminRoh(5, '2027-01-10T10:00:00.000Z'))).cd.termin('5')).id, 5);
  await assert.rejects(frisch(() => antwort(500, {})).cd.termin('5'));
  await assert.rejects(frisch(() => Promise.reject(new TypeError('Failed to fetch'))).cd.termin('5'));
});

test('Scheitert der Abruf der Beiträge, meldet er einen Fehler, speichert nichts und versucht es danach neu', async () => {
  let abrufe = 0;
  const { cd, speicher } = frisch(() => { abrufe++; return abrufe === 1 ? antwort(500, {}) : antwort(200, [{ id: 5, title: 'Neu', publishDate: '2026-12-20T10:00:00.000Z', summary: '' }]); });
  await assert.rejects(cd.beitraege(), /Beiträge/);
  assert.deepEqual([...speicher.keys()], []);
  assert.deepEqual((await cd.beitraege()).map((b) => b.id), [5]);
  assert.deepEqual([...speicher.keys()], ['cd-beitraege-v9']);
});

test('Kein Beitrag vorhanden ist kein Fehler', async () => {
  const { cd } = frisch(() => antwort(200, []));
  assert.equal((await cd.beitraege()).length, 0);
});

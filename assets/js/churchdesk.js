/* Termine und Beiträge aus ChurchDesk.
 *
 * Die öffentliche Schnittstelle hat drei Eigenheiten, die hier berücksichtigt
 * sind — alle am 27.08.2026 gegen die Live-Daten geprüft:
 *
 *   1. Nach Gemeinde lässt sich nicht abfragen. Es kommt immer alles, gefiltert
 *      wird hier. Die Zuordnung steht in parishes[].id — churchIds und churches
 *      sind bei allen geprüften Terminen leer.
 *   2. Pro Abruf kommen höchstens 100 Termine, auch wenn man mehr anfordert —
 *      ohne Fehlermeldung. Bei genau 100 Treffern wird der Zeitraum deshalb
 *      halbiert und erneut geholt, sonst fehlen still Termine.
 *   3. Zwischenspeichern über HTTP geht nicht (die Kennung ändert sich bei
 *      jedem Abruf). Deshalb liegt das Ergebnis im Sitzungsspeicher.
 *
 * Wichtig: Alles wird EINMAL geholt und geteilt. Die bisherige Seite fragte
 * sechsmal unabhängig an — 2,94 MB statt 0,92 MB.
 */
(function () {
  'use strict';

  var BASIS = 'https://api2.churchdesk.com/api/v3.0.0';
  var ORG = window.CD_ORG || 2729;
  var TOKEN = window.CD_TOKEN || '';
  var GEMEINDEN = window.CD_GEMEINDEN || [];
  var KAT_GOTTESDIENST = 71542;
  var HALTBAR = 10 * 60 * 1000;   /* zehn Minuten */

  var laufend = null;             /* geteiltes Versprechen: nur ein Abruf */

  /* ---------- Hilfen ---------------------------------------------- */

  function gemeindeZuId(id) {
    for (var i = 0; i < GEMEINDEN.length; i++) {
      if (GEMEINDEN[i].churchdeskId === id) return GEMEINDEN[i];
    }
    return null;
  }

  function ausSpeicher(schluessel) {
    try {
      var roh = sessionStorage.getItem(schluessel);
      if (!roh) return null;
      var d = JSON.parse(roh);
      if (Date.now() - d.zeit > HALTBAR) return null;
      return d.daten;
    } catch (e) { return null; }
  }

  function inSpeicher(schluessel, daten) {
    try {
      sessionStorage.setItem(schluessel, JSON.stringify({ zeit: Date.now(), daten: daten }));
    } catch (e) { /* voller oder gesperrter Speicher ist kein Fehler */ }
  }

  function holen(pfad, parameter) {
    var u = new URL(BASIS + pfad);
    u.searchParams.set('organizationId', ORG);
    u.searchParams.set('partnerToken', TOKEN);
    Object.keys(parameter || {}).forEach(function (k) {
      u.searchParams.set(k, parameter[k]);
    });
    return fetch(u.toString(), { headers: { Accept: 'application/json' } })
      .then(function (a) {
        if (!a.ok) throw new Error('ChurchDesk antwortete mit ' + a.status);
        return a.json();
      })
      .then(function (d) { return Array.isArray(d) ? d : (d.items || []); });
  }

  /* ---------- Termine ---------------------------------------------- */

  /* Holt einen Zeitraum. Kommen genau 100 Termine zurück, ist die Grenze
     erreicht und es fehlen vermutlich welche — dann wird geteilt. */
  function zeitraumHolen(von, bis, tiefe) {
    return holen('/events', {
      itemsNumber: '100',
      startDate: von.toISOString(),
      endDate: bis.toISOString()
    }).then(function (seite) {
      if (seite.length < 100 || tiefe >= 4) return seite;
      var mitte = new Date((von.getTime() + bis.getTime()) / 2);
      return Promise.all([
        zeitraumHolen(von, mitte, tiefe + 1),
        zeitraumHolen(mitte, bis, tiefe + 1)
      ]).then(function (teile) {
        var alle = teile[0].concat(teile[1]);
        var gesehen = {}, sauber = [];
        alle.forEach(function (e) {
          if (!gesehen[e.id]) { gesehen[e.id] = true; sauber.push(e); }
        });
        return sauber;
      });
    });
  }

  function terminAufbereiten(roh) {
    var orte = roh.parishes || [];
    var gemeinde = null;
    for (var i = 0; i < orte.length && !gemeinde; i++) {
      gemeinde = gemeindeZuId(orte[i].id);
    }
    var kategorien = (roh.categories || []).map(function (k) { return k.id; });
    var bild = roh.image && roh.image['span4_16-9'] ? roh.image['span4_16-9'] : '';
    var nachweis = roh.image && roh.image.copyright;
    if (nachweis === 'null') nachweis = '';

    return {
      id: roh.id,
      titel: roh.title || '',
      beginn: roh.startDate ? new Date(roh.startDate) : null,
      ende: roh.endDate ? new Date(roh.endDate) : null,
      ganztags: !!roh.allDay,
      ort: roh.locationName || (orte[0] && orte[0].title) || '',
      gemeinde: gemeinde,
      istGottesdienst: kategorien.indexOf(KAT_GOTTESDIENST) !== -1,
      kategorien: (roh.categories || []).map(function (k) { return k.name || k.title; }),
      bild: bild ? bild.replace('span4_16-9', 'span12_16-9') : '',
      bildNachweis: nachweis || '',
      beschreibung: (roh.summary || '').replace(/<[^>]*>/g, '').trim()
    };
  }

  /* Alle Termine der nächsten Monate — einmal geholt, überall verwendet. */
  function termine() {
    if (laufend) return laufend;

    var zwischen = ausSpeicher('cd-termine');
    if (zwischen) {
      laufend = Promise.resolve(zwischen.map(function (t) {
        t.beginn = t.beginn ? new Date(t.beginn) : null;
        t.ende = t.ende ? new Date(t.ende) : null;
        return t;
      }));
      return laufend;
    }

    var von = new Date(Date.now() - 2 * 3600 * 1000);
    var bis = new Date(von.getTime() + 210 * 24 * 3600 * 1000);   /* sieben Monate */

    laufend = zeitraumHolen(von, bis, 0)
      .then(function (rohdaten) {
        var alle = rohdaten
          .map(terminAufbereiten)
          .filter(function (t) { return t.beginn && t.gemeinde; })   /* ruhende Gemeinden fallen hier heraus */
          .sort(function (a, b) { return a.beginn - b.beginn; });
        inSpeicher('cd-termine', alle);
        return alle;
      })
      .catch(function (fehler) {
        console.warn('[ChurchDesk] Termine konnten nicht geladen werden:', fehler);
        return [];
      });

    return laufend;
  }

  window.ChurchDesk = { termine: termine, gemeindeZuId: gemeindeZuId };
})();

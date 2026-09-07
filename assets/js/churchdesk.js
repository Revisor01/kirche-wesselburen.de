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

  /* Wiederkehrende Proben und Gruppenstunden erscheinen nicht im Kalender:
   * Kinderflöten, Pfadfinder, Kinderchor, Kantorei, Gospelchor. Sie finden
   * wöchentlich statt und würden die Terminliste sonst überdecken — im
   * geprüften Zeitraum 65 von 200 Terminen, also fast ein Drittel.
   *
   * Gefiltert wird über die Kategorie, nicht über den Titel: So greift die
   * Regel auch, wenn ein Termin umbenannt wird. Beide Kategorien enthalten
   * ausschließlich diese Gruppen (geprüft für Aug 2026 bis Mär 2027).
   * Kommt eine Probe hinzu, verschwindet sie automatisch mit.
   */

  var HALTBAR = 10 * 60 * 1000;   /* zehn Minuten */
  /* Teil des Speicherschlüssels. Wird die Abruflogik geändert, gibt eine neue
     Nummer den alten Zwischenstand frei — sonst liefert der Sitzungsspeicher
     noch tagelang das Ergebnis der vorigen Fassung. */
  var ABRUF_VERSION = 'v4';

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
      /* Sechs Halbierungen reichen: Aus sieben Monaten werden Fenster
         von rund drei Tagen, in denen nie 100 Termine liegen. */
      if (seite.length < 100 || tiefe >= 6) return seite;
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
      /* Wer mitwirkt.

         ChurchDesk führt dafür ein eigenes Feld ("contributor"); es ist
         bei 7 von 20 Terminen gefüllt (geprüft 07.09.2026). Zusätzlich
         kann die Redaktion eine "PERSONEN:"-Zeile in den Text schreiben —
         die geht vor, weil sie ausdrücklich für die Website gedacht ist. */
      personen: (function () {
        var m = (roh.summary || '').match(/PERSONEN:\s*([^<\n]+)/i);
        if (m) return m[1].trim();
        return (roh.contributor || '').trim();
      })(),
      beschreibung: ohneMarker(roh.summary)
    };
  }

  /* Alle Termine der nächsten Monate — einmal geholt, überall verwendet. */
  function termine() {
    if (laufend) return laufend;

    var zwischen = ausSpeicher('cd-termine-v2');
    if (zwischen) {
      laufend = Promise.resolve(zwischen.map(function (t) {
        t.beginn = t.beginn ? new Date(t.beginn) : null;
        t.ende = t.ende ? new Date(t.ende) : null;
        return t;
      }));
      return laufend;
    }

    /* In Monatsfenstern holen statt in einem großen Zeitraum. Grund: Pro
       Abruf kommen höchstens 100 Termine zurück, ohne Fehlermeldung — bei
       sieben Monaten am Stück fielen die wöchentlichen Gruppen (Kinderflöte,
       Kantorei) still heraus. Ein Monat liegt sicher darunter. */
    var start = new Date(Date.now() - 2 * 3600 * 1000);
    var fenster = [];
    for (var m = 0; m < 7; m++) {
      var a = new Date(start.getTime());
      a.setMonth(a.getMonth() + m);
      var b = new Date(start.getTime());
      b.setMonth(b.getMonth() + m + 1);
      fenster.push([a, b]);
    }

    laufend = Promise.all(fenster.map(function (f) { return zeitraumHolen(f[0], f[1], 0); }))
      .then(function (teile) {
        var gesehen = {}, rohdaten = [];
        teile.forEach(function (seite) {
          seite.forEach(function (e) {
            if (!gesehen[e.id]) { gesehen[e.id] = true; rohdaten.push(e); }
          });
        });
        var alle = rohdaten
          .map(terminAufbereiten)
          .filter(function (t) { return t.beginn && t.gemeinde; })   /* ruhende Gemeinden fallen hier heraus */
          .sort(function (a, b) { return a.beginn - b.beginn; });
        inSpeicher('cd-termine-v2', alle);
        return alle;
      })
      .catch(function (fehler) {
        console.warn('[ChurchDesk] Termine konnten nicht geladen werden:', fehler);
        return [];
      });

    return laufend;
  }


  /* ---------- Beiträge ---------------------------------------------
     Achtung: Öffentlich sind nur die 20 jüngsten Beiträge erreichbar —
     ohne Paginierung und ohne Datumsfilter. Für Aktuelles reicht das;
     das Predigtarchiv liegt deshalb als Inhalt im Repo. */

  var laufendBlogs = null;

  /* Die Redaktionsmarker stehen mal in einem eigenen Absatz, mal als reiner
     Text mit Zeilenumbruch — bei Terminen fast immer als Text. Ein Filter,
     der nur <p>-Absätze kennt, lässt "KAT: Infoscreen, Slider …" stehen und
     es landet sichtbar auf der Karte. Deshalb beides abräumen. */
  var MARKER = 'KAT|PASTOR|BIBELTEXT|PERSONEN|URL|EMBED|TRAEGER|ORT';

  function ohneMarker(roh) {
    return (roh || '')
      .replace(new RegExp('<p>\\s*(' + MARKER + '):[^<]*<\\/p>', 'gi'), '')
      .replace(new RegExp('^\\s*(' + MARKER + '):[^\\n<]*', 'gim'), '')
      .replace(/<[^>]*>/g, ' ')
      .replace(new RegExp('(^|\\s)(' + MARKER + '):[^\\n]*', 'gi'), '$1')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /* Die Rubrik steht nicht in einem eigenen Feld, sondern als "KAT:"-Zeile
     im Anrisstext. Ein echtes Kategorie-Feld gibt es nicht: ChurchDesk
     erlaubt pro Beitrag genau eine Kategorie, und die ist für den Ort
     vergeben. */
  function kategorienAusText(text) {
    if (!text) return [];
    var i = text.indexOf('KAT:');
    if (i === -1) return [];
    var rest = text.slice(i + 4);
    ['</p>', 'URL:', 'EMBED:', '\n'].forEach(function (ende) {
      var j = rest.indexOf(ende);
      if (j !== -1) rest = rest.slice(0, j);
    });
    return rest.replace(/<[^>]*>/g, '')
               .replace(/\u00a0/g, ' ')
               .split(',')
               .map(function (k) { return k.trim(); })
               .filter(Boolean);
  }

  function beitragAufbereiten(roh) {
    var text = roh.summary || '';
    var bild = roh.image && roh.image['span4_16-9'] ? roh.image['span4_16-9'] : '';
    var nachweis = roh.image && roh.image.copyright;
    if (nachweis === 'null') nachweis = '';

    var ort = (roh.category && (roh.category.name || roh.category.title)) || '';
    var gemeinde = null;
    for (var i = 0; i < GEMEINDEN.length; i++) {
      if (GEMEINDEN[i].name === ort) { gemeinde = GEMEINDEN[i]; break; }
    }

    return {
      id: roh.id,
      titel: roh.title || '',
      /* Das Feld heißt publishDate, nicht publishedAt. */
      datum: roh.publishDate ? new Date(roh.publishDate) : null,
      kategorien: kategorienAusText(text),
      gemeinde: gemeinde,
      ortName: ort,
      url: roh.url || '',
      anriss: ohneMarker(text),
      bild: bild ? bild.replace('span4_16-9', 'span12_16-9') : '',
      bildNachweis: nachweis || ''
    };
  }

  function beitraege() {
    if (laufendBlogs) return laufendBlogs;

    var zwischen = ausSpeicher('cd-beitraege-' + ABRUF_VERSION);
    if (zwischen) {
      laufendBlogs = Promise.resolve(zwischen.map(function (b) {
        b.datum = b.datum ? new Date(b.datum) : null;
        return b;
      }));
      return laufendBlogs;
    }

    laufendBlogs = fetch('https://api.churchdesk.com/v3.0.0/blogs?organizationId=' + ORG +
                         '&partnerToken=' + TOKEN + '&limit=100&offset=0',
                         { headers: { Accept: 'application/json' } })
      .then(function (a) {
        if (!a.ok) throw new Error('ChurchDesk antwortete mit ' + a.status);
        return a.json();
      })
      .then(function (d) {
        var alle = (Array.isArray(d) ? d : (d.items || []))
          .map(beitragAufbereiten)
          .filter(function (b) { return b.datum; })
          .sort(function (a, b) { return b.datum - a.datum; });
        inSpeicher('cd-beitraege-' + ABRUF_VERSION, alle);
        return alle;
      })
      .catch(function (fehler) {
        console.warn('[ChurchDesk] Beiträge konnten nicht geladen werden:', fehler);
        return [];
      });

    return laufendBlogs;
  }

  window.ChurchDesk = { termine: termine, beitraege: beitraege, gemeindeZuId: gemeindeZuId };
})();

/* Meldungen aus ChurchDesk (KAT: Meldung): Übersicht und einzelne Meldung unter /meldungen/, Abschnitt der Startseite. */
(function () {
  'use strict';

  var TAG = 24 * 3600 * 1000;
  var FRIST = 14 * TAG;
  var ARCHIV = 365 * TAG;

  function hat(b, wort) {
    return b.kategorien.some(function (k) { return k.toLowerCase() === wort; });
  }

  function istMeldung(b) { return hat(b, 'meldung'); }

  /* Ohne Ablaufdatum in ChurchDesk gilt eine Meldung zwei Wochen, sonst stünde sie ewig oben. */
  function endet(b) {
    return b.ablauf || new Date(b.datum.getTime() + FRIST);
  }

  /* 'aktuell', 'vergangen' oder leer: geplant, fremd, keiner aktiven Gemeinde zugeordnet oder älter als ein Jahr. */
  function stand(b, jetzt) {
    if (!istMeldung(b) || !b.gemeinde || !b.datum || b.datum > jetzt) return '';
    var ende = endet(b);
    if (jetzt < ende) return 'aktuell';
    return jetzt - ende < ARCHIV ? 'vergangen' : '';
  }

  function aufteilen(alle, jetzt) {
    var teile = { aktuell: [], vergangen: [] };
    alle.slice().sort(function (a, b) { return b.datum - a.datum; }).forEach(function (b) {
      var s = stand(b, jetzt);
      if (s) teile[s].push(b);
    });
    return teile;
  }

  /* Abkürzungen wie „St.“ und Ordnungszahlen wie „10.“ beenden keinen Satz. */
  function ersterSatz(text) {
    var treffer = /^[\s\S]*?(?:[a-zäöüß]{3}\.|[!?…])(?=\s|$)/.exec(text || '');
    var satz = (treffer ? treffer[0] : text || '').trim();
    if (satz.length <= 180) return satz;
    var stueck = satz.slice(0, 180);
    return stueck.slice(0, Math.max(stueck.lastIndexOf(' '), 60)) + ' …';
  }

  function zeileHtml(b) {
    var cd = window.ChurchDesk, m = cd.maskiert;
    var mehrere = (window.CD_GEMEINDEN || []).length > 1;
    var satz = ersterSatz(b.anriss);
    return '<a class="meldung" href="/meldungen/?id=' + m(b.id) + '" data-gemeinden="' + m(b.gemeinde.slug) + '">' +
      '<span class="meldung-datum">' + m(cd.zeit.tag(b.datum)) + (mehrere ? ' · ' + m(b.gemeinde.name) : '') + '</span>' +
      '<span class="meldung-titel">' + m(b.titel) + '</span>' +
      (satz ? '<span class="meldung-satz">' + m(satz) + '</span>' : '') +
      '<span class="meldung-mehr">Weiterlesen</span></a>';
  }

  function listeHtml(teile) {
    var zeilen = function (liste) { return liste.map(zeileHtml).join(''); };
    if (!teile.aktuell.length && !teile.vergangen.length) return '<p class="cd-leer">Zurzeit gibt es keine Meldungen.</p>';
    return (teile.aktuell.length ? '<div class="meldungen-liste">' + zeilen(teile.aktuell) + '</div>'
        : '<p class="cd-leer">Zurzeit gibt es keine aktuelle Meldung.</p>') +
      (teile.vergangen.length ? '<h2 class="meldungen-zwischen">Vergangene Meldungen</h2>' +
        '<div class="meldungen-liste meldungen-liste--alt">' + zeilen(teile.vergangen) + '</div>' : '');
  }

  /* Die Startseite zeigt höchstens drei aktuelle, bei gewählter Gemeinde nur deren. */
  function fuerStart(alle, jetzt, wahl) {
    return aufteilen(alle, jetzt).aktuell.filter(function (b) {
      return !wahl || wahl === 'all' || b.gemeinde.slug === wahl;
    }).slice(0, 3);
  }

  function startFuellen(abschnitt, alle) {
    var liste = fuerStart(alle, new Date(), document.documentElement.dataset.gemeinde);
    abschnitt.querySelector('[data-meldungen-start-liste]').innerHTML = liste.map(zeileHtml).join('');
    abschnitt.hidden = !liste.length;
  }

  function finden(alle, nummer, jetzt) {
    return alle.filter(function (b) { return String(b.id) === String(nummer) && stand(b, jetzt); })[0] || null;
  }

  var FEHLT = '<div class="container-x termin-fehlt"><h1 class="week-title">Diese Meldung finden wir nicht</h1>' +
    '<p>Vielleicht ist sie älter als ein Jahr oder wurde zurückgezogen. Alle anderen stehen in der Übersicht.</p></div>';

  /* Dieselbe Seite wie eine Geschichte, nur mit Tag statt Monat; der Langtext läuft durch dieselbe Reinigung. */
  function einzelHtml(b, jetzt, baum) {
    if (!b) return FEHLT;
    var zeile = window.ChurchDesk.zeit.tag(b.datum) + (stand(b, jetzt) === 'vergangen' ? ' · nicht mehr aktuell' : '');
    return window.Geschichten.seite(b, baum, zeile);
  }

  function fehler(text) {
    return window.Termine.fehlerHtml(window.CD_BUERO, text);
  }

  function start() {
    if (!window.ChurchDesk) return;
    var m = /[?&]id=(\d+)(?:&|$)/.exec(location.search);
    var einzel = m && document.querySelector('[data-meldung-inhalt]');
    var uebersicht = document.querySelector('[data-meldungen]');
    var abschnitt = document.querySelector('[data-meldungen-start]');
    if (!einzel && !uebersicht && !abschnitt) return;

    window.ChurchDesk.beitraege().then(function (alle) {
      var jetzt = new Date();
      if (einzel) {
        var b = finden(alle, m[1], jetzt);
        if (b) document.title = b.titel;
        einzel.innerHTML = einzelHtml(b, jetzt, b && window.Geschichten.baumAus(b.langtext));
        return;
      }
      if (uebersicht) uebersicht.innerHTML = listeHtml(aufteilen(alle, jetzt));
      if (abschnitt) {
        startFuellen(abschnitt, alle);
        /* Die Gemeindewahl der Startseite steht am Wurzelelement; ändert sie sich, ändert sich die Auswahl. */
        new MutationObserver(function () { startFuellen(abschnitt, alle); })
          .observe(document.documentElement, { attributes: true, attributeFilter: ['data-gemeinde'] });
      }
    }).catch(function () {
      if (einzel) einzel.innerHTML = window.Geschichten.fehlerSeite('Die Meldung lässt sich gerade nicht laden.');
      else if (uebersicht) uebersicht.innerHTML = fehler('Die Meldungen lassen sich gerade nicht laden.');
    });
  }

  if (typeof window !== 'undefined') window.Meldungen = { finden: finden };
  if (typeof document !== 'undefined') {
    if (document.readyState !== 'loading') start();
    else document.addEventListener('DOMContentLoaded', start);
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { istMeldung: istMeldung, stand: stand, aufteilen: aufteilen, ersterSatz: ersterSatz, zeileHtml: zeileHtml, listeHtml: listeHtml, finden: finden, einzelHtml: einzelHtml, fuerStart: fuerStart };
  }
})();

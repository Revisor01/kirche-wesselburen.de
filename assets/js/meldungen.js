/* Meldungen aus ChurchDesk (KAT: Meldung): Übersicht und einzelne Meldung unter /aktuelles/, Zeilen auf der Startseite, Band für Wichtiges auf jeder Seite. */
(function () {
  'use strict';

  var TAG = 24 * 3600 * 1000;
  var FRIST = 14 * TAG;
  var ARCHIV = 365 * TAG;

  function hat(b, wort) {
    return b.kategorien.some(function (k) { return k.toLowerCase() === wort; });
  }

  function istMeldung(b) { return hat(b, 'meldung'); }

  /* Ohne die Zeile BIS: gilt eine Meldung zwei Wochen, sonst stünde sie ewig oben. */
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
    return '<a class="meldung" href="/aktuelles/?id=' + m(b.id) + '" data-gemeinden="' + m(b.gemeinde.slug) + '">' +
      '<span class="meldung-datum">' + m(cd.zeit.tag(b.datum)) + (mehrere ? ' · ' + m(b.gemeinde.name) : '') + '</span>' +
      '<span class="meldung-titel">' + m(b.titel) + '</span>' +
      (satz ? '<span class="meldung-satz">' + m(satz) + '</span>' : '') +
      '<span class="meldung-mehr">Weiterlesen</span></a>';
  }

  /* Oben gilt, was noch gilt; Abgelaufenes steht unter den Beiträgen. */
  function aktuellHtml(liste) {
    return liste.length ? '<div class="meldungen-liste">' + liste.map(zeileHtml).join('') + '</div>' : '';
  }

  function altHtml(liste) {
    return liste.length ? '<h2 class="meldungen-zwischen">Vergangene Meldungen</h2>' +
      '<div class="meldungen-liste meldungen-liste--alt">' + liste.map(zeileHtml).join('') + '</div>' : '';
  }

  function fuellen(ziel, html) {
    if (!ziel) return;
    ziel.innerHTML = html;
    ziel.hidden = !html;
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

  /* Höchstens ein Band: die neueste aktuelle Meldung mit dem Stichwort Wichtig. */
  function wichtige(alle, jetzt) {
    return aufteilen(alle, jetzt).aktuell.filter(function (b) { return hat(b, 'wichtig'); })[0] || null;
  }

  function bandHtml(b) {
    var m = window.ChurchDesk.maskiert;
    return '<div class="container-x meldeband-innen">' +
      '<a class="meldeband-text" href="/aktuelles/?id=' + m(b.id) + '"><strong>Wichtig</strong><span>' + m(b.titel) + '</span></a>' +
      '<button type="button" class="meldeband-zu" aria-label="Meldung ausblenden">' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>' +
      '</button></div>';
  }

  function bandSchluessel(b) { return 'meldeband-zu-' + b.id; }

  /* Weggeklickt bleibt es für diese Sitzung und diese Meldung; eine neue Meldung erscheint wieder. */
  function bandOffen(b, speicher, offeneNummer) {
    if (!b || String(b.id) === String(offeneNummer)) return false;
    try { return speicher.getItem(bandSchluessel(b)) !== '1'; } catch (e) { return true; }
  }

  /* Nur die ersten Textstellen der Seite: weiter unten kann das Band nichts mehr verdecken. */
  function verdecktText(band, inhalt) {
    var r = band.getBoundingClientRect();
    var lauf = document.createTreeWalker(inhalt, NodeFilter.SHOW_TEXT);
    var bereich = document.createRange();
    for (var k, n = 0; n < 60 && (k = lauf.nextNode());) {
      if (!k.textContent.trim()) continue;
      n++;
      bereich.selectNodeContents(k);
      var flaechen = bereich.getClientRects();
      for (var i = 0; i < flaechen.length; i++) {
        if (flaechen[i].width > 0 && flaechen[i].bottom > r.top + 1 && flaechen[i].top < r.bottom - 1) return true;
      }
    }
    return false;
  }

  function bandZeigen(b) {
    var inhalt = document.getElementById('inhalt');
    var leiste = document.querySelector('.nav');
    if (!inhalt || !leiste) return;
    var band = document.createElement('aside');
    band.className = 'meldeband';
    band.setAttribute('aria-label', 'Wichtige Meldung');
    band.innerHTML = bandHtml(b);
    band.style.setProperty('--band-oben', Math.round(leiste.getBoundingClientRect().height) + 'px');
    band.querySelector('.meldeband-zu').addEventListener('click', function () {
      try { sessionStorage.setItem(bandSchluessel(b), '1'); } catch (e) {}
      band.remove();
    });
    inhalt.parentNode.insertBefore(band, inhalt);
    /* Liegt als Überlagerung, damit beim Eintreffen nichts rutscht; träfe es oben auf Text, bleibt es am unteren Rand. */
    if (getComputedStyle(band).position === 'absolute' && (window.scrollY > 0 || verdecktText(band, inhalt))) band.classList.add('meldeband--unten');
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
    var einzel = m && document.querySelector('[data-geschichte-inhalt]');
    var uebersicht = document.querySelector('[data-meldungen]');
    var abschnitt = document.querySelector('[data-meldungen-start]');

    window.ChurchDesk.beitraege().then(function (alle) {
      var jetzt = new Date();
      var oben = wichtige(alle, jetzt);
      if (bandOffen(oben, sessionStorage, einzel ? m[1] : '')) bandZeigen(oben);
      /* Den einzelnen Beitrag zeichnet geschichten.js, gleich ob Meldung oder Blog. */
      if (einzel) return;
      var teile = aufteilen(alle, jetzt);
      fuellen(uebersicht, aktuellHtml(teile.aktuell));
      fuellen(document.querySelector('[data-meldungen-alt]'), altHtml(teile.vergangen));
      if (abschnitt) {
        startFuellen(abschnitt, alle);
        /* Die Gemeindewahl der Startseite steht am Wurzelelement; ändert sie sich, ändert sich die Auswahl. */
        new MutationObserver(function () { startFuellen(abschnitt, alle); })
          .observe(document.documentElement, { attributes: true, attributeFilter: ['data-gemeinde'] });
      }
    }).catch(function () {
      if (!einzel && uebersicht) fuellen(uebersicht, fehler('Die neuesten Meldungen lassen sich gerade nicht laden.'));
    });
  }

  if (typeof window !== 'undefined') window.Meldungen = { finden: finden, einzelHtml: einzelHtml };
  if (typeof document !== 'undefined') {
    if (document.readyState !== 'loading') start();
    else document.addEventListener('DOMContentLoaded', start);
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { istMeldung: istMeldung, stand: stand, aufteilen: aufteilen, ersterSatz: ersterSatz, zeileHtml: zeileHtml, aktuellHtml: aktuellHtml, altHtml: altHtml, finden: finden, einzelHtml: einzelHtml, fuerStart: fuerStart, wichtige: wichtige, bandHtml: bandHtml, bandOffen: bandOffen };
  }
})();

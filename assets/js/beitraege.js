/* Zeigt die Beiträge an, die churchdesk.js geholt hat. */
(function () {
  'use strict';

  var MONAT = ['Januar','Februar','März','April','Mai','Juni',
               'Juli','August','September','Oktober','November','Dezember'];

  /* Diese Rubriken erscheinen nicht in "Aus den Gemeinden": Predigten haben
     ein eigenes Archiv, Archiviertes und USP-Beiträge gehören woanders hin. */
  var NICHT = ['Predigtarchiv', 'Predigt', 'Archiv', 'USP'];

  function kachel(b) {
    var a = document.createElement('a');
    a.className = 'event-card';
    a.href = b.url || '#';
    if (b.gemeinde) {
      a.style.setProperty('--c-event', b.gemeinde.farbe);
      a.dataset.gem = b.gemeinde.slug;
    }

    var kuerzel = (b.titel || '').split(/[\s:]+/).filter(Boolean)
                    .slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase();

    a.innerHTML =
      (b.bild
        ? '<div class="event-img"><img src="' + b.bild + '" alt="" loading="lazy" decoding="async"></div>'
        : '<div class="event-img event-img--leer"><span>' + kuerzel + '</span></div>') +
      '<div class="event-body">' +
        '<div class="event-date"><span class="event-day">' +
          b.datum.getDate() + '. ' + MONAT[b.datum.getMonth()] + ' ' + b.datum.getFullYear() +
        '</span></div>' +
        '<h3 class="event-title">' + b.titel + '</h3>' +
        '<div class="event-meta">' +
          (b.gemeinde ? '<span class="event-ort">' + b.gemeinde.name + '</span>' : '') +
        '</div>' +
        '<span class="event-cta">Mehr lesen' +
          '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
          'stroke-width="2" aria-hidden="true"><path d="M5 12h14M13 5l7 7-7 7"/></svg>' +
        '</span>' +
      '</div>';
    return a;
  }

  function start() {
    var behaelter = document.querySelectorAll('[data-beitraege]');
    if (!behaelter.length || !window.ChurchDesk) return;

    window.ChurchDesk.beitraege().then(function (alle) {
      var zeigbar = alle.filter(function (b) {
        if (!b.gemeinde) return false;            /* ruhende Gemeinden fallen heraus */
        return !b.kategorien.some(function (k) { return NICHT.indexOf(k) !== -1; });
      });

      window.beitraegeNeuFuellen = function () { zeichnen(); };
      function zeichnen() {
      behaelter.forEach(function (bh) {
        var n = parseInt(bh.dataset.anzahl, 10) || 3;
        bh.innerHTML = '';
        if (!zeigbar.length) {
          bh.innerHTML = '<p class="cd-leer">Zurzeit gibt es keine Beiträge.</p>';
          return;
        }
        var liste = zeigbar;
        if (bh.dataset.gemeinde) {
          liste = liste.filter(function (b) { return b.gemeinde && b.gemeinde.slug === bh.dataset.gemeinde; });
        }
        liste.slice(0, n).forEach(function (b) { bh.appendChild(kachel(b)); });
        if (typeof window.einblenden === 'function') {
          window.einblenden([].slice.call(bh.querySelectorAll('.event-card')));
        }
      });
      }
      zeichnen();
    });
  }

  if (document.readyState !== 'loading') start();
  else document.addEventListener('DOMContentLoaded', start);
})();

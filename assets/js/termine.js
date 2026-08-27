/* Zeigt die Termine an, die churchdesk.js geholt hat. */
(function () {
  'use strict';

  var WOCHENTAG = ['So','Mo','Di','Mi','Do','Fr','Sa'];
  var MONAT = ['Jan','Feb','März','Apr','Mai','Juni','Juli','Aug','Sept','Okt','Nov','Dez'];

  function uhrzeit(d) {
    return d.getHours().toString().padStart(2,'0') + '.' +
           d.getMinutes().toString().padStart(2,'0') + ' Uhr';
  }

  /* Der Ortsname aus ChurchDesk enthält oft schon die Gemeinde
     ("Wesselburen | Gemeindehaus - Clubraum"). Doppelt genannt wirkt es
     ungepflegt, also wird der Gemeindeteil abgeschnitten. */
  function raum(t) {
    var o = (t.ort || '').trim();
    if (!o) return '';
    if (t.gemeinde) {
      o = o.replace(new RegExp('^' + t.gemeinde.name + '\\s*[|·-]\\s*', 'i'), '');
      if (o.toLowerCase() === t.gemeinde.name.toLowerCase()) return '';
    }
    return o.replace(/\s*\|\s*/g, ' · ');
  }

  function kuerzel(t) {
    var w = (t.titel || '').replace(/["„"]/g, '').split(/[\s:]+/).filter(Boolean);
    return (w[0] || '').slice(0, 1).toUpperCase() + (w[1] ? w[1].slice(0, 1).toUpperCase() : '');
  }

  function kachel(t) {
    var a = document.createElement('a');
    a.className = 'event-card';
    a.href = '/termine/#' + t.id;
    if (t.gemeinde) {
      a.style.setProperty('--c-event', t.gemeinde.farbe);
      a.dataset.gem = t.gemeinde.slug;
    }

    /* Ohne Bild: Farbfläche der Gemeinde mit den Initialen des Titels —
       besser als ein schwarzer Block. Nur 15 % der Termine haben ein Bild. */
    var bild = t.bild
      ? '<div class="event-img"><img src="' + t.bild + '" alt="" loading="lazy" decoding="async"></div>'
      : '<div class="event-img event-img--leer"><span>' + kuerzel(t) + '</span></div>';

    a.innerHTML =
      bild +
      '<div class="event-body">' +
        '<div class="event-date">' +
          '<span class="event-day">' + WOCHENTAG[t.beginn.getDay()] + ' ' +
            t.beginn.getDate() + '. ' + MONAT[t.beginn.getMonth()] + '</span>' +
          (t.ganztags ? '' : '<span class="event-time">' + uhrzeit(t.beginn) + '</span>') +
        '</div>' +
        '<h3 class="event-title">' + t.titel + '</h3>' +
        '<div class="event-meta">' +
          (t.gemeinde ? '<span class="event-ort">' + t.gemeinde.name + '</span>' : '') +
          (raum(t) ? '<span class="event-raum"> · ' + raum(t) + '</span>' : '') +
        '</div>' +
      '</div>';
    return a;
  }

  function fuellen(behaelter, alle) {
    var anzahl = parseInt(behaelter.dataset.anzahl, 10) || 6;
    var zeitraum = behaelter.dataset.zeitraum;
    var nurGemeinde = behaelter.dataset.gemeinde;
    var nurKategorie = behaelter.dataset.kategorie;
    var nurArt = behaelter.dataset.art;

    var liste = alle.slice();
    if (nurGemeinde) {
      liste = liste.filter(function (t) { return t.gemeinde && t.gemeinde.slug === nurGemeinde; });
    }
    if (nurKategorie) {
      liste = liste.filter(function (t) { return t.kategorien.indexOf(nurKategorie) !== -1; });
    }
    if (nurArt === 'gottesdienst') {
      liste = liste.filter(function (t) { return t.istGottesdienst; });
    }
    if (zeitraum === 'woche') {
      var grenze = new Date(Date.now() + 9 * 24 * 3600 * 1000);
      liste = liste.filter(function (t) { return t.beginn <= grenze; });
    }
    liste = liste.slice(0, anzahl);

    behaelter.innerHTML = '';
    if (!liste.length) {
      behaelter.innerHTML = '<p class="cd-leer">Zurzeit sind keine Termine eingetragen.</p>';
      return;
    }
    liste.forEach(function (t) { behaelter.appendChild(kachel(t)); });
    if (typeof window.einblenden === 'function') {
      window.einblenden([].slice.call(behaelter.querySelectorAll('.event-card')));
    }
  }

  function start() {
    var behaelter = document.querySelectorAll('[data-termine]');
    if (!behaelter.length || !window.ChurchDesk) return;

    window.ChurchDesk.termine().then(function (alle) {
      behaelter.forEach(function (b) { fuellen(b, alle); });

      /* Die ersten Termine wandern als weitere Folien in den Kopf. */
      if (typeof window.heroTermineAnhaengen === 'function') {
        var fuerHero = alle.filter(function (t) { return t.bild; }).slice(0, 3);
        if (!fuerHero.length) fuerHero = alle.slice(0, 2);
        window.heroTermineAnhaengen(fuerHero.map(function (t) {
          return {
            titel: t.titel,
            kicker: t.istGottesdienst ? 'Gottesdienst' : (t.kategorien[0] || 'Als Nächstes'),
            wann: WOCHENTAG[t.beginn.getDay()] + ', ' + t.beginn.getDate() + '. ' +
                  MONAT[t.beginn.getMonth()] + (t.ganztags ? '' : ' · ' + uhrzeit(t.beginn)),
            ort: t.ort,
            bild: t.bild,
            farbe: t.gemeinde ? t.gemeinde.farbe : '',
            url: '/termine/#' + t.id
          };
        }));
      }

      /* Filterknöpfe: Gemeinde und Art wirken zusammen. */
      document.querySelectorAll('[data-gem], [data-art]').forEach(function (k) {
        if (k.tagName !== 'BUTTON') return;
        k.addEventListener('click', function () {
          var gruppe = k.closest('.gem-filter, .switcher-pills');
          if (gruppe) {
            gruppe.querySelectorAll('.pill').forEach(function (a) {
              a.classList.toggle('active', a === k);
            });
          }
          behaelter.forEach(function (b) {
            if (k.dataset.gem !== undefined) {
              if (k.dataset.gem && k.dataset.gem !== 'all') b.dataset.gemeinde = k.dataset.gem;
              else delete b.dataset.gemeinde;
            }
            if (k.dataset.art !== undefined) {
              if (k.dataset.art) b.dataset.art = k.dataset.art;
              else delete b.dataset.art;
            }
            fuellen(b, alle);
          });
        });
      });
    });
  }

  if (document.readyState !== 'loading') start();
  else document.addEventListener('DOMContentLoaded', start);
})();

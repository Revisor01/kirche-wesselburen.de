/* Zeigt die Termine an, die churchdesk.js geholt hat. */
(function () {
  'use strict';

  /* Wiederkehrende Proben und Gruppenstunden. Sie stehen im vollen
     Kalender, aber nicht auf der Startseite — dort würden sie die
     besonderen Termine verdrängen. */
  var REGELMAESSIG = /kinderchor|kantorei|gospelchor|fl(ö|oe)te|pfadfinder|probe/i;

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

  /* --- Ein Bild für jeden Termin -------------------------------------
     Nur 15 % der Termine tragen in ChurchDesk ein Foto. Vorher stand für
     den Rest eine farbige Fläche mit den Anfangsbuchstaben des Titels da
     ("B", "GB") — eine Kachel, die nichts zeigt und nichts erzählt.

     Gesucht wird der Reihe nach:
       1. das Bild des Termins selbst,
       2. das Motiv des Angebots, das im Titel steckt (Mohltied,
          Wohnzimmerkirche, Orgelsommer …),
       3. die Kirche der Gemeinde, in der der Termin stattfindet.

     Erst wenn auch das fehlt, bleibt die Farbfläche — dann aber ohne
     Buchstaben, weil zwei Großbuchstaben in einem großen Feld eher nach
     Fehler aussehen als nach Gestaltung. */
  var MOTIVE = window.CD_MOTIVE || [];
  var KIRCHEN = window.CD_KIRCHEN || {};

  function motivFuer(t) {
    var titel = (t.titel || '').toLowerCase();
    for (var i = 0; i < MOTIVE.length; i++) {
      var stichworte = MOTIVE[i].stichworte || [];
      for (var j = 0; j < stichworte.length; j++) {
        var wort = (stichworte[j] || '').toLowerCase().trim();
        /* Kurze Wörter würden zu oft zufällig treffen ("Ball" in
           "Fußball"), deshalb erst ab vier Zeichen. */
        if (wort.length >= 4 && titel.indexOf(wort) !== -1) return MOTIVE[i];
      }
    }
    return null;
  }

  function bildFuer(t) {
    if (t.bild) return { bild: t.bild, credit: t.bildNachweis || '', art: 'termin' };
    var m = motivFuer(t);
    if (m) return { bild: m.bild, credit: m.credit || '', art: 'angebot' };
    var k = t.gemeinde && KIRCHEN[t.gemeinde.slug];
    if (k) return { bild: k.bild, credit: k.credit || '', art: 'kirche' };
    return null;
  }

  /* Der Anriss aus ChurchDesk taugt nur, wenn er einen ganzen Gedanken
     trägt. Ein abgeschnittener Halbsatz ("Wir laden herzlich ein zum
     gemeinsamen …") sieht nach Fehler aus. Deshalb: unter 25 Zeichen gar
     nicht zeigen, sonst am letzten Satzende vor 150 Zeichen kappen —
     notfalls an der letzten Wortgrenze, nie mitten im Wort. */
  function anriss(t) {
    var text = (t.beschreibung || '').replace(/\s+/g, ' ').trim();
    if (text.length < 25) return '';
    if (text.length <= 150) return text;

    var stueck = text.slice(0, 150);
    var satz = Math.max(stueck.lastIndexOf('. '), stueck.lastIndexOf('! '),
                        stueck.lastIndexOf('? '));
    if (satz > 60) return stueck.slice(0, satz + 1);

    var wort = stueck.lastIndexOf(' ');
    return (wort > 60 ? stueck.slice(0, wort) : stueck) + ' …';
  }

  function kachel(t) {
    var a = document.createElement('a');
    a.className = 'event-card';
    a.href = '/termine/#' + t.id;
    if (t.gemeinde) {
      a.style.setProperty('--c-event', t.gemeinde.farbe);
      a.dataset.gem = t.gemeinde.slug;
    }

    var q = bildFuer(t);
    var bild = q
      ? '<div class="event-img" data-bildart="' + q.art + '">' +
          '<img src="' + q.bild + '" alt="" loading="lazy" decoding="async">' +
          (q.credit ? '<span class="event-credit">Foto: ' + q.credit + '</span>' : '') +
        '</div>'
      : '<div class="event-img event-img--leer"></div>';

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
        (anriss(t) ? '<p class="event-anriss">' + anriss(t) + '</p>' : '') +
        (t.personen ? '<span class="event-person">' + t.personen + '</span>' : '') +
      '</div>';
    return a;
  }


  /* --- Tagesliste für die Terminübersicht -----------------------
     Links das Datum, rechts die Termine des Tages untereinander —
     bei vielen Terminen lesbarer als ein Kachelraster. */
  var WOCHENTAG_LANG = ['Sonntag','Montag','Dienstag','Mittwoch','Donnerstag','Freitag','Samstag'];

  function tagesSchluessel(d) {
    return d.getFullYear() + '-' + (d.getMonth()+1) + '-' + d.getDate();
  }

  function terminZeile(t) {
    var a = document.createElement('a');
    a.className = 'k-event';
    a.href = '/termine/#' + t.id;
    if (t.gemeinde) {
      a.style.setProperty('--gc', t.gemeinde.farbe);
      a.dataset.gem = t.gemeinde.slug;
    }

    var art = t.istGottesdienst ? 'Gottesdienst' : (t.kategorien[0] || '');

    a.innerHTML =
      '<div class="k-event-time">' + (t.ganztags ? 'ganztags' : uhrzeit(t.beginn)) + '</div>' +
      '<div class="k-event-body">' +
        '<div class="k-event-tags">' +
          (art ? '<span class="k-event-cat">' + art + '</span>' : '') +
          (t.gemeinde ? '<span class="k-event-gem">' + t.gemeinde.name + '</span>' : '') +
        '</div>' +
        '<h3 class="k-event-title">' + t.titel + '</h3>' +
        (raum(t) ? '<div class="k-event-people">' + raum(t) + '</div>' : '') +
      '</div>' +
      (t.bild ? '<div class="k-event-image"><img src="' + t.bild +
                '" alt="" loading="lazy" decoding="async"></div>' : '');
    return a;
  }

  function alsListe(behaelter, liste) {
    behaelter.innerHTML = '';
    if (!liste.length) {
      behaelter.innerHTML = '<p class="k-empty">Zurzeit sind keine Termine eingetragen.</p>';
      return;
    }

    var heute = tagesSchluessel(new Date());
    var tage = [];
    var nachTag = {};
    liste.forEach(function (t) {
      var k = tagesSchluessel(t.beginn);
      if (!nachTag[k]) { nachTag[k] = []; tage.push({ schluessel: k, datum: t.beginn }); }
      nachTag[k].push(t);
    });

    tage.forEach(function (tag) {
      var block = document.createElement('div');
      block.className = 'k-day-block' + (tag.schluessel === heute ? ' is-today' : '');
      var d = tag.datum;

      var kopf = document.createElement('div');
      kopf.className = 'k-day-date';
      kopf.innerHTML = '<strong>' + d.getDate() + '. ' + MONAT[d.getMonth()] + '</strong>' +
                       '<span>' + WOCHENTAG_LANG[d.getDay()] +
                       (tag.schluessel === heute ? ' · heute' : '') + '</span>';

      var spalte = document.createElement('div');
      spalte.className = 'k-events';
      nachTag[tag.schluessel].forEach(function (t) { spalte.appendChild(terminZeile(t)); });

      block.appendChild(kopf);
      block.appendChild(spalte);
      behaelter.appendChild(block);
    });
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
    /* Auf der Startseite ohne die wöchentlichen Gruppen. */
    if (behaelter.dataset.ohneGruppen !== undefined) {
      liste = liste.filter(function (t) { return !REGELMAESSIG.test(t.titel); });
    }
    if (nurArt === 'gottesdienst') {
      liste = liste.filter(function (t) { return t.istGottesdienst; });
    }
    /* Ein Zeitraum wird nur begrenzt, wenn er ausdrücklich gesetzt ist.
       Ohne Begrenzung stehen einfach die nächsten Termine da — sonst
       bleiben in ruhigen Wochen zu wenige übrig. */
    if (zeitraum === 'woche') {
      var grenze = new Date(Date.now() + 21 * 24 * 3600 * 1000);
      liste = liste.filter(function (t) { return t.beginn <= grenze; });
    }
    liste = liste.slice(0, anzahl);

    if (behaelter.dataset.ansicht === 'liste') { alsListe(behaelter, liste); return; }

    behaelter.innerHTML = '';
    if (!liste.length) {
      /* Ein Abschnitt, der nur sagt, dass nichts da ist, hilft niemandem.
         Trägt der Behälter data-verbergen-wenn-leer, verschwindet er samt
         Überschrift — etwa bei einem Projekt, das nur im Januar läuft. */
      var huelle = behaelter.closest('[data-verbergen-wenn-leer]')
                || (behaelter.dataset.verbergenWennLeer !== undefined ? behaelter : null);
      if (huelle) { huelle.hidden = true; return; }
      behaelter.innerHTML = '<p class="cd-leer">Zurzeit sind keine Termine eingetragen.</p>';
      return;
    }
    /* Wie im bisherigen Auftritt: Die erste Karte steht doppelt so breit da
       und trägt die Überschrift größer. Nur dort, wo der Behälter es
       ausdrücklich verlangt (data-erste="gross") — die Terminseite bleibt
       gleichmäßig. */
    var ersteGross = behaelter.dataset.erste === 'gross';
    liste.forEach(function (t, i) {
      var k = kachel(t);
      if (ersteGross && i === 0) k.classList.add('feature');
      behaelter.appendChild(k);
    });
    if (typeof window.einblenden === 'function') {
      window.einblenden([].slice.call(behaelter.querySelectorAll('.event-card')));
    }
  }

  function naechsterGottesdienst(alle) {
    var knopf = document.getElementById('navLive');
    if (!knopf) return;
    var gd = alle.filter(function (t) { return t.istGottesdienst; });
    if (!gd.length) return;

    var erster = gd[0];
    var tag = tagesSchluessel(erster.beginn);
    var amTag = gd.filter(function (t) { return tagesSchluessel(t.beginn) === tag; });

    document.getElementById('navLiveLabel').textContent =
      WOCHENTAG[erster.beginn.getDay()] + ' ' + uhrzeit(erster.beginn);
    document.getElementById('navLivePopDate').textContent =
      WOCHENTAG_LANG[erster.beginn.getDay()] + ', ' + erster.beginn.getDate() + '. ' +
      MONAT[erster.beginn.getMonth()];

    document.getElementById('navLivePopRows').innerHTML = amTag.map(function (t) {
      return '<div class="nav-live-row">' +
        '<span class="nav-live-time">' + uhrzeit(t.beginn) + '</span>' +
        '<span class="nav-live-body">' +
          (t.gemeinde ? '<span class="nav-live-parish" data-gem="' + t.gemeinde.slug + '">' +
                        t.gemeinde.name + '</span>' : '') +
          '<span class="nav-live-title">' + t.titel + '</span>' +
        '</span></div>';
    }).join('');

    knopf.hidden = false;
    knopf.addEventListener('click', function () { knopf.classList.toggle('open'); });
    document.addEventListener('click', function (e) {
      if (!knopf.contains(e.target)) knopf.classList.remove('open');
    });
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

      /* Damit der Umschalter die Listen neu füllen kann. */
      window.listenNeuFuellen = function () {
        behaelter.forEach(function (b) { fuellen(b, alle); });
      };

      /* Nächster Gottesdienst in der Kopfleiste */
      naechsterGottesdienst(alle);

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

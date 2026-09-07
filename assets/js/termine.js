/* Zeigt die Termine an, die churchdesk.js geholt hat. */
(function () {
  'use strict';

  /* Wiederkehrende Proben und Gruppenstunden. Sie stehen im vollen
     Kalender, aber nicht auf der Startseite — dort würden sie die
     besonderen Termine verdrängen. */
  var REGELMAESSIG = /kinderchor|kantorei|gospelchor|fl(ö|oe)te|pfadfinder|probe/i;

  /* Konzerte erkennen.

     Die Kategorie "Konzert" allein reicht nicht: In zwölf Monaten trägt
     sie genau EIN Termin (Adventssingen, 06.12.2026). Die tatsächlichen
     Konzerte stehen unter anderen Kategorien — die "Musikalische
     Mittagspause" unter Andacht, "Wort und Musik im Advent" unter
     Gottesdienst. Ein Filter nur nach Kategorie zeigte eine fast leere
     Seite. (Gemessen am 07.09.2026 über 240 Termine.)

     Deshalb: Kategorie ODER Titel — und die wöchentlichen Proben raus,
     die sonst jede Konzertliste überschwemmen (67 von 240 Terminen). */
  var KONZERT_TITEL = /konzert|musikalische mittagspause|wort und musik|orgelsommer|matinee|adventssingen|musikfestival|marienvesper|requiem|kantate/i;
  /* Christvesper und Christmette sind Gottesdienste, keine Konzerte —
     "vesper" allein hätte sie mitgenommen (geprüft: zwei Christvespern
     am 24.12. standen in der Konzertliste). Die Marienvesper von
     Monteverdi dagegen ist eins, deshalb steht sie oben ausdrücklich. */
  var KEIN_KONZERT = /christvesper|christmette|krippenspiel/i;
  var KONZERT_KATEGORIE = /konzert|musik/i;

  function istKonzert(t) {
    if (REGELMAESSIG.test(t.titel)) return false;
    if (KEIN_KONZERT.test(t.titel)) return false;
    if (KONZERT_TITEL.test(t.titel)) return true;
    return (t.kategorien || []).some(function (k) {
      /* "Musikalische Probe" fällt schon oben raus; hier zählt nur noch,
         ob die Kategorie überhaupt musikalisch ist. */
      return KONZERT_KATEGORIE.test(k || '') && !/probe/i.test(k || '');
    });
  }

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

  /* --- Reihe zum Wischen (Konzerte auf der Musikseite) --------------
     Dieselben Karten wie im Raster, nur nebeneinander. Die Steuerung
     arbeitet wie beim Bilder-Karussell: Sie rechnet aus, welche Karte der
     Mitte am nächsten ist, und springt zur nächsten. Ohne das Skript
     bleibt es eine Reihe, die sich seitlich scrollen lässt — alle Termine
     sind also auch dann erreichbar. */
  function alsReihe(behaelter, liste) {
    var abschnitt = behaelter.closest('section');
    var steuerung = abschnitt && abschnitt.querySelector('.konzert-steuerung');

    behaelter.innerHTML = '';
    if (steuerung) steuerung.hidden = true;

    if (!liste.length) {
      /* Steht überhaupt nichts an, verschwindet der ganze Abschnitt.
         Hat dagegen nur der gewählte Ort nichts, muss er stehen bleiben:
         Sonst verschwänden mit ihm die Filterknöpfe, und niemand käme
         zurück zu "Alle Orte". */
      var gefiltert = !!behaelter.dataset.gemeinde;
      var huelle = behaelter.closest('[data-verbergen-wenn-leer]');
      if (huelle && !gefiltert) { huelle.hidden = true; return; }
      if (huelle) huelle.hidden = false;
      behaelter.innerHTML = '<p class="cd-leer">' + (gefiltert
        ? 'Für diesen Ort steht zurzeit kein Konzert an.'
        : 'Zurzeit sind keine Konzerte eingetragen.') + '</p>';
      return;
    }

    /* Nach dem Zurückschalten auf "Alle Orte" wieder einblenden. */
    var huelleAn = behaelter.closest('[data-verbergen-wenn-leer]');
    if (huelleAn) huelleAn.hidden = false;

    liste.forEach(function (t) {
      var k = kachel(t);
      k.classList.add('konzert-karte');
      behaelter.appendChild(k);
    });

    if (!steuerung) return;
    if (liste.length < 2) { steuerung.hidden = true; return; }
    steuerung.hidden = false;

    var knoepfe = [].slice.call(steuerung.querySelectorAll('.bilder__knopf'));
    var stand = steuerung.querySelector('.bilder__stand');

    /* Die Karten werden bei jedem Ortswechsel neu erzeugt. Die Steuerung
       liest sie deshalb bei jedem Zugriff frisch aus dem DOM — hielte sie
       eine Liste fest, zeigte sie nach dem Filtern auf verschwundene
       Karten. */
    function karten() {
      return [].slice.call(behaelter.querySelectorAll('.event-card'));
    }

    /* Der Abstand einer Karte vom linken Rand der Bahn — in deren
       eigenem Koordinatensystem.

       Nicht offsetLeft nehmen: Das misst gegen offsetParent, und der ist
       hier <body>, nicht die Bahn. Die Rechnung mischte dadurch zwei
       Bezugssysteme, und die Steuerung stand still. */
    function versatz(karte) {
      return karte.getBoundingClientRect().left
           - behaelter.getBoundingClientRect().left
           + behaelter.scrollLeft;
    }

    /* Die erste sichtbare Karte, nicht die mittlere: In einer Bahn, die
       drei Karten breit ist, liegt die zweite der Mitte am nächsten — die
       Anzeige sprang deshalb auf "2 von 5", und ein Klick auf Weiter
       übersprang eine Karte. */
    function aktuelles() {
      var k = karten();
      for (var i = 0; i < k.length; i++) {
        /* Ein paar Pixel Toleranz, damit Rundungen beim sanften Scrollen
           nicht eine Karte zu früh weiterzählen. */
        if (versatz(k[i]) + k[i].offsetWidth > behaelter.scrollLeft + 4) return i;
      }
      return Math.max(0, k.length - 1);
    }

    function anzeigen() {
      var k = karten();
      var i = aktuelles();
      if (stand) {
        /* Auf breiten Bildschirmen stehen mehrere Karten nebeneinander.
           "2 von 5" wäre dann falsch, wenn 3, 4 und 5 zu sehen sind —
           deshalb die Spanne, sobald mehr als eine sichtbar ist. */
        var letzte = i;
        for (var j = i; j < k.length; j++) {
          if (versatz(k[j]) + k[j].offsetWidth <= behaelter.scrollLeft + behaelter.clientWidth + 4) letzte = j;
        }
        stand.textContent = (letzte > i)
          ? (i + 1) + '–' + (letzte + 1) + ' von ' + k.length
          : (i + 1) + ' von ' + k.length;
      }
      /* Ganz rechts angekommen? Dann ist die letzte Karte vollständig zu
         sehen — weiter geht es dann nicht mehr. */
      var amEnde = behaelter.scrollLeft + behaelter.clientWidth >= behaelter.scrollWidth - 4;
      knoepfe.forEach(function (b) {
        var r = parseInt(b.dataset.richtung, 10);
        b.disabled = (r < 0 && i === 0) || (r > 0 && amEnde);
      });
    }

    /* Beim Neufüllen (Ortsfilter) nicht ein zweites Mal anmelden. */
    if (!steuerung.dataset.bereit) {
      steuerung.dataset.bereit = '1';
      knoepfe.forEach(function (b) {
        b.addEventListener('click', function () {
          var k = karten();
          var ziel = k[aktuelles() + parseInt(b.dataset.richtung, 10)];
          if (!ziel) return;
          /* Linksbündig statt zentriert: So wandert die Reihe um genau
             eine Karte weiter, unabhängig davon, wie viele nebeneinander
             passen. */
          behaelter.scrollTo({ left: versatz(ziel), behavior: 'smooth' });
        });
      });
      var wartet = false;
      behaelter.addEventListener('scroll', function () {
        if (wartet) return;
        wartet = true;
        window.requestAnimationFrame(function () { anzeigen(); wartet = false; });
      }, { passive: true });
      window.addEventListener('resize', anzeigen);
    }

    behaelter.scrollLeft = 0;
    anzeigen();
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
    if (behaelter.dataset.nur === 'konzerte') {
      liste = liste.filter(istKonzert);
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
    if (behaelter.dataset.ansicht === 'reihe') { alsReihe(behaelter, liste); return; }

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

/* Zeigt die Termine an, die churchdesk.js geholt hat. */
(function () {
  'use strict';

  /* Im vollen Kalender ja, auf Start- und Gemeindeseiten nicht: dort verdrängen sie die besonderen Termine. */
  var REGELMAESSIG = /kinderchor|kantorei|gospelchor|fl(ö|oe)te|pfadfinder|probe|caf(é|e) international|caf(é|e) clemens/i;

  /* Proben tragen eine eigene Kategorie; die übrigen Wochengruppen teilen ihre mit Einzelterminen und sind nur am Titel erkennbar. */
  var KAT_PROBE = 71547;

  function istGruppe(t) {
    return (t.kategorieNummern || []).indexOf(KAT_PROBE) !== -1 || REGELMAESSIG.test(t.titel);
  }

  /* Konzerte nach Kategorie ODER Titel: die Kategorie Konzert trägt fast kein echtes Konzert. */
  var KONZERT_TITEL = /konzert|musikalische mittagspause|wort und musik|orgelsommer|matinee|adventssingen|musikfestival|marienvesper|requiem|kantate/i;
  /* Christvesper und -mette sind Gottesdienste; die Marienvesper steht deshalb oben ausdrücklich. */
  var KEIN_KONZERT = /christvesper|christmette|krippenspiel/i;
  var KONZERT_KATEGORIE = /konzert|musik/i;

  function istKonzert(t) {
    if (REGELMAESSIG.test(t.titel)) return false;
    if (KEIN_KONZERT.test(t.titel)) return false;
    if (KONZERT_TITEL.test(t.titel)) return true;
    return (t.kategorien || []).some(function (k) {
      /* Proben fallen schon oben raus; hier zählt nur, ob die Kategorie musikalisch ist. */
      return KONZERT_KATEGORIE.test(k || '') && !/probe/i.test(k || '');
    });
  }

  var m = window.ChurchDesk.maskiert;

  /* Datum und Uhrzeit schreibt allein der Formatierer des Abrufs. */
  var zeit = window.ChurchDesk.zeit;

  /* ChurchDesk-Ortsnamen enthalten oft schon die Gemeinde; doppelt genannt wirkt es ungepflegt. */
  function raum(t) {
    var o = (t.ort || '').trim();
    if (!o) return '';
    if (t.gemeinde) {
      o = o.replace(new RegExp('^' + t.gemeinde.name + '\\s*[|·-]\\s*', 'i'), '');
      if (o.toLowerCase() === t.gemeinde.name.toLowerCase()) return '';
    }
    return o.replace(/\s*\|\s*/g, ' · ');
  }

  /* Bild je Termin: eigenes Bild, dann Motiv des Angebots im Titel, dann die Kirche der Gemeinde. */
  var MOTIVE = window.CD_MOTIVE || [];
  var KIRCHEN = window.CD_KIRCHEN || {};

  function motivFuer(t) {
    var titel = (t.titel || '').toLowerCase();
    for (var i = 0; i < MOTIVE.length; i++) {
      var stichworte = MOTIVE[i].stichworte || [];
      for (var j = 0; j < stichworte.length; j++) {
        var wort = (stichworte[j] || '').toLowerCase().trim();
        /* Erst ab vier Zeichen, sonst treffen kurze Wörter zufällig ("Ball" in "Fußball"). */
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

  /* Halbsätze wirken wie Fehler: unter 25 Zeichen nichts, sonst am Satzende vor 150 Zeichen kappen. */
  function anriss(t) {
    var text = (t.beschreibung || window.ChurchDesk.klartext(t.langtext)).replace(/\s+/g, ' ').trim();
    if (text.length < 25) return '';
    if (text.length <= 150) return text;

    var stueck = text.slice(0, 150);
    var satz = Math.max(stueck.lastIndexOf('. '), stueck.lastIndexOf('! '),
                        stueck.lastIndexOf('? '));
    if (satz > 60) return stueck.slice(0, satz + 1);

    var wort = stueck.lastIndexOf(' ');
    return (wort > 60 ? stueck.slice(0, wort) : stueck) + ' …';
  }

  /* Fällt aus, Geändert, Ausgebucht, Mit Anmeldung: überall dieselbe Marke, lesbar am Wort, nicht an der Farbe. */
  function markenHtml(t) {
    return window.ChurchDesk.marken(t).map(function (text) {
      return '<span class="marke' + (text === 'Fällt aus' ? ' marke--aus' : '') + '">' + text + '</span>';
    }).join('');
  }

  /* Alles aus ChurchDesk ist fremder Text und wird maskiert, bevor es ins Dokument kommt. */
  function kachelHtml(t) {
    var q = bildFuer(t);
    var bild = q
      ? '<div class="event-img" data-bildart="' + m(q.art) + '">' +
          '<img src="' + m(q.bild) + '" alt="" loading="lazy" decoding="async">' +
          (q.credit ? '<span class="event-credit">Foto: ' + m(q.credit) + '</span>' : '') +
        '</div>'
      : '<div class="event-img event-img--leer"></div>';

    var tag = zeit.stuecke(t.beginn);
    return bild +
      '<div class="event-body">' +
        '<div class="event-kal"><strong>' + tag.tag + '</strong>' +
          '<span>' + tag.wochentagKurz + ' · ' + tag.monatKurz + '</span>' +
          (t.ganztags ? '' : '<span>' + zeit.zeit(t) + '</span>') +
        '</div>' +
        '<div class="event-date">' +
          '<span class="event-day">' + zeit.datum(t, 'kurz') + '</span>' +
          (t.ganztags ? '' : '<span class="event-time">' + zeit.zeit(t) + '</span>') +
        '</div>' +
        (markenHtml(t) ? '<div class="event-marken">' + markenHtml(t) + '</div>' : '') +
        '<h3 class="event-title">' + m(t.titel) + '</h3>' +
        '<div class="event-meta">' +
          (t.gemeinde ? '<span class="event-ort">' + m(t.gemeinde.name) + '</span>' : '') +
          (raum(t) ? '<span class="event-raum"> · ' + m(raum(t)) + '</span>' : '') +
        '</div>' +
        (anriss(t) ? '<p class="event-anriss">' + m(anriss(t)) + '</p>' : '') +
        (t.personen ? '<span class="event-person">' + m(t.personen) + '</span>' : '') +
      '</div>';
  }

  function kachel(t) {
    var a = document.createElement('a');
    a.className = 'event-card';
    a.href = '/termine/?id=' + t.id;
    if (t.gemeinde) {
      a.style.setProperty('--c-event', t.gemeinde.farbe);
      a.dataset.gem = t.gemeinde.slug;
    }
    a.innerHTML = kachelHtml(t);
    return a;
  }


  /* Tagesliste: bei vielen Terminen lesbarer als ein Kachelraster. */
  var tagesSchluessel = zeit.tagSchluessel;

  function zeileHtml(t) {
    var art = t.istGottesdienst ? 'Gottesdienst' : (t.kategorien[0] || '');

    return '<div class="k-event-time">' + zeit.zeit(t) + '</div>' +
      '<div class="k-event-body">' +
        '<div class="k-event-tags">' +
          markenHtml(t) +
          (art ? '<span class="k-event-cat">' + m(art) + '</span>' : '') +
          (t.gemeinde ? '<span class="k-event-gem">' + m(t.gemeinde.name) + '</span>' : '') +
        '</div>' +
        '<h3 class="k-event-title">' + m(t.titel) + '</h3>' +
        (raum(t) ? '<div class="k-event-people">' + m(raum(t)) + '</div>' : '') +
      '</div>' +
      (t.bild ? '<div class="k-event-image"><img src="' + m(t.bild) +
                '" alt="" loading="lazy" decoding="async"></div>' : '');
  }

  function terminZeile(t) {
    var a = document.createElement('a');
    a.className = 'k-event';
    a.href = '/termine/?id=' + t.id;
    if (t.gemeinde) {
      a.style.setProperty('--gc', t.gemeinde.farbe);
      a.dataset.gem = t.gemeinde.slug;
    }
    a.innerHTML = zeileHtml(t);
    return a;
  }

  var LUECKE = '<p class="cd-luecke" role="status">Ein Teil der Termine lässt sich gerade nicht laden. ' +
    '<button type="button" class="cd-luecke-knopf" data-erneut="1">Erneut versuchen</button></p>';

  function alsListe(behaelter, liste, teilweise) {
    behaelter.innerHTML = teilweise ? LUECKE : '';
    if (!liste.length) {
      behaelter.insertAdjacentHTML('beforeend', '<p class="k-empty">Zurzeit sind keine Termine eingetragen.</p>');
      return;
    }

    tagesBloecke(behaelter, liste);
  }

  function tagesBloecke(behaelter, liste) {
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
      var d = zeit.stuecke(tag.datum);

      var kopf = document.createElement('div');
      kopf.className = 'k-day-date';
      kopf.innerHTML = '<strong>' + d.tag + '. ' + d.monatKurz + '</strong>' +
                       '<span>' + d.wochentagLang + '</span>' +
                       (tag.schluessel === heute ? '<span class="k-heute">Heute</span>' : '');

      var spalte = document.createElement('div');
      spalte.className = 'k-events';
      nachTag[tag.schluessel].forEach(function (t) { spalte.appendChild(terminZeile(t)); });

      block.appendChild(kopf);
      block.appendChild(spalte);
      behaelter.appendChild(block);
    });
  }

  /* ---------- Voller Kalender der Terminseite ---------- */

  var MONATE_ANFANG = 2;

  function kalenderAuswahl(alle, wahl) {
    return alle.filter(function (t) {
      if (wahl.gemeinde && !(t.gemeinde && t.gemeinde.slug === wahl.gemeinde)) return false;
      if (wahl.art === 'gottesdienst') return t.istGottesdienst;
      return wahl.gruppen || !istGruppe(t);
    });
  }

  function nachMonaten(liste) {
    var monate = [];
    liste.forEach(function (t) {
      var d = zeit.stuecke(t.beginn);
      var schluessel = d.jahr + '-' + d.monatNummer;
      var letzter = monate[monate.length - 1];
      if (!letzter || letzter.schluessel !== schluessel) {
        letzter = { schluessel: schluessel, titel: d.monatLang, jahr: d.jahr, termine: [] };
        monate.push(letzter);
      }
      letzter.termine.push(t);
    });
    return monate;
  }

  /* Die ersten Monate mit Terminen; der Rest bleibt zählbar, damit nichts still verschwindet. */
  function kalenderPlan(liste, anzahlMonate) {
    var monate = nachMonaten(liste);
    var spaeter = monate.slice(anzahlMonate);
    return {
      monate: monate.slice(0, anzahlMonate),
      weitere: spaeter.length,
      rest: spaeter.reduce(function (n, x) { return n + x.termine.length; }, 0),
      bis: spaeter.length ? spaeter[spaeter.length - 1] : null
    };
  }

  function wahlAusAdresse(suche) {
    var p = new URLSearchParams(suche || '');
    var slug = p.get('gemeinde') || '';
    var bekannt = (window.CD_GEMEINDEN || []).some(function (g) { return g.slug === slug; });
    var monate = parseInt(p.get('monate'), 10);
    return {
      gemeinde: bekannt ? slug : '',
      art: p.get('art') === 'gottesdienst' ? 'gottesdienst' : '',
      gruppen: p.get('gruppen') === '1',
      monate: monate >= MONATE_ANFANG && monate <= 24 ? monate : MONATE_ANFANG
    };
  }

  function adresseAusWahl(wahl) {
    var teile = [];
    if (wahl.gemeinde) teile.push('gemeinde=' + encodeURIComponent(wahl.gemeinde));
    if (wahl.art) teile.push('art=' + encodeURIComponent(wahl.art));
    if (wahl.gruppen) teile.push('gruppen=1');
    if (wahl.monate > MONATE_ANFANG) teile.push('monate=' + wahl.monate);
    return teile.length ? '?' + teile.join('&') : '';
  }

  function wahlVon(behaelter) {
    return {
      gemeinde: behaelter.dataset.gemeinde || '',
      art: behaelter.dataset.art || '',
      gruppen: behaelter.dataset.gruppen === '1',
      monate: parseInt(behaelter.dataset.monate, 10) || MONATE_ANFANG
    };
  }

  function wahlSetzen(behaelter, wahl) {
    ['gemeinde', 'art'].forEach(function (feld) {
      if (wahl[feld]) behaelter.dataset[feld] = wahl[feld];
      else delete behaelter.dataset[feld];
    });
    behaelter.dataset.gruppen = wahl.gruppen ? '1' : '';
    behaelter.dataset.monate = wahl.monate;
  }

  /* Knöpfe und Adresse zeigen denselben Stand wie die Liste: so bleibt ein geteilter Link gültig und Zurück führt in dieselbe Auswahl. */
  function wahlZeigen(behaelter) {
    var wahl = wahlVon(behaelter);
    var seite = behaelter.closest('.termin-liste') || document;
    seite.querySelectorAll('.k-filters button').forEach(function (k) {
      var an = k.dataset.gem !== undefined ? (k.dataset.gem || '') === wahl.gemeinde
             : k.dataset.art !== undefined ? (k.dataset.art || '') === wahl.art
             : wahl.gruppen;
      k.classList.toggle('active', an);
      k.setAttribute('aria-pressed', an ? 'true' : 'false');
      /* Bei „Gottesdienste“ gibt es keine Gruppen zu zeigen. */
      if (k.dataset.gruppen !== undefined) k.disabled = wahl.art === 'gottesdienst';
    });
    if (document.documentElement.classList.contains('ein-termin')) return;
    history.replaceState(history.state, '', location.pathname + adresseAusWahl(wahl) + location.hash);
  }

  function alsKalender(behaelter, alle, zuNeuemMonat) {
    var wahl = wahlVon(behaelter);
    var liste = kalenderAuswahl(alle, wahl);
    var plan = kalenderPlan(liste, wahl.monate);
    var vorher = behaelter.querySelectorAll('.k-month-section').length;

    behaelter.innerHTML = alle.teilweise ? LUECKE : '';
    if (!liste.length) {
      behaelter.insertAdjacentHTML('beforeend', '<p class="k-empty">' + (wahl.gemeinde || wahl.art
        ? 'Für diese Auswahl ist zurzeit nichts eingetragen.'
        : 'Zurzeit sind keine Termine eingetragen.') + '</p>');
      return;
    }

    plan.monate.forEach(function (monat) {
      var abschnitt = document.createElement('section');
      abschnitt.className = 'k-month-section';
      abschnitt.innerHTML = '<h2 class="k-month-title" tabindex="-1">' + monat.titel +
        ' <span class="k-month-title-year">' + monat.jahr + '</span></h2>';
      tagesBloecke(abschnitt, monat.termine);
      behaelter.appendChild(abschnitt);
    });

    if (plan.weitere) {
      behaelter.insertAdjacentHTML('beforeend', '<div class="k-mehr">' +
        '<button type="button" class="btn" data-mehr-monate="1">Weitere Monate zeigen</button>' +
        '<p class="k-mehr-stand">Noch ' + plan.rest + (plan.rest === 1 ? ' Termin' : ' Termine') + ' bis ' + plan.bis.titel + ' ' + plan.bis.jahr + '</p></div>');
      behaelter.querySelector('[data-mehr-monate]').addEventListener('click', function () {
        behaelter.dataset.monate = wahl.monate + 2;
        alsKalender(behaelter, alle, true);
        wahlZeigen(behaelter);
      });
    }
    /* Nach „Weitere Monate“ liegt der Fokus auf dem ersten neuen Monat, sonst stünde er auf einem entfernten Knopf. */
    var neu = zuNeuemMonat && behaelter.querySelectorAll('.k-month-section')[vorher];
    if (neu) neu.querySelector('.k-month-title').focus({ preventScroll: true });
  }

  /* Wischreihe für Konzerte; Steuerung wie beim Bilder-Karussell, ohne Skript seitlich scrollbar. */
  function alsReihe(behaelter, liste) {
    var abschnitt = behaelter.closest('section');
    var steuerung = abschnitt && abschnitt.querySelector('.konzert-steuerung');

    behaelter.innerHTML = '';
    if (steuerung) steuerung.hidden = true;

    if (!liste.length) {
      /* Hat nur der gewählte Ort nichts, bleibt der Abschnitt: sonst verschwänden die Filterknöpfe mit. */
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

    /* Karten bei jedem Zugriff frisch lesen: sie entstehen bei jedem Ortswechsel neu. */
    function karten() {
      return [].slice.call(behaelter.querySelectorAll('.event-card'));
    }

    /* Nicht offsetLeft: das misst gegen <body> statt gegen die Bahn, und die Steuerung stand still. */
    function versatz(karte) {
      return karte.getBoundingClientRect().left
           - behaelter.getBoundingClientRect().left
           + behaelter.scrollLeft;
    }

    /* Die erste sichtbare Karte, nicht die mittlere, sonst überspringt Weiter eine Karte. */
    function aktuelles() {
      var k = karten();
      for (var i = 0; i < k.length; i++) {
        /* Toleranz, damit Rundungen beim sanften Scrollen nicht zu früh weiterzählen. */
        if (versatz(k[i]) + k[i].offsetWidth > behaelter.scrollLeft + 4) return i;
      }
      return Math.max(0, k.length - 1);
    }

    function anzeigen() {
      var k = karten();
      var i = aktuelles();
      if (stand) {
        /* Spanne, sobald mehrere Karten sichtbar sind; "2 von 5" wäre dann falsch. */
        var letzte = i;
        for (var j = i; j < k.length; j++) {
          if (versatz(k[j]) + k[j].offsetWidth <= behaelter.scrollLeft + behaelter.clientWidth + 4) letzte = j;
        }
        stand.textContent = (letzte > i)
          ? (i + 1) + '–' + (letzte + 1) + ' von ' + k.length
          : (i + 1) + ' von ' + k.length;
      }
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
          /* Linksbündig, damit die Reihe um genau eine Karte weiterwandert. */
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

    if (behaelter.dataset.kalender !== undefined) { alsKalender(behaelter, alle); return; }

    var liste = window.ChurchDesk.nachNummern(alle.slice(), behaelter.dataset.nummern);
    if (nurGemeinde) {
      liste = liste.filter(function (t) { return t.gemeinde && t.gemeinde.slug === nurGemeinde; });
    }
    if (nurKategorie) {
      liste = liste.filter(function (t) { return t.kategorien.indexOf(nurKategorie) !== -1; });
    }
    /* Auf der Startseite ohne die wöchentlichen Gruppen. */
    if (behaelter.dataset.ohneGruppen !== undefined) {
      liste = liste.filter(function (t) { return !istGruppe(t); });
    }
    if (nurArt === 'gottesdienst') {
      liste = liste.filter(function (t) { return t.istGottesdienst; });
    }
    if (behaelter.dataset.nur === 'konzerte') {
      liste = liste.filter(istKonzert);
    }
    /* Nur ausdrücklich gesetzte Zeiträume begrenzen, sonst bleiben in ruhigen Wochen zu wenige. */
    if (zeitraum === 'woche') {
      var grenze = new Date(Date.now() + 21 * 24 * 3600 * 1000);
      liste = liste.filter(function (t) { return t.beginn <= grenze; });
    }
    if (behaelter.dataset.highlightsZuerst !== undefined) {
      liste = window.ChurchDesk.nachVorrang(liste);
    }
    liste = liste.slice(0, anzahl);

    if (behaelter.dataset.ansicht === 'liste') { alsListe(behaelter, liste, alle.teilweise); return; }
    /* Ohne Terminbilder wirken Karten gleichförmig; die Seite kann dann überall die Liste zeigen. */
    if (window.CD_LISTE) {
      var huelle0 = behaelter.closest('[data-verbergen-wenn-leer]');
      if (!liste.length && huelle0) { huelle0.hidden = true; return; }
      behaelter.classList.remove('event-grid', 'konzert-bahn');
      behaelter.classList.add('k-liste');
      alsListe(behaelter, liste);
      return;
    }
    if (behaelter.dataset.ansicht === 'reihe') { alsReihe(behaelter, liste); return; }

    behaelter.innerHTML = '';
    if (!liste.length) {
      /* Ein Abschnitt, der nur Leere meldet, hilft niemandem; data-verbergen-wenn-leer blendet ihn aus. */
      var huelle = behaelter.closest('[data-verbergen-wenn-leer]')
                || (behaelter.dataset.verbergenWennLeer !== undefined ? behaelter : null);
      if (huelle) { huelle.hidden = true; return; }
      behaelter.innerHTML = '<p class="cd-leer">Zurzeit sind keine Termine eingetragen.</p>';
      return;
    }
    /* Breite erste Karte nur auf Verlangen (data-erste="gross"); die Terminseite bleibt gleichmäßig. */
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

  function gottesdienstZeilenHtml(amTag) {
    return amTag.map(function (t) {
      return '<div class="nav-live-row">' +
        '<span class="nav-live-time">' + zeit.zeit(t) + '</span>' +
        '<span class="nav-live-body">' +
          (t.gemeinde ? '<span class="nav-live-parish" data-gem="' + m(t.gemeinde.slug) + '">' +
                        m(t.gemeinde.name) + '</span>' : '') +
          '<span class="nav-live-title">' + m(t.titel) + '</span>' +
        '</span></div>';
    }).join('');
  }

  function wannKurz(t) {
    return zeit.datum(t, 'kurz') + (t.ganztags ? '' : ' · ' + zeit.zeit(t));
  }

  /* Knopf der Kopfleiste: der nächste Gottesdiensttag mit allen Gottesdiensten dieses Tages. */
  function gottesdienstKnopf(gd) {
    var tag = tagesSchluessel(gd[0].beginn);
    var amTag = gd.filter(function (t) { return tagesSchluessel(t.beginn) === tag; });
    return { text: wannKurz(gd[0]), tag: zeit.tagLang(gd[0].beginn), zeilen: gottesdienstZeilenHtml(amTag) };
  }

  function markenzeichenText(t) {
    return 'Nächster Termin: ' + wannKurz(t);
  }

  /* Eine Kopf-Folie: Angaben eines Termins und ihr Text, beides für den Bildwechsel der Startseite. */
  function alsFolie(t) {
    return {
      titel: t.titel,
      kicker: t.istGottesdienst ? 'Gottesdienst' : (t.kategorien[0] || 'Als Nächstes'),
      wann: wannKurz(t),
      ort: (t.ort || '').replace(/\s*\|\s*/g, ' · '),
      bild: t.bild,
      farbe: t.gemeinde ? t.gemeinde.farbe : '',
      url: t.link || '/termine/?id=' + t.id
    };
  }

  function folieHtml(f) {
    return '<p class="hero-kicker">' + m(f.kicker || 'Als Nächstes') + '</p>' +
      '<h2 class="hero-title"><span class="reveal-line"><span>' + m(f.titel) + '</span></span></h2>' +
      '<p class="hero-sub reveal-line"><span>' + m(f.wann || '') +
        (f.ort ? ' · ' + m(f.ort) : '') + '</span></p>' +
      (f.url ? '<div class="hero-actions"><a href="' + m(f.url) +
        '" class="btn btn-solid">Zum Termin</a>' +
        '<a href="#woche" class="hero-link">Alle Termine</a></div>' : '');
  }

  /* Dritter Zustand neben Liste und „nichts eingetragen“: der Abruf ist gescheitert. */
  function fehlerHtml(buero, text) {
    var nummer = buero && buero.telefon ? String(buero.telefon).replace(/[^+0-9]/g, '') : '';
    return '<div class="cd-fehler" role="alert">' +
      '<p class="cd-fehler-text">' + m(text || 'Die Termine lassen sich gerade nicht laden.') + '</p>' +
      '<div class="cd-fehler-wege"><button type="button" class="btn" data-erneut="1">Erneut versuchen</button>' +
        (nummer ? '<p class="cd-fehler-tel">' + m(buero.name || 'Kirchenbüro') + ': <a href="tel:' + m(nummer) + '">' +
          m(buero.telefonAnzeige || buero.telefon) + '</a></p>' : '') +
      '</div></div>';
  }

  function fehlerZeigen(behaelter) {
    var huelle = behaelter.closest('[data-verbergen-wenn-leer]');
    if (huelle) { huelle.hidden = true; return; }
    behaelter.innerHTML = fehlerHtml(window.CD_BUERO);
  }

  /* Abgesagtes wirbt nirgends: nicht im Knopf, nicht im Kopf, nicht auf den Markenzeichen. */
  function fuerGottesdienstKnopf(alle) {
    return alle.filter(function (t) { return t.istGottesdienst && !t.abgesagt; });
  }

  function fuerMarkenzeichen(t, jetzt) {
    return t.abgesagt || t.beginn < jetzt ? null : motivFuer(t);
  }

  /* Dasselbe Plakat hängt oft an mehreren Terminen; die Adresse trägt die Terminnummer, deshalb zählt der Name der Datei. */
  function bildSchluessel(t) {
    return (t.bildName || t.bild.split('?')[0].split('/').pop()).toLowerCase();
  }

  function ohneBildDoppel(liste) {
    var erster = {};
    liste.forEach(function (t) {
      if (!t.bild) return;
      var k = bildSchluessel(t);
      if (!erster[k] || t.beginn < erster[k].beginn) erster[k] = t;
    });
    return liste.filter(function (t) { return !t.bild || erster[bildSchluessel(t)] === t; });
  }

  var HOECHSTENS_IM_KOPF = 2;

  /* Kopf-Folien: Highlights im Vorlauf zuerst, dann ausdrücklich als Slider Markiertes, aufgefüllt mit bebilderten Terminen; je Bild eine, höchstens zwei. */
  function fuerKopf(alle, jetzt) {
    var offen = alle.filter(function (t) { return !t.abgesagt; });
    var cd = window.ChurchDesk;
    var gewollt = function (t) { return t.sliderMarke || cd.imVorlauf(t, jetzt); };
    var markiert = ohneBildDoppel(cd.nachVorrang(offen.filter(gewollt), jetzt));
    /* Ein Lückenfüller darf kein Bild wiederholen, das eine markierte Folie schon zeigt. */
    var belegt = {};
    markiert.forEach(function (t) { if (t.bild) belegt[bildSchluessel(t)] = true; });
    var folien = markiert.concat(ohneBildDoppel(offen.filter(function (t) { return t.bild && !gewollt(t) && !belegt[bildSchluessel(t)]; })));
    return (folien.length ? folien : offen).slice(0, HOECHSTENS_IM_KOPF);
  }

  /* Der Bildwechsel läuft eine volle Runde und ruht dann auf der ersten Folie; Dauerbewegung lenkt vom Lesen ab. */
  function wechselSchritt(stand, anzahl) {
    var schritte = stand.schritte + 1;
    return { folie: (stand.folie + 1) % anzahl, schritte: schritte, laeuft: schritte < anzahl };
  }

  function naechsterGottesdienst(alle) {
    var knopf = document.getElementById('navLive');
    if (!knopf) return;
    var gd = fuerGottesdienstKnopf(alle);
    if (!gd.length) return;

    var angaben = gottesdienstKnopf(gd);
    document.getElementById('navLiveLabel').textContent = angaben.text;
    document.getElementById('navLivePopDate').textContent = angaben.tag;
    document.getElementById('navLivePopRows').innerHTML = angaben.zeilen;

    knopf.hidden = false;
    knopf.addEventListener('click', function () { knopf.classList.toggle('open'); });
    document.addEventListener('click', function (e) {
      if (!knopf.contains(e.target)) knopf.classList.remove('open');
    });
  }

  window.Termine = { raum: raum, bildFuer: bildFuer, motivFuer: motivFuer, kachel: kachel, folieHtml: folieHtml, fehlerHtml: fehlerHtml,
    istRegelmaessig: istGruppe, wechselSchritt: wechselSchritt };

  /* Der nächste passende Termin auf jedem Markenzeichen; ohne Treffer bleibt die Zeile weg. */
  function markenzeichenTermine(alle) {
    var karten = {};
    document.querySelectorAll('[data-markenzeichen]').forEach(function (k) { karten[k.getAttribute('href')] = k; });
    alle.forEach(function (t) {
      var motiv = fuerMarkenzeichen(t, new Date());
      var k = motiv && karten[motiv.url];
      if (!k) return;
      delete karten[motiv.url];
      var zeile = k.querySelector('[data-mz-termin]');
      zeile.textContent = markenzeichenText(t);
      zeile.hidden = false;
    });
  }

  /* Auch Seiten ohne Terminliste tragen den Gottesdienst-Knopf in der Kopfleiste. */
  function brauchtTermine(seite) {
    return seite.behaelter > 0 || seite.markenzeichen || seite.gottesdienstKnopf;
  }

  function start() {
    var behaelter = document.querySelectorAll('[data-termine]');
    if (!window.ChurchDesk || !brauchtTermine({
      behaelter: behaelter.length,
      markenzeichen: !!document.querySelector('[data-markenzeichen]'),
      gottesdienstKnopf: !!document.getElementById('navLive')
    })) return;

    /* Die Auswahl aus der Adresse gilt schon vor dem Abruf, sonst sprängen die Knöpfe nach dem Laden um. */
    var kalender = document.querySelector('[data-termine][data-kalender]');
    var einzeln = document.documentElement.classList.contains('ein-termin');
    if (kalender && !einzeln) {
      var wahl = wahlAusAdresse(location.search);
      if (!wahl.gemeinde) {
        var gemerkt = null;
        try { gemerkt = sessionStorage.getItem('gemeindewahl'); } catch (e) {}
        wahl.gemeinde = wahlAusAdresse('?gemeinde=' + encodeURIComponent(gemerkt || '')).gemeinde;
      }
      wahlSetzen(kalender, wahl);
      wahlZeigen(kalender);
    }

    /* Auf der Seite eines einzelnen Termins bleibt der versteckte Kalender leer. */
    if (einzeln) behaelter = [].filter.call(behaelter, function (b) { return b !== kalender; });

    window.ChurchDesk.termine().then(function (alle) {
      behaelter.forEach(function (b) { fuellen(b, alle); });
      markenzeichenTermine(alle);

      /* Die ersten Termine wandern als weitere Folien in den Kopf. */
      if (typeof window.heroTermineAnhaengen === 'function') {
        window.heroTermineAnhaengen(fuerKopf(alle, new Date()).map(alsFolie));
      }

      /* Damit der Umschalter die Listen neu füllen kann. */
      window.listenNeuFuellen = function () {
        behaelter.forEach(function (b) { fuellen(b, alle); });
      };

      /* Nächster Gottesdienst in der Kopfleiste */
      naechsterGottesdienst(alle);

      /* Filterknöpfe: Gemeinde und Art wirken zusammen. */
      document.querySelectorAll('[data-gem], [data-art], [data-gruppen]').forEach(function (k) {
        if (k.tagName !== 'BUTTON') return;
        k.addEventListener('click', function () {
          var gruppe = k.closest('.gem-filter, .switcher-pills, .k-filters');
          /* Die Gemeindewahl der Terminseite gilt auch für „Was zeigen wir?“ und umgekehrt. */
          if (k.dataset.gem !== undefined && k.closest('.k-filters')) {
            try { sessionStorage.setItem('gemeindewahl', k.dataset.gem || 'all'); } catch (e) {}
          }
          if (gruppe && k.dataset.gruppen === undefined) {
            gruppe.querySelectorAll('.pill').forEach(function (a) {
              a.classList.toggle('active', a === k);
            });
          }
          behaelter.forEach(function (b) {
            if (k.dataset.gruppen !== undefined) {
              if (b !== kalender) return;
              b.dataset.gruppen = b.dataset.gruppen === '1' ? '' : '1';
            }
            if (k.dataset.gem !== undefined) {
              if (k.dataset.gem && k.dataset.gem !== 'all') b.dataset.gemeinde = k.dataset.gem;
              else delete b.dataset.gemeinde;
            }
            if (k.dataset.art !== undefined) {
              if (k.dataset.art) b.dataset.art = k.dataset.art;
              else delete b.dataset.art;
            }
            fuellen(b, alle);
            if (b === kalender) wahlZeigen(b);
          });
        });
      });
    }, function () {
      if (!einzeln) document.dispatchEvent(new CustomEvent('seite:fehler'));
      behaelter.forEach(fehlerZeigen);
    });
  }

  if (typeof document !== 'undefined') {
    /* Neu laden statt neu füllen: Fehler werden nicht gespeichert, und Kopf, Knopf und Listen entstehen sauber neu. */
    document.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('[data-erneut]')) location.reload();
    });
    if (document.readyState !== 'loading') start();
    else document.addEventListener('DOMContentLoaded', start);
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { fuerKopf: fuerKopf, fuerGottesdienstKnopf: fuerGottesdienstKnopf, fuerMarkenzeichen: fuerMarkenzeichen, gottesdienstKnopf: gottesdienstKnopf, markenzeichenText: markenzeichenText, brauchtTermine: brauchtTermine, istGruppe: istGruppe, kalenderAuswahl: kalenderAuswahl, kalenderPlan: kalenderPlan, wahlAusAdresse: wahlAusAdresse, adresseAusWahl: adresseAusWahl, fehlerHtml: fehlerHtml, kachelHtml: kachelHtml, zeileHtml: zeileHtml, alsFolie: alsFolie, folieHtml: folieHtml, wechselSchritt: wechselSchritt, gottesdienstZeilenHtml: gottesdienstZeilenHtml };
  }
})();

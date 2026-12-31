/* Detailseite eines Termins: /termine/?id=NUMMER, gefüllt aus ChurchDesk. */
(function () {
  'use strict';

  var TAGE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  var MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  var ERLAUBT = { P: 'p', BR: 'br', STRONG: 'strong', B: 'strong', EM: 'em', I: 'em', UL: 'ul', OL: 'ol', LI: 'li', H1: 'h2', H2: 'h2', H3: 'h3', H4: 'h3', BLOCKQUOTE: 'blockquote' };
  var VERWORFEN = { SCRIPT: 1, STYLE: 1, IFRAME: 1, OBJECT: 1, TEMPLATE: 1, NOSCRIPT: 1, SVG: 1, FORM: 1 };

  /* Alte Verweise leben in geteilten Nachrichten weiter: die Nummer hinter dem Rautezeichen und eventId vom früheren Auftritt. */
  function nummerAus(suche, raute) {
    var m = /[?&](?:id|eventId)=(\d+)(?:&|$)/.exec(suche || '') || /^#(\d+)$/.exec(raute || '');
    return m ? m[1] : '';
  }

  /* Der frühere Auftritt führte Beiträge unter derselben Adresse wie Termine; sie gehören zu den Geschichten. */
  function umwegAus(suche) {
    var m = /[?&]postId=(\d+)(?:&|$)/.exec(suche || '');
    return m ? '/geschichten/?id=' + m[1] : '';
  }

  var maskiert = window.ChurchDesk.maskiert;

  /* Fremdes HTML wird neu geschrieben statt gefiltert: nur Bekanntes kommt durch, nur geprüfte Adressen. */
  function reinigen(knoten) {
    var aus = '';
    [].forEach.call(knoten.childNodes || [], function (k) {
      if (k.nodeType === 3) { aus += maskiert(k.nodeValue); return; }
      if (k.nodeType !== 1) return;
      var name = k.nodeName.toUpperCase();
      if (VERWORFEN[name]) return;
      if (name === 'IMG') {
        /* Bilder im Text nur aus ChurchDesk selbst, sonst lädt die Seite bei Fremden nach. */
        var quelle = (k.getAttribute('src') || '').trim();
        if (/^https:\/\/edge\.churchdesk\.com\//.test(quelle)) aus += '<img src="' + maskiert(quelle) + '" alt="' + maskiert(k.getAttribute('alt')) + '" loading="lazy">';
        return;
      }
      var innen = reinigen(k);
      if (name === 'A') {
        var ziel = (k.getAttribute('href') || '').trim();
        aus += /^(https?:\/\/|mailto:|tel:)/i.test(ziel) ? '<a href="' + maskiert(ziel) + '" rel="noopener">' + innen + '</a>' : innen;
        return;
      }
      var neu = ERLAUBT[name];
      if (!neu) { aus += innen; return; }
      if (neu === 'br') { aus += '<br>'; return; }
      if (!innen.replace(/<br>|&nbsp;|\s|\u00a0/g, '')) return;
      aus += '<' + neu + '>' + innen + '</' + neu + '>';
    });
    return aus;
  }

  function zwei(n) { return (n < 10 ? '0' : '') + n; }
  function uhr(d) { return d.getHours() + (d.getMinutes() ? '.' + zwei(d.getMinutes()) : ''); }
  function tag(d) { return d.getDate() + '. ' + MONATE[d.getMonth()] + ' ' + d.getFullYear(); }
  function gleicherTag(a, b) { return a.toDateString() === b.toDateString(); }

  function datumText(t) {
    if (t.ende && !gleicherTag(t.beginn, t.ende) && (t.ganztags || t.ende - t.beginn > 18 * 3600 * 1000)) {
      return tag(t.beginn) + ' bis ' + tag(t.ende);
    }
    return TAGE[t.beginn.getDay()] + ', ' + tag(t.beginn);
  }

  function zeitText(t) {
    if (t.ganztags) return 'Ganztägig';
    var mitEnde = t.zeigtEnde && t.ende && t.ende > t.beginn && gleicherTag(t.beginn, t.ende);
    return uhr(t.beginn) + (mitEnde ? ' bis ' + uhr(t.ende) : '') + ' Uhr';
  }

  function icsZeit(d) { return d.toISOString().replace(/[-:]|\.\d{3}/g, ''); }
  function icsTag(d) { return '' + d.getFullYear() + zwei(d.getMonth() + 1) + zwei(d.getDate()); }
  function icsText(s) { return String(s || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1'); }

  function kalenderdatei(t, adresse) {
    var ende = t.ende || new Date(t.beginn.getTime() + 3600 * 1000);
    /* Bei ganztägigen Terminen ist DTEND nach RFC 5545 der Tag danach. */
    var danach = new Date(ende.getFullYear(), ende.getMonth(), ende.getDate() + 1);
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kirchspiel West//Termine//DE', 'BEGIN:VEVENT',
      'UID:churchdesk-' + t.id + '@kirchspiel-west', 'DTSTAMP:' + icsZeit(new Date()),
      t.ganztags ? 'DTSTART;VALUE=DATE:' + icsTag(t.beginn) : 'DTSTART:' + icsZeit(t.beginn),
      t.ganztags ? 'DTEND;VALUE=DATE:' + icsTag(danach) : 'DTEND:' + icsZeit(ende),
      'SUMMARY:' + icsText(t.titel), 'LOCATION:' + icsText([t.ort, t.adresse].filter(Boolean).join(', ')),
      'DESCRIPTION:' + icsText([t.beschreibung, adresse].filter(Boolean).join('\n\n')), 'URL:' + adresse,
      'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
  }

  function angabe(titel, wert) {
    return wert ? '<div class="m-info-item">' + titel + '<br><b>' + wert + '</b></div>' : '';
  }

  function aufbauen(t, bild, langtext) {
    var ort = maskiert(window.Termine.raum(t) || t.ort);
    var karte = t.adresse ? 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(t.adresse) : '';
    var art = t.istGottesdienst ? 'Gottesdienst' : (t.kategorien[0] || 'Termin');
    var vorbei = (t.ende || t.beginn) < new Date();
    var motiv = window.Termine.motivFuer(t);
    var ziel = t.link || (motiv && motiv.url) || '';
    var zielText = t.link ? 'Mehr dazu' : (motiv ? 'Mehr zu: ' + maskiert(motiv.name) : '');

    return '<section class="m-hero" style="--c-this: ' + maskiert(t.gemeinde.farbe) + '"><div class="container-x m-hero-grid"><div>' +
        '<div class="m-overline">' + maskiert(art) + ' · ' + maskiert(t.gemeinde.name) + '</div>' +
        '<h1 class="m-title">' + maskiert(t.titel) + '</h1>' +
        '<p class="termin-wann">' + datumText(t) + '<br>' + zeitText(t) + '</p>' +
        (t.abgesagt ? '<p class="termin-hinweis">Dieser Termin fällt aus.</p>' : '') +
        (vorbei && !t.abgesagt ? '<p class="termin-hinweis">Dieser Termin ist vorbei.</p>' : '') +
        '<div class="m-actions">' +
          (vorbei || t.abgesagt ? '' : '<button class="btn btn-solid" type="button" data-termin-kalender>In meinen Kalender</button>') +
          '<button class="btn" type="button" data-termin-teilen>Teilen</button>' +
        '</div></div>' +
        (bild ? '<figure class="m-hero-foto termin-foto"><img src="' + maskiert(bild.bild) + '" alt="" fetchpriority="high" decoding="async">' +
          (bild.credit ? '<figcaption class="bildnachweis">Foto: ' + maskiert(bild.credit) + '</figcaption>' : '') + '</figure>' : '') +
      '</div></section>' +
      '<section class="m-info-strip"><div class="container-x m-info-grid">' +
        angabe('Wo', ort + (t.adresse ? '<span class="termin-adresse">' + maskiert(t.adresse) + '</span>' : '') +
          (karte ? '<a class="termin-weg" href="' + karte + '" target="_blank" rel="noopener">Weg anzeigen</a>' : '')) +
        angabe('Mit', maskiert(t.personen)) +
        angabe('Eintritt', maskiert(t.preis)) +
      '</div></section>' +
      (t.beschreibung || langtext || ziel
        ? '<div class="container-x seite-body termin-text">' +
            (t.beschreibung ? '<p class="termin-anriss">' + maskiert(t.beschreibung) + '</p>' : '') + langtext +
            (ziel ? '<p><a class="btn" href="' + maskiert(ziel) + '">' + zielText + '</a></p>' : '') + '</div>'
        : '');
  }

  function teilen(knopf, t) {
    var daten = { title: t.titel, text: t.titel + ', ' + datumText(t) + ', ' + zeitText(t), url: location.href };
    if (navigator.share) { navigator.share(daten).catch(function () {}); return; }
    navigator.clipboard.writeText(location.href).then(function () { knopf.textContent = 'Link kopiert'; });
  }

  function speichern(t) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([kalenderdatei(t, location.href)], { type: 'text/calendar;charset=utf-8' }));
    a.download = 'termin-' + t.id + '.ics';
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  function zeigen(huelle, t, alle) {
    var ziel = huelle.querySelector('[data-termin-inhalt]');
    if (!t) {
      ziel.innerHTML = '<div class="container-x termin-fehlt"><h1 class="week-title">Diesen Termin finden wir nicht</h1>' +
        '<p>Vielleicht wurde er verschoben oder gelöscht. Alle aktuellen Termine stehen in der Übersicht.</p></div>';
      return;
    }
    var dokument = new DOMParser().parseFromString(t.langtext || '', 'text/html');
    ziel.innerHTML = aufbauen(t, window.Termine.bildFuer(t), reinigen(dokument.body));
    document.title = t.titel + ', ' + datumText(t);

    var kalender = ziel.querySelector('[data-termin-kalender]');
    if (kalender) kalender.addEventListener('click', function () { speichern(t); });
    var knopf = ziel.querySelector('[data-termin-teilen]');
    if (navigator.share || navigator.clipboard) knopf.addEventListener('click', function () { teilen(knopf, t); });
    else knopf.hidden = true;

    var weitere = alle.filter(function (x) {
      return x.id !== t.id && x.gemeinde.slug === t.gemeinde.slug && x.beginn > new Date() && !x.abgesagt && !window.Termine.istRegelmaessig(x);
    }).slice(0, 4);
    if (!weitere.length) return;
    var liste = huelle.querySelector('[data-termin-weitere-liste]');
    weitere.forEach(function (x) { liste.appendChild(window.Termine.kachel(x)); });
    huelle.querySelector('[data-termin-weitere]').hidden = false;
  }

  window.Fremdtext = { reinigen: reinigen, maskiert: maskiert };

  function start() {
    var huelle = document.querySelector('[data-termin-detail]');
    if (!huelle) return;
    /* Ein Rautenverweis innerhalb der Seite lädt sie nicht neu. */
    window.addEventListener('hashchange', function () { if (nummerAus('', location.hash)) location.reload(); });
    var umweg = umwegAus(location.search);
    if (umweg) { location.replace(umweg); return; }
    var nummer = nummerAus(location.search, location.hash);
    if (!nummer) return;
    if (!/[?&]id=\d+/.test(location.search)) history.replaceState(null, '', location.pathname + '?id=' + nummer);

    /* Fällt die Liste aus, kann der einzelne Abruf den Termin noch liefern. */
    window.ChurchDesk.termine().catch(function () { return null; }).then(function (alle) {
      var gefunden = (alle || []).filter(function (t) { return String(t.id) === nummer; })[0];
      /* Vergangene Termine stehen nicht mehr in der Liste, ihre Links leben aber weiter. */
      var quelle = gefunden ? Promise.resolve(gefunden) : window.ChurchDesk.termin(nummer);
      return quelle.then(function (t) {
        if (!t && !alle) throw new Error('Termin nicht ladbar');
        zeigen(huelle, t, alle || []);
      });
    }).catch(function () {
      huelle.querySelector('[data-termin-inhalt]').innerHTML = '<div class="container-x termin-fehlt">' + window.Termine.fehlerHtml(window.CD_BUERO) + '</div>';
    });
  }

  if (typeof document !== 'undefined') {
    if (document.readyState !== 'loading') start();
    else document.addEventListener('DOMContentLoaded', start);
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { nummerAus: nummerAus, umwegAus: umwegAus, reinigen: reinigen, datumText: datumText, zeitText: zeitText, kalenderdatei: kalenderdatei };
  }
})();

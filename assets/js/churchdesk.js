/* Termine und Beiträge aus ChurchDesk, einmal geholt und geteilt; geprüft gegen Live-Daten am 27.08.2026.
   API: kein Gemeindefilter (Zuordnung in parishes[].id), höchstens 100 Termine je Abruf, kein HTTP-Cache. */
(function () {
  'use strict';

  var BASIS = 'https://api2.churchdesk.com/api/v3.0.0';
  var ORG = window.CD_ORG || 2729;
  var TOKEN = window.CD_TOKEN || '';
  var GEMEINDEN = window.CD_GEMEINDEN || [];
  var KAT_GOTTESDIENST = 71542;
  var WIDGET_KALENDER = 'https://api2.churchdesk.com/collaboration/calendar-view';


  var HALTBAR = 10 * 60 * 1000;   /* zehn Minuten */
  var ZEITLIMIT = 8000;
  /* Teil des Speicherschlüssels: bei geänderter Abruflogik hochzählen, sonst liefert der Sitzungsspeicher den alten Stand. */
  var ABRUF_VERSION = 'v9';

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

  /* Ohne Zeitlimit bliebe bei einer hängenden Verbindung die Lademeldung für immer stehen. */
  function abruf(adresse) {
    var steuerung = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var uhr = setTimeout(function () { if (steuerung) steuerung.abort(); }, ZEITLIMIT);
    var fertig = function () { clearTimeout(uhr); };
    var antwort = fetch(adresse, { headers: { Accept: 'application/json' }, signal: steuerung ? steuerung.signal : undefined })
      .then(function (a) {
        if (!a.ok) throw new Error('ChurchDesk antwortete mit ' + a.status);
        return a.json();
      });
    antwort.then(fertig, fertig);
    return antwort;
  }

  function holen(pfad, parameter) {
    var u = new URL(BASIS + pfad);
    u.searchParams.set('organizationId', ORG);
    u.searchParams.set('partnerToken', TOKEN);
    Object.keys(parameter || {}).forEach(function (k) {
      u.searchParams.set(k, parameter[k]);
    });
    return abruf(u.toString()).then(function (d) { return Array.isArray(d) ? d : (d.items || []); });
  }

  /* Zeit: der einzige Ort, an dem Datum und Uhrzeit zu Text werden; fest auf Berlin, damit jedes Gerät dieselbe Zeit zeigt. */

  var ZONE = 'Europe/Berlin';
  var TAG_KURZ = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  var TAG_LANG = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  var MONAT_KURZ = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sept.', 'Okt.', 'Nov.', 'Dez.'];
  var MONAT_LANG = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  var ZERLEGER = new Intl.DateTimeFormat('en-GB', {
    timeZone: ZONE, hourCycle: 'h23', weekday: 'short',
    year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric'
  });
  var WOCHENTAG_NUMMER = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

  function zeitTeile(d) {
    var roh = {};
    ZERLEGER.formatToParts(d).forEach(function (teil) { roh[teil.type] = teil.value; });
    return {
      jahr: +roh.year, monat: +roh.month - 1, tag: +roh.day,
      stunde: +roh.hour % 24, minute: +roh.minute, wochentag: WOCHENTAG_NUMMER[roh.weekday]
    };
  }

  function zweistellig(n) { return (n < 10 ? '0' : '') + n; }

  function tagSchluessel(d) {
    var z = zeitTeile(d);
    return z.jahr + '-' + zweistellig(z.monat + 1) + '-' + zweistellig(z.tag);
  }

  /* Einzelteile für Stellen mit eigener Anordnung, etwa die große Tageszahl der Karte. */
  function zeitStuecke(d) {
    var z = zeitTeile(d);
    return {
      tag: z.tag, jahr: z.jahr, monatNummer: z.monat,
      wochentagKurz: TAG_KURZ[z.wochentag], wochentagLang: TAG_LANG[z.wochentag],
      monatKurz: MONAT_KURZ[z.monat], monatLang: MONAT_LANG[z.monat]
    };
  }

  function tagKurz(d) {
    var s = zeitStuecke(d);
    return s.wochentagKurz + ', ' + s.tag + '. ' + s.monatKurz;
  }

  function tagLang(d) {
    var s = zeitStuecke(d);
    return s.wochentagLang + ', ' + s.tag + '. ' + s.monatLang + ' ' + s.jahr;
  }

  function monatJahr(d) {
    var s = zeitStuecke(d);
    return s.monatLang + ' ' + s.jahr;
  }

  function tagOhneWochentag(d) {
    var s = zeitStuecke(d);
    return s.tag + '. ' + s.monatLang + ' ' + s.jahr;
  }

  function uhr(d, ohneWort) {
    var z = zeitTeile(d);
    return z.stunde + (z.minute ? '.' + zweistellig(z.minute) : '') + (ohneWort ? '' : ' Uhr');
  }

  /* Mehrtägig ist, was ganztägig über Tage läuft oder länger als 18 Stunden dauert; ein Abend bis nach Mitternacht bleibt ein Tag. */
  function mehrtaegig(t) {
    return !!t.ende && tagSchluessel(t.beginn) !== tagSchluessel(t.ende) &&
      (t.ganztags || t.ende - t.beginn > 18 * 3600 * 1000);
  }

  function terminDatum(t, form) {
    var lang = form === 'lang';
    if (!mehrtaegig(t)) return lang ? tagLang(t.beginn) : tagKurz(t.beginn);
    var a = zeitStuecke(t.beginn), b = zeitStuecke(t.ende);
    var gleichesJahr = a.jahr === b.jahr;
    var von = a.tag + '.' +
      (gleichesJahr && a.monatNummer === b.monatNummer ? '' : ' ' + a.monatLang) +
      (lang && !gleichesJahr ? ' ' + a.jahr : '');
    return von + ' bis ' + b.tag + '. ' + b.monatLang + (lang ? ' ' + b.jahr : '');
  }

  function terminZeit(t, mitEnde) {
    if (t.ganztags) return 'Ganztägig';
    var ende = mitEnde && t.zeigtEnde && t.ende && t.ende > t.beginn && tagSchluessel(t.beginn) === tagSchluessel(t.ende);
    return ende ? uhr(t.beginn, true) + ' bis ' + uhr(t.ende) : uhr(t.beginn);
  }

  var zeit = {
    teile: zeitTeile, stuecke: zeitStuecke, tagSchluessel: tagSchluessel, tagKurz: tagKurz, tagLang: tagLang,
    uhr: uhr, monatJahr: monatJahr, tag: tagOhneWochentag, mehrtaegig: mehrtaegig, datum: terminDatum, zeit: terminZeit
  };

  /* ---------- Termine ---------------------------------------------- */

  /* Genau 100 Treffer heißt Grenze erreicht, es fehlen still Termine: dann teilen. */
  function zeitraumHolen(von, bis, tiefe) {
    return holen('/events', {
      itemsNumber: '100',
      startDate: von.toISOString(),
      endDate: bis.toISOString()
    }).then(function (seite) {
      /* Sechs Halbierungen reichen: so kleine Fenster erreichen nie 100 Termine. */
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

  function maskiert(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (z) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[z];
    });
  }

  var ZEICHEN = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', shy: '' };

  /* Langtext kommt als HTML: ohne Tags und mit aufgelösten Zeichenkürzeln, sonst stünde nach dem Maskieren „&amp;“ da. */
  function klartext(html) {
    return String(html || '').replace(/<[^>]*>/g, ' ').replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, function (ganz, name) {
      if (name.charAt(0) !== '#') return ZEICHEN.hasOwnProperty(name.toLowerCase()) ? ZEICHEN[name.toLowerCase()] : ganz;
      var nummer = /^#x/i.test(name) ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
      return nummer > 0 && nummer <= 0x10FFFF ? String.fromCodePoint(nummer) : '';
    });
  }

  /* Bilder nur verschlüsselt und ohne Zeichen, die ein Attribut beenden könnten. */
  function sichereBildadresse(adresse) {
    var a = String(adresse || '').trim();
    return /^https:\/\/[^\s"'<>\\]+$/.test(a) ? a : '';
  }

  /* Nur eigene Pfade und http(s); Anführungszeichen und spitze Klammern beenden sonst das Attribut. */
  function sicheresZiel(ziel) {
    var z = String(ziel || '').trim();
    return /^(\/(?!\/)|https?:\/\/)[^\s"'<>\\]*$/.test(z) ? z : '';
  }

  function adresseAus(o) {
    if (!o || !o.address) return '';
    return [o.address, [o.zipcode, o.city].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  }

  /* In ChurchDesk tippt fast jeder gerade Anführungszeichen. */
  function anfuehrung(s) { return (s || '').replace(/"([^"]+)"/g, '„$1“'); }

  function terminAufbereiten(roh) {
    var orte = roh.parishes || [];
    var gemeinde = null;
    for (var i = 0; i < orte.length && !gemeinde; i++) {
      gemeinde = gemeindeZuId(orte[i].id);
    }
    var kategorien = (roh.categories || []).map(function (k) { return k.id; });
    var bild = sichereBildadresse(roh.image && roh.image['span4_16-9']);
    var nachweis = roh.image && roh.image.copyright;
    if (nachweis === 'null') nachweis = '';

    var absage = ABSAGE.exec(roh.title || '');
    var ausgebucht = hatMarke(roh.summary, 'ausgebucht');

    return {
      id: roh.id,
      titel: anfuehrung(absage ? roh.title.slice(absage[0].length) : roh.title),
      beginn: roh.startDate ? new Date(roh.startDate) : null,
      ende: roh.endDate ? new Date(roh.endDate) : null,
      ganztags: !!roh.allDay,
      zeigtEnde: roh.showEndtime === true || roh.hideEndTime === false,
      abgesagt: !!roh.cancelledAt || !!absage,
      ausgebucht: ausgebucht,
      geaendert: hatMarke(roh.summary, 'geändert') || hatMarke(roh.summary, 'geaendert'),
      anmeldung: anmeldungAusText(roh.summary),
      adresse: adresseAus(roh.locationObj),
      preis: roh.price ? String(roh.price).trim() : '',
      langtext: ohneMarkerAbsaetze(roh.description),
      ort: roh.locationName || roh.location || (orte[0] && orte[0].title) || '',
      gemeinde: gemeinde,
      istGottesdienst: kategorien.indexOf(gemeinde && gemeinde.gottesdienstKategorie || KAT_GOTTESDIENST) !== -1,
      kategorien: (roh.categories || []).map(function (k) { return k.name || k.title; }),
      kategorieNummern: kategorien,
      bild: bild ? bild.replace('span4_16-9', 'span12_16-9') : '',
      bildName: (roh.image && typeof roh.image.title === 'string' && roh.image.title) || '',
      bildNachweis: nachweis || '',
      /* Eine PERSONEN:-Zeile der Redaktion geht vor, weil sie ausdrücklich für die Website gedacht ist. */
      personen: (function () {
        var m = (roh.summary || '').match(/PERSONEN:\s*([^<\n]+)/i);
        if (m) return m[1].trim();
        return (roh.contributor || '').trim();
      })(),
      beschreibung: ohneMarker(roh.summary),
      highlight: hatMarke(roh.summary, 'highlight'),
      slider: hatMarke(roh.summary, 'highlight') || hatMarke(roh.summary, 'slider'),
      sliderMarke: hatMarke(roh.summary, 'slider'),
      link: zielAusText(roh.summary)
    };
  }

  /* So schreibt die Redaktion Absagen in den Titel; das Vorwort wird zur Marke und fällt aus dem Titel. */
  var ABSAGE = /^\s*(abgesagt|fällt aus|entfällt)\s*:\s*/i;

  /* Anmeldung nur über verschlüsselte Adresse, Mail oder Telefon; alles andere könnte Skript sein. */
  function anmeldungAusText(text) {
    var m = (text || '').match(/ANMELDUNG:\s*([^<\s]+)/i);
    var z = m ? m[1] : '';
    if (/["'<>\\]/.test(z)) return '';
    if (/^https:\/\/\S+$/.test(z) || /^mailto:[^@:]+@[^@:]+$/i.test(z) || /^tel:\+?[0-9]+$/i.test(z)) return z;
    return /^[^@:\/]+@[^@:\/]+\.[a-z]{2,}$/i.test(z) ? 'mailto:' + z : '';
  }

  /* Die Marken eines Termins in fester Folge; eine Absage macht die übrigen gegenstandslos. */
  function marken(t) {
    if (t.abgesagt) return ['Fällt aus'];
    var liste = [];
    if (t.geaendert) liste.push('Geändert');
    if (t.ausgebucht) liste.push('Ausgebucht');
    else if (t.anmeldung) liste.push('Mit Anmeldung');
    return liste;
  }

  /* Eine URL:-Zeile führt die Folie im Kopf auf eine eigene Seite statt in die Terminliste. */
  function zielAusText(text) {
    var m = (text || '').match(/URL:\s*([^<\s]+)/i);
    return m ? sicheresZiel(m[1]) : '';
  }

  function hatMarke(text, marke) {
    return kategorienAusText(text).some(function (k) { return k.toLowerCase() === marke; });
  }

  var VORLAUF = 42 * 24 * 3600 * 1000;
  var HOECHSTENS_VORN = 3;

  /* Ein Highlight wirbt erst sechs Wochen vorher, sonst stünde ein Sommerfest schon im Januar vorn. */
  function imVorlauf(t, jetzt) {
    return !!t.highlight && !t.abgesagt && t.beginn - (jetzt || new Date()) <= VORLAUF;
  }

  /* Höchstens drei Highlights stehen vorn, untereinander und dahinter bleibt die Zeitfolge. */
  function nachVorrang(liste, jetzt) {
    var vorn = liste.filter(function (t) { return imVorlauf(t, jetzt); }).slice(0, HOECHSTENS_VORN);
    return vorn.concat(liste.filter(function (t) { return vorn.indexOf(t) === -1; }));
  }

  /* Ausgewählte Termine nach ihrer Nummer aus ChurchDesk; die Zeitfolge der Liste bleibt. */
  function nachNummern(liste, nummern) {
    var gesucht = String(nummern || '').split(/[^0-9]+/).filter(Boolean);
    if (!gesucht.length) return liste;
    return liste.filter(function (t) { return gesucht.indexOf(String(t.id)) !== -1; });
  }

  /* Gemeinden in einer anderen ChurchDesk-Organisation haben keinen
     Partner-Token; sie kommen über den öffentlichen Kalender der Widgets. */
  function orgVon(g) { return g.churchdeskOrg || ORG; }

  function widgetZuRoh(e) {
    var ort = String(e.locationName || '').split('|');
    return {
      id: e.id,
      title: e.title,
      startDate: e.startDate,
      endDate: e.endDate,
      allDay: e.allDay,
      locationName: ort[ort.length - 1].trim(),
      parishes: (e.churches || []).map(function (c) { return { id: c.id, title: c.name }; }),
      categories: (e.eventCategories || []).map(function (k) { return { id: k.id, name: k.title }; }),
      image: typeof e.image === 'string' && e.image ? { 'span4_16-9': e.image } : null,
      contributor: e.contributor,
      summary: e.summary || '',
      description: e.description || '',
      cancelledAt: e.cancelledAt,
      showEndtime: e.showEndtime,
      locationObj: e.locationObj,
      price: e.price
    };
  }

  function widgetHolen(org, offset, bisher) {
    var u = new URL(WIDGET_KALENDER);
    u.searchParams.set('limit', '100');
    u.searchParams.set('offset', String(offset));
    u.searchParams.set('imageFormat', 'span4 16-9');
    u.searchParams.set('filters[0][organizationId]', String(org));
    return abruf(u.toString())
      .then(function (d) {
        var items = (d.items || []).map(widgetZuRoh);
        var alle = bisher.concat(items);
        if (items.length === 100 && alle.length < (d.totalCount || 0) && offset < 1000) {
          return widgetHolen(org, offset + 100, alle);
        }
        return alle;
      });
  }

  function partnerTermine() {
    var start = new Date(Date.now() - 2 * 3600 * 1000);
    var fenster = [];
    for (var m = 0; m < 7; m++) {
      var a = new Date(start.getTime());
      a.setMonth(a.getMonth() + m);
      var b = new Date(start.getTime());
      b.setMonth(b.getMonth() + m + 1);
      fenster.push([a, b]);
    }
    return Promise.all(fenster.map(function (f) { return einzeln(zeitraumHolen(f[0], f[1], 0)); }))
      .then(function (teile) {
        return {
          termine: [].concat.apply([], teile.map(function (t) { return t.termine; })),
          fehler: teile.reduce(function (n, t) { return n + t.fehler; }, 0)
        };
      });
  }

  /* Jeder Abruf für sich: scheitert einer, bleiben die Termine der anderen. */
  function einzeln(anfrage) {
    return anfrage.then(function (liste) { return { termine: liste, fehler: 0 }; }, function (fehler) {
      console.warn('[ChurchDesk] Ein Teil der Termine fehlt:', fehler);
      return { termine: [], fehler: 1 };
    });
  }

  /* Alle Termine der nächsten Monate — einmal geholt, überall verwendet. */
  function termine() {
    if (laufend) return laufend;

    var zwischen = ausSpeicher('cd-termine-' + ABRUF_VERSION);
    if (zwischen) {
      var gemerkt = zwischen.map(function (t) {
        t.beginn = t.beginn ? new Date(t.beginn) : null;
        t.ende = t.ende ? new Date(t.ende) : null;
        return t;
      });
      gemerkt.teilweise = false;
      laufend = Promise.resolve(gemerkt);
      return laufend;
    }

    /* West über den Partner-Token in Monatsfenstern (höchstens 100 je Abruf),
       andere Organisationen über den Widget-Kalender. */
    var quellen = [];
    var orgs = {};
    GEMEINDEN.forEach(function (g) { orgs[orgVon(g)] = true; });
    Object.keys(orgs).forEach(function (org) {
      quellen.push(Number(org) === ORG && TOKEN ? partnerTermine() : einzeln(widgetHolen(org, 0, [])));
    });

    laufend = Promise.all(quellen)
      .then(function (teile) {
        var gesehen = {}, rohdaten = [], fehler = 0;
        teile.forEach(function (teil) {
          fehler += teil.fehler;
          teil.termine.forEach(function (e) {
            if (!gesehen[e.id]) { gesehen[e.id] = true; rohdaten.push(e); }
          });
        });
        /* Ein Fehler ist kein leerer Kalender: ohne jede Antwort gibt es keine Liste. */
        if (fehler && !rohdaten.length) throw new Error('Die Termine konnten nicht geladen werden');
        var alle = rohdaten
          .map(terminAufbereiten)
          .filter(function (t) { return t.beginn && t.gemeinde; })   /* ruhende Gemeinden fallen hier heraus */
          .sort(function (a, b) { return a.beginn - b.beginn; });
        alle.teilweise = fehler > 0;
        /* Nur Vollständiges merken, sonst hielte sich eine Lücke zehn Minuten. */
        if (!fehler && alle.length) inSpeicher('cd-termine-' + ABRUF_VERSION, alle);
        return alle;
      });
    /* Nach einem Fehler darf der nächste Aufruf neu holen. */
    laufend.catch(function () { laufend = null; });

    return laufend;
  }


  /* Ein einzelner Termin, auch ein vergangener; ohne Token (fremde Organisation) bleibt nur die Liste.
     Eine unbekannte Nummer beantwortet ChurchDesk mit einem leeren Objekt, nicht mit einem Fehler. */
  function termin(nummer) {
    if (!TOKEN) return Promise.resolve(null);
    var u = BASIS + '/events/' + encodeURIComponent(nummer) + '?organizationId=' + ORG + '&partnerToken=' + encodeURIComponent(TOKEN);
    return abruf(u).then(function (roh) {
      var t = roh && roh.id ? terminAufbereiten(roh) : null;
      return t && t.beginn && t.gemeinde ? t : null;
    });
  }


  /* ---------- Beiträge ----------
     Je Abruf höchstens 50 Beiträge, egal was limit sagt; weiter geht es über offset. */

  var laufendBlogs = null;

  /* Marker stehen als <p> oder als Text mit Umbruch; beides abräumen, sonst stehen sie auf der Karte. */
  var MARKER = 'KAT|PASTOR|BIBELTEXT|PERSONEN|URL|EMBED|TRAEGER|ORT|ANMELDUNG|BIS';

  function ohneMarker(roh) {
    return (roh || '')
      .replace(new RegExp('<p>\\s*(' + MARKER + '):[^<]*<\\/p>', 'gi'), '')
      .replace(new RegExp('^\\s*(' + MARKER + '):[^\\n<]*', 'gim'), '')
      .replace(/<\/?(strong|em|b|i|u|span|a)\b[^>]*>/gi, '')
      .replace(/<[^>]*>/g, ' ')
      .replace(new RegExp('(^|\\s)(' + MARKER + '):[^\\n]*', 'gi'), '$1')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /* Im Langtext bleiben die Absätze stehen, nur Zeilen mit Marker fallen weg. */
  function ohneMarkerAbsaetze(roh) {
    return (roh || '').replace(new RegExp('<p>\\s*(' + MARKER + '):[^<]*<\\/p>', 'gi'), '');
  }

  /* Rubrik als KAT:-Zeile, weil ChurchDesk nur eine Kategorie je Beitrag erlaubt und der Ort sie belegt. */
  function kategorienAusText(text) {
    if (!text) return [];
    var i = text.indexOf('KAT:');
    if (i === -1) return [];
    var rest = text.slice(i + 4);
    ['</p>', 'URL:', 'EMBED:', 'ANMELDUNG:', 'BIS:', '\n'].forEach(function (ende) {
      var j = rest.indexOf(ende);
      if (j !== -1) rest = rest.slice(0, j);
    });
    return rest.replace(/<[^>]*>/g, '')
               .replace(/\u00a0/g, ' ')
               .split(',')
               .map(function (k) { return k.trim(); })
               .filter(Boolean);
  }

  /* BIS: 10.1.2027 gilt bis Tagesende vor Ort; mit dem Ablaufdatum von ChurchDesk liefert die API den Beitrag gar nicht mehr. */
  function bisAusText(text) {
    var m = /(?:^|[\s>])BIS:(?:\s|&nbsp;)*(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/.exec(text || '');
    if (!m) return null;
    var tag = +m[1], monat = +m[2] - 1, jahr = +m[3];
    var mittag = new Date(Date.UTC(jahr, monat, tag, 12));
    if (mittag.getUTCDate() !== tag || mittag.getUTCMonth() !== monat) return null;
    var ende = new Date(Date.UTC(jahr, monat, tag, 22));
    return tagSchluessel(ende) === tagSchluessel(mittag) ? new Date(ende.getTime() + 3600 * 1000) : ende;
  }

  function beitragAufbereiten(roh) {
    var text = roh.summary || '';
    var bild = sichereBildadresse(roh.image && roh.image['span4_16-9']);
    var nachweis = roh.image && roh.image.copyright;
    if (nachweis === 'null') nachweis = '';

    var ort = (roh.category && (roh.category.name || roh.category.title)) || '';
    var gemeinde = null;
    for (var i = 0; i < GEMEINDEN.length; i++) {
      if (GEMEINDEN[i].name === ort) { gemeinde = GEMEINDEN[i]; break; }
    }

    return {
      id: roh.id,
      titel: anfuehrung(roh.title),
      langtext: ohneMarkerAbsaetze(roh.body),
      ablauf: bisAusText(text) || (roh.scheduleUnpublish ? new Date(roh.scheduleUnpublish) : null),
      link: zielAusText(text),
      formular: (/EMBED:\s*(https:\/\/forms\.churchdesk\.com\/[^<\s]+)/i.exec(text) || [])[1] || '',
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

  function beitragsseiten(offset, bisher) {
    return abruf('https://api.churchdesk.com/v3.0.0/blogs?organizationId=' + ORG +
                 '&partnerToken=' + encodeURIComponent(TOKEN) + '&limit=50&offset=' + offset)
      .then(function (d) {
        var seite = Array.isArray(d) ? d : (d.items || []);
        var alle = bisher.concat(seite);
        return seite.length === 50 && offset < 1000 ? beitragsseiten(offset + 50, alle) : alle;
      });
  }

  function beitraege() {
    if (laufendBlogs) return laufendBlogs;

    var zwischen = ausSpeicher('cd-beitraege-' + ABRUF_VERSION);
    if (zwischen) {
      laufendBlogs = Promise.resolve(zwischen.map(function (b) {
        b.datum = b.datum ? new Date(b.datum) : null;
        b.ablauf = b.ablauf ? new Date(b.ablauf) : null;
        return b;
      }));
      return laufendBlogs;
    }

    if (!TOKEN) return (laufendBlogs = Promise.resolve([]));

    laufendBlogs = beitragsseiten(0, [])
      .then(function (roh) {
        var alle = roh
          .map(beitragAufbereiten)
          .filter(function (b) { return b.datum; })
          .sort(function (a, b) { return b.datum - a.datum; });
        if (alle.length) inSpeicher('cd-beitraege-' + ABRUF_VERSION, alle);
        return alle;
      })
      .catch(function (fehler) {
        console.warn('[ChurchDesk] Beiträge konnten nicht geladen werden:', fehler);
        laufendBlogs = null;
        throw new Error('Beiträge nicht erreichbar');
      });

    return laufendBlogs;
  }

  window.ChurchDesk = { zeit: zeit, maskiert: maskiert, klartext: klartext, termine: termine, termin: termin, beitraege: beitraege, gemeindeZuId: gemeindeZuId, marken: marken, imVorlauf: imVorlauf, nachVorrang: nachVorrang, nachNummern: nachNummern };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { zeit: zeit, maskiert: maskiert, klartext: klartext, sichereBildadresse: sichereBildadresse, sicheresZiel: sicheresZiel, widgetZuRoh: widgetZuRoh, terminAufbereiten: terminAufbereiten, beitragAufbereiten: beitragAufbereiten, marken: marken, imVorlauf: imVorlauf, nachVorrang: nachVorrang, nachNummern: nachNummern };
  }
})();

/* Blogbeiträge aus ChurchDesk (KAT: Blog) zwischen den Beiträgen des Repos und als eigene Seite: /aktuelles/?id=NUMMER. */
(function () {
  'use strict';

  /* Erscheint nur, was als Blog markiert, keine Meldung, schon fällig, nicht abgelaufen und einer aktiven Gemeinde zugeordnet ist. */
  function auswaehlen(alle, vorhanden, jetzt) {
    return alle.filter(function (b) {
      return b.gemeinde && b.datum && b.datum <= jetzt && !(b.ablauf && b.ablauf <= jetzt) &&
        b.kategorien.some(function (k) { return k.toLowerCase() === 'blog'; }) &&
        !b.kategorien.some(function (k) { return k.toLowerCase() === 'meldung'; }) &&
        vorhanden.indexOf(String(b.id)) === -1;
    });
  }

  function kuerzen(text, laenge) {
    if (text.length <= laenge) return text;
    var stueck = text.slice(0, laenge);
    return stueck.slice(0, Math.max(stueck.lastIndexOf(' '), 60)) + ' …';
  }

  function karte(b) {
    var m = window.Fremdtext.maskiert;
    var a = document.createElement('a');
    a.className = 'gesch-karte';
    a.href = '/aktuelles/?id=' + b.id;
    a.dataset.gem = b.gemeinde.slug;
    a.dataset.datum = b.datum.toISOString();
    a.style.setProperty('--c-gesch', b.gemeinde.farbe);
    a.innerHTML = '<div class="gesch-karte-bild">' + (b.bild ? '<img src="' + m(b.bild) + '" alt="" loading="lazy" decoding="async">' : '') + '</div>' +
      '<div class="gesch-karte-text"><h3 class="gesch-karte-titel">' + m(b.titel) + '</h3>' +
      (b.anriss ? '<p class="gesch-karte-anriss">' + m(kuerzen(b.anriss, 150)) + '</p>' : '') + '</div>';
    return a;
  }

  /* Neue Karten zwischen die gebauten einsortieren, neueste zuerst. */
  function einfuegen(raster, beitraege) {
    beitraege.forEach(function (b) {
      var neu = karte(b);
      var danach = [].filter.call(raster.children, function (k) { return k.dataset.datum && new Date(k.dataset.datum) < b.datum; })[0];
      raster.insertBefore(neu, danach || null);
    });
    var hoechstens = parseInt(raster.dataset.hoechstens, 10);
    if (hoechstens) while (raster.children.length > hoechstens) raster.removeChild(raster.lastElementChild);
  }

  function filterEinrichten() {
    var gruppe = document.querySelector('[data-gesch-filter]');
    if (!gruppe) return;
    var karten = function () { return [].slice.call(document.querySelectorAll('.gesch-raster .gesch-karte')); };
    var belegt = 0;
    gruppe.querySelectorAll('button[data-gesch]').forEach(function (k) {
      var slug = k.dataset.gesch;
      k.hidden = !!slug && !karten().some(function (x) { return x.dataset.gem === slug; });
      if (slug && !k.hidden) belegt++;
      k.onclick = function () {
        gruppe.querySelectorAll('.pill').forEach(function (p) { p.classList.toggle('active', p === k); });
        karten().forEach(function (x) { x.hidden = !!slug && !!x.dataset.gem && x.dataset.gem !== slug; });
      };
    });
    gruppe.hidden = belegt < 2;
  }

  /* Der Langtext kommt als fertiger Baum herein, damit die Seite auch ohne Browser prüfbar bleibt. */
  function seite(b, baum, datumszeile) {
    var m = window.Fremdtext.maskiert;
    var knopf = function (ziel, text) { return ziel ? '<p><a class="btn" href="' + m(ziel) + '">' + text + '</a></p>' : ''; };
    return '<section class="m-hero" style="--c-this: ' + m(b.gemeinde.farbe) + '"><div class="container-x m-hero-grid"><div>' +
        '<h1 class="m-title">' + m(b.titel) + '</h1>' +
        (b.anriss ? '<p class="m-sub">' + m(b.anriss) + '</p>' : '') + '</div>' +
        (b.bild ? '<figure class="m-hero-foto"><img src="' + m(b.bild) + '" alt="" fetchpriority="high" decoding="async">' +
          (b.bildNachweis ? '<figcaption class="bildnachweis">Foto: ' + m(b.bildNachweis) + '</figcaption>' : '') + '</figure>' : '') +
      '</div></section>' +
      '<div class="container-x gesch-text seite-body">' + window.Fremdtext.reinigen(baum) + knopf(b.link, 'Mehr dazu') + knopf(b.formular, 'Zum Formular') + '</div>' +
      '<div class="container-x gesch-autor">' + m(datumszeile || window.ChurchDesk.zeit.monatJahr(b.datum)) + '</div>';
  }

  function baumAus(html) {
    return new DOMParser().parseFromString(html || '', 'text/html').body;
  }

  var FEHLT = '<div class="container-x termin-fehlt"><h1 class="week-title">Diesen Beitrag finden wir nicht</h1>' +
    '<p>Vielleicht ist er schon älter oder wurde zurückgezogen. Alles Neue steht in der Übersicht.</p></div>';

  /* Gescheiterter Abruf ist etwas anderes als eine zurückgezogene Geschichte. */
  function fehlerSeite(text) {
    return '<div class="container-x termin-fehlt">' + window.Termine.fehlerHtml(window.CD_BUERO, text) + '</div>';
  }

  function start() {
    filterEinrichten();
    var raster = document.querySelectorAll('[data-geschichten]');
    if (!raster.length || !window.ChurchDesk) return;
    var m = /[?&]id=(\d+)(?:&|$)/.exec(location.search);
    var ziel = m && document.querySelector('[data-geschichte-inhalt]');

    window.ChurchDesk.beitraege().then(function (alle) {
      var jetzt = new Date();
      if (ziel) {
        var fest = document.querySelector('[data-blog="' + m[1] + '"]');
        if (fest) { location.replace(fest.getAttribute('href')); return; }
        var b = auswaehlen(alle, [], jetzt).filter(function (x) { return String(x.id) === m[1]; })[0];
        var meldung = b ? null : window.Meldungen.finden(alle, m[1], jetzt);
        if (b || meldung) document.title = (b || meldung).titel;
        ziel.innerHTML = b ? seite(b, baumAus(b.langtext)) : meldung ? window.Meldungen.einzelHtml(meldung, jetzt, baumAus(meldung.langtext)) : FEHLT;
        document.dispatchEvent(new CustomEvent('seite:bereit'));
        return;
      }
      raster.forEach(function (r) { einfuegen(r, auswaehlen(alle, JSON.parse(r.dataset.geschichten), jetzt)); });
      filterEinrichten();
      if (typeof window.gemeindewahlAnwenden === 'function') window.gemeindewahlAnwenden();
    }).catch(function () {
      /* Die Übersicht trägt ihre eigenen Geschichten; nur die einzelne Seite steht sonst leer da. */
      if (ziel) document.dispatchEvent(new CustomEvent('seite:fehler'));
      if (ziel) ziel.innerHTML = fehlerSeite('Der Beitrag lässt sich gerade nicht laden.');
    });
  }

  if (typeof window !== 'undefined') window.Geschichten = { seite: seite, baumAus: baumAus, fehlerSeite: fehlerSeite };
  if (typeof document !== 'undefined') {
    if (document.readyState !== 'loading') start();
    else document.addEventListener('DOMContentLoaded', start);
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { auswaehlen: auswaehlen, kuerzen: kuerzen, seite: seite, fehlerSeite: fehlerSeite };
})();

/* Blogbeiträge aus ChurchDesk (KAT: Blog) zwischen den Geschichten des Repos und als eigene Seite: /geschichten/?id=NUMMER. */
(function () {
  'use strict';

  var MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

  /* Erscheint nur, was als Blog markiert, schon fällig, nicht abgelaufen und einer aktiven Gemeinde zugeordnet ist. */
  function auswaehlen(alle, vorhanden, jetzt) {
    return alle.filter(function (b) {
      return b.gemeinde && b.datum && b.datum <= jetzt && !(b.ablauf && b.ablauf <= jetzt) &&
        b.kategorien.some(function (k) { return k.toLowerCase() === 'blog'; }) &&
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
    a.href = '/geschichten/?id=' + b.id;
    a.dataset.gem = b.gemeinde.slug;
    a.dataset.datum = b.datum.toISOString();
    a.style.setProperty('--c-gesch', b.gemeinde.farbe);
    a.innerHTML = '<div class="gesch-karte-bild">' + (b.bild ? '<img src="' + m(b.bild) + '" alt="" loading="lazy" decoding="async">' : '') + '</div>' +
      '<div class="gesch-karte-text"><div class="gesch-karte-label">Aus ' + m(b.gemeinde.name) + '</div>' +
      '<h3 class="gesch-karte-titel">' + m(b.titel) + '</h3>' +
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

  function seite(b) {
    var m = window.Fremdtext.maskiert;
    var dokument = new DOMParser().parseFromString(b.langtext || '', 'text/html');
    var knopf = function (ziel, text) { return ziel ? '<p><a class="btn" href="' + m(ziel) + '">' + text + '</a></p>' : ''; };
    return '<section class="m-hero" style="--c-this: ' + m(b.gemeinde.farbe) + '"><div class="container-x m-hero-grid"><div>' +
        '<div class="m-overline">Aus ' + m(b.gemeinde.name) + '</div><h1 class="m-title">' + m(b.titel) + '</h1>' +
        (b.anriss ? '<p class="m-sub">' + m(b.anriss) + '</p>' : '') + '</div>' +
        (b.bild ? '<figure class="m-hero-foto"><img src="' + m(b.bild) + '" alt="" fetchpriority="high" decoding="async">' +
          (b.bildNachweis ? '<figcaption class="bildnachweis">Foto: ' + m(b.bildNachweis) + '</figcaption>' : '') + '</figure>' : '') +
      '</div></section>' +
      '<div class="container-x gesch-text seite-body">' + window.Fremdtext.reinigen(dokument.body) + knopf(b.link, 'Mehr dazu') + knopf(b.formular, 'Zum Formular') + '</div>' +
      '<div class="container-x gesch-autor">' + MONATE[b.datum.getMonth()] + ' ' + b.datum.getFullYear() + '</div>';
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
        if (b) document.title = b.titel;
        ziel.innerHTML = b ? seite(b)
          : '<div class="container-x termin-fehlt"><h1 class="week-title">Diese Geschichte finden wir nicht</h1><p>Vielleicht wurde sie zurückgezogen. Alle anderen stehen in der Übersicht.</p></div>';
        return;
      }
      raster.forEach(function (r) { einfuegen(r, auswaehlen(alle, JSON.parse(r.dataset.geschichten), jetzt)); });
      filterEinrichten();
      if (typeof window.gemeindewahlAnwenden === 'function') window.gemeindewahlAnwenden();
    });
  }

  if (typeof document !== 'undefined') {
    if (document.readyState !== 'loading') start();
    else document.addEventListener('DOMContentLoaded', start);
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { auswaehlen: auswaehlen, kuerzen: kuerzen };
})();

/* Mobile Navigation aus der Kopfleiste gebaut: eigenes Markup wäre eine zweite Quelle. */
(function () {
  'use strict';

  /* Sagt dem Stylesheet, dass JavaScript läuft — siehe head.html. */
  document.documentElement.className =
    document.documentElement.className.replace(/\bkein-js\b/, '').trim();

  function bauen() {
    var kopfleiste = document.querySelector('.nav-links');
    var burger = document.querySelector('.nav-burger');
    if (!kopfleiste || !burger || document.querySelector('.mobile-nav')) return;

    var overlay = document.createElement('aside');
    overlay.className = 'mobile-nav';
    overlay.setAttribute('aria-hidden', 'true');

    var kopf = document.createElement('div');
    kopf.className = 'mobile-nav-header';

    /* Nur "Kirchspiel West": beide vollen Namen sind breiter als ein Telefon. */
    var logo = document.createElement('a');
    logo.className = 'mobile-nav-logo';
    logo.href = '/';
    logo.innerHTML = 'Kirchspiel <span>West</span>';

    var schliessen = document.createElement('button');
    schliessen.type = 'button';
    schliessen.className = 'mobile-nav-close';
    schliessen.setAttribute('aria-label', 'Menü schließen');

    kopf.appendChild(logo);
    kopf.appendChild(schliessen);

    var koerper = document.createElement('div');
    koerper.className = 'mobile-nav-body';

    overlay.appendChild(kopf);
    overlay.appendChild(koerper);
    document.body.appendChild(overlay);

    /* --- Einträge übernehmen ------------------------------------- */

    function untermenueFuellen(ziel, menue) {
      [].slice.call(menue.children).forEach(function (knoten) {
        /* Die Überschrift wiederholt nur den Menüpunkt darüber. */
        if (knoten.classList.contains('nav-dropdown-menu-title')) return;

        if (knoten.classList.contains('nav-dropdown-menu-group')) {
          var g = document.createElement('div');
          g.className = 'mobile-nav-sub-group';
          g.textContent = knoten.textContent.trim();
          ziel.appendChild(g);
          return;
        }

        /* Auf dem Telefon keine Spalten: Mega-Menü einebnen, Gruppenüberschriften bleiben. */
        if (knoten.classList.contains('dd-col')) {
          untermenueFuellen(ziel, knoten);
          return;
        }

        if (knoten.tagName === 'A') ziel.appendChild(knoten.cloneNode(true));
      });
    }

    [].slice.call(kopfleiste.children).forEach(function (kind) {
      /* Der Gottesdienst-Knopf ist schmal ohnehin ausgeblendet. */
      if (kind.classList.contains('nav-live')) return;

      var eintrag = document.createElement('div');
      eintrag.className = 'mobile-nav-item';

      if (kind.classList.contains('nav-dropdown')) {
        var oben = kind.querySelector(':scope > a');
        var menue = kind.querySelector(':scope > .nav-dropdown-menu');

        var schalter = document.createElement('button');
        schalter.type = 'button';
        schalter.className = 'mobile-nav-toggle';
        schalter.setAttribute('aria-expanded', 'false');
        schalter.innerHTML =
          '<span>' + (oben ? oben.textContent.trim() : '') + '</span>' +
          '<svg class="mobile-nav-toggle-icon" viewBox="0 0 24 24" fill="none" ' +
          'stroke="currentColor" stroke-width="2" aria-hidden="true">' +
          '<path d="M6 9l6 6 6-6"/></svg>';
        eintrag.appendChild(schalter);

        var unter = document.createElement('div');
        unter.className = 'mobile-nav-sub';
        var innen = document.createElement('div');
        innen.className = 'mobile-nav-sub-inner';
        unter.appendChild(innen);
        eintrag.appendChild(unter);

        if (menue) untermenueFuellen(innen, menue);

        /* Der Menüpunkt klappt nur auf; die Übersichtsseite braucht einen eigenen Eintrag, aber nur einen. */
        var hatUebersicht = false;
        [].slice.call(innen.querySelectorAll('a')).forEach(function (a) {
          if (oben && a.getAttribute('href') === oben.getAttribute('href')) hatUebersicht = true;
        });
        if (oben && !hatUebersicht) {
          var uebersicht = oben.cloneNode(true);
          uebersicht.innerHTML = '<span class="dd-main">Übersicht</span>' +
            '<span class="dd-sub">' + oben.textContent.trim() + '</span>';
          innen.insertBefore(uebersicht, innen.firstChild);
        }

        schalter.addEventListener('click', function () {
          var offen = eintrag.classList.contains('open');
          [].slice.call(koerper.querySelectorAll('.mobile-nav-item.open'))
            .forEach(function (i) {
              i.classList.remove('open');
              var s = i.querySelector('.mobile-nav-toggle');
              if (s) s.setAttribute('aria-expanded', 'false');
            });
          if (!offen) {
            eintrag.classList.add('open');
            schalter.setAttribute('aria-expanded', 'true');
          }
        });

      } else if (kind.tagName === 'A') {
        eintrag.appendChild(kind.cloneNode(true));
      } else {
        return;
      }

      koerper.appendChild(eintrag);
    });

    /* --- Öffnen und Schließen ------------------------------------ */

    function setzen(offen) {
      overlay.classList.toggle('open', offen);
      burger.classList.toggle('open', offen);
      document.body.classList.toggle('nav-open', offen);
      overlay.setAttribute('aria-hidden', offen ? 'false' : 'true');
      burger.setAttribute('aria-expanded', offen ? 'true' : 'false');
      burger.setAttribute('aria-label', offen ? 'Menü schließen' : 'Menü öffnen');
    }

    burger.addEventListener('click', function (e) {
      e.preventDefault();
      setzen(!overlay.classList.contains('open'));
    });

    schliessen.addEventListener('click', function () { setzen(false); });

    /* Sonst bliebe das Menü offen, wenn nur ein Anker angesprungen wird. */
    overlay.addEventListener('click', function (e) {
      if (e.target.closest('a')) setzen(false);
    });

    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && overlay.classList.contains('open')) setzen(false);
    });

    /* Offen, aber unsichtbar schluckte es jeden Klick; die Breite dafür steht nur im CSS. */
    window.addEventListener('resize', function () {
      if (overlay.classList.contains('open') && getComputedStyle(burger).display === 'none') setzen(false);
    });
  }

  if (document.readyState !== 'loading') bauen();
  else document.addEventListener('DOMContentLoaded', bauen);
})();

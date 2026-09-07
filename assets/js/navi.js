/* Mobile Navigation.
 *
 * Baut aus der vorhandenen Kopfleiste (.nav-links) ein Vollbild-Menü und
 * hängt es an <body>. Das CSS dafür steht seit Beginn in
 * sektion-navigation.css — nur der Bau fehlte, weshalb der Burger auf
 * jedem Telefon ins Leere klickte.
 *
 * Warum aus dem DOM gebaut und nicht in Hugo geschrieben: Die Einträge
 * der Kopfleiste entstehen aus Gemeinden, Angeboten und Lebensfesten.
 * Ein zweiter Satz Markup wäre eine zweite Quelle, die beim nächsten
 * neuen Menüpunkt zurückbleibt.
 */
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

    /* Im Menü steht nur "Kirchspiel West" statt beider Gemeindenamen:
       Die zwei vollen Namen sind auf einem Telefon breiter als das
       Gerät. */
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
        /* Die Überschrift des Aufklappmenüs wiederholt nur den
           Menüpunkt darüber. */
        if (knoten.classList.contains('nav-dropdown-menu-title')) return;

        if (knoten.classList.contains('nav-dropdown-menu-group')) {
          var g = document.createElement('div');
          g.className = 'mobile-nav-sub-group';
          g.textContent = knoten.textContent.trim();
          ziel.appendChild(g);
          return;
        }

        /* Das Mega-Menü steht in Spalten (.dd-col). Auf dem Telefon
           gibt es keine Spalten — der Inhalt wird eingeebnet, die
           Gruppenüberschriften bleiben. */
        if (knoten.classList.contains('dd-col')) {
          untermenueFuellen(ziel, knoten);
          return;
        }

        if (knoten.tagName === 'A') ziel.appendChild(knoten.cloneNode(true));
      });
    }

    [].slice.call(kopfleiste.children).forEach(function (kind) {
      /* Der Knopf mit dem nächsten Gottesdienst gehört nicht ins Menü —
         er wird auf schmalen Geräten ohnehin ausgeblendet. */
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

        /* Die Übersichtsseite selbst muss erreichbar bleiben: Der
           Menüpunkt darüber klappt nur auf. Das Mega-Menü bringt schon
           einen solchen Eintrag mit — dann keinen zweiten anlegen. */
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

    /* Ein Klick auf einen Link schließt das Menü — sonst bliebe es auf
       der neuen Seite offen, wenn nur ein Anker angesprungen wird. */
    overlay.addEventListener('click', function (e) {
      if (e.target.closest('a')) setzen(false);
    });

    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && overlay.classList.contains('open')) setzen(false);
    });

    /* Wird das Fenster breit genug für die normale Kopfleiste, muss das
       Menü weg — sonst bliebe eine unsichtbare Fläche über der Seite
       liegen, die jeden Klick schluckt. Genau das passiert beim Drehen
       eines Telefons ins Querformat. */
    window.addEventListener('resize', function () {
      if (window.innerWidth >= 1024 && overlay.classList.contains('open')) setzen(false);
    });
  }

  if (document.readyState !== 'loading') bauen();
  else document.addEventListener('DOMContentLoaded', bauen);
})();

/* Mobile Navigation aus der Kopfleiste gebaut: eigenes Markup wäre eine zweite Quelle. */
(function () {
  'use strict';

  /* Der Titel im Menü ist der Titel der Leiste: die Kurzform, sonst der erste Name. */
  function titelAusLeiste(logo) {
    if (!logo) return '';
    var quelle = logo.querySelector('.nav-logo__kurz') || logo.querySelector('.nav-logo__ort');
    return quelle ? quelle.textContent.replace(/\s+/g, ' ').trim() : '';
  }

  /* Bei offenem Menü ist alles außer ihm stillgelegt, geschlossen das Menü selbst: Tab läuft nie in Unsichtbares. */
  function stilllegen(geschwister, overlay, offen) {
    [].slice.call(geschwister).forEach(function (knoten) {
      if (knoten === overlay || /^(SCRIPT|STYLE|LINK)$/.test(knoten.tagName)) return;
      knoten.inert = offen;
    });
    overlay.inert = !offen;
  }

  function ersterEintrag(koerper) {
    return koerper.querySelector('a[href], button:not([disabled])');
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { titelAusLeiste: titelAusLeiste, stilllegen: stilllegen, ersterEintrag: ersterEintrag };
  }
  if (typeof document === 'undefined') return;

  /* Sagt dem Stylesheet, dass JavaScript läuft — siehe head.html. */
  document.documentElement.className =
    document.documentElement.className.replace(/\bkein-js\b/, '').trim();

  function bauen() {
    var kopfleiste = document.querySelector('.nav-links');
    var burger = document.querySelector('.nav-burger');
    if (!kopfleiste || !burger || document.querySelector('.mobile-nav')) return;

    var overlay = document.createElement('div');
    overlay.className = 'mobile-nav';
    overlay.id = 'mobile-nav';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Menü');
    overlay.setAttribute('aria-hidden', 'true');
    overlay.inert = true;
    burger.setAttribute('aria-controls', 'mobile-nav');

    var kopf = document.createElement('div');
    kopf.className = 'mobile-nav-header';

    var leistenLogo = document.querySelector('.nav-logo');
    var logo = document.createElement('a');
    logo.className = 'mobile-nav-logo';
    logo.href = leistenLogo ? leistenLogo.getAttribute('href') : '/';
    logo.textContent = titelAusLeiste(leistenLogo);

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

    /* Der nächste Gottesdienst als erste Zeile: in der schmalen Leiste hat der Knopf keinen Platz. */
    var live = document.getElementById('navLive');
    if (live) {
      var terminLink = kopfleiste.querySelector('a[href]');
      var zeile = document.createElement('a');
      zeile.className = 'mobile-nav-live';
      zeile.href = terminLink ? terminLink.getAttribute('href') : '/termine/';
      zeile.hidden = true;
      koerper.appendChild(zeile);
      var spiegeln = function () {
        if (live.hidden) return;
        var wann = document.getElementById('navLivePopDate');
        var reihen = document.getElementById('navLivePopRows');
        zeile.innerHTML = '<span class="mobile-nav-live-label">Nächster Gottesdienst</span>' +
          '<span class="mobile-nav-live-wann"></span><span class="mobile-nav-live-rows"></span>';
        zeile.children[1].textContent = wann ? wann.textContent : '';
        zeile.children[2].innerHTML = reihen ? reihen.innerHTML : '';
        zeile.hidden = false;
      };
      spiegeln();
      new MutationObserver(function () {
        spiegeln();
        live.setAttribute('aria-expanded', live.classList.contains('open') ? 'true' : 'false');
      }).observe(live, { attributes: true, attributeFilter: ['hidden', 'class'] });
    }

    [].slice.call(kopfleiste.children).forEach(function (kind) {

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

    function setzen(offen, zurueck) {
      overlay.classList.toggle('open', offen);
      burger.classList.toggle('open', offen);
      document.body.classList.toggle('nav-open', offen);
      overlay.setAttribute('aria-hidden', offen ? 'false' : 'true');
      burger.setAttribute('aria-expanded', offen ? 'true' : 'false');
      burger.setAttribute('aria-label', offen ? 'Menü schließen' : 'Menü öffnen');
      stilllegen(document.body.children, overlay, offen);
      if (offen) (ersterEintrag(koerper) || schliessen).focus();
      else if (zurueck) burger.focus();
    }

    burger.addEventListener('click', function (e) {
      e.preventDefault();
      setzen(!overlay.classList.contains('open'), true);
    });

    schliessen.addEventListener('click', function () { setzen(false, true); });

    /* Sonst bliebe das Menü offen, wenn nur ein Anker angesprungen wird. */
    overlay.addEventListener('click', function (e) {
      if (e.target.closest('a')) setzen(false);
    });

    window.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (overlay.classList.contains('open')) setzen(false, true);
      /* Esc schließt auch das Fenster des Gottesdienstknopfs und lässt den Fokus auf ihm. */
      if (live && live.classList.contains('open')) { live.classList.remove('open'); live.focus(); }
    });

    /* Offen, aber unsichtbar schluckte es jeden Klick; die Breite dafür steht nur im CSS. */
    window.addEventListener('resize', function () {
      if (overlay.classList.contains('open') && getComputedStyle(burger).display === 'none') setzen(false);
    });
  }

  if (document.readyState !== 'loading') bauen();
  else document.addEventListener('DOMContentLoaded', bauen);
})();

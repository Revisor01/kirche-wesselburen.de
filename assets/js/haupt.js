/* Kleine Bewegungen der Startseite; ohne JavaScript bleibt alles lesbar. */
(function () {
  'use strict';

  var ruhig = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* --- Überschrift zeilenweise hochschieben ---------------------- */
  function zeilenEinblenden() {
    var zeilen = document.querySelectorAll('.reveal-line > span');
    zeilen.forEach(function (z, i) {
      if (ruhig) { z.style.transform = 'none'; return; }
      z.style.transition = 'transform .9s cubic-bezier(.16,1,.3,1)';
      z.style.transitionDelay = (i * 0.09 + 0.15) + 's';
      requestAnimationFrame(function () { z.style.transform = 'translateY(0)'; });
    });
  }


  /* Hero-Folgen: erst je Gemeinde, dann Termine, sobald deren Daten da sind. */
  function heroFolgen() {
    var buehne = document.querySelector('.hero-bg[data-slider]');
    var mitte  = document.querySelector('.hero-mitte');
    if (!buehne || !mitte) return;

    var punkteLeiste = document.querySelector('[data-hero-punkte]');
    var pause = document.querySelector('[data-hero-pause]');
    var jetzt = 0, uhr = null, schritte = 0, ruht = false;
    var DAUER = 7000;

    function folien()  { return buehne.querySelectorAll('.hero-folie'); }
    function texte()   { return mitte.querySelectorAll('.hero-text'); }
    function punkte()  { return punkteLeiste ? punkteLeiste.querySelectorAll('.hero-punkt') : []; }

    function zeigen(i) {
      var f = folien(), t = texte(), p = punkte();
      if (!f.length) return;
      jetzt = (i + f.length) % f.length;
      f.forEach(function (el, k) { el.classList.toggle('ist-aktiv', k === jetzt); });
      t.forEach(function (el, k) { el.classList.toggle('ist-aktiv', k === jetzt); });
      p.forEach(function (el, k) { el.classList.toggle('ist-aktiv', k === jetzt); });

      /* Zeilen der neuen Folie einblenden */
      if (!ruhig && t[jetzt]) {
        t[jetzt].querySelectorAll('.reveal-line > span').forEach(function (z, k) {
          z.style.transition = 'none';
          z.style.transform = 'translateY(110%)';
          requestAnimationFrame(function () {
            z.style.transition = 'transform .8s cubic-bezier(.16,1,.3,1)';
            z.style.transitionDelay = (k * 0.07) + 's';
            z.style.transform = 'translateY(0)';
          });
        });
      }
    }

    function weiter() {
      var s = window.Termine.wechselSchritt({ folie: jetzt, schritte: schritte }, folien().length);
      schritte = s.schritte;
      zeigen(s.folie);
      if (!s.laeuft) ruhen(true);
    }
    function starten()  { if (!ruhig && !ruht && !uhr && folien().length > 1) uhr = setInterval(weiter, DAUER); }
    function anhalten() { clearInterval(uhr); uhr = null; }

    /* Ruhe gilt, bis jemand ausdrücklich fortsetzt; Maus und Tabwechsel starten dann nichts mehr. */
    function ruhen(an) {
      ruht = an;
      if (an) anhalten(); else { schritte = 0; starten(); }
      if (!pause) return;
      pause.dataset.laeuft = an ? '0' : '1';
      pause.setAttribute('aria-label', an ? 'Bildwechsel fortsetzen' : 'Bildwechsel anhalten');
    }

    function punkteNeu() {
      if (!punkteLeiste) return;
      var soll = folien().length;
      for (var n = punkte().length; n < soll; n++) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'hero-punkt';
        b.dataset.folie = n;
        b.setAttribute('aria-label', 'Folie ' + (n + 1));
        punkteLeiste.insertBefore(b, pause && pause.parentNode === punkteLeiste ? pause : null);
      }
      punkte().forEach(function (b, k) {
        b.classList.toggle('ist-aktiv', k === jetzt);
        b.onclick = function () { anhalten(); zeigen(parseInt(b.dataset.folie, 10)); starten(); };
      });
      if (pause) pause.hidden = ruhig || soll < 2;
    }

    /* Termine als weitere Folien: Farbfläche der Gemeinde, das Plakat als ganze Karte daneben statt unter der Schrift. */
    window.heroTermineAnhaengen = function (termine) {
      if (!termine || !termine.length) return;
      termine.forEach(function (t) {
        var folie = document.createElement('div');
        folie.className = 'hero-folie hero-folie--termin';
        folie.style.setProperty('--folien-farbe', t.farbe || 'var(--fg)');
        if (t.bild) {
          var img = document.createElement('img');
          img.className = 'hero-flyer';
          img.src = t.bild; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
          folie.appendChild(img);
        }
        buehne.appendChild(folie);

        var text = document.createElement('div');
        text.className = 'hero-text hero-text--termin' + (t.bild ? ' hero-text--flyer' : '');
        text.innerHTML = window.Termine.folieHtml(t);
        mitte.appendChild(text);
      });
      punkteNeu();
    };

    punkteNeu();
    if (pause) pause.addEventListener('click', function () { ruhen(!ruht); });
    document.addEventListener('visibilitychange', function () {
      document.hidden ? anhalten() : starten();
    });
    var hero = buehne.closest('.hero');
    hero.addEventListener('mouseenter', anhalten);
    hero.addEventListener('mouseleave', starten);
    starten();
  }

  /* Beobachter bleibt bestehen, weil Terminkarten erst später nachgeladen werden. */
  var einblendBeobachter = null;

  function beimScrollenEinblenden() {
    if (ruhig || !('IntersectionObserver' in window)) return;
    einblendBeobachter = new IntersectionObserver(function (eintraege) {
      eintraege.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add('ist-sichtbar');
          einblendBeobachter.unobserve(e.target);
        }
      });
    }, { rootMargin: '0px 0px -5% 0px', threshold: 0.02 });

    window.einblenden = function (elemente) {
      if (!einblendBeobachter) return;
      elemente.forEach(function (el) {
        if (el.classList.contains('blendet-ein')) return;
        el.classList.add('blendet-ein');
        einblendBeobachter.observe(el);
        /* Sicherheitsnetz: eine unsichtbare Karte ist schlimmer als eine ohne Einblendung. */
        setTimeout(function () { el.classList.add('ist-sichtbar'); }, 2000);
      });
    };

    window.einblenden([].slice.call(
      document.querySelectorAll('.kasu-karte, .projekt-kachel, .gem-karte')));
  }

  /* --- Navigation färbt sich beim Scrollen ----------------------- */
  function navBeimScrollen() {
    var nav = document.querySelector('.nav');
    if (!nav) return;
    var hero = document.querySelector('.hero');
    var schwelle = hero ? hero.offsetHeight - 80 : 80;
    /* Die Leiste des Telefons folgt der Kopfzeile, sonst liegt ein dunkler Streifen über hellem Papier. */
    var leiste = document.querySelector('meta[name="theme-color"]');
    var dunkel = leiste && leiste.content;
    function pruefen() {
      var unten = window.scrollY > schwelle;
      if (nav.classList.contains('scrolled') !== unten && leiste) leiste.content = unten ? '#F4F1EA' : dunkel;
      nav.classList.toggle('scrolled', unten);
    }
    window.addEventListener('scroll', pruefen, { passive: true });
    pruefen();

    /* Der Gemeindeauswähler dockt an die echte Höhe der Leiste an; ein fester Wert ließ je nach Breite eine Lücke. */
    function hoeheMerken() {
      document.documentElement.style.setProperty('--nav-hoehe', nav.getBoundingClientRect().bottom + 'px');
    }
    if ('ResizeObserver' in window) new ResizeObserver(hoeheMerken).observe(nav, { box: 'border-box' });
    nav.addEventListener('transitionend', hoeheMerken);
    window.addEventListener('resize', hoeheMerken, { passive: true });
    hoeheMerken();
  }

  /* Gemeinde-Umschalter: die Wahl bleibt beim Blättern erhalten, damit man nicht neu wählen muss. */
  function umschalter() {
    var knoepfe = document.querySelectorAll('.switcher-pills .pill');
    if (!knoepfe.length) return;

    var GEMEINDEN = window.CD_GEMEINDEN || [];

    function nameZu(slug) {
      for (var i = 0; i < GEMEINDEN.length; i++) {
        if (GEMEINDEN[i].slug === slug) return GEMEINDEN[i].name;
      }
      return '';
    }

    function anwenden(wahl, merken) {
      document.documentElement.dataset.gemeinde = wahl;

      /* Beide Bedienelemente gleich stellen, sonst zeigt das gedrehte Gerät eine andere Auswahl. */
      var liste = document.getElementById('gemeindeAuswahl');
      if (liste && liste.value !== wahl) liste.value = wahl;
      knoepfe.forEach(function (k) { k.classList.toggle('active', k.dataset.gem === wahl); });

      /* Überschriften nennen die gewählte Gemeinde beim Namen. */
      document.querySelectorAll('[data-titel-gemeinde]').forEach(function (t) {
        var name = wahl === 'all' ? '' : nameZu(wahl);
        t.textContent = name ? 'Aus ' + name : (t.dataset.titelAlle || t.textContent);
      });

      /* Terminlisten neu füllen. */
      document.querySelectorAll('[data-termine]').forEach(function (b) {
        if (wahl === 'all') delete b.dataset.gemeinde; else b.dataset.gemeinde = wahl;
      });
      if (typeof window.listenNeuFuellen === 'function') window.listenNeuFuellen();

      /* Karten ohne Gemeinde gehören dem ganzen Kirchspiel und bleiben stehen. */
      document.querySelectorAll('.gesch-raster .gesch-karte').forEach(function (k) {
        var gem = k.dataset.gem;
        k.hidden = !(wahl === 'all' || !gem || gem === wahl);
      });
      /* Markenzeichen, Lebensfeste und Menschen: ohne Zuordnung gehören sie allen und bleiben stehen. */
      document.querySelectorAll('[data-gemeinden]').forEach(function (k) {
        var orte = (k.dataset.gemeinden || '').split(' ').filter(Boolean);
        k.hidden = !(wahl === 'all' || !orte.length || orte.indexOf(wahl) !== -1);
      });
      /* Das Lebensfest-Raster rechnet seine Spalten aus den sichtbaren Karten, sonst bleiben Lücken. */
      document.querySelectorAll('.kasu-grid').forEach(function (r) {
        var n = [].filter.call(r.querySelectorAll('.kasu-card'), function (k) {
          return !k.hidden && getComputedStyle(k).display !== 'none';
        }).length;
        r.style.setProperty('--anzahl', n <= 6 ? n : Math.ceil(n / 2));
        r.style.setProperty('--anzahl-mitte', n <= 4 ? n : 3);
      });
      /* Eine Überschrift über leerer Fläche hilft niemandem. */
      document.querySelectorAll('.gesch-start').forEach(function (a) {
        var sichtbar = a.querySelectorAll('.gesch-karte:not([hidden])').length;
        a.hidden = sichtbar === 0;
      });

      if (merken) {
        try { sessionStorage.setItem('gemeindewahl', wahl); } catch (e) {}
      }
    }

    knoepfe.forEach(function (k) {
      k.addEventListener('click', function () { anwenden(k.dataset.gem || 'all', true); });
    });

    /* Schmal steht eine Auswahlliste statt der Knöpfe; welche sichtbar ist, entscheidet das Stylesheet. */
    var auswahl = document.getElementById('gemeindeAuswahl');
    if (auswahl) {
      auswahl.addEventListener('change', function () {
        anwenden(auswahl.value || 'all', true);
      });
    }

    function gemerkteWahl() {
      var gemerkt = null;
      try { gemerkt = sessionStorage.getItem('gemeindewahl'); } catch (e) {}
      if (gemerkt && gemerkt !== 'all') anwenden(gemerkt, false);
    }
    /* geschichten.js fügt Karten später ein; die Wahl muss auch für sie gelten. */
    window.gemeindewahlAnwenden = gemerkteWahl;
    gemerkteWahl();
  }

  /* --- Predigtarchiv nach Prediger:in filtern -------------------- */
  function predigtFilter() {
    var knoepfe = document.querySelectorAll('[data-pred]');
    if (!knoepfe.length) return;
    var eintraege = document.querySelectorAll('.pred-eintrag');
    document.querySelectorAll('button[data-pred]').forEach(function (k) {
      k.addEventListener('click', function () {
        var wahl = k.dataset.pred;
        document.querySelectorAll('button[data-pred]').forEach(function (a) {
          a.classList.toggle('active', a === k);
        });
        eintraege.forEach(function (e) {
          e.hidden = !!wahl && e.dataset.pred !== wahl;
        });
        /* Jahrgänge ohne sichtbaren Eintrag ausblenden */
        document.querySelectorAll('.pred-jahrgang').forEach(function (j) {
          var sichtbar = j.querySelectorAll('.pred-eintrag:not([hidden])').length;
          j.hidden = sichtbar === 0;
        });
      });
    });
  }


  /* Überschriften einmal beim Erscheinen aufziehen: ohne Bewegung tot, mit Dauerbewegung unruhig. */
  function ueberschriftenAufziehen() {
    if (ruhig || !('IntersectionObserver' in window)) return;
    var titel = document.querySelectorAll('.week-title, .usps-title, .sermon-title');
    if (!titel.length) return;

    titel.forEach(function (t) { t.classList.add('zieht-auf'); });

    var beob = new IntersectionObserver(function (eintraege) {
      eintraege.forEach(function (e) {
        if (!e.isIntersecting) return;
        var el = e.target;
        setTimeout(function () { el.classList.add('ist-aufgezogen'); }, 120);
        beob.unobserve(el);
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.1 });

    titel.forEach(function (t) { beob.observe(t); });
    /* Sicherheitsnetz: nichts darf dauerhaft unsichtbar bleiben. */
    setTimeout(function () {
      titel.forEach(function (t) { t.classList.add('ist-aufgezogen'); });
    }, 3000);
  }

  if (document.readyState !== 'loading') start(); else document.addEventListener('DOMContentLoaded', start);
  function start() {
    zeilenEinblenden();
    heroFolgen();
    beimScrollenEinblenden();
    navBeimScrollen();
    umschalter();
    predigtFilter();
    ueberschriftenAufziehen();
  }
})();

/* Kleine Bewegungen der Startseite.
   Alles hier ist Beiwerk: Ohne JavaScript bleibt die Seite vollständig
   lesbar, nur ohne Einblendungen. */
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


  /* --- Hero-Folgen ----------------------------------------------
     Zuerst je eine Folie pro Gemeinde, danach die nächsten Termine.
     Bild und Text wechseln gemeinsam. Die Terminfolien entstehen erst,
     wenn die Daten da sind — vorher laufen nur die Gemeindefolien. */
  function heroFolgen() {
    var buehne = document.querySelector('.hero-bg[data-slider]');
    var mitte  = document.querySelector('.hero-mitte');
    if (!buehne || !mitte) return;

    var punkteLeiste = document.querySelector('[data-hero-punkte]');
    var jetzt = 0, uhr = null;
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

    function starten()  { if (!ruhig && !uhr && folien().length > 1) uhr = setInterval(function () { zeigen(jetzt + 1); }, DAUER); }
    function anhalten() { clearInterval(uhr); uhr = null; }

    function punkteNeu() {
      if (!punkteLeiste) return;
      var soll = folien().length;
      while (punkteLeiste.children.length < soll) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'hero-punkt';
        b.dataset.folie = punkteLeiste.children.length;
        b.setAttribute('aria-label', 'Folie ' + (punkteLeiste.children.length + 1));
        punkteLeiste.appendChild(b);
      }
      punkteLeiste.querySelectorAll('.hero-punkt').forEach(function (b) {
        b.onclick = function () { anhalten(); zeigen(parseInt(b.dataset.folie, 10)); starten(); };
      });
    }

    /* Termine als weitere Folien anhängen */
    window.heroTermineAnhaengen = function (termine) {
      if (!termine || !termine.length) return;
      termine.slice(0, 3).forEach(function (t) {
        var folie = document.createElement('div');
        folie.className = 'hero-folie hero-folie--termin';
        folie.style.setProperty('--folien-farbe', t.farbe || 'var(--fg)');
        if (t.bild) {
          var img = document.createElement('img');
          img.src = t.bild; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
          folie.appendChild(img);
        }
        buehne.appendChild(folie);

        var text = document.createElement('div');
        text.className = 'hero-text';
        text.innerHTML =
          '<p class="hero-kicker">' + (t.kicker || 'Als Nächstes') + '</p>' +
          '<h1 class="hero-title"><span class="reveal-line"><span>' + t.titel + '</span></span></h1>' +
          '<p class="hero-sub reveal-line"><span>' + (t.wann || '') +
            (t.ort ? ' · ' + t.ort : '') + '</span></p>' +
          (t.url ? '<div class="hero-actions"><a href="' + t.url +
            '" class="btn btn-solid">Zum Termin</a>' +
            '<a href="#woche" class="btn">Alle Termine</a></div>' : '');
        mitte.appendChild(text);
      });
      punkteNeu();
    };

    punkteNeu();
    document.addEventListener('visibilitychange', function () {
      document.hidden ? anhalten() : starten();
    });
    var hero = buehne.closest('.hero');
    hero.addEventListener('mouseenter', anhalten);
    hero.addEventListener('mouseleave', starten);
    starten();
  }

  /* --- Karten beim Scrollen einblenden --------------------------
     Der Beobachter bleibt bestehen, damit auch Karten erfasst werden,
     die erst später entstehen (Termine kommen nachgeladen). */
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
        /* Sicherheitsnetz: Was nach zwei Sekunden noch unsichtbar ist,
           wird gezeigt — eine unsichtbare Karte ist schlimmer als eine
           ohne Einblendung. */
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
    function pruefen() { nav.classList.toggle('scrolled', window.scrollY > schwelle); }
    window.addEventListener('scroll', pruefen, { passive: true });
    pruefen();
  }

  /* --- Gemeinde-Umschalter ---------------------------------------
     Wirkt auf die ganze Seite: Termine, Beiträge und Überschriften.
     Die Wahl bleibt beim Blättern erhalten, damit man nicht bei jedem
     Seitenwechsel neu wählen muss. */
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

      /* Beide Bedienelemente auf denselben Stand bringen: Wer das Gerät
         dreht, soll nicht plötzlich eine andere Auswahl sehen. */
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

      /* Die Geschichten stehen als fertige Karten im HTML — sie werden
         nicht nachgeladen, sondern ein- und ausgeblendet. Karten ohne
         Gemeinde gehören dem ganzen Kirchspiel und bleiben immer
         stehen. */
      document.querySelectorAll('.gesch-raster .gesch-karte').forEach(function (k) {
        var gem = k.dataset.gem;
        k.hidden = !(wahl === 'all' || !gem || gem === wahl);
      });
      /* Bleibt bei einer Gemeinde nichts übrig, verschwindet der ganze
         Abschnitt — eine Überschrift über einer leeren Fläche hilft
         niemandem. */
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

    /* Auf schmalen Geräten steht statt der Knopfreihe eine Auswahlliste
       (siehe partials/gemeinde-switcher.html). Beide bedienen dieselbe
       Funktion; welche zu sehen ist, entscheidet das Stylesheet. */
    var auswahl = document.getElementById('gemeindeAuswahl');
    if (auswahl) {
      auswahl.addEventListener('change', function () {
        anwenden(auswahl.value || 'all', true);
      });
    }

    var gemerkt = null;
    try { gemerkt = sessionStorage.getItem('gemeindewahl'); } catch (e) {}
    if (gemerkt && gemerkt !== 'all') anwenden(gemerkt, false);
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


  /* --- Überschriften der Abschnitte beim Erscheinen aufziehen -----
     Im Hero laufen die Zeilen beim Laden hoch; weiter unten sollen sie
     erst kommen, wenn man dort ist. Ohne Bewegung wirkt die Seite tot,
     mit Dauerbewegung unruhig — also einmal je Überschrift. */
  function ueberschriftenAufziehen() {
    if (ruhig || !('IntersectionObserver' in window)) return;
    var titel = document.querySelectorAll('.week-title, .usps-title, .sermon-title, .section-label');
    if (!titel.length) return;

    titel.forEach(function (t) { t.classList.add('zieht-auf'); });

    var beob = new IntersectionObserver(function (eintraege) {
      eintraege.forEach(function (e) {
        if (!e.isIntersecting) return;
        var el = e.target;
        /* Die Marginalie eine Spur vor der Überschrift */
        var verzug = el.classList.contains('section-label') ? 0 : 120;
        setTimeout(function () { el.classList.add('ist-aufgezogen'); }, verzug);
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

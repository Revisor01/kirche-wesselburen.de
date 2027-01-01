/* Zählung mit Umami: Seitenaufrufe und was Menschen auf der Seite tun, ohne Cookies und ohne Namen. */
(function () {
  'use strict';

  /* Wer hier Hilfe sucht, wird nicht beobachtet: gezählt wird nur der Aufruf. */
  var STILL = ['/segen/seelsorge/', '/schutzkonzept/'];
  var SCHALTER = 'umami.disabled';

  function istStill(pfad) {
    return STILL.some(function (s) { return String(pfad || '').indexOf(s) === 0; });
  }

  /* Filter und Suchreste machten aus einer Seite viele; nur die Nummer eines Beitrags und Kampagnen zählen. */
  function adresse(url) {
    var m = /^(?:https?:\/\/[^/?#]+)?([^?#]*)(?:\?([^#]*))?/.exec(String(url || ''));
    var teile = (m[2] || '').split('&').filter(function (t) { return /^(?:id=\d+|utm_[a-z]+=.+)$/.test(t); });
    return (m[1] || '/') + (teile.length ? '?' + teile.join('&') : '');
  }

  function herkunft(verweis, host) {
    if (!verweis) return 'direkt';
    var m = /^https?:\/\/([^/?#:]+)(?::\d+)?([^?#]*)/.exec(verweis);
    if (!m) return 'direkt';
    if (m[1] !== host) return m[1].replace(/^www\./, '');
    if (m[2] === '/' || m[2] === '') return 'Startseite';
    if (m[2] === '/termine/') return 'Kalender';
    return m[2];
  }

  function vorlauf(t, jetzt) {
    var tage = (t.beginn - jetzt) / 86400000;
    if ((t.ende || t.beginn) < jetzt) return 'vorbei';
    return tage < 1 ? 'am selben Tag' : tage < 7 ? 'in der Woche davor' : tage < 30 ? 'im Monat davor' : 'früher';
  }

  /* „reihe“ fasst wiederkehrende Termine zusammen, „termin“ unterscheidet sie am Datum. */
  function terminDaten(t) {
    var tag = window.ChurchDesk.zeit.tagSchluessel(t.beginn).split('-').reverse().join('.');
    return { termin: t.titel + ' (' + tag + ')', reihe: t.titel, gemeinde: t.gemeinde.name, art: t.istGottesdienst ? 'Gottesdienst' : (t.kategorien[0] || 'Termin') };
  }

  function plus(a, b) {
    var aus = {};
    [a, b].forEach(function (x) { Object.keys(x || {}).forEach(function (k) { aus[k] = x[k]; }); });
    return aus;
  }

  /* Was ein Klick auf einen Verweis bedeutet; innerhalb der Website zählt schon der nächste Aufruf. */
  function verweis(href, host, seite) {
    var h = String(href || '');
    if (/^tel:/i.test(h)) return ['Anruf', { nummer: h.slice(4), seite: seite }];
    if (/^mailto:/i.test(h)) {
      var an = h.slice(7).split('?')[0].toLowerCase();
      /* Private Adressen aus Terminbeschreibungen gehören nicht in die Statistik. */
      return ['E-Mail', { an: /@kirche-dithmarschen\.de$/.test(an) ? an : 'andere', seite: seite }];
    }
    var m = /^https?:\/\/([^/?#:]+)(?::\d+)?([^?#]*)/.exec(h);
    if (!m) return null;
    if (/\.pdf$/i.test(m[2])) return ['Dokument geöffnet', { dokument: decodeURIComponent(m[2].split('/').pop()), seite: seite }];
    if (m[1] === host) return null;
    if (m[1] === 'forms.churchdesk.com') return ['Formular geöffnet', { formular: seite }];
    return ['Link nach außen', { ziel: m[1].replace(/^www\./, ''), seite: seite }];
  }

  var warten = [];
  var termin = null;

  function senden(was) {
    if (window.umami && window.umami.track) { window.umami.track.apply(window.umami, was); return; }
    if (warten) warten.push(was);
  }

  function nachholen() {
    var alte = warten || [];
    warten = null;
    alte.forEach(senden);
  }

  function ereignis(name, daten) {
    if (!istStill(location.pathname)) senden([name, daten]);
  }

  var gezaehlt = false;
  function aufruf() {
    if (gezaehlt) return;
    gezaehlt = true;
    var titel = document.title;
    senden([function (p) { return plus(p, { title: titel }); }]);
  }

  /* Umami ruft das vor jedem Senden; null verwirft. */
  function vorSenden(art, p) {
    if (navigator.globalPrivacyControl) return null;
    if (art === 'performance' && istStill(location.pathname)) return null;
    return plus(p, { url: adresse(p.url), referrer: /^\//.test(p.referrer || '') ? adresse(p.referrer) : p.referrer });
  }

  /* Der Seitentitel statt der Überschrift: „Taufe“ sagt in der Statistik mehr als „Ein Anfang“. */
  function seitenname() {
    return document.title.split(' — ')[0].replace(/\s+/g, ' ').trim();
  }

  function klicks() {
    function klick(e) {
      if (e.type === 'auxclick' && e.button !== 1) return;
      var z = e.target.closest && e.target.closest('a[href], button, summary');
      if (!z) return;
      var name = z.dataset.messung;
      if (name) { ereignis(name, termin || { seite: seitenname() }); return; }
      if (z.dataset.video) { ereignis('Video gestartet', { video: z.dataset.video.split('/').pop() }); return; }
      if (z.tagName === 'BUTTON' && (z.dataset.gem !== undefined || z.dataset.art !== undefined || z.dataset.gruppen !== undefined || z.dataset.pred !== undefined)) {
        ereignis('Auswahl', { auswahl: z.textContent.replace(/\s+/g, ' ').trim(), seite: location.pathname });
        return;
      }
      /* Das Aufklappen des Formulars ist schon gezählt. */
      if (z.closest('.kasu-form-auf')) return;
      var v = z.href && verweis(z.href, location.hostname, seitenname());
      if (v) ereignis(v[0], termin ? plus(v[1], { termin: termin.termin }) : v[1]);
    }
    document.addEventListener('click', klick, true);
    document.addEventListener('auxclick', klick, true);
    document.addEventListener('change', function (e) {
      if (e.target.id === 'gemeindeAuswahl') ereignis('Auswahl', { auswahl: e.target.options[e.target.selectedIndex].text, seite: location.pathname });
    });
    /* toggle steigt nicht auf, deshalb in der Fangphase. */
    document.addEventListener('toggle', function (e) {
      if (e.target.open && e.target.classList.contains('kasu-form-auf') && !e.target.dataset.gezaehlt) {
        e.target.dataset.gezaehlt = '1';
        ereignis('Formular geöffnet', { formular: seitenname() });
      }
    }, true);
  }

  /* Gelesen heißt: das Ende stand im Bild, und zwar nicht nach zwei Sekunden Durchwischen. */
  function lesen(text) {
    if (!text || !text.lastElementChild || !('IntersectionObserver' in window)) return;
    var beginn = Date.now();
    var beob = new IntersectionObserver(function (e) {
      if (!e[0].isIntersecting || Date.now() - beginn < 20000) return;
      beob.disconnect();
      ereignis('Zu Ende gelesen', { titel: seitenname(), art: location.pathname.indexOf('/predigten/') === 0 ? 'Predigt' : 'Geschichte' });
    }, { threshold: [0, 0.5, 1] });
    beob.observe(text.lastElementChild);
  }

  function schalter() {
    var k = document.querySelector('[data-messung-schalter]');
    if (!k) return;
    function aus() { try { return !!localStorage.getItem(SCHALTER); } catch (e) { return false; } }
    function zeigen() { k.textContent = aus() ? 'Zählung auf diesem Gerät wieder erlauben' : 'Zählung auf diesem Gerät ausschalten'; }
    k.hidden = false;
    zeigen();
    k.addEventListener('click', function () {
      try { if (aus()) localStorage.removeItem(SCHALTER); else localStorage.setItem(SCHALTER, '1'); } catch (e) {}
      zeigen();
    });
  }

  function start() {
    schalter();
    var skript = document.querySelector('script[data-website-id]');
    if (!skript) return;
    window.messungVorSenden = vorSenden;
    if (window.umami) nachholen(); else skript.addEventListener('load', nachholen);

    document.addEventListener('seite:bereit', function (e) {
      var t = e.detail && e.detail.termin;
      if (t) termin = terminDaten(t);
      aufruf();
      if (t) ereignis('Termin angesehen', plus(termin, { wann: vorlauf(t, new Date()), von: herkunft(document.referrer, location.hostname) }));
    });
    document.addEventListener('seite:fehler', function () { aufruf(); ereignis('ChurchDesk nicht erreichbar', { seite: location.pathname }); });

    /* Einzelne Termine, Geschichten und Meldungen heißen erst nach dem Laden richtig; so lange wartet der Aufruf. */
    var einzeln = /^\/(?:termine|geschichten|meldungen)\/$/.test(location.pathname)
      && (/[?&](?:id|eventId|postId)=\d+/.test(location.search) || /^#\d+$/.test(location.hash));
    if (einzeln) setTimeout(aufruf, 10000); else aufruf();

    if (document.querySelector('[data-nicht-gefunden]')) ereignis('Seite nicht gefunden', { adresse: location.pathname });
    klicks();
    if (/^\/(?:predigten|geschichten)\/[^/]+\//.test(location.pathname)) lesen(document.querySelector('.lese-text'));
  }

  if (typeof document !== 'undefined') {
    if (document.readyState !== 'loading') start();
    else document.addEventListener('DOMContentLoaded', start);
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { adresse: adresse, herkunft: herkunft, vorlauf: vorlauf, terminDaten: terminDaten, verweis: verweis, istStill: istStill };
  }
})();

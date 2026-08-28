/* Karussell: Knöpfe und Standanzeige.

   Ohne dieses Skript bleibt das Karussell eine Reihe zum seitlichen
   Scrollen — die Bilder sind also auch dann alle erreichbar. Das Skript
   blendet nur die Knöpfe ein und sagt, wo man gerade ist. */
(function () {
  'use strict';

  function einrichten(bahn) {
    var abschnitt = bahn.closest('.bilder-abschnitt');
    if (!abschnitt) return;
    var steuerung = abschnitt.querySelector('.bilder__steuerung');
    if (!steuerung) return;

    var felder = [].slice.call(bahn.querySelectorAll('.bilder__feld'));
    if (felder.length < 2) return;

    steuerung.hidden = false;
    var knoepfe = [].slice.call(steuerung.querySelectorAll('.bilder__knopf'));
    var stand = steuerung.querySelector('.bilder__stand');

    function aktuelles() {
      /* Das Bild, dessen Mitte der Mitte der Bahn am nächsten ist. */
      var mitte = bahn.scrollLeft + bahn.clientWidth / 2;
      var beste = 0, kleinster = Infinity;
      felder.forEach(function (f, i) {
        var d = Math.abs(f.offsetLeft + f.offsetWidth / 2 - mitte);
        if (d < kleinster) { kleinster = d; beste = i; }
      });
      return beste;
    }

    function anzeigen() {
      var i = aktuelles();
      if (stand) stand.textContent = (i + 1) + ' von ' + felder.length;
      knoepfe.forEach(function (k) {
        var r = parseInt(k.dataset.richtung, 10);
        k.disabled = (r < 0 && i === 0) || (r > 0 && i === felder.length - 1);
      });
    }

    knoepfe.forEach(function (k) {
      k.addEventListener('click', function () {
        var ziel = felder[aktuelles() + parseInt(k.dataset.richtung, 10)];
        if (!ziel) return;
        bahn.scrollTo({
          left: ziel.offsetLeft - (bahn.clientWidth - ziel.offsetWidth) / 2,
          behavior: 'smooth'
        });
      });
    });

    /* Beim Scrollen nicht bei jedem Pixel rechnen. */
    var wartet = false;
    bahn.addEventListener('scroll', function () {
      if (wartet) return;
      wartet = true;
      window.requestAnimationFrame(function () { anzeigen(); wartet = false; });
    }, { passive: true });

    window.addEventListener('resize', anzeigen);
    anzeigen();
  }

  function start() {
    [].slice.call(document.querySelectorAll('.bilder--karussell')).forEach(einrichten);
  }

  if (document.readyState !== 'loading') start();
  else document.addEventListener('DOMContentLoaded', start);
})();

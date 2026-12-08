/* Stimmen-Videos und Wendekarte der Projektseiten. */
(function () {
  function abspielen(huelle) {
    var video = document.createElement('video');
    video.controls = true;
    video.autoplay = true;
    video.setAttribute('playsinline', '');
    var bild = huelle.querySelector('img');
    if (bild) video.poster = bild.src;
    var quelle = document.createElement('source');
    quelle.src = huelle.dataset.video;
    quelle.type = 'video/mp4';
    video.appendChild(quelle);
    if (huelle.dataset.untertitel) {
      var spur = document.createElement('track');
      spur.kind = 'subtitles';
      spur.srclang = 'de';
      spur.label = 'Deutsch';
      spur.src = huelle.dataset.untertitel;
      spur.default = true;
      video.appendChild(spur);
    }
    document.querySelectorAll('.m-stimme video').forEach(function (v) { v.pause(); });

    var feld = document.createElement('div');
    feld.className = 'm-stimme-bild spielt';
    feld.appendChild(video);
    huelle.parentNode.replaceChild(feld, huelle);
    video.focus();
  }

  function start() {
    document.querySelectorAll('.m-stimme-bild[data-video]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        abspielen(a);
      });
    });
    document.querySelectorAll('.m-wende-karte').forEach(function (k) {
      if (!k.querySelector('.m-wende-hinten')) { k.disabled = true; return; }
      k.addEventListener('click', function () {
        k.setAttribute('aria-pressed', k.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
      });
    });
  }

  if (document.readyState !== 'loading') start();
  else document.addEventListener('DOMContentLoaded', start);
})();

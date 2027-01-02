// Vorschau der Redaktion: baut Seiten mit den Klassen der Website nach, damit Änderungen beim Tippen so aussehen wie später online.
(() => {
  const CMS = window.CMS;
  const h = window.h;
  const createClass = window.createClass;
  const PFEIL = h('svg', { width: 13, height: 13, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, 'aria-hidden': true }, h('path', { d: 'M5 12h14M13 5l7 7-7 7' }));

  let daten = { personen: [], telefon: '', bilder: {} };
  const geladen = fetch('/admin/vorschau-daten.json').then((r) => (r.ok ? r.json() : daten)).then((d) => { daten = d; }).catch(() => {});

  CMS.registerPreviewStyle('/fonts/schriften.css');
  CMS.registerPreviewStyle('/admin/vorschau.css');
  CMS.registerPreviewStyle('body{background:var(--bg);margin:0}[data-key-path]{cursor:pointer}[data-key-path]:hover{outline:2px dashed color-mix(in srgb,var(--c-this,#B8432A) 60%,transparent);outline-offset:4px}.vorschau-hinweis{font:13px/1.4 system-ui;padding:8px 16px;background:#fff6d6;color:#5a4800;border-bottom:1px solid #e6d48a}', { raw: true });

  // Nur das, was markdownify für Überschriften leistet: Hervorhebung und eingebettetes HTML.
  const zeile = (text) => ({ __html: String(text || '').replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>') });

  // Neu hochgeladene Bilder kennt die JSON-Liste noch nicht, die liefert die Redaktion selbst.
  const bildUrl = (pfad, getAsset) => {
    if (!pfad) return '';
    if (daten.bilder[pfad]) return daten.bilder[pfad];
    try { const a = getAsset && getAsset(pfad); if (a) return String(a.url || a); } catch (e) { /* weiter mit dem Pfad */ }
    return pfad;
  };
  const Bild = ({ src, alt, getAsset }) => h('picture', null, h('img', { src: bildUrl(src, getAsset), alt: alt || '', loading: 'lazy' }));

  // Kleiner Markdown-Umsetzer: die Vorschau läuft in einem eigenen Rahmen, dorthin zeichnet renderRichText der Redaktion nicht.
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const inline = (t) => esc(t)
    .replace(/&lt;(\/?(?:em|strong|br|b|i)\s*\/?)&gt;/g, '<$1>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)[^)]*\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
    .replace(/(^|\W)_([^_\n]+)_(?=\W|$)/g, '$1<em>$2</em>');
  const markdown = (text) => String(text || '').replace(/\r/g, '').split(/\n{2,}/).map((block) => {
    const b = block.trim();
    if (!b) return '';
    const kopf = b.match(/^(#{1,6})\s+(.*)$/);
    if (kopf && !b.includes('\n')) return `<h${kopf[1].length}>${inline(kopf[2])}</h${kopf[1].length}>`;
    const zeilen = b.split('\n');
    if (zeilen.every((z) => /^\s*[-*+]\s+/.test(z))) return '<ul>' + zeilen.map((z) => '<li>' + inline(z.replace(/^\s*[-*+]\s+/, '')) + '</li>').join('') + '</ul>';
    if (zeilen.every((z) => /^\s*\d+[.)]\s+/.test(z))) return '<ol>' + zeilen.map((z) => '<li>' + inline(z.replace(/^\s*\d+[.)]\s+/, '')) + '</li>').join('') + '</ol>';
    if (zeilen.every((z) => /^>\s?/.test(z))) return '<blockquote><p>' + inline(zeilen.map((z) => z.replace(/^>\s?/, '')).join(' ')) + '</p></blockquote>';
    return '<p>' + zeilen.map(inline).join('<br>') + '</p>';
  }).join('');
  const Markdown = ({ text, className }) => h('div', { className, dangerouslySetInnerHTML: { __html: markdown(text) } });

  // Die Shortcodes fragen/frage gibt es nur in Hugo; hier werden sie zu denselben Bausteinen wie auf der Website.
  const SHORTCODE = /\{\{<\s*(\/?)(fragen|frage)\s*(?:titel="([^"]*)")?\s*>\}\}/g;
  const Text = ({ text, className, ...weitere }) => {
    const teile = [];
    let rest = String(text || '');
    let m;
    let stapel = [{ kinder: teile }];
    let pos = 0;
    SHORTCODE.lastIndex = 0;
    while ((m = SHORTCODE.exec(rest))) {
      const davor = rest.slice(pos, m.index);
      const oben = stapel[stapel.length - 1];
      if (davor.trim()) oben.kinder.push(oben.art === 'frage' ? davor : h(Markdown, { key: teile.length + '-' + pos, text: davor }));
      pos = m.index + m[0].length;
      if (!m[1]) { stapel.push({ art: m[2], titel: m[3] || '', kinder: [] }); continue; }
      const fertig = stapel.length > 1 ? stapel.pop() : null;
      if (!fertig) continue;
      const ziel = stapel[stapel.length - 1].kinder;
      if (fertig.art === 'frage') {
        ziel.push(h('details', { className: 'frage', key: 'f' + pos }, h('summary', null, fertig.titel, h('span', { className: 'frage__zeichen' })), h(Markdown, { className: 'frage__antwort', text: fertig.kinder.join('') })));
      } else {
        ziel.push(h('div', { className: 'fragen', key: 'g' + pos }, fertig.titel ? h('h2', { className: 'fragen__titel' }, fertig.titel) : null, ...fertig.kinder));
      }
    }
    const schluss = rest.slice(pos);
    if (schluss.trim()) teile.push(h(Markdown, { key: 'ende', text: schluss }));
    return h('div', { className, ...weitere }, ...teile);
  };

  // data-key-path lässt die Redaktion beim Klick in die Vorschau zum passenden Feld springen.
  const kp = (p, f) => ({ 'data-key-path': [p, f].filter((x) => x !== '' && x != null).join('.') });

  const person = (name) => daten.personen.find((p) => p.name === name);
  const tel = (t) => 'tel:' + String(t).replace(/[^+0-9]/g, '');

  const Kopf = ({ b, getAsset, p }) => {
    if (!(b.titel || b.bild || (b.bilder && b.bilder.length))) return null;
    return h('div', { className: 'kasu-section-kopf' },
      h('div', { className: 'kasu-section-head' },
        h('div', null,
          b.titel ? h('h2', { className: 'kasu-section-title', ...kp(p, 'titel'), dangerouslySetInnerHTML: zeile(b.titel) }) : null),
        b.intro ? h('p', { className: 'kasu-section-intro', ...kp(p, 'intro') }, b.intro) : null),
      b.bilder && b.bilder.length
        ? h('div', { className: 'kasu-section-bilder' }, b.bilder.map((x, i) => h('figure', { className: 'kasu-section-bilder__feld', key: i, ...kp(p, 'bilder.' + i + '.bild') }, h(Bild, { src: x.bild, alt: x.alt, getAsset }))))
        : b.bild ? h('div', { className: 'kasu-section-bild', ...kp(p, 'bild') }, h(Bild, { src: b.bild, alt: b.bildAlt, getAsset })) : null);
  };

  // Dieselbe Karte wie person-karte.html auf der Website; in schmalen Spalten als Zeile mit Foto links.
  const PersonKarte = ({ p, schmal }) => {
    const teile = p.name.trim().split(/\s+/);
    return h('article', { className: 'member-card' + (schmal ? ' member-card--zeile' : ''), style: { '--member-c': p.farbe || 'var(--fg)', '--member-fokus': p.bildFokus || 'center' } },
      h('div', { className: 'member-img' }, p.bild
        ? h('picture', null, h('img', { src: p.bild, alt: p.name }))
        : h('span', { className: 'member-initialen', 'aria-hidden': true }, teile[0][0] + (teile.length > 1 ? teile[teile.length - 1][0] : ''))),
      h('div', { className: 'member-body' },
        h('div', { className: 'member-role' }, p.rolle), h('div', { className: 'member-name' }, p.name),
        !schmal && p.fokus ? h('p', { className: 'member-focus' }, p.fokus) : null,
        p.telefon ? h('a', { className: 'member-tel', href: tel(p.telefon) }, p.telefon) : null,
        !schmal && p.email ? h('a', { className: 'member-mail', href: 'mailto:' + p.email }, p.email) : null));
  };

  const KopfEinfach = ({ b, p }) => (b.titel
    ? h('div', { className: 'kasu-section-head' },
      h('div', null,
        b.titel ? h('h2', { className: 'kasu-section-title', ...kp(p, 'titel'), dangerouslySetInnerHTML: zeile(b.titel) }) : null),
      b.intro ? h('p', { className: 'kasu-section-intro', ...kp(p, 'intro') }, b.intro) : null)
    : null);

  const sektion = (klasse, ...kinder) => h('section', { className: klasse }, h('div', { className: 'container-x' }, ...kinder));
  const platzhalter = (klasse, b, text, p) => sektion(klasse, h(KopfEinfach, { p, b, p }), h('p', { className: 'cd-lade' }, text));

  const BAUSTEINE = {
    karten: (b, g, seite, p) => sektion('kasu-section' + (b.bild || (b.bilder && b.bilder.length) ? ' kasu-section--bild' : ''),
      h(Kopf, { b, getAsset: g, p }),
      (b.karten || []).length ? h('div', { className: 'kasu-highlights' }, b.karten.map((k, i) => h(k.ziel ? 'a' : 'div', { className: 'kasu-hl', key: i, ...kp(p, 'karten.' + i + '.titel') },
        k.kicker ? h('div', { className: 'kasu-hl-num', ...kp(p, 'karten.' + i + '.kicker') }, k.kicker) : null,
        h('h3', { className: 'kasu-hl-title', ...kp(p, 'karten.' + i + '.titel'), dangerouslySetInnerHTML: zeile(k.titel) }),
        k.text ? h('p', { className: 'kasu-hl-text', ...kp(p, 'karten.' + i + '.text') }, k.text) : null,
        k.ziel ? h('span', { className: 'kasu-hl-link' }, k.zielText || 'Mehr dazu', ' ', PFEIL) : null))) : null),
    text: (b, g, seite, p) => sektion('kasu-section' + (b.hellerGrund ? ' alt' : '') + (b.bild || (b.bilder && b.bilder.length) ? ' kasu-section--bild' : ''),
      h(Kopf, { b, getAsset: g, p }), b.text ? h(Text, { className: 'kasu-body', ...kp(p, 'text'), text: b.text }) : null),
    hinweis: (b, g, seite, p) => sektion('kasu-section alt', h('div', { className: 'kasu-resource' },
      h('div', null,
        b.titel ? h('h3', { className: 'kasu-resource-title', ...kp(p, 'titel'), dangerouslySetInnerHTML: zeile(b.titel) }) : null,
        b.text ? h('p', { className: 'kasu-resource-text', ...kp(p, 'text') }, b.text) : null),
      b.ziel ? h('a', { className: 'kasu-resource-cta', ...kp(p, 'ziel') }, b.zielText || 'Mehr erfahren', ' ', PFEIL) : null)),
    personen: (b, g, seite, p) => {
      const leute = (b.personen || []).map(person).filter(Boolean);
      return leute.length ? sektion('kasu-section personen-abschnitt', h(KopfEinfach, { p, b }),
        h('div', { className: 'team-grid personen-raster', ...kp(p, 'personen') }, leute.map((x) => h(PersonKarte, { key: x.name, p: x })))) : null;
    },
    termine: (b, g, seite, p) => platzhalter('kasu-section', { titel: b.titel || 'Termine', intro: b.intro }, 'Hier stehen online die Termine aus ChurchDesk.', p),
    orte: (b, g, seite, p) => platzhalter('kasu-section orte-abschnitt', { titel: b.titel || 'Orte', intro: b.intro }, 'Hier stehen online die Orte aus der Verwaltung.', p),
    formular: (b, g, seite, p) => (b.adresse ? sektion('kasu-section', h(KopfEinfach, { p, b }),
      h('span', { className: 'btn btn-solid' }, b.knopf || 'Formular öffnen')) : null),
    datenleiste: (b, g, seite, p) => ((b.angaben || []).length ? h('section', { className: 'm-info-strip' }, h('div', { className: 'container-x m-info-grid' },
      b.angaben.map((a, i) => h('div', { className: 'm-info-item', key: i, ...kp(p, 'angaben.' + i + '.label') }, a.label, h('br'), h('b', kp(p, 'angaben.' + i + '.wert'), a.wert))))) : null),
    erzaehlung: (b, g, seite, p) => h('section', { className: 'm-story' }, h('div', { className: 'container-x m-story-grid' },
      h('div', null,
        b.titel ? h('h2', { className: 'm-story-headline', ...kp(p, 'titel'), dangerouslySetInnerHTML: zeile(b.titel) }) : null,
        b.text ? h(Text, { className: 'm-story-text', ...kp(p, 'text'), text: b.text }) : null,
        b.zitat ? h('blockquote', { className: 'm-story-pull', ...kp(p, 'zitat') }, b.zitat) : null,
        b.textDanach ? h(Text, { className: 'm-story-text', ...kp(p, 'textDanach'), text: b.textDanach }) : null),
      b.bild ? h('div', { className: 'm-story-bild', ...kp(p, 'bild') }, h(Bild, { src: b.bild, alt: b.bildAlt, getAsset: g })) : null)),
    helfen: (b, g, seite, p) => h('section', { className: 'm-help' }, h('div', { className: 'container-x' }, h('div', { className: 'm-help-card' },
      h('div', null,
        b.titel ? h('h2', { className: 'm-help-title', ...kp(p, 'titel'), dangerouslySetInnerHTML: zeile(b.titel) }) : null,
        b.text ? h('p', { className: 'm-help-text', ...kp(p, 'text') }, b.text) : null),
      h('div', { className: 'm-help-list' },
        ...(b.wege || []).map((w, i) => h('div', { className: 'm-help-item', key: 'w' + i, ...kp(p, 'wege.' + i + '.titel') }, h('span', { className: 'm-help-item-titel', ...kp(p, 'wege.' + i + '.titel') }, w.titel), w.text ? h('span', { className: 'm-help-item-text', ...kp(p, 'wege.' + i + '.text') }, w.text) : null)),
        ...[...(b.personen || []).map(person).filter(Boolean), ...(b.weiterePersonen || [])].map((p, i) => h('div', { className: 'm-help-item', key: 'p' + i },
          h('span', { className: 'm-help-item-titel' }, p.name), h('span', { className: 'm-help-item-text' }, [p.rolle, p.telefon].filter(Boolean).join(' · ')))))))),
    stimmen: (b, g, seite, p) => {
      const videos = (b.videos || []).filter((v) => v.video && v.sichtbar !== false);
      return videos.length ? h('section', { className: 'm-stimmen' }, h('div', { className: 'container-x m-stimmen-grid' },
        h('div', { className: 'm-stimmen-kopf' },
          b.titel ? h('h2', { className: 'm-stimmen-titel', ...kp(p, 'titel'), dangerouslySetInnerHTML: zeile(b.titel) }) : null,
          b.intro ? h('p', { className: 'm-stimmen-intro', ...kp(p, 'intro') }, b.intro) : null,
          b.hinweis && b.hinweis.ziel ? h('span', { className: 'm-stimmen-hinweis', ...kp(p, 'hinweis') }, b.hinweis.text || 'Mehr auf Instagram') : null),
        h('div', { className: 'm-stimmen-reihe' }, videos.map((v, i) => h('figure', { className: 'm-stimme', key: i, ...kp(p, 'videos.' + i + '.person') },
          h('span', { className: 'm-stimme-bild' }, v.vorschau ? h(Bild, { src: v.vorschau, alt: '', getAsset: g }) : null, h('span', { className: 'm-stimme-play' })),
          h('figcaption', { className: 'm-stimme-text' },
            v.zitat ? h('span', { className: 'm-stimme-zitat' }, '„' + v.zitat + '“') : null,
            h('span', { className: 'm-stimme-person' }, v.person),
            v.rolle ? h('span', { className: 'm-stimme-rolle' }, v.rolle) : null)))))) : null;
    },
    postkarte: (b, g, seite, p) => h('section', { className: 'm-karte' }, h('div', { className: 'container-x m-karte-grid' },
      h('div', { className: 'm-karte-text' },
        b.titel ? h('h2', { className: 'm-karte-titel', ...kp(p, 'titel'), dangerouslySetInnerHTML: zeile(b.titel) }) : null,
        b.text ? h(Text, { className: 'm-karte-body', ...kp(p, 'text'), text: b.text }) : null,
        (b.angebote || []).length ? h('dl', { className: 'm-karte-angebote', ...kp(p, 'angebote') }, b.angebote.map((a, i) => h('div', { className: 'm-karte-angebot', key: i }, h('dt', null, a.titel), h('dd', null, a.wann)))) : null,
        b.hinweis ? h('p', { className: 'm-karte-hinweis', ...kp(p, 'hinweis'), dangerouslySetInnerHTML: zeile(b.hinweis) }) : null),
      b.vorderseite ? h('div', { className: 'm-wende', ...kp(p, 'vorderseite') }, h('span', { className: 'm-wende-karte' },
        h('span', { className: 'm-wende-seite m-wende-vorn' }, h(Bild, { src: b.vorderseite, alt: b.vorderseiteAlt, getAsset: g })))) : null)),
    anruf: (b, g, seite, p) => h('section', { className: 'ka-call' }, h('div', { className: 'container-x' }, h('div', { className: 'ka-call-card' },
      h('div', null,
        h('h2', { className: 'ka-call-headline', ...kp(p, 'titel'), dangerouslySetInnerHTML: { __html: b.titel || 'Lieber direkt anrufen?' } }),
        b.text ? h('p', { className: 'ka-call-text', ...kp(p, 'text') }, b.text) : null),
      h('div', { className: 'ka-call-rows', ...kp(p, 'personen') },
        daten.telefon ? h('div', { className: 'ka-call-row' }, h('span', { className: 'ka-call-row-label' }, 'Kirchenbüro'), h('span', { className: 'ka-call-row-tel' }, h('a', { href: tel(daten.telefon) }, daten.telefon))) : null,
        ...(b.personen || []).map(person).filter((p) => p && p.telefon).map((p) => h('div', { className: 'ka-call-row', key: p.name },
          h('span', { className: 'ka-call-row-label' }, p.rolle + ' · ' + p.name), h('span', { className: 'ka-call-row-tel' }, h('a', { href: tel(p.telefon) }, p.telefon)))))))),
    wissen: (b, g, seite, p) => {
      let leute;
      if ((b.personen || []).length) leute = b.personen.map(person).filter(Boolean);
      else {
        leute = daten.personen.filter((p) => p.aktiv
          && (!(seite.gemeinden || []).length || p.gemeinden.some((x) => seite.gemeinden.includes(x)))
          && (/^Pastor/.test(p.rolle) || (!b.ohneMusik && /musik|kantor/i.test(p.rolle))));
      }
      const hw = b.hinweis || {};
      return h('section', { className: 'kasu-section kasu-wissen' }, h('div', { className: 'container-x' },
        h(KopfEinfach, { p, b }),
        h('div', { className: 'kasu-wissen__raster' },
          b.text ? h(Text, { className: 'kasu-body kasu-wissen__fragen', ...kp(p, 'text'), text: b.text }) : null,
          h('aside', { className: 'kasu-wissen__seite' },
            leute.length ? h('div', { className: 'kasu-wissen__block kasu-wissen__block--personen', ...kp(p, 'personen') },
              h('div', { className: 'kasu-wissen__titel', ...kp(p, 'personenTitel') }, b.personenTitel || 'Wer euch begleitet'),
              h('div', { className: 'kasu-wissen__personen' }, leute.map((x) => h(PersonKarte, { key: x.name, p: x, schmal: true })))) : null,
            hw.titel ? h('div', { className: 'kasu-wissen__block kasu-wissen__hinweis', ...kp(p, 'hinweis') },
              h('div', { className: 'kasu-wissen__titel', ...kp(p, 'hinweis.titel'), dangerouslySetInnerHTML: zeile(hw.titel) }),
              hw.text ? h('p', kp(p, 'hinweis.text'), hw.text) : null,
              hw.ziel ? h('a', { className: 'kasu-wissen__knopf' }, hw.zielText || 'Mehr erfahren', ' ', PFEIL) : null) : null))));
    },
    bilder: (b, g, seite, p) => ((b.bilder || []).length ? sektion('kasu-section bilder-abschnitt', h(KopfEinfach, { p, b }),
      h('div', { className: 'bilder bilder--' + (b.anordnung || 'raster'), style: b.spalten ? { '--bilder-spalten': b.spalten } : null },
        b.bilder.map((x, i) => h('figure', { className: 'bilder__feld', key: i, ...kp(p, 'bilder.' + i + '.bild'), 'data-gross': x.gross ? 'true' : null },
          h(Bild, { src: x.bild, alt: x.alt, getAsset: g }),
          x.text || x.credit ? h('figcaption', { className: 'bilder__text' }, x.text ? h('span', kp(p, 'bilder.' + i + '.text'), x.text) : null, x.credit ? h('span', { className: 'bilder__nachweis', ...kp(p, 'bilder.' + i + '.credit') }, 'Foto: ' + x.credit) : null) : null)))) : null),
    bild: (b, g, seite, p) => (b.bild ? sektion('kasu-section', h(KopfEinfach, { p, b }), h('div', { className: 'kasu-bild', ...kp(p, 'bild') }, h(Bild, { src: b.bild, alt: b.alt, getAsset: g }))) : null),
  };

  const Bausteine = ({ liste, getAsset, seite }) => h('div', null, (liste || []).map((b, i) => {
    const bau = BAUSTEINE[b && b.typ];
    const erstes = b.titel != null ? 'titel' : Object.keys(b).find((x) => x !== 'typ');
    return bau ? h('div', { key: i, ...kp('bausteine.' + i, erstes) }, bau(b, getAsset, seite, 'bausteine.' + i)) : null;
  }));

  const daten_von = (entry) => { const d = entry.get('data'); return d && d.toJS ? d.toJS() : (d || {}); };

  const mantelFarbe = (s, kinder) => h('article', { className: 'kasu', 'data-farbwelt': s.farbwelt || '', style: { '--c-this': `var(--c-${s.farbwelt || ''}, var(--fg))` } }, ...kinder);
  const mantelSchlicht = (s, kinder) => h('article', { className: 'kasu' }, ...kinder);

  // Wartet einmal auf Menschen und Bildadressen, danach zeichnet die Vorschau bei jeder Eingabe neu.
  const Vorlage = (kopf, mantel) => createClass({
    componentDidMount() { geladen.then(() => this.forceUpdate()); },
    render() {
      const s = daten_von(this.props.entry);
      return h('div', null,
        h('div', { className: 'vorschau-hinweis' }, 'Vorschau: Termine, Orte und Formulare erscheinen erst auf der Website.'),
        mantel(s, [
          kopf(s),
          h(Bausteine, { key: 'b', liste: s.bausteine, getAsset: this.props.getAsset, seite: s }),
          s.body ? h('section', { key: 't', className: 'kasu-section' }, h('div', { className: 'container-x' }, h(Text, { className: 'kasu-body', ...kp('', 'body'), text: s.body }))) : null,
        ]));
    },
  });

  const lebensfest = (s) => h('section', { key: 'k', className: 'kasu-hero' }, h('div', { className: 'container-x' },
    h('div', { className: 'kasu-hero-meta' }, h('a', null, 'Lebensfeste'), h('span', kp('', 'title'), s.title || '')),
    h('h1', { className: 'kasu-title', ...kp('', s.kachelTitel ? 'kachelTitel' : 'title'), dangerouslySetInnerHTML: zeile(s.kachelTitel || s.title) }),
    (s.lead || s.kurzbeschreibung) ? h('p', { className: 'kasu-lead', ...kp('', s.lead ? 'lead' : 'kurzbeschreibung') }, s.lead || s.kurzbeschreibung) : null));
  const einfach = (s) => h('section', { key: 'k', className: 'kasu-hero' }, h('div', { className: 'container-x' },
    s.overline ? h('div', { className: 'kasu-hero-meta', ...kp('', 'overline') }, h('span', null, s.overline)) : null,
    h('h1', { className: 'kasu-title', ...kp('', s.kachelTitel ? 'kachelTitel' : 'title'), dangerouslySetInnerHTML: zeile(s.kachelTitel || s.title) }),
    (s.motto || s.lead || s.subtitle) ? h('p', { className: 'kasu-lead', ...kp('', s.motto ? 'motto' : s.lead ? 'lead' : 'subtitle') }, s.motto || s.lead || s.subtitle) : null));

  const uebersicht = (s) => h('section', { key: 'k', className: 'kasu-hero' }, h('div', { className: 'container-x' },
    s.overline ? h('div', { className: 'kasu-hero-meta', ...kp('', 'overline') }, h('span', null, s.overline)) : null,
    h('h1', { className: 'kasu-title', ...kp('', s.kachelTitel ? 'kachelTitel' : 'title'), dangerouslySetInnerHTML: zeile(s.kachelTitel || s.title) }),
    (s.lead || s.subtitle) ? h('p', { className: 'kasu-lead', ...kp('', s.lead ? 'lead' : 'subtitle') }, s.lead || s.subtitle) : null));
  const mantelKopf = (s, kinder) => h('article', { className: 'kasu', style: { '--c-this': `var(--c-${s.kopffarbe || 'besonderes'}, var(--fg))` } }, ...kinder);

  CMS.registerPreviewTemplate('segen', Vorlage(lebensfest, mantelFarbe));
  for (const name of ['besonderes', 'geschichten', 'aktuelles', 'gemeinden', 'predigten', 'termine', 'suenndag']) {
    CMS.registerPreviewTemplate('uebersicht-' + name, Vorlage(uebersicht, mantelKopf));
  }
  CMS.registerPreviewTemplate('gemeinden', Vorlage(einfach, mantelSchlicht));
  CMS.registerPreviewTemplate('besonderes', Vorlage(einfach, mantelSchlicht));
  CMS.registerPreviewTemplate('seiten', Vorlage(einfach, mantelSchlicht));
  for (const name of ['recht-wesselburen', 'recht-helgoland']) CMS.registerPreviewTemplate(name, Vorlage(einfach, mantelSchlicht));
  window.vorschauBausteine = Object.keys(BAUSTEINE);
})();

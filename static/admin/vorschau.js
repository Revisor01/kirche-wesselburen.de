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
  CMS.registerPreviewStyle('body{background:var(--bg);margin:0}.vorschau-hinweis{font:13px/1.4 system-ui;padding:8px 16px;background:#fff6d6;color:#5a4800;border-bottom:1px solid #e6d48a}', { raw: true });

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
  const Text = ({ text, className }) => {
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
    return h('div', { className }, ...teile);
  };

  const person = (name) => daten.personen.find((p) => p.name === name);
  const tel = (t) => 'tel:' + String(t).replace(/[^+0-9]/g, '');

  const Kopf = ({ b, getAsset }) => {
    if (!(b.titel || b.label || b.bild || (b.bilder && b.bilder.length))) return null;
    return h('div', { className: 'kasu-section-kopf' },
      h('div', { className: 'kasu-section-head' },
        h('div', null,
          b.label ? h('div', { className: 'kasu-section-label' }, b.label) : null,
          b.titel ? h('h2', { className: 'kasu-section-title', dangerouslySetInnerHTML: zeile(b.titel) }) : null),
        b.intro ? h('p', { className: 'kasu-section-intro' }, b.intro) : null),
      b.bilder && b.bilder.length
        ? h('div', { className: 'kasu-section-bilder' }, b.bilder.map((x, i) => h('figure', { className: 'kasu-section-bilder__feld', key: i }, h(Bild, { src: x.bild, alt: x.alt, getAsset }))))
        : b.bild ? h('div', { className: 'kasu-section-bild' }, h(Bild, { src: b.bild, alt: b.bildAlt, getAsset })) : null);
  };

  const KopfEinfach = ({ b, label }) => (b.titel || b.label
    ? h('div', { className: 'kasu-section-head' },
      h('div', null,
        (b.label || label) ? h('div', { className: 'kasu-section-label' }, b.label || label) : null,
        b.titel ? h('h2', { className: 'kasu-section-title', dangerouslySetInnerHTML: zeile(b.titel) }) : null),
      b.intro ? h('p', { className: 'kasu-section-intro' }, b.intro) : null)
    : null);

  const sektion = (klasse, ...kinder) => h('section', { className: klasse }, h('div', { className: 'container-x' }, ...kinder));
  const platzhalter = (klasse, b, text) => sektion(klasse, h(KopfEinfach, { b }), h('p', { className: 'cd-lade' }, text));

  const BAUSTEINE = {
    karten: (b, g) => sektion('kasu-section' + (b.bild || (b.bilder && b.bilder.length) ? ' kasu-section--bild' : ''),
      h(Kopf, { b, getAsset: g }),
      (b.karten || []).length ? h('div', { className: 'kasu-highlights' }, b.karten.map((k, i) => h(k.ziel ? 'a' : 'div', { className: 'kasu-hl', key: i },
        h('div', { className: 'kasu-hl-num' }, k.kicker || String(i + 1).padStart(2, '0')),
        h('h3', { className: 'kasu-hl-title', dangerouslySetInnerHTML: zeile(k.titel) }),
        k.text ? h('p', { className: 'kasu-hl-text' }, k.text) : null,
        k.ziel ? h('span', { className: 'kasu-hl-link' }, k.zielText || 'Mehr dazu', ' ', PFEIL) : null))) : null),
    text: (b, g) => sektion('kasu-section' + (b.hellerGrund ? ' alt' : '') + (b.bild || (b.bilder && b.bilder.length) ? ' kasu-section--bild' : ''),
      h(Kopf, { b, getAsset: g }), b.text ? h(Text, { className: 'kasu-body', text: b.text }) : null),
    hinweis: (b) => sektion('kasu-section alt', h('div', { className: 'kasu-resource' },
      h('div', null,
        b.titel ? h('h3', { className: 'kasu-resource-title', dangerouslySetInnerHTML: zeile(b.titel) }) : null,
        b.text ? h('p', { className: 'kasu-resource-text' }, b.text) : null),
      b.ziel ? h('a', { className: 'kasu-resource-cta' }, b.zielText || 'Mehr erfahren', ' ', PFEIL) : null)),
    personen: (b) => {
      const p = (b.personen || []).map(person).filter(Boolean);
      return p.length ? sektion('kasu-section', h(KopfEinfach, { b, label: 'Ansprechpersonen' }),
        h('div', { className: 'kasu-contact-grid' }, p.map((x) => h('div', { className: 'kasu-contact-card', key: x.name },
          h('div', { className: 'kasu-contact-role' }, x.rolle), h('div', { className: 'kasu-contact-name' }, x.name),
          x.telefon ? h('span', { className: 'kasu-contact-tel' }, x.telefon) : null)))) : null;
    },
    termine: (b) => platzhalter('kasu-section', { label: b.label || 'Was ansteht', titel: b.titel || 'Termine', intro: b.intro }, 'Hier stehen online die Termine aus ChurchDesk.'),
    orte: (b) => platzhalter('kasu-section orte-abschnitt', { label: b.label || 'Wo das geht', titel: b.titel || 'Orte', intro: b.intro }, 'Hier stehen online die Orte aus der Verwaltung.'),
    formular: (b) => (b.adresse ? sektion('kasu-section', h(KopfEinfach, { b, label: 'Anfragen' }),
      h('span', { className: 'btn btn-solid' }, b.knopf || 'Formular öffnen')) : null),
    datenleiste: (b) => ((b.angaben || []).length ? h('section', { className: 'm-info-strip' }, h('div', { className: 'container-x m-info-grid' },
      b.angaben.map((a, i) => h('div', { className: 'm-info-item', key: i }, a.label, h('br'), h('b', null, a.wert))))) : null),
    erzaehlung: (b, g) => h('section', { className: 'm-story' }, h('div', { className: 'container-x m-story-grid' },
      h('div', null,
        b.titel ? h('h2', { className: 'm-story-headline', dangerouslySetInnerHTML: zeile(b.titel) }) : null,
        b.text ? h(Text, { className: 'm-story-text', text: b.text }) : null,
        b.zitat ? h('blockquote', { className: 'm-story-pull' }, b.zitat) : null,
        b.textDanach ? h(Text, { className: 'm-story-text', text: b.textDanach }) : null),
      b.bild ? h('div', { className: 'm-story-bild' }, h(Bild, { src: b.bild, alt: b.bildAlt, getAsset: g })) : null)),
    helfen: (b) => h('section', { className: 'm-help' }, h('div', { className: 'container-x' }, h('div', { className: 'm-help-card' },
      h('div', null,
        b.titel ? h('h2', { className: 'm-help-title', dangerouslySetInnerHTML: zeile(b.titel) }) : null,
        b.text ? h('p', { className: 'm-help-text' }, b.text) : null),
      h('div', { className: 'm-help-list' },
        ...(b.wege || []).map((w, i) => h('div', { className: 'm-help-item', key: 'w' + i }, h('span', { className: 'm-help-item-titel' }, w.titel), w.text ? h('span', { className: 'm-help-item-text' }, w.text) : null)),
        ...[...(b.personen || []).map(person).filter(Boolean), ...(b.weiterePersonen || [])].map((p, i) => h('div', { className: 'm-help-item', key: 'p' + i },
          h('span', { className: 'm-help-item-titel' }, p.name), h('span', { className: 'm-help-item-text' }, [p.rolle, p.telefon].filter(Boolean).join(' · ')))))))),
    anruf: (b) => h('section', { className: 'ka-call' }, h('div', { className: 'container-x' }, h('div', { className: 'ka-call-card' },
      h('div', null,
        h('h2', { className: 'ka-call-headline', dangerouslySetInnerHTML: { __html: b.titel || 'Lieber direkt anrufen?' } }),
        b.text ? h('p', { className: 'ka-call-text' }, b.text) : null),
      h('div', { className: 'ka-call-rows' },
        daten.telefon ? h('div', { className: 'ka-call-row' }, h('span', { className: 'ka-call-row-label' }, 'Kirchenbüro'), h('span', { className: 'ka-call-row-tel' }, h('a', { href: tel(daten.telefon) }, daten.telefon))) : null,
        ...(b.personen || []).map(person).filter((p) => p && p.telefon).map((p) => h('div', { className: 'ka-call-row', key: p.name },
          h('span', { className: 'ka-call-row-label' }, p.rolle + ' · ' + p.name), h('span', { className: 'ka-call-row-tel' }, h('a', { href: tel(p.telefon) }, p.telefon)))))))),
    wissen: (b, g, seite) => {
      let leute;
      if ((b.personen || []).length) leute = b.personen.map(person).filter(Boolean);
      else {
        leute = daten.personen.filter((p) => p.aktiv
          && (!(seite.gemeinden || []).length || p.gemeinden.some((x) => seite.gemeinden.includes(x)))
          && (/^Pastor/.test(p.rolle) || (!b.ohneMusik && /musik|kantor/i.test(p.rolle))));
      }
      const hw = b.hinweis || {};
      return h('section', { className: 'kasu-section kasu-wissen' }, h('div', { className: 'container-x' },
        h(KopfEinfach, { b }),
        h('div', { className: 'kasu-wissen__raster' },
          b.text ? h(Text, { className: 'kasu-body kasu-wissen__fragen', text: b.text }) : null,
          h('aside', { className: 'kasu-wissen__seite' },
            leute.length ? h('div', { className: 'kasu-wissen__block' },
              h('div', { className: 'kasu-wissen__titel' }, b.personenTitel || 'Wer euch begleitet'),
              h('ul', { className: 'kasu-wissen__kreise' }, leute.map((p) => h('li', { key: p.name, title: p.name + (p.rolle ? ' · ' + p.rolle : '') },
                p.bild ? h('picture', null, h('img', { src: p.bild, alt: '' })) : null)))) : null,
            hw.titel ? h('div', { className: 'kasu-wissen__block kasu-wissen__hinweis' },
              h('div', { className: 'kasu-wissen__titel', dangerouslySetInnerHTML: zeile(hw.titel) }),
              hw.text ? h('p', null, hw.text) : null,
              hw.ziel ? h('a', { className: 'kasu-wissen__knopf' }, hw.zielText || 'Mehr erfahren', ' ', PFEIL) : null) : null))));
    },
    bilder: (b, g) => ((b.bilder || []).length ? sektion('kasu-section bilder-abschnitt', h(KopfEinfach, { b }),
      h('div', { className: 'bilder bilder--' + (b.anordnung || 'raster'), style: b.spalten ? { '--bilder-spalten': b.spalten } : null },
        b.bilder.map((x, i) => h('figure', { className: 'bilder__feld', key: i, 'data-gross': x.gross ? 'true' : null },
          h(Bild, { src: x.bild, alt: x.alt, getAsset: g }),
          x.text || x.credit ? h('figcaption', { className: 'bilder__text' }, x.text ? h('span', null, x.text) : null, x.credit ? h('span', { className: 'bilder__nachweis' }, 'Foto: ' + x.credit) : null) : null)))) : null),
    bild: (b, g) => (b.bild ? sektion('kasu-section', h(KopfEinfach, { b }), h('div', { className: 'kasu-bild' }, h(Bild, { src: b.bild, alt: b.alt, getAsset: g }))) : null),
  };

  const Bausteine = ({ liste, getAsset, seite }) => h('div', null, (liste || []).map((b, i) => {
    const bau = BAUSTEINE[b && b.typ];
    return bau ? h('div', { key: i }, bau(b, getAsset, seite)) : null;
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
          s.body ? h('section', { key: 't', className: 'kasu-section' }, h('div', { className: 'container-x' }, h(Text, { className: 'kasu-body', text: s.body }))) : null,
        ]));
    },
  });

  const lebensfest = (s) => h('section', { key: 'k', className: 'kasu-hero' }, h('div', { className: 'container-x' },
    h('div', { className: 'kasu-hero-meta' }, h('a', null, 'Lebensfeste'), h('span', null, String(Math.floor((s.weight || 10) / 10)).padStart(2, '0') + ' — ' + (s.title || ''))),
    h('h1', { className: 'kasu-title', dangerouslySetInnerHTML: zeile(s.kachelTitel || s.title) }),
    (s.lead || s.kurzbeschreibung) ? h('p', { className: 'kasu-lead' }, s.lead || s.kurzbeschreibung) : null));
  const einfach = (s) => h('section', { key: 'k', className: 'kasu-hero' }, h('div', { className: 'container-x' },
    s.kicker ? h('div', { className: 'kasu-hero-meta' }, h('span', null, s.kicker)) : null,
    h('h1', { className: 'kasu-title', dangerouslySetInnerHTML: zeile(s.kachelTitel || s.title) }),
    (s.motto || s.lead || s.subtitle) ? h('p', { className: 'kasu-lead' }, s.motto || s.lead || s.subtitle) : null));

  CMS.registerPreviewTemplate('segen', Vorlage(lebensfest, mantelFarbe));
  CMS.registerPreviewTemplate('gemeinden', Vorlage(einfach, mantelSchlicht));
  CMS.registerPreviewTemplate('besonderes', Vorlage(einfach, mantelSchlicht));
  CMS.registerPreviewTemplate('seiten', Vorlage(einfach, mantelSchlicht));
  window.vorschauBausteine = Object.keys(BAUSTEINE);
})();

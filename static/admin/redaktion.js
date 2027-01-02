// Hilfen der Redaktion: Zwischenüberschriften, die nichts speichern, die Fragen-Shortcodes als Formular und die Hilfeseite.
(() => {
  const h = window.h;
  const stil = document.createElement('style');
  stil.textContent = '.field[data-field-type="abschnitt"]>header,.field[data-field-type="abschnitt"] .footer{display:none}'
    + '.field[data-field-type="abschnitt"]{padding-top:8px;border-top:none}';
  document.head.appendChild(stil);
  const Abschnitt = ({ field }) => {
    const f = field && field.toJS ? field.toJS() : (field || {});
    return h('div', {
      style: {
        margin: '24px 0 0', padding: '12px 16px', borderRadius: '8px',
        background: 'color-mix(in srgb, #B8432A 10%, transparent)', borderLeft: '4px solid #B8432A',
        font: '600 16px/1.3 system-ui, sans-serif',
      },
    }, f.label || '', f.hint ? h('div', { style: { font: '400 13px/1.45 system-ui, sans-serif', opacity: 0.8, marginTop: '4px' } }, f.hint) : null);
  };
  window.CMS.registerFieldType('abschnitt', Abschnitt, () => null);

  // Hugo-Shortcodes fragen/frage; ohne diese Bausteine sähe die Redaktion nur Code.
  window.CMS.registerEditorComponent({
    id: 'fragen-anfang',
    label: 'Fragenliste: Anfang',
    fields: [],
    pattern: /\{\{< fragen >\}\}/,
    fromBlock: () => ({}),
    toBlock: () => '{{< fragen >}}',
    toPreview: () => '',
  });
  window.CMS.registerEditorComponent({
    id: 'frage',
    label: 'Häufige Frage',
    fields: [
      { name: 'titel', label: 'Frage', widget: 'string', hint: 'Steht fett in der aufklappbaren Zeile.' },
      { name: 'antwort', label: 'Antwort', widget: 'text', hint: 'Erscheint, wenn man die Frage aufklappt. Sternchen für *kursiv* gehen.' },
    ],
    pattern: /\{\{< frage titel="([^"]*)" >\}\}\s*([\s\S]*?)\s*\{\{< \/frage >\}\}/,
    fromBlock: (m) => ({ titel: m[1], antwort: m[2] }),
    toBlock: ({ titel, antwort }) => `{{< frage titel="${String(titel || '').replace(/"/g, '“')}" >}}\n${String(antwort || '').trim()}\n{{< /frage >}}`,
    toPreview: ({ titel, antwort }) => `<details class="frage"><summary>${titel || ''}</summary><div class="frage__antwort">${antwort || ''}</div></details>`,
  });
  window.CMS.registerEditorComponent({
    id: 'fragen-ende',
    label: 'Fragenliste: Ende',
    fields: [],
    pattern: /\{\{< \/fragen >\}\}/,
    fromBlock: () => ({}),
    toBlock: () => '{{< /fragen >}}',
    toPreview: () => '',
  });

  // Die Hilfeseite steht neben Inhalten und Dateien; wer zum ersten Mal hier ist, findet dort, was wo gepflegt wird.
  const HILFE = [
    ['Speichern und veröffentlichen', [
      '„Entwurf speichern“ legt Ihre Änderung beiseite. Auf der Website ändert sich dadurch noch nichts.',
      '„Veröffentlichen“ stellt die gespeicherte Änderung online. Nach ein bis zwei Minuten ist sie auf der Website zu sehen.',
      'Was gespeichert, aber noch nicht veröffentlicht ist, steht oben unter „Entwürfe“. Dort lässt es sich später veröffentlichen oder verwerfen.',
      'Der Haken „Entwurf“ in manchen Formularen ist etwas anderes: Mit ihm bleibt eine Seite auch nach dem Veröffentlichen unsichtbar, bis der Haken wieder entfernt wird.',
    ]],
    ['Was Sie hier pflegen', [
      'Startseite: Satz und Bild ganz oben.',
      'Was uns besonders macht: die Markenzeichen wie Mohltied, jedes mit eigener Seite und Kachel.',
      'Geschichten: erlebte Momente, groß erzählt. Sie stehen auf der Startseite und bei den Lebensfesten.',
      'Aktuelles: Neuigkeiten mit Datum, etwa Spenden, Kita oder Bauarbeiten.',
      'Gemeinden und Segen: die Seiten der Gemeinden und der Lebensfeste (Taufe, Trauung, Abschied …).',
      'Predigten: nachbearbeiten und ergänzen.',
      'Weitere Seiten: etwa Musik, Kita, Impressum.',
      'Sünndag: die Hefte des Magazins.',
      'Verwaltung: Menschen, Büros, Fußzeile und der Schalter, welche Gemeinden erscheinen.',
    ]],
    ['Was nicht hier, sondern in ChurchDesk gepflegt wird', [
      'Termine und Gottesdienste: Sie erscheinen von selbst im Kalender, auf der Startseite und auf den Gemeindeseiten.',
      'Blog-Beiträge: Sie erscheinen von selbst unter „Aktuelles“.',
      'Meldungen: Sie erscheinen von selbst auf der Startseite und oben auf der Seite „Aktuelles“.',
      'Neue Predigten: Sie werden in ChurchDesk angelegt und kommen von dort hierher.',
    ]],
    ['Stichworte in ChurchDesk-Terminen', [
      'Stichworte stehen in der Kurzbeschreibung des Termins in einer eigenen Zeile, die mit „KAT:“ beginnt, mehrere mit Komma getrennt, etwa „KAT: Highlight, Ausgebucht“. Die Zeile selbst erscheint nicht auf der Website.',
      '„Highlight“: Der Termin steht ab sechs Wochen vor seinem Tag auf der Startseite ganz vorn und läuft im großen Bildwechsel oben mit. Höchstens drei Termine zugleich.',
      '„Slider“: Der Termin läuft ab sofort im Bildwechsel oben mit, ohne vorn zu stehen.',
      '„Ausgebucht“ und „Geändert“: Der Termin trägt überall die passende Marke.',
      'Eine Zeile „ANMELDUNG:“ mit einer Adresse, die mit https:// beginnt, einer Mailadresse oder „tel:“ und der Nummer ohne Leerzeichen: Der Termin trägt die Marke „Mit Anmeldung“, seine Seite den Knopf „Anmelden“.',
      'Eine Zeile „URL:“ mit einer Adresse: Der Knopf im Bildwechsel führt dorthin statt auf die Seite des Termins, etwa „URL: /besonderes/mohltied/“.',
      'Absage: „Abgesagt:“, „Fällt aus:“ oder „Entfällt:“ vor den Titel schreiben oder den Termin in ChurchDesk absagen. Er bleibt mit der Marke „Fällt aus“ im Kalender stehen und wird nirgends mehr beworben.',
    ]],
    ['Stichworte in ChurchDesk-Beiträgen', [
      'Auch bei Beiträgen steht die Zeile „KAT:“ in der Kurzbeschreibung. Der Beitrag braucht außerdem die Kategorie der Gemeinde, sonst erscheint er nirgends.',
      '„KAT: Blog“: Der Beitrag erscheint unter „Aktuelles“.',
      '„KAT: Meldung“: Der Beitrag erscheint als Meldung auf der Startseite und oben auf der Seite „Aktuelles“, mit Datum, Titel und dem ersten Satz der Kurzbeschreibung. Er gilt 14 Tage, danach steht er zwölf Monate unter „Vergangene Meldungen“.',
      'Eine eigene Zeile „BIS:“ mit einem Datum, etwa „BIS: 10.1.2027“: Die Meldung gilt bis zum Ende dieses Tages statt 14 Tage. Das Ablaufdatum von ChurchDesk bitte nur setzen, wenn die Meldung danach ganz verschwinden soll, auch aus den vergangenen Meldungen.',
      '„KAT: Meldung, Wichtig“: Die Meldung steht zusätzlich als schmales Band auf jeder Seite, bis sie abläuft. Es erscheint immer nur eine, die neueste. Bitte sparsam verwenden, etwa für einen verlegten Gottesdienst.',
      'Eine Meldung erscheint nicht zusätzlich als Blog-Beitrag, auch wenn „Blog“ dabeisteht.',
    ]],
    ['Bilder', [
      'Alles, was Sie hochladen, ist öffentlich einsehbar, auch bevor es auf einer Seite steht.',
      'Bitte nur Bilder hochladen, auf denen niemand zu erkennen ist oder deren Veröffentlichung die Abgebildeten zugestimmt haben. Bei Kindern und Jugendlichen braucht es immer die Zustimmung der Sorgeberechtigten.',
      'Zu jedem Bild gehört der Bildnachweis: Wer hat das Foto gemacht?',
    ]],
  ];
  const Hilfe = () => h('div', { style: { maxWidth: '720px', margin: '0 auto', padding: '32px 24px 64px', font: '400 16px/1.55 system-ui, sans-serif' } },
    h('h2', { style: { font: '600 26px/1.2 system-ui, sans-serif', margin: '0 0 8px' } }, 'So pflegen Sie die Website'),
    ...HILFE.map(([titel, punkte]) => h('section', { key: titel },
      h('h3', { style: { font: '600 18px/1.3 system-ui, sans-serif', margin: '32px 0 8px' } }, titel),
      h('ul', { style: { margin: 0, paddingLeft: '20px' } }, ...punkte.map((punkt) => h('li', { key: punkt, style: { margin: '6px 0' } }, punkt))))));
  window.CMS.registerCustomPage({ id: 'hilfe', label: 'Hilfe', icon: 'help', component: Hilfe });
})();

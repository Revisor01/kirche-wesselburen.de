// Hilfen im Bearbeitungsbereich: Zwischenüberschriften, die nichts speichern, und die Fragen-Shortcodes als Formular.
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
})();

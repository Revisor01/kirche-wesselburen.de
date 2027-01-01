#!/usr/bin/env python3
"""Prüft, ob jedes Feld, das ein Layout auswertet, auch im CMS pflegbar ist.

Hintergrund: In der Schwester-Website Hennstedt fehlten fünf solcher Felder
in der Redaktionsoberfläche — darunter der Bildnachweis. Folge: 20 von 30
Bildern ohne Nachweis, weil ihn niemand eintragen konnte.

Aufruf:  python3 scripts/pruefe-cms-felder.py
"""
import re, glob, sys, yaml

# Felder aus den Layouts
layout = set()
for datei in glob.glob('layouts/**/*.html', recursive=True):
    text = open(datei, encoding='utf-8').read()
    # site.Params.* sind Site-Einstellungen aus hugo.toml, keine Seitenfelder
    text = re.sub(r'\bsite\.Params\.[A-Za-z0-9_.]*', '', text)
    layout |= set(re.findall(r'\.Params\.([A-Za-z][A-Za-z0-9_]*)', text))

# Site-weite Einstellungen zählen nicht — die stehen in hugo.toml
site = set(re.findall(r'^\s*([a-zA-Z][A-Za-z0-9_]*)\s*=',
                      open('hugo.toml', encoding='utf-8').read(), re.M))

# Menü-Steuerung gehört ebenfalls in hugo.toml, nicht ins CMS
menue = {'childrenFrom', 'childrenFirst'}

pruefen = layout - site - menue

cms = set()
konfig = yaml.safe_load(open('static/admin/config.yml', encoding='utf-8'))
for sammlung in konfig['collections']:
    for feld in sammlung.get('fields', []):
        cms.add(feld['name'])
    for datei in sammlung.get('files', []):
        for feld in datei.get('fields', []):
            cms.add(feld['name'])
            # Eine Liste mit root: true ist die ganze Datei; ihre Einträge können eigene Seiten werden.
            if feld.get('root'):
                cms |= {f['name'] for f in feld.get('fields', [])}

# Kurzform {label: A, B, value: c} zerfaellt in YAML am Komma; das leere Restfeld
# laesst die Redaktionsoberflaeche die ganze Konfiguration verwerfen.
ERLAUBT = {'label', 'value'}
kaputt = []

def pruefe_optionen(o, pfad=''):
    if isinstance(o, dict):
        for eintrag in o.get('options', []) or []:
            if isinstance(eintrag, dict):
                for schluessel, wert in eintrag.items():
                    if schluessel not in ERLAUBT and wert is None:
                        kaputt.append((pfad or o.get('name', '?'), schluessel, eintrag))
        for schluessel, wert in o.items():
            pruefe_optionen(wert, o.get('name', pfad))
    elif isinstance(o, list):
        for eintrag in o:
            pruefe_optionen(eintrag, pfad)

pruefe_optionen(konfig)

# Ein Komma in der Kurzform {name: …, hint: A, B} erzeugt ein Feld ohne Wert; die Redaktion übergeht es mit einer Warnung.
def pruefe_kurzform(o):
    if isinstance(o, dict):
        if 'widget' in o:
            for schluessel, wert in o.items():
                if wert is None:
                    kaputt.append((o.get('name', '?'), schluessel, o))
        for wert in o.values():
            pruefe_kurzform(wert)
    elif isinstance(o, list):
        for eintrag in o:
            pruefe_kurzform(eintrag)

pruefe_kurzform(konfig)
if kaputt:
    print('Diese Auswahlfelder sind durch ein Komma im Text zerfallen:')
    for feld, schluessel, eintrag in kaputt:
        print(f'  - {feld}: unerwartetes Feld {schluessel!r} in {eintrag}')
    print('\nDie Beschriftung in Blockform schreiben (label: und value: je')
    print('eigene Zeile) statt in der Kurzform mit geschweiften Klammern.')
    sys.exit(1)

# Ein Filter auf ein nicht angelegtes Feld lässt die Redaktionsoberfläche die Sammlung verwerfen.
falscher_filter = [
    (s['name'], s['filter']['field']) for s in konfig['collections']
    if 'filter' in s and s['filter'].get('field') not in {f['name'] for f in s.get('fields', [])}
]
if falscher_filter:
    print('Diese Sammlungen filtern nach einem Feld, das sie nicht haben:')
    for name, feld in falscher_filter:
        print(f'  - {name}: {feld!r}')
    sys.exit(1)

# Listen mit Typen lesen den Typ aus `typeKey` (Vorgabe `type`); fehlt er im Inhalt, zeigt die Redaktion den Baustein nicht an.
typlisten = {}
def sammle_typlisten(o):
    if isinstance(o, dict):
        if o.get('widget') == 'list' and 'types' in o:
            typlisten[o['name']] = (o.get('typeKey', 'type'), {t['name'] for t in o['types']})
        for wert in o.values():
            sammle_typlisten(wert)
    elif isinstance(o, list):
        for eintrag in o:
            sammle_typlisten(eintrag)
sammle_typlisten(konfig)
unbekannt = []
for datei in glob.glob('content/**/*.md', recursive=True):
    teile = open(datei, encoding='utf-8').read().split('---', 2)
    if len(teile) < 3:
        continue
    kopf = yaml.safe_load(teile[1]) or {}
    for liste, (schluessel, typen) in typlisten.items():
        for i, eintrag in enumerate(kopf.get(liste) or []):
            if not isinstance(eintrag, dict) or eintrag.get(schluessel) not in typen:
                unbekannt.append(f'{datei}: {liste}.{i} ohne gültiges {schluessel!r}')
if unbekannt:
    print('Diese Listeneinträge kann die Redaktion keinem Typ zuordnen:')
    for zeile in unbekannt[:20]:
        print(f'  - {zeile}')
    sys.exit(1)

# Jedes sichtbare Feld sagt, wo es auf der Seite erscheint; ohne Hinweis rät die Redaktion.
ohne_hinweis = []
def sammle_ohne_hinweis(felder, pfad):
    for f in felder or []:
        if f.get('widget') == 'hidden':
            continue
        name = f"{pfad}/{f['name']}"
        if not f.get('hint'):
            ohne_hinweis.append(name)
        sammle_ohne_hinweis(f.get('fields'), name)
        if f.get('field'):
            sammle_ohne_hinweis([f['field']], name)
        for t in f.get('types') or []:
            sammle_ohne_hinweis(t.get('fields'), f"{name}<{t['name']}>")
for sammlung in konfig['collections']:
    sammle_ohne_hinweis(sammlung.get('fields'), sammlung['name'])
    for datei in sammlung.get('files') or []:
        sammle_ohne_hinweis(datei.get('fields'), f"{sammlung['name']}:{datei['name']}")
if ohne_hinweis:
    print('Diese Felder sagen nicht, wo sie auf der Seite erscheinen (hint fehlt):')
    for name in sorted(set(ohne_hinweis))[:30]:
        print(f'  - {name}')
    sys.exit(1)

# Die Redaktion zeigt die Beschreibung einer Sammlung einzeilig und schneidet den Rest ab; an Dateien kennt sie keine.
beschreibung = [f"{s['name']}: fehlt" for s in konfig['collections'] if not s.get('description')]
beschreibung += [f"{s['name']}: {len(s['description'])} Zeichen" for s in konfig['collections'] if len(s.get('description') or '') > 110]
beschreibung += [f"{s['name']}/{d['name']}: an einer Datei wirkungslos" for s in konfig['collections'] for d in s.get('files') or [] if 'description' in d]
if beschreibung:
    print('Jede Sammlung braucht eine Beschreibung von höchstens 110 Zeichen:')
    for zeile in beschreibung:
        print(f'  - {zeile}')
    sys.exit(1)

# Hochgeladene Bilder liegen öffentlich; jedes Bildfeld erinnert deshalb an Einwilligung und Nachweis.
BILDHINWEIS = 'Bitte nur Bilder, auf denen niemand zu erkennen ist oder deren Veröffentlichung die Abgebildeten zugestimmt haben (bei Kindern und Jugendlichen immer die Sorgeberechtigten). Bildnachweis eintragen.'
ohne_bildhinweis = []
def sammle_bildfelder(o, pfad=''):
    if isinstance(o, dict):
        hier = f"{pfad}/{o['name']}" if isinstance(o.get('name'), str) else pfad
        if o.get('widget') == 'image' and not str(o.get('hint', '')).endswith(BILDHINWEIS):
            ohne_bildhinweis.append(hier)
        for wert in o.values():
            sammle_bildfelder(wert, hier)
    elif isinstance(o, list):
        for eintrag in o:
            sammle_bildfelder(eintrag, pfad)
sammle_bildfelder(konfig['collections'])
if ohne_bildhinweis:
    print('Diesen Bildfeldern fehlt am Ende des Hinweises der gemeinsame Satz zu Einwilligung und Bildnachweis:')
    for name in sorted(set(ohne_bildhinweis)):
        print(f'  - {name}')
    print(f'\nDer Satz: {BILDHINWEIS}')
    sys.exit(1)

# Ein leeres Pflichtfeld in vorhandenem Inhalt sperrt das Speichern der ganzen Seite in der Redaktion.
def ist_leer(wert):
    return wert is None or wert == '' or wert == []

def pruefe_pflicht(felder, daten, pfad, fehler):
    for f in felder or []:
        if f.get('widget') in ('hidden', 'boolean', 'abschnitt'):
            continue
        wert = daten.get(f['name']) if isinstance(daten, dict) else None
        if f.get('required', True) and ist_leer(wert):
            fehler.append(f"{pfad}: {f['name']}")
        if isinstance(wert, dict) and f.get('fields'):
            pruefe_pflicht(f['fields'], wert, f"{pfad}.{f['name']}", fehler)
        if isinstance(wert, list):
            for i, eintrag in enumerate(wert):
                stelle = f"{pfad}.{f['name']}.{i}"
                if f.get('types') and isinstance(eintrag, dict):
                    typ = next((t for t in f['types'] if t['name'] == eintrag.get(f.get('typeKey', 'type'))), None)
                    if typ:
                        pruefe_pflicht(typ.get('fields'), eintrag, stelle, fehler)
                elif f.get('fields') and isinstance(eintrag, dict):
                    pruefe_pflicht(f['fields'], eintrag, stelle, fehler)
                elif f.get('field') and f['field'].get('required', True) and ist_leer(eintrag):
                    fehler.append(stelle)

def lies_inhalt(datei):
    text = open(datei, encoding='utf-8').read()
    if datei.endswith('.md'):
        teile = text.split('---', 2)
        kopf = yaml.safe_load(teile[1]) or {}
        kopf['body'] = teile[2].strip()
        return kopf
    return yaml.safe_load(text)

pflicht_fehler = []
for sammlung in konfig['collections']:
    if sammlung.get('folder'):
        for datei in sorted(glob.glob(f"{sammlung['folder']}/*.md")):
            if not datei.endswith('/_index.md'):
                pruefe_pflicht(sammlung['fields'], lies_inhalt(datei), datei, pflicht_fehler)
    for eintrag in sammlung.get('files') or []:
        daten = lies_inhalt(eintrag['file'])
        felder = eintrag.get('fields') or []
        # Eine Liste mit root: true ist die ganze Datei.
        if len(felder) == 1 and felder[0].get('root'):
            daten = {felder[0]['name']: daten}
        pruefe_pflicht(felder, daten, eintrag['file'], pflicht_fehler)
if pflicht_fehler:
    print('Diese Pflichtfelder sind in vorhandenen Seiten leer; die Redaktion speichert die Seite dann nicht:')
    for zeile in pflicht_fehler[:30]:
        print(f'  - {zeile}')
    print('\nFeld auf required: false setzen oder den Inhalt ergänzen.')
    sys.exit(1)

fehlend = sorted(pruefen - cms)
if fehlend:
    print('Diese Felder werten die Layouts aus, aber im CMS fehlt ein Eingabefeld:')
    for feld in fehlend:
        print(f'  - {feld}')
    print('\nEntweder ein Feld in static/admin/config.yml ergänzen oder,')
    print('falls es bewusst nicht redaktionell gepflegt wird, hier ausnehmen.')
    sys.exit(1)

# Umgekehrt: ein CMS-Feld, das keine Vorlage und kein Skript liest, läuft für die Redaktion ins Leere.
REDAKTIONSVERMERKE = {'geschichten.namensform', 'geschichten.socialText'}
quelltext = '\n'.join(open(f, encoding='utf-8').read() for f in
                      glob.glob('layouts/**/*.html', recursive=True) + glob.glob('content/**/_content.gotmpl', recursive=True) + glob.glob('assets/js/*.js') + glob.glob('static/admin/*.js'))
ins_leere = set()


def ohne_wirkung(felder, pfad):
    for f in felder or []:
        name = f.get('name')
        if not name or f.get('widget') in ('hidden', 'abschnitt'):
            continue
        if name not in ('body', 'title', 'draft', 'weight', 'date') and not re.search(
                r'\.' + re.escape(name) + r'\b|"' + re.escape(name) + r'"', quelltext):
            if f'{pfad}.{name}' not in REDAKTIONSVERMERKE:
                ins_leere.add(f'{pfad}.{name}')
        ohne_wirkung(f.get('fields'), f'{pfad}.{name}')
        for typ in f.get('types') or []:
            ohne_wirkung(typ.get('fields'), f"{pfad}.{name}[{typ.get('name', '')}]")


for sammlung in konfig['collections']:
    ohne_wirkung(sammlung.get('fields'), sammlung['name'])
    for eintrag in sammlung.get('files') or []:
        ohne_wirkung(eintrag.get('fields'), f"{sammlung['name']}/{eintrag['name']}")
if ins_leere:
    print('Diese CMS-Felder liest keine Vorlage; was die Redaktion dort einträgt, erscheint nirgends:')
    for feld in sorted(ins_leere):
        print(f'  - {feld}')
    sys.exit(1)

# Jede Inhaltsdatei gehört zu einer Sammlung; _index.md blendet die Redaktion in Ordnern aus, sie braucht einen Dateieintrag.
erreichbar = set()
for sammlung in konfig['collections']:
    if sammlung.get('folder'):
        erreichbar |= {d for d in glob.glob(f"{sammlung['folder']}/*.md") if not d.endswith('/_index.md')}
    erreichbar |= {e['file'] for e in sammlung.get('files') or []}
unerreichbar = sorted(set(glob.glob('content/**/*.md', recursive=True)) - erreichbar)
if unerreichbar:
    print('Diese Seiten kann die Redaktion nicht öffnen:')
    for datei in unerreichbar:
        print(f'  - {datei}')
    sys.exit(1)

# Je Sammlung: Felder, die ihre Seitenvorlage selbst auswertet, müssen in genau diesem Formular stehen.
VORLAGEN = {
    'gemeinden': 'layouts/gemeinden/single.html',
    'besonderes': 'layouts/projekt/single.html',
    'segen': 'layouts/segen/single.html',
    'predigten': 'layouts/predigt/single.html',
}
luecken = []
for sammlung in konfig['collections']:
    vorlage = VORLAGEN.get(sammlung['name'])
    if not vorlage:
        continue
    text = re.sub(r'\bsite\.Params\.[A-Za-z0-9_.]*', '', open(vorlage, encoding='utf-8').read())
    gelesen = set(re.findall(r'(?<![A-Za-z$])(?:\$\.|\.)Params\.([A-Za-z][A-Za-z0-9_]*)', text)) - site
    felder = {f['name'] for f in sammlung.get('fields', [])}
    luecken += [f"{sammlung['name']}: {feld}" for feld in sorted(gelesen - felder)]
if luecken:
    print('Diese Felder wertet die Seitenvorlage aus, ihr Formular bietet sie aber nicht an:')
    for zeile in luecken:
        print(f'  - {zeile}')
    sys.exit(1)

# Je Datei und Sammlung, auch in der Tiefe: eine Angabe ohne Feld im eigenen Formular kann niemand pflegen.
ohne_feld, ohne_option = [], []
def kopf_von(datei):
    teile = open(datei, encoding='utf-8').read().split('---', 2)
    return (yaml.safe_load(teile[1]) or {}) if len(teile) == 3 else {}

def pruefe_schluessel(felder, daten, pfad):
    bekannt = {f['name']: f for f in felder or []}
    for schluessel, wert in (daten or {}).items():
        feld = bekannt.get(schluessel)
        if feld is None:
            ohne_feld.append(f'{pfad}: {schluessel}')
        elif feld.get('widget') == 'select' and feld.get('options'):
            erlaubt = {o['value'] if isinstance(o, dict) else o for o in feld['options']}
            ohne_option.extend(f'{pfad}: {schluessel} = {w!r}' for w in (wert if isinstance(wert, list) else [wert])
                               if w not in erlaubt and w not in ('', None))
        elif isinstance(wert, dict) and feld.get('fields'):
            pruefe_schluessel(feld['fields'], wert, f'{pfad}.{schluessel}')
        elif isinstance(wert, list):
            for i, eintrag in enumerate(wert):
                if not isinstance(eintrag, dict):
                    continue
                stelle = f'{pfad}.{schluessel}.{i}'
                if feld.get('types'):
                    typfeld = feld.get('typeKey', 'type')
                    typ = next((t for t in feld['types'] if t['name'] == eintrag.get(typfeld)), None)
                    if typ:
                        pruefe_schluessel(typ.get('fields'), {k: v for k, v in eintrag.items() if k != typfeld}, f"{stelle}<{typ['name']}>")
                elif feld.get('fields'):
                    pruefe_schluessel(feld['fields'], eintrag, stelle)

for sammlung in konfig['collections']:
    if sammlung.get('folder'):
        for datei in sorted(glob.glob(f"{sammlung['folder']}/*.md")):
            if not datei.endswith('/_index.md'):
                pruefe_schluessel(sammlung['fields'], kopf_von(datei), datei)
    for eintrag in sammlung.get('files') or []:
        felder = eintrag.get('fields') or []
        daten = kopf_von(eintrag['file']) if eintrag['file'].endswith('.md') else yaml.safe_load(open(eintrag['file'], encoding='utf-8'))
        if len(felder) == 1 and felder[0].get('root'):
            daten = {felder[0]['name']: daten}
        pruefe_schluessel(felder, daten, eintrag['file'])
# Der Baustein „Erzählung“ zeigt Label und Zitatquelle nicht an; ein Feld dafür liefe ins Leere.
OHNE_ANZEIGE = {'content/musik.md.bausteine[]<erzaehlung>: label', 'content/musik.md.bausteine[]<erzaehlung>: zitatQuelle'}
ohne_feld = sorted({re.sub(r'\.\d+', '[]', z) for z in ohne_feld} - OHNE_ANZEIGE)
if ohne_feld:
    print('Diese Angaben haben kein Feld im Formular ihrer Datei oder Sammlung; die Redaktion kann sie nicht pflegen:')
    for zeile in ohne_feld:
        print(f'  - {zeile}')
    sys.exit(1)

# Ein Wert, den die Auswahl nicht kennt, zeigt die Redaktion als leer an.
if ohne_option:
    print('Diese Werte stehen im Inhalt, fehlen aber in der Auswahl ihres Feldes:')
    for zeile in sorted({re.sub(r'\.\d+', '[]', z) for z in ohne_option}):
        print(f'  - {zeile}')
    sys.exit(1)

# Datendateien ohne Formular sind nur hier ausgenommen, wenn sie Technik sind und keine Inhalte.
NUR_TECHNIK = {'data/weiterleitungen.yaml'}
ohne_formular = sorted(set(glob.glob('data/*.yaml')) - NUR_TECHNIK
                       - {e['file'] for s in konfig['collections'] for e in s.get('files') or []})
if ohne_formular:
    print('Diese Datendateien haben kein Formular in der Redaktion:')
    for datei in ohne_formular:
        print(f'  - {datei}')
    sys.exit(1)

print(f'Alle {len(pruefen)} redaktionellen Felder sind im CMS pflegbar, kein CMS-Feld läuft ins Leere.')

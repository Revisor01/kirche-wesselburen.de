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

fehlend = sorted(pruefen - cms)
if fehlend:
    print('Diese Felder werten die Layouts aus, aber im CMS fehlt ein Eingabefeld:')
    for feld in fehlend:
        print(f'  - {feld}')
    print('\nEntweder ein Feld in static/admin/config.yml ergänzen oder,')
    print('falls es bewusst nicht redaktionell gepflegt wird, hier ausnehmen.')
    sys.exit(1)

print(f'Alle {len(pruefen)} redaktionellen Felder sind im CMS pflegbar.')

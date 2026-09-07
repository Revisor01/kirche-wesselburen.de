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

# Kurzform mit Komma im Text: {label: A, B, value: c} zerfaellt in YAML an
# jedem Komma. Aus dem Rest des Labels wird ein eigenes, leeres Feld — die
# Redaktionsoberflaeche verwirft daraufhin die gesamte Konfiguration und
# laesst sich nicht mehr oeffnen. Konkret passiert mit
# "Collage — ungleich grosse Felder, versetzt".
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
if kaputt:
    print('Diese Auswahlfelder sind durch ein Komma im Text zerfallen:')
    for feld, schluessel, eintrag in kaputt:
        print(f'  - {feld}: unerwartetes Feld {schluessel!r} in {eintrag}')
    print('\nDie Beschriftung in Blockform schreiben (label: und value: je')
    print('eigene Zeile) statt in der Kurzform mit geschweiften Klammern.')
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

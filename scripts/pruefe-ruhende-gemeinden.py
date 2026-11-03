#!/usr/bin/env python3
"""Prüft, dass abgeschaltete Gemeinden nicht im gebauten HTML stehen.

Der Schalter in data/gemeinden.yaml nimmt Navigation, Übersicht und Fußzeile.
Sätze im Fließtext erfasst er nicht — die meldet Hugo beim lokalen Bauen.
Diese Prüfung ist die letzte Instanz vor dem Veröffentlichen.

Aufruf:  python3 scripts/pruefe-ruhende-gemeinden.py
"""
import glob, re, sys, yaml

ruhend = [g['name'] for g in yaml.safe_load(open('data/gemeinden.yaml'))
          if not g['aktiv']]

if not ruhend:
    print('Alle Gemeinden sind sichtbar — nichts zu prüfen.')
    sys.exit(0)

treffer = []
for datei in glob.glob('public/**/*.html', recursive=True):
    text = open(datei, encoding='utf-8', errors='ignore').read()
    # Gesperrte Seiten ruhender Gemeinden tragen nur noch ihre Adresse.
    if 'data-ruhend' in text:
        continue
    for name in ruhend:
        if re.search(re.escape(name), text, re.I):
            treffer.append((name, datei))

if treffer:
    print('Diese Gemeinden sind abgeschaltet, stehen aber im gebauten HTML:')
    for name, datei in treffer:
        print(f'  {name} → {datei}')
    print('\nVermutlich steht der Name im Fließtext einer Seite.')
    print('Beim lokalen "hugo server" wird die Stelle genannt.')
    sys.exit(1)

print(f'Ruhend und nicht im HTML: {", ".join(ruhend)}')

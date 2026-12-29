#!/usr/bin/env python3
"""Prüft, dass abgeschaltete Gemeinden nicht im gebauten HTML stehen.

Der Schalter in data/gemeinden.yaml nimmt Navigation, Übersicht und Fußzeile.
Sätze im Fließtext erfasst er nicht — die meldet Hugo beim lokalen Bauen.
Diese Prüfung ist die letzte Instanz vor dem Veröffentlichen.

Aufruf:  python3 scripts/pruefe-ruhende-gemeinden.py  (HUGO_ENVIRONMENT=helgoland usw. für eine Ausgabe)
"""
import glob, os, re, sys, tomllib, yaml

# Standort-Ausgabe (HUGO_ENVIRONMENT) mit nurGemeinden: aktiv sind genau diese.
# nennbar: Gemeinden ohne eigene Seite in der Ausgabe, die der Fließtext trotzdem nennen darf.
nur, nennbar = None, []
umgebung = os.environ.get('HUGO_ENVIRONMENT', '')
if umgebung and os.path.exists(f'config/{umgebung}/hugo.toml'):
    params = tomllib.load(open(f'config/{umgebung}/hugo.toml', 'rb')).get('params', {})
    nur, nennbar = params.get('nurGemeinden'), params.get('nennbar', [])
ruhend = [g['name'] for g in yaml.safe_load(open('data/gemeinden.yaml'))
          if (g['slug'] not in nur if nur else not g['aktiv']) and g['slug'] not in nennbar]

if not ruhend:
    print('Alle Gemeinden sind sichtbar — nichts zu prüfen.')
    sys.exit(0)

treffer = []
for datei in glob.glob('public/**/*.html', recursive=True):
    text = open(datei, encoding='utf-8', errors='ignore').read()
    # Gesperrte Seiten ruhender Gemeinden tragen nur noch ihre Adresse.
    if 'data-ruhend' in text:
        continue
    # Themen der Sünndag-Hefte sind Artikeltitel; ein Ort darin sagt nichts über die Gemeinde.
    text = re.sub(r'<ul class="?sd-themen.*?</ul>', '', text, flags=re.S)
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

#!/usr/bin/env python3
"""Prüft, dass abgeschaltete Gemeinden weder im gebauten HTML noch in mitgelieferten JSON-Dateien stehen.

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
gemeinden = yaml.safe_load(open('data/gemeinden.yaml'))
inaktiv = {g['slug'] for g in gemeinden if (g['slug'] not in nur if nur else not g['aktiv'])}
ruhend = [g['name'] for g in gemeinden if g['slug'] in inaktiv and g['slug'] not in nennbar]
# Menschen, die nur zu abgeschalteten Gemeinden gehören; nennbar gilt für Ortsnamen im Fließtext, nicht für sie.
fremde = [p['name'] for p in yaml.safe_load(open('data/personen.yaml'))
          if p.get('gemeinden') and set(p['gemeinden']) <= inaktiv]

if not inaktiv:
    print('Alle Gemeinden sind sichtbar — nichts zu prüfen.')
    sys.exit(0)

treffer, genannt = [], set()
for datei in glob.glob('public/**/*.html', recursive=True):
    text = open(datei, encoding='utf-8', errors='ignore').read()
    # Gesperrte Seiten ruhender Gemeinden tragen nur noch ihre Adresse.
    if 'data-ruhend' in text:
        continue
    # Themen der Sünndag-Hefte sind Artikeltitel; ein Ort darin sagt nichts über die Gemeinde.
    text = re.sub(r'<ul class="?sd-themen.*?</ul>', '', text, flags=re.S)
    genannt |= {name for name in fremde if name in text}
    for name in ruhend:
        if re.search(re.escape(name), text, re.I):
            treffer.append((name, datei))

# Daten für die Vorschau der Redaktion liegen öffentlich neben den Seiten; wer auf einer Seite steht, darf auch darin stehen.
fremde = [name for name in fremde if name not in genannt]
in_daten = []
for datei in glob.glob('public/**/*.json', recursive=True):
    text = open(datei, encoding='utf-8', errors='ignore').read()
    in_daten += [(name, datei) for name in ruhend + fremde if re.search(re.escape(name), text, re.I)]
if in_daten:
    print('Abgeschaltete Gemeinden oder ihre Menschen stehen in mitgelieferten Daten:')
    for name, datei in in_daten:
        print(f'  {name} → {datei}')
    sys.exit(1)

if treffer:
    print('Diese Gemeinden sind abgeschaltet, stehen aber im gebauten HTML:')
    for name, datei in treffer:
        print(f'  {name} → {datei}')
    print('\nVermutlich steht der Name im Fließtext einer Seite.')
    print('Beim lokalen "hugo server" wird die Stelle genannt.')
    sys.exit(1)

print(f'Ruhend und weder im HTML noch in den Daten: {", ".join(ruhend) or "keine Namen zu prüfen"} ({len(fremde)} Menschen nur in den Daten geprüft)')

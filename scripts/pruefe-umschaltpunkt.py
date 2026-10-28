#!/usr/bin/env python3
"""Prüft, dass Burger und Kopfleiste an genau einer Breite umschalten.

Aufruf:  python3 scripts/pruefe-umschaltpunkt.py
"""
import glob, re, sys

nav = open('assets/css/sektion-navigation.css', encoding='utf-8').read()
fehler = []

bis = re.findall(r'@media \(max-width: (\d+)px\) \{\s*/\*[^*]*\*/\s*\.nav-burger \{ display: block', nav)
ab = re.findall(r'@media \(min-width: (\d+)px\) \{ \.nav-links \{ display:flex; \}', nav)
if len(bis) != 1 or len(ab) != 1:
    fehler.append('Umschaltpunkt in sektion-navigation.css nicht eindeutig gefunden')
elif int(bis[0]) + 1 != int(ab[0]):
    fehler.append(f'Burger bis {bis[0]} px, Kopfleiste ab {ab[0]} px: dazwischen fehlt oder doppelt sich die Navigation')

for datei in glob.glob('assets/css/*.css'):
    if datei.endswith('sektion-navigation.css'):
        continue
    text = open(datei, encoding='utf-8').read()
    for m in re.finditer(r'@media[^{]*\(m(?:in|ax)-width: (\d+)px\)[^{]*\{([^{}]*\{[^{}]*\})*[^{}]*\}', text):
        if re.search(r'\.(mobile-nav|nav-burger|nav-links)\b[^{]*\{[^}]*display', m.group(0)):
            fehler.append(f'{datei}: eigene Breite {m.group(1)} px für Burger, Kopfleiste oder Menü')

js = open('assets/js/navi.js', encoding='utf-8').read()
if re.search(r'innerWidth|matchMedia\(\s*[\'"][^\'"]*width', js):
    fehler.append('assets/js/navi.js: eigene Breite statt der Sichtbarkeit des Burgers')

if fehler:
    print('Umschaltpunkt der Navigation uneinheitlich:')
    for f in fehler:
        print(f'  {f}')
    sys.exit(1)
print(f'Umschaltpunkt einheitlich: Burger bis {bis[0]} px, Kopfleiste ab {ab[0]} px.')

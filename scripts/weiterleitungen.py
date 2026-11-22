#!/usr/bin/env python3
"""Schreibt die Weiterleitungen alter Adressen als public/.htaccess (Apache, mod_alias).

Aufruf: python3 scripts/weiterleitungen.py [public]  (HUGO_ENVIRONMENT wählt die Ausgabe, ohne: wesselburen)
"""
import os
import re
import sys
from pathlib import Path

import yaml

ziel = Path(sys.argv[1] if len(sys.argv) > 1 else 'public')
ausgabe = os.environ.get('HUGO_ENVIRONMENT') or 'wesselburen'
regeln = (yaml.safe_load(open('data/weiterleitungen.yaml', encoding='utf-8')) or {}).get(ausgabe) or []

fehler, zeilen = [], []
for r in regeln:
    von, nach = r['von'], r['nach']
    if not nach.startswith('http'):
        pfad = nach.split('#')[0].strip('/')
        if not (ziel / pfad / 'index.html').is_file() and not (ziel / pfad).is_file() and pfad:
            fehler.append(f'{von} → {nach}: Ziel fehlt in der Ausgabe')
        if pfad == '' and not (ziel / 'index.html').is_file():
            fehler.append(f'{von} → {nach}: Startseite fehlt')
    # Einfache Pfade wörtlich, mit und ohne Schrägstrich; Klammern machen die Regel zum Muster.
    muster = von.strip('/') if re.search(r'[()|*]', von) else re.escape(von.strip('/'))
    zeilen.append(f'  RedirectMatch 301 "^/{muster}/?$" "{nach}"')

if fehler:
    print('Weiterleitungen ohne Ziel:')
    print('\n'.join(f'  {f}' for f in fehler))
    sys.exit(1)

(ziel / '.htaccess').write_text(
    '# Alte Adressen der bisherigen Website, erzeugt aus data/weiterleitungen.yaml.\n'
    '<IfModule mod_alias.c>\n' + '\n'.join(zeilen) + '\n</IfModule>\n', encoding='utf-8')
print(f'{len(zeilen)} Weiterleitungen für {ausgabe} → {ziel}/.htaccess')

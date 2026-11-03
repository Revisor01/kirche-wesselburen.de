#!/usr/bin/env python3
"""Prüft, dass interne Verweise im gebauten HTML auf vorhandene Dateien zeigen.

Aufruf:  python3 scripts/pruefe-verweise.py [public]
"""
import pathlib, re, sys
from urllib.parse import unquote

wurzel = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'public')
muster = re.compile(r'''(?:href|src)=["']?(/[^"'\s>#?]*)''')
fehler = set()
for html in wurzel.rglob('*.html'):
    # Gesperrte Seiten ruhender Gemeinden verlinken nichts Eigenes.
    text = html.read_text(encoding='utf-8', errors='ignore')
    for ziel in muster.findall(text):
        if ziel.startswith('//'):
            continue
        pfad = wurzel / unquote(ziel).lstrip('/')
        if not (pfad.is_file() or (pfad / 'index.html').is_file()):
            fehler.add((ziel, str(html.relative_to(wurzel))))
for ziel, seite in sorted(fehler):
    print(f'Verweis ins Leere: {ziel}  (auf {seite})')
print(f'{len(fehler)} tote Verweise' if fehler else 'Alle internen Verweise vorhanden.')
sys.exit(1 if fehler else 0)

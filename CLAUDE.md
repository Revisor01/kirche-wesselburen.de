# Arbeiten an diesem Projekt

Website der Kirchengemeinden Wesselburen und Neuenkirchen (Kirchspiel West).
Ein **Hugo**-Projekt; gepflegt wird es über eine Redaktionsoberfläche unter
`/admin`.

Ausführlicher Stand, Hintergründe und offene Punkte: `HANDOFF.md`.

## Starten

```bash
hugo server        # → http://localhost:1313
```

Nach Änderungen an Layouts oder CSS **hart neu laden** (Strg+Umschalt+R).
Hugo puffert zusammengeführte Stylesheets. Kommt eine Änderung nicht an,
hilft ein sauberer Neuanfang:

```bash
rm -rf resources/_gen public && hugo server
```

## Der Baustein-Aufbau

Seiten entstehen aus **Bausteinen**, die im Redaktionswerkzeug gewählt und
sortiert werden. Es gibt dreizehn Arten: `karten`, `text`, `erzaehlung`,
`bilder` (Collage, Karussell oder Raster), `bild`, `hinweis`, `personen`,
`orte`, `anruf`, `formular`, `termine`, `datenleiste`, `helfen`.

Gerendert wird in `layouts/partials/baustein.html`. **Ein neuer Baustein
braucht zwei Stellen:** das Partial *und* die Typenliste in
`static/admin/config.yml`. Die Liste steht dort einmal als YAML-Anker
(`&bausteine`, definiert bei `besonderes`) und wird von `gemeinden` und
`segen` per `*bausteine` mitbenutzt. Fehlt der Eintrag, lässt sich der
Baustein nicht auswählen.

Bausteine kennen: `layouts/projekt/single.html`, `layouts/segen/single.html`,
`layouts/page.html`, `layouts/gemeinden/single.html`.

### Der Aufbau einer Unterseite

Immer dieselbe Folge — daran nichts ändern, das war eine ausdrückliche
Ansage:

1. **Kopf** — farbig (Regel) oder mit Bild (`kopf: bild`). Name sehr groß,
   Claim darunter, kurzer Anriss.
2. **Infozeile** — direkt darunter: Wann · Wo · Ansprechperson.
3. **Abschnitte** — die Bausteine.

Ein Anriss zwischen Kopf und Infozeile unterbricht das; er steht deshalb im
Kopf selbst.

## Drei Fallen im CSS

1. **Keine verschachtelten Kommentare.** Ein `/* … */` innerhalb eines
   Kommentarblocks beendet ihn vorzeitig; der Parser verwirft danach lautlos
   die erste echte Regel.

2. **CSS wird nicht minifiziert.** Hugos Minifier macht aus
   `clamp(…) 0 clamp(…)` ein `clamp(…)0 clamp(…)` — ohne Leerzeichen ist der
   Wert ungültig und der Browser verwirft die ganze Deklaration. Geregelt
   über `disableCSS` in `hugo.toml`. **Nicht wieder einschalten**, ohne die
   Abstände nachzumessen:

   ```bash
   hugo --quiet
   grep -o "clamp([^)]*)[0-9]" public/css/seite*.css   # muss leer bleiben
   ```

3. **Übernommenes CSS erwartet sein Markup.** Die Datenleiste blieb blass,
   weil das aus dem alten Auftritt übernommene CSS den Wert in einem `<b>`
   erwartet — eigene Klassen blieben ohne Wirkung. Wer Markup zu übernommenem
   CSS baut, sieht vorher nach, welche Tags es erwartet.

## Vor dem Commit prüfen

```bash
python3 scripts/pruefe-ruhende-gemeinden.py   # ruhende Gemeinde im HTML?
python3 scripts/pruefe-cms-felder.py          # alle Felder pflegbar?
```

Eine abgeschaltete Gemeinde (`aktiv: false` in `data/gemeinden.yaml`)
verschwindet vollständig von der Website. Das erste Skript bricht den Deploy
ab, falls sie doch im HTML steht.

## CHANGELOG

`CHANGELOG.md` wird **bei jedem Commit mitgeschrieben**, der Nutzer:innen
betrifft — im selben Commit, nicht erst beim Release. Format:
[Keep a Changelog](https://keepachangelog.com/de/1.1.0/) mit den deutschen
Überschriften **Hinzugefügt / Geändert / Behoben / Sonstiges**, dazu
Semantic Versioning. Gibt es keinen passenden Abschnitt, oben
`## [Unreleased] - <Version>` anlegen.

Ein Satz pro Punkt, **aus Sicht der Besucherin**. Der bestehende CHANGELOG
ist der Maßstab für den Ton — dort nachlesen, bevor du schreibst.

Nicht hinein gehören Dateinamen, Framework-Namen, Build-Nummern,
Commit-Kennungen oder Infrastruktur. Das steht in der Commit-Message.
Reine Interna (Umbauten am Code, Tests, Automatisierung) höchstens unter
„Sonstiges".

Gut:

> Termine ohne eigenes Foto zeigen jetzt ein Bild statt einer leeren
> Farbfläche mit zwei Buchstaben: das Motiv des passenden Angebots, sonst
> die Kirche der Gemeinde.

Schlecht:

> `termin-karte.html` um Fallback-Logik für `image` erweitert.

## Commits

[Conventional Commits](https://www.conventionalcommits.org/de/), Betreffzeile
knapp, Einzelheiten in den Rumpf:

```
fix(mobil): Gemeindeauswahl rutschte unter die Kopfzeile
feat(gemeinden): Gemeindeseiten mit dem vollen Aufbau des Vorbilds
```

**Kein Hinweis auf Claude, Anthropic oder KI-Werkzeuge** — nicht in Commits,
nicht in Beschreibungen, nicht in Tags. Kein `Co-Authored-By`, kein
„Generated with". Git-Tags ohne `v`-Präfix.

Ein Commit je Schritt.

## Sprache

Alle Texte, die Besucher:innen lesen, sind auf Deutsch — ebenso
Überschriften, Beschriftungen und Fehlermeldungen. Kommentare im Quelltext
sind es hier ebenfalls; das bitte fortführen.

## Zugangsdaten

Gehören nicht ins Repo — weder echte noch als Beispiel.

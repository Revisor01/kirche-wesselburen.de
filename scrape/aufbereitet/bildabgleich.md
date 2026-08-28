# Bildabgleich — alte ChurchDesk-Seite vs. kirche-wesselburen-buesum.de

Verglichen: **41 Bilder** in deinem `img/` gegen **29 eigene Uploads** der alten Seite.

## a) Nur im Scrape vorhanden — heruntergeladen nach `bilder-neu/`

**26 Bilder**, die in deinem Repo keine Entsprechung haben.
Das Gewichtige daran: die komplette Kirchenfotostrecke.

### Die 14 Kirchenfotos von Christine Raczka

In deinem `img/wessel/` liegen nur 5 Dateien, davon keine Innenaufnahme der Kirche.
Diese Strecke fehlt dir also vollständig — und sie ist der visuelle Kern einer Seite,
die "Kulturkirche mit Zwiebelturm" verspricht.

| Datei | Maße | MB |
|---|---|---|
| `kirche-st-bartholomaeus-8233.jpg` | 5548×3699 | 15.2 |
| `kirche-st-bartholomaeus-8234.jpg` | 5374×3583 | 13.9 |
| `kirche-st-bartholomaeus-8235.jpg` | 5616×3744 | 16.5 |
| `kirche-st-bartholomaeus-8278.jpg` | 3367×5051 | 12.3 |
| `kirche-st-bartholomaeus-8280.jpg` | 5051×3367 | 12.5 |
| `kirche-st-bartholomaeus-8282.jpg` | 3367×5051 | 12.7 |
| `kirche-st-bartholomaeus-8284.jpg` | 5228×3485 | 14.4 |
| `kirche-st-bartholomaeus-8289.jpg` | 5574×3716 | 13.3 |
| `kirche-st-bartholomaeus-8294.jpg` | 5377×3585 | 14.1 |
| `kirche-st-bartholomaeus-8394.jpg` | 5616×3744 | 20.0 |
| `kirche-st-bartholomaeus-8411.jpg` | 5616×3744 | 17.8 |
| `kirche-st-bartholomaeus-8433.jpg` | 3744×5616 | 10.9 |
| `kirche-st-bartholomaeus-8451.jpg` | 5616×3744 | 18.8 |
| `kirche-st-bartholomaeus-8452.jpg` | 3744×5616 | 19.0 |
| `kirche-st-bartholomaeus-8465.jpg` | 5616×3744 | 14.1 |

### Weitere nur im Scrape

| Datei | Maße | Credit |
|---|---|---|
| `hero-hochzeit.jpg` | 2400×1600 | **offen** |
| `hero-taufe.jpg` | 2400×2800 | **offen** |
| `hero-trauerfeier.jpg` | 2400×1350 | **offen** |
| `konfis-2025.jpg` | 1103×598 | Christine Raczka |
| `logo-sgn.png` | 548×428 | **offen** |
| `motiv-ben-mack.jpg` | 2880×4320 | Ben Mack, Pexels |
| `motiv-bruno-ticianelli.jpg` | 2880×4320 | Bruno Ticianelli, Pexels |
| `motiv-chris-f.jpg` | 2880×4320 | Chris F, Pexels |
| `motiv-connor-martin.jpg` | 2880×4320 | Connor Martin, Pexels |
| `motiv-igor-starkov.jpg` | 2880×4320 | Igor Starkov, Pexels |
| `motiv-luis-quintero.jpg` | 2880×4320 | Luis Quintero, Pexels |

## b) In beiden vorhanden — Auflösungsvergleich

| Motiv | dein img/ | mein Scrape | Ergebnis |
|---|---|---|---|
| simon-luthe__msi___png.webp | 640×427 (28 KB) | 1599×1066 (181 KB) | **Scrape höher aufgelöst (2.5×)** |
| 451586664_8140824599294168_7314049 | 400×400 (29 KB) | 400×400 (37 KB) | identisch |
| kg-wesselburen-logo.svg | 426×421 (20 KB) | 426×421 (20 KB) | identisch |

**Konkret:** Beim Porträt Simon Luthe ist meine Fassung 2,5× größer (1599×1066 statt 640×427)
— für die Hugo-Pipeline die bessere Quelle. Logo und Porträt Brinkmann sind identisch,
da kannst du deine behalten.

## c) Nur in deinem Repo — nicht im Scrape

Erwartbar, weil dein Stand neuer ist und Orte abdeckt, die die alte Seite nicht hatte:

- `buesum/` (10 Bilder) und `urlauber/` (6) — auf der alten Wesselburen-Seite nicht vorhanden
- `sunndag/cover-1..15` — die alte Seite lud die Cover **extern** von `xn--snndag-3ya.de`,
  du hast sie lokal. Deine Lösung ist die bessere.
- `mohltied/cover.jpg`, `external/`, `logo-st-jacobi.png`, `wessel/josh-applegate-…unsplash.jpg`,
  `wessel/wesselburen-hero.webp` (1920×1440)

## Wichtiger Befund zur Auflösung

Die alte Seite zeigt die Kirchenfotos nur als 640px-Varianten. Die **Originale sind aber
weiterhin abrufbar**, wenn man den Varianten-Ordner aus der URL entfernt und `.jpg` statt
`.webp` anfragt:

```
Variante: /uploads/3IRBnJRT/695x695_640x640/…__msi___jpg.webp   →   279 KB, 640px
Original: /uploads/3IRBnJRT/…__msi___jpg.jpg                     →  15,6 MB, 5548px
```
Deshalb liegen in `bilder-neu/` echte Kamera-Originale (240 MB gesamt). Für Hugo ist das
richtig so — es skaliert selbst herunter und rechnet nie hoch. **Nicht ins Git-Repo legen:**
Die Originale gehören nach `assets/` und werden beim Build verkleinert, nicht versioniert
in Originalgröße. Bei 240 MB sonst ein sehr schweres Repo.

## c) Bildrechte

Siehe `BILDRECHTE.md`. Kurz: 15× Christine Raczka, 6× Pexels, **7 offen**.
In deinem Repo steht bei keinem Bild ein Urheber und alt-Texte sind leer — die
Dateinamen aus dem Scrape sind also tatsächlich die einzige Quelle.

**Zuordnung zu deinen Dateien:** Für `wessel/simon-luthe…` und `wessel/451586664…`
greift die Namensgleichheit. Für die übrigen deiner Bilder trägt der Name nichts —
und ich habe darauf verzichtet, per Motivvergleich Urheber zu erfinden. Bei `buesum/`
und `urlauber/` hilft mein Scrape ohnehin nicht: Diese Motive kommen auf der alten
Wesselburen-Seite nicht vor.


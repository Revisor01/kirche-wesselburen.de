# Übergabe — Stand 28. August 2026

Neubau der Website für die Kirchengemeinden Wesselburen und Neuenkirchen.
Alles Beschriebene ist committet (50 Commits) und läuft lokal.

## Loslegen

```bash
cd ~/Documents/homepages/kirche-wesselburen.de
hugo server            # → http://localhost:1313
```

Nach Änderungen an Layouts oder CSS: **hart neu laden** (Cmd+Shift+R).
Hugo puffert zusammengeführte Stylesheets. Wenn etwas nicht ankommt, hilft
`rm -rf resources/_gen public` und ein Neustart — das war während der Arbeit
mehrfach nötig, wenn eine neue CSS-Datei dazukam.

## Der Baustein-Aufbau — das Wichtigste

Seiten entstehen aus **Bausteinen**, die im Redaktionswerkzeug gewählt und
sortiert werden. Zwölf Arten stehen bereit:

| Baustein | zeigt |
|---|---|
| `karten` | Karten nebeneinander (Formate, Orte, Phasen) |
| `text` | Fließtext, häufige Fragen |
| `erzaehlung` | Text links, Bild oder Magazin rechts, mit Zitat |
| `bilder` | **Collage, Karussell oder Raster** |
| `bild` | ein einzelnes Bild |
| `hinweis` | dunkler Kasten mit einem Angebot |
| `personen` | Ansprechpersonen aus `data/personen.yaml` |
| `anruf` | farbiger Kasten mit Durchwahlen |
| `formular` | ChurchDesk-Formular, eingebettet |
| `termine` | Termine aus ChurchDesk, gefiltert |
| `datenleiste` | vier Angaben quer über die Seite |
| `helfen` | farbiger Kasten mit Spendenwegen |

Gerendert wird in `layouts/partials/baustein.html`. **Wer einen neuen
Baustein ergänzt, braucht zwei Stellen:** das Partial und die Typenliste in
`static/admin/config.yml`. Die Liste steht dort einmal (YAML-Anker
`&bausteine`) und wird von `besonderes` und `segen` genutzt.

Bausteine kennen: `layouts/projekt/single.html`, `layouts/segen/single.html`,
`layouts/page.html`.

## Der Aufbau einer Unterseite

Immer dieselbe Folge — daran nichts ändern, das war eine ausdrückliche
Ansage:

1. **Kopf** — farbig (Regel) oder mit Bild (`kopf: bild`). Name sehr groß,
   Claim darunter, kurzer Anriss, rechts Platz für eine Auszeichnung.
   Die Farbe ist im CMS wählbar (`kopffarbe`).
2. **Infozeile** — direkt darunter, Wann · Wo · Ansprechperson. Ohne eigene
   Datenleiste entsteht sie aus `rhythmus`, Gemeinde und `kontaktName`.
3. **Abschnitte** — Überschrift mit Bild, Karten, Formular.

Ein Anriss zwischen Kopf und Infozeile unterbricht das. Er steht deshalb im
Kopf selbst.

## Zwei Fallen im CSS — bitte im Blick behalten

Beide haben zusammen den Eindruck erzeugt, das Layout weiche grundlegend vom
Vorbild ab. Beide sind behoben, können aber zurückkehren:

1. **Keine verschachtelten Kommentare.** Ein `/* … */` innerhalb eines
   Kommentarblocks beendet ihn vorzeitig; der Parser verwirft lautlos die
   erste echte Regel danach.

2. **CSS wird nicht minifiziert.** Hugos Minifier macht aus
   `clamp(…) 0 clamp(…)` ein `clamp(…)0 clamp(…)` — ohne Leerzeichen ist der
   Wert ungültig und der Browser verwirft die ganze Deklaration. Geregelt
   über `disableCSS` in `hugo.toml`. **Nicht wieder einschalten**, ohne die
   Abstände nachzumessen:

```bash
hugo --quiet
grep -o "clamp([^)]*)[0-9]" public/css/seite*.css   # muss leer bleiben
```

## Eine dritte Falle: übernommenes CSS erwartet sein Markup

Die Datenleiste blieb blass, weil das aus dem alten Auftritt übernommene CSS
den Wert in einem `<b>` erwartet — eigene Klassen blieben ohne Wirkung.
Wer Markup zu übernommenem CSS baut, sieht besser vorher nach, welche Tags
es erwartet.

## ChurchDesk (Org 2729)

Vier Eigenheiten, alle gegen die Live-Daten geprüft:

1. **Kein Filter nach Gemeinde.** Es kommt alles; gefiltert wird über
   `parishes[].id`.
2. **Höchstens 100 Termine pro Abruf, ohne Fehlermeldung.** Deshalb
   Monatsfenster mit Halbierung bei genau 100 Treffern.
3. **Kein HTTP-Zwischenspeicher**, deshalb Sitzungsspeicher. Der Schlüssel
   trägt `ABRUF_VERSION` in `churchdesk.js` — **bei Änderungen an der
   Abruflogik hochzählen**, sonst liefern Browser tagelang den alten Stand.
   Steht aktuell auf `v3`.
4. **Redaktionsmarker stehen unterschiedlich.** `KAT:` steht bei Blogs in
   einem eigenen `<p>`, bei Terminen als reiner Text mit Zeilenumbruch. Die
   Funktion `ohneMarker()` räumt beide Formen ab.

Gottesdienste erkennt man an Kategorie **71542**, nicht am Titel.

### Eingebettete Formulare

Die eingebettete Seite **meldet ihre Höhe nicht** — kein postMessage, kein
Resizer. Die Höhe steht deshalb fest im Baustein, und zu klein heißt: der
Absenden-Knopf ist nicht erreichbar. Gemessene Werte:

| Formular | breit | schmal | Adresse |
|---|---|---|---|
| Taufe | 4302 | 4662 | `forms.churchdesk.com/f/WVidV5OkEg/embed` |
| Trauung | 3218 | — | `…/f/zmplzodIEI/embed` |
| Konfi | 4883 | — | `…/f/khAlKq0Dtq/embed` |
| Jugendreise (Italien 2027) | 4231 | **5434** | `…/f/gLQZT1qZTh/embed` |
| Mohltied Helfer | 2217 | 2388 | `…/f/_kB_WL-dGC/embed` |

Der bisherige Auftritt hatte überall 2400px stehen — dort war der Knopf
nicht erreichbar. Die Höhe für schmale Geräte ist einzeln setzbar
(`hoeheSchmal`), weil der Aufschlag je Formular stark schwankt.

**Kein Formular** gibt es für Abschied, Seelsorge, Kinder-Kirchen-Über-
nachtung, Kinderkonzerte und Wohnzimmerkirche.

## Der Blätterer

Das Mohltied-Magazin (36 Seiten) blättert mit DearFlip, übernommen aus
kirche-hennstedt.de. Liegt vollständig in `static/blaetterer/` — nichts von
fremden Servern.

Bewusst **nicht** mitgenommen: die Zeichensätze für ostasiatische Schriften
und eine zweite pdf.js-Kopie. Das hätte 7,5 statt 2,5 MB bedeutet. Wer ein
Heft mit solchen Zeichen einbindet, muss `libs/cmaps/` nachholen.

## Der Gemeinde-Schalter

`data/gemeinden.yaml` ist die einzige Quelle. `aktiv: false` nimmt eine
Gemeinde vollständig von der Website — Navigation, Bildwechsel, Termine,
Personen, Fußzeile, Farben, **Sitemap**. Inhalte bleiben.

Geprüft mit eingeschaltetem Büsum: 17 Markenzeichen statt 9, dritte
Bildfolie, weitere Fußzeilenspalte. `scripts/pruefe-ruhende-gemeinden.py`
bricht den Deploy ab, falls eine ruhende Gemeinde doch im HTML steht.

## Was steht

**Startseite** — Bildwechsel, Gemeindeauswahl, Termine, 9 Markenzeichen,
Aktuelles, letzte Predigt, Lebensfeste, Menschen, Gemeinden.

**Lebensfeste** (`/segen/`) — Übersicht mit goldenem Kopf und sechs
Farbspalten, sechs Detailseiten mit eigener Farbe, Karten, Fragen-Akkordeon,
Formular und Querverweisen.

**Markenzeichen** (`/besonderes/`) — 15 angelegt, 9 sichtbar. Mohltied mit
Magazin und Spendenwegen, Jugendreise mit Anmeldung.

**Weitere** — `/termine`, `/predigten` (32 Predigten), `/gemeinden` mit zwei
Gemeindeseiten.

**Fußzeile** — dunkel, „Zwei Orte. Ein Glaube.", Spalten aus den aktiven
Gemeinden, Magazin und Spenden.

**Redaktion** unter `/admin`. Geprüft von `scripts/pruefe-cms-felder.py` —
43 Felder, alle pflegbar.

## Bekannte offene Punkte

- **Die Gemeindeseiten** haben im Vorbild acht Sektionen (Infoleiste, Story,
  Angebote, Team, Kontaktleiste), hier vier. Größter offener Posten.
- **Drei Markenzeichen ohne Bild:** Musikfestival, Orgelmatineen (ruhend)
  und Kreuz & Rüben (ruhend). Für das Musikfestival liegt kein passendes
  Motiv vor.
- **Bildrechte:** die Kürzel BP, JC, Crystal sind ungeklärt. Für die
  Raczka-Fotos ist die Nennung festzulegen.
- **Datenschutz:** `churchdesk.godsapp.de/stats/kasualien` liefert 128
  Einträge mit Klarnamen und trägt den Token im Quelltext. Wird hier **nicht**
  verwendet; der Endpunkt selbst ist noch zu ändern.
- **Nur 15 % der Termine haben ein Bild.**

## Woran ich zuletzt gearbeitet habe

Bilder-Baustein mit drei Anordnungen (Collage, Karussell, Raster). Davor:
Fußzeile nach dem Vorbild, Farbkopf als Regel für alle Unterseiten,
Mohltied mit Magazin und Datenleiste, Jugendreise mit Anmeldung.

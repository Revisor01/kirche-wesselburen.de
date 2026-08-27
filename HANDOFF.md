# Übergabe — Stand 27. August 2026

Neubau der Website für die Kirchengemeinden Wesselburen und Neuenkirchen.
Alles Beschriebene ist committet (18 Commits) und läuft lokal.

## Loslegen

```bash
cd ~/Documents/homepages/kirche-wesselburen.de
hugo server            # → http://localhost:1313
```

Nach Änderungen an Layouts oder CSS: **hart neu laden** (Cmd+Shift+R).
Hugo puffert zusammengeführte Stylesheets; wenn etwas nicht ankommt, hilft
`rm -rf resources/_gen public` und ein Neustart.

## Was steht

**Startseite** — Bildwechsel (je eine Folie pro Gemeinde, dann die nächsten
Termine), klebende Gemeindeauswahl, Termine, Markenzeichen, Aktuelles,
letzte Predigt, Begleitung durchs Leben, Menschen, Gemeinden.

**Weitere Seiten** — `/termine` (Tagesliste, filterbar), `/predigten`
(32 Predigten, drei Jahrgänge), `/segen` + sechs Unterseiten, `/gemeinden`
+ zwei Gemeindeseiten, `/besonderes/mohltied`.

**Redaktion** unter `/admin` (Sveltia CMS). Alle 33 Felder, die Layouts
auswerten, sind dort pflegbar — geprüft von `scripts/pruefe-cms-felder.py`.

## Der Gemeinde-Schalter

`data/gemeinden.yaml` ist die einzige Quelle. `aktiv: false` nimmt eine
Gemeinde vollständig von der Website: Navigation, Bildwechsel,
Gemeindeauswahl, Termine, Personen, Fußzeile, Farben. Inhalte bleiben.

Geprüft: Büsum einschalten erzeugt dritte Bildfolie, dritte Gemeindekarte,
vierten Auswahlknopf und vier weitere Personen. Überschrift wechselt von
„Zwei Gemeinden" auf „Unsere Gemeinden".

`scripts/pruefe-ruhende-gemeinden.py` bricht den Deploy ab, falls eine
ruhende Gemeinde doch im HTML steht.

**Was der Schalter nicht kann:** Sätze im Fließtext. Beim lokalen Bauen
meldet Hugo solche Stellen mit Datei und Gemeindename.

## ChurchDesk (Org 2729)

Drei Eigenheiten, alle gegen die Live-Daten geprüft — bitte beim Ändern
beachten:

1. **Kein Filter nach Gemeinde.** Es kommt immer alles; gefiltert wird über
   `parishes[].id`. `churchIds` ist bei allen geprüften Terminen leer.
2. **Höchstens 100 Termine pro Abruf, ohne Fehlermeldung.** Deshalb wird in
   Monatsfenstern geholt und bei genau 100 Treffern halbiert. Vorher fehlten
   131 Termine — alle wöchentlichen Gruppen.
3. **Kein HTTP-Zwischenspeicher** (die Kennung wechselt bei jedem Abruf),
   deshalb Sitzungsspeicher. Der Schlüssel trägt eine Fassungsnummer
   (`ABRUF_VERSION` in `churchdesk.js`) — **bei Änderungen an der Abruflogik
   hochzählen**, sonst liefern Browser tagelang den alten Stand.

Gottesdienste erkennt man an Kategorie **71542**, nicht am Titel.
Blogs: Datumsfeld heißt `publishDate`. Die Rubrik steht als `KAT:`-Zeile im
Anrisstext — ein echtes Feld dafür gibt es nicht.

**Predigten liegen als Inhalte im Repo**, nicht als Abruf: Öffentlich sind
nur die 20 jüngsten Beiträge erreichbar, darunter drei Predigten.

## Bekannte offene Punkte

- **Vier Markenzeichen ohne Bild:** Musikfestival, Konfizeit, Kaffee/Licht/Leben,
  Kreuz & Rüben. Für die ersten beiden gibt es kein passendes Material; der
  Verweis auf das Konfi-Quest-Bild in der alten `usps.js` ist tot (HTTP 404).
- **Bildrechte:** 7 Bilder ungeklärt, dazu die Kürzel BP, JC, Crystal.
  Für die Raczka-Fotos ist die Nennung noch festzulegen.
- **Nur 15 % der Termine haben ein Bild.** Der ChurchDesk-Agent kann Bilder
  serienweise setzen — ändert aber auch die bestehende Seite.
- **Datenschutz:** `churchdesk.godsapp.de/stats/kasualien` liefert 128
  Einträge mit Klarnamen und trägt den Token im Quelltext. Wird hier **nicht**
  verwendet; der Endpunkt selbst ist noch zu ändern.
- **Mängelliste Hennstedt** liegt dort auf `docs/maengelliste`.

## Arbeitsteilung

Zwei weitere Sitzungen liefern zu:
- **Design-Abgleich** — vergleicht Original gegen Neubau, Ergebnisse in
  `_local/abweichungen.md` und `_local/css/nachtrag-*.css`
- **ChurchDesk** — API-Fragen, Datenexporte, Aufräumarbeiten in den Daten

`_local/` ist gitignored und der Ablageort für Zuarbeiten.

## Zwei Fallen im CSS — bitte im Blick behalten

Beide haben zusammen den Eindruck erzeugt, das Layout weiche grundlegend
vom Vorbild ab. Beide sind behoben, können aber zurückkehren:

1. **Keine verschachtelten Kommentare.** In sechs Sektions-Stylesheets stand
   im Kopfkommentar ein `/* [BUESUM] */`. CSS kennt das nicht: Das innere
   `*/` beendet den Block, der Parser verwirft die erste echte Regel danach.
   So fiel unter anderem der Innenabstand von `.week` weg.

2. **CSS wird nicht mehr minifiziert.** Hugos Minifier macht aus
   `clamp(…) 0 clamp(…)` ein `clamp(…)0 clamp(…)` — ohne Leerzeichen ist der
   Wert ungültig und der Browser verwirft die ganze Deklaration. Projektweit
   fielen dadurch Dutzende Abstände auf null. Geregelt über `disableCSS` in
   `hugo.toml`; `resources.Minify` ist aus `head.html` entfernt. **Nicht
   wieder einschalten**, ohne die Abstände nachzumessen.

Prüfen lässt sich beides so:

```bash
hugo --quiet
grep -o "clamp([^)]*)[0-9]" public/css/seite*.css   # muss leer bleiben
```

## Woran ich zuletzt gearbeitet habe

Alle fünfzehn Markenzeichen aus ChurchDesk als Inhalte angelegt, dazu
Kinderkonzerte und Schleswig-Holstein Musik Festival. Die sieben zu Büsum
und zur Urlauberseelsorge gehörenden bleiben liegen, bis die Gemeinden
zurückkommen — auch aus der Sitemap. Porträts stehen im Hochformat 3:4
statt gestaucht im Quadrat, die Personenkarten sind abgesetzt und gerahmt.
Erste Terminkarte auf der Startseite doppelt breit.

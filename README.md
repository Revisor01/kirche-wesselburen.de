# kirche-wesselburen.de

Website des **Kirchspiels West** (Ev.-Luth. Kirchenkreis Dithmarschen) mit den
Gemeinden **Wesselburen** und **Neuenkirchen**.

Termine, Blog-Beiträge und Predigten kommen live aus **ChurchDesk** (Organisation 2729).

## Tech

- **Hugo** (extended, v0.165+) — statische Site, kein Theme, eigene Layouts unter `layouts/`
- **Sveltia CMS** unter `/admin` — GitHub-Backend, deutsche Beschriftungen

## Prüfungen

Zwei Skripte laufen bei jedem Deploy und lassen sich lokal aufrufen:

```bash
python3 scripts/pruefe-cms-felder.py         # jedes Layout-Feld im CMS pflegbar?
python3 scripts/pruefe-ruhende-gemeinden.py  # abgeschaltete Gemeinde im HTML?
```

Die erste verhindert den Fehler, der in Hennstedt aufgetreten ist: Dort werten
die Layouts fünf Felder aus, für die es keine Eingabe gibt — mit der Folge,
dass 20 von 30 Bildern keinen Nachweis tragen.
- **Bildpipeline**: `layouts/partials/bild.html` — nie `<img>` direkt schreiben

## Gemeinden an- und abschalten

Alles steht in `data/gemeinden.yaml`. `aktiv: false` nimmt eine Gemeinde
vollständig von der Website (Navigation, Übersicht, Terminfilter, Fußzeile),
ohne Inhalte zu löschen. Zurückschalten: `aktiv: true`.

Aktuell aktiv: Wesselburen, Neuenkirchen.
Ruhend: Büsum, Urlauberseelsorge. Vorbereitet: Helgoland.

**Was der Schalter nicht kann:** Sätze im Fließtext („Taufen in St. Clemens
Büsum, St. Bartholomäus Wesselburen …") muss ein Mensch umschreiben. Beim
lokalen Bauen meldet Hugo solche Stellen mit Seite und Gemeindename.

**Orte sind keine Gemeinden.** Meersegen und das Tauffest am Deich liegen zwar
in Büsum, sind aber Angebote der Region. Sie stehen in `data/orte.yaml` und
haben einen eigenen Schalter, damit sie beim Ruhen der Gemeinde nicht
mitverschwinden.

## Signature-Projekte

Seiten unter `content/besonderes/` bekommen automatisch den Typ `projekt`.
Aus einer Pflege entstehen drei Dinge: die Seite selbst, die Kachel auf der
Startseite (`aufStartseite: false` unterdrückt sie) und der Eintrag in der
Navigation (`inNavigation: false` unterdrückt ihn).

## Lokal starten

```bash
hugo server
# → http://localhost:1313
```

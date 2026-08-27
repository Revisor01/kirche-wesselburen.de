# kirche-wesselburen.de

Website des **Kirchspiels West** (Ev.-Luth. Kirchenkreis Dithmarschen) mit den
Gemeinden **Wesselburen** und **Neuenkirchen**.

Termine, Blog-Beiträge und Predigten kommen live aus **ChurchDesk** (Organisation 2729).

## Tech

- **Hugo** (extended, v0.165+) — statische Site, kein Theme, eigene Layouts unter `layouts/`
- **Sveltia CMS** unter `/admin` (folgt)
- **Bildpipeline**: `layouts/partials/bild.html` — nie `<img>` direkt schreiben

## Gemeinden an- und abschalten

Alles steht in `data/gemeinden.yaml`. `aktiv: false` nimmt eine Gemeinde
vollständig von der Website (Navigation, Übersicht, Terminfilter, Fußzeile),
ohne Inhalte zu löschen. Zurückschalten: `aktiv: true`.

Aktuell aktiv: Wesselburen, Neuenkirchen.
Ruhend: Büsum, Urlauberseelsorge. Vorbereitet: Helgoland.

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

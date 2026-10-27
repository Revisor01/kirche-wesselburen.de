# kirche-wesselburen.de

Website der Kirchengemeinden Wesselburen und Neuenkirchen im Kirchspiel West
(Ev.-Luth. Kirchenkreis Dithmarschen), gepflegt über eine Redaktionsoberfläche.

## Worum es geht

Die Seite stellt Gemeinden, Lebensfeste, Markenzeichen, Geschichten, Musik und
Predigten vor. Termine, Blog-Beiträge und Predigten kommen live aus ChurchDesk.
Gemeinden lassen sich an- und abschalten, ohne Inhalte zu löschen.

## Versionen

Was sich wann geändert hat, steht in [CHANGELOG.md](CHANGELOG.md), nach
[Keep a Changelog](https://keepachangelog.com/de/1.1.0/).

## Lokal starten

Voraussetzung ist Hugo (extended, ab 0.165).

```bash
hugo server
# → http://localhost:1313
```

## Prüfungen

Zwei Skripte laufen bei jedem Deploy und lassen sich lokal aufrufen:

```bash
python3 scripts/pruefe-cms-felder.py         # jedes Layout-Feld im CMS pflegbar?
python3 scripts/pruefe-ruhende-gemeinden.py  # abgeschaltete Gemeinde im HTML?
```

Das erste stellt sicher, dass jedes Feld, das ein Layout auswertet, in der
Redaktionsoberfläche ein Eingabefeld hat; sonst ließe es sich nicht pflegen
(etwa Bildnachweise). Das zweite bricht den Deploy ab, wenn eine ruhende
Gemeinde doch im HTML steht.

## Gemeinden an- und abschalten

Alles steht in `data/gemeinden.yaml`. `aktiv: false` nimmt eine Gemeinde
vollständig von der Website (Navigation, Übersicht, Terminfilter, Fußzeile),
ohne Inhalte zu löschen. Zurückschalten: `aktiv: true`.

**Was der Schalter nicht kann:** Sätze im Fließtext („Taufen in St. Clemens
Büsum, St. Bartholomäus Wesselburen …“) muss ein Mensch umschreiben. Beim
lokalen Bauen meldet Hugo solche Stellen mit Seite und Gemeindename.

**Orte sind keine Gemeinden.** Meersegen und das Tauffest am Deich liegen zwar
in Büsum, sind aber Angebote der Region. Sie stehen in `data/orte.yaml` und
haben einen eigenen Schalter (`sichtbar`), damit sie beim Ruhen der Gemeinde
nicht mitverschwinden.

## Markenzeichen

Seiten unter `content/besonderes/` bekommen automatisch den Typ `projekt`.
Aus einer Pflege entstehen drei Dinge: die Seite selbst, die Kachel auf der
Startseite (`aufStartseite: false` unterdrückt sie) und der Eintrag in der
Navigation (`inNavigation: false` unterdrückt ihn).

## Betrieb

Jeder Merge auf `main` baut die Seite mit Hugo und überträgt sie per rsync
über SSH auf den Webserver. Das erledigt der gemeinsame Baustein `website.yml`
aus `Revisor01/workflows` (aufgerufen in `.github/workflows/deploy.yml`), mit
beiden Prüfskripten, einer Kontrolle auf Startseite und Sitemap und einem
Trockenlauf vor jeder Übertragung. Von Hand lässt sich der Workflow mit der
Option „Nur Trockenlauf“ starten. Schlüssel und Ziel stehen als
Repository-Secrets (`DEPLOY_SSH_KEY_B64`, `DEPLOY_ZIEL`).

Die Redaktionsoberfläche ist Sveltia CMS unter `/admin` mit GitHub als
Backend und deutschen Beschriftungen. Der ChurchDesk-Partner-Token in
`hugo.toml` ist ein öffentlicher Lesezugriff und kein Geheimnis; beim Bauen
kann ihn die Umgebungsvariable `CHURCHDESK_PARTNER_TOKEN_WEST` ersetzen.

## Aufbau

```
kirche-wesselburen.de
├── archetypes/  — Vorlage für neue Geschichten
├── assets/      — CSS, Bilder und JavaScript (ChurchDesk-Abruf, Termine, Navigation)
├── content/     — Seiten: Gemeinden, Lebensfeste, Markenzeichen, Geschichten, Predigten, Termine
├── data/        — Gemeinden, Orte, Personen, Büros, Kontakt, Predigten
├── layouts/     — eigene Layouts ohne Theme, Bausteine in partials/
├── scrape/      — Material aus dem bisherigen Auftritt und dessen Aufbereitung
├── scripts/     — die beiden Prüfskripte
└── static/      — Redaktionsoberfläche (admin/), Blätterer und Magazin
```

**Worauf es beim Bauen ankommt:**
- **Bilder nur über `layouts/partials/bild.html`**, nie `<img>` direkt
  schreiben.

## Kontakt

Pastor Simon Luthe · [mail@simonluthe.de](mailto:mail@simonluthe.de) ·
[simonluthe.de](https://simonluthe.de)

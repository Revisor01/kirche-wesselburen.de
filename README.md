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

Beide laufen bei jedem Deploy:

```bash
python3 scripts/pruefe-cms-felder.py         # jedes Layout-Feld im CMS pflegbar?
python3 scripts/pruefe-ruhende-gemeinden.py  # abgeschaltete Gemeinde im HTML?
```

## Gemeinden an- und abschalten

`aktiv: false` in `data/gemeinden.yaml` nimmt eine Gemeinde überall von der
Website, ohne Inhalte zu löschen. Fließtext, der sie nennt, muss ein Mensch
umschreiben; Hugo meldet solche Stellen beim lokalen Bauen.

Orte wie Meersegen und das Tauffest am Deich sind Angebote der Region, keine
Gemeinden: eigener Schalter `sichtbar` in `data/orte.yaml`.

## Markenzeichen

Seiten unter `content/besonderes/` haben den Typ `projekt` und erscheinen als
Seite, Kachel auf der Startseite (`aufStartseite: false`) und Eintrag in der
Navigation (`inNavigation: false`).

## Betrieb

Jeder Merge auf `main` baut die Seite und überträgt sie per rsync
(`.github/workflows/deploy.yml` mit `website.yml` aus `Revisor01/workflows`,
samt Prüfskripten und Trockenlauf; von Hand auch „Nur Trockenlauf“). Schlüssel
und Ziel: Secrets `DEPLOY_SSH_KEY_B64`, `DEPLOY_ZIEL`.

Redaktion: Sveltia CMS unter `/admin` mit GitHub als Backend. Der
ChurchDesk-Partner-Token in `hugo.toml` ist ein öffentlicher Lesezugriff;
`CHURCHDESK_PARTNER_TOKEN_WEST` kann ihn beim Bauen ersetzen.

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

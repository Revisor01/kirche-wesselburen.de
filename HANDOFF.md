# Übergabe — Stand 10. September 2026

Neubau der Website für die Kirchengemeinden Wesselburen und Neuenkirchen.
82 Commits, live unter **wesselburen.godsapp.de** (Probeausgabe, für
Suchmaschinen gesperrt).

**Wie gearbeitet wird, steht in `CLAUDE.md`** — Start, Baustein-Aufbau, die
CSS-Fallen, CHANGELOG- und Commit-Regeln. Hier steht nur, was gerade gilt und
was noch offen ist.

## Was steht

**Startseite** — Bildwechsel, Gemeindeauswahl, Termine, Geschichten,
Markenzeichen, letzte Predigt, Lebensfeste, Menschen, Gemeinden.

**Lebensfeste** (`/segen/`) — Übersicht mit goldenem Kopf und sechs
Farbspalten, sechs Detailseiten mit Karten, Fragen-Akkordeon, Formular und
Querverweisen.

**Markenzeichen** (`/besonderes/`) — 17 angelegt, 10 sichtbar, 7 gehören zu
ruhenden Gemeinden. Mohltied mit Magazin und Spendenwegen, Jugendreise mit
Anmeldung.

**Gemeindeseiten** — acht Abschnitte, abgeglichen gegen das Vorbild
kirche-wesselburen-buesum.de: Kopf, Infozeile, Kirche mit ihrer Geschichte,
Markenzeichen des Ortes, Termine, Mitarbeitende, Kontaktleiste. Die Infozeile
nennt Pastor:innen und Kirchenmusik aus `data/personen.yaml`.

**Geschichten** (`/geschichten/`) — was Kirche bewirkt, erzählt an einzelnen
Menschen. Ersetzt den Blog als „Aktuelles" auf der Startseite. **Sechs
Gerüste, noch ohne fertigen Text — siehe unten.**

**Weitere** — `/termine`, `/predigten` (32 Predigten), `/musik` mit
Konzert-Slider.

**Redaktion** unter `/admin`, 58 Felder, geprüft von
`scripts/pruefe-cms-felder.py`.

## ChurchDesk (Org 2729)

Vier Eigenheiten, alle gegen die Live-Daten geprüft:

1. **Kein Filter nach Gemeinde.** Es kommt alles; gefiltert wird über
   `parishes[].id`.
2. **Höchstens 100 Termine pro Abruf, ohne Fehlermeldung.** Deshalb
   Monatsfenster mit Halbierung bei genau 100 Treffern.
3. **Kein HTTP-Zwischenspeicher**, deshalb Sitzungsspeicher. Der Schlüssel
   trägt `ABRUF_VERSION` in `churchdesk.js` — **bei Änderungen an der
   Abruflogik hochzählen**, sonst liefern Browser tagelang den alten Stand.
   Steht aktuell auf `v4`.
4. **Redaktionsmarker stehen unterschiedlich.** `KAT:` steht bei Blogs in
   einem eigenen `<p>`, bei Terminen als reiner Text mit Zeilenumbruch. Die
   Funktion `ohneMarker()` räumt beide Formen ab.

Gottesdienste erkennt man an Kategorie **71542**, nicht am Titel.
Mitwirkende stehen in einem eigenen Feld, nicht in der Beschreibung.

### Eingebettete Formulare

Die eingebettete Seite **meldet ihre Höhe nicht** — kein postMessage, kein
Resizer. Die Höhe steht deshalb fest im Baustein, und zu klein heißt: der
Absenden-Knopf ist nicht erreichbar. Für schmale Geräte ist sie einzeln
setzbar (`hoeheSchmal`), weil der Aufschlag je Formular stark schwankt.

| Formular | gesetzt | Adresse |
|---|---|---|
| Taufe | 4400 | `forms.churchdesk.com/f/WVidV5OkEg/embed` |
| Trauung | 3500 | `…/f/zmplzodIEI/embed` |
| Konfirmation | 5000 | `…/f/khAlKq0Dtq/embed` |
| Jugendreise | 4400 / schmal 5600 | `…/f/gLQZT1qZTh/embed` |

Der bisherige Auftritt hatte überall 2400 stehen — dort war der Knopf nicht
erreichbar.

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

Geprüft mit eingeschaltetem Büsum: mehr Markenzeichen, dritte Bildfolie,
weitere Fußzeilenspalte. `scripts/pruefe-ruhende-gemeinden.py` bricht den
Deploy ab, falls eine ruhende Gemeinde doch im HTML steht.

Aktiv: Wesselburen, Neuenkirchen. Ruhend: Büsum, Urlauberseelsorge,
Helgoland.

## Bekannte offene Punkte

- **Die sechs Geschichten sind Gerüste.** Ihre Platzhalter („[Der Satz, der
  hängen blieb.]") stehen öffentlich auf der Seite — auf ausdrücklichen
  Wunsch, damit der Aufbau in echt zu sehen ist. **Vor einer Bekanntgabe der
  Adresse zu ersetzen.** Bei „Was am Grab gesagt wurde" zusätzlich die
  Einwilligung der Angehörigen einholen; die Trauergeschichte steht deshalb
  auf `namensform: anonym`.
- **Neuenkirchen: Anschrift unvollständig.** Für St. Jacobi sind Straße,
  Wegbeschreibung und Kartenlink nicht belegt; auf der Seite steht nur
  „25792 Neuenkirchen", der Anreise-Block entfällt dadurch. Wesselburen ist
  vollständig.
- **Zwei Markenzeichen ohne eigenes Bild:** Musikfestival (sichtbar) und
  Orgelmatineen (ruhend). Beide fallen auf ein Ersatzmotiv zurück und wirken
  nicht kaputt; für das Musikfestival liegt kein passendes Motiv vor.
- **Bildrechte:** `JC` ist **Jan Ole Klausen**, `Crystal` ist **Propst
  Dr. Andreas Crystall** (so die Schreibweise im Repo). **`BP` bleibt
  ungeklärt** — die Vermutung Brigitte Petersen ist nicht bestätigt, sie
  kommt auch ausgeschrieben vor. Zusammenzuführen wären außerdem `SL` +
  `Simon Luthe` und `GraphicStock` + `Graphic Stock`. Einzelheiten in
  `scrape/aufbereitet/FRAGEN.md`.
- **Nur 15 % der Termine haben ein Bild.** Termine ohne eigenes Foto zeigen
  ersatzweise das Motiv des Angebots oder die Kirche der Gemeinde.
- **Doppelte Überschrift im CHANGELOG:** „### Behoben" steht zweimal in
  derselben Version. Nach Keep a Changelog gehört jede Überschrift einmal je
  Version; die beiden Blöcke sind zusammenzuführen.

## Erledigt seit der letzten Übergabe

- Gemeindeseiten auf den vollen Aufbau gebracht, gegen
  kirche-wesselburen-buesum.de abgeglichen: acht von acht Abschnitten.
- Öffnungszeit von St. Bartholomäus ergänzt (täglich 10–16 Uhr).
- Geschichten ersetzen den Blog als „Aktuelles".
- Musikseite mit Konzert-Slider, Fußzeile nach dem Vorbild, Mobilmenü.
- `CLAUDE.md` angelegt.

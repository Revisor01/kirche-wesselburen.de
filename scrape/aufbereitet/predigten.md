# Predigtarchiv — Bestandsaufnahme aus der Live-API

Quelle: ChurchDesk Blog-API, Org **2729**, abgerufen am 27.08.2026.

## Wichtige Abweichung zur Annahme

Die Predigten hängen **nicht** am API-Feld `category`. Dort steht der *Ort*
(Wesselburen 56, Büsum 7, Neuenkirchen 1, Urlauberseelsorge 1).
Die Zuordnung passiert über eine `KAT:`-Zeile im `summary`-Feld —
dieselbe Stelle, an der auch `PASTOR:` und `BIBELTEXT:` stehen.

## Zahlen

- **32 Predigten** (von 65 Blog-Einträgen insgesamt)
- Zeitraum: **2024-11-03 bis 2026-05-31**
- mit `PASTOR:`: **32/32**
- mit `BIBELTEXT:`: **30/32**

### Nach Jahr

| Jahr | Predigten |
|---|---|
| 2024 | 7 |
| 2025 | 18 |
| 2026 | 7 |

> 2024 beginnt erst im November, 2026 endet im Mai — es sind also rund
> **19 Monate durchgehend gepflegt**, kein volles Kalenderjahr am Rand.

### Prediger:innen

| Anzahl | Name |
|---|---|
| 14 | Simon Luthe |
| 13 | Ina Brinkmann |
| 1 | Propst Dr. Andreas Crystall |
| 1 | Nicolas Moumouni - Referent für Interkulturelle Kirchenentwicklung der Nordkirche |
| 1 | Veronika Kolb (Stellvertretende Kreispräsidentin, Kreis Dithmarschen) |
| 1 | Bischöfin Nora Steen |
| 1 | Ina Brinkmann, Pastor Simon Luthe |

## Datenqualität — was vor der Übernahme zu klären ist

**1. Zwei Predigten ohne `BIBELTEXT:`**

- 2025-01-19 — Von der Würde und so manchem Neid - Predigtreihe zur Aktion Mohltied 2025 (id 174790)
- 2024-11-24 — Nicht stumm bleiben - Ewigkeitssonntag (id 171009)

**2. Eine Predigt mit zwei Prediger:innen in einem Feld**

- 2025-01-01 — "Prüft alles, das Gute behaltet - Neujahr":
  `PASTOR: Ina Brinkmann, Pastor Simon Luthe` — ein Freitextfeld mit zwei Personen.
  Bei einer Sortierung nach Prediger:in fällt dieser Eintrag sonst aus dem Raster.

**3. Titel/Amtsbezeichnung stecken im selben Feld**

- `Nicolas Moumouni - Referent für Interkulturelle Kirchenentwicklung der Nordkirche`
- `Veronika Kolb (Stellvertretende Kreispräsidentin, Kreis Dithmarschen)`
- `Propst Dr. Andreas Crystall`, `Bischöfin Nora Steen`

  Für eine Filterung nach Prediger:in müssten Name und Funktion getrennt werden.

**4. `KAT:` ist ein Freitextfeld und bereits uneinheitlich**

- Ein Eintrag lautet `Predigtarchiv,&nbsp;Silvester, Gottesdienst` — mit HTML-Entity
  statt Leerzeichen. Ein simples Splitten am Komma erzeugt hier den Wert `\xa0Silvester`.

## Empfehlung zur Sortierung

**Nach Jahrgang**, mit Filter nach Prediger:in als Zusatz. Begründung aus den Zahlen:
Bibelstellen taugen nicht als Primärachse (2 fehlen ganz, und es gibt kaum Wiederholungen).
Prediger:in ist stark unwuchtig — 27 der 32 Predigten entfallen auf zwei Personen.
Das Datum ist das einzige Feld, das bei **allen 32** sauber gefüllt ist.

## Bild-Copyright — relevanter Nebenfund

Die API liefert pro Beitrag ein `image.copyright`-Feld, das **bereits gepflegt wird**.
Über alle 65 Einträge: 16x leer, sonst u.a. `SL` (20x), `Simon Luthe` (4x), `Heike Dorn` (2x),
`Ina Brinkmann` (2x), diverse Unsplash-Fotograf:innen.

Zwei Dinge dazu:
- Das Kürzel `SL` und der ausgeschriebene Name `Simon Luthe` meinen offensichtlich
  dieselbe Person, stehen aber als zwei verschiedene Werte in den Daten.
  Ebenso `GraphicStock` vs. `Graphic Stock`. Vor der Übernahme vereinheitlichen.
- Wenn der Bildnachweis Pflichtfeld werden soll: 16 Beiträge haben aktuell keinen.
  Diese Altbestände brauchen eine Nachpflege oder eine bewusste Ausnahmeregel.

Rohdaten: `predigten.json` (32 Einträge mit id, Titel, Datum, Prediger:in, Bibeltext, KAT, Copyright, URL).

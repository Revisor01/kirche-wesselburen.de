# Personenabgleich — alte Seite vs. `usps.js` (PERSON_INFO)

Drei Quellen, getrennt ausgewiesen:
- **Seiten**: Namen in den 30 gescrapten Seiten (Rollenbezeichnung + Name, `Mitwirkende:`-Zeilen)
- **API `PERSONEN:`**: strukturiertes Feld im `summary` der Blog-API (Org 2729) — 25 Beiträge nutzen es
- **usps.js**: `PERSON_INFO`, 9 Einträge

## Gesamtübersicht

| Name | Seiten | API `PERSONEN:` | in usps.js |
|---|---|---|---|
| Simon Luthe | 25 | 7 | ✅ |
| Ina Brinkmann | 18 | 1 | ✅ |
| Ulrike Verwold | 2 | 7 | ✅ |
| Gunnar Sundebo | 5 | 3 | ✅ |
| Christian Verwold | 4 | 3 | ✅ |
| Fabio Paiano | – | 2 | ✅ |
| Malte Jericke | – | 2 | ✅ |
| Thorsten A. Pech | 2 | – | ❌ |
| Bischöfin Nora Steen | 1 | – | ❌ |
| Douglas Zuniga | 1 | – | ❌ |
| Nicolas Moumouni | 1 | – | ❌ |
| Propst Dr. Andreas Crystall | 1 | – | ❌ |
| Veronika Kolb | 1 | – | ❌ |
| Heike Jühlke | – | – | ✅ (nur dort) |
| Roselinde Möller | – | – | ✅ (nur dort) |

## Auf der alten Seite / in der API, aber NICHT in `usps.js`

| Name | Kontext |
|---|---|
| Bischöfin Nora Steen | Gastpredigerin (1 Predigt) |
| Douglas Zuniga | genannt auf /glauben/st-bartholomaeus-wesselburen |
| Nicolas Moumouni | Gastprediger, Referent Interkult. Kirchenentwicklung Nordkirche |
| Propst Dr. Andreas Crystall | Gastprediger (1 Predigt) |
| Thorsten A. Pech | Konzertorganist, Orgelsommer — Startseite + Termine |
| Veronika Kolb | Gastpredigerin, Stellv. Kreispräsidentin Kreis Dithmarschen |

**Einordnung:** Die vier Gastprediger:innen sind einmalige Gäste — dafür braucht es
keinen `PERSON_INFO`-Eintrag mit Porträt, wohl aber Name und Funktion getrennt im
Predigtarchiv (siehe `predigten.md`). **Thorsten A. Pech** ist der einzige wiederkehrende
Name ohne Eintrag: Orgelsommer, prominent auf der Startseite. Ob er aufgenommen wird,
ist eine Entscheidung über den Zweck von `PERSON_INFO` (nur Hauptamtliche?), keine Datenlücke.

## Nur in `usps.js`

| Name | Bemerkung |
|---|---|
| Heike Jühlke | kommt weder in den Seiten noch im `PERSONEN:`-Feld vor |
| Roselinde Möller | kommt weder in den Seiten noch im `PERSONEN:`-Feld vor |

Beide sind laut deinen Bildpfaden Büsum (`Roselinde Möller`) bzw. extern
(`Heike Jühlke`, `img/external/`). Dass sie in Wesselburen-Inhalten fehlen, ist plausibel.

## Korrektur zu meiner ersten Einschätzung

In einer früheren Fassung hatte ich Sundebo, Paiano und Jericke als "nicht auf der alten
Seite" geführt. Das war zu kurz gegriffen — mein erster Namensfilter suchte nur nach
`Rolle + Name` im Fließtext. Tatsächlich:

- **Gunnar Sundebo: 5 Fundstellen** auf `/musik` und `/musik/klapmeyer-orgel`, dort als
  *Kirchenmusikdirektor* geführt ("unser Kirchenmusiker Gunnar Sundebo"). Er ist also
  **auch für Wesselburen relevant**, nicht nur Büsum.
- **Malte Jericke (2×) und Fabio Paiano (2×)** stehen im `PERSONEN:`-Feld der API.

## Schreibweise Sundebo — bitte korrigieren

Die alte Seite schreibt an allen 5 Stellen **Sundebo**. `usps.js` schreibt ebenfalls
`Gunnar Sundebo`. Deine Bilddatei heißt aber `st-clemens-kantor-gunnar-sundbo.jpg`
(ohne *e*) — der Dateiname ist die Abweichung, nicht die Daten.

## Weitere Datenpunkte

- Predigtarchiv: einmal `PASTOR: Ina Brinkmann, Pastor Simon Luthe` — zwei Personen
  in einem Freitextfeld (Neujahr 2025).
- Das `PERSONEN:`-Feld ist bereits ein brauchbarer strukturierter Anker für eine
  Personen-Verknüpfung im CMS — es wird in 25 der 65 Beiträge gepflegt.


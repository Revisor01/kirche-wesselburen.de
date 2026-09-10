# FRAGEN — Entscheidungen für Simon

Punkte, die ich beim Aufbereiten **nicht selbst entschieden** habe.

---

## 1. Redaktionsfehler auf /musik — was soll da stehen?

Im Absatz "Konzerte" auf der alten Seite steht ein abgebrochener Satz:

> Seit vielen Jahren ist die St. Bartholomäus-Kirche Spielort des Schleswig-Holstein
> Musikfestivals und aufgrund seiner wunderbare Akustik sowie der Schönheit und
> Schlichtheit der Kirche ein besonderer Konzertort für **&nbsp;&nbsp;zieht** Musikliebhaber
> von nah und fern an.

Da fehlt etwas zwischen "Konzertort für" und "zieht". Zusätzlich ist "seiner wunderbare
Akustik" grammatisch falsch (die Kirche → *ihrer wunderbaren*).
Nicht geglättet, wie besprochen. Steht so in `inhalte/musik.md`.

**Zweiter Tippfehler auf derselben Seite:** Die Überschrift lautet
"Musik begeistert Herz und **SEele**" — großes E in der Mitte.
Auch nicht korrigiert, gehört aber wohl schlicht zu "Seele".

---

## 2. Alte und neue Fassung gehen inhaltlich auseinander

Bei 6 von 7 vergleichbaren Seiten hat die **alte** Seite mehr Text — teils doppelt so viel.
Das ist kein reines Kürzen: Die Seiten sind unterschiedlich *aufgebaut*.

| Thema | dein Repo | alte Seite | |
|---|---|---|---|
| lebensfeste__taufe | `taufe.html` 1975 Z. | 4165 Z. | ← alte Fassung deutlich länger |
| lebensfeste__hochzeit | `trauung.html` 2077 Z. | 4139 Z. | ← alte Fassung deutlich länger |
| lebensfeste__trauerfeier | `abschied.html` 3376 Z. | 4536 Z. |  |
| musik | `musik.html` 7151 Z. | 3593 Z. | ← neue Fassung länger |
| mohltied | `mohltied.html` 2710 Z. | 3949 Z. | ← alte Fassung deutlich länger |
| lebensfeste__konfizeit-2627 | `konfi.html` 4325 Z. | 9748 Z. | ← alte Fassung deutlich länger |
| index | `wesselburen.html` 1991 Z. | 2377 Z. |  |

### Beispiel Taufe — die Struktur ist eine andere

**Neue Fassung (`taufe.html`):** Ein Anfang. / Drei Wege, Ja zu sagen. / Meersegen — Tauffest
am Meer / Am Büsumer Deich / In einer unserer Kirchen / Im Wohnzimmer / Welcher Taufspruch passt? /
Sagt uns kurz Bescheid. / Andere Lebensfeste.

**Alte Fassung:** Eure Momente — Individuell gestaltet / Modern → Wir taufen alle /
Individuell → Eure Taufe, euer Tag / Persönlich → Wir lernen uns kennen /
**Häufige Fragen zur Taufe an der Nordsee** / Anfrage zur Taufe

Die neue Fassung ist klarer gegliedert und ortsbezogen (Büsum, Wohnzimmerkirche).
Die alte hat dafür einen **FAQ-Block**, der in der neuen fehlt.

**Frage:** Soll der FAQ-Teil aus der alten Fassung übernommen werden, oder ist er bewusst entfallen?
Dasselbe gilt sinngemäß für Trauung, Abschied und Konfizeit.

> Hinweis: Büsum und Urlauberseelsorge sollen ja auf "ruht" gestellt werden. Die neue
> Taufseite nennt aber "Am Büsumer Deich" und "Meersegen" als Taufort. Beim Abschalten
> von Büsum muss geprüft werden, ob solche Ortsbezüge in Wesselburen-Inhalten bleiben
> sollen — inhaltlich sind es Angebote der Region, nicht der Ortsgemeinde Büsum.

---

## 3. Veraltete Inhalte — übernehmen oder streichen?

- **/mohltied** bewirbt die "Mohltied-Kirche 2026" vom 12.–30. Januar 2026.
  Heute ist der 27.08.2026 — seit sieben Monaten vorbei. Neuer Termin bekannt?
- **/lebensfeste/konfizeit-2526** ist der Vorjahrgang (2025/26) und läuft parallel
  zu konfizeit-2627. Ins Archiv, oder ersatzlos weg?

---

## 4. Karteileichen — mitnehmen oder begraben?

Diese Seiten existieren, haben aber **nur Kopf und Fuß, keinen Inhalt**:
`/kindergarten`, `/haus-der-jugend`, `/schutzkonzept`, `/sicherung`, `/jugendarbeit`.

Bei `/schutzkonzept` habe ich das verlinkte PDF gefunden und gesichert:
`dokumente/schutzkonzept-jugendmassnahmen.pdf` (140 KB). Die Seite selbst ist leer —
das PDF ist also der eigentliche Inhalt. Soll daraus eine echte Seite werden?

`/kindergarten` und `/haus-der-jugend`: Gibt es diese Einrichtungen (noch)?
Wenn ja, fehlt der Text komplett und muss neu geschrieben werden.

---

## 5. Sünndag — extern lassen oder einbetten?

Die alte Seite lädt 16 Magazincover **extern** von `xn--snndag-3ya.de` und verlinkt 49×
dorthin. Im anderen Repo liegen die Cover **lokal** (`img/sunndag/cover-1..15`).
Zwei Fragen: Bleibt Sünndag eine reine Verlinkung, und wer pflegt die Cover künftig?

---

## 6. Bildrechte — 7 ungeklärte Bilder

Siehe `BILDRECHTE.md`. Wenn der Bildnachweis Pflichtfeld wird, blockieren diese sieben
die Migration, solange sie leer sind. Besonders:
- `hero-taufe.jpg`, `hero-hochzeit.jpg`, `hero-trauerfeier.jpg` — generische Namen, keine Spur
- `person-ina-brinkmann.jpg` — Facebook-CDN-Namensmuster, Rechtelage prüfen
- Die 15 Raczka-Fotos sind zugeordnet, aber: Gibt es eine Nutzungsvereinbarung,
  und wie soll die Nennung lauten?

Zusätzlich in der ChurchDesk-API: **16 von 65 Beiträgen ohne `image.copyright`**,
und `SL` vs. `Simon Luthe` als zwei Werte für dieselbe Person.

---

## 7. Thorsten A. Pech in die Personenliste?

Er taucht 2× auf (Orgelsommer, prominent auf der Startseite), steht aber nicht in
`usps.js`. Nur Hauptamtliche dort, oder auch wiederkehrende Gastmusiker:innen?

---

## 8. Sortierung des Predigtarchivs

Meine Empfehlung aus den Daten: **nach Jahrgang**, Prediger:in als Zusatzfilter.
Begründung und Zahlen in `predigten.md`. Bitte bestätigen oder anders entscheiden.


---

## 9. Bild-Copyright in der ChurchDesk-API — Korrektur meiner ersten Zahl

Ich hatte gemeldet, 16 Beiträge hätten kein `image.copyright`. Das war ungenau:
die 16 waren schlicht die Zahl der leeren Werte, ohne zu trennen, ob überhaupt ein
Bild da ist. Nachgezählt über alle 65 Beiträge:

| | Anzahl |
|---|---|
| Beiträge **ohne Bild** (Credit-Frage stellt sich nicht) | 15 |
| Beiträge **mit Bild und Credit** | 49 |
| Beiträge **mit Bild, aber ohne Credit** | **1** |

Die Lage ist also deutlich besser als zunächst gemeldet. Der einzige echte Fall:

- **id 170669** — "Lebendiger Adventskalender 2024", 03.12.2024, KAT: *Lebendiger Adventskalender*

**Frage an Simon:** Für diesen einen Beitrag den Urheber nachtragen — oder ist das Bild
ohnehin ein Altbestand, der nicht migriert wird?

### Das eigentliche Problem sind uneinheitliche Schreibweisen

Bei den 49 gepflegten Credits stehen dieselben Urheber unter verschiedenen Namen:

| Wert | Anzahl |
|---|---|
| `SL` | 20 |
| `Simon Luthe` | 4 |
| `Heike Dorn` | 2 |
| `GraphicStock` | 2 |
| `Ina Brinkmann` | 2 |
| `Foto: Jeremy Yap / Unsplash` | 1 |
| `Tatiana Reusche / Unsplash` | 1 |
| `Rod Long / Unsplash` | 1 |
| `Shilo Labelle / Unsplash` | 1 |
| `Laszlo Biro / Unsplash` | 1 |
| `Gesine Hansen` | 1 |
| `Gerhard Kühne` | 1 |
| `BP` | 1 |
| `pixabay` | 1 |
| `Brigitte Petersen` | 1 |
| `Louis Hansel` | 1 |
| `Graphic Stock` | 1 |
| `Daniele Levis Pelusi` | 1 |
| `Matt Hardy` | 1 |
| `Crystal` | 1 |
| `Isabelle Kronemberger` | 1 |
| `Diakonie` | 1 |
| `Nora Steen` | 1 |
| `JC` | 1 |

**Zusammenzuführen wären:** `SL` + `Simon Luthe` (dieselbe Person, 24 Beiträge zusammen)
und `GraphicStock` + `Graphic Stock`.

**Aufgelöst am 10.09.2026:**
- `JC` → **Jan Ole Klausen**
- `Crystal` → **Propst Dr. Andreas Crystall** (so die Schreibweise im übrigen Repo:
  mit C und zwei l; er steht dort als Gastprediger mit einer Predigt)

**Weiterhin offen:** **`BP`**. Die Vermutung Brigitte Petersen ist nicht bestätigt —
sie kommt auch ausgeschrieben vor, was dagegen sprechen kann.

**Frage:** Vor der Migration vereinheitlichen? Wenn Bildnachweis Pflichtfeld mit fester
Auswahlliste wird, müssen die Kürzel ohnehin aufgelöst werden.


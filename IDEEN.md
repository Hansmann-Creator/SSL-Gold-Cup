# SSL Gold Cup App – zentrale Ideen- und To-do-Liste

Stand: 10.12.2026 (Rio) · App-Version 2.44 · Projekt-Dokument und Repo-Spiegel IDEEN.md sind gleich

> **Hauptliste.** Das Original liegt im claude.ai-Projekt „SSL“ als `claude/App_Feature_Ideen.md`. Diese Datei `IDEEN.md` im Repo ist der Spiegel (Sicherung unabhängig vom Claude-Konto). Wer die Liste ändert, aktualisiert immer beide Fassungen.

## So funktioniert diese Liste
- **Einziger Sammelort** für alle Ideen, Wünsche, Bugs und Entscheidungen zur App, egal aus welchem Chat.
- **Stichwort in jedem Chat des SSL-Projekts:** „Idee notieren“ oder „auf die Liste“. Claude liest dieses Dokument, trägt den Punkt in den passenden Abschnitt ein (mit Datum und Status) und schreibt es komplett zurück.
- **Umsetzung:** Im Bau-Chat (mit Repo-Zugriff) z. B. „Arbeite die Punkte mit Status GO ab“ sagen. Der Bau-Chat setzt erledigte Punkte auf ERLEDIGT und spiegelt die Liste als IDEEN.md ins GitHub-Repo.
- **Status:**
  - OFFEN = gesammelt, noch nicht entschieden
  - GO = Hansi hat zugestimmt, kann gebaut werden
  - ENTWURF = Entwürfe liegen vor, Hansi wählt
  - PRÜFEN = muss im Code oder live geprüft werden
  - WARTET = hängt an einer Voraussetzung (siehe Abschnitt G)
  - ERLEDIGT / VERWORFEN (mit App-Version in Klammern)

---

## A. Feste Regeln und Entscheidungen (gelten immer)
1. **Layout in allen Sprachen prüfen:** Bei jeder Änderung das Layout in ALLEN angebotenen Sprachen auf dem Handy kontrollieren. Nichts darf sich überdecken, kollidieren, abgeschnitten werden oder verrutschen. (30.11.)
2. **Livestream- und Tracking-Buttons:** Die Buttons wie auf Home unter „Today“ (roter YouTube-Button, gelber Pin) sind überall der Standard.
3. **Keine Umleitung auf externe SSL-Seiten:** Tracking, Nations Ranking usw. werden in der App nachgebaut.
4. **Keine Warnhinweise, die wie Fehler aussehen.**
5. **Seglerfotos:** Die offiziellen RAID-Fotos (SAILOR_PHOTOS) haben immer Vorrang und dürfen ältere überschreiben.
6. **Die App ist offiziell:** Freigaben der SSL liegen vor, u. a. für Fotos.
7. **Farbe der Interview-/Race-Report-Symbole und der Rennseiten-Buttons = Variante B (Eisblau)**, entschieden am 30.11. Gold bleibt für Golden Day, ×2 und Sieger reserviert.
8. **Live-Kommentar:** vorerst nichts, was Kosten verursacht.
9. **Kein Selbsteintragen von Ergebnissen:** Für Hansi keine Option, alles muss automatisch kommen.
10. **Varianten zur Auswahl als Screenshots schicken, nicht als Links.** Variantenlinks landen bei Hansi auf der Startseite. (30.11.)
14. **Das Gesicht des Seglers darf nie von Schrift überdeckt werden** – höchste Priorität bei jedem Layout (30.11.).
11. **Trikots: immer die offiziellen Fotos** (Team-Seiten/SSL-Store). Die selbst gezeichneten Trikots nur in absoluten Ausnahmefällen (Teams ganz ohne offizielles Bild: COL, GRE, MYA, SEY). (30.11.)
12. **Suche überall hinter einer Lupe:** Keine dauerhaft sichtbaren Suchfelder; Lupe antippen, das Feld fährt aus. Einheitliches Design. (30.11.)
13. **Teamfarben = Trikotfarben** (nicht Flaggenfarben) für alle Hintergründe in Teamfarben. (30.11.)
15. **Offizielle Tages-Aufstellungen sind die letzte Instanz** für Positionen und Trikotnummern: Google-Drive-Ordner „Line-Ups“ (ID 1DTBuq_zN-b9m297yhWb8ZBuYE8yGnEUV) → Day_N → „Team lineups“, ein Bild pro Team. Jeden Renntag vor dem ersten Start einlesen; bei Widerspruch gewinnt die Aufstellung. (2.12.)

---

## B. Bugs
- **B1 [ERLEDIGT 2.16]** Teams-Tab, „in der aktuellen Runde“: Antippen öffnete die Teamseite nicht. Klick-Handler deckt die neuen Zeilen ab (`.tm2`).
- **B2 [ERLEDIGT 2.25, PRÜFEN auf Geräten]** Start-Tab nach dem Neuladen: Frischer Start und manuelles Neuladen öffnen immer Home; nur das automatische Update behält die Seite.
- **B3 [ERLEDIGT 2.16]** Bildergalerie im Seglerprofil: Bilder werden vorgeladen, der Zähler wechselt nur zusammen mit dem Bild.
- **B4 [ERLEDIGT 2.27, PRÜFEN auf Geräten]** Header-Animation beim Scrollen: weicher Übergang ohne harten Balken (2.26), Logo macht keinen Schlenker nach oben mehr und wird nicht abgeschnitten (2.27).
- **B5 [ERLEDIGT 2.27]** Foto im Merch-Produktfenster öffnete sich hinter dem Pop-up. Zoom öffnet jetzt darüber.
- **B6 [ERLEDIGT 2.26]** Variantenlinks gingen beim Auto-Update verloren (`tryReload` behält jetzt die Parameter). Trotzdem gilt Regel A10.

## C. Design-Feinschliff
- **C1 [ERLEDIGT 2.25]** Rennnummer auf Home nach rechts.
- **C2 [ERLEDIGT 2.26]** Interview- und Race-Report-Symbole in Eisblau.
- **C3 [ERLEDIGT 2.25/2.26]** Buttons in Race Details: Interviews → Race Report → Replay, gleich gestaltet, Eisblau.
- **C4 [ERLEDIGT 2.25]** „×2 Pkt“-Badge eine Zeile tiefer unter „Gruppe X“.
- **C5 [ERLEDIGT 2.25]** Sortieranzeige auf der Seglerseite direkt am Pfeil.
- **C6 [ENTWURF]** Abgeschnittene Positionen in der Seglerliste: Variante a (Position eigene Zeile, aktuell Standard) oder b (Teamname gekürzt). Seit 2.26 steht dort das Land statt des Teamnamens. Hansi wählt – Screenshots schicken (A10).
- **C7 [ERLEDIGT 2.25]** Interview-Player: Restzeit unten rechts, größere Zeitleiste.
- **C8 [ERLEDIGT 2.16/2.27]** Teams-Übersicht: Filter in einer Zeile, Sortierung direkt daneben; Suche jetzt hinter der Lupe.
- **C9 [ERLEDIGT 2.16]** Untere Tab-Leiste: Highlight sitzt nur hinter dem Symbol.
- **C10 [ERLEDIGT 2.16]** Competition-Tab: roter Punkt und Parallelogramm weg, „Champion“ bei GC 2023 größer.
- **C11 [ERLEDIGT 2.16]** Hinweis „Tap a sailor for the story“ entfernt.
- **C12 [ERLEDIGT 2.16]** Home „Latest Results“: Überschrift ist der Link, Trennlinien.
- **C13 [ERLEDIGT 2.19]** Home-Banner: „Next Race“ + Status-Pille links, Timer rechts.
- **C14 [ERLEDIGT 2.16/2.26]** Seglerseite: Kasten „Jersey #“ ersetzt („Rennen in Rio“, jetzt Zahlenleiste im Matchday-Kopf).
- **C15 [ERLEDIGT 2.27]** Lange Seglernamen kollidieren nicht mehr mit dem Trikot (Trikot steht jetzt unten auf der Seite).
- **C16 [ERLEDIGT 2.16]** Golden Day als goldenes Band, Antippen öffnet den Glossar-Eintrag.
- **C17 [ERLEDIGT 2.16]** Matchboard: standardmäßig keine Linien, Antippen zeigt Wege, zweites Antippen öffnet das Team.
- **C18 [WARTET]** Team-Spitznamen: KOR = „Red Fury“, JPN = „Rising Sun“ eingetragen. Für den vollständigen Abgleich fehlt Hansis früherer Screenshot aller Spitznamen.
- **C19 [ERLEDIGT 2.25]** „inoffiziell“ → „offiziell“ in allen Sprachen und in der README (GitHub-Beschreibung ist leer).
- **C20 [ERLEDIGT 2.26]** Lange Vornamen in Listen werden zur Initiale („K. Mohd Afendy“), voller Name auf der Detailseite.
- **C21 [ERLEDIGT 2.26]** Seglerliste zeigt das Land neben der Flagge; Teamliste zeigt den Spitznamen in eigener Zeile.
- **C22 [ERLEDIGT 2.26]** Rennzeilen auf Home: Pfeil oben rechts über der Rennnummer.
- **C23 [ERLEDIGT 2.26/2.27]** Seglerseite „Matchday-Hero“: Teamfarben, großes Porträt, Nummer groß und dezent hinter dem Segler, lesbare Namen (Verlauf + Schatten), kleinerer Kopf; offizielles Trikot ganz unten mit Button in den Store (Kapitän → Kapitänstrikot, sonst Teamtrikot).
- **C24 [ERLEDIGT 2.27]** Teamseite: Kopf im Stil des Seglerporträts mit großem Emblem auf Teamfarben, Ranking-Pille; Kapitänstrikot unten mit Store-Link; Emblem passt in die Kachel; Sprache im Block „Hintergrund“.
- **C25 [ERLEDIGT 2.27]** Mögliche Teampositionen: Auswahl scrollt die Aufstellungsleiste zum Segler und hebt ihn hervor.
- **C26 [ERLEDIGT 2.27]** Mehr-Tab: „Neu in der App“-Karte oben entfernt, „App teilen“ ganz oben im neuen Design, Favoriten ohne Zählzeile, Merch-Karte mit Fächer-Bild.
- **C27 [ERLEDIGT 2.27]** Gruppentabellen: Pfeile neben den Ländern in allen Gruppen auf einer Linie.
- **C28 [ERLEDIGT 2.28]** Seglerkopf überarbeiten (gebaut: Variante 1 „Name oben“ – Name groß, Positionen untereinander, Trikotnummer als Verlaufszahl ohne Beschriftung, Land in der Kopfzeile neben dem Zurück-Pfeil; alle Porträts per Gesichtserkennung platziert, Gesicht nie unter Schrift; Fotos ohne Transparenz laufen rechts weich aus). Ursprünglicher Auftrag: (Hansi 30.11., 22:37): Schrift darf nie über dem Gesicht liegen (Rodion Luka besonders schlimm), die Nummer muss ganz hinter dem Kopf verschwinden (Ian Ainslie: liegt teils darüber), der Kopf noch kleiner. Drei Entwürfe geschickt: A „Geteilter Kopf“ (Text links, Foto rechts), B „Bühne + Namensschild“ (Foto oben, Name auf eigener Karte darunter), C „Kompakte Karte“ (Porträtkachel links, Infos rechts). Hansi wählt.
- **C29 [ERLEDIGT 2.28]** Lautsprecher-Symbol im Seglerkopf entfernen, keine gepunktete Unterstreichung unter Namen. Lautschrift nur beim Antippen des Namens als Popup direkt darunter, nie abgeschnitten.
- **C30 [OFFEN, mit C28 bauen]** „SSL-Rang“ antippen → SSL-Rangliste öffnet sich, zum Segler gescrollt und markiert.
- **C31 [teilweise ERLEDIGT 2.28 – Beschriftung: „Rennsiege · Rio 2026“, „Punkte · Team · Rio 2026“, „Podien · Karriere“; Antippen → Liste der gewonnenen Rennen: OFFEN]** „Laufsiege“ antippen → Liste der gewonnenen Rennen. Beschriftungen präzisieren (z. B. „Laufsiege in Rio“, „Rio-Punkte Team“, „Podien Karriere“), damit klar ist, worauf sich die Zahl bezieht.
- **C32 [OFFEN, mit C28 bauen]** Möglichst viel anklickbar machen; die Kacheln R1–R4 öffnen die jeweiligen Renndetails.
- **C33 [OFFEN, mit C28 bauen]** Teamkollegen als waagerecht scrollbare Porträtreihe wie die Aufstellung auf der Teamseite, statt des großen Kastens.
- **C34 [ERLEDIGT 2.28]** Kopfzeile wurde beim Hochscrollen von der Zahlenleiste überdeckt – Seitenkopf liegt jetzt immer oben.
- **C35 [ERLEDIGT 2.28]** Jedes Porträt auf einer sichtbaren, helleren Kachel (Aufstellung, Listen); goldener Rahmen der Aufstellung wird oben nicht mehr abgeschnitten.
- **C36 [ERLEDIGT 2.28]** Mehr-Tab: „Meine Favoriten“ unter die Merch-Karte.
- **C37 [ERLEDIGT 2.28]** Rennseite: Button „Matchboard“ führte zu den Runden – führt jetzt zum Matchboard.
- **C38 [ERLEDIGT 2.28]** Home: Tages-Kacheln als Karussell – wichtigster Tag (heute bzw. nächster Renntag) groß in der Mitte, vergangene links, kommende rechts; Wischen wechselt den Tag.
- **C39 [ERLEDIGT 2.28]** Home „Entdecken“: grafische Karten im Stil der Merch-/Teilen-Karten.
- **C40 [ERLEDIGT 2.29]** Tages-Karussell neu gebaut: Tage als Kartenfächer (überlappend, zum Rand kleiner); Wischen über Tage oder Rennliste bewegt beides synchron, kein Zucken mehr beim Antippen.
- **C41 [ERLEDIGT 2.29]** Mehr-Tab: „Meine Favoriten“ auch ohne Favoriten sichtbar; Antippen zeigt nur ein kleines Popup, wie man favorisiert.
- **C42 [ERLEDIGT 2.29]** Trikotnummer im Seglerkopf wurde unten abgeschnitten (z. B. Hanna Wille 2, Hernán Umpierre 8) – jetzt immer ganz sichtbar.
- **C43 [teilweise ERLEDIGT 2.29 – PRÜFEN]** Porträts im Seglerkopf schärfer: 1200-px-Versionen (sauber hochgerechnet + leicht nachgeschärft) statt Browser-Hochskalierung. Echte Schärfe braucht größere Originale – die RAID-Porträts sind nur 600×600. Frage an Hansi: gibt es größere Originale (Shooting-Ordner)?
- **C44 [ERLEDIGT 2.30, PRÜFEN nach dem Store-Lauf]** Merch: Produktbilder sauber freistellen (KI-Freistellung statt Füllung von den Ecken; weiße Cap war zerfressen).
- **C45 [ERLEDIGT 2.30]** Store: Kopfleiste verschwindet beim Runterscrollen, kommt beim Hochscrollen wieder; Suche öffnet sich immer (auch weiter unten).
- **C46 [ERLEDIGT 2.30]** Store-Banner: wechselt alle 3 s sanft; Titel = Team (Produktname des Stores passte nicht immer, LTU-Trikot trägt „SCHEIDT“); fälschlich eingebaute Mini-Fahnen entfernt; COBI-Banner zeigt das Boot-Set.
- **C47 [ERLEDIGT 2.30]** Aussprache-Popup im Seglerkopf schwebt über dem Banner, nichts verrutscht.
- **C48 [ERLEDIGT 2.30]** Mehr: „My Favourites“ groß geschrieben, Stern als Symbol links, eine Zeile.
- **C49 [ERLEDIGT 2.30]** Tages-Karussell: kein harter Schattenrand, Tage folgen der Rennliste ohne Ruckeln, ein Wisch = genau ein Tag.
- **C50 [ERLEDIGT 2.30]** Große Rennnummern in den Rennzeilen etwas höher (2 war abgeschnitten).
- **C51 [ERLEDIGT 2.30, PRÜFEN auf Geräten]** Kopf-Übergang beim Hochscrollen: gerade Bahn statt Bogen, an das Scrollen gekoppelt (kein Flackern).
- **C52 [ERLEDIGT 2.30]** Seglerfoto sofort sichtbar (kleines Bild zuerst, scharfes danach), Bilder bleiben nach App-Updates im Speicher, Daten auf langsamem Netz schneller.
- **C53 [ERLEDIGT 2.30]** Home: Kalender und Ort als Symbole links und rechts von „Rio de Janeiro“.
- **C54 [ERLEDIGT 2.31]** Store-Trikots: wieder die offiziell freigestellten SSL-Bilder unverändert (2.30 hatte sie nochmal freigestellt und dabei beschädigt, z. B. LANGE); Ränder sauber; weiße Kappe vollständig.
- **C55 [ERLEDIGT 2.31]** LTU-Kapitänstrikot „SCHEIDT“ aus dem Store entfernt (Hinweis: im LTU-Kader steht Gintarė Scheidt; Robert Scheidt segelt für BRA).
- **C56 [ERLEDIGT 2.31]** COBI-Banner: Box ganz sichtbar.
- **C57 [ERLEDIGT 2.31]** Home: große Rennnummern berühren unten den Rahmen; Kalender-/Ort-Symbole höher und dezenter, „Rio de Janeiro“ bricht in keiner Sprache mehr um.
- **C58 [ERLEDIGT 2.31]** Chevrons in den Gruppentabellen (Competition und Teamseite) und bei „Floater“ in den Teampositionen entfernt.
- **C59 [ERLEDIGT 2.31, PRÜFEN auf Geräten]** Logo-Überblendung beim Hochscrollen überarbeitet: Richtungswechsel mitten drin bricht nicht mehr ab, Startpunkt stimmt auch, wenn die Leiste noch hereinfährt, alle Überblendungen laufen synchron zum Scrollen.
- **C61 [ERLEDIGT 2.31]** NZL heißt jetzt „Black Tide“ (bleibt auch nach dem nächtlichen Update); offizielle RAID-Porträts für ARG, BRA, CAN, FRA, NZL, POL, SUI, SWE + 3 neue POR (2.12.).
- **C62 [ERLEDIGT 2.31]** „Potential Team Positions“ heißt jetzt „Team Positions“ (alle Sprachen).
- **C63 [ERLEDIGT 2.31, PRÜFEN vor Ort]** Positionscheck aller 16 Achtelfinal-Teams (2.12.): Quellen = Rio-Trikot (RAID), Kader + Positionsgrafik der Teamseiten, offizielle SSL-Rennberichte. Neue Regel: Rennbericht > Kader und Grafik einig > Rio-Trikotnummer; Rest als „auch …“. Trikotnummer ≠ Position (NZL hat kein #3, Thomson trägt #11 und segelt Mid-Bow). Offen/unsicher: ECU (Trikots und Teamseite weichen fast überall ab), HUN (Grafik heute geändert: Bakóczy Helm, Berecz Bow+Taktiker), SWE (Grafik nennt Hanna Jonsson und Felicia Fernström, die kein Rio-Porträt haben), THA (Teamseite: Don Whitcraft Taktiker, Rennbericht: Helm – Rennbericht gilt).
- **C64 [ERLEDIGT 2.31]** Teamkopf: Ranking-Pille zweizeilig, überlappt das Emblem nicht mehr (alle Teams/Sprachen geprüft). Robert Scheidt (BRA, Kapitän) ohne falsche Zusatzposition „Pit“; „Scheidt“ bei LTU ist Gintarė Scheidt (LTU-Olympiasilber 2008, seine Frau) – korrekt.
- **D22 [ERLEDIGT 2.31]** Bootszuteilung (Bow #) pro Team und Tag auf der Rennseite (1/8-Finale 2.–5.12., Ersatztag); Zeitplan 2.12. nach Race-Committee-Aushang (Briefing 10:00, A1 12:00, danach B/C/D sobald möglich).
- **C65 [ERLEDIGT 2.32]** Offizielle Tages-Aufstellungen (Drive-Ordner „Team lineups“, Hansi 2.12.) sind ab sofort die letzte Instanz für Positionen und Trikotnummern: `lineups.json` + `tools/lineups/apply.py`, nächtlicher Roster-Neubau übernimmt sie; Teampositionen zeigen die Aufstellung des Tages mit #Nummern. Tag 1 (1/8, 2.12.) eingepflegt – u. a. BRA Scheidt Helm, THA Navee Helm / Don Whitcraft Taktiker, NZL Thomson Trimmerin, HUN Berecz #1 Taktiker, URU Coll #30; neu im Kader: POR Maria Pereira (#36), MAS Khairunnisa Mohd Afendy (#11). Jeden Renntag vor dem ersten Start den neuen Day-Ordner einlesen.
- **C60 [ERLEDIGT 2.31]** Tempo: Segler-Tab ca. 3–4× schneller, lange Listen bauen nur das Sichtbare auf, keine ständige Namensvermessung mehr im Hintergrund.
- **C66 [ERLEDIGT 2.35]** Bow-Anzeige (Bootszuteilung) von der Rennseite entfernt (Hansi 5.12.).
- **C67 [ERLEDIGT 2.37]** Matchboard (Hansi 6.12.): fehlende Verbindungslinie behoben (MAS 1/16 → 1/8 fiel wegen doppeltem Linien-Schlüssel weg); Plaketten fahren beim angetippten Team neben jeder Gruppe aus (1st gold, 2nd grün, 3rd/4th grau), Linien durchgezogen in Plakettenfarbe, gestrichelte Trennlinie zwischen 2. und 3. Platz in jeder Gruppe (1/32 bis 1/4).

## D. Neue Funktionen
- **D1 [ERLEDIGT 2.35, durch D24]** Golden-Day-Szenario-Rechner. Drei Entwürfe im Design-Canvas „Matchboard – Szenario-Rechner & Formanzeige“. Vorher klären: Tie-Break-Regel, Anzahl Qualifizierte pro Gruppe. (30.11.)
- **D2 [ENTWURF]** Formanzeige (letzte 5 Platzierungen als Punkte). Entwürfe im selben Canvas. Teilweise schon da: Lauf-Kacheln im Seglerkopf (2.26). (30.11.)
- **D3 [OFFEN]** „Mein Tag“: Auf Home nur die Rennen der Favoriten, mit Erinnerung vor dem Start.
- **D4 [ERLEDIGT 2.16–2.24]** Segler des Tages: Rennen für Rennen aktualisiert, frühere Tage im selben Band (Datum statt „gestern“, Hansi 29.11.).
- **D5 [ERLEDIGT 2.16/2.23]** Segler der Runde: eigenes Band unter Segler des Tages.
- **D6 [ERLEDIGT 2.26, PRÜFEN live am 2.12.]** Live-Abstände wie in der F1: Rückstand zum Führenden in der Rennliste und in der Live-Karte. Bisher nur mit simulierten Daten getestet.
- **D7 [ERLEDIGT 2.21, teilweise]** Live-Ticker pro Rennen aus den Georacing-Daten (Start, Tonnen, Zieleinlauf, Extras). Strafen manuell: nicht gebaut.
- **D8 [ERLEDIGT]** Positionsverlauf pro Rennen („Race in numbers“, Platz-/Abstandsgrafik).
- **D9 [OFFEN]** Fan-Umfrage „Wer gewinnt Rennen X?“. Braucht Zähler/Server. Nicht mit der Tipprunde vermischen.
- **D10 [OFFEN]** Wind- und Wetter-Overlay auf der Tracking-Karte.
- **D11 [WARTET]** Fotos pro Renntag/für Segler des Tages/Race Report. App-Seite gebaut (`photos.json`), Zugang fehlt (G).
- **D12 [ERLEDIGT 2.16/2.17]** Glossar: jeder Begriff mit Detailseite, Langtext und Bild.
- **D13 [ERLEDIGT, teilweise]** Aussprache der Seglernamen: Lautschrift und Audio, wo vorhanden (`pron.json`). Echte Interview-Aufnahmen als Quelle: offen.
- **D14 [WARTET]** Panini-Sticker scannen. Offen: gedruckte Karten? OK von Panini.
- **D15 [ERLEDIGT, teilweise]** QR-Codes in der Live-Übertragung: Bonus-Seite mit Kamera-Scan ist in der App. Offen: Boni, Gültigkeit, Abstimmung mit der Regie.
- **D16 [ERLEDIGT, teilweise]** Sailing-School-Videoreihe: Bereich vorhanden; Videos folgen.
- **D17 [OFFEN]** Developer-App für Hansi: Änderungswünsche und Installationszahlen auf einen Blick.
- **D18 [VERWORFEN, vorerst]** Widgets und Live Activities: nur mit nativer App.
- **D19 [ERLEDIGT 2.26/2.27]** Merch-Store (Variante A „Store-Front“): Banner-Karussell mit wechselnden Trikot-Ansichten, Kategorien, Reihen, COBI-Banner, Teams-Raster; Bilder vergrößern mit Pinch-Zoom; Suche hinter der Lupe.
- **D20 [ERLEDIGT 2.25]** Offizielle Teamseiten-Daten: Emblem, Trikot mit Nummer, mögliche Teampositionen auf der SSL47 (interaktiv, Pinch-Zoom).
- **D21 [ERLEDIGT 2.25]** Offizielle Rennartikel: Fotos, Zusammenfassung, Schlüsselmomente, Zitat, Artikel im App-Reader.
- **D23 [ERLEDIGT 2.34]** Live-Tabelle auf der Rennseite über „Gruppe bisher“: Gruppe, wie sie stünde, wenn das laufende Rennen in der aktuellen Reihenfolge endet (Live-Leaderboard bzw. letzte Tonne; Strafen nicht eingerechnet). (Hansi 4.12.)
- **D24 [ERSETZT durch D25 – 2.35 „TV-Look“]** Rennseite vor dem Start neu gestalten, mit Szenario-Rechner statt der reinen Textliste „Was jedes Team braucht“ (Hansi 5.12.). Rechner: Zieleinlauf selbst festlegen, dazu Strafpunkte (Berührung 2, mit Schaden ≥3, Verfahren 1) und DSQ/DNF/DNS = 0; Tie-Break nach SI Add. B 2.1 (beste Einzelergebnisse, dann letztes Rennen, dann Nations Ranking 18.11.) wird erklärt. Drei Entwürfe als Screenshots geschickt (5.12.): A „Tabelle + Rechner“ (Chancenbalken x/24, Zieleinlauf mit Pfeilen), B „Entscheidungs-Matrix“ (Team × Platz, grün/gelb/rot, Feld antippen legt den Platz fest), C „TV-Look“ (Plaketten mit Fähnchen, Zieleinlauf tippen, Ergebnis als TV-Grafik, Pfadkarten pro Team). Hansi hat C gewählt (5.12.). Annahme: Strafpunkte werden vom Ergebnis des letzten Rennens abgezogen – mit der SSL prüfen. Hansi 5.12. mittags: „kaum bedienbar und nicht benutzbar“ → neu gedacht (D25).
- **D25 [ERLEDIGT 2.36]** Rennseite vor dem letzten Gruppenrennen neu (Hansi 5.12., nach Vergleich mit FIFA/F1-Szenarien und ESPN Playoff Machine): (1) „Was jedes Team braucht“ – eine Zeile pro Team mit einem farbigen Satz (grün „Top 2 reicht sicher“, gelb „Muss in die Top 2“ / „Mit Sieg sicher weiter“, orange „Muss gewinnen“ / „Braucht Hilfe der anderen“), Antippen klappt die Ausnahmen als Sätze auf (automatisch aus allen 24 Zieleinläufen berechnet). (2) „Was wäre wenn“ – Flaggen in Zielreihenfolge antippen, Endstand direkt darunter mit WEITER/RAUS und Qualifikationslinie; ein Hinweissatz, wenn der Rennsieger trotzdem raus ist oder Punktgleichheit entscheidet; „Tipp teilen“ (Link öffnet den Tipp). Strafen/DSQ-Eingabe und Chancen-Zähler x/24 entfernt. Alle 19 Sprachen bei 360 px geprüft.
- **D26 [OFFEN] App verschlanken – weniger Informationsflut** (Hansi 6.12., Sprach-Chat; nach dem Vorbild großer Sport-Apps wie FotMob, Apple Sports, F1-App): (1) Home zeigt nur das Jetzt – laufendes Rennen, nächstes Rennen, letztes Ergebnis; alles andere eine Ebene tiefer. (2) Favoriten zuerst, der Rest eingeklappt. (3) Schrittweise Vertiefung: Karten zeigen nur Flagge, Platz, Zeit; Zitate, Interviews, Tracking erst nach dem Antippen. (4) Kontext: An Renntagen ist Home live und knapp, an rennfreien Tagen Rückblick, Segler des Tages, Sailing School. (5) Pro Bildschirm eine Hauptaufgabe; ausgeschiedene Teams und alte Runden ausgrauen oder einklappen; Badges, Farben und Symbole nur dort, wo sie etwas bedeuten. Erster Ansatzpunkt: Home (Segler des Tages, Highlights, Latest Results und Rennkarten zusammen sind viel).
- **D27 [OFFEN, Hansi unsicher] „Heute“-Modus auf Home:** An Renntagen nur laufendes und nächstes Rennen groß, Segler des Tages, Highlights usw. als kleine, einklappbare Reihe darunter. Überschneidet sich mit D26 und D3. (6.12.)
- **D28 [OFFEN, Hansi unsicher] Weniger Tabs:** prüfen, ob sich „Wettkampf“ und „Teams“ zusammenlegen lassen, weil man dort ohnehin hin und her springt. (6.12.)
- **D29 [OFFEN, Hansi unsicher] Globale Suche:** eine Suche für die ganze App (Lupe oben, Regel A12) statt vieler Filter auf jeder Seite – „Japan“ oder „Scheidt“ tippen und direkt beim Team oder Segler landen. (6.12.)
- **D30 [ERLEDIGT 2.42, PRÜFEN live am 10.12.]** Live-Karte auf der Rennseite (Hansi 9.12.: Tracking mit „Riesenversatz“, soll in Echtzeit, zoombar, schöner): Boote bewegen sich flüssig in Echtzeit (Position zwischen den Tracking-Meldungen hochgerechnet), Spuren, Tonnen, Wind, nächste Tonne; ziehen, zoomen, Boot antippen = verfolgen, Vollbild. Bisher nur mit einem als live abgespielten Rennen (QF A3 vom 9.12.) getestet. Was bleibt: die Verzögerung von Georacing selbst (wenige Sekunden).
- **D31 [ERLEDIGT 2.43, PRÜFEN an den nächsten Renntagen]** Eigene SSL-Windvorhersage fürs Regattagebiet (Hansi 10.12.): zehn Wettermodelle kombiniert, geeicht mit dem gemessenen Wind am Flughafen Santos Dumont (30 Tage), an Renntagen alle 15 Minuten mit der neuesten Messung nachgeführt. Im Rückblick-Test mittlerer Fehler 2,1 statt 3,0 kn, 75 % statt 55 % der Stunden innerhalb ±3 kn. Ersetzt D10 nicht (Wind-Overlay auf der Karte bleibt offen).
- **D32 [ERLEDIGT 2.44]** Rennvorschau als „Rennkarte“ (Hansi 10.12., Entwurf B aus drei Varianten): Countdown links, Startzeit/×2/Verspätung rechts, Windkarte mit Stundenbalken (antippen = Vorhersage), Gruppentabelle mit Plätzen je Rennen, Schnittlinie und „braucht“-Satz pro Team, „Was wäre wenn“, Steuerleute mit Porträt. Wind- und Böen-Chips auf der Rennseite öffnen die Vorhersage. Nicht gebaut: der Block „Darauf kommt es an“ (steht schon in den Zeilen).
- **C68 [ERLEDIGT 2.42]** Matchboard: Platzhalter heißen „1. QF A“ statt „QF A1“ (sah unter „Halbfinale“ wie eine falsche Überschrift aus). Doppelte Segler in sechs Kadern zusammengeführt (zwei Schreibweisen derselben Person: GBR, OMA, SWE, UKR).

## E. Daten und Automatik
- **E1 [ERLEDIGT]** Tägliches Update von Seglern und Teams (`daily.yml` nachts 03:07 Rio, Plausibilitätsprüfung, `overrides.json` hat Vorrang, Protokoll in `updates.json`, Auffälligkeiten als GitHub-Issue).
- **E2 [ERLEDIGT, teilweise]** Startzeiten: tatsächlicher Start aus Georacing, Verschiebungen geschätzt. Offen: allgemeiner Rückruf/Abbruch als Sonderfall.
- **E3 [ERLEDIGT 2.25]** Artikel von sslgoldcup.worldofsailors.com (kein RSS/WP-API, daher `/news/`), Zusammenfassungen in 19 Sprachen per geplanter Aufgabe.
- **E4 [WARTET]** Live-Kommentar als Datenquelle. Offene Frage: Audio-Feed über Chimbovision/Produktion? Nichts mit Kosten (A8).
- **E5 [ERLEDIGT, teilweise]** Mehrsprachigkeit: Fachbegriffe in `i18n/glossary.json`, Export zum Gegenlesen (`tools/i18n/export.py`). Offen: Gegenlesen durch Muttersprachler.
- **E6 [ERLEDIGT]** Statistik (GoatCounter): install-Event zählt auch iPhones, eigene Aufrufe per `?gcskip=1` ausschließen, Events für neue Funktionen.
- **E7 [OFFEN, teilweise]** Übergabe für den Notfall: CLAUDE.md aktuell, IDEEN.md angelegt (30.11.). Offen: NOTFALL.md, Dienste/Secrets-Liste (nur Namen), Checkliste für Hansi.

## F. Marketing und Geschäft
- **F1 [OFFEN]** Werbespot für die App im Wave-Design (Farbwelt des Rio-2026-Logos), kreativ, flashy Animationen.
- **F2 [OFFEN]** App als Referenz für künftige Kunden: SSL fragen; vorher harte Zahlen sammeln. Todoist-Aufgabe 1.12.
- **F3 [OFFEN]** Haftung mit der SSL klären (gleiche Todoist-Aufgabe).
- **F4 [OFFEN] Weitere Kunden für ähnliche Event-Apps** (Recherche 6.12.): Naheliegend sind weitere SSL-Events, die 52 SUPER SERIES (TV von Chimbovision; hat bereits eine offizielle App), die Deutsche Segel-Bundesliga / Deutsche Segel-Liga e.V. (Hamburg, Neuaufstellung für 2027), die SAILING Champions League, Foiling-Serien wie 69F Cup und ETF26 sowie große Regatten (Kieler Woche: Teilnehmer-Web-App vorhanden, Fan-Seite offen). Konkurrenz: Sailing Grand Slam und 420-Klasse haben eigene Apps vom selben spanischen Anbieter. Club-Regatta-Software (Regatta Hero, Regatta Manager) ist ein anderer Markt (Organisation/Wertung, nicht Fans).

## G. Voraussetzungen, die nur Hansi erledigen kann
- OneSignal-App-ID und Secret `ONESIGNAL_REST_KEY`, dann ist Push live
- Ein höher aufgelöstes Lockup-Logo
- Neue offizielle Porträts: Der Mac „Jasper“ muss online sein (RAID-Abgleich); 16 später eingestiegene Teams brauchen noch RAID-Porträts
- Zugang zu den Rennfotos der SSL (PhotoShelter) für D11
- Audio-Feed des Kommentars (E4)
- OK von Panini für D14, und klären, ob es gedruckte Karten gibt
- Screenshot aller Team-Spitznamen erneut schicken (C18)
- Google-Form-Link für „Wunsch melden“
- Zugänge absichern: Zwei-Faktor bei GitHub, Passwortmanager, Vertrauensperson als Collaborator, gelegentlich ein ZIP-Backup

## H. Erledigt (Auswahl, älter)
- Live-Ergebnisse, Countdown, Zeitplan mit Verschiebungen
- Spoilerfreier Modus
- Teams und Segler vergleichen, Head-to-Head
- Livestream, Tracking und Highlights direkt in der App
- Favoriten, Kalender-Export, Teilen
- 19 Sprachen, 3 Farbschemata, offline nutzbar, installierbar
- Sailing School und Glossar
- Seglerprofile mit Ergebnissen, Ranking-Verlauf, Olympia-Ergebnissen und Wikipedia-Kurzinfo
- Badge-Punkt am App-Icon, solange ein Rennen läuft
- Unterstützung für „Bewegung reduzieren“
- „×2 Pkt“ statt nur „×2“
- Interviews nach dem Rennen in der App (9:16-Player)
- Echtzeit-Kanal für Ergebnisse (ntfy.sh, signiert)

## I. Verworfen
- Benutzerkonten und ein Sonderzugang für Journalisten: zu kompliziert für zu wenig Nutzen.

---
Grundlage, Stand 27.11.: Abgleich mit der SailGP-App, Apple Sports, FotMob, Sofascore und den Olympia-/F1-Apps.

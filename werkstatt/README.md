# Werkstatt: Tests und Übergabe aus dem früheren Chat

Stand: 25.12.2026, 15:45 Uhr. Geschrieben von dem Chat außerhalb des Projekts, der das Spiel bis zum 25.12.
mittags gebaut hat. Hansi arbeitet ab jetzt **nur noch im Projekt**; jener Chat ändert nichts mehr, weder hier noch
am Spiel in Claude. Dieser Ordner enthält, was bisher nur dort lag: die Tests samt Hilfsprogrammen und das Wissen,
das nicht im Code steht.

**Dieser Ordner gehört nicht zum Spiel.** Er wird von keiner Spieldatei geladen und kommt nicht mit in das
Claude-Artefakt. Maßgeblich bleibt, was die `README.md` in der Wurzel dieses Zweigs sagt.

Was der frühere Chat zuletzt beigetragen hat (alles im Stand vom 25.12., 14:33 Uhr, auf dem das Projekt
weitergebaut hat): Steuerung ohne Modus, fünf Stein-Sets, Wiederholung des letzten Schusses, Fingertipp und
Gesichter, Verlauf, kippender Stein am 20er-Loch, Kraftkurve, ausgeschriebene Zählung am Rundenende.
Das frühere Bauskript für die Webseite (`build-web.sh`, setzte Importmap und Skript-Tags in `index.html`) ist
mit „eine Fassung für Webseite und Claude“ überholt und liegt deshalb nicht bei.

## Zwei Handys: wie sie sich finden

- Im Claude-Artefakt: `window.claude.use('room')` (Presence). Braucht auf beiden Seiten ein Claude-Konto.
- Auf der Webseite: `solo/link.js` stellt dieselbe Schnittstelle (`window.CrokLink.join(code, cid)` → `presence`,
  `onPeers`, `peers`, `connected`, `relays`, `leave`) über **öffentliche MQTT-Vermittler** per WebSocket bereit.
  Raum-Code steht im Hash `#spiel-xxxxxx`; der Warteraum zeigt QR-Code, Link und „Vermittler erreichbar: x von 5“.
- Das Protokoll ist zustandsbasiert (Presence, keine Ereignisse). Felder je Handy:
  `on, cid, st` (ganzer Partiestand, `packState()`), `shot`, `aim`, `rp` (Wiederholung anfragen/zustimmen),
  `tap` `[x, z, n]` (Fingertipp), `emo` `[i, n]` (Gesicht). Der Schütze ist maßgeblich; der Zuschauer spielt den
  Schuss mit derselben Physik nach und übernimmt danach dessen Ergebnis. `validState()` prüft Eingehendes;
  neue Felder dort **optional** halten, sonst verstehen sich Handys mit verschiedenen Versionen nicht.

### Offenes Problem (ungelöst!)

Hansi meldete am 25.12. gegen 0:40 und 1:30 Uhr, dass der Start zu zweit über die Webseite nicht mehr klappt.
Bekannt ist nur:
- Die Seite selbst ist in Ordnung; mit lokalem Vermittler laufen `test/run20.js` und `test/run21.js` durch.
- Aus dem Cloud-Browser war in der Nacht **keiner der fünf Vermittler** erreichbar (nachmittags davor einer,
  `public.cloud.shiftr.io`). Ob das an den Diensten oder am Testbrowser lag, ist ungeklärt.
- Hansi hat die Zahl hinter „Vermittler erreichbar“ auf seinen Handys **noch nicht genannt**. Das ist die erste
  Frage an ihn. Bei 0 auf einem Handy: anderes Netz probieren. Bleibt es bei 0, braucht es einen anderen Weg als
  öffentliche MQTT-Vermittler (z. B. einen eigenen kleinen Dienst oder WebRTC mit Signalweg).

## Tests

Voraussetzungen: Node, Playwright unter `/opt/npm-tools/node_modules/playwright`, Chrome unter
`/usr/bin/google-chrome` (in den Skripten fest eingetragen; bei anderer Umgebung anpassen). Die Tests rendern
per Software (SwiftShader) und sind deshalb langsam.

```sh
cd werkstatt
npm install --prefix vendor three@0.170.0 aedes ws      # einmalig; three nur, falls ein Test die CDN-Adresse umleitet
node test/serve.js .. 8766 &             # serve.js nimmt den Ordner relativ zu werkstatt/: `..` ist die Wurzel des Zweigs, also das Spiel
node test/phys.test.js && node test/sound.test.js       # lesen physics.js und sound.js aus der Wurzel des Zweigs
node test/run19.js                       # usw., siehe Liste
node test/serve.js .. 8767 & node test/broker.js 1886 & echo $! > /tmp/broker.pid
node test/run20.js                       # Webseite: Koppeln per Link, Neuladen, Ausfall eines Vermittlers
```

**Die Tests sind gegen den Stand vom 25.12., 14:59 Uhr geschrieben** (Artefakt-Version `1798207172-b38c`). Seitdem
hat das Projekt die Oberfläche umgebaut (Zählzettel, Menü auf Papier, Umschalter oben rechts, Figuren). Alles, was
Knöpfe, Menü oder Punkteanzeige über ihre Kennungen anfasst (`run16`, `run19`, `run22`, `run23`, `run24`, `run26`,
`run27`, `lobby.js`), wird deshalb an Stellen brechen und muss an die neue Oberfläche angepasst werden. Unabhängig
von der Oberfläche sind `phys.test.js`, `sound.test.js` und die Hilfsprogramme `fakeroom.js` (falscher
Claude-Raum über BroadcastChannel), `broker.js` (lokaler MQTT-Vermittler, `DROP` = Anteil verlorener
Nachrichten), `serve.js`, `browser2.js`.

| Test | prüft |
|---|---|
| `phys.test.js` | Physik und Regeln, auch das 20er-Loch (welche Tempi fallen, wie weit daneben) |
| `sound.test.js` | Klänge |
| `run14` | Schnipsmodell, Regler |
| `run15` | ganze Partie zwischen zwei Seiten (falscher Claude-Raum `fakeroom.js`), Neuladen, Rückspiel |
| `run16` | Partie an einem Handy, Sitz gegenüber |
| `run17` | Mitspiel-Angebot, Wiedereinstieg ohne Speicher |
| `run18` (`QUICK=1`) | Gleichmäßigkeit des Wischs; Finger auf dem Stein schießt nicht |
| `run19` | Startansicht, keine Modi, Stein verschieben, unten ist frei |
| `run20`, `run21` | Webseite über lokale Vermittler; `run21` mit Nachrichtenverlust (`DROP=0.25 node test/broker.js 1886`/`1887`) |
| `run22` | Tutorial, Hilfe |
| `run23` | Zwei-Finger-Blick, Punkteanzeige |
| `run24` | Kraftkurve, Verlauf |
| `run25` | Wische mit echtem Tempoverlauf (nur Ausgabe, keine Prüfung) |
| `run26` | Auge (alles ausblenden), Tippen neben Karten schließt |
| `run27` | Wiederholung, gleiches Stein-Set auf beiden Handys, Fingertipp, Gesichter |

Haken im Spiel für Tests: `window.__CROK_TEST` (kein eigener Bildtakt; `window.__crok` gibt Innereien heraus,
Tests rufen `tick()` selbst), `window.__CROK_MENU` (Menü trotz Test zeigen), `window.__CROK_BROKERS`
(Vermittler-Liste überschreiben).

Was mit dem Stand von 14:59 Uhr lief, steht im Abschnitt „Letzter Lauf“ am Ende.

## Was das Spiel ausmacht (nicht versehentlich kaputt machen)

- **Physik ist deterministisch**: fester Schritt 1/720 s, im Schritt nur Grundrechenarten und Wurzel (kein
  `sin`/`cos`), Positionen nach jedem Schuss auf 1e-4 gerundet. Nur so sehen beide Handys denselben Schuss, und
  nur so endet die Wiederholung dort, wo die Steine wirklich liegen.
- **20er-Loch**: Der Stein kippt über die Kante; gefangen nur, wenn seine Vorderkante am hinteren Rand mehr als
  1,3 mm gesunken ist (`tipStep` in `physics.js`). Mittig bis etwa 0,7 m/s, 4 mm daneben 0,45, 6 mm daneben 0,25.
  Hansi wollte ausdrücklich „physikalisch korrekt, nicht magnetisch“.
- **Schnipsen**: Stärke = höchstes Tempo des Wischs (Schalter „Anlauf zählt“ = Tempo am Stein). Kurve:
  40 cm/s auf dem Glas → 80 cm/s Schlag, darüber mit Exponent 0,55. Richtung = Wischrichtung; die seitliche
  Ablenkung („Treffpunkt“) steht auf 0, weil der Stein auf dem Handy nur ~6 mm groß ist. **Nie eine
  Richtungsanzeige einblenden** (frühe, ausdrückliche Vorgabe). Hansi hat die Kraft mehrfach nachstellen lassen
  und zuletzt „noch ein bisschen unberechenbar“ gesagt; eine Rückmeldung zur jetzigen Kurve steht aus.
- **Steuerung** (Hansis Vorgabe vom 25.12., 14:10 Uhr): ein Finger neben dem Stein schnipst, ein Finger auf dem
  Stein verschiebt ihn, zwei Finger bewegen den Blick, Doppeltipp setzt ihn zurück; kein Umschalten, nichts am
  unteren Bildschirmrand. Im Zweig steht seit 15:17 Uhr wieder ein Umschalter oben rechts: mit Hansi klären,
  welche der beiden Vorgaben gilt.
- **Regeln** (NCA): 8 Steine je Runde, 4 Runden; liegt ein gegnerischer Stein, muss er getroffen werden, sonst
  muss der eigene im 15er-Feld bleiben; Stein auf der Außenlinie ist raus; Linie zählt das niedrigere Feld.
  Partie wird in gewonnenen Runden gezählt (intern 2 Punkte je Runde, 1 bei Gleichstand).
- **Gespeichert wird nur auf dem Gerät**: Einstellungen `crokinole.settings.v5`, Verlauf `crokinole.history.v1`.

## Hansi

Schreibt per Spracheingabe (oft verstümmelt, „Crocodile“ = Crokinole), ist nur am Handy. Antworten auf Deutsch,
knapp, ohne Lob vorweg; Unsicheres als unsicher benennen; nichts als „getestet“ ausgeben, was nur im
Software-Browser lief. Er sieht das Spiel auf einem Samsung, hochkant.

## Letzter Lauf

Gelaufen am 25.12.2026 gegen 15:30 Uhr gegen die Artefakt-Version `1798207172-b38c` (Stand 14:59 Uhr):

- bestanden: `phys.test.js`, `run14`, `run16`, `run19`, `run20`, `run22`, `run23`, `run24`, `run26`, `run27`;
  dazu die Startprüfung der daraus gebauten Webseite (`test/lobby.js`: keine Skriptfehler, QR-Code im Warteraum).
- nicht gelaufen: `run15`, `run17`, `run18`, `run21`, `sound.test.js` (mit dem Stand von 14:33 Uhr liefen
  `run15`, `run17`, `run18` durch).
- Die Bildnachbearbeitung macht die Tests im Software-Browser langsam: `run16` brauchte 266 s. Zeitlimits
  großzügig setzen.

Gegen die Spitze dieses Zweigs (Commit `92f27add`, 15:20 Uhr) lief nur eine Startprüfung: Die Seite lädt ohne
Skriptfehler und ohne fehlgeschlagene Dateien, das Menü steht. Der Klick auf „Zu zweit, zwei Handys“ kam im
Testbrowser nicht durch (Playwright meldete nach 5 s „nicht klickbar“); ob das am Test oder an der Seite liegt,
ist **nicht geklärt**. Auf echten Handys ist nichts davon geprüft.

`modi.test.js` und `run28.js` prüfen die Spielmodi, ohne und mit Browser.

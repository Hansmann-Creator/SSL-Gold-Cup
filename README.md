# Crokinole zu zweit

Privates Spiel, unabhängig von der Gold-Cup-App. Dieser Zweig hat keine gemeinsame Geschichte mit `main` und wird von
keinem Workflow veröffentlicht.

Aufruf: https://raw.githack.com/Hansmann-Creator/SSL-Gold-Cup/crokinole/index.html

Der feste Link öffnet immer den neuesten Commit: raw.githack.com gibt unter der Zweig-Adresse zuerst eine veraltete Kopie aus,
deshalb fragt das Skript oben in `index.html` GitHub nach dem neuesten Commit und wechselt auf dessen Adresse. Das Skript muss
dort als Erstes stehen bleiben. Adressen mit `#…` im Spiel immer aus `location.href` bilden, nicht nur `'#…'` setzen (wegen `<base>`).

## Es gibt nur eine Fassung

Dieser Zweig ist der maßgebliche Stand. Das Spiel in Claude besteht aus genau denselben Dateien (alle außer dieser hier):
Das Spiel erkennt selbst, wo es läuft, und verbindet zwei Handys in Claude über den Claude-Raum, sonst über `link.js`.
Jede Änderung kommt zuerst hierher und danach mit denselben Dateien in Claude, nie nur an eine der beiden Stellen.

- `game.js` Spiel, Kamera, Partie · `physics.js` Steine und Regeln · `sound.js` Klang
- `modi.js` die drei Spielmodi: Wertung, Ende der Partie, Texte
- `stube.js` Tisch, Weihnachtsschmuck, Zimmer · `suedseite.js` die zweite Raumhälfte · `optik.js` Licht und Nachbearbeitung
- `zettel.js` Zählzettel auf dem Tisch, Werte am Rundenende · `ui/`, Porträts (`frida.jpg` und so weiter), Bilder der Oberfläche
- `figuren.js` die acht Figuren · `sitz.js` ihr Platz am Brett, Hand am Stein, Reaktionen, Auswahl im Menü
- Alle acht Figuren sind modelliert: `sammelfigur.js` setzt sie zusammen (Kleidung und Merkmale je Figur in `ART`), `modell.js` entpackt die Netze und macht das Fell. Die Netze `modell-*.js` lädt das Spiel erst bei Bedarf; sie entstehen aus `werkstatt/figuren/` (`fuchs.py`, `santa.py`, `tiere.py` für Bär, Hase, Katze und Rentier, `oskar.py`, `frida.py`; braucht numpy, scipy, scikit-image, fast-simplification) · `bewegung.js` bewegt alle acht
- `link.js`, `mqtt.min.js`, `qrcode.js`, `verbindung.html` Verbindung und QR-Code auf der Webseite

## Werkstatt

Der Ordner `werkstatt/` gehört nicht zum Spiel und kommt nicht mit in Claude: Tests und Hilfsprogramme aus dem
früheren Chat (zwei Seiten gegeneinander, lokaler Vermittler, Physik und Regeln) und in `werkstatt/README.md` die
Übergabe mit dem, was nicht im Code steht, darunter das ungelöste Problem beim Start zu zweit über die Webseite.
Jener Chat ist stillgelegt; gearbeitet wird nur noch im Projekt.

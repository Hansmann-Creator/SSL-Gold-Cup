# Crokinole zu zweit

Privates Spiel, unabhängig von der Gold-Cup-App. Dieser Zweig hat keine gemeinsame Geschichte mit `main` und wird von
keinem Workflow veröffentlicht.

Aufruf: https://raw.githack.com/Hansmann-Creator/SSL-Gold-Cup/crokinole/index.html

## Es gibt nur eine Fassung

Dieser Zweig ist der maßgebliche Stand. Das Spiel in Claude besteht aus genau denselben Dateien (alle außer dieser hier):
Das Spiel erkennt selbst, wo es läuft, und verbindet zwei Handys in Claude über den Claude-Raum, sonst über `link.js`.
Jede Änderung kommt zuerst hierher und danach mit denselben Dateien in Claude, nie nur an eine der beiden Stellen.

- `game.js` Spiel, Kamera, Partie · `physics.js` Steine und Regeln · `sound.js` Klang
- `stube.js` Tisch, Weihnachtsschmuck, Zimmer · `suedseite.js` die zweite Raumhälfte · `optik.js` Licht und Nachbearbeitung
- `zettel.js` Zählzettel auf dem Tisch, Werte am Rundenende · `ui/`, Porträts (`frida.jpg` und so weiter), Bilder der Oberfläche
- `figuren.js` die acht Figuren · `sitz.js` ihr Platz am Brett, Hand am Stein, Reaktionen, Auswahl im Menü
- Fuchs und Weihnachtsmann sind modelliert: `sammelfigur.js` setzt sie zusammen, `modell.js` entpackt die Netze und macht das Fell, `modell-fuchs.js` und `modell-santa.js` entstehen aus `werkstatt/figuren/` (`python3 fuchs.py`, `python3 santa.py`; braucht numpy, scipy, scikit-image, fast-simplification) · `bewegung.js` bewegt alle acht
- `link.js`, `mqtt.min.js`, `qrcode.js`, `verbindung.html` Verbindung und QR-Code auf der Webseite

## Werkstatt

Der Ordner `werkstatt/` gehört nicht zum Spiel und kommt nicht mit in Claude: Tests und Hilfsprogramme aus dem
früheren Chat (zwei Seiten gegeneinander, lokaler Vermittler, Physik und Regeln) und in `werkstatt/README.md` die
Übergabe mit dem, was nicht im Code steht, darunter das ungelöste Problem beim Start zu zweit über die Webseite.
Jener Chat ist stillgelegt; gearbeitet wird nur noch im Projekt.

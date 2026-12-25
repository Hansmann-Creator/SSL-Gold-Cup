/* Die drei Spielmodi: Wertung und Texte. Reine Funktionen, ohne Brett und Bildschirm; die Partie M lebt in game.js.
   Eine Runde ist überall gleich: 8 Steine je Seite, gezählt wird am Ende. Die Modi unterscheiden sich darin, was der
   Rundensieg bringt und wann Schluss ist.
   - spiel: 2 Zähler für den Rundensieg, je 1 bei Gleichstand, 4 Runden; steht es dann gleich, wird weitergespielt, bis eine Runde entscheidet.
   - match: Spiele wie oben, wer zuerst 2 davon hat, gewinnt.
   - hundert: Der Rundensieger bekommt den Unterschied der Punkte, wer zuerst 100 hat, gewinnt.
   In M: modus, round (Runde im laufenden Spiel), nr (Runde seit Partiebeginn), pts (Zähler oder Punkte), games (gewonnene Spiele). */
window.CrokModi = (() => {
  const RUNDEN = 4, SPIELE = 2, ZIEL = 100;
  const MODI = {
    spiel: { name: 'Ein Spiel', kurz: '4 Runden. Wer mehr davon holt, gewinnt.', regeln: [
      ['Runde', 'Jeder schnipst abwechselnd 8 Steine. Dann zählen die Felder: 5, 10, 15 und 20 im Loch.'],
      ['Wertung', 'Wer mehr Punkte hat, bekommt 2 Zähler. Bei Gleichstand bekommt jeder 1.'],
      ['Sieg', 'Nach 4 Runden gewinnt, wer mehr Zähler hat. Steht es gleich, entscheidet eine Extrarunde.']] },
    match: { name: 'Match', kurz: 'Wer zuerst 2 Spiele gewinnt. Ein Spiel hat 4 Runden.', regeln: [
      ['Runde', 'Jeder schnipst abwechselnd 8 Steine. Dann zählen die Felder: 5, 10, 15 und 20 im Loch.'],
      ['Spiel', '4 Runden. Ein Rundensieg bringt 2 Zähler, ein Gleichstand jedem 1. Wer mehr Zähler hat, gewinnt das Spiel. Steht es gleich, entscheidet eine Extrarunde.'],
      ['Sieg', 'Wie Sätze beim Tennis: Wer zuerst 2 Spiele hat, gewinnt das Match.']] },
    hundert: { name: 'Bis 100', kurz: 'Der Punkteunterschied zählt, bis jemand 100 hat.', regeln: [
      ['Runde', 'Jeder schnipst abwechselnd 8 Steine. Dann zählen die Felder: 5, 10, 15 und 20 im Loch.'],
      ['Wertung', 'Wer mehr Punkte hat, bekommt den Unterschied gutgeschrieben, bei 45 zu 30 also 15. Bei Gleichstand bekommt niemand etwas.'],
      ['Sieg', 'Wer zuerst 100 hat, gewinnt. Die Zahl der Runden ist offen.']] }
  };
  const gibt = (m) => typeof m === 'string' && Object.prototype.hasOwnProperty.call(MODI, m);
  const vorn = (p) => (p[0] === p[1] ? -1 : p[0] > p[1] ? 0 : 1);

  /* Eine Runde ist ausgezählt (tot): Zähler und Spiele fortschreiben. add: was jeder bekommt; gw: wer damit ein Spiel
     gewonnen hat, sonst -1; ende: ob die Partie vorbei ist. */
  function werte(M, tot) {
    const w = vorn(tot), add = M.modus === 'hundert' ? [Math.max(0, tot[0] - tot[1]), Math.max(0, tot[1] - tot[0])] : w < 0 ? [1, 1] : w ? [0, 2] : [2, 0];
    M.pts = [M.pts[0] + add[0], M.pts[1] + add[1]];
    if (M.modus === 'hundert') return { add, gw: -1, ende: Math.max(...M.pts) >= ZIEL };
    const gw = M.round >= RUNDEN ? vorn(M.pts) : -1;
    if (gw >= 0) M.games = M.games.map((g, s) => g + (s === gw ? 1 : 0));
    return { add, gw, ende: gw >= 0 && (M.modus === 'spiel' || M.games[gw] >= SPIELE) };
  }
  const sieger = (M) => vorn(M.modus === 'match' ? M.games : M.pts);
  const endstand = (M) => (M.modus === 'match' ? M.games : M.pts).slice();
  /* Nach einer Runde, die die Partie nicht beendet hat. Das Anspiel wechselt immer, auch von Spiel zu Spiel. */
  function weiter(M) {
    M.nr++; M.starter = 1 - M.starter;
    if (M.res && M.res.gw >= 0) { M.round = 1; M.pts = [0, 0]; M.won = []; } else M.round++;
  }

  /* Was die Anzeigen brauchen. */
  const spielNr = (M) => M.games[0] + M.games[1] + (M.phase !== 'play' && M.res && M.res.gw >= 0 ? 0 : 1);      // nach der letzten Runde ist noch das beendete Spiel gemeint
  function anzeige(M) {
    const extra = M.round > RUNDEN, p = M.pts.join(' : ');
    if (M.modus === 'hundert') return { kopf: 'Runde ' + M.round, spalte: 'von 100', pin: ['bis 100', p] };
    if (M.modus === 'match') return { kopf: 'Spiel ' + spielNr(M) + (extra ? ', extra' : ', Runde ' + M.round), spalte: 'Zähler', pin: ['Spiele ' + M.games.join(':'), (extra ? 'extra' : 'R' + M.round) + ' · ' + M.pts.join(':')], spiele: M.games };
    return { kopf: extra ? 'Extrarunde' : 'Runde ' + M.round + ' von ' + RUNDEN, spalte: 'Zähler', pin: [extra ? 'Extrarunde' : 'Runde ' + M.round + '/' + RUNDEN, p] };
  }
  /* Der Satz unter der Tabelle am Rundenende: was die Runde gebracht hat und wie es weitergeht. */
  function ergebnis(M, name) {
    const { add, tot, gw } = M.res, w = vorn(add), ende = M.phase === 'matchEnd';
    if (M.modus === 'hundert') {
      const v = vorn(M.pts), a = w < 0 ? 'Gleichstand, niemand bekommt Punkte.' : name(w) + ': ' + tot[w] + ' − ' + tot[1 - w] + ' = ' + add[w] + ' Punkte dazu.';
      return a + (ende ? '' : v < 0 ? ' Beide brauchen noch ' + (ZIEL - M.pts[0]) + '.' : ' ' + name(v) + ': noch ' + (ZIEL - M.pts[v]) + ' bis 100.');
    }
    const a = w < 0 ? 'Gleichstand, je 1 Zähler.' : name(w) + ': 2 Zähler dazu.';
    if (ende) return M.modus === 'match' ? 'Spiele ' + M.games.join(' : ') + '.' : 'Zähler ' + M.pts.join(' : ') + '.';
    if (gw >= 0) return 'Spiele ' + M.games.join(' : ') + '. Wer zuerst ' + SPIELE + ' hat, gewinnt.';
    const n = RUNDEN - M.round;
    return a + (n > 0 ? ' Noch ' + (n === 1 ? 'eine Runde.' : n + ' Runden.') : ' Es steht ' + M.pts.join(' : ') + ', eine Extrarunde entscheidet.');
  }
  const knopf = (M) => (M.phase === 'matchEnd' ? 'Revanche' : M.res.gw >= 0 ? 'Nächstes Spiel' : M.modus !== 'hundert' && M.round >= RUNDEN ? 'Extrarunde' : 'Nächste Runde');
  return { MODI, RUNDEN, SPIELE, ZIEL, gibt, werte, weiter, sieger, endstand, spielNr, anzeige, ergebnis, knopf };
})();

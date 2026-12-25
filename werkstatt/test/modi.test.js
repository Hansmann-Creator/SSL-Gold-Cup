// Die drei Spielmodi (modi.js) ohne Browser: Wertung, Extrarunde, Spiele im Match, Ende bei 100.
const assert = require('assert'), fs = require('fs'), path = require('path');
global.window = {}; eval(fs.readFileSync(path.resolve(__dirname, '../../modi.js'), 'utf8')); const X = window.CrokModi;
const neu = (modus) => ({ modus, round: 1, nr: 1, games: [0, 0], pts: [0, 0], won: [], starter: 0, phase: 'play', res: null });
function spiele(modus, runden) {
  const M = neu(modus), log = [];
  runden.forEach((tot, i) => {
    assert(M.phase !== 'matchEnd', 'Partie war schon vor Runde ' + (i + 1) + ' vorbei');
    if (M.phase === 'roundEnd') { X.weiter(M); M.phase = 'play'; M.res = null; }
    const r = X.werte(M, tot); M.res = { tot, add: r.add, gw: r.gw }; M.phase = r.ende ? 'matchEnd' : 'roundEnd';
    log.push([M.round, M.starter, X.knopf(M), X.ergebnis(M, (s) => 'AB'[s])]);
  });
  return { M, log };
}
const A = [45, 30], B = [20, 35], U = [25, 25];
let r = spiele('spiel', [A, B, A, U]); assert.deepStrictEqual([r.M.phase, r.M.pts, X.sieger(r.M)], ['matchEnd', [5, 3], 0]);
r = spiele('spiel', [A, B, A, B]); assert.deepStrictEqual([r.M.phase, r.log[3][2]], ['roundEnd', 'Extrarunde']);
r = spiele('spiel', [A, B, A, B, U]); assert.strictEqual(r.M.phase, 'roundEnd');
r = spiele('spiel', [A, B, A, B, U, B]); assert.deepStrictEqual([r.M.phase, r.M.pts, X.sieger(r.M), r.M.nr], ['matchEnd', [5, 7], 1, 6]);
r = spiele('match', [A, A, A, A]); assert.deepStrictEqual([r.M.phase, r.M.games, r.log[3][2]], ['roundEnd', [1, 0], 'Nächstes Spiel']);
r = spiele('match', [A, A, A, A, B, B, B, B, A, B, A, B, B]);
assert.deepStrictEqual([r.M.phase, r.M.games, X.sieger(r.M), X.endstand(r.M), r.M.nr, r.M.round, X.spielNr(r.M)], ['matchEnd', [1, 2], 1, [1, 2], 13, 5, 3]);
assert(r.log.every((l, i) => l[1] === i % 2), 'Anspiel wechselt durchgehend');
r = spiele('hundert', [A, U, B, [160, 75]]); assert.deepStrictEqual([r.M.phase, r.M.pts, X.sieger(r.M)], ['matchEnd', [100, 15], 0]);
r = spiele('hundert', [A, [160, 76]]); assert.deepStrictEqual([r.M.phase, r.M.pts], ['roundEnd', [99, 0]]);
console.log('ok');

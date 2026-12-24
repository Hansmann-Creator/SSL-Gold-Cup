/* Crokinole rigid-body physics.
   Every disc is a rigid body with its true mass (5.6 g) and moment of inertia (solid disc, m r^2 / 2).
   Each step of 1/720 s:
   - sliding friction on the board takes speed off. A disc that slides and spins at once is braked the way Farkas,
     Bartels, Unger and Wolf worked out and measured (Phys. Rev. Lett. 90, 248302, 2003): force and torque share one
     friction budget, a spinning disc slides further, and sliding and spinning stop in the same instant,
   - all contacts of the step are collected (disc on disc, disc on post, disc on ditch wall) and solved as a sequence of
     impulses with restitution and Coulomb friction, repeated until no pair is still closing in. That repetition is
     what carries a hit through a row of touching discs: the last one leaves, the ones in between stay, like coins.
   - the 20 hole catches a disc only while its centre of mass is unsupported long enough to fall past the rim; nothing
     pulls a disc towards the hole.
   A general-purpose engine (Box2D) was tried first and rejected: it resolves touching discs as one lump, so a shot
   into two touching discs bounced back as if off a double-weight disc.
   Units: centimetres, grams, seconds. Plane coordinates are (x, z); player 0 sits at +z. */
(function (root) {
  'use strict';
  var IN = 2.54, GRAV = 981;
  var C = {
    R_SURF: 13 * IN, R_LINE: 12 * IN, R_10: 8 * IN, R_15: 4 * IN,
    R_HOLE: 1.375 * IN / 2, HOLE_DEPTH: 0.25 * IN,
    R_DITCH: 15 * IN, DITCH_DROP: 0.5 * IN, LINE_W: 0.24,
    R_DISC: 1.6, H_DISC: 1.0, MASS: 5.5,            // 32 mm hard-maple disc; sets weigh in at about 5 to 6 g a disc
    R_PEG: 0.476, H_PEG: 1.6,
    MU: 0.10,                                       // lacquered, waxed maple; nobody has published a measurement, so adjustable
    MU_DITCH: 0.53,
    E_DD: 0.8, MU_DD: 0.14,                         // wood on wood
    E_PEG: 0.6, MU_PEG: 0.25,                       // sleeved posts
    E_WALL: 0.3, MU_WALL: 0.3,
    RIM_DROP: 0.12,                                 // a disc is caught once its edge has fallen this far below the rim
    V_MAX: 520, PHI_MAX: Math.PI / 4, STEP: 1 / 720
  };
  C.DECEL = C.MU * GRAV;
  function setParams(o) {                           // lets the game tune the uncertain constants while it runs
    if (o.mu > 0) C.MU = o.mu;
    if (o.e > 0) C.E_DD = o.e;
    C.DECEL = C.MU * GRAV;
  }
  // Centre of mass unsupported: 32 mm disc over a 35 mm hole, eased edges on both (1 mm and 0.5 mm)
  C.R_CAP = Math.sqrt((C.R_HOLE + 0.05) * (C.R_HOLE + 0.05) - (C.R_DISC - 0.1) * (C.R_DISC - 0.1));
  C.T_CAP = Math.sqrt(2 * C.RIM_DROP / GRAV);       // free fall over the rim drop
  C.V_CAP = 2 * C.R_CAP / C.T_CAP;                  // fastest dead-centre disc that still drops

  var BOARD = 0, HOLE = 1, DITCH = 2, GONE = 3;
  var R = C.R_DISC, R2x = 2 * R, LW2 = C.LINE_W / 2;
  /* The eight posts, every 45 degrees from 22.5 on. Their places are built from square roots only: two phones playing
     the same shot must get the same numbers to the last digit, and sine and cosine are not that exact on every device. */
  var PEGS = [];
  (function () {
    var h = Math.sqrt(0.5), sn = Math.sqrt((1 - h) / 2) * C.R_15, cn = Math.sqrt((1 + h) / 2) * C.R_15;
    var q = [[sn, cn], [cn, sn], [cn, -sn], [sn, -cn], [-sn, -cn], [-cn, -sn], [-cn, sn], [-sn, cn]];
    for (var k = 0; k < 8; k++) PEGS.push({ x: q[k][0], z: q[k][1] });
  })();

  var nextId = 1;
  function makeWorld() { return { discs: [], ev: [], silent: false, shot: null, acc: 0, time: 0 }; }
  function makeDisc(owner, x, z) {
    return { id: nextId++, owner: owner, x: x, z: z, vx: 0, vz: 0, w: 0, a: 0, st: BOARD,
      fall: 0, out: false, chain: false, isShot: false, left: false };
  }
  function addDisc(w, owner, x, z) { var d = makeDisc(owner, x, z); w.discs.push(d); return d; }

  function shotPos(p, phi) {
    var a = (p === 0 ? 0 : Math.PI) + phi;
    return { x: C.R_LINE * Math.sin(a), z: C.R_LINE * Math.cos(a) };
  }
  function placementFree(w, x, z, ignore) {
    var lim = (R2x + 0.06) * (R2x + 0.06);
    for (var i = 0; i < w.discs.length; i++) {
      var d = w.discs[i];
      if (d === ignore || d.st !== BOARD) continue;
      var dx = d.x - x, dz = d.z - z;
      if (dx * dx + dz * dz < lim) return false;
    }
    return true;
  }
  function freePhi(w, p, phi, ignore) {
    var M = C.PHI_MAX;
    phi = Math.max(-M, Math.min(M, phi));
    for (var i = 0; i < 200; i++) {
      var off = i * 0.008;
      for (var s = 1; s >= -1; s -= 2) {
        var c = phi + s * off;
        if (c < -M || c > M) continue;
        var q = shotPos(p, c);
        if (placementFree(w, q.x, q.z, ignore)) return c;
        if (i === 0) break;
      }
    }
    return phi;
  }
  function beginShot(w, disc) {
    var opp = 0;
    for (var i = 0; i < w.discs.length; i++) {
      var d = w.discs[i];
      d.chain = false; d.out = false; d.fall = 0; d.isShot = false; d.left = false;
      if (d.st === BOARD && d.owner !== disc.owner && d !== disc) opp++;
    }
    disc.chain = true; disc.isShot = true;
    w.shot = { shooter: disc.owner, disc: disc, oppAtStart: opp, hitOpp: false };
  }
  function track(w, A, B) {
    var s = w.shot;
    if (!s) return;
    var sh = s.shooter;
    if (A.owner === sh && B.owner === sh) {
      if (A.chain && !B.chain) B.chain = true;
      else if (B.chain && !A.chain) A.chain = true;
    } else if (A.owner !== B.owner) {
      var own = A.owner === sh ? A : B;
      if (own.chain) s.hitOpp = true;
    }
  }

  var IM = 1 / C.MASS;

  /* Complete elliptic integrals K(k), E(k) by the arithmetic-geometric mean (k is the modulus). */
  function ellip(k) {
    var a = 1, b = Math.sqrt(1 - k * k), c = k, sum = 0.5 * c * c, p = 0.5;
    for (var i = 0; i < 14 && Math.abs(c) > 1e-13; i++) { var an = (a + b) / 2; c = (a - b) / 2; b = Math.sqrt(a * b); a = an; p *= 2; sum += p * c * c; }
    var K = Math.PI / (2 * a);
    return [K, K * (1 - sum)];
  }
  /* Friction force F and torque T on a sliding, spinning disc with even pressure, as fractions of mu*N and mu*N*R,
     against eps = v / (R omega). Formulas (3) and (4) of Farkas et al.; tabulated once. */
  var NT = 400, F_LE = [], T_LE = [], F_GE = [], T_GE = [];
  (function () {
    for (var i = 0; i <= NT; i++) {
      var x = Math.min(i / NT, 0.99999), ke = ellip(x), Kx = ke[0], Ex = ke[1], e2 = x * x;
      F_LE.push(i === 0 ? 0 : (4 / 3) * ((e2 + 1) * Ex + (e2 - 1) * Kx) / (x * Math.PI));      // eps = x <= 1
      T_LE.push((4 / 9) * ((4 - 2 * e2) * Ex + (e2 - 1) * Kx) / Math.PI);
      if (i === 0) { F_GE.push(1); T_GE.push(0); continue; }                                     // eps = 1/x >= 1
      var ep = 1 / x, p2 = ep * ep;
      F_GE.push((4 / 3) * ((p2 + 1) * Ex - (p2 - 1) * Kx) / Math.PI);
      T_GE.push((4 / 9) * ep * ((4 - 2 * p2) * Ex + (2 * p2 - 5 + 3 / p2) * Kx) / Math.PI);   // checked against a direct integration over the disc
    }
  })();
  function lut(t, x) { var f = x * NT, i = Math.min(NT - 1, Math.floor(f)); return t[i] + (t[i + 1] - t[i]) * (f - i); }
  function slide(d, mug, h) {
    var u = Math.sqrt(d.vx * d.vx + d.vz * d.vz), rw = R * Math.abs(d.w);
    if (u < 0.4 && rw < 0.4) { d.vx = 0; d.vz = 0; d.w = 0; return; }
    var F, T;
    if (rw < 1e-9) { F = 1; T = 0; }
    else if (u <= rw) { F = lut(F_LE, u / rw); T = lut(T_LE, u / rw); }
    else { F = lut(F_GE, rw / u); T = lut(T_GE, rw / u); }
    var du = mug * F * h, dw = 2 * mug * T / R * h;
    if (u > 0) { var ku = du >= u ? 0 : (u - du) / u; d.vx *= ku; d.vz *= ku; }
    if (d.w !== 0) { var ao = Math.abs(d.w); d.w = dw >= ao ? 0 : d.w * (ao - dw) / ao; }
  }

  /* One impulse on one contact. a is a disc; b is a disc or null (post, wall: immovable). n points from a to b.
     Returns true if the pair was still closing in. */
  function solve(w, c) {
    var a = c.a, b = c.b, nx = c.nx, nz = c.nz;
    var ima = a.st === HOLE ? 0 : IM, imb = b && b.st !== HOLE ? IM : 0, ims = ima + imb;
    if (!ims) return false;
    var rvx = (b ? b.vx : 0) - a.vx, rvz = (b ? b.vz : 0) - a.vz;
    var vn = rvx * nx + rvz * nz;
    if (vn > -1e-4) return false;
    if (-vn > c.v) c.v = -vn;
    var e = -vn > 2 ? c.e : 0;                               // below 2 cm/s it is a resting touch, not a bounce
    var jn = -(1 + e) * vn / ims;
    a.vx -= jn * nx * ima; a.vz -= jn * nz * ima;
    if (b) { b.vx += jn * nx * imb; b.vz += jn * nz * imb; }
    // friction at the contact point, including spin (I = m r^2 / 2)
    var tx = -nz, tz = nx;
    var rvt = rvx * tx + rvz * tz - R * (a.w + (b ? b.w : 0));
    var jt = -rvt / (3 * ims), lim = c.mu * jn;
    if (jt > lim) jt = lim; else if (jt < -lim) jt = -lim;
    a.vx -= jt * tx * ima; a.vz -= jt * tz * ima; a.w -= 2 * jt * ima / R;
    if (b) { b.vx += jt * tx * imb; b.vz += jt * tz * imb; b.w -= 2 * jt * imb / R; }
    if (b && !c.tracked) { c.tracked = true; track(w, a, b); }
    return true;
  }

  function stepOnce(w, h) {
    var ds = w.discs, n = ds.length, i, j, d, r, sp, cs = [];
    w.time += h;
    for (i = 0; i < n; i++) {
      d = ds[i];
      if (d.st !== BOARD && d.st !== DITCH) continue;
      slide(d, (d.st === BOARD ? C.MU : C.MU_DITCH) * GRAV, h);
      d.x += d.vx * h; d.z += d.vz * h; d.a += d.w * h;
    }
    // contacts: disc on disc (same level only; a disc lying in the hole sticks out and is hit like a fixed one)
    for (i = 0; i < n; i++) {
      var A = ds[i];
      if (A.st === GONE) continue;
      for (j = i + 1; j < n; j++) {
        var B = ds[j];
        if (B.st === GONE) continue;
        if (A.st === DITCH ? B.st !== DITCH : B.st === DITCH) continue;
        if (A.st === HOLE && B.st === HOLE) continue;
        var dx = B.x - A.x, dz = B.z - A.z, d2 = dx * dx + dz * dz;
        if (d2 >= R2x * R2x) continue;
        var dist = Math.sqrt(d2), nx = dist > 1e-6 ? dx / dist : 1, nz = dist > 1e-6 ? dz / dist : 0;
        var ima = A.st === HOLE ? 0 : 1, imb = B.st === HOLE ? 0 : 1, pen = (R2x - dist) / (ima + imb);
        A.x -= nx * pen * ima; A.z -= nz * pen * ima; B.x += nx * pen * imb; B.z += nz * pen * imb;
        cs.push({ a: A, b: B, nx: nx, nz: nz, e: (A.st === HOLE || B.st === HOLE) ? 0.4 : C.E_DD, mu: C.MU_DD, v: 0, k: 'dd' });
      }
    }
    var pegMin = R + C.R_PEG;
    for (i = 0; i < n; i++) {
      d = ds[i];
      if (d.st === BOARD) {
        r = Math.sqrt(d.x * d.x + d.z * d.z);
        if (Math.abs(r - C.R_15) >= pegMin) continue;
        for (j = 0; j < 8; j++) {
          var px = PEGS[j].x - d.x, pz = PEGS[j].z - d.z, pd2 = px * px + pz * pz;
          if (pd2 >= pegMin * pegMin) continue;
          var pd = Math.sqrt(pd2) || 1e-6;
          d.x -= px / pd * (pegMin - pd); d.z -= pz / pd * (pegMin - pd);
          cs.push({ a: d, b: null, nx: px / pd, nz: pz / pd, e: C.E_PEG, mu: C.MU_PEG, v: 0, k: 'peg', x: PEGS[j].x, z: PEGS[j].z });
        }
      } else if (d.st === DITCH) {
        r = Math.sqrt(d.x * d.x + d.z * d.z) || 1e-6;
        var ux = d.x / r, uz = d.z / r, rmax = C.R_DITCH - R, rmin = C.R_SURF + R;
        if (r > rmax) { d.x = ux * rmax; d.z = uz * rmax; cs.push({ a: d, b: null, nx: ux, nz: uz, e: C.E_WALL, mu: C.MU_WALL, v: 0, k: 'wall' }); }
        else if (r < rmin) {                                   // still sliding off the edge of the playing surface
          cs.push({ a: d, b: null, nx: -ux, nz: -uz, e: C.E_WALL, mu: C.MU_WALL, v: 0, k: 'wall' });
          if (d.vx * ux + d.vz * uz < 22) { var add = 22 - (d.vx * ux + d.vz * uz); d.vx += ux * add; d.vz += uz * add; }
        }
      }
    }
    // impulses, repeated until nothing is closing in any more
    for (var it = 0; it < 12; it++) {
      var any = false;
      for (i = 0; i < cs.length; i++) if (solve(w, cs[i])) any = true;
      if (!any) break;
    }
    if (!w.silent) for (i = 0; i < cs.length; i++) {
      var c = cs[i];
      if (c.v <= 0) continue;
      if (c.k === 'dd') w.ev.push({ k: 'dd', t: w.time, v: c.v, x: (c.a.x + c.b.x) / 2, z: (c.a.z + c.b.z) / 2, ditch: c.a.st === DITCH, a: c.a.id, b: c.b.id });
      else if (c.k === 'peg') w.ev.push({ k: 'peg', t: w.time, v: c.v, x: c.x, z: c.z, a: c.a.id });
      else w.ev.push({ k: 'wall', t: w.time, v: c.v, x: c.a.x, z: c.a.z, a: c.a.id });
    }
    // hole, edge of the surface, outer line
    for (i = 0; i < n; i++) {
      d = ds[i];
      if (d.st !== BOARD) continue;
      r = Math.sqrt(d.x * d.x + d.z * d.z);
      sp = Math.sqrt(d.vx * d.vx + d.vz * d.vz);
      if (r < C.R_CAP) {                                      // centre of mass over the hole: the disc is tipping in
        d.fall += h;
        if (d.fall >= C.T_CAP || sp < 3) {
          d.st = HOLE; d.vx = d.vz = 0; d.w = 0; d.fall = 0;
          var lim = C.R_HOLE - R - 0.02;
          if (r > lim) { d.x *= lim / r; d.z *= lim / r; }
          if (!w.silent) w.ev.push({ k: 'hole', t: w.time, v: sp, x: 0, z: 0, owner: d.owner });
          continue;
        }
      } else if (d.fall > 0) {                                // skipped across: the far rim knocks some speed off
        var kk = 1 - 0.25 * Math.min(1, d.fall / C.T_CAP);
        d.vx *= kk; d.vz *= kk; d.fall = 0;
        if (!w.silent) w.ev.push({ k: 'rim', t: w.time, v: sp, x: 0, z: 0 });
      }
      if (r > C.R_SURF) {
        d.st = DITCH; d.out = true;
        if (!w.silent) w.ev.push({ k: 'ditch', t: w.time, v: sp, x: d.x, z: d.z, owner: d.owner });
      } else if (r + R > C.R_LINE - LW2) {
        if (!(d.isShot && !d.left)) d.out = true;
      } else if (d.isShot) d.left = true;
    }
  }

  function maxSpeed(w) {
    var m = 0;
    for (var i = 0; i < w.discs.length; i++) {
      var d = w.discs[i];
      if (d.st !== BOARD && d.st !== DITCH) continue;
      var s = d.vx * d.vx + d.vz * d.vz;
      if (s > m) m = s;
    }
    return Math.sqrt(m);
  }
  function atRest(w) { return maxSpeed(w) === 0; }
  function spinning(w) {
    for (var i = 0; i < w.discs.length; i++) if (w.discs[i].w !== 0 && w.discs[i].st === BOARD) return true;
    return false;
  }
  /* Advance by T seconds in fixed steps. */
  function advance(w, T) {
    w.acc += T;
    var n = 0;
    while (w.acc >= C.STEP && n++ < 120) {
      if (maxSpeed(w) === 0 && !spinning(w)) { w.acc = 0; break; }
      stepOnce(w, C.STEP);
      w.acc -= C.STEP;
    }
  }

  function zoneValue(d) {
    if (d.st !== BOARD) return 0;
    var e = Math.sqrt(d.x * d.x + d.z * d.z) + R;
    if (e <= C.R_15 - LW2) return 15;
    if (e <= C.R_10 - LW2) return 10;
    if (e <= C.R_LINE - LW2) return 5;
    return 0;
  }
  function boardScore(w) {
    var s = [0, 0];
    for (var i = 0; i < w.discs.length; i++) s[w.discs[i].owner] += zoneValue(w.discs[i]);
    return s;
  }
  function countOnBoard(w, owner) {
    var c = 0;
    for (var i = 0; i < w.discs.length; i++) if (w.discs[i].st === BOARD && w.discs[i].owner === owner) c++;
    return c;
  }
  function touches15(d) { return Math.sqrt(d.x * d.x + d.z * d.z) - R <= C.R_15 + LW2; }
  /* The rules for one shot, applied once everything lies still (NCA rules):
     - With opposing discs on the board, the shot must strike one of them, directly or by way of one's own discs.
     - With none, the shooting disc, or one of one's own discs it struck, must end up touching or inside the 15 line.
     - Otherwise the shot is invalid: the shooting disc and every own disc it moved come off the board, 20s included.
     - A disc lying in the hole counts 20 for its owner; a disc touching the outer line is out.
     Returns the discs concerned; removing them is the caller's business. */
  function resolve(w) {
    var s = w.shot, sh = s.shooter, i, d;
    var res = { valid: true, reason: null, scored: [], foul: [], line: [], shooter: sh };
    if (s.oppAtStart > 0) {
      res.valid = s.hitOpp;
      if (!res.valid) res.reason = 'nohit';
    } else {
      res.valid = false;
      for (i = 0; i < w.discs.length; i++) {
        d = w.discs[i];
        if (d.owner !== sh || !d.chain) continue;
        if (d.st === HOLE || (d.st === BOARD && !d.out && !(d.isShot && !d.left) && touches15(d))) { res.valid = true; break; }
      }
      if (!res.valid) res.reason = 'no15';
    }
    for (i = 0; i < w.discs.length; i++) {
      d = w.discs[i];
      if (d.st === HOLE) { if (!res.valid && d.owner === sh && d.chain) res.foul.push(d); else res.scored.push(d); }
      else if (d.st === BOARD) {
        if (!res.valid && d.owner === sh && d.chain) res.foul.push(d);
        else if (d.out || (d.isShot && !d.left)) res.line.push(d);
      }
    }
    for (i = 0; i < w.discs.length; i++) { d = w.discs[i]; d.chain = false; d.isShot = false; d.out = d.st === DITCH; }
    w.shot = null;
    return res;
  }
  function mulberry(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  root.CrokCore = {
    C: C, PEGS: PEGS, BOARD: BOARD, HOLE: HOLE, DITCH: DITCH, GONE: GONE, engine: 'own',
    setParams: setParams, resolve: resolve, makeWorld: makeWorld, addDisc: addDisc, makeDisc: makeDisc, shotPos: shotPos,
    placementFree: placementFree, freePhi: freePhi, beginShot: beginShot,
    advance: advance, atRest: atRest, maxSpeed: maxSpeed,
    zoneValue: zoneValue, boardScore: boardScore, countOnBoard: countOnBoard, mulberry: mulberry
  };
})(typeof window !== 'undefined' ? window : globalThis);

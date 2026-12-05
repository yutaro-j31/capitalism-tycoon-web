/* =====================================================================
   Regional asset kit: GERMANY (Phase 7; used by Frankfurt). Original models built from the shared parts; no third-party artwork.
   Same LOD contract as the common kit: structure from c.R only, drawn in the same order in every LOD; per-window detail from c.Rd;
   small parts at near / mid LOD only.
     fachwerk      a half-timbered town house (the reconstructed old town by the Römerberg, Alt-Sachsenhausen): a stone ground floor,
                   two or three timber-framed upper floors each jettied out over the one below, dark beams on light infill, a steep
                   roof with its gable to the street (docs/PHASE7.md §2)
     gruenderzeit  a late-19th-century apartment block (Nordend, Bornheim, Sachsenhausen): four or five storeys of rendered or stone
                   facade, a shop or a raised ground floor, string courses, a cornice, a pitched roof with dormers
   ===================================================================== */
'use strict';
(function () {
  const A = CE.ASSETS, T = A.types, V = CE.vary, mul = CE.mul;
  const INFILL = ['#efe8d8', '#f3eee4', '#e9dcc4', '#e6d2b5', '#dfe3dc'], TIMBER = ['#4a2f22', '#5b3a28', '#6b2a24', '#3b3330'], STONE = ['#a4643f', '#9a8a78', '#b07a5a'];
  const RENDER = ['#e9dcc4', '#d9c3a3', '#e4d6c8', '#cfc8b8', '#e8d0b8', '#c9b8a0', '#dcd2c4'];

  T.fachwerk = function (g, c, b) {
    const R = c.R, infill = V(CE.C(INFILL[Math.floor(R() * INFILL.length)]), c.R, 0.03), timber = CE.C(TIMBER[Math.floor(R() * TIMBER.length)]);
    const stone = V(CE.C(STONE[Math.floor(R() * STONE.length)]), c.R, 0.04), roofC = CE.C(R() < 0.6 ? '#4f4a48' : '#7a4a3a'), n = R() < 0.4 ? 3 : 2;
    const glass = mul(A.col(c, 'glass'), 0.8), w = Math.min(b.w - 0.4, 12), x0 = -w / 2, x1 = w / 2, d = Math.min(b.d - 1.5, 13), z1 = b.d / 2 - 1.2, z0 = z1 - d;
    let y = A.punched(g, c, x0, x1, z0, z1, 0, 1, 3.4, { wall: stone, glass, frame: mul(stone, 1.1), bay: 2.4, winW: 0.5, winH: 0.62, lit: 0.6 });
    let o = 0;
    for (let k = 0; k < n; k++) {
      o += 0.35; const fx0 = x0 - o, fx1 = x1 + o, fz1 = z1 + o, y1 = y + 2.9;
      A.punched(g, c, fx0, fx1, z0, fz1, y, 1, 2.9, { wall: infill, glass, frame: timber, bay: 1.5, winW: 0.42, winH: 0.55, lit: 0.55 });
      if (c.lod < 2) { /* the frame on the street front: sill and head beams, posts */
        g.box('wall', fx0, y, fz1, fx1, y + 0.24, fz1 + 0.06, timber, null, 1);
        g.box('wall', fx0, y1 - 0.24, fz1, fx1, y1, fz1 + 0.06, timber, null, 1);
        const k2 = Math.max(2, Math.round((fx1 - fx0) / 1.5));
        for (let u = 0; u <= k2; u++) { const px = fx0 + (fx1 - fx0) * u / k2; g.box('wall', px - 0.1, y, fz1, px + 0.1, y1, fz1 + 0.06, timber, null, 1); }
      }
      y = y1;
    }
    const rh = Math.min(8, (w + 2 * o) * 0.8);
    g.gable('metal', x0 - o - 0.3, z0 - 0.3, x1 + o + 0.3, z1 + o + 0.3, y, rh, false, roofC, infill); /* the gable faces the street */
    if (c.lod < 2) { /* the gable's own beams: a collar and a king post */
      g.box('wall', x0 - o + w * 0.2, y + rh * 0.45, z1 + o + 0.3, x1 + o - w * 0.2, y + rh * 0.45 + 0.22, z1 + o + 0.36, timber, null, 1);
      g.box('wall', -0.1, y, z1 + o + 0.3, 0.1, y + rh * 0.9, z1 + o + 0.36, timber, null, 1);
    }
    return { h: y + rh };
  };

  T.gruenderzeit = function (g, c, b) {
    const R = c.R, wall = V(CE.C(RENDER[Math.floor(R() * RENDER.length)]), c.R, 0.04), n = R() < 0.45 ? 5 : 4, fh = 3.4, shop = R() < 0.45;
    const glass = mul(A.col(c, 'glass'), 0.85), trim = mul(wall, 1.1), roofC = CE.C(R() < 0.7 ? '#5a5552' : '#7d4b3b');
    const w = b.w - 0.2, x0 = -w / 2, x1 = w / 2, d = Math.min(b.d - 1, 16), z1 = b.d / 2 - 0.3, z0 = z1 - d;
    let y = 0;
    if (shop) { y = A.punched(g, c, x0, x1, z0, z1, 0, 1, 4, { wall: mul(wall, 0.9), glass, frame: trim, bay: 2.6, winW: 0.8, winH: 0.7, lit: 0.8, kind: 'ribbon' }); }
    const top = A.punched(g, c, x0, x1, z0, z1, y, n - (shop ? 1 : 0), fh, { wall, glass, frame: trim, bay: 1.6, winW: 0.46, winH: 0.66, lit: 0.55, lintel: true, band: true });
    if (c.lod < 2) for (let i = 1; i < n; i += 2) g.box('wall', x0 - 0.06, y + i * fh - 0.15, z1, x1 + 0.06, y + i * fh + 0.05, z1 + 0.12, trim, null, 1); /* string courses */
    g.box('wall', x0 - 0.3, top - 0.1, z0 - 0.3, x1 + 0.3, top + 0.5, z1 + 0.3, trim, null, 1); /* the cornice */
    const rh = Math.min(4.5, d * 0.3);
    g.gable('metal', x0, z0, x1, z1, top + 0.5, rh, true, roofC, mul(wall, 0.95));
    if (c.lod < 2) { const k = Math.max(1, Math.floor(w / 4)); for (let u = 0; u < k; u++) { const cx = x0 + (u + 0.5) * w / k; /* dormers on the street side */
      g.box('wall', cx - 0.7, top + 0.5, z1 - rh * 0.55, cx + 0.7, top + 0.5 + rh * 0.55, z1 - rh * 0.25, mul(wall, 0.95), null, 1); } }
    return { h: top + 0.5 + rh };
  };

  A.REGIONAL = A.REGIONAL || {}; A.REGIONAL.de = ['fachwerk', 'gruenderzeit'];
  CE.TYPE_EXTRA = CE.TYPE_EXTRA || {};
  Object.assign(CE.TYPE_EXTRA, {
    fachwerk: { min: [6, 10], max: [16, 20], feature: 2.4, name: '木骨組みの町家（フランクフルトの旧市街）' },
    gruenderzeit: { min: [10, 12], max: [36, 30], feature: 2.6, name: '19 世紀末の集合住宅（グリュンダーツァイト）' },
  });
})();

/* =====================================================================
   Regional asset kit: CHICAGO (Phase 7; used by Chicago together with the USA kit). Original models built from the shared parts;
   no third-party artwork. Same LOD contract as the common kit: structure from c.R only, drawn in the same order in every LOD
   (so a building has the same shape at every distance), per-window detail from c.Rd.
     greystone  a two- or three-flat (one flat per floor) with a grey limestone street front, a bay on one side, a flat roof
                behind a cornice, the side walls of brick (docs/PHASE7.md §2)
     bungalow   the Chicago bungalow: one and a half storeys of brick on a narrow, deep lot, the short end to the street,
                a low hipped roof, a front bay (often a polygonal one) and a few steps to the door
   The floor counts are drawn from c.R inside the model (the generator's floorsFor() is not changed).
   ===================================================================== */
'use strict';
(function () {
  const A = CE.ASSETS, T = A.types, V = CE.vary, mul = CE.mul;
  const BRICK = ['#8e5a43', '#9b6a4e', '#7d5342', '#a77b58', '#6f4e3f'], LIME = ['#b9b5aa', '#a9a59b', '#c4bfb2'];

  T.greystone = function (g, c, b) {
    const R = c.R, P = c.P, lime = V(CE.C(LIME[Math.floor(R() * LIME.length)]), c.R, 0.03), brick = V(CE.C(BRICK[Math.floor(R() * BRICK.length)]), c.R, 0.04);
    const n = R() < 0.4 ? 3 : 2, bayLeft = R() < 0.5, roundBay = R() < 0.35; /* structure decisions first (same draws at every LOD) */
    const w = Math.min(b.w - 0.8, 10.5), x0 = -w / 2, x1 = w / 2, d = Math.min(b.d - 4, 18), z1 = b.d / 2 - 2.6, z0 = z1 - d, fh = 3.3, base = 1.2;
    const glass = mul(A.col(c, 'glass'), 0.8);
    g.box('wall', x0, 0, z0, x1, base, z1, mul(lime, 0.9), null, 1); /* raised basement (garden flat) */
    /* brick body behind, then the limestone front plane */
    const top = A.punched(g, c, x0, x1, z0, z1 - 0.4, base, n, fh, { wall: brick, glass, frame: mul(brick, 1.1), bay: 2.6, winW: 0.42, winH: 0.6, lit: 0.55 });
    g.box('wall', x0, base, z1 - 0.4, x1, top, z1, lime, null, 1);
    /* the bay: a projection up the full height on one side (rounded in look: two chamfer boxes) */
    const bw = Math.min(w * 0.45, 3.6), bx = bayLeft ? x0 + bw / 2 + 0.3 : x1 - bw / 2 - 0.3;
    g.box('wall', bx - bw / 2, base, z1, bx + bw / 2, top, z1 + 1.0, mul(lime, 1.04), null, 1);
    if (roundBay) { g.box('wall', bx - bw / 2 - 0.35, base, z1 + 0.1, bx - bw / 2, top, z1 + 0.7, lime, null, 1); g.box('wall', bx + bw / 2, base, z1 + 0.1, bx + bw / 2 + 0.35, top, z1 + 0.7, lime, null, 1); }
    if (c.lod === 0) for (let i = 0; i < n; i++) g.rectF('glass', CE.Geo.faces(bx - bw / 2, bx + bw / 2, z1, z1 + 1.0).find(f => f.id === 'S'), 0.35, bw - 0.35, base + i * fh + 0.8, base + i * fh + fh - 0.5, 0.04, V(glass, c.Rd, 0.04), c.Rd() < 0.5 ? P.lit : null);
    /* the flat windows on the other side of the front, the door and the stoop */
    const ox0 = bayLeft ? bx + bw / 2 + 0.6 : x0 + 0.6, ox1 = bayLeft ? x1 - 0.6 : bx - bw / 2 - 0.6;
    if (c.lod === 0 && ox1 - ox0 > 1) for (let i = 0; i < n; i++) g.rectF('glass', CE.Geo.faces(x0, x1, z1 - 0.4, z1).find(f => f.id === 'S'), ox0 - x0, ox1 - x0, base + i * fh + 0.8, base + i * fh + fh - 0.5, 0.04, V(glass, c.Rd, 0.04), c.Rd() < 0.5 ? P.lit : null);
    if (c.lod < 2) { const sx = bayLeft ? x1 - 1.2 : x0 + 1.2; g.box('wall', sx - 0.8, 0, z1, sx + 0.8, base, z1 + 1.8, mul(lime, 0.85), null, 1); }
    /* the cornice: a deep projecting band on the front, a low parapet round the flat roof */
    g.box('wall', x0 - 0.2, top, z1 - 0.6, x1 + 0.2, top + 0.8, z1 + 1.2, mul(lime, 1.08), null, 1);
    g.box('wall', x0, top, z0, x1, top + 0.5, z1 - 0.6, mul(brick, 0.92), null, 1);
    return { h: top + 0.8 };
  };

  T.bungalow = function (g, c, b) {
    const R = c.R, brick = V(CE.C(BRICK[Math.floor(R() * BRICK.length)]), c.R, 0.05), roofC = CE.C(['#4a4440', '#5a4a3c', '#3f4549'][Math.floor(R() * 3)]);
    const polyBay = R() < 0.6, dormer = R() < 0.5;
    const w = Math.min(b.w - 1.6, 8.5), x0 = -w / 2, x1 = w / 2, d = Math.min(b.d - 6, 16), z1 = b.d / 2 - 4, z0 = z1 - d, wh = 3.6, base = 0.9;
    const glass = mul(A.col(c, 'glass'), 0.8), stone = CE.C('#c9c1ad');
    g.box('wall', x0, 0, z0, x1, base, z1, mul(stone, 0.9), null, 1); /* raised basement */
    const top = A.punched(g, c, x0, x1, z0, z1, base, 1, wh, { wall: brick, glass, frame: stone, bay: 2.2, winW: 0.5, winH: 0.55, lit: 0.5 });
    g.box('wall', x0 - 0.1, top - 0.3, z0, x1 + 0.1, top, z1 + 0.1, stone, null, 1); /* stone band under the eaves */
    g.hip('metal', x0 - 0.6, z0 - 0.6, x1 + 0.6, z1 + 0.6, top, Math.min(3.2, w * 0.36), roofC); /* low hipped roof, wide eaves */
    if (dormer) g.gable('metal', -1.4, z1 - 3, 1.4, z1 - 0.6, top + 0.6, 1.4, false, roofC, brick);
    /* the front bay: a polygonal or a square projection on the short street end */
    const bw = Math.min(w - 2, 5.2);
    if (polyBay) { g.box('wall', -bw / 2 + 0.6, base, z1, bw / 2 - 0.6, top - 0.3, z1 + 1.1, brick, null, 1); g.box('wall', -bw / 2, base, z1, -bw / 2 + 0.6, top - 0.3, z1 + 0.6, brick, null, 1); g.box('wall', bw / 2 - 0.6, base, z1, bw / 2, top - 0.3, z1 + 0.6, brick, null, 1); }
    else g.box('wall', -bw / 2, base, z1, bw / 2, top - 0.3, z1 + 0.9, brick, null, 1);
    if (c.lod === 0) g.rectF('glass', CE.Geo.faces(-bw / 2, bw / 2, z1, z1 + (polyBay ? 1.1 : 0.9)).find(f => f.id === 'S'), 0.5, bw - 0.5, base + 0.6, top - 0.9, 0.04, V(glass, c.Rd, 0.04), c.Rd() < 0.5 ? c.P.lit : null);
    /* steps to the side door (the entrance is often at the side of the bay) */
    if (c.lod < 2) g.box('wall', x1 - 1.4, 0, z1 - 0.2, x1 - 0.2, base, z1 + 1.4, mul(stone, 0.85), null, 1);
    return { h: top + Math.min(3.2, w * 0.36) };
  };

  A.REGIONAL = A.REGIONAL || {}; A.REGIONAL.chicago = ['greystone', 'bungalow'];
  CE.TYPE_EXTRA = CE.TYPE_EXTRA || {};
  Object.assign(CE.TYPE_EXTRA, {
    greystone: { min: [6, 12], max: [26, 44], feature: 2.4, name: 'グレーストーン（石灰岩の正面の二世帯住宅）' },
    bungalow: { min: [6, 12], max: [26, 44], feature: 2.0, name: 'シカゴ・バンガロー' },
  });
})();

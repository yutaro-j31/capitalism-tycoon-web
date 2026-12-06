/* =====================================================================
   Regional asset kit: SAN FRANCISCO (Phase 7; used by San Francisco together with the USA kit). Original models built from the
   shared parts; no third-party artwork. Same LOD contract as the common kit: structure from c.R only, drawn in the same order in every
   LOD; per-window detail from c.Rd; small parts at near / mid LOD only.
     (type names are prefixed sf-: the UK kit already owns 'victorian' for London's terraces; type names are global, docs/PHASE7.md §9)
     sfvictorian  a late-19th-century wooden row house (the Western Addition, the Haight, the Mission): two or three storeys on a narrow
                lot, a full-height bay window on the street front, a raised entry with steps, a false front or a steep gable over a
                bracketed cornice, painted wood in light or strong colours (docs/PHASE7.md §2)
     stucco     a mid-20th-century row house of the western avenues (the Sunset, the Richmond): two storeys of stucco, a garage on
                the ground floor, the living floor above with a wide window, a flat roof behind a low parapet, built wall to wall
   ===================================================================== */
'use strict';
(function () {
  const A = CE.ASSETS, T = A.types, V = CE.vary, mul = CE.mul;
  const PAINT = ['#e9d8b4', '#c9d8d2', '#e8c9c0', '#d6d2e6', '#f0e2a8', '#b9cdb0', '#e4b9a0', '#cfd8e6', '#f2efe6'];
  const STUCCO = ['#efe8dc', '#e6dccb', '#dcd6cc', '#f2ead6', '#e2e4dc', '#eadbc8'];

  T.sfvictorian = function (g, c, b) {
    const R = c.R, wall = V(CE.C(PAINT[Math.floor(R() * PAINT.length)]), c.R, 0.03), trim = CE.C(R() < 0.6 ? '#f4f1ea' : '#4c5a63');
    const n = R() < 0.45 ? 3 : 2, gable = R() < 0.4, bayLeft = R() < 0.5, fh = 3.3, base = 1.4;
    const glass = mul(A.col(c, 'glass'), 0.8), roofC = CE.C('#5a5652');
    const w = Math.min(b.w - 0.4, 12), x0 = -w / 2, x1 = w / 2, d = Math.min(b.d - 3, 18), z1 = b.d / 2 - 2.2, z0 = z1 - d;
    g.box('wall', x0, 0, z0, x1, base, z1, mul(wall, 0.85), null, 1); /* the raised basement / garage storey */
    const top = A.punched(g, c, x0, x1, z0, z1, base, n, fh, { wall, glass, frame: trim, bay: 1.9, winW: 0.42, winH: 0.68, lit: 0.55 });
    /* the bay window: a projection up the full height on one side */
    const bw = Math.min(w * 0.5, 3.4), bx = bayLeft ? x0 + bw / 2 + 0.2 : x1 - bw / 2 - 0.2;
    g.box('wall', bx - bw / 2, base, z1, bx + bw / 2, top, z1 + 0.9, mul(wall, 1.04), null, 1);
    if (c.lod < 2) { /* the entry steps and the bracketed cornice */
      const sx = bayLeft ? x1 - 1.0 : x0 + 1.0; g.box('wall', sx - 0.7, 0, z1, sx + 0.7, base, z1 + 2.0, mul(wall, 0.8), null, 1);
      g.box('wall', x0 - 0.15, top - 0.5, z1, x1 + 0.15, top, z1 + 1.1, trim, null, 1);
    }
    if (gable) { const rh = Math.min(5, w * 0.6); g.gable('metal', x0, z0, x1, z1 + 0.2, top, rh, false, roofC, wall); return { h: top + rh }; }
    g.box('wall', x0, top, z1 - 0.4, x1, top + 1.4, z1 + 0.2, wall, null, 1); /* the false front hides the flat roof (the body's own top) */
    return { h: top + 1.4 };
  };

  T.stucco = function (g, c, b) {
    const R = c.R, wall = V(CE.C(STUCCO[Math.floor(R() * STUCCO.length)]), c.R, 0.03), glass = mul(A.col(c, 'glass'), 0.85), trim = mul(wall, 1.06);
    const w = Math.min(b.w - 0.2, 12), x0 = -w / 2, x1 = w / 2, d = Math.min(b.d - 4, 16), z1 = b.d / 2 - 3, z0 = z1 - d;
    const y0 = A.punched(g, c, x0, x1, z0, z1, 0, 1, 3.0, { wall: mul(wall, 0.94), glass: mul(glass, 0.7), frame: trim, bay: w, winW: 0.62, winH: 0.75, lit: 0.2, kind: 'ribbon' }); /* the garage */
    const top = A.punched(g, c, x0, x1, z0, z1, y0, 1, 3.2, { wall, glass, frame: trim, bay: w / 2, winW: 0.78, winH: 0.6, lit: 0.6 });
    if (c.lod < 2) g.box('wall', x0 + w * 0.15, y0 + 0.6, z1, x1 - w * 0.15, y0 + 2.6, z1 + 0.6, trim, null, 1); /* the projecting window of the living floor */
    g.box('wall', x0, top, z0, x1, top + 0.6, z1, trim, null, 1); /* the parapet */
    return { h: top + 0.6 };
  };

  A.REGIONAL = A.REGIONAL || {}; A.REGIONAL.sf = ['sfvictorian', 'stucco'];
  CE.TYPE_EXTRA = CE.TYPE_EXTRA || {};
  Object.assign(CE.TYPE_EXTRA, {
    sfvictorian: { min: [5, 12], max: [22, 50], feature: 2.4, name: 'ヴィクトリアン様式の木造連棟住宅' },
    stucco: { min: [6, 12], max: [22, 50], feature: 2.2, name: '漆喰の連棟住宅（西の住宅地）' },
  });
})();

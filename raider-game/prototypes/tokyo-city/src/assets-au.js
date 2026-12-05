/* =====================================================================
   Regional asset kit: AUSTRALIA (Phase 7; used by Sydney). Original models built from the shared parts; no third-party artwork.
   Same LOD contract as the common kit: structure from c.R only, drawn in the same order in every LOD (so a building has the
   same shape at every distance), per-window detail from c.Rd; small parts at near / mid LOD only (no random draw inside them).
     filigree  a row of Victorian "Filigree" terrace houses (Paddington, Surry Hills; built up by about 1890): two (sometimes three)
               storeys of brick or painted render, a verandah on the ground floor with a balcony above it, cast-iron lace on the
               balcony and verandah, a parapet or a gable to the street, a corrugated-iron roof, chimneys on the party walls
               (docs/PHASE7.md §2)
   ===================================================================== */
'use strict';
(function () {
  const A = CE.ASSETS, T = A.types, V = CE.vary, mul = CE.mul;
  const BRICK = ['#a0603f', '#b06d4a', '#8e553d', '#c08a62'], RENDER = ['#efe6d6', '#e7d8bd', '#dfe5e2', '#efdcc8', '#d9c9b5'], IRON = '#2a2d30';

  T.filigree = function (g, c, b) { /* a short builder's row of identical terraces across the lot's frontage */
    const R = c.R, P = c.P, painted = R() < 0.55, wall = V(CE.C(painted ? RENDER[Math.floor(R() * RENDER.length)] : BRICK[Math.floor(R() * BRICK.length)]), c.R, 0.04);
    const n = R() < 0.2 ? 3 : 2, parapet = R() < 0.6, roofC = CE.C(R() < 0.5 ? '#8d9296' : '#6f6a62'), laceC = CE.C(R() < 0.7 ? IRON : '#e8e4da');
    const glass = mul(A.col(c, 'glass'), 0.8), trim = mul(wall, 1.08);
    const w = b.w - 0.2, x0 = -w / 2, x1 = w / 2, d = Math.min(b.d - 3.5, 12), z1 = b.d / 2 - 2.8, z0 = z1 - d, fh = 3.2, rh = Math.min(2.4, d * 0.22);
    const k = Math.max(1, Math.round(w / 5.5)), uw = w / k; /* houses of about 4.5-6.5 m frontage */
    const top = A.punched(g, c, x0, x1, z0, z1, 0, n, fh, { wall, glass, frame: trim, bay: uw / 2, winW: 0.4, winH: 0.68, lit: 0.55, lintel: true });
    g.gable('metal', x0 - 0.1, z0 - 0.2, x1 + 0.1, z1 - 0.2, top, rh, true, roofC, mul(wall, 0.95)); /* the corrugated roof along the row */
    if (parapet) g.box('wall', x0, top, z1 - 0.5, x1, top + rh * 0.8, z1, trim, null, 1); /* a parapet hides the roof from the street */
    /* the verandah (ground floor) and the balcony above it: a floor slab, a roof, posts; cast-iron lace on the near LOD only */
    const vz = z1 + 1.8, by = fh;
    g.box('wall', x0, by - 0.2, z1, x1, by, vz, mul(wall, 0.9), null, 1); /* balcony floor = verandah ceiling */
    g.box('metal', x0, by + fh - 0.5, z1, x1, by + fh - 0.3, vz + 0.2, roofC, null, 1); /* balcony roof (curved iron in life; flat here) */
    for (let u = 0; u <= k; u++) { const px = Math.min(x1 - 0.1, Math.max(x0 + 0.1, x0 + u * uw));
      if (c.lod < 2) { g.box('metal', px - 0.08, 0, vz - 0.16, px + 0.08, by + fh - 0.5, vz, laceC, null, 1); } /* posts and the party-wall wings */
      if (c.lod < 2 && u < k) g.box('wall', x0 + u * uw + uw - 0.18, 0, z1, x0 + u * uw + uw, by + fh - 0.3, vz, mul(wall, 0.96), null, 1); }
    if (c.lod === 0) for (const y of [0, by]) { /* lace: balustrade and frieze panels (thin boxes) */
      g.box('metal', x0, y + 0.1, vz - 0.06, x1, y + 1.0, vz - 0.02, laceC, null, 1);
      g.box('metal', x0, y + fh - 0.9, vz - 0.06, x1, y + fh - 0.55, vz - 0.02, laceC, null, 1); }
    for (let u = 0; u < k; u++) { const ux0 = x0 + u * uw;
      if (c.lod < 2) g.box('wall', ux0 - 0.4, top + rh * 0.4, (z0 + z1) / 2 - 0.9, ux0 + 0.4, top + rh + 1.0, (z0 + z1) / 2 + 0.9, mul(wall, 0.9), null, 1); /* chimney */
      if (c.lod === 0) g.box('wall', ux0 + uw - 1.4, 0, z1 - 0.05, ux0 + uw - 0.5, 2.4, z1 + 0.05, CE.C(['#1f3b5a', '#6b1f24', '#1e4a32', '#2a2a2a'][Math.floor(c.Rd() * 4)]), null, 1); }
    if (c.lod < 2) g.box('wall', x0, 0, b.d / 2 - 0.3, x1, 0.9, b.d / 2, mul(wall, 0.85), null, 1); /* the low front fence */
    return { h: top + rh + (parapet ? 0 : 0) };
  };

  A.REGIONAL = A.REGIONAL || {}; A.REGIONAL.au = ['filigree'];
  CE.TYPE_EXTRA = CE.TYPE_EXTRA || {};
  Object.assign(CE.TYPE_EXTRA, {
    filigree: { min: [6, 12], max: [26, 40], feature: 2.2, name: 'フィリグリー様式のテラスハウス（鉄のレースのバルコニー）' },
  });
})();

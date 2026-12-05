/* =====================================================================
   Regional asset kit: KOREA (Phase 7; used by Seoul). Original models built from the shared parts; no third-party artwork.
   Same LOD contract as the common kit: structure from c.R only, drawn in the same order in every LOD; per-window detail from c.Rd;
   small parts at near / mid LOD only.
     hanok  a traditional one-storey courtyard house (Bukchon, between the palaces): white walls with dark timber, wings round a small
            courtyard under dark grey tiled roofs with deep eaves (docs/PHASE7.md §2)
     kapt   an apartment slab of a large complex (the complexes built south of the Han from the 1970s on, and later ones): a long,
            even slab of many storeys, glazed balconies in bands, a plain flat roof with the lift and stair heads
   ===================================================================== */
'use strict';
(function () {
  const A = CE.ASSETS, T = A.types, V = CE.vary, mul = CE.mul;
  const WALLS = ['#f1eee6', '#ece6da', '#e8e3d8'], TILE = ['#3f4448', '#4a4f53', '#393d40'], SLAB = ['#eeeae2', '#e6e2da', '#f2efe8', '#dfe3e6', '#e9e1d4'];

  T.hanok = function (g, c, b) {
    const R = c.R, wall = V(CE.C(WALLS[Math.floor(R() * WALLS.length)]), c.R, 0.02), tile = CE.C(TILE[Math.floor(R() * TILE.length)]), wood = CE.C('#6b4a32');
    const w = Math.min(b.w - 1, 18), d = Math.min(b.d - 1, 16), x0 = -w / 2, x1 = w / 2, z1 = b.d / 2 - 0.6, z0 = z1 - d, ww = Math.max(3.6, Math.min(5, w * 0.3)), h = 3.2;
    const glass = mul(A.col(c, 'glass'), 0.7);
    /* the main wing at the back and two side wings: an open courtyard in front of the main wing */
    const wings = [[x0, z0, x1, z0 + ww, true], [x0, z0 + ww, x0 + ww, z1, false], [x1 - ww, z0 + ww, x1, z1, false]];
    for (const [a0, b0, a1, b1, alongX] of wings) {
      g.box('wall', a0 + 0.3, 0, b0 + 0.3, a1 - 0.3, 0.6, b1 - 0.3, CE.C('#9a958c'), null, 1); /* the stone plinth */
      g.box('wall', a0 + 0.5, 0.6, b0 + 0.5, a1 - 0.5, h, b1 - 0.5, wall, null, 1);
      if (c.lod < 2) { for (const s of [0, 1]) { const zz = s ? b1 - 0.5 : b0 + 0.5, xx = s ? a1 - 0.5 : a0 + 0.5;
        g.box('wall', a0 + 0.4, h - 0.4, zz - 0.06, a1 - 0.4, h - 0.1, zz + 0.06, wood, null, 1); g.box('wall', xx - 0.06, h - 0.4, b0 + 0.4, xx + 0.06, h - 0.1, b1 - 0.4, wood, null, 1); }
        g.box('glass', a0 + 1, 1.2, b1 - 0.52, a1 - 1, 2.6, b1 - 0.48, glass, null, 1); }
      g.hip('metal', a0 - 0.8, b0 - 0.8, a1 + 0.8, b1 + 0.8, h, 1.9, tile); /* deep eaves */
      if (c.lod < 2) g.box('metal', alongX ? a0 - 0.2 : (a0 + a1) / 2 - 0.2, h + 1.8, alongX ? (b0 + b1) / 2 - 0.2 : b0 - 0.2, alongX ? a1 + 0.2 : (a0 + a1) / 2 + 0.2, h + 2.1, alongX ? (b0 + b1) / 2 + 0.2 : b1 + 0.2, mul(tile, 0.85), null, 1); /* the ridge */
    }
    if (c.lod < 2) g.box('wall', x0 + ww, 0, z1 - 0.3, x1 - ww, 1.8, z1, wall, null, 1); /* the front wall of the courtyard */
    return { h: h + 2.1 };
  };

  T.kapt = function (g, c, b) {
    const R = c.R, wall = V(CE.C(SLAB[Math.floor(R() * SLAB.length)]), c.R, 0.02), n = 10 + Math.floor(R() * 14), fh = 2.8;
    const glass = mul(A.col(c, 'glass'), 0.9), band = mul(wall, 0.92), acc = CE.C(['#7d9cb8', '#b88a6a', '#8fa58a', '#9c8bb0'][Math.floor(R() * 4)]);
    const w = Math.min(b.w - 2, 64), d = Math.min(b.d - 4, 13), x0 = -w / 2, x1 = w / 2, z1 = b.d / 2 - 3, z0 = z1 - d;
    const top = A.punched(g, c, x0, x1, z0, z1, 0, n, fh, { wall, glass, frame: band, bay: 3.2, winW: 0.7, winH: 0.55, lit: 0.6, kind: 'balcony' });
    if (c.lod < 2) { g.box('wall', x0 - 0.05, 0, z1 - 0.2, x0 + 0.9, top, z1 + 0.05, acc, null, 1); g.box('wall', x1 - 0.9, 0, z1 - 0.2, x1 + 0.05, top, z1 + 0.05, acc, null, 1); } /* coloured end strips */
    g.box('wall', x0, top, z0, x1, top + 0.8, z1, band, null, 1); /* the parapet */
    const k = Math.max(1, Math.round(w / 18)); for (let u = 0; u < k; u++) { const cx = x0 + (u + 0.5) * w / k; g.box('wall', cx - 2.2, top + 0.8, z0 + 2, cx + 2.2, top + 4, z1 - 2, mul(wall, 0.95), null, 1); } /* lift and stair heads */
    return { h: top + 4 };
  };

  A.REGIONAL = A.REGIONAL || {}; A.REGIONAL.kr = ['hanok', 'kapt'];
  CE.TYPE_EXTRA = CE.TYPE_EXTRA || {};
  Object.assign(CE.TYPE_EXTRA, {
    hanok: { min: [10, 10], max: [24, 32], feature: 2.0, name: '韓屋（北村の伝統家屋）' },
    kapt: { min: [24, 16], max: [66, 22], feature: 2.8, name: '団地の高層アパート' },
  });
})();

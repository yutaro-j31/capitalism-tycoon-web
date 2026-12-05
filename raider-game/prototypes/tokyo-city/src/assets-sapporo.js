/* =====================================================================
   Sapporo-only assets (Phase 7): two landmarks. Original models built from the shared parts; no third-party artwork. Registered as
   CE.CITY_ASSETS.sapporo, so no other city inherits them. Sapporo's ordinary buildings are the shared Japanese kit.
     sapporoTvTower    a steel lattice tower at the east end of Odori Park: four splayed legs, an enclosed observation deck part-way up,
                       a large clock panel below the deck, a slim mast on top (1957 tower, 147 m; docs/PHASE7.md §2)
     sapporoClockTower a small two-storey white timber hall with a red gabled roof and a square clock turret on the front (1878)
   Heights are compressed like the other landmarks.
   ===================================================================== */
'use strict';
(function () {
  const mul = CE.mul;
  const T = {};
  T.sapporoTvTower = function (g, c, b) {
    const L = c.lod || 0, steel = CE.C('#d0632f'), deck = CE.C('#c9ccd0'), glass = CE.C('#3b4d5c'), clock = CE.C('#f0f2f0');
    const H = 84, legW = 1.2;
    /* four legs, each a stack of boxes stepping inwards from a 14 m square footprint to 4 m at the deck */
    const seg = L < 2 ? 8 : 4;
    for (let k = 0; k < seg; k++) {
      const t0 = k / seg, y0 = t0 * 48, y1 = (k + 1) / seg * 48, hw = 14 - t0 * 10;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.box('metal', sx * hw - legW, y0, sz * hw - legW, sx * hw + legW, y1, sz * hw + legW, steel, null, 1);
      /* horizontal ties on each face */
      if (L < 2) for (const s of [-1, 1]) { g.box('metal', -hw, y1 - 0.5, s * hw - 0.3, hw, y1, s * hw + 0.3, steel, null, 1); g.box('metal', s * hw - 0.3, y1 - 0.5, -hw, s * hw + 0.3, y1, hw, steel, null, 1); }
    }
    /* the clock panel (on the face towards the park) and the observation deck */
    g.box('wall', -4.5, 36, -4.6, 4.5, 44, -3.6, clock, null, 1);
    if (L < 2) g.box('glass', -3.5, 37, -4.7, 3.5, 43, -4.6, glass, null, 1);
    g.box('wall', -6, 48, -6, 6, 50, 6, deck, null, 1);
    g.box('glass', -5.6, 50, -5.6, 5.6, 55, 5.6, glass, null, 1);
    g.box('wall', -6, 55, -6, 6, 56.5, 6, deck, null, 1);
    /* the upper lattice and the mast */
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.box('metal', sx * 2.6 - 0.6, 56.5, sz * 2.6 - 0.6, sx * 2.6 + 0.6, 72, sz * 2.6 + 0.6, steel, null, 1);
    g.box('metal', -3, 72, -3, 3, 73, 3, steel, null, 1);
    g.box('metal', -0.5, 73, -0.5, 0.5, H, 0.5, mul(steel, 0.9), null, 1);
    return { h: H };
  };
  T.sapporoClockTower = function (g, c, b) {
    const L = c.lod || 0, white = CE.C('#f4f1ea'), red = CE.C('#a8372f'), dark = CE.C('#2f3a40'), face = CE.C('#f7f5ee');
    /* the hall: 2 storeys of white clapboard under a red gabled roof (ridge east-west) */
    g.box('wall', -10, 0, -6, 10, 8, 6, white, null, 1);
    if (L < 2) for (const sz of [-1, 1]) for (let x = -8; x <= 8; x += 4) for (const y of [1.5, 5]) g.box('glass', x - 0.7, y, sz * 6 - (sz > 0 ? 0 : 0.05), x + 0.7, y + 1.8, sz * 6 + (sz > 0 ? 0.05 : 0), dark, null, 1);
    g.gable('metal', -10.6, -6.6, 10.6, 6.6, 8, 3.4, true, red, white);
    /* the clock turret on the south front */
    g.box('wall', -2.6, 0, 5.8, 2.6, 15, 9.2, white, null, 1);
    for (const [x0, z0, x1, z1] of [[-2.2, 9.2, 2.2, 9.3], [-2.65, 6, -2.6, 9], [2.6, 6, 2.65, 9]]) g.box('wall', x0, 11, z0, x1, 14, z1, face, null, 1);
    if (L < 2) g.box('glass', -0.15, 12.4, 9.31, 0.15, 13.6, 9.36, dark, null, 1);
    g.hip('metal', -3.2, 5.2, 3.2, 9.8, 15, 3, red);
    return { h: 18 };
  };
  CE.CITY_ASSETS = CE.CITY_ASSETS || {}; CE.CITY_ASSETS.sapporo = T;
})();

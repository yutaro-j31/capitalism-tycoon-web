/* =====================================================================
   San Francisco-only assets (Phase 7): two landmarks. Original models built from the shared parts; no third-party artwork.
   Registered as CE.CITY_ASSETS.sanfrancisco, so no other city inherits them.
     transamerica  the pyramid tower in the Financial District (1972, about 260 m to the spire): a tall, narrow four-sided pyramid of
                   pale panels with two "wings" on the upper floors and a spire (docs/PHASE7.md §2)
     ferryBuilding the ferry terminal on the Embarcadero: a long, low two-storey hall with arcades along the front and a tall clock
                   tower in the middle
   Heights are compressed like the other landmarks.
   ===================================================================== */
'use strict';
(function () {
  const mul = CE.mul;
  const T = {};
  T.transamerica = function (g, c) {
    const L = c.lod || 0, pale = CE.C('#e8e4da'), dark = CE.C('#3b4248');
    /* the pyramid: stacked, narrowing slabs (the steps read as one slope from a distance) */
    const H = 190, base = 15, steps = L === 2 ? 6 : 14;
    for (let k = 0; k < steps; k++) { const y0 = H * k / steps, y1 = H * (k + 1) / steps, hw = base * (1 - 0.9 * (k + 0.5) / steps);
      g.box('wall', -hw, y0, -hw, hw, y1, hw, k % 2 ? pale : mul(pale, 0.96), null, 1); }
    /* the wings on the upper floors (east and west) */
    for (const sx of [-1, 1]) g.box('wall', sx > 0 ? 2 : -7, H * 0.55, -2.5, sx > 0 ? 7 : -2, H * 0.86, 2.5, mul(pale, 0.93), null, 1);
    if (L < 2) for (let y = 8; y < H * 0.8; y += 6) { const hw = base * (1 - 0.9 * y / H) + 0.02; g.box('glass', -hw * 0.7, y, hw, hw * 0.7, y + 1.4, hw + 0.04, dark, null, 1); }
    g.cyl('metal', 0, H, 0, 1.2, 0.15, 60, 6, pale, null, true); /* the spire */
    return { h: H + 60 };
  };
  T.ferryBuilding = function (g, c) {
    const L = c.lod || 0, stone = CE.C('#d9cdb2'), roof = CE.C('#7d8a86'), dark = CE.C('#3b4248');
    g.box('wall', -12, 0, -100, 12, 14, 100, stone, null, 1); g.gable('metal', -12.4, -100.4, 12.4, 100.4, 14, 5, true, roof, stone);
    if (L < 2) for (let z = -94; z < 94; z += 6) g.box('wall', -12.6, 0, z, -12, 7, z + 1.2, mul(stone, 0.9), null, 1); /* the arcade on the street (west) side */
    /* the clock tower */
    g.box('wall', -7, 0, -7, 7, 52, 7, stone, null, 1); g.box('wall', -5, 52, -5, 5, 64, 5, stone, null, 1);
    if (L < 2) for (const sx of [-1, 1]) g.box('glass', sx * 7.02 - 0.03, 42, -3, sx * 7.02 + 0.03, 48, 3, dark, null, 1);
    g.cyl('metal', 0, 64, 0, 4, 0.6, 10, 8, roof, null, true);
    return { h: 74 };
  };
  CE.CITY_ASSETS = CE.CITY_ASSETS || {}; CE.CITY_ASSETS.sanfrancisco = T;
})();

/* =====================================================================
   Frankfurt-only assets (Phase 7): two landmarks of the old town. Original models built from the shared parts; no third-party artwork.
   Registered as CE.CITY_ASSETS.frankfurt, so no other city inherits them.
     roemer    the town hall on the Römerberg: a row of three tall stepped gables (the middle one wider) over a ground-floor arcade,
               red sandstone and pale render (docs/PHASE7.md §2)
     kaiserdom the cathedral: a red-sandstone Gothic church with a tall square west tower that narrows to a domed top
   Heights are compressed like the other landmarks.
   ===================================================================== */
'use strict';
(function () {
  const mul = CE.mul;
  const T = {};
  T.roemer = function (g, c, b) {
    const L = c.lod || 0, sand = CE.C('#b5654a'), pale = CE.C('#efe1c8'), roof = CE.C('#5b5552'), dark = CE.C('#2f3a40');
    const fronts = [[-16, -7, 0.85], [-7, 7, 1], [7, 16, 0.85]];
    for (const [x0, x1, s] of fronts) {
      const h = 14 * s, col = s === 1 ? sand : pale;
      g.box('wall', x0, 0, -8, x1, h, 8, col, null, 1);
      if (L < 2) { for (let x = x0 + 1.5; x < x1 - 1; x += 2.2) for (const y of [5, 8.5, 12 * s]) g.box('glass', x - 0.5, y, 7.99, x + 0.5, y + 1.6, 8.05, dark, null, 1);
        for (let x = x0 + 1; x < x1; x += 3) g.box('wall', x - 0.4, 0, 8, x + 0.4, 3.6, 8.6, mul(col, 0.85), null, 1); } /* the arcade */
      /* the stepped gable: three steps narrowing upwards, then the roof behind */
      const cx = (x0 + x1) / 2, hw = (x1 - x0) / 2;
      for (let k = 0; k < 3; k++) g.box('wall', cx - hw * (1 - 0.28 * (k + 1)), h + k * 2, 7.4, cx + hw * (1 - 0.28 * (k + 1)), h + (k + 1) * 2, 8.1, col, null, 1);
      g.gable('metal', x0, -8, x1, 7.4, h, 6, false, roof, col);
    }
    return { h: 20 };
  };
  T.kaiserdom = function (g, c, b) {
    const L = c.lod || 0, sand = CE.C('#a85a45'), roof = CE.C('#4f5a5a'), dark = CE.C('#2b2f33');
    /* the nave and the transept */
    g.box('wall', -8, 0, -24, 8, 16, 8, sand, null, 1); g.gable('metal', -8.4, -24.4, 8.4, 8.4, 16, 7, false, roof, sand);
    g.box('wall', -18, 0, -16, 18, 15, -4, sand, null, 1); g.gable('metal', -18.4, -16.4, 18.4, -3.6, 15, 6, true, roof, sand);
    if (L < 2) for (const sx of [-1, 1]) for (let z = -20; z < 6; z += 5) g.box('glass', sx * 8 - 0.05, 4, z, sx * 8 + 0.05, 12, z + 2, dark, null, 1);
    /* the west tower: a square shaft, a narrower lantern, a domed cap and a finial */
    g.box('wall', -7, 0, 8, 7, 34, 22, sand, null, 1);
    g.box('wall', -5.5, 34, 9.5, 5.5, 46, 20.5, sand, null, 1);
    if (L < 2) for (const sz of [8, 22]) for (const y of [24, 38]) g.box('glass', -1.2, y, sz - 0.05, 1.2, y + 5, sz + 0.05, dark, null, 1);
    g.cyl('metal', 0, 46, 15, 5.2, 1.2, 8, 12, roof);
    g.box('metal', -0.3, 54, 14.7, 0.3, 58, 15.3, mul(roof, 0.9), null, 1);
    return { h: 58 };
  };
  CE.CITY_ASSETS = CE.CITY_ASSETS || {}; CE.CITY_ASSETS.frankfurt = T;
})();

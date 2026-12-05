/* =====================================================================
   Paris-only assets (Phase 7): two landmarks. Original models built from the shared parts; no third-party artwork.
   Registered as CE.CITY_ASSETS.paris, so no other city inherits them.
     eiffelTower  the iron tower on the Champ de Mars (1889): four curved lattice legs joined by arches at the foot, two platforms,
                  the narrowing upper shaft, the top deck and the mast, in bronze-brown paint (docs/PHASE7.md §2)
     notreDame    the cathedral: the west front with its two flat-topped square towers and rose window, the long nave and choir
                  under a steep lead roof, the transept and the slender spire over the crossing (rebuilt after the 2019 fire)
   Heights are compressed less than the districts (like Tokyo Tower).
   ===================================================================== */
'use strict';
(function () {
  const mul = CE.mul;
  const T = {};
  T.eiffelTower = function (g, c) {
    const L = c.lod || 0, col = CE.C('#7a6650'), dk = mul(col, 0.8), H = 250, hw = y => 1.6 + 40 * Math.pow(Math.max(0, 1 - y / 262), 2.1);
    const rings = L === 2 ? [0, 50, 100, 170, H] : [0, 18, 36, 50, 70, 100, 130, 170, 210, H];
    const C4 = [[1, 1], [-1, 1], [-1, -1], [1, -1]], corner = (y, sx, sz) => [sx * hw(y), y, sz * hw(y)];
    for (let k = 0; k + 1 < rings.length; k++) { const ya = rings[k], yb = rings[k + 1], w = Math.max(0.7, 3.4 * (1 - ya / 260));
      for (const [sx, sz] of C4) g.beam('metal', corner(ya, sx, sz), corner(yb, sx, sz), w, w, col, null); }
    if (L < 2) { const faces = [[[1, 1], [-1, 1]], [[-1, 1], [-1, -1]], [[-1, -1], [1, -1]], [[1, -1], [1, 1]]];
      for (let k = 1; k + 1 < rings.length; k++) { const ya = rings[k], yb = rings[k + 1], wa = hw(ya), wb = hw(yb), th = Math.max(0.3, 0.9 * (1 - ya / 260));
        for (const [[ax, az], [bx, bz]] of faces) { const P0 = t => [CE.lerp(ax, bx, t) * wa, ya, CE.lerp(az, bz, t) * wa], P1 = t => [CE.lerp(ax, bx, t) * wb, yb, CE.lerp(az, bz, t) * wb];
          g.beam('metal', P0(0), P0(1), th, th, dk, null); g.beam('metal', P0(0), P1(1), th * 0.8, th * 0.8, dk, null); g.beam('metal', P0(1), P1(0), th * 0.8, th * 0.8, dk, null); } }
      /* the arches between the feet */
      for (const [[ax, az], [bx, bz]] of faces) { let prev = null; for (let i = 0; i <= 10; i++) { const t = i / 10, y = 36 * Math.sin(Math.PI * t), w = hw(y) * 0.98, p = [CE.lerp(ax, bx, t) * w, y, CE.lerp(az, bz, t) * w];
        if (prev) g.beam('metal', prev, p, 1.4, 1.4, col, null); prev = p; } } }
    /* the platforms and the top deck */
    for (const [y, t] of [[50, 2.2], [100, 1.8], [H - 6, 1.6]]) { const r = hw(y) + 2.5; g.box('wall', -r, y, -r, r, y + t, r, dk, null, 1); }
    g.cyl('metal', 0, H - 4.4, 0, 2.4, 0.4, 26, 8, col, null, true); /* the mast */
    return { h: H + 22 };
  };
  T.notreDame = function (g, c) {
    const L = c.lod || 0, stone = CE.C('#d9cfbb'), lead = CE.C('#59636b'), dark = CE.C('#2b2f33');
    /* the nave and choir (along x, the west front at -x), the transept */
    g.box('wall', -22, 0, -7, 30, 18, 7, stone, null, 1); g.gable('metal', -22, -7.4, 30, 7.4, 18, 9, true, lead, stone);
    g.box('wall', 2, 0, -14, 10, 17, 14, stone, null, 1); g.gable('metal', 1.6, -14.4, 10.4, 14.4, 17, 8, false, lead, stone);
    g.box('wall', -22, 0, -11, 30, 8, -7, mul(stone, 0.94), null, 1); g.box('wall', -22, 0, 7, 30, 8, 11, mul(stone, 0.94), null, 1); /* the aisles */
    if (L < 2) for (const sz of [-7, 7]) for (let x = -18; x < 28; x += 5) g.box('glass', x, 10, sz - 0.05, x + 2, 16, sz + 0.05, dark, null, 1);
    /* the west front: two square towers with flat tops, the gallery between them and the rose window */
    for (const sz of [-1, 1]) g.box('wall', -30, 0, sz > 0 ? 2 : -12, -22, 34, sz > 0 ? 12 : -2, stone, null, 1);
    g.box('wall', -30, 0, -2, -22, 26, 2, stone, null, 1);
    if (L < 2) { g.box('glass', -30.05, 13.4, -2.6, -29.95, 18.6, 2.6, dark, null, 1); /* the rose window (square here) */
      for (const sz of [-7, 7]) g.box('glass', -30.05, 22, sz - 1, -29.95, 31, sz + 1, dark, null, 1); }
    /* the spire over the crossing */
    g.cyl('metal', 6, 26, 0, 1.6, 0.15, 30, 8, lead, null, true);
    return { h: 56 };
  };
  CE.CITY_ASSETS = CE.CITY_ASSETS || {}; CE.CITY_ASSETS.paris = T;
})();

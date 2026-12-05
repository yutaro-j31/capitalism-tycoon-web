/* =====================================================================
   Seoul-only assets (Phase 7): two landmarks. Original models built from the shared parts; no third-party artwork.
   Registered as CE.CITY_ASSETS.seoul, so no other city inherits it.
     namsanTower  the tower on Namsan: a wooded hill (drawn as green terraces), a slender concrete shaft, the observation pod and the
                  mast (in life about 237 m on a peak of about 262-270 m; docs/PHASE7.md §2)
     gwanghwamun  the main gate of Gyeongbokgung (first built in 1395): a stone base with three arched passages and a wooden two-storey
                  gate house under two tiers of grey tiled hipped roofs
   Heights are compressed like the other landmarks.
   ===================================================================== */
'use strict';
(function () {
  const mul = CE.mul;
  const T = {};
  T.namsanTower = function (g, c) {
    const L = c.lod || 0, green = CE.C('#5f7f4f'), conc = CE.C('#e4e2dc'), glass = CE.C('#34404a'), red = CE.C('#c0392b');
    /* the hill: three green terraces */
    for (const [r, y0, y1] of [[46, 0, 12], [34, 12, 24], [22, 24, 34]]) g.box('wall', -r, y0, -r * 0.85, r, y1, r * 0.85, mul(green, 1 - y0 * 0.004), null, 1);
    /* the shaft, the pod and the mast */
    g.cyl('wall', 0, 34, 0, 4.2, 3.2, 96, L === 2 ? 8 : 16, conc, null, false);
    g.cyl('wall', 0, 130, 0, 3.6, 10, 5, L === 2 ? 8 : 16, conc, null, false);
    g.cyl('glass', 0, 135, 0, 10, 10, 8, L === 2 ? 8 : 16, glass, null, false);
    g.cyl('wall', 0, 143, 0, 10.4, 4, 4, L === 2 ? 8 : 16, conc, null, true);
    for (let i = 0; i < 6; i++) g.cyl('metal', 0, 147 + i * 8, 0, 1.8 - i * 0.25, 1.8 - (i + 1) * 0.25, 8, 8, i % 2 ? conc : red, null, i === 5);
    return { h: 195 };
  };
  T.gwanghwamun = function (g, c) {
    const L = c.lod || 0, stone = CE.C('#b9b2a4'), wood = CE.C('#8b2f2a'), tile = CE.C('#454a4e'), dark = CE.C('#22262a');
    g.box('wall', -22, 0, -8, 22, 9, 8, stone, null, 1); /* the stone base */
    if (L < 2) for (const x of [-11, 0, 11]) g.box('glass', x - 2.4, 0, 7.98, x + 2.4, x === 0 ? 6.4 : 5.6, 8.06, dark, null, 1); /* the three passages */
    g.box('wall', -15, 9, -5, 15, 14, 5, wood, null, 1); /* the gate house, first storey */
    g.hip('metal', -18, -8, 18, 8, 14, 2.2, tile);
    g.box('wall', -12, 16.2, -4, 12, 20, 4, wood, null, 1); /* second storey */
    g.hip('metal', -16, -7, 16, 7, 20, 4.2, tile);
    return { h: 24.2 };
  };
  CE.CITY_ASSETS = CE.CITY_ASSETS || {}; CE.CITY_ASSETS.seoul = T;
})();

/* =====================================================================
   Osaka-only assets (Phase 7): the castle's main tower as a landmark. Original model built from the shared parts; no third-party
   artwork. Registered as CE.CITY_ASSETS.osaka, so no other city inherits it. Osaka's ordinary buildings are the shared Japanese kit.
     osakaCastle  a castle keep on a battered stone base: five diminishing storeys of white plaster under green (copper) hipped roofs,
                  gables on the middle storeys, a gilded ridge on top (the present keep is a 1931 reconstruction; docs/PHASE7.md §2)
   Heights are compressed like the other landmarks.
   ===================================================================== */
'use strict';
(function () {
  const mul = CE.mul;
  const T = {};
  T.osakaCastle = function (g, c, b) {
    const L = c.lod || 0, stone = CE.C('#8f8a80'), white = CE.C('#f2efe8'), roof = CE.C('#5f8f7a'), gold = CE.C('#c9a227'), dark = CE.C('#2b2f33');
    /* the stone base (ishigaki): three stepped courses imitate its batter */
    const base = [[30, 0, 4], [27, 4, 4], [24, 8, 4]];
    for (const [hw, y, h] of base) g.box('wall', -hw, y, -hw * 0.8, hw, y + h, hw * 0.8, mul(stone, 1 - y * 0.01), null, 1);
    /* five storeys, each narrower, each with a hipped roof skirt */
    let y = 12, hw = 18, hd = 14, h = 0;
    for (let k = 0; k < 5; k++) {
      const fh = k === 0 ? 7 : 6;
      g.box('wall', -hw, y, -hd, hw, y + fh, hd, white, null, 1);
      if (L < 2) for (const sz of [-1, 1]) for (let x = -hw + 3; x < hw - 2; x += 4) g.box('glass', x - 0.6, y + 2, sz * hd - (sz > 0 ? 0 : 0.05), x + 0.6, y + 3.6, sz * hd + (sz > 0 ? 0.05 : 0), dark, null, 1);
      g.hip('metal', -hw - 2.4, -hd - 2.4, hw + 2.4, hd + 2.4, y + fh, 2.2, roof); /* the roof skirt */
      if (L < 2 && (k === 1 || k === 2)) for (const sz of [-1, 1]) g.gable('metal', -4, sz * hd - 3, 4, sz * hd + 3, y + fh + 1, 3, false, roof, white); /* gables on the middle storeys */
      y += fh + 1.2; hw *= 0.82; hd *= 0.82;
    }
    g.hip('metal', -hw - 2, -hd - 2, hw + 2, hd + 2, y, 4, roof); /* the top roof */
    h = y + 4;
    if (L < 2) g.box('metal', -hw * 0.9, h - 0.2, -0.5, hw * 0.9, h + 0.6, 0.5, gold, null, 1); /* gilded ridge */
    return { h: h + 0.6 };
  };
  CE.CITY_ASSETS = CE.CITY_ASSETS || {}; CE.CITY_ASSETS.osaka = T;
})();

/* =====================================================================
   Dubai-only assets (Phase 7): two landmarks. Original models built from the shared parts; no third-party artwork.
   Registered as CE.CITY_ASSETS.dubai, so no other city inherits them.
     burjKhalifa    the tallest building (about 828 m): a three-lobed plan that steps back in a spiral as it rises, ending in a long
                    spire (docs/PHASE7.md §2); drawn as three wings round a core, each wing stopping at a different height
     emiratesTowers the two towers on Sheikh Zayed Road: slim triangular-plan towers of silver panels with sloped tops, the office
                    tower taller than the hotel tower
   Heights are compressed more than the districts (the real Burj Khalifa would be several times taller than any other model).
   ===================================================================== */
'use strict';
(function () {
  const mul = CE.mul;
  const T = {};
  T.burjKhalifa = function (g, c) {
    const L = c.lod || 0, steel = CE.C('#c9ced2'), dark = CE.C('#4a5560');
    const H = 300, wings = [[0, 1], [-0.866, -0.5], [0.866, -0.5]];
    /* the core: a slim shaft to the spire base */
    g.box('wall', -6, 0, -6, 6, H, 6, steel, null, 1);
    /* the three wings: each in steps, each stopping lower than the last (the spiral of setbacks) */
    wings.forEach(([ux, uz], i) => { const steps = L === 2 ? 3 : 6; for (let k = 0; k < steps; k++) { const top = H * (0.55 + 0.13 * i) * (k + 1) / steps, y0 = k ? H * (0.55 + 0.13 * i) * k / steps : 0, r = 22 * (1 - 0.7 * k / steps);
      const cx = ux * r / 2, cz = uz * r / 2, hw = 5.5 * (1 - 0.4 * k / steps);
      g.box('wall', cx - hw, y0, cz - hw, cx + hw, top, cz + hw, k % 2 ? steel : mul(steel, 0.95), null, 1); } });
    if (L < 2) for (let y = 10; y < H; y += 16) g.box('glass', -6.05, y, -2, -5.95, y + 6, 2, dark, null, 1);
    g.cyl('metal', 0, H, 0, 3, 0.3, 70, 8, steel, null, true); /* the spire */
    return { h: H + 70 };
  };
  T.emiratesTowers = function (g, c) {
    const L = c.lod || 0, steel = CE.C('#b8bec4'), dark = CE.C('#3b4652');
    for (const [ox, H] of [[-16, 150], [16, 118]]) {
      /* a triangular plan approximated by a square shaft and a narrowing top */
      g.box('wall', ox - 9, 0, -9, ox + 9, H, 9, steel, null, 1);
      for (let k = 0; k < 4; k++) g.box('wall', ox - 9 + k * 2.2, H + k * 5, -9 + k * 2.2, ox + 9 - k * 2.2, H + (k + 1) * 5, 9 - k * 2.2, mul(steel, 1.03), null, 1);
      if (L < 2) for (let y = 6; y < H; y += 8) g.box('glass', ox - 7, y, 9.01, ox + 7, y + 4.5, 9.06, dark, null, 1);
      g.cyl('metal', ox, H + 20, 0, 0.6, 0.1, 14, 6, steel, null, true);
    }
    return { h: 184 };
  };
  CE.CITY_ASSETS = CE.CITY_ASSETS || {}; CE.CITY_ASSETS.dubai = T;
})();

/* =====================================================================
   Regional asset kit: USA (Phase 6A; used by New York). Original models built from the shared parts; no third-party artwork.
   Same LOD contract as the common kit: structure from c.R only (identical in every LOD), per-window detail from c.Rd.
     brownstone  3-5 storey row house: brown sandstone front, raised stoop, cornice, a timber water tank on some roofs
     castiron    5-6 storey loft: tall arched bays with thin columns (SoHo), cornice, a fire escape on the front
     deco        setback skyscraper (1920s-30s): stepped wings, vertical piers, a crown and a spire on the tallest
   ===================================================================== */
'use strict';
(function () {
  const A = CE.ASSETS, T = A.types, V = CE.vary, mul = CE.mul;
  const tone = (c, a, b, k) => V(CE.C(c.S.id === 'A' ? a : c.S.id === 'C' ? b : k), c.R, 0.04);
  /* the timber water tank on a steel stand (屋上の給水塔): a NY roof signature */
  A.waterTower = function (g, c, x, z, y) {
    const wood = CE.C(c.S.id === 'C' ? '#a5764a' : '#7a5636'), steel = mul(c.P.metal, 0.7);
    if (c.lod === 0) for (const [ox, oz] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) g.box('metal', x + ox - 0.12, y, z + oz - 0.12, x + ox + 0.12, y + 2.6, z + oz + 0.12, steel);
    else g.box('metal', x - 1.4, y, z - 1.4, x + 1.4, y + 2.6, z + 1.4, steel, null, 1);
    g.cyl('metal', x, y + 2.6, z, 1.8, 1.8, 3.6, A.segs(c, 12), wood);
    g.cyl('metal', x, y + 6.2, z, 1.95, 0.15, 1.6, A.segs(c, 12), mul(wood, 0.75));
  };
  T.brownstone = function (g, c, b) {
    const R = c.R, P = c.P, stone = tone(c, '#b59a86', '#a0705a', '#6e4a3a'), trim = mul(stone, 1.18), glass = mul(A.col(c, 'glass'), 0.8);
    const w = b.w - 0.6, x0 = -w / 2, x1 = w / 2, d = Math.min(b.d - 5, 15), z1 = b.d / 2 - 3, z0 = z1 - d, n = Math.max(3, Math.min(5, b.floors)), fh = 3.4, base = 1.6;
    g.box('wall', x0, 0, z0, x1, base, z1, mul(stone, 0.85), null, 1);
    const top = A.punched(g, c, x0, x1, z0, z1, base, n, fh, { wall: stone, glass, frame: trim, bay: 2.6, winW: 0.48, winH: 0.62, lit: 0.55, lintel: true });
    g.box('wall', x0 - 0.35, top, z0 - 0.2, x1 + 0.35, top + 0.9, z1 + 0.45, trim, null, 1); /* cornice */
    if (c.lod < 2) { const sx = R() < 0.5 ? x0 + 1.6 : x1 - 1.6; /* stoop: steps up to the parlour floor */
      for (let k = 0; k < 4; k++) g.box('wall', sx - 1, 0, z1 + 2.4 - k * 0.6, sx + 1, base * (k + 1) / 4, z1 + 2.4 - k * 0.6 + 0.6, mul(stone, 0.92), null, 1);
      if (c.lod === 0) for (const s of [-1, 1]) g.beam('metal', [sx + s * 1.05, base + 0.9, z1], [sx + s * 1.05, 0.9, z1 + 2.4], 0.07, 0.07, mul(P.metal, 0.4)); }
    if (R() < 0.35) A.waterTower(g, c, (x0 + x1) / 2, (z0 + z1) / 2, top + 0.9);
    return { h: top + 0.9 };
  };
  T.castiron = function (g, c, b) {
    const R = c.R, P = c.P, paint = tone(c, '#e9e4da', '#d8cdbb', '#8e8a83'), glass = mul(A.col(c, 'glass'), 0.85), dark = mul(paint, 0.7);
    const w = b.w - 0.4, x0 = -w / 2, x1 = w / 2, d = Math.min(b.d - 2, 26), z1 = b.d / 2 - 1, z0 = z1 - d, n = Math.max(4, Math.min(6, b.floors)), fh = 4.2;
    A.shopfront(g, c, x0 + 0.4, x1 - 0.4, z1, 4.4, { glass });
    const top = A.punched(g, c, x0, x1, z0, z1, 4.4, n - 1, fh, { wall: paint, glass, frame: dark, bay: 3, winW: 0.62, winH: 0.72, lit: 0.5, band: true, faces: ['S', 'E', 'W', 'N'] });
    if (c.lod === 0) { const nb = Math.max(2, Math.round(w / 3)); for (let j = 0; j <= nb; j++) { const x = x0 + j * w / nb; g.box('wall', x - 0.16, 4.4, z1, x + 0.16, top, z1 + 0.22, dark, null, 1); } } /* thin cast columns */
    g.box('wall', x0 - 0.4, top, z0, x1 + 0.4, top + 1.1, z1 + 0.5, dark, null, 1);
    if (c.lod < 2) A.fireStair(g, c, (x0 + x1) / 2 + 2, z1, z1 + 1.2, 4.4, n - 1, fh, 1);
    if (R() < 0.45) A.waterTower(g, c, x0 + w * 0.3, z0 + d * 0.35, top + 1.1);
    return { h: top + 1.1 };
  };
  T.deco = function (g, c, b) {
    const R = c.R, P = c.P, stone = tone(c, '#e7dfd0', '#d9c6a5', '#8d8575'), pier = mul(stone, 1.08), glass = mul(A.col(c, 'glass'), 0.75), crown = CE.C(c.S.id === 'C' ? '#e8c46a' : '#c9b48a');
    const w = b.w - 4, d = b.d - 4, total = Math.max(12, b.floors), fh = 3.8, steps = total > 40 ? 4 : total > 24 ? 3 : 2;
    let y = 0, x0 = -w / 2, x1 = w / 2, z0 = -d / 2, z1 = d / 2;
    for (let k = 0; k < steps; k++) {
      const n = k === steps - 1 ? total - Math.round(total * (1 - 1 / steps) ) : Math.round(total / steps);
      y = A.punched(g, c, x0, x1, z0, z1, y, Math.max(2, n), fh, { wall: stone, glass, frame: pier, bay: 2.4, winW: 0.4, winH: 0.7, lit: 0.45, band: false });
      if (c.lod === 0) for (const f of CE.Geo.faces(x0, x1, z0, z1)) for (let u = 1.2; u < f.len - 0.6; u += 4.8) g.boxF('wall', f, u - 0.25, u + 0.25, y - Math.max(2, n) * fh, y, 0, 0.35, pier, null, 1); /* vertical piers */
      const inset = Math.min(x1 - x0, z1 - z0) * 0.14; x0 += inset; x1 -= inset; z0 += inset; z1 -= inset;
      if (x1 - x0 < 6 || z1 - z0 < 6) break;
    }
    g.box('wall', x0, y, z0, x1, y + 4, z1, crown, c.lod < 2 ? mul(crown, 0.35) : null, 1); /* crown, lit at night */
    let h = y + 4;
    if (total > 40) { g.beam('metal', [(x0 + x1) / 2, h, (z0 + z1) / 2], [(x0 + x1) / 2, h + total * 0.55, (z0 + z1) / 2], 1.2, 1.2, mul(P.metal, 1.1)); h += total * 0.55; }
    return { h };
  };
  A.REGIONAL = A.REGIONAL || {}; A.REGIONAL.usa = ['brownstone', 'castiron', 'deco'];
  CE.TYPE_EXTRA = CE.TYPE_EXTRA || {};
  Object.assign(CE.TYPE_EXTRA, {
    brownstone: { min: [6, 12], max: [12, 24], feature: 2.4, name: '褐色砂岩の連棟住宅' },
    castiron: { min: [10, 14], max: [36, 40], feature: 2.8, name: '鋳鉄建築のロフト' },
    deco: { min: [28, 28], feature: 4.0, name: 'アールデコの超高層' },
  });
})();

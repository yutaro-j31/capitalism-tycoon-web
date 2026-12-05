/* =====================================================================
   Regional asset kit: RÍO DE LA PLATA (Phase 7; used by Buenos Aires). Original models built from the shared parts; no third-party
   artwork. Same LOD contract as the common kit: structure from c.R only, drawn in the same order in every LOD (so a building has the
   same shape at every distance), per-window detail from c.Rd.
     casachorizo  the "casa chorizo": a single-storey house on a narrow, deep lot (~8.7 m frontage), its street front a tall parapet
                  wall with two or three tall shuttered openings; behind it a row of rooms along one side of a long side patio
                  (docs/PHASE7.md §2)
     beauxarts    an apartment block in the French academic manner (late 19th / early 20th c.): 6-9 storeys of pale stone or render,
                  a rusticated ground floor, iron balconies on some floors, a cornice and a slate mansard with dormers, a dome on
                  some corner blocks
   The floor counts are drawn from c.R inside the model (the generator's floorsFor() is not changed).
   ===================================================================== */
'use strict';
(function () {
  const A = CE.ASSETS, T = A.types, V = CE.vary, mul = CE.mul;
  const RENDER = ['#e8dcc6', '#e2cfae', '#d9c3a2', '#efe6d4', '#cdb8a0', '#e6c9b4'], SLATE = '#4a5058';

  T.casachorizo = function (g, c, b) {
    const R = c.R, wall = V(CE.C(RENDER[Math.floor(R() * RENDER.length)]), c.R, 0.05), patioLeft = R() < 0.5, nOpen = R() < 0.5 ? 2 : 3, upper = R() < 0.25;
    const w = Math.min(b.w - 0.4, 9.5), x0 = -w / 2, x1 = w / 2, d = Math.min(b.d - 1, 34), z1 = b.d / 2 - 0.3, z0 = z1 - d, h = 4.6;
    const pw = Math.min(3.2, w * 0.36), rx0 = patioLeft ? x0 + pw : x0, rx1 = patioLeft ? x1 : x1 - pw; /* rooms on one side of the patio */
    const glass = mul(A.col(c, 'glass'), 0.7), shut = CE.C(['#2f4a3a', '#3b3f45', '#6b4a2e', '#2d3e55'][Math.floor(R() * 4)]);
    g.box('wall', rx0, 0, z0, rx1, h, z1 - 0.4, mul(wall, 0.96), null, 1); /* the row of rooms */
    g.box('wall', x0, 0, z1 - 0.4, x1, h + 1.2, z1, wall, null, 1); /* the street front: a tall parapet wall */
    g.box('wall', x0 - 0.1, h + 1.0, z1 - 0.5, x1 + 0.1, h + 1.35, z1 + 0.15, mul(wall, 1.08), null, 1); /* its cornice */
    if (upper) g.box('wall', rx0, h, z0 + 2, rx1, h + 3.4, z0 + Math.min(10, d * 0.4), mul(wall, 0.92), null, 1); /* a later upper room at the back */
    /* the patio's side wall on the lot line */
    g.box('wall', patioLeft ? x0 : x1 - 0.25, 0, z0, patioLeft ? x0 + 0.25 : x1, 2.6, z1 - 0.4, mul(wall, 0.9), null, 1);
    if (c.lod === 0) { const f = CE.Geo.faces(x0, x1, z1 - 0.4, z1).find(q => q.id === 'S'), seg = w / nOpen;
      for (let i = 0; i < nOpen; i++) g.rectF('glass', f, i * seg + seg * 0.25, i * seg + seg * 0.75, 0.6, 3.6, 0.05, i === (patioLeft ? 0 : nOpen - 1) ? shut : V(glass, c.Rd, 0.04), c.Rd() < 0.4 ? c.P.lit : null); }
    return { h: h + (upper ? 3.4 : 1.35) };
  };

  T.beauxarts = function (g, c, b) {
    const R = c.R, P = c.P, wall = V(CE.C(RENDER[Math.floor(R() * RENDER.length)]), c.R, 0.04), n = 6 + Math.floor(R() * 4), dome = R() < 0.18 && b.w >= 16, balc = R() < 0.7;
    const w = b.w - 0.6, x0 = -w / 2, x1 = w / 2, d = Math.min(b.d - 2, 24), z1 = b.d / 2 - 0.6, z0 = z1 - d, fh0 = 4.4, fh = 3.3;
    const glass = mul(A.col(c, 'glass'), 0.8), iron = CE.C('#22262a');
    A.shopfront(g, c, x0 + 0.3, x1 - 0.3, z1, fh0, { glass, fascia: false });
    g.box('wall', x0, 0, z0, x1, fh0, z1 - 0.1, mul(wall, 0.9), null, 1); /* rusticated ground floor */
    const top = A.punched(g, c, x0, x1, z0, z1, fh0, n - 2, fh, { wall, glass, frame: mul(wall, 1.06), bay: 2.4, winW: 0.46, winH: 0.68, lit: 0.55, lintel: true, band: true });
    /* iron balconies: a continuous one on the second floor and on the floor under the cornice, single ones between (detail) */
    if (balc) for (const k of [1, n - 3]) { const y = fh0 + (k - 1) * fh; g.box('wall', x0 + 0.2, y, z1, x1 - 0.2, y + 0.18, z1 + 0.8, mul(wall, 0.95), null, 1);
      if (c.lod === 0) g.box('metal', x0 + 0.2, y + 0.18, z1 + 0.74, x1 - 0.2, y + 1.1, z1 + 0.8, iron, null, 1); }
    g.box('wall', x0 - 0.3, top, z0, x1 + 0.3, top + 0.9, z1 + 0.5, mul(wall, 1.1), null, 1); /* cornice */
    /* the mansard: a steep slate storey set back from the cornice, dormers on the street side */
    g.box('metal', x0 + 0.4, top + 0.9, z0 + 0.4, x1 - 0.4, top + 4.2, z1 - 1.2, CE.C(SLATE), null, 1);
    if (c.lod < 2) for (let x = x0 + 1.6; x < x1 - 1.2; x += 2.4) g.box('wall', x - 0.5, top + 1.2, z1 - 1.5, x + 0.5, top + 3.2, z1 - 1.0, mul(wall, 1.05), null, 1);
    let h = top + 4.2;
    if (dome) { const cx = x1 - 4, cz = z1 - 4; g.cyl('wall', cx, h, cz, 3, 3, 3, A.segs(c, 12), mul(wall, 1.04)); g.cyl('metal', cx, h + 3, cz, 3.2, 0.3, 4.5, A.segs(c, 12), CE.C(SLATE)); h += 7.5; }
    return { h };
  };

  A.REGIONAL = A.REGIONAL || {}; A.REGIONAL.latam = ['casachorizo', 'beauxarts'];
  CE.TYPE_EXTRA = CE.TYPE_EXTRA || {};
  Object.assign(CE.TYPE_EXTRA, {
    casachorizo: { min: [6, 12], max: [26, 44], feature: 2.0, name: 'カサ・チョリソ（細長い平屋の住宅）' },
    beauxarts: { min: [10, 14], max: [40, 34], feature: 2.8, name: 'フランス風の古典様式の集合住宅' },
  });
})();

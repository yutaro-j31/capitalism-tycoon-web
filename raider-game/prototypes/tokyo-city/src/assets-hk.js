/* =====================================================================
   Regional asset kit: HONG KONG (Phase 6B). Original models built from the shared parts; no third-party artwork,
   no real shop names or lettering (signs are plain coloured panels).
   Same LOD contract as the common kit: structure from c.R only (identical in every LOD), per-window detail from c.Rd.
     tonglau  唐樓: a 4-7 storey shop-house on a narrow frontage. Shop on the ground floor, flats above with balconies
              projecting over the pavement, projecting blade signs on the front (docs/PHASE6B.md §2)
     pencil   a slender residential tower (30-50 storeys) on a small lot, cruciform plan, a podium of shops
     estate   a large residential block (25-40 storeys) of a housing estate: a cruciform or slab block on an open site
   The floor counts are drawn from c.R inside the model (the generator's floorsFor() is not changed, so Tokyo and New York
   keep their numbers exactly); b.floors only raises the minimum.
   ===================================================================== */
'use strict';
(function () {
  const A = CE.ASSETS, T = A.types, V = CE.vary, mul = CE.mul;
  const tone = (c, a, b, k) => V(CE.C(c.S.id === 'A' ? a : c.S.id === 'C' ? b : k), c.R, 0.05);
  const SIGN = ['#d8402f', '#e0a526', '#2f8f6a', '#2d6fb5', '#b8357a', '#e46c2a']; /* plain panel colours (no lettering) */
  /* a projecting blade sign over the pavement: a coloured panel on a steel arm, lit at night (original shape) */
  const blade = (g, c, x, y0, h, zf, colr) => {
    if (c.lod === 2) return;
    const em = mul(colr, 0.85);
    g.box('wall', x - 0.18, y0, zf, x + 0.18, y0 + h, zf + 2.4, colr, em, 0);
    if (c.lod === 0) g.beam('metal', [x, y0 + h, zf], [x, y0 + h, zf + 2.4], 0.07, 0.07, mul(c.P.metal, 0.6));
  };
  T.tonglau = function (g, c, b) {
    const R = c.R, P = c.P, wall = tone(c, '#e7dccb', '#d9c3a0', '#7d7468'), glass = mul(A.col(c, 'glass'), 0.8), trim = mul(wall, 0.82);
    const w = b.w - 0.4, x0 = -w / 2, x1 = w / 2, d = Math.min(b.d - 2, 18), z1 = b.d / 2 - 1, z0 = z1 - d;
    const n = Math.max(4, Math.min(7, Math.max(b.floors, 4 + Math.floor(R() * 4)))), fh = 3.3, gf = 4.2;
    A.shopfront(g, c, x0 + 0.3, x1 - 0.3, z1, gf - 0.4, { glass });
    g.box('wall', x0, 0, z0, x1, gf, z1 - 0.2, mul(wall, 0.9), null, 1);
    const top = A.balcony(g, c, x0, x1, z0, z1, gf, n - 1, fh, { wall, glass, rail: trim, faces: ['S'], unit: Math.max(3.2, w / Math.max(1, Math.round(w / 4))), depth: 1.4, lit: 0.6, from: 0 });
    g.box('wall', x0 - 0.2, top, z0, x1 + 0.2, top + 0.8, z1 + 0.3, trim, null, 1); /* parapet */
    if (c.lod < 2) { const k = Math.max(1, Math.round(w / 6)); /* blade signs: a few, on alternating floors */
      for (let j = 0; j < k; j++) if (R() < 0.75) { const x = x0 + (j + 0.5) * w / k, y = gf + Math.floor(R() * Math.min(3, n - 1)) * fh; blade(g, c, x, y, fh * (1 + Math.floor(R() * 2)) - 0.4, z1 + 1.6, CE.C(SIGN[Math.floor(R() * SIGN.length)])); } }
    if (c.lod === 0) for (let i = 1; i < n; i++) for (let j = 0; j < Math.max(1, Math.round(w / 4)); j++) if (c.Rd() < 0.5) /* air-conditioners on the facade */
      g.box('metal', x0 + j * 4 + 0.8, gf + (i - 1) * fh + 1.9, z1 + 1.45, x0 + j * 4 + 1.6, gf + (i - 1) * fh + 2.5, z1 + 1.8, V(P.metal, c.Rd, 0.05), null, 1);
    if (R() < 0.5) A.roof(g, c, x0, x1, z0, z1, top + 0.8, { tank: true, ac: 1, frame: wall });
    return { h: top + 0.8 };
  };
  /* cruciform plan (four wings round a core), stacked; used by pencil and estate blocks */
  const cross = (g, c, cx, cz, arm, wing, y0, n, fh, o) => {
    let top = y0;
    for (const [ax, az] of [[1, 0], [0, 1]]) { const hx = ax ? arm : wing / 2, hz = az ? arm : wing / 2;
      top = A.balcony(g, c, cx - hx, cx + hx, cz - hz, cz + hz, y0, n, fh, Object.assign({ faces: ax ? ['E', 'W'] : ['S', 'N'] }, o)); }
    return top;
  };
  T.pencil = function (g, c, b) {
    const R = c.R, wall = tone(c, '#ece8e0', '#e2d6c2', '#8f8c86'), glass = mul(A.col(c, 'glass'), 0.85), rail = mul(wall, 0.92);
    const s = Math.min(b.w, b.d) - 3, n = Math.max(b.floors, 30 + Math.floor(R() * 20)), fh = 2.95, pod = 2;
    g.box('wall', -s / 2, 0, -s / 2, s / 2, pod * 4.2, s / 2, mul(wall, 0.86), null, 1); /* podium (shops) */
    A.shopfront(g, c, -s / 2 + 0.5, s / 2 - 0.5, s / 2, 4, { glass });
    const arm = s * 0.48, wing = s * 0.42, top = cross(g, c, 0, 0, arm, wing, pod * 4.2, n, fh, { wall, glass, rail, unit: 4.2, depth: 0.9, lit: 0.6, from: 0 });
    g.box('wall', -wing / 2, top, -wing / 2, wing / 2, top + 4, wing / 2, mul(wall, 0.9), null, 1); /* lift machine room */
    return { h: top + 4 };
  };
  T.estate = function (g, c, b) {
    const R = c.R, P = c.P, wall = tone(c, '#f0ece2', '#f1dcc0', '#9b978e'), glass = mul(A.col(c, 'glass'), 0.85), rail = mul(wall, 0.9);
    const accent = CE.C(['#5a9bd4', '#7cbf86', '#e0a23a', '#d46a5a'][Math.floor(R() * 4)]);
    const n = Math.max(b.floors, 25 + Math.floor(R() * 16)), fh = 2.9, slab = b.w > b.d * 1.6 || b.d > b.w * 1.6;
    let top;
    if (slab) { const long = b.w >= b.d, L = (long ? b.w : b.d) - 8, D = Math.min(12, (long ? b.d : b.w) - 8);
      const x0 = long ? -L / 2 : -D / 2, x1 = -x0, z0 = long ? -D / 2 : -L / 2, z1 = -z0;
      top = A.balcony(g, c, x0, x1, z0, z1, 0, n, fh, { wall, glass, rail, faces: long ? ['S', 'N'] : ['E', 'W'], unit: 4.5, depth: 1.0, lit: 0.6, from: 1 });
      if (c.lod < 2) g.box('wall', x0 - 0.1, top - fh * 2, z0 - 0.1, x0 + 2.2, top + 1.2, z1 + 0.1, accent, null, 1); /* coloured end wall stripe */
    } else { const s = Math.min(b.w, b.d) - 8;
      top = cross(g, c, 0, 0, s * 0.5, s * 0.34, 0, n, fh, { wall, glass, rail, unit: 4.5, depth: 1.0, lit: 0.6, from: 1 });
      if (c.lod < 2) g.box('wall', -s * 0.17 - 0.1, top - fh * 2, -s * 0.17 - 0.1, s * 0.17 + 0.1, top + 1.2, s * 0.17 + 0.1, accent, null, 1); }
    if (c.lod === 0) g.box('metal', -2, 0, -2, 2, 3.2, 2, mul(P.metal, 0.8), null, 1); /* lobby / covered entrance */
    return { h: top + 1.2 };
  };
  A.REGIONAL = A.REGIONAL || {}; A.REGIONAL.hk = ['tonglau', 'pencil', 'estate'];
  CE.TYPE_EXTRA = CE.TYPE_EXTRA || {};
  Object.assign(CE.TYPE_EXTRA, {
    tonglau: { min: [5, 10], max: [18, 26], feature: 2.6, name: '唐樓（店舗併用住宅）' },
    pencil: { min: [16, 16], max: [32, 32], feature: 3.0, name: '細長い高層住宅' },
    estate: { min: [36, 36], feature: 3.2, name: '住宅団地の住棟' },
  });
})();

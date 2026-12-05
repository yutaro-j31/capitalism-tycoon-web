/* =====================================================================
   Regional asset kit: FRANCE (Phase 7; used by Paris). Original models built from the shared parts; no third-party artwork.
   Same LOD contract as the common kit: structure from c.R only, drawn in the same order in every LOD; per-window detail from c.Rd;
   small parts at near / mid LOD only.
     haussmann  a Second Empire apartment block (the 1853-1870 renovation and after): pale limestone, a shop or a tall ground floor,
                five floors with continuous iron balconies on the "noble" floor and the top floor, one cornice line, a steep slate
                mansard roof with dormers and chimney stacks (docs/PHASE7.md §2: sources differ on which floor carries which balcony;
                only the pattern is used)
     parisold   an older, narrower town house (the Marais, the Latin Quarter): four or five storeys of rendered wall, plain windows
                with shutters, a pitched roof and a chimney
   ===================================================================== */
'use strict';
(function () {
  const A = CE.ASSETS, T = A.types, V = CE.vary, mul = CE.mul;
  const STONE = ['#e8dcc4', '#efe5d0', '#e2d4b8', '#ebe0c9', '#ddd0b6'], SLATE = ['#5d6670', '#6a737c', '#555d66'];
  const RENDER = ['#e6d8c0', '#d9c8ac', '#efe4d2', '#d4c4a8', '#e2cfb4', '#c9b79c'], IRON = '#2c2f33';

  T.haussmann = function (g, c, b) {
    const R = c.R, wall = V(CE.C(STONE[Math.floor(R() * STONE.length)]), c.R, 0.03), slate = CE.C(SLATE[Math.floor(R() * SLATE.length)]);
    const glass = mul(A.col(c, 'glass'), 0.85), iron = CE.C(IRON), trim = mul(wall, 1.06), n = R() < 0.6 ? 5 : 4, fh = 3.2, shop = R() < 0.6;
    const w = b.w - 0.2, x0 = -w / 2, x1 = w / 2, d = Math.min(b.d - 0.8, 16), z1 = b.d / 2 - 0.2, z0 = z1 - d;
    const y0 = A.punched(g, c, x0, x1, z0, z1, 0, 1, 4.2, shop ? { wall: mul(wall, 0.92), glass, frame: trim, bay: 3, winW: 0.8, winH: 0.72, lit: 0.85, kind: 'ribbon' }
      : { wall: mul(wall, 0.95), glass, frame: trim, bay: 2.4, winW: 0.5, winH: 0.66, lit: 0.6 });
    const top = A.punched(g, c, x0, x1, z0, z1, y0, n, fh, { wall, glass, frame: trim, bay: 1.7, winW: 0.5, winH: 0.72, lit: 0.55, lintel: true });
    if (c.lod < 2) for (const k of [1, n]) { /* the continuous balconies: the noble floor and the top floor */
      const y = y0 + (k - 1) * fh; g.box('wall', x0, y - 0.1, z1, x1, y + 0.08, z1 + 0.7, trim, null, 1); g.box('metal', x0, y + 0.08, z1 + 0.62, x1, y + 1.0, z1 + 0.7, iron, null, 1); }
    g.box('wall', x0 - 0.15, top, z0, x1 + 0.15, top + 0.45, z1 + 0.4, trim, null, 1); /* the cornice */
    /* the mansard: a steep slate storey set back, then a low top slope */
    const mh = 3.0, inset = 1.0;
    g.box('metal', x0 + 0.2, top + 0.45, z0 + inset, x1 - 0.2, top + 0.45 + mh, z1 - inset, slate, null, 1);
    g.hip('metal', x0 + 0.2, z0 + inset, x1 - 0.2, z1 - inset, top + 0.45 + mh, 1.2, mul(slate, 0.92));
    if (c.lod < 2) { const k = Math.max(1, Math.floor(w / 3.4)); for (let u = 0; u < k; u++) { const cx = x0 + (u + 0.5) * w / k; /* dormers */
      g.box('wall', cx - 0.55, top + 0.7, z1 - inset - 0.05, cx + 0.55, top + 2.4, z1 - inset + 0.35, trim, null, 1); }
      for (const sx of [x0 + 0.8, x1 - 1.6]) g.box('wall', sx, top + 0.45 + mh, z0 + d * 0.45, sx + 0.8, top + mh + 2.2, z0 + d * 0.45 + 1.6, mul(wall, 0.85), null, 1); } /* chimney stacks */
    return { h: top + 0.45 + mh + 1.2 };
  };

  T.parisold = function (g, c, b) {
    const R = c.R, wall = V(CE.C(RENDER[Math.floor(R() * RENDER.length)]), c.R, 0.04), n = R() < 0.5 ? 4 : 3, fh = 3.0;
    const glass = mul(A.col(c, 'glass'), 0.8), trim = mul(wall, 1.08), roofC = CE.C(R() < 0.6 ? '#5f6872' : '#8a5a45'), shut = CE.C(R() < 0.5 ? '#5d6b5a' : '#6f6a62');
    const w = Math.min(b.w - 0.2, 10), x0 = -w / 2, x1 = w / 2, d = Math.min(b.d - 0.8, 12), z1 = b.d / 2 - 0.2, z0 = z1 - d;
    const y0 = A.punched(g, c, x0, x1, z0, z1, 0, 1, 3.6, { wall: mul(wall, 0.9), glass, frame: trim, bay: 2.6, winW: 0.7, winH: 0.7, lit: 0.75, kind: 'ribbon' });
    const top = A.punched(g, c, x0, x1, z0, z1, y0, n, fh, { wall, glass, frame: trim, bay: 1.6, winW: 0.42, winH: 0.66, lit: 0.5 });
    if (c.lod < 2) { const k = Math.max(1, Math.round(w / 1.6)); for (let u = 0; u < k; u++) { const cx = x0 + (u + 0.5) * w / k; /* shutters on the first floor */
      g.box('wall', cx - 0.62, y0 + 0.6, z1, cx - 0.42, y0 + 2.4, z1 + 0.06, shut, null, 1); g.box('wall', cx + 0.42, y0 + 0.6, z1, cx + 0.62, y0 + 2.4, z1 + 0.06, shut, null, 1); } }
    const rh = Math.min(3.6, d * 0.3);
    g.gable('metal', x0 - 0.2, z0 - 0.2, x1 + 0.2, z1 + 0.2, top, rh, true, roofC, wall);
    if (c.lod < 2) g.box('wall', x1 - 1.4, top, z0 + d * 0.4, x1 - 0.6, top + rh + 1.4, z0 + d * 0.4 + 1.2, mul(wall, 0.85), null, 1); /* chimney */
    return { h: top + rh };
  };

  A.REGIONAL = A.REGIONAL || {}; A.REGIONAL.fr = ['haussmann', 'parisold'];
  CE.TYPE_EXTRA = CE.TYPE_EXTRA || {};
  Object.assign(CE.TYPE_EXTRA, {
    haussmann: { min: [12, 12], max: [40, 28], feature: 2.6, name: 'オスマン様式の集合住宅（パリ）' },
    parisold: { min: [6, 10], max: [14, 18], feature: 2.2, name: '古い町家（マレ・カルチェ・ラタン）' },
  });
})();

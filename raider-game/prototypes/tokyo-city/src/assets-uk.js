/* =====================================================================
   Regional asset kit: UK (Phase 6C; used by London). Original models built from the shared parts; no third-party artwork.
   Same LOD contract as the common kit: structure from c.R only, drawn in the same order in every LOD (so a building has
   the same shape at every distance), per-window detail from c.Rd.
     victorian a row of Victorian terraced houses: 2-3 storeys of brick, 5-7 m frontage each, a bay window at the front, a slate roof
               along the street, chimney stacks on the party walls, a low front wall (docs/PHASE6C.md §2)
     georgian  Georgian / Regency town house: 4-5 storeys, stucco ground floor (or all stucco), tall sash windows,
               a parapet hiding the roof, black railings at the front
     slimtower a modern office tower on a small plot (the common tower model, 24-40 storeys)
     mansion   Victorian / Edwardian mansion block: 5-7 storeys of red brick with stone bands, projecting bays,
               a gabled roofline with dormers
   The floor counts are drawn from c.R inside the model (the generator's floorsFor() is not changed, so the other cities
   keep their numbers exactly); b.floors only raises the minimum where a model allows it.
   ===================================================================== */
'use strict';
(function () {
  const A = CE.ASSETS, T = A.types, V = CE.vary, mul = CE.mul;
  const tone = (c, a, b, k) => V(CE.C(c.S.id === 'A' ? a : c.S.id === 'C' ? b : k), c.R, 0.05);
  const BRICK = ['#9a5a43', '#a8674b', '#8b4f3c', '#b07a55', '#7f5a48'], SLATE = '#4f555c';
  /* chimney stack on a party wall: brick column with pots (structure: drawn at every LOD) */
  const chimney = (g, c, x, z0, z1, y, brick) => { g.box('wall', x - 0.45, y, z0, x + 0.45, y + 1.6, z1, brick, null, 1);
    if (c.lod === 0) for (let z = z0 + 0.35; z < z1 - 0.2; z += 0.7) g.cyl('metal', x, y + 1.6, z, 0.16, 0.14, 0.45, 6, CE.C('#a5583c')); };
  /* black railings along a front line (detail only) */
  const railings = (g, c, x0, x1, z, h) => { if (c.lod !== 0) return; const k = CE.C('#1e2124');
    g.box('metal', x0, h - 0.06, z - 0.04, x1, h, z + 0.04, k, null, 1);
    for (let x = x0; x <= x1; x += 0.5) g.box('metal', x - 0.025, 0, z - 0.025, x + 0.025, h, z + 0.025, k, null, 1); };

  T.victorian = function (g, c, b) { /* a short run of identical terraced houses (one builder's row) across the lot's frontage */
    const R = c.R, P = c.P, brick = V(CE.C(BRICK[Math.floor(R() * BRICK.length)]), c.R, 0.04), stucco = tone(c, '#efe8da', '#e9dcc0', '#8f8a80');
    const n = R() < 0.35 ? 3 : 2, bayUp = R() < 0.5, painted = R() < 0.25, walled = R() < 0.7; /* structure decisions first (same draws at every LOD) */
    const wall = painted ? stucco : brick, trim = mul(stucco, 0.98), glass = mul(A.col(c, 'glass'), 0.8), roofC = CE.C(SLATE);
    const w = b.w - 0.2, x0 = -w / 2, x1 = w / 2, d = Math.min(b.d - 3, 11), z1 = b.d / 2 - 2.2, z0 = z1 - d, fh = 3.1, rh = Math.min(3.2, d * 0.3);
    const k = Math.max(1, Math.round(w / 6)), uw = w / k; /* houses of 5-7 m frontage */
    const top = A.punched(g, c, x0, x1, z0, z1, 0, n, fh, { wall, glass, frame: trim, bay: uw / 2, winW: 0.42, winH: 0.66, lit: 0.55, lintel: true });
    g.gable('metal', x0 - 0.1, z0 - 0.3, x1 + 0.1, z1 + 0.3, top, rh, true, roofC, mul(wall, 0.95)); /* one slate roof along the row */
    for (let u = 0; u < k; u++) { const ux0 = x0 + u * uw;
      /* bay window: a three-sided projection on the ground floor (and the first floor on some), a little roof over it */
      const bw = Math.min(uw * 0.55, 3.4), bx = ux0 + 0.5 + bw / 2, bh = fh * (bayUp ? 2 : 1);
      if (c.lod < 2) g.box('wall', bx - bw / 2, 0, z1, bx + bw / 2, bh, z1 + 0.9, mul(trim, painted ? 1 : 0.96), null, 1); /* small parts: near and mid LOD only (no R draws) */
      if (c.lod === 0) for (let i = 0; i < (bayUp ? 2 : 1); i++) g.rectF('glass', CE.Geo.faces(bx - bw / 2, bx + bw / 2, z1, z1 + 0.9).find(f => f.id === 'S'), 0.3, bw - 0.3, i * fh + 0.9, i * fh + fh - 0.5, 0.04, V(glass, c.Rd, 0.04), c.Rd() < 0.5 ? CE.mul(P.lit, 1) : null);
      if (c.lod < 2) g.box('wall', bx - bw / 2 - 0.1, bh, z1 - 0.1, bx + bw / 2 + 0.1, bh + 0.35, z1 + 1.05, roofC, null, 1);
      /* chimney stack on each party wall; the door beside the bay */
      if (c.lod < 2) chimney(g, c, ux0 + 0.45, (z0 + z1) / 2 - 1.2, (z0 + z1) / 2 + 1.2, top + rh * 0.6, brick);
      if (c.lod === 0) g.box('wall', ux0 + uw - 1.4, 0, z1 - 0.05, ux0 + uw - 0.5, 2.3, z1 + 0.05, CE.C(['#1f3b5a', '#6b1f24', '#1e4a32', '#222'][Math.floor(c.Rd() * 4)]), null, 1); }
    /* front gardens: a low wall (or railings) on the pavement line */
    if (c.lod < 2 && walled) g.box('wall', x0, 0, b.d / 2 - 0.35, x1, 0.8, b.d / 2, mul(brick, 0.9), null, 1);
    else railings(g, c, x0, x1, b.d / 2 - 0.2, 1.0);
    return { h: top + rh };
  };

  T.georgian = function (g, c, b) { /* a terrace of town houses: one, two or three houses across the lot's frontage */
    const R = c.R, brick = V(CE.C(BRICK[Math.floor(R() * BRICK.length)]), c.R, 0.04), stucco = tone(c, '#f2ede3', '#efe2c8', '#9a958b');
    const n = Math.max(4, Math.min(5, 4 + Math.floor(R() * 2))), allStucco = R() < 0.4, mansard = R() < 0.45;
    const glass = mul(A.col(c, 'glass'), 0.78), wall = allStucco ? stucco : brick, fh0 = 3.8, fh = 3.3;
    const w = b.w - 0.2, x0 = -w / 2, x1 = w / 2, d = Math.min(b.d - 3, 14), z1 = b.d / 2 - 2.4, z0 = z1 - d;
    const k = Math.max(1, Math.round(w / 8)), uw = w / k;
    /* rusticated stucco ground floor, then the upper floors (tall first-floor windows) */
    A.punched(g, c, x0, x1, z0, z1, 0, 1, fh0, { wall: stucco, glass, frame: mul(stucco, 0.95), bay: 2.6, winW: 0.42, winH: 0.62, lit: 0.5 });
    const top = A.punched(g, c, x0, x1, z0, z1, fh0, n - 1, fh, { wall, glass, frame: stucco, bay: 2.6, winW: 0.4, winH: 0.7, lit: 0.5, lintel: true, band: true });
    g.box('wall', x0 - 0.15, top, z0, x1 + 0.15, top + 1.0, z1 + 0.25, stucco, null, 1); /* parapet with a cornice */
    if (mansard) { g.box('metal', x0 + 0.2, top + 1.0, z0 + 0.8, x1 - 0.2, top + 3.2, z1 - 1.2, CE.C(SLATE), null, 1);
      if (c.lod === 0) for (let x = x0 + 1.6; x < x1 - 1; x += 2.6) g.box('wall', x - 0.5, top + 1.2, z1 - 1.3, x + 0.5, top + 2.6, z1 - 0.9, stucco, null, 1); }
    for (let u = 0; u < k; u++) { const ux0 = x0 + u * uw, cx = ux0 + uw / 2;
      if (c.lod < 2) chimney(g, c, ux0 + 0.45, z0 + 1, z0 + 3, top + 1.0, brick);
      if (c.lod < 2) g.box('wall', cx - 1, fh0, z1, cx + 1, fh0 + 0.25, z1 + 1.3, stucco, null, 1); } /* porch / balcony over each door */
    railings(g, c, x0, x1, b.d / 2 - 0.3, 1.1); /* railings round the basement area */
    return { h: top + (mansard ? 3.2 : 1.0) };
  };

  T.mansion = function (g, c, b) {
    const R = c.R, P = c.P, brick = V(CE.C(['#9c4a37', '#a6533b', '#8e4434'][Math.floor(R() * 3)]), c.R, 0.04), stone = tone(c, '#ece3d1', '#e3d2b0', '#958d7e');
    const n = 5 + Math.floor(R() * 3), nb = Math.max(2, Math.round((b.w - 6) / 12)), glass = mul(A.col(c, 'glass'), 0.8), fh = 3.3;
    const w = b.w - 2, x0 = -w / 2, x1 = w / 2, d = Math.min(b.d - 4, 18), z1 = b.d / 2 - 2, z0 = z1 - d;
    A.shopfront(g, c, x0 + 0.5, x1 - 0.5, z1, 4, { glass, fascia: false });
    g.box('wall', x0, 0, z0, x1, 4, z1 - 0.1, mul(stone, 0.92), null, 1);
    const top = A.punched(g, c, x0, x1, z0, z1, 4, n - 1, fh, { wall: brick, glass, frame: stone, bay: 2.4, winW: 0.44, winH: 0.64, lit: 0.55, lintel: true, band: true });
    /* projecting bays up the front, each with a gable over it; dormers between */
    for (let k = 0; k < nb; k++) { const cx = x0 + (k + 0.5) * w / nb, hw = Math.min(2.4, w / nb / 2 - 0.6);
      g.box('wall', cx - hw, 4, z1, cx + hw, top, z1 + 1.0, mul(brick, 1.04), null, 1);
      if (c.lod === 0) for (let i = 0; i < n - 1; i++) g.box('wall', cx - hw - 0.05, 4 + i * fh + 0.05, z1 - 0.05, cx + hw + 0.05, 4 + i * fh + 0.3, z1 + 1.05, stone, null, 3);
      g.gable('wall', cx - hw - 0.2, z1 - 1.2, cx + hw + 0.2, z1 + 1.1, top, 2.6, false, brick, stone); }
    g.box('wall', x0 - 0.2, top, z0, x1 + 0.2, top + 0.6, z1 + 0.3, stone, null, 1);
    g.gable('metal', x0, z0, x1, z1 - 1.0, top + 0.6, Math.min(4, d * 0.25), true, CE.C(SLATE), brick);
    for (const x of [x0 + 0.5, x1 - 0.5]) chimney(g, c, x, z0 + 2, z0 + 4.5, top + 0.6 + Math.min(4, d * 0.25) * 0.5, brick);
    return { h: top + 0.6 + Math.min(4, d * 0.25) };
  };

  /* a modern office tower on a small medieval plot (the City's cluster): the common tower model, 24-40 storeys, on a footprint
     the common 'tower' type (30 m minimum) would not take */
  T.slimtower = function (g, c, b) { const n = Math.max(b.floors, 24 + Math.floor(c.R() * 17)); return T.tower(g, c, Object.assign({}, b, { floors: n })); };

  A.REGIONAL = A.REGIONAL || {}; A.REGIONAL.uk = ['victorian', 'georgian', 'mansion', 'slimtower']; /* new names only: the common kit already has a 'terrace' (Tokyo / NY) */
  CE.TYPE_EXTRA = CE.TYPE_EXTRA || {};
  Object.assign(CE.TYPE_EXTRA, {
    victorian: { min: [5, 10], max: [30, 34], feature: 2.2, name: 'ヴィクトリア朝の連棟住宅' },
    georgian: { min: [6, 12], max: [32, 34], feature: 2.6, name: 'ジョージアン様式のタウンハウス' },
    mansion: { min: [20, 18], max: [70, 40], feature: 3.0, name: 'レンガ造りの集合住宅（マンション・ブロック）' },
    slimtower: { min: [22, 22], feature: 3.6, name: 'シティの超高層オフィス' },
  });
})();

/* =====================================================================
   Common architectural asset kit (any city), LOD-aware.
   LOD 0 (near): full geometry — mullions, spandrels, sills, entrances,
                 roof plant, signs, balconies, railings.
   LOD 1 (mid):  the same volumes and silhouette with textured facades,
                 main roof features, canopies, big signs.
   LOD 2 (far):  textured volumes and roofs only.
   Structure (sizes, colours, variants) comes from c.R and is identical in
   every LOD; per-window detail comes from c.Rd, so LODs never change shape.
   Local frame: lot centred at the origin, the street front faces +z.
   ===================================================================== */
'use strict';
CE.ASSETS = {};
(function () {
  const A = CE.ASSETS, Geo = CE.Geo;
  const V = CE.vary, mul = CE.mul;
  const col = (c, k) => { const v = c.P[k]; return Array.isArray(v[0]) ? V(CE.pick(c.R, v), c.R, 0.035) : v; };
  A.col = col;
  const lit = (c, k) => mul(c.P.lit, (k || 1) * (0.75 + c.Rd() * 0.5));
  A.lit = lit;
  const segs = (c, n) => c.lod === 0 ? n : c.lod === 1 ? Math.max(8, Math.round(n * 0.6)) : Math.max(6, Math.round(n * 0.4));
  A.segs = segs;
  const gslot = (c, o) => o && o.mirror && c.S.id !== 'C' ? 'glassM' : 'glass';

  /* ---------- textured volume (LOD 1/2) ---------- */
  A.tbox = function (g, c, x0, x1, z0, z1, y0, y1, o) {
    const fh = o.fh || 4, em = [(c.seed % 97) / 7, (c.seed % 89) / 5, o.lit == null ? 0.4 : o.lit], slot = 'f', kd = CE.FACADE_INDEX[o.kind] || 0;
    for (const f of Geo.faces(x0, x1, z0, z1)) {
      const nb = Math.max(1, Math.round(f.len / (o.bay || 3))), v1 = (y1 - y0) / fh;
      g.quadT(slot, [f.P(0, y0, 0), f.P(f.len, y0, 0), f.P(f.len, y1, 0), f.P(0, y1, 0)], f.n, o.wall, [[0, 0], [nb, 0], [nb, v1], [0, v1]], o.glass, em, kd);
    }
    if (o.roof !== null) g.flat('wall', x0, z0, x1, z1, y1, o.roof || mul(o.wall, 0.92));
  };
  A.tcyl = function (g, c, cx, cz, r, y0, y1, o) {
    const n = segs(c, 24), fh = o.fh || 4, em = [(c.seed % 97) / 7, (c.seed % 89) / 5, o.lit == null ? 0.4 : o.lit], slot = 'f', kd = CE.FACADE_INDEX[o.kind] || 0, arc = 2 * Math.PI * r / n, nb = Math.max(1, arc / (o.bay || 3)), v1 = (y1 - y0) / fh;
    for (let i = 0; i < n; i++) {
      const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2, am = (a0 + a1) / 2;
      g.quadT(slot, [[cx + Math.cos(a0) * r, y0, cz + Math.sin(a0) * r], [cx + Math.cos(a1) * r, y0, cz + Math.sin(a1) * r], [cx + Math.cos(a1) * r, y1, cz + Math.sin(a1) * r], [cx + Math.cos(a0) * r, y1, cz + Math.sin(a0) * r]], [Math.cos(am), 0, Math.sin(am)], o.wall, [[i * nb, 0], [(i + 1) * nb, 0], [(i + 1) * nb, v1], [i * nb, v1]], o.glass, em, kd);
    }
    if (o.roof !== null) g.cyl('wall', cx, y1 - 0.01, cz, r, r, 0.02, n, o.roof || mul(o.wall, 0.92));
  };

  /* ---------- facade systems ---------- */
  /* glass curtain wall: recessed glazing, spandrel band per floor, mullions on a real bay grid, corner columns */
  A.curtain = function (g, c, x0, x1, z0, z1, y0, n, fh, o) {
    const D = c.S.detail, top = y0 + n * fh;
    if (c.lod > 0) { A.tbox(g, c, x0, x1, z0, z1, y0, top, { kind: 'curtain', wall: o.frame, glass: o.glass, fh, bay: o.bay, lit: o.lit, roof: null }); g.box('wall', x0 - 0.15, top, z0 - 0.15, x1 + 0.15, top + 0.6, z1 + 0.15, o.roof || o.frame, null, 1); return top + 0.6; }
    const F = Geo.faces(x0, x1, z0, z1), Rd = c.Rd, gs = gslot(c, o);
    for (let i = 0; i < n; i++) {
      const y = y0 + i * fh;
      for (const f of F) { /* glazing in office-width groups so each lights on its own at night */
        const ng = Math.max(1, Math.round((f.len - 0.8) / 6)), gw = (f.len - 0.8) / ng;
        for (let k = 0; k < ng; k++) g.rectF(gs, f, 0.4 + k * gw, 0.4 + (k + 1) * gw, y, y + fh, -0.3, V(o.glass, Rd, 0.03), Rd() < o.lit ? lit(c) : null);
      }
      if (i % D.bandEvery === 0) g.box('wall', x0 - 0.04, y, z0 - 0.04, x1 + 0.04, y + fh * o.band, z1 + 0.04, o.frame, null, 3);
    }
    const step = o.bay * D.mullStep;
    for (const f of F) for (let u = step; u < f.len - step * 0.5; u += step) g.boxF('wall', f, u - 0.1, u + 0.1, y0, top, -0.32, o.fin || 0.18, o.frame, null, 3);
    for (const [cx, cz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) g.box('wall', cx - 0.45, y0, cz - 0.45, cx + 0.45, top, cz + 0.45, o.frame, null, 1);
    g.box('wall', x0 - 0.15, top, z0 - 0.15, x1 + 0.15, top + 0.6, z1 + 0.15, o.roof || o.frame, null, 1);
    return top + 0.6;
  };
  /* round or elliptical glass tower: ring of glazing per floor, floor bands, vertical fins */
  A.curtainCyl = function (g, c, cx, cz, r, y0, n, fh, o) {
    const top = y0 + n * fh;
    if (c.lod > 0) { A.tcyl(g, c, cx, cz, r, y0, top, { kind: 'curtain', wall: o.frame, glass: o.glass, fh, bay: o.bay, lit: o.lit }); return top; }
    const N = 28, Rd = c.Rd, gs = gslot(c, o);
    for (let i = 0; i < n; i++) {
      const y = y0 + i * fh;
      for (let k = 0; k < N; k++) { const a0 = k / N * Math.PI * 2, a1 = (k + 1) / N * Math.PI * 2, am = (a0 + a1) / 2, rr = r - 0.25;
        g.quad(gs, [cx + Math.cos(a0) * rr, y, cz + Math.sin(a0) * rr], [cx + Math.cos(a1) * rr, y, cz + Math.sin(a1) * rr], [cx + Math.cos(a1) * rr, y + fh, cz + Math.sin(a1) * rr], [cx + Math.cos(a0) * rr, y + fh, cz + Math.sin(a0) * rr], [Math.cos(am), 0, Math.sin(am)], V(o.glass, Rd, 0.03), Rd() < o.lit ? lit(c) : null); }
      if (i % c.S.detail.bandEvery === 0) g.cyl('wall', cx, y, cz, r + 0.05, r + 0.05, fh * o.band, N, o.frame, null, false);
    }
    for (let k = 0; k < N; k += c.S.detail.mullStep) { const a = k / N * Math.PI * 2; g.beam('wall', [cx + Math.cos(a) * (r + 0.05), y0, cz + Math.sin(a) * (r + 0.05)], [cx + Math.cos(a) * (r + 0.05), top, cz + Math.sin(a) * (r + 0.05)], 0.25, 0.35, o.frame); }
    g.cyl('wall', cx, top - 0.01, cz, r, r, 0.02, N, o.roof || o.frame);
    return top;
  };
  /* solid wall with punched windows sized to the floor height */
  A.punched = function (g, c, x0, x1, z0, z1, y0, n, fh, o) {
    const D = c.S.detail, top = y0 + n * fh;
    if (c.lod > 0) { A.tbox(g, c, x0, x1, z0, z1, y0, top, { kind: o.kind || 'punched', wall: o.wall, glass: o.glass, fh, bay: o.bay, lit: o.lit }); if (o.band && c.lod === 1) for (let i = 2; i < n; i += 2) g.box('wall', x0 - 0.08, y0 + i * fh - 0.18, z0 - 0.08, x1 + 0.08, y0 + i * fh + 0.08, z1 + 0.08, o.frame, null, 3); return top; }
    const F = Geo.faces(x0, x1, z0, z1), Rd = c.Rd;
    g.box('wall', x0, y0, z0, x1, top, z1, o.wall, null, 1);
    const sills = D.sills && o.sill !== false && n <= 12;
    for (const f of F) {
      if (o.faces && !o.faces.includes(f.id)) continue;
      const nb = Math.max(1, Math.round(f.len / o.bay)), bw = f.len / nb, front = f.id === 'S';
      for (let i = 0; i < n; i++) {
        const y = y0 + i * fh, wy0 = y + fh * (o.sillH || 0.3), wy1 = Math.min(y + fh - 0.35, wy0 + fh * o.winH);
        for (let j = 0; j < nb; j++) {
          const u0 = j * bw + bw * (1 - o.winW) / 2, u1 = u0 + bw * o.winW;
          g.rectF('glass', f, u0, u1, wy0, wy1, 0.04, V(o.glass, Rd, 0.04), Rd() < o.lit ? lit(c) : null);
          if (sills && (front || n <= 6)) g.boxF('wall', f, u0 - 0.12, u1 + 0.12, wy0 - 0.16, wy0, 0, 0.2, o.frame, null, 1);
          if (o.lintel && sills && front) g.boxF('wall', f, u0 - 0.12, u1 + 0.12, wy1, wy1 + 0.25, 0, 0.12, o.frame, null, 1);
        }
      }
    }
    if (o.band) for (let i = 1; i < n; i += D.bandEvery) g.box('wall', x0 - 0.08, y0 + i * fh - 0.18, z0 - 0.08, x1 + 0.08, y0 + i * fh + 0.08, z1 + 0.08, o.frame, null, 3);
    return top;
  };
  /* horizontal ribbon windows with sun-shade ledges */
  A.ribbon = function (g, c, x0, x1, z0, z1, y0, n, fh, o) {
    const D = c.S.detail, top = y0 + n * fh;
    if (c.lod > 0) { A.tbox(g, c, x0, x1, z0, z1, y0, top, { kind: 'ribbon', wall: o.wall, glass: o.glass, fh, bay: o.bay, lit: o.lit }); return top; }
    const F = Geo.faces(x0, x1, z0, z1), Rd = c.Rd;
    g.box('wall', x0, y0, z0, x1, top, z1, o.wall, null, 1);
    for (let i = 0; i < n; i++) {
      const y = y0 + i * fh;
      for (const f of F) {
        const ng = Math.max(1, Math.round(f.len / 6)), gw = (f.len - 1.4) / ng;
        for (let k = 0; k < ng; k++) g.rectF('glass', f, 0.7 + k * gw, 0.7 + (k + 1) * gw, y + fh * 0.3, y + fh * 0.84, 0.04, V(o.glass, Rd, 0.04), Rd() < o.lit ? lit(c) : null);
        if (D.mullStep === 1) g.boxF('wall', f, 0.5, f.len - 0.5, y + fh * 0.84, y + fh * 0.84 + 0.14, 0, 0.55, o.frame, null, 1);
      }
    }
    if (D.mullStep === 1) for (const f of F) for (let u = o.bay; u < f.len - 0.5; u += o.bay) g.boxF('wall', f, u - 0.05, u + 0.05, y0, top, 0, 0.08, o.frame, null, 3);
    return top;
  };
  /* stone/metal grid: deep vertical fins and floor ledges around glazing (government, hotels) */
  A.grid = function (g, c, x0, x1, z0, z1, y0, n, fh, o) {
    const D = c.S.detail, top = y0 + n * fh;
    if (c.lod > 0) { A.tbox(g, c, x0, x1, z0, z1, y0, top, { kind: 'grid', wall: o.frame, glass: o.glass, fh, bay: o.bay, lit: o.lit, roof: o.wall }); return top; }
    const F = Geo.faces(x0, x1, z0, z1), Rd = c.Rd;
    g.box('wall', x0, y0, z0, x1, top, z1, o.wall, null, 1);
    for (const f of F) {
      const nb = Math.max(1, Math.round(f.len / o.bay)), bw = f.len / nb;
      for (let i = 0; i < n; i++) { const y = y0 + i * fh; for (let j = 0; j < nb; j++) g.rectF('glass', f, j * bw + 0.35, (j + 1) * bw - 0.35, y + 0.35, y + fh - 0.25, 0.04, V(o.glass, Rd, 0.04), Rd() < o.lit ? lit(c) : null); }
      const fs = D.mullStep === 1 ? 1 : 2;
      for (let j = 0; j <= nb; j += fs) g.boxF('wall', f, Math.max(0, j * bw - 0.22), Math.min(f.len, j * bw + 0.22), y0, top, 0, o.fin || 0.45, o.frame, null, 3);
    }
    for (let i = 1; i < n; i += D.bandEvery) g.box('wall', x0 - 0.2, y0 + i * fh - 0.2, z0 - 0.2, x1 + 0.2, y0 + i * fh + 0.05, z1 + 0.2, o.frame, null, 3);
    return top;
  };
  /* residential: balconies with railings and party walls on the chosen faces, small windows elsewhere */
  A.balcony = function (g, c, x0, x1, z0, z1, y0, n, fh, o) {
    const D = c.S.detail, top = y0 + n * fh, dep = o.depth || 1.5;
    if (c.lod > 0) {
      A.tbox(g, c, x0, x1, z0, z1, y0, top, { kind: 'balcony', wall: o.wall, glass: o.glass, fh, bay: (o.unit || 6) / 2, lit: o.lit });
      if (c.lod === 1) for (const f of Geo.faces(x0, x1, z0, z1)) if (o.faces.includes(f.id)) g.boxF('wall', f, 0.15, f.len - 0.15, y0 + (o.from || 0) * fh, top - fh + 1.15, 0, dep * 0.7, mul(o.rail || o.wall, 0.97), null, 1);
      return top;
    }
    const F = Geo.faces(x0, x1, z0, z1), Rd = c.Rd;
    g.box('wall', x0, y0, z0, x1, top, z1, o.wall, null, 1);
    for (const f of F) {
      const bal = o.faces.includes(f.id), uw = o.unit || 6, nu = Math.max(1, Math.round(f.len / uw)), bw = f.len / nu;
      for (let i = o.from || 0; i < n; i++) {
        const y = y0 + i * fh;
        for (let j = 0; j < nu; j++) {
          const L = Rd() < o.lit ? lit(c) : null;
          if (bal) g.rectF('glass', f, j * bw + bw * 0.12, j * bw + bw * 0.88, y + 0.15, y + fh * 0.8, 0.03, V(o.glass, Rd, 0.04), L);
          else if (bw > 2.5) g.rectF('glass', f, j * bw + bw * 0.35, j * bw + bw * 0.65, y + fh * 0.35, y + fh * 0.75, 0.03, V(o.glass, Rd, 0.04), L);
        }
        if (bal) {
          g.boxF('wall', f, 0.15, f.len - 0.15, y - 0.05, y + 0.2, 0, dep, o.slab || o.wall, null, 1);
          g.boxF(o.railGlass ? 'glass' : 'wall', f, 0.15, f.len - 0.15, y + 0.2, y + 1.15, dep - 0.1, dep, o.rail, null, 1);
          if (D.mullStep === 1) for (let j = 1; j < nu; j++) g.boxF('wall', f, j * bw - 0.08, j * bw + 0.08, y + 0.2, y + fh - 0.2, 0, dep, o.wall, null, 1);
        }
      }
    }
    return top;
  };
  /* brick with white stone banding (historic red-brick buildings) */
  A.brick = function (g, c, x0, x1, z0, z1, y0, n, fh, o) {
    if (c.lod > 0) { const top = A.punched(g, c, x0, x1, z0, z1, y0, n, fh, Object.assign({}, o, { kind: 'brick' })); if (c.lod === 1) for (let i = 0; i <= n; i++) g.box('wall', x0 - 0.12, y0 + i * fh - 0.35, z0 - 0.12, x1 + 0.12, y0 + i * fh + 0.05, z1 + 0.12, o.trim, null, 3); return top; }
    const top = A.punched(g, c, x0, x1, z0, z1, y0, n, fh, Object.assign({}, o, { band: false, lintel: true }));
    for (let i = 0; i <= n; i++) g.box('wall', x0 - 0.12, y0 + i * fh - 0.35, z0 - 0.12, x1 + 0.12, y0 + i * fh + 0.05, z1 + 0.12, o.trim, null, 3);
    return top;
  };

  /* ---------- roof kit ---------- */
  A.roof = function (g, c, x0, x1, z0, z1, y, o) {
    o = o || {}; const r1 = c.R(), r2 = c.R(), r3 = c.R(), r4 = c.R(); /* always the same draws, whatever the LOD */
    const D = c.S.detail, Rd = c.Rd, w = x1 - x0, d = z1 - z0, metal = c.P.metal, frame = o.frame || c.P.frame, L0 = c.lod === 0;
    if (o.parapet !== false && L0) {
      const t = 0.3, h = 1.1;
      g.box('wall', x0, y, z0, x1, y + h, z0 + t, frame, null, 1); g.box('wall', x0, y, z1 - t, x1, y + h, z1, frame, null, 1);
      g.box('wall', x0, y, z0 + t, x0 + t, y + h, z1 - t, frame, null, 1); g.box('wall', x1 - t, y, z0 + t, x1, y + h, z1 - t, frame, null, 1);
    }
    if (o.parapet !== false && c.lod === 1) g.box('wall', x0, y, z0, x1, y + 0.9, z1, frame, null, 3); /* mid LOD: the parapet as one band */
    let mx = 0, mz = 0;
    if (o.mech) { const mw = w * o.mech, md = d * o.mech; mx = (x0 + x1) / 2 + (r1 - 0.5) * (w - mw) * 0.5; mz = (z0 + z1) / 2 + (r2 - 0.5) * (d - md) * 0.5;
      g.box('wall', mx - mw / 2, y, mz - md / 2, mx + mw / 2, y + 4.2, mz + md / 2, mul(c.P.roof, 0.95 + r3 * 0.1), null, 1);
      if (L0 && D.mullStep === 1) for (const f of Geo.faces(mx - mw / 2, mx + mw / 2, mz - md / 2, mz + md / 2)) for (let u = 0.6; u < f.len - 0.3; u += 0.6) g.boxF('wall', f, u - 0.06, u + 0.06, y + 0.4, y + 3.9, 0, 0.12, frame, null, 3);
    }
    if (L0) {
      const nAc = Math.floor((o.ac || 0) * D.roofKit);
      for (let i = 0; i < nAc; i++) {
        const ax = x0 + 2 + Rd() * (w - 4), az = z0 + 2 + Rd() * (d - 4);
        if (o.mech && Math.abs(ax - mx) < w * o.mech / 2 + 1.5 && Math.abs(az - mz) < d * o.mech / 2 + 1.5) continue;
        g.box('metal', ax - 0.7, y, az - 0.5, ax + 0.7, y + 1.0, az + 0.5, V(metal, Rd, 0.06), null, 1);
        g.flat('wall', ax - 0.4, az - 0.35, ax + 0.4, az + 0.35, y + 1.02, mul(metal, 0.45));
      }
      if (o.cool && D.roofKit >= 1) { const cx = x0 + w * 0.22, cz = z1 - d * 0.25; g.cyl('metal', cx, y, cz, 1.7, 1.4, 3.2, 10, mul(metal, 0.95 + r4 * 0.1)); g.cyl('metal', cx, y + 3.2, cz, 1.4, 1.4, 0.4, 10, mul(metal, 0.5)); }
    }
    if (o.tank) { const tx = x0 + w * 0.75, tz = z0 + d * 0.3; if (L0) for (const [ox, oz] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) g.box('metal', tx + ox - 0.1, y, tz + oz - 0.1, tx + ox + 0.1, y + 2, tz + oz + 0.1, metal); g.cyl('metal', tx, y + 2, tz, 1.4, 1.4, 2.2, segs(c, 12), mul(metal, 0.96 + r4 * 0.08)); }
    if (c.lod === 2) return; /* far LOD keeps the roof silhouette (plant room, water tank) and nothing smaller */
    if (o.antenna) { const ax = x0 + w * 0.3, az = z0 + d * 0.3; g.beam('metal', [ax, y, az], [ax, y + o.antenna, az], 0.4, 0.4, metal); g.boxc('wall', ax, y + o.antenna, az, 0.6, 0.6, 0.6, CE.C('#a01010'), CE.C('#ff3020')); }
    if (o.heli) { /* emergency helipad: dark pad, white edge and H (tall buildings in Tokyo carry one) */
      const s = Math.min(w, d) * 0.62, hx = (x0 + x1) / 2, hz = (z0 + z1) / 2, yy = y + 0.04, wh = c.P.mark;
      g.flat('wall', hx - s / 2, hz - s / 2, hx + s / 2, hz + s / 2, yy, mul(c.P.asphalt, 0.95));
      const e = 0.35; g.flat('wall', hx - s / 2 + 0.6, hz - s / 2 + 0.6, hx + s / 2 - 0.6, hz - s / 2 + 0.6 + e, yy + 0.01, wh); g.flat('wall', hx - s / 2 + 0.6, hz + s / 2 - 0.6 - e, hx + s / 2 - 0.6, hz + s / 2 - 0.6, yy + 0.01, wh);
      g.flat('wall', hx - s / 2 + 0.6, hz - s / 2 + 0.6, hx - s / 2 + 0.6 + e, hz + s / 2 - 0.6, yy + 0.01, wh); g.flat('wall', hx + s / 2 - 0.6 - e, hz - s / 2 + 0.6, hx + s / 2 - 0.6, hz + s / 2 - 0.6, yy + 0.01, wh);
      const hs = s * 0.32, q = Math.abs(g.m.elements[0]) < 0.5; /* keep the H upright in world space whatever the building's rotation */
      if (!q) { g.flat('wall', hx - hs / 2, hz - hs / 2, hx - hs / 2 + hs * 0.18, hz + hs / 2, yy + 0.02, wh); g.flat('wall', hx + hs / 2 - hs * 0.18, hz - hs / 2, hx + hs / 2, hz + hs / 2, yy + 0.02, wh); g.flat('wall', hx - hs / 2, hz - hs * 0.09, hx + hs / 2, hz + hs * 0.09, yy + 0.02, wh); }
      else { g.flat('wall', hx - hs / 2, hz - hs / 2, hx + hs / 2, hz - hs / 2 + hs * 0.18, yy + 0.02, wh); g.flat('wall', hx - hs / 2, hz + hs / 2 - hs * 0.18, hx + hs / 2, hz + hs / 2, yy + 0.02, wh); g.flat('wall', hx - hs * 0.09, hz - hs / 2, hx + hs * 0.09, hz + hs / 2, yy + 0.02, wh); }
    }
    if (o.garden) { const gw = w * 0.5, gd = d * 0.4, gx = (x0 + x1) / 2; g.flat('green', gx - gw / 2, z0 + 1.5, gx + gw / 2, z0 + 1.5 + gd, y + 0.05, mul(c.P.grass, 0.95 + r3 * 0.1)); for (let i = 0; i < 4; i++) c.tree(gx - gw / 2 + 2 + Rd() * (gw - 4), y + 0.05, z0 + 2.5 + Rd() * (gd - 2), 0.45 + Rd() * 0.2); }
  };

  /* ---------- street-level parts ---------- */
  A.canopy = function (g, c, x0, x1, y, depth, zFront, colr) { if (c.lod === 2) return; g.box('metal', x0, y, zFront, x1, y + 0.35, zFront + depth, colr || c.P.metal, null, 0); };
  A.shopfront = function (g, c, x0, x1, zf, h, o) { /* glazed shop front, lit at night; mullions every 2 m */
    if (c.lod === 2) return; const gl = V(o && o.glass || CE.mul(c.P.glass[0] || c.P.glass, 0.8), c.Rd, 0.05);
    g.quad('glass', [x0, 0.25, zf + 0.05], [x1, 0.25, zf + 0.05], [x1, h, zf + 0.05], [x0, h, zf + 0.05], [0, 0, 1], gl, mul(c.P.lit, 1.3));
    if (c.lod === 0) for (let x = x0 + 2; x < x1 - 0.5; x += 2) g.box('wall', x - 0.06, 0.25, zf, x + 0.06, h, zf + 0.12, c.P.frameDark, null, 1);
    if (x1 - x0 > 4 && (!o || o.fascia !== false)) { /* fascia sign over the shop front (lit at night) and a recessed entrance */
      const sg = c.P.sign, sc = sg[((c.seed >>> 3) + Math.round(Math.abs(x0) * 7)) % sg.length], fy = Math.min(h - 0.1, 3.2); /* colour from the seed, not an RNG: identical in every LOD */
      g.box('wall', x0 + 0.2, fy, zf + 0.06, x1 - 0.2, fy + 0.75, zf + 0.32, sc, mul(CE.mix(sc, [1, 1, 1], 0.3), 0.8), 0);
      if (c.lod === 0) { const ex = (x0 + x1) / 2 + (((c.seed >>> 5) % 100) / 100 - 0.5) * (x1 - x0) * 0.4; g.quad('wall', [ex - 0.9, 0.25, zf + 0.08], [ex + 0.9, 0.25, zf + 0.08], [ex + 0.9, 2.5, zf + 0.08], [ex - 0.9, 2.5, zf + 0.08], [0, 0, 1], mul(c.P.frameDark, 0.6), mul(c.P.lit, 0.5)); g.box('wall', ex - 1.2, 0.15, zf + 0.08, ex + 1.2, 0.25, zf + 1.1, mul(c.P.walk || c.P.frame, 0.95), null, 1); }
    }
  };
  A.awning = function (g, c, x0, x1, y, zf, depth, colr) { if (c.lod === 2) return; const d = depth || 1.4; g.quad('wall', [x0, y, zf], [x1, y, zf], [x1, y - 0.7, zf + d], [x0, y - 0.7, zf + d], [0, 0.9, 0.44], colr); if (c.lod === 0) g.quad('wall', [x0, y - 0.7, zf + d], [x1, y - 0.7, zf + d], [x1, y - 1.0, zf + d], [x0, y - 1.0, zf + d], [0, 0, 1], CE.mul(colr, 0.85)); };
  /* vertical blade sign perpendicular to the facade with stacked "characters" (Japanese signs read top to bottom) */
  A.blade = function (g, c, x, y0, h, zf, colr, chars) {
    const show = c.R() <= c.S.detail.signs; if (!show || c.lod === 2) return;
    const em = CE.mul(colr, 0.9), wc = CE.mix(colr, [1, 1, 1], 0.85);
    g.box('wall', x - 0.25, y0, zf, x + 0.25, y0 + h, zf + 1.3, colr, em, 0);
    const n = chars || Math.max(2, Math.floor(h / 1.6));
    if (c.lod === 0 && c.S.detail.mullStep === 1) for (let k = 0; k < n; k++) { const yy = y0 + h * (k + 0.2) / n; g.box('wall', x - 0.27, yy, zf + 0.3, x + 0.27, yy + h / n * 0.55, zf + 1.0, wc, CE.mul(wc, 1.1), 0); }
  };
  A.billboard = function (g, c, x0, x1, y, zc, colr) {
    const show = c.R() <= c.S.detail.signs; if (!show || c.lod === 2) return;
    const h = Math.min(6, (x1 - x0) * 0.35), m = c.P.metal;
    if (c.lod === 0) for (let x = x0 + 1; x <= x1 - 1; x += Math.max(2, (x1 - x0 - 2) / 3)) g.beam('metal', [x, y, zc + 0.6], [x, y + 1.2 + h, zc + 0.6], 0.25, 0.25, m);
    g.box('wall', x0, y + 1.2, zc, x1, y + 1.2 + h, zc + 0.35, colr, CE.mul(colr, 0.8), 0);
    g.box('wall', x0 + (x1 - x0) * 0.08, y + 1.2 + h * 0.25, zc - 0.05, x0 + (x1 - x0) * 0.62, y + 1.2 + h * 0.55, zc + 0.4, CE.mix(colr, [1, 1, 1], 0.8), CE.mix(colr, [1, 1, 1], 0.9), 0);
  };
  A.flagpoles = function (g, c, x, zf, n) { if (c.lod > 0) return; const m = c.P.metal; for (let i = 0; i < n; i++) { const xx = x + (i - (n - 1) / 2) * 2.4; g.beam('metal', [xx, 0, zf], [xx, 11, zf], 0.16, 0.16, m); g.box('wall', xx + 0.1, 8.8, zf - 0.03, xx + 2.0, 10.4, zf + 0.03, CE.pick(c.Rd, c.P.sign), null, 0); } };
  /* zig-zag exterior emergency stair (非常階段) on a side wall */
  A.fireStair = function (g, c, x, z0, z1, y0, n, fh, out) {
    if (c.lod === 2) return; const rail = c.P.metal, w = 1.4, sx = x + out * w;
    if (c.lod === 1) { g.box('metal', Math.min(x, sx), y0, z0, Math.max(x, sx), y0 + n * fh, z1, mul(rail, 0.85), null, 1); return; }
    for (let i = 0; i < n; i++) { const y = y0 + i * fh; g.box('metal', Math.min(x, sx), y + fh - 0.1, z0, Math.max(x, sx), y + fh + 0.05, z1, rail, null, 0); g.beam('metal', [x + out * w * 0.5, y + 0.1, i % 2 ? z0 + 0.3 : z1 - 0.3], [x + out * w * 0.5, y + fh, i % 2 ? z1 - 0.3 : z0 + 0.3], 0.9, 0.12, mul(rail, 0.85)); g.box('metal', out > 0 ? sx - 0.05 : sx, y + fh, z0, out > 0 ? sx : sx + 0.05, y + fh + 1.1, z1, mul(rail, 0.8), null, 0); }
  };

  /* =====================================================================
     Building types. Each returns { h } ; b = { w, d, floors, ... }
     ===================================================================== */
  const T = A.types = {};

  /* 超高層オフィス — setback glass tower with lobby colonnade, crown and helipad */
  T.tower = function (g, c, b) {
    const R = c.R, P = c.P, glass = col(c, 'glass'), frame = V(P.frame, R, 0.06), stone = col(c, 'stone'), mirror = R() < 0.35;
    const tw = Math.max(16, Math.min(b.w - 8, b.w * (0.62 + R() * 0.16))), td = Math.max(16, Math.min(b.d - 10, b.d * (0.62 + R() * 0.14))), oz = -Math.min(4, (b.d - td) / 2 - 2);
    const x0 = -tw / 2, x1 = tw / 2, z0 = oz - td / 2, z1 = oz + td / 2, lob = 7.5;
    g.box('wall', x0 - 1.2, 0, z0 - 1.2, x1 + 1.2, 0.5, z1 + 1.2, stone, null, 1);
    if (c.lod < 2) { for (const f of Geo.faces(x0 + 1.4, x1 - 1.4, z0 + 1.4, z1 - 1.4)) g.rectF('glass', f, 0, f.len, 0.5, lob, 0, glass, mul(P.lit, 1.2));
      for (const f of Geo.faces(x0, x1, z0, z1)) for (let u = 0; u <= f.len + 0.01; u += f.len / Math.max(2, Math.round(f.len / 6))) g.boxF('wall', f, Math.max(0, u - 0.45), Math.min(f.len, u + 0.45), 0.5, lob, -0.9, 0, stone, null, 1); }
    else g.box('wall', x0 + 1.4, 0.5, z0 + 1.4, x1 - 1.4, lob, z1 - 1.4, mul(glass, 0.8), null, 1);
    g.box('wall', x0 - 0.3, lob, z0 - 0.3, x1 + 0.3, lob + 1.2, z1 + 0.3, stone, null, 1);
    A.canopy(g, c, -6, 6, 4.8, 4.5, z1, P.metal);
    const n = b.floors, variant = b.variant != null ? b.variant : Math.floor(R() * 3), cuts = variant === 0 ? [0.55, 0.82] : variant === 1 ? [0.7] : [];
    let y = lob + 1.2, done = 0, lx0 = x0, lx1 = x1, lz0 = z0, lz1 = z1;
    const o = { glass, frame, bay: 3, lit: 0.42, band: 0.2, roof: stone, mirror };
    for (const cut of cuts.concat([1])) {
      const m = Math.round(n * cut) - done; if (m <= 0) continue;
      y = A.curtain(g, c, lx0, lx1, lz0, lz1, y, m, 4, o); done += m;
      if (cut < 1) { /* planted terrace at the setback */
        const ins = Math.min(lx1 - lx0, lz1 - lz0) * 0.09;
        g.flat('green', lx0 + 0.5, lz0 + 0.5, lx1 - 0.5, lz1 - 0.5, y + 0.02, CE.vary(P.grass, R, 0.06));
        for (let i = 0; i < 5; i++) c.tree(lx0 + 1 + c.Rd() * (lx1 - lx0 - 2), y, lz1 - 1 - c.Rd() * ins, 0.5 + c.Rd() * 0.2);
        lx0 += ins; lx1 -= ins; lz0 += ins; lz1 -= ins;
      }
    }
    const ch = 7; g.box('wall', lx0 + 0.8, y, lz0 + 0.8, lx1 - 0.8, y + ch, lz1 - 0.8, V(P.roof, R, 0.04), null, 1);
    if (c.lod === 0 && c.S.detail.mullStep === 1) for (const f of Geo.faces(lx0 + 0.8, lx1 - 0.8, lz0 + 0.8, lz1 - 0.8)) for (let u = 0.8; u < f.len; u += 0.8) g.boxF('wall', f, u - 0.08, u + 0.08, y, y + ch, 0, 0.18, frame, null, 3);
    A.roof(g, c, lx0 + 0.8, lx1 - 0.8, lz0 + 0.8, lz1 - 0.8, y + ch, { parapet: false, heli: y > 110, ac: 0, antenna: R() < 0.4 ? 10 : 0 });
    return { h: y + ch };
  };

  /* 曲面ガラスビル — elliptical glass tower on a stone podium, tapering crown */
  T.curved = function (g, c, b) {
    const R = c.R, P = c.P, glass = col(c, 'glass'), frame = V(P.frame, R, 0.05), stone = col(c, 'stone'), mirror = R() < 0.5;
    const r = Math.min(b.w, b.d) * 0.36, cz = -b.d * 0.06;
    const y = A.grid(g, c, -b.w / 2 + 2, b.w / 2 - 2, -b.d / 2 + 2, b.d / 2 - 2, 0, 3, 5, { wall: stone, glass, frame: mul(stone, 0.85), bay: 4, lit: 0.7 });
    A.shopfront(g, c, -b.w / 2 + 3, b.w / 2 - 3, b.d / 2 - 1.95, 4.6, { glass });
    g.flat('green', -b.w / 2 + 2.5, -b.d / 2 + 2.5, b.w / 2 - 2.5, b.d / 2 - 2.5, y + 0.03, CE.vary(P.grass, R, 0.05));
    g.push(); g.translate(0, 0, cz); g.m.multiply(new THREE.Matrix4().makeScale(1, 1, 0.78));
    const top = A.curtainCyl(g, c, 0, 0, r, y, b.floors, 4, { glass, frame, bay: 3, lit: 0.45, band: 0.22, mirror });
    g.lathe('wall', 0, 0, [[r, top], [r * 0.82, top + 5], [r * 0.45, top + 8]], segs(c, 24), V(P.roof, R, 0.04));
    g.pop();
    for (let i = 0; i < 4; i++) c.tree(-b.w / 2 + 4 + c.Rd() * (b.w - 8), y, b.d / 2 - 4, 0.5);
    return { h: top + 8 };
  };

  /* ツインタワー — two towers of unequal height on a shared podium with a sky bridge */
  T.twin = function (g, c, b) {
    const R = c.R, P = c.P, glass = col(c, 'glass'), frame = V(P.frame, R, 0.05), stone = col(c, 'stone'), alongX = b.w >= b.d, mirror = R() < 0.4;
    const y = A.grid(g, c, -b.w / 2 + 2, b.w / 2 - 2, -b.d / 2 + 3, b.d / 2 - 2, 0, 4, 4.8, { wall: stone, glass, frame: mul(stone, 0.85), bay: 4, lit: 0.6 });
    A.canopy(g, c, -7, 7, 5, 4, b.d / 2 - 2, P.metal);
    const s = Math.min(alongX ? b.w * 0.36 : b.w - 10, alongX ? b.d - 12 : b.d * 0.36, 30), gap = (alongX ? b.w : b.d) * 0.18 + s / 2;
    const o = { glass, frame, bay: 3, lit: 0.45, band: 0.2, roof: stone, mirror }, n1 = b.floors, n2 = Math.round(b.floors * 0.82), tops = [];
    [[-1, n1], [1, n2]].forEach(([sg, n]) => { const cx = alongX ? sg * gap : 0, cz = alongX ? -1 : sg * gap; const t = A.curtain(g, c, cx - s / 2, cx + s / 2, cz - s / 2, cz + s / 2, y, n, 4, o); g.box('wall', cx - s / 2 + 1, t, cz - s / 2 + 1, cx + s / 2 - 1, t + 5, cz + s / 2 - 1, V(P.roof, R, 0.04), null, 1); A.roof(g, c, cx - s / 2 + 1, cx + s / 2 - 1, cz - s / 2 + 1, cz + s / 2 - 1, t + 5, { parapet: false, heli: t > 100 }); tops.push(t); });
    const by = y + Math.round(n2 * 0.6) * 4;
    if (alongX) g.box('glass', -gap + s / 2, by, -4.5, gap - s / 2, by + 7, 2.5, mul(glass, 0.9), mul(P.lit, 0.8), 0); else g.box('glass', -4, by, -gap + s / 2, 4, by + 7, gap - s / 2, mul(glass, 0.9), mul(P.lit, 0.8), 0);
    return { h: Math.max(...tops) + 5 };
  };

  /* 大企業本社 — stone podium with atrium, glass tower, illuminated corporate crown */
  T.hq = function (g, c, b) {
    const R = c.R, P = c.P, stone = col(c, 'stone'), glass = col(c, 'glass'), frame = V(P.frame, R, 0.05), mirror = R() < 0.3;
    const pw = b.w - 6, pd = b.d - 8, pz = -1, podF = 4, x0 = -pw / 2, x1 = pw / 2, z0 = pz - pd / 2, z1 = pz + pd / 2;
    let y = A.grid(g, c, x0, x1, z0, z1, 0, podF, 4.6, { wall: stone, glass, frame: V(stone, R, 0.04), bay: 3.5, lit: 0.6, fin: 0.6 });
    A.canopy(g, c, -9, 9, 5.2, 5, z1, P.metal);
    if (c.lod < 2) g.quad('glass', [-7, 0.2, z1 + 0.06], [7, 0.2, z1 + 0.06], [7, 4.6, z1 + 0.06], [-7, 4.6, z1 + 0.06], [0, 0, 1], CE.mul(glass, 0.7), mul(P.lit, 1.4));
    g.box('wall', x0 - 0.4, y, z0 - 0.4, x1 + 0.4, y + 0.8, z1 + 0.4, frame, null, 1); y += 0.8;
    g.flat('green', x0 + 1, z0 + 1, x1 - 1, z1 - 1, y + 0.02, CE.vary(P.grass, R, 0.05));
    const tw = Math.min(pw * 0.62, 40), td = Math.min(pd * 0.62, 34), tz = pz - pd * 0.1;
    const top = A.curtain(g, c, -tw / 2, tw / 2, tz - td / 2, tz + td / 2, y, b.floors, 4.1, { glass, frame, bay: 3, lit: 0.55, band: 0.22, roof: stone, mirror });
    const signC = b.owned ? CE.C('#d4a63a') : CE.pick(R, P.sign), cz1 = tz + td / 2;
    g.box('wall', -tw / 2 + 1, top, tz - td / 2 + 1, tw / 2 - 1, top + 8, tz + td / 2 - 1, V(P.roof, R, 0.04), null, 1);
    g.box('wall', -tw * 0.3, top + 2.4, cz1 - 1.1, tw * 0.3, top + 5.6, cz1 - 0.6, signC, CE.mul(signC, 1.2), 0);
    A.roof(g, c, -tw / 2 + 1, tw / 2 - 1, tz - td / 2 + 1, tz + td / 2 - 1, top + 8, { parapet: false, heli: top > 100, antenna: 12 });
    for (let i = 0; i < 6; i++) c.tree(x0 + 3 + c.Rd() * (pw - 6), y, z0 + 2 + c.Rd() * 4, 0.5);
    return { h: top + 8 };
  };

  /* 中層オフィス — ribbon, punched or glass; varied setback from the street; ground-floor shop */
  T.office = function (g, c, b) {
    const R = c.R, P = c.P, wall = col(c, 'walls'), glass = col(c, 'glass'), frame = V(P.frame, R, 0.05);
    const sb = R() * 3, w = b.w - 2, d = b.d - 3 - sb, z0 = -b.d / 2 + 1.5, z1 = z0 + d, x0 = -w / 2, x1 = w / 2;
    g.box('wall', x0, 0, z0, x1, 0.4, z1, CE.mul(wall, 0.85), null, 1);
    g.box('wall', x0 + 0.6, 0.4, z0 + 0.6, x1 - 0.6, 5, z1 - 0.6, CE.mul(wall, 0.9), null, 1);
    A.shopfront(g, c, x0 + 1, x1 - 1, z1 - 0.6, 4.4, { glass });
    const v = b.variant != null ? b.variant : Math.floor(R() * 3);
    let top;
    if (v === 0) top = A.ribbon(g, c, x0, x1, z0, z1, 5, b.floors - 1, 3.9, { wall, glass, frame, bay: 3.2, lit: 0.45 });
    else if (v === 1) top = A.punched(g, c, x0, x1, z0, z1, 5, b.floors - 1, 3.9, { wall, glass, frame, bay: 2.8, winW: 0.62, winH: 0.5, lit: 0.4, band: true });
    else top = A.curtain(g, c, x0, x1, z0, z1, 5, b.floors - 1, 3.9, { glass, frame, bay: 2.4, lit: 0.45, band: 0.28, roof: wall });
    g.box('wall', x0, 4.6, z0, x1, 5, z1, frame, null, 3);
    A.roof(g, c, x0, x1, z0, z1, top, { mech: 0.3, ac: 6, cool: R() < 0.5, antenna: R() < 0.25 ? 6 : 0, frame: wall });
    if (b.corner || R() < 0.35) A.blade(g, c, x1 - 1.2, 6, Math.min(14, b.floors * 2.5), z1, CE.pick(R, P.sign));
    if (sb > 1.5) for (let x = x0 + 2; x < x1 - 1; x += 4) c.tree(x, 0, z1 + sb * 0.6, 0.4);
    return { h: top + 1.1 };
  };

  /* テラス付きオフィス — floors step back toward the street, each terrace planted */
  T.terrace = function (g, c, b) {
    const R = c.R, P = c.P, wall = col(c, 'walls'), glass = col(c, 'glass'), frame = V(P.frame, R, 0.05);
    const w = b.w - 3, x0 = -w / 2, x1 = w / 2, zb = -b.d / 2 + 2; let zf = b.d / 2 - 2, y = 0; const steps = Math.max(3, Math.min(5, Math.floor(b.floors / 3)));
    A.shopfront(g, c, x0 + 1, x1 - 1, zf, 4.4, { glass });
    for (let k = 0; k < steps; k++) {
      const n = k === 0 ? 3 : Math.max(2, Math.round((b.floors - 3) / (steps - 1)));
      y = A.curtain(g, c, x0 + k * 0.6, x1 - k * 0.6, zb, zf, y, n, 4, { glass, frame, bay: 3, lit: 0.45, band: 0.25, roof: wall });
      if (k < steps - 1) { const nz = zf - Math.min(4.5, (zf - zb) * 0.14); g.flat('green', x0 + k * 0.6 + 0.5, nz, x1 - k * 0.6 - 0.5, zf - 0.4, y + 0.03, CE.vary(P.grass, R, 0.05)); if (c.lod < 2) g.box('glass', x0 + k * 0.6, y, zf - 0.15, x1 - k * 0.6, y + 1.1, zf, mul(glass, 1.2), null, 1); for (let i = 0; i < 3; i++) c.tree(x0 + 2 + c.Rd() * (w - 4), y, (nz + zf) / 2, 0.45); zf = nz; }
    }
    A.roof(g, c, x0 + 2, x1 - 2, zb, zf, y, { mech: 0.3, ac: 5, frame: wall });
    return { h: y + 4 };
  };

  /* L・コの字・ロの字 — wings around a planted courtyard (office or housing) */
  T.court = function (g, c, b) {
    const R = c.R, P = c.P, res = b.res != null ? b.res : R() < 0.5, wall = col(c, res ? 'walls' : 'stone'), glass = col(c, 'glass'), frame = V(P.frame, R, 0.05), shape = b.shape || CE.pick(R, ['L', 'U', 'O']);
    const x0 = -b.w / 2 + 1.5, x1 = b.w / 2 - 1.5, z0 = -b.d / 2 + 1.5, z1 = b.d / 2 - 1.5, t = Math.min(14, Math.min(b.w, b.d) * 0.32), n = res ? Math.max(4, b.floors) : b.floors, fh = res ? 3 : 3.9;
    const o = { wall, glass, frame, bay: 3, winW: 0.5, winH: 0.55, lit: 0.45, band: true };
    const wings = [[x0, x1, z1 - t, z1]]; /* street wing */
    if (shape !== 'L') wings.push([x0, x0 + t, z0, z1 - t], [x1 - t, x1, z0, z1 - t]); else wings.push([x0, x0 + t, z0, z1 - t]);
    if (shape === 'O') wings.push([x0 + t, x1 - t, z0, z0 + t]);
    let top = 0;
    for (const [a, bb, cz0, cz1] of wings) {
      top = res ? A.balcony(g, c, a, bb, cz0, cz1, 0, n, fh, { wall, glass, rail: mul(wall, 0.95), faces: ['S'], unit: 6, depth: 1.3, lit: 0.5 }) : A.punched(g, c, a, bb, cz0, cz1, 0, n, fh, o);
      A.roof(g, c, a, bb, cz0, cz1, top, { ac: 3, frame: wall, mech: 0.2 });
    }
    const cx0 = x0 + t, cx1 = shape === 'L' ? x1 : x1 - t, cz0 = shape === 'O' ? z0 + t : z0, cz1 = z1 - t;
    g.flat('green', cx0 + 0.5, cz0 + 0.5, cx1 - 0.5, cz1 - 0.5, 0.05, CE.vary(P.grass, R, 0.05));
    for (let i = 0; i < 6; i++) c.tree(cx0 + 2 + c.Rd() * Math.max(1, cx1 - cx0 - 4), 0.05, cz0 + 2 + c.Rd() * Math.max(1, cz1 - cz0 - 4), 0.6);
    if (!res) A.canopy(g, c, -4, 4, 4.2, 2.5, z1, P.metal);
    return { h: top + 1.1 };
  };

  /* 細長い雑居ビル — narrow mixed-tenant building: a sign per floor, big blade, fire stair */
  T.zakkyo = function (g, c, b) {
    const R = c.R, P = c.P, wall = col(c, 'walls'), glass = col(c, 'glass'), frame = V(P.frame, R, 0.05);
    const w = Math.min(b.w - 1.2, 9), d = b.d - 3, x0 = -w / 2, x1 = w / 2, z0 = -b.d / 2 + 1, z1 = z0 + d, n = b.floors, fh = 3.4, side = R() < 0.5 ? 1 : -1;
    A.shopfront(g, c, x0 + 0.4, x1 - 0.4, z1, 3.6, { glass });
    const top = A.punched(g, c, x0, x1, z0, z1, 0, n, fh, { wall, glass, frame, bay: 2.4, winW: 0.7, winH: 0.5, lit: 0.65, sill: false });
    const signs = []; for (let i = 1; i < n; i++) signs.push(CE.pick(R, P.sign));
    if (c.lod < 2) signs.forEach((sc, k) => { const i = k + 1; g.box('wall', x0 + 0.3, i * fh + 0.2, z1, x1 - 0.3, i * fh + 1.0, z1 + 0.2, sc, CE.mul(sc, 0.9), 0); });
    A.blade(g, c, x1 - 0.4, 3.8, (n - 1) * fh * 0.85, z1, CE.pick(R, P.sign), n);
    A.fireStair(g, c, side > 0 ? x1 : x0, z0 + 1, z0 + 4, 0, n, fh, side);
    const tank = R() < 0.4, bb = R() < 0.5, bbc = CE.pick(R, P.sign);
    A.roof(g, c, x0, x1, z0, z1, top, { ac: 2, tank, frame: wall });
    if (bb && c.lod < 2) A.billboard(g, c, x0, x1, top, z1 - 2, bbc);
    return { h: top + 5 };
  };

  /* 低層の歴史的建築 — stone or brick, mansard roof with dormers, cornice */
  T.historic = function (g, c, b) {
    const R = c.R, P = c.P, brick = R() < 0.45, wall = brick ? col(c, 'brick') : col(c, 'stone'), trim = CE.C(c.S.id === 'A' ? '#f5f3ee' : '#e9e2d3'), glass = mul(col(c, 'glass'), 0.8), slate = CE.C(c.S.id === 'A' ? '#c3bfb7' : c.S.id === 'C' ? '#5f6f8a' : '#4a5058');
    const w = b.w - 3, d = b.d - 4, x0 = -w / 2, x1 = w / 2, z0 = -d / 2, z1 = d / 2, n = Math.min(4, Math.max(3, b.floors)), fh = 4.4;
    const o = { wall, trim, glass, frame: trim, bay: 3.4, winW: 0.42, winH: 0.62, lit: 0.5 };
    const top = brick ? A.brick(g, c, x0, x1, z0, z1, 0, n, fh, o) : A.punched(g, c, x0, x1, z0, z1, 0, n, fh, Object.assign({ band: true, lintel: true }, o));
    g.box('wall', x0 - 0.6, top, z0 - 0.6, x1 + 0.6, top + 0.8, z1 + 0.6, trim, null, 1);
    g.hip('metal', x0 + 0.2, z0 + 0.2, x1 - 0.2, z1 - 0.2, top + 0.8, Math.min(w, d) * 0.22, slate);
    if (c.lod === 0) for (let x = x0 + 3; x < x1 - 2; x += 4.5) { g.box('wall', x - 0.7, top + 1.2, z1 - 1.7, x + 0.7, top + 2.8, z1 - 0.9, trim); g.gable('metal', x - 0.9, z1 - 1.9, x + 0.9, z1 - 0.7, top + 2.8, 0.8, false, slate); }
    A.canopy(g, c, -3, 3, 4, 2, z1, CE.mul(P.metal, 0.6));
    return { h: top + 0.8 + Math.min(w, d) * 0.22 };
  };

  /* 再開発型大型施設 — mall podium with glazed atrium, office tower, residential tower, roof garden */
  T.complex = function (g, c, b) {
    const R = c.R, P = c.P, stone = col(c, 'stone'), glass = col(c, 'glass'), frame = V(P.frame, R, 0.05), wall = col(c, 'walls');
    const x0 = -b.w / 2 + 2, x1 = b.w / 2 - 2, z0 = -b.d / 2 + 2, z1 = b.d / 2 - 3;
    const y = A.grid(g, c, x0, x1, z0, z1, 0, 5, 5, { wall: stone, glass, frame: mul(stone, 0.85), bay: 4.5, lit: 0.75 });
    A.shopfront(g, c, x0 + 1, x1 - 1, z1, 5.4, { glass }); A.canopy(g, c, x0 + 4, x1 - 4, 5.8, 3, z1, P.metal);
    g.box('glass', -6, 0.2, z1 - 0.2, 6, y + 4, z1 + 0.4, mul(glass, 1.1), mul(P.lit, 1.2), 0); /* glazed atrium */
    g.flat('green', x0 + 1, z0 + 1, x1 - 1, z1 - 1, y + 0.04, CE.vary(P.grass, R, 0.05));
    const tw = Math.min(36, b.w * 0.36), td = Math.min(32, b.d * 0.45);
    const t1 = A.curtain(g, c, x0 + 2, x0 + 2 + tw, z0 + 2, z0 + 2 + td, y, b.floors, 4, { glass, frame, bay: 3, lit: 0.45, band: 0.2, roof: stone, mirror: true });
    g.box('wall', x0 + 3, t1, z0 + 3, x0 + 1 + tw, t1 + 6, z0 + 1 + td, V(P.roof, R, 0.04), null, 1); A.roof(g, c, x0 + 3, x0 + 1 + tw, z0 + 3, z0 + 1 + td, t1 + 6, { parapet: false, heli: true });
    const rs = Math.min(26, b.w * 0.26), t2 = A.balcony(g, c, x1 - 2 - rs, x1 - 2, z0 + 2, z0 + 2 + rs, y, Math.round(b.floors * 0.7), 3.15, { wall, glass, rail: mul(wall, 0.95), faces: ['S', 'E', 'N', 'W'], unit: 6.5, depth: 1.7, lit: 0.5 });
    A.roof(g, c, x1 - 2 - rs, x1 - 2, z0 + 2, z0 + 2 + rs, t2, { parapet: true, heli: t2 > 100, frame: wall });
    for (let i = 0; i < 10; i++) c.tree(x0 + 4 + c.Rd() * (b.w - 12), y, z1 - 3 - c.Rd() * 10, 0.55);
    for (let i = 0; i < 6; i++) c.tree(x0 + 3 + i * (b.w - 8) / 5, 0, z1 + 1.8, 0.6);
    return { h: Math.max(t1 + 6, t2 + 2) };
  };

  /* 石造りの銀行 — rusticated base, giant-order columns, entablature, pediment, cornice, copper roof */
  T.bank = function (g, c, b) {
    const R = c.R, P = c.P, stone = col(c, 'stone'), glass = CE.mul(col(c, 'glass'), 0.7), dark = CE.mul(stone, 0.78);
    const w = b.w - 4, d = b.d - 6, x0 = -w / 2, x1 = w / 2, z0 = -d / 2 - 1, z1 = d / 2 - 1, H = 16;
    g.box('wall', x0 - 1, 0, z0 - 1, x1 + 1, 0.9, z1 + 1, dark, null, 1);
    if (c.lod === 0) for (let i = 0; i < 3; i++) g.box('wall', -w * 0.3 - i * 0.6, 0, z1 + 1 + i * 0.6, w * 0.3 + i * 0.6, 0.9 - i * 0.3, z1 + 1.6 + i * 0.6, stone, null, 1);
    A.punched(g, c, x0, x1, z0, z1, 0.9, 3, 4.6, { wall: stone, glass, frame: dark, bay: 4.2, winW: 0.42, winH: 0.58, lit: 0.35, lintel: true, faces: ['E', 'W', 'N'] });
    if (c.lod === 0) for (let y = 1.4; y < 5; y += 0.7) g.box('wall', x0 - 0.06, y, z0 - 0.06, x1 + 0.06, y + 0.12, z1 + 0.06, dark, null, 3);
    g.box('wall', x0, 0.9, z1 - 4, x1, H, z1, CE.mul(stone, 0.92), null, 1);
    const nc = Math.max(4, Math.round(w * 0.6 / 3.2)), span = w * 0.62;
    if (c.lod < 2) for (let i = 0; i < nc; i++) { const x = -span / 2 + span * i / (nc - 1); g.cyl('wall', x, 0.9, z1 + 0.8, 0.75, 0.62, H - 2.4, segs(c, 12), stone); if (c.lod === 0) { g.boxc('wall', x, 0.9, z1 + 0.8, 1.9, 0.6, 1.9, stone); g.boxc('wall', x, H - 1.5, z1 + 0.8, 1.8, 0.6, 1.8, stone); } }
    else g.box('wall', -span / 2, 0.9, z1 + 0.2, span / 2, H - 1, z1 + 1.4, mul(stone, 0.9), null, 1);
    if (c.lod < 2) g.quad('glass', [-span / 2, 1, z1 + 0.02], [span / 2, 1, z1 + 0.02], [span / 2, H - 3, z1 + 0.02], [-span / 2, H - 3, z1 + 0.02], [0, 0, 1], glass, mul(P.lit, 0.8));
    g.box('wall', -span / 2 - 1.6, H - 1, z1 - 0.5, span / 2 + 1.6, H + 1.4, z1 + 2, stone, null, 1);
    g.gable('wall', -span / 2 - 1.6, z1 - 0.5, span / 2 + 1.6, z1 + 2, H + 1.4, 3.6, true, stone, CE.mul(stone, 0.95));
    g.box('wall', x0 - 0.8, H, z0 - 0.8, x1 + 0.8, H + 1.0, z1 - 0.5, stone, null, 1);
    g.box('wall', x0 + 0.6, H + 1, z0 + 0.6, x1 - 0.6, H + 3, z1 - 1.5, CE.mul(stone, 0.96), null, 1);
    const cu = CE.C(c.S.id === 'A' ? '#cdd3c9' : c.S.id === 'C' ? '#6fbfa5' : '#6f9e8c');
    g.hip('metal', x0 + 1.4, z0 + 1.4, x1 - 1.4, z1 - 2.2, H + 3, Math.min(w, d) * 0.16, cu);
    A.flagpoles(g, c, x1 - 3, z1 + 2.5, 1);
    return { h: H + 3 + Math.min(w, d) * 0.16 };
  };

  /* 証券取引所 — granite block, glass drum hall with a ticker ring, flags */
  T.exchange = function (g, c, b) {
    const R = c.R, P = c.P, stone = col(c, 'stone'), glass = col(c, 'glass'), dark = CE.mul(stone, 0.8);
    const w = b.w - 4, d = b.d - 6, x0 = -w / 2, x1 = w / 2, z0 = -d / 2 - 1, z1 = d / 2 - 1;
    const top = A.grid(g, c, x0, x1, z0, z1, 0, 5, 4.8, { wall: stone, glass, frame: dark, bay: 3.6, lit: 0.5, fin: 0.7 });
    A.roof(g, c, x0, x1, z0, z1, top, { mech: 0.3, ac: 6, frame: stone });
    const r = Math.min(w, d) * 0.24, cx = x1 - r - 1.5, cz = z1 - r + 2.5, n = segs(c, 24);
    g.cyl('glass', cx, 0, cz, r, r, 17, n, V(glass, R, 0.03), mul(P.lit, 1.2));
    if (c.lod === 0) for (let y = 3; y < 17; y += 3.4) g.cyl('wall', cx, y, cz, r + 0.15, r + 0.15, 0.35, n, dark, null, false);
    g.cyl('wall', cx, 11, cz, r + 0.35, r + 0.35, 1.4, n, CE.C('#14181c'), CE.C('#3ec7ff'), false);
    g.cyl('wall', cx, 17, cz, r + 0.6, r + 0.4, 0.8, n, stone);
    A.canopy(g, c, -8, 4, 5, 4, z1, P.metal);
    A.flagpoles(g, c, -2, z1 + 4.5, 3);
    return { h: top + 1.1 };
  };

  /* 商業ビル — decorative screen facade, shop front, sign blade, rooftop billboard; rounded-corner variant */
  T.commercial = function (g, c, b) {
    const R = c.R, P = c.P, wall = col(c, 'tile'), glass = col(c, 'glass'), frame = V(P.frame, R, 0.05), sc = CE.pick(R, P.sign);
    const w = b.w - 1.5, d = b.d - 2, x0 = -w / 2, x1 = w / 2, z0 = -d / 2, z1 = d / 2, n = b.floors, fh = 4.2;
    A.shopfront(g, c, x0 + 0.5, x1 - 0.5, z1, 4.6, { glass });
    g.box('wall', x0, 0, z0, x1, 4.9, z1 - 0.3, CE.mul(wall, 0.8), null, 1);
    const v = b.variant != null ? b.variant : Math.floor(R() * 3);
    let top;
    if (v === 0) top = A.curtain(g, c, x0, x1, z0, z1, 4.9, n - 1, fh, { glass, frame: CE.mix(wall, frame, 0.3), bay: 1.2, lit: 0.6, band: 0.12, fin: 0.5, roof: wall });
    else if (v === 1) {
      top = A.punched(g, c, x0, x1, z0, z1, 4.9, n - 1, fh, { wall, glass, frame, bay: 2.2, winW: 0.3, winH: 0.75, lit: 0.6, sill: false });
      if (c.lod < 2) for (let i = 0; i < n - 1; i += 2) g.box('wall', x0 - 0.12, 4.9 + i * fh, z0 - 0.12, x1 + 0.12, 4.9 + i * fh + 0.4, z1 + 0.12, sc, null, 3);
    } else {
      top = A.punched(g, c, x0, x1 - 6, z0, z1, 4.9, n - 1, fh, { wall, glass, frame, bay: 2.6, winW: 0.5, winH: 0.6, lit: 0.55, band: true });
      if (c.lod === 0) { g.cyl('glass', x1 - 6, 4.9, z1 - 6, 6, 6, (n - 1) * fh, 16, V(glass, c.Rd, 0.04), mul(P.lit, 1)); for (let i = 0; i <= n - 1; i++) g.cyl('wall', x1 - 6, 4.9 + i * fh - 0.2, z1 - 6, 6.15, 6.15, 0.35, 16, frame, null, false); }
      else A.tcyl(g, c, x1 - 6, z1 - 6, 6, 4.9, top, { kind: 'curtain', wall: frame, glass, fh, bay: 2.4, lit: 0.55 });
      g.cyl('wall', x1 - 6, top, z1 - 6, 3.2, 3.2, 5, segs(c, 12), wall); g.cyl('glass', x1 - 6, top + 2, z1 - 6, 3.25, 3.25, 1.8, segs(c, 12), CE.C('#f3f0e6'), CE.C('#fff4d6')); g.lathe('metal', x1 - 6, z1 - 6, [[3.4, top + 5], [2.2, top + 6.4], [0.2, top + 8.5]], segs(c, 12), CE.mul(P.metal, 0.8));
    }
    A.awning(g, c, x0 + 1, x1 - 1, 4.8, z1, 1.2, sc);
    A.blade(g, c, x0 + 1, 5.5, Math.min(18, (n - 1) * fh * 0.6), z1, CE.pick(R, P.sign));
    A.roof(g, c, x0, x1, z0, z1, top, { mech: 0.25, ac: 4, frame: wall });
    const bb = R() < 0.45, bbc = CE.pick(R, P.sign); if (bb) A.billboard(g, c, x0 + 1.5, x1 - 1.5, top, z0 + 3, bbc);
    return { h: top + 6 };
  };

  /* 百貨店 — wide, few windows, stone frame, tall banners, display windows, rooftop garden and shrine */
  T.dept = function (g, c, b) {
    const R = c.R, P = c.P, wall = col(c, 'stone'), glass = col(c, 'glass'), frame = CE.mul(wall, 0.82);
    const w = b.w - 3, d = b.d - 4, x0 = -w / 2, x1 = w / 2, z0 = -d / 2, z1 = d / 2, n = b.floors, fh = 5;
    g.box('wall', x0, 0, z0, x1, 0.5, z1, frame, null, 1);
    A.shopfront(g, c, x0 + 1, x1 - 1, z1, 5.4, { glass });
    g.box('wall', x0, 0.5, z0, x1, 5.8, z1 - 0.2, CE.mul(wall, 0.9), null, 1);
    A.canopy(g, c, x0 + 0.5, x1 - 0.5, 5.6, 2.6, z1, CE.mul(P.metal, 0.9));
    const top = A.punched(g, c, x0, x1, z0, z1, 5.8, n - 1, fh, { wall, glass, frame, bay: 6, winW: 0.22, winH: 0.6, lit: 0.6, band: true, sill: false });
    const banners = [0, 1, 2].map(() => CE.pick(R, P.sign));
    if (c.lod < 2) banners.forEach((sc, i) => { const x = x0 + w * (0.2 + i * 0.3); g.box('wall', x - 1.6, 8, z1, x + 1.6, top - 3, z1 + 0.35, sc, CE.mul(sc, 0.7), 0); });
    g.box('wall', x0 - 0.7, top, z0 - 0.7, x1 + 0.7, top + 1.4, z1 + 0.7, frame, null, 1);
    const yR = top + 1.4; g.flat('green', x0 + 2, z0 + 2, x1 - 2, z0 + d * 0.5, yR + 0.04, CE.vary(P.grass, R, 0.05));
    for (let i = 0; i < 7; i++) c.tree(x0 + 3 + c.Rd() * (w - 6), yR, z0 + 3 + c.Rd() * (d * 0.45 - 3), 0.55);
    if (c.lod === 0) { /* small rooftop shrine: a Tokyo department-store tradition */
      const red = CE.C(c.S.id === 'A' ? '#d9b3a6' : '#c8382a'); const sx = x1 - 6, sz = z1 - 6;
      g.beam('wall', [sx - 1.4, yR, sz + 2], [sx - 1.4, yR + 3, sz + 2], 0.3, 0.3, red); g.beam('wall', [sx + 1.4, yR, sz + 2], [sx + 1.4, yR + 3, sz + 2], 0.3, 0.3, red); g.box('wall', sx - 2, yR + 2.6, sz + 1.8, sx + 2, yR + 3.0, sz + 2.2, red);
      g.box('wall', sx - 1.2, yR, sz - 1.5, sx + 1.2, yR + 1.8, sz + 0.5, CE.C('#8c6a4f')); g.gable('metal', sx - 1.6, sz - 1.9, sx + 1.6, sz + 0.9, yR + 1.8, 1.1, true, CE.mul(P.metal, 0.6));
    }
    A.roof(g, c, x0 + 2, x1 - 2, z0 + d * 0.5, z1 - 2, yR, { parapet: false, mech: 0.3, ac: 5 });
    return { h: yR + 4.2 };
  };

  /* ホテル — slab tower on a podium with porte-cochère and crown sign */
  T.hotel = function (g, c, b) {
    const R = c.R, P = c.P, wall = col(c, 'walls'), glass = col(c, 'glass'), frame = V(P.frame, R, 0.05), stone = col(c, 'stone');
    const w = b.w - 4, d = b.d - 6, x0 = -w / 2, x1 = w / 2, z0 = -d / 2, z1 = d / 2;
    const y = A.grid(g, c, x0, x1, z0, z1, 0, 3, 5, { wall: stone, glass, frame: CE.mul(stone, 0.85), bay: 4, lit: 0.8 });
    if (c.lod < 2) { g.box('metal', -8, 6, z1, 8, 6.6, z1 + 7, P.metal, null, 0); for (const x of [-7, 7]) g.cyl('wall', x, 0, z1 + 6.2, 0.45, 0.45, 6, segs(c, 10), stone); }
    g.flat('wall', -8, z1, 8, z1 + 7, 0.06, CE.mul(P.plaza, 0.92));
    const sw = w * 0.86, sd = Math.min(d * 0.5, 22), sz = z0 + d * 0.32;
    const top = A.grid(g, c, -sw / 2, sw / 2, sz - sd / 2, sz + sd / 2, y, b.floors - 3, 3.3, { wall, glass, frame, bay: 3.6, lit: 0.55, fin: 0.35 });
    const sc = CE.pick(R, P.sign);
    g.box('wall', -sw / 2 + 1, top, sz - sd / 2 + 1, sw / 2 - 1, top + 6, sz + sd / 2 - 1, V(P.roof, R, 0.04), null, 1);
    g.box('wall', -sw * 0.28, top + 1.2, sz + sd / 2 - 1.05, sw * 0.28, top + 4.4, sz + sd / 2 - 0.7, sc, CE.mul(sc, 1.2), 0);
    A.roof(g, c, -sw / 2 + 1, sw / 2 - 1, sz - sd / 2 + 1, sz + sd / 2 - 1, top + 6, { parapet: false, heli: top > 100 });
    A.roof(g, c, x0, x1, z0, z1, y, { mech: 0.15, ac: 4, garden: true, frame: stone });
    return { h: top + 6 };
  };

  /* 高層マンション — tower with wrap-around balconies, entrance canopy, crown */
  T.condo = function (g, c, b) {
    const R = c.R, P = c.P, wall = col(c, 'walls'), glass = col(c, 'glass'), frame = V(P.frame, R, 0.05);
    const s = Math.min(b.w - 8, b.d - 8, 34), x0 = -s / 2, x1 = s / 2, z0 = -s / 2 - 1, z1 = s / 2 - 1;
    g.box('wall', x0 - 2, 0, z0 - 2, x1 + 2, 7, z1 + 2, CE.mul(wall, 0.88), null, 1);
    A.shopfront(g, c, x0 - 1.5, x1 + 1.5, z1 + 2, 6, { glass });
    A.canopy(g, c, -5, 5, 4.2, 3.5, z1 + 2, P.metal);
    const top = A.balcony(g, c, x0, x1, z0, z1, 7, b.floors, 3.15, { wall, glass, rail: c.S.id === 'B' ? CE.mul(glass, 1.4) : CE.mul(wall, 0.96), railGlass: c.S.id === 'B', faces: ['S', 'E', 'N', 'W'], unit: 6.5, depth: 1.8, lit: 0.5 });
    g.box('wall', x0 + 2, top, z0 + 2, x1 - 2, top + 5, z1 - 2, CE.mul(wall, 0.92), null, 1);
    if (c.lod === 0) for (const f of Geo.faces(x0 + 2, x1 - 2, z0 + 2, z1 - 2)) for (let u = 1.2; u < f.len; u += 1.2) g.boxF('wall', f, u - 0.1, u + 0.1, top + 0.5, top + 5, 0, 0.3, frame, null, 3);
    A.roof(g, c, x0 + 2, x1 - 2, z0 + 2, z1 - 2, top + 5, { parapet: false, heli: top > 100 });
    return { h: top + 5 };
  };

  /* 中低層マンション — balconies to the street, open corridor and fire stair at the back, water tank */
  T.apartment = function (g, c, b) {
    const R = c.R, P = c.P, wall = col(c, 'walls'), glass = col(c, 'glass');
    const w = b.w - 3, d = Math.min(b.d - 4, 13), x0 = -w / 2, x1 = w / 2, z0 = -d / 2, z1 = d / 2 - 1;
    g.box('wall', x0 - 0.5, 0, z0 - 0.5, x1 + 0.5, 0.45, z1 + 0.5, CE.mul(wall, 0.8), null, 1);
    const top = A.balcony(g, c, x0, x1, z0, z1, 0.45, b.floors, 2.95, { wall, glass, rail: CE.mul(wall, 0.94), faces: ['S'], unit: 5.4, depth: 1.3, lit: 0.55, from: 0 });
    if (c.lod === 0) for (let i = 1; i < b.floors; i++) { const y = 0.45 + i * 2.95; g.box('wall', x0, y - 0.05, z0 - 1.3, x1, y + 0.2, z0, CE.mul(wall, 0.95), null, 1); g.box('wall', x0, y + 0.2, z0 - 1.3, x1, y + 1.1, z0 - 1.15, CE.mul(wall, 0.9), null, 1); }
    else if (c.lod === 1) g.box('wall', x0, 0.45, z0 - 1.3, x1, top, z0, CE.mul(wall, 0.9), null, 1);
    A.fireStair(g, c, x1, z0 - 1.3, z0 + 2.5, 0.45, b.floors, 2.95, 1);
    A.roof(g, c, x0, x1, z0, z1, top, { tank: true, ac: 2, frame: wall });
    if (c.lod === 0) for (let i = 0; i < b.floors; i++) for (let j = 0; j < Math.floor(w / 5.4); j++) if (c.Rd() < 0.6) g.box('metal', x0 + j * 5.4 + 1, 0.45 + i * 2.95 + 0.2, z1 + 0.1, x0 + j * 5.4 + 1.8, 0.45 + i * 2.95 + 0.8, z1 + 0.4, V(c.P.metal, c.Rd, 0.05), null, 1);
    return { h: top + 4 };
  };

  /* 戸建て住宅 — two storeys, pitched roof, block wall, parking space, garden tree */
  T.house = function (g, c, b) {
    const R = c.R, P = c.P, wall = col(c, 'walls'), glass = col(c, 'glass'), roof = col(c, 'roofHouse');
    const lw = b.w, ld = b.d, w = Math.min(lw - 3, 10 + R() * 2), d = Math.min(ld - 4.5, 9 + R() * 2), ox = (lw - w) / 2 - 1.2 - R() * 0.6, x0 = ox - w / 2, x1 = ox + w / 2, z0 = -ld / 2 + 1.2, z1 = z0 + d;
    const pitched = R() < 0.6, balc = R() < 0.7;
    if (c.lod > 0) A.tbox(g, c, x0, x1, z0, z1, 0, 5.8, { kind: 'house', wall, glass, fh: 2.9, bay: 3.2, lit: 0.4, roof: null });
    else {
      const F = Geo.faces(x0, x1, z0, z1); g.box('wall', x0, 0, z0, x1, 5.8, z1, wall, null, 1);
      for (const f of F) { const nb = Math.max(1, Math.floor(f.len / 3.2)); for (let fl = 0; fl < 2; fl++) for (let j = 0; j < nb; j++) { const u = (j + 0.5) * f.len / nb; g.rectF('glass', f, u - 0.65, u + 0.65, 0.9 + fl * 2.9, 2.1 + fl * 2.9 + (fl ? 0 : 0.2), 0.03, V(glass, c.Rd, 0.05), c.Rd() < 0.4 ? lit(c, 0.8) : null); } }
      if (balc) { g.box('wall', x0 + 1, 2.9, z1, x0 + w * 0.6, 3.1, z1 + 1, CE.mul(wall, 0.92), null, 1); g.box('wall', x0 + 1, 3.1, z1 + 0.9, x0 + w * 0.6, 4.0, z1 + 1, CE.mul(wall, 0.9), null, 1); }
      g.box('metal', x1 + 0.05, 0.2, z0 + 1, x1 + 0.45, 0.85, z0 + 1.8, c.P.metal, null, 1);
    }
    if (pitched) g.gable('wall', x0 - 0.5, z0 - 0.5, x1 + 0.5, z1 + 0.5, 5.8, 2.4, w > d, roof, CE.mul(wall, 0.98));
    else g.hip('wall', x0 - 0.5, z0 - 0.5, x1 + 0.5, z1 + 0.5, 5.8, 2.2, roof);
    if (c.lod === 0) {
      const bw = CE.mul(P.walk, 0.95), hx = lw / 2 - 0.1, hz = ld / 2 - 0.1;
      g.box('wall', -hx, 0, -hz, hx, 1.2, -hz + 0.15, bw, null, 1); g.box('wall', -hx, 0, -hz, -hx + 0.15, 1.2, hz, bw, null, 1); g.box('wall', hx - 0.15, 0, -hz, hx, 1.2, hz, bw, null, 1);
      g.box('wall', x0, 0, hz - 0.15, x1, 1.2, hz, bw, null, 1);
      g.flat('wall', -hx + 0.3, z1 + 0.5, x0 - 0.3, hz - 0.3, 0.05, CE.mul(P.walk, 0.85));
      if (c.Rd() < 0.55) c.car(-hx + (x0 + hx) / 2, 0.05, (z1 + hz) / 2 + 0.5, Math.PI / 2);
    }
    c.tree(x1 + 0.8 > lw / 2 - 1.1 ? x0 + 1 : x1 + 0.8, 0, z1 + 1.2, 0.42 + c.Rd() * 0.12);
    return { h: 8.2 };
  };

  /* 飲食店・商店 — narrow two/three-storey shop-house: noren, lantern, awning, sign, terrace seats */
  T.restaurant = function (g, c, b) {
    const R = c.R, P = c.P, shop = !!b.shop, wall = CE.vary(c.S.id === 'A' ? P.walls[2] : CE.C(c.S.id === 'C' ? (shop ? '#f6e7d6' : '#f2dcc2') : (shop ? '#c9bfae' : '#7a5a45')), R, 0.05), glass = col(c, 'glass');
    const w = b.w - 1.4, d = b.d - 3, x0 = -w / 2, x1 = w / 2, z0 = -d / 2, z1 = d / 2, H = shop && R() < 0.5 ? 10.2 : 7.2;
    const aw = CE.pick(R, P.sign), bl = CE.pick(R, P.sign);
    if (c.lod > 0) A.tbox(g, c, x0, x1, z0, z1, 0, H, { kind: 'punched', wall, glass, fh: 3.4, bay: 3, lit: 0.6, roof: null }); else g.box('wall', x0, 0, z0, x1, H, z1, wall, null, 1);
    g.box('wall', x0 - 0.1, H, z0 - 0.1, x1 + 0.1, H + 0.5, z1 + 0.1, CE.mul(wall, 0.85), null, 1);
    if (c.lod === 2) return { h: H + 0.5 };
    g.quad('glass', [x0 + 0.8, 0.2, z1 + 0.04], [x1 - 0.8, 0.2, z1 + 0.04], [x1 - 0.8, 2.6, z1 + 0.04], [x0 + 0.8, 2.6, z1 + 0.04], [0, 0, 1], CE.mul(glass, 0.7), mul(P.lit, 1.4));
    A.awning(g, c, x0 + 0.3, x1 - 0.3, 3.4, z1, 1.0, aw);
    A.blade(g, c, x0 + 0.5, 3.5, 3.6, z1, bl, 3);
    if (c.lod === 0) {
      const noren = CE.C(c.S.id === 'A' ? '#cfc6b8' : c.S.id === 'C' ? '#3d5a99' : '#1f2b46');
      if (!shop) g.quad('wall', [-1.4, 1.6, z1 + 0.3], [1.4, 1.6, z1 + 0.3], [1.4, 2.5, z1 + 0.3], [-1.4, 2.5, z1 + 0.3], [0, 0, 1], noren);
      g.rectF('glass', Geo.faces(x0, x1, z0, z1)[0], 0.8, w - 0.8, 4.2, 6.2, 0.03, glass, c.Rd() < 0.6 ? lit(c) : null);
      const red = CE.C(c.S.id === 'A' ? '#e0c2b6' : '#d23a2c'); if (!shop) g.cyl('wall', x1 - 0.6, 2.0, z1 + 0.7, 0.32, 0.32, 0.8, 8, red, CE.mul(red, 1.4));
      if (shop) for (let x = x0 + 1; x < x1 - 1; x += 1.2) g.box('wall', x, 0.2, z1 + 0.2, x + 0.9, 0.9, z1 + 1.0, CE.pick(c.Rd, P.sign)); /* goods on display */
      else if (c.Rd() < 0.5) for (let x = x0 + 1.2; x < x1 - 1; x += 2.6) { g.cyl('wall', x, 0, z1 + 1.6, 0.4, 0.4, 0.75, 8, CE.mul(P.walk, 1.05)); g.cyl('metal', x, 0, z1 + 1.6, 0.05, 0.05, 2.1, 4, P.metal, null, false); g.lathe('wall', x, z1 + 1.6, [[1.2, 2.0], [0.05, 2.5]], 8, CE.pick(c.Rd, P.sign)); } /* terrace tables with parasols */
    }
    A.roof(g, c, x0, x1, z0, z1, H + 0.5, { parapet: false, ac: 1 });
    return { h: H + 0.5 };
  };

  /* コンビニ — one storey, glazed front, striped fascia, parking bays, pylon sign */
  T.konbini = function (g, c, b) {
    const R = c.R, P = c.P, wall = CE.C(c.S.id === 'C' ? '#ffffff' : '#ecebe6'), glass = col(c, 'glass');
    const w = Math.min(b.w - 2, 18), d = Math.min(b.d - 9, 16), x0 = -w / 2, x1 = w / 2, z0 = -b.d / 2 + 1, z1 = z0 + d;
    g.box('wall', x0, 0, z0, x1, 4.6, z1, wall, null, 1);
    g.quad('glass', [x0 + 0.5, 0.15, z1 + 0.04], [x1 - 0.5, 0.15, z1 + 0.04], [x1 - 0.5, 3.0, z1 + 0.04], [x0 + 0.5, 3.0, z1 + 0.04], [0, 0, 1], CE.mul(glass, 0.8), mul(P.lit, 1.8));
    const s1 = CE.C(c.S.id === 'A' ? '#d8d2c4' : '#2e8b57'), s2 = CE.C(c.S.id === 'A' ? '#e4ddd0' : '#f08a24'), s3 = CE.C(c.S.id === 'A' ? '#cfd6d8' : '#2f6fb3');
    g.box('wall', x0 - 0.1, 3.0, z1, x1 + 0.1, 3.4, z1 + 0.2, s1, CE.mul(s1, 0.9), 0); g.box('wall', x0 - 0.1, 3.4, z1, x1 + 0.1, 3.8, z1 + 0.2, s2, CE.mul(s2, 0.9), 0); g.box('wall', x0 - 0.1, 3.8, z1, x1 + 0.1, 4.2, z1 + 0.2, s3, CE.mul(s3, 0.9), 0);
    A.roof(g, c, x0, x1, z0, z1, 4.6, { parapet: true, ac: 3, frame: wall });
    const pz = z1 + 0.5, hz = b.d / 2 - 0.3;
    g.flat('wall', x0, pz, x1, hz, 0.05, CE.mul(P.asphalt2, 1));
    if (c.lod === 0) { for (let x = x0 + 2.5; x < x1; x += 2.5) g.flat('wall', x - 0.06, pz + 0.3, x + 0.06, hz - 0.5, 0.06, P.mark); for (let x = x0 + 1.25; x < x1 - 1; x += 2.5) if (c.Rd() < 0.45) c.car(x, 0.05, (pz + hz) / 2, 0); }
    if (c.lod < 2) { g.beam('metal', [x1 + 0.6, 0, hz - 0.6], [x1 + 0.6, 6.5, hz - 0.6], 0.3, 0.3, P.metal); g.box('wall', x1 - 0.1, 5.2, hz - 0.8, x1 + 1.3, 7.2, hz - 0.4, wall, CE.mul(wall, 0.8), 0); }
    return { h: 4.6 };
  };

  /* 駅ビル (modern) — glass hall straddling the tracks, signage, bus canopy */
  T.station = function (g, c, b) {
    const R = c.R, P = c.P, glass = col(c, 'glass'), frame = V(P.frame, R, 0.05), wall = col(c, 'walls');
    const w = b.w - 2, d = b.d - 2, x0 = -w / 2, x1 = w / 2, z0 = -d / 2, z1 = d / 2;
    const top = A.curtain(g, c, x0, x1, z0, z1, 0, 3, 6.5, { glass, frame, bay: 3, lit: 0.85, band: 0.15, roof: wall });
    const top2 = A.punched(g, c, x0 + 4, x1 - 4, z0 + 3, z1 - 3, top, Math.max(2, b.floors - 3), 4.5, { wall, glass, frame, bay: 3.5, winW: 0.5, winH: 0.4, lit: 0.6, band: true });
    const sc = CE.pick(R, P.sign); g.box('wall', -w * 0.25, top - 4, z1 + 0.05, w * 0.25, top - 1.3, z1 + 0.45, sc, CE.mul(sc, 1.1), 0);
    A.canopy(g, c, x0 + 2, x1 - 2, 4.4, 6, z1, P.metal);
    A.roof(g, c, x0 + 4, x1 - 4, z0 + 3, z1 - 3, top2, { mech: 0.25, ac: 6, frame: wall });
    return { h: top2 + 1 };
  };

  /* 倉庫・物流施設 — long shed, corrugated cladding, loading docks with shutters, dock canopy, trucks */
  T.warehouse = function (g, c, b) {
    const R = c.R, P = c.P, wall = CE.vary(c.S.id === 'C' ? CE.pick(R, [CE.C('#9fc5e8'), CE.C('#f6d7a7'), CE.C('#d9e4ef')]) : col(c, 'walls'), R, 0.04), dark = CE.mul(wall, 0.82);
    const w = b.w - 4, d = b.d - 8, x0 = -w / 2, x1 = w / 2, z0 = -d / 2 - 2, z1 = d / 2 - 2, H = 6 * Math.max(2, b.floors), sc = CE.pick(R, P.sign);
    g.box('wall', x0, 0, z0, x1, H, z1, wall, null, 1);
    if (c.lod === 0 && c.S.detail.mullStep === 1) for (const f of Geo.faces(x0, x1, z0, z1)) for (let u = 0.6; u < f.len; u += 1.2) g.rectF('wall', f, u - 0.25, u + 0.25, 0.6, H - 0.4, 0.04, dark);
    if (c.lod < 2) for (let i = 0; i < Math.max(1, b.floors - 1); i++) g.box('wall', x0 - 0.1, 6 * (i + 1) - 0.3, z0 - 0.1, x1 + 0.1, 6 * (i + 1), z1 + 0.1, dark, null, 3);
    const nd = Math.max(2, Math.floor(w / 6)); for (let j = 0; j < nd; j++) { const x = x0 + (j + 0.5) * w / nd; g.quad('wall', [x - 1.8, 0.2, z1 + 0.05], [x + 1.8, 0.2, z1 + 0.05], [x + 1.8, 4.2, z1 + 0.05], [x - 1.8, 4.2, z1 + 0.05], [0, 0, 1], CE.mul(P.metal, 0.85)); }
    A.canopy(g, c, x0 + 1, x1 - 1, 4.8, 4.5, z1, P.metal);
    if (c.lod < 2) g.box('wall', x0 + 2, H - 3.2, z1 + 0.05, x0 + Math.min(16, w * 0.4), H - 1.2, z1 + 0.3, sc, null, 0);
    A.roof(g, c, x0, x1, z0, z1, H, { parapet: true, ac: 3, frame: dark });
    g.flat('wall', x0, z1, x1, b.d / 2 - 0.4, 0.05, P.asphalt2);
    for (let k = 0; k < 2; k++) if (c.Rd() < 0.8) c.car(x0 + w * (0.25 + k * 0.4), 0.05, z1 + 3.5, Math.PI / 2, 'truck');
    return { h: H + 1.1 };
  };

  /* コンテナヤード — stacked containers and a rubber-tyred gantry crane */
  T.yard = function (g, c, b) {
    const R = c.R, P = c.P, x0 = -b.w / 2 + 1, x1 = b.w / 2 - 1, z0 = -b.d / 2 + 1, z1 = b.d / 2 - 1;
    g.flat('wall', x0, z0, x1, z1, 0.05, CE.mul(P.asphalt2, 1.05));
    const cols = c.S.id === 'A' ? ['#e6e1d8', '#d8d3c9', '#cfc9be'] : ['#b5462f', '#2f5f8a', '#3a7d4f', '#c9a236', '#8a8d91', '#d06a2a'];
    for (let x = x0 + 2; x < x1 - 7; x += 7) for (let z = z0 + 3; z < z1 - 3; z += 3) { const h = 1 + Math.floor(R() * 3); for (let k = 0; k < h; k++) { const cc = CE.C(CE.pick(R, cols)); if (c.lod === 2) { if (k === 0) g.box('wall', x, 0, z, x + 6.1, h * 2.6 - 0.05, z + 2.45, cc, null, 1); continue; } /* far LOD: one box per stack (same R draws, same outline) */ g.box('wall', x, k * 2.6, z, x + 6.1, k * 2.6 + 2.55, z + 2.45, cc, null, k ? 3 : 1); if (c.lod === 0) for (let r = x + 0.6; r < x + 6; r += 0.6) g.box('wall', r - 0.04, k * 2.6 + 0.1, z - 0.03, r + 0.04, k * 2.6 + 2.45, z + 2.48, CE.mul(cc, 0.82), null, 3); } }
    const gx = x0 + (x1 - x0) * (0.3 + R() * 0.4);
    if (c.lod < 2) { const y = 13, cz0 = z0 + 1, cz1 = z1 - 1, cy = CE.C(c.S.id === 'A' ? '#f2efe8' : '#e8b420');
      for (const zz of [cz0, cz1]) { g.beam('metal', [gx - 6, 0, zz], [gx - 6, y, zz], 0.8, 0.8, cy); g.beam('metal', [gx + 6, 0, zz], [gx + 6, y, zz], 0.8, 0.8, cy); g.beam('metal', [gx - 6, y, zz], [gx + 6, y, zz], 0.8, 1.2, cy); }
      g.beam('metal', [gx - 6, y, cz0], [gx - 6, y, cz1], 1.2, 1.2, cy); g.beam('metal', [gx + 6, y, cz0], [gx + 6, y, cz1], 1.2, 1.2, cy); g.box('metal', gx - 2, y - 2, (cz0 + cz1) / 2 - 1.5, gx + 2, y, (cz0 + cz1) / 2 + 1.5, CE.mul(cy, 0.9)); }
    return { h: 14 };
  };

  /* 工場 — sawtooth roofs, chimney with bands, tanks and pipe rack */
  T.factory = function (g, c, b) {
    const R = c.R, P = c.P, wall = col(c, 'walls'), roofC = CE.mul(P.metal, 0.95), glass = col(c, 'glass');
    const w = b.w - 6, d = b.d - 10, x0 = -w / 2, x1 = w / 2, z0 = -b.d / 2 + 3, z1 = z0 + d, H = 9;
    g.box('wall', x0, 0, z0, x1, H, z1, wall, null, 1);
    const teeth = Math.max(3, Math.floor(w / 8)), tw = w / teeth;
    for (let i = 0; i < teeth; i++) { const xa = x0 + i * tw, xb = xa + tw;
      g.quad('metal', [xa, H, z0], [xa, H, z1], [xb, H + 4, z1], [xb, H + 4, z0], [-0.45, 0.89, 0], roofC);
      g.quad('glass', [xb, H, z0], [xb, H + 4, z0], [xb, H + 4, z1], [xb, H, z1], [-1, 0, 0], glass, mul(P.lit, 0.6)); }
    for (let i = 0; i < teeth; i++) g.tri('wall', [x0 + i * tw, H, z1], [x0 + (i + 1) * tw, H, z1], [x0 + (i + 1) * tw, H + 4, z1], [0, 0, 1], wall);
    const cx = x1 - 4, cz = z1 + 4.5, red = CE.C(c.S.id === 'A' ? '#ddc4bb' : '#c8372a'), white = CE.C('#f2f0ea');
    for (let i = 0; i < 6; i++) g.cyl('wall', cx, i * 6, cz, 1.6 - i * 0.12, 1.6 - (i + 1) * 0.12, 6, segs(c, 12), i % 2 ? white : red, null, i === 5);
    for (let i = 0; i < 2; i++) g.cyl('metal', x0 + 4 + i * 6.5, 0, z1 + 5, 2.6, 2.6, 7, segs(c, 14), V(P.metal, R, 0.05));
    if (c.lod < 2) { g.beam('metal', [x0 + 2, 6.5, z1 + 1.5], [x1 - 6, 6.5, z1 + 1.5], 0.5, 0.5, P.metal); g.beam('metal', [x0 + 2, 7.3, z1 + 1.5], [x1 - 6, 7.3, z1 + 1.5], 0.4, 0.4, CE.mul(P.metal, 0.8)); }
    return { h: 36 };
  };

  /* 工事現場 — hoarding, tower crane, rising concrete frame, scaffold net, site huts */
  T.construction = function (g, c, b) {
    const R = c.R, P = c.P, x0 = -b.w / 2 + 1, x1 = b.w / 2 - 1, z0 = -b.d / 2 + 1, z1 = b.d / 2 - 1, conc = CE.C(c.S.id === 'C' ? '#d9d4c5' : '#b9b5ac'), fence = CE.C(c.S.id === 'A' ? '#f0eee8' : '#e8e6df');
    g.flat('wall', x0, z0, x1, z1, 0.05, CE.C(c.S.id === 'A' ? '#ddd6c8' : '#a8977c'));
    g.box('wall', x0, 0, z1 - 0.2, x1, 3, z1, fence, null, 1); g.box('wall', x0, 0, z0, x0 + 0.2, 3, z1, fence, null, 1); g.box('wall', x1 - 0.2, 0, z0, x1, 3, z1, fence, null, 1);
    const ix = Math.min(4, b.w * 0.16), iz = Math.min(4, b.d * 0.16), fx0 = x0 + ix, fx1 = x1 - ix, fz0 = z0 + iz, fz1 = z1 - Math.min(6, b.d * 0.22), fl = Math.max(2, Math.min(4 + Math.floor(R() * 6), Math.round(Math.min(b.w, b.d) / 3)));
    for (let i = 0; i <= fl; i++) g.box('wall', fx0, i * 4, fz0, fx1, i * 4 + 0.35, fz1, conc, null, 0);
    if (c.lod < 2) for (let x = fx0; x <= fx1 + 0.1; x += (fx1 - fx0) / 4) for (let z = fz0; z <= fz1 + 0.1; z += (fz1 - fz0) / 3) g.box('wall', x - 0.4, 0, z - 0.4, x + 0.4, fl * 4, z + 0.4, conc, null, 1);
    g.box('glass', fx0 - 1.2, 0, fz1 + 0.6, fx1 + 1.2, fl * 4 - 2, fz1 + 0.9, CE.C(c.S.id === 'C' ? '#7fc89a' : '#6c8f78'), null, 0); /* scaffold net on the street side */
    const yel = CE.C(c.S.id === 'A' ? '#efe9dc' : '#e8b420'), mx = fx0 - 2.5, mz = fz0 + 2, H = fl * 4 + 22;
    if (c.lod === 0) { for (const [ox, oz] of [[-0.9, -0.9], [0.9, -0.9], [0.9, 0.9], [-0.9, 0.9]]) g.beam('metal', [mx + ox, 0, mz + oz], [mx + ox, H, mz + oz], 0.22, 0.22, yel); for (let y = 0; y < H; y += 3) g.beam('metal', [mx - 0.9, y, mz - 0.9], [mx + 0.9, y + 3, mz + 0.9], 0.12, 0.12, yel); }
    else g.box('metal', mx - 0.9, 0, mz - 0.9, mx + 0.9, H, mz + 0.9, yel, null, 1);
    const jl = Math.min(40, b.w * 0.8); g.beam('metal', [mx, H, mz], [mx + jl, H, mz + 2], 1.0, 1.2, yel); g.beam('metal', [mx, H, mz], [mx - 12, H, mz - 0.5], 1.0, 1.2, yel); g.box('wall', mx - 12, H - 2.5, mz - 1.5, mx - 8, H - 0.4, mz + 1, CE.C('#8b8f93'));
    g.box('metal', mx - 1.2, H - 3, mz - 1.2, mx + 1.2, H - 0.5, mz + 1.2, CE.C('#e8e8e2'), null, 0); g.beam('metal', [mx, H + 0.6, mz], [mx, H + 6, mz], 0.5, 0.5, yel);
    if (c.lod === 0) { g.beam('metal', [mx + jl * 0.7, H - 0.5, mz + 1.4], [mx + jl * 0.7, fl * 4 + 6, mz + 1.4], 0.06, 0.06, CE.C('#30343a')); for (let i = 0; i < 3; i++) g.box('wall', x1 - 9, i * 2.7, z0 + 1, x1 - 2, i * 2.7 + 2.5, z0 + 3.4, CE.C(i % 2 ? '#e9e5dc' : '#d9d3c6')); }
    return { h: H + 6 };
  };

  /* 公共施設 — civic slab with colonnade, louvres, flagpoles */
  T.public = function (g, c, b) {
    const R = c.R, P = c.P, wall = col(c, 'stone'), glass = col(c, 'glass'), frame = V(P.frame, R, 0.04);
    const w = b.w - 6, d = b.d - 10, x0 = -w / 2, x1 = w / 2, z0 = -d / 2 - 2, z1 = d / 2 - 2;
    g.box('wall', x0, 0, z0, x1, 0.6, z1 + 3, CE.mul(wall, 0.85), null, 1);
    if (c.lod < 2) for (let x = x0 + 1.5; x <= x1 - 1.5; x += 4) g.cyl('wall', x, 0.6, z1 + 2.2, 0.45, 0.45, 5.4, segs(c, 10), wall);
    if (c.lod < 2) g.quad('glass', [x0 + 0.5, 0.6, z1 - 0.8], [x1 - 0.5, 0.6, z1 - 0.8], [x1 - 0.5, 6, z1 - 0.8], [x0 + 0.5, 6, z1 - 0.8], [0, 0, 1], glass, mul(P.lit, 0.9));
    g.box('wall', x0, 0.6, z0, x1, 6, z1 - 1, CE.mul(wall, 0.9), null, 1);
    g.box('wall', x0 - 0.3, 6, z0 - 0.3, x1 + 0.3, 7, z1 + 3, wall, null, 1);
    const top = A.ribbon(g, c, x0, x1, z0, z1, 7, Math.max(2, b.floors - 1), 4, { wall, glass, frame, bay: 1.6, lit: 0.5 });
    A.roof(g, c, x0, x1, z0, z1, top, { mech: 0.25, ac: 5, antenna: 8, frame: wall });
    A.flagpoles(g, c, 0, z1 + 6.5, 3);
    return { h: top + 1.1 };
  };

  /* 大使館 — low pavilion in a walled garden, flag */
  T.embassy = function (g, c, b) {
    const R = c.R, P = c.P, wall = col(c, 'stone'), glass = col(c, 'glass');
    const w = b.w * 0.55, d = b.d * 0.42, x0 = -w / 2, x1 = w / 2, z0 = -b.d / 2 + 4, z1 = z0 + d;
    g.flat('green', -b.w / 2 + 1, -b.d / 2 + 1, b.w / 2 - 1, b.d / 2 - 1, 0.04, CE.vary(P.grass, R, 0.05));
    A.punched(g, c, x0, x1, z0, z1, 0, 3, 4.2, { wall, glass, frame: CE.mul(wall, 0.85), bay: 3.2, winW: 0.5, winH: 0.65, lit: 0.4, lintel: true });
    g.box('wall', x0 - 1, 12.6, z0 - 1, x1 + 1, 13.4, z1 + 1, CE.mul(wall, 0.92), null, 1);
    g.hip('metal', x0, z0, x1, z1, 13.4, 3, CE.mul(P.metal, 0.75));
    if (c.lod < 2) { const hx = b.w / 2 - 0.5, hz = b.d / 2 - 0.5, fw = CE.mul(wall, 0.8);
      g.box('wall', -hx, 0, -hz, hx, 2.2, -hz + 0.4, fw, null, 1); g.box('wall', -hx, 0, -hz, -hx + 0.4, 2.2, hz, fw, null, 1); g.box('wall', hx - 0.4, 0, -hz, hx, 2.2, hz, fw, null, 1);
      g.box('wall', -hx, 0, hz - 0.4, -3, 2.2, hz, fw, null, 1); g.box('wall', 3, 0, hz - 0.4, hx, 2.2, hz, fw, null, 1); }
    A.flagpoles(g, c, 0, z1 + 4, 1);
    for (let i = 0; i < 8; i++) c.tree(-b.w / 2 + 2.5 + c.Rd() * (b.w - 5), 0, z1 + 2 + c.Rd() * Math.max(1, b.d / 2 - z1 - 3), 0.6 + c.Rd() * 0.3);
    return { h: 16.4 };
  };

  /* 寺社 — shrine: torii gate, worship hall with a hipped roof, stone path, trees */
  T.shrine = function (g, c, b) {
    const P = c.P, red = CE.C(c.S.id === 'A' ? '#dcb9ab' : c.S.id === 'C' ? '#ff5b36' : '#c33a28'), wood = CE.C(c.S.id === 'A' ? '#d8cfc0' : '#7a5b40'), roofC = CE.C(c.S.id === 'A' ? '#bfbab0' : c.S.id === 'C' ? '#5c6f8a' : '#3f4650');
    g.flat('wall', -b.w / 2 + 0.5, -b.d / 2 + 0.5, b.w / 2 - 0.5, b.d / 2 - 0.5, 0.04, CE.mul(P.path, 0.95));
    const tz = b.d / 2 - 2.5; for (const x of [-2.3, 2.3]) g.cyl('wall', x, 0, tz, 0.28, 0.24, 5, segs(c, 10), red);
    g.box('wall', -3.6, 4.4, tz - 0.35, 3.6, 4.9, tz + 0.35, red); g.box('wall', -4.2, 5.0, tz - 0.4, 4.2, 5.5, tz + 0.4, CE.mul(red, 0.4)); g.box('wall', -3, 3.6, tz - 0.2, 3, 3.9, tz + 0.2, red);
    g.flat('wall', -1.2, -b.d / 2 + 6, 1.2, tz, 0.06, CE.mul(P.walk, 0.9));
    const hz = -b.d / 2 + 3; g.box('wall', -4.5, 0, hz, 4.5, 0.8, hz + 7, CE.mul(P.walk, 0.8)); g.box('wall', -3.8, 0.8, hz + 0.6, 3.8, 4.2, hz + 6.4, wood);
    g.hip('metal', -6, hz - 1.2, 6, hz + 8.2, 4.2, 3.2, roofC);
    for (let i = 0; i < 10; i++) c.tree((c.Rd() < 0.5 ? -1 : 1) * (4 + c.Rd() * (b.w / 2 - 5)), 0, -b.d / 2 + 2 + c.Rd() * (b.d - 4), 0.7 + c.Rd() * 0.3);
    return { h: 7.4 };
  };

  /* コインパーキング: an open lot with bays and cars (keeps blocks from being solid) */
  T.parking = function (g, c, b) {
    const P = c.P; g.flat('wall', -b.w / 2 + 0.6, -b.d / 2 + 0.6, b.w / 2 - 0.6, b.d / 2 - 0.6, 0.05, P.asphalt2);
    for (let x = -b.w / 2 + 3; x < b.w / 2 - 1; x += 2.5) { if (c.lod === 0) { g.flat('wall', x - 0.06, -b.d / 2 + 1, x + 0.06, -b.d / 2 + 5.8, 0.07, P.mark); g.flat('wall', x - 0.06, b.d / 2 - 5.8, x + 0.06, b.d / 2 - 1, 0.07, P.mark); } if (c.Rd() < 0.55) c.car(x - 1.25, 0.05, -b.d / 2 + 3.4, 0); if (c.Rd() < 0.55) c.car(x - 1.25, 0.05, b.d / 2 - 3.4, 0); }
    if (c.lod === 0) g.box('metal', b.w / 2 - 2, 0, b.d / 2 - 1.2, b.w / 2 - 1.2, 1.4, b.d / 2 - 0.8, CE.C('#d6c34a'), null, 1);
    return { h: 1.5 };
  };

  /* ===== Phase 4: land lifecycle (vacant lot -> construction stages). Drawn over the whole lot, not the setback footprint ===== */
  const lotBox = b => { const L = b.lot || { w: b.w, d: b.d, off: 0 }; return { x0: -L.w / 2 + 0.6, x1: L.w / 2 - 0.6, z0: -L.d / 2 - L.off + 0.6, z1: L.d / 2 - L.off - 0.6 }; };
  /* the colour of the site board tells the state at a glance; the panel and the marker add text and an icon (never colour only) */
  A.LAND_BOARD = { none: '#2f6fb3', dd: '#e08a1e', land: '#c9a227', build: '#d8d4ca', halt: '#c0392b' };
  /* 更地 — graded soil, a low rope fence, weed patches and a site board facing the street */
  T.vacant = function (g, c, b) {
    const P = c.P, R = c.R, { x0, x1, z0, z1 } = lotBox(b), soil = CE.C(c.S.id === 'A' ? '#e2dccd' : c.S.id === 'C' ? '#8f8270' : '#a99a80');
    g.flat('wall', x0, z0, x1, z1, 0.06, soil);
    if (c.lod === 0) for (let i = 0; i < 6; i++) { const wx = x0 + 1 + R() * (x1 - x0 - 4), wz = z0 + 1 + R() * (z1 - z0 - 4), s = 1.2 + R() * 2.2; g.flat('green', wx, wz, Math.min(x1, wx + s), Math.min(z1, wz + s * 0.7), 0.08, CE.vary(P.grass, R, 0.08)); }
    const post = CE.C('#e9e6de'), rope = CE.C('#d3b23a');
    if (c.lod === 0) { const pts = []; for (let x = x0; x <= x1 + 0.01; x += Math.max(2.5, (x1 - x0) / Math.round((x1 - x0) / 3))) pts.push([x, z0], [x, z1]); for (let z = z0; z <= z1 + 0.01; z += Math.max(2.5, (z1 - z0) / Math.round((z1 - z0) / 3))) pts.push([x0, z], [x1, z]);
      for (const [x, z] of pts) g.box('wall', x - 0.08, 0, z - 0.08, x + 0.08, 0.9, z + 0.08, post, null, 1);
      for (const [a, bb] of [[[x0, z0], [x1, z0]], [[x1, z0], [x1, z1]], [[x1, z1], [x0, z1]], [[x0, z1], [x0, z0]]]) g.beam('metal', [a[0], 0.8, a[1]], [bb[0], 0.8, bb[1]], 0.05, 0.05, rope); }
    else if (c.lod === 1) for (const [a, bb] of [[[x0, z0], [x1, z0]], [[x1, z0], [x1, z1]], [[x1, z1], [x0, z1]], [[x0, z1], [x0, z0]]]) g.box('wall', Math.min(a[0], bb[0]) - 0.06, 0, Math.min(a[1], bb[1]) - 0.06, Math.max(a[0], bb[0]) + 0.06, 0.8, Math.max(a[1], bb[1]) + 0.06, post, null, 1);
    const ph = (b.land && b.land.phase) || 'none', bc = CE.C(A.LAND_BOARD[ph] || A.LAND_BOARD.none), bx = x1 - 3.2;
    if (c.lod < 2) { g.box('wall', bx - 0.06, 0, z1 - 0.3, bx + 0.06, 1.2, z1 - 0.2, CE.C('#5b5f64'), null, 1); g.box('wall', bx + 2.4 - 0.06, 0, z1 - 0.3, bx + 2.4 + 0.06, 1.2, z1 - 0.2, CE.C('#5b5f64'), null, 1); }
    g.box('wall', bx - 0.3, 1.2, z1 - 0.35, bx + 2.7, 2.9, z1 - 0.15, bc, CE.mul(bc, 0.6), 1);
    if (c.lod === 0) g.box('wall', bx, 1.55, z1 - 0.14, bx + 2.4, 1.85, z1 - 0.1, [0.97, 0.97, 0.95], null, 0);
    return { h: 3 };
  };
  /* hoarding around the lot (street side has a gate), coloured warning band when work is halted */
  const hoarding = (g, c, b, halt) => {
    const { x0, x1, z0, z1 } = lotBox(b), fence = CE.C(c.S.id === 'A' ? '#f0eee8' : '#e8e6df'), H = 3, gx = Math.min(4, (x1 - x0) * 0.2);
    g.box('wall', x0, 0, z0, x1, H, z0 + 0.2, fence, null, 1); g.box('wall', x0, 0, z0, x0 + 0.2, H, z1, fence, null, 1); g.box('wall', x1 - 0.2, 0, z0, x1, H, z1, fence, null, 1);
    g.box('wall', x0, 0, z1 - 0.2, -gx, H, z1, fence, null, 1); g.box('wall', gx, 0, z1 - 0.2, x1, H, z1, fence, null, 1);
    if (c.lod < 2) g.box('metal', -gx, 0, z1 - 0.15, gx, H - 0.2, z1 - 0.05, CE.C(halt ? '#9a9c9f' : '#7f8a93'), null, 1); /* gate (closed and grey when halted) */
    if (halt) { const red = CE.C('#c0392b'), yel = CE.C('#f2c94c'); g.box('wall', x0, H - 0.9, z1 + 0.01, -gx, H - 0.2, z1 + 0.08, red, null, 0); g.box('wall', gx, H - 0.9, z1 + 0.01, x1, H - 0.2, z1 + 0.08, red, null, 0);
      g.box('wall', x0 - 0.08, H - 0.9, z0 - 0.08, x1 + 0.08, H - 0.2, z0 + 0.28, red, null, 0); g.box('wall', x0 - 0.08, H - 0.9, z0, x0 + 0.28, H - 0.2, z1, red, null, 0); g.box('wall', x1 - 0.28, H - 0.9, z0, x1 + 0.08, H - 0.2, z1, red, null, 0); /* the warning band is seen from every side */
      if (c.lod === 0) for (let x = x0 + 0.5; x < x1 - 0.5; x += 1.6) if (Math.abs(x) > gx) g.box('wall', x, H - 0.85, z1 + 0.09, x + 0.7, H - 0.25, z1 + 0.11, yel, null, 0);
      g.box('wall', -2.2, H + 0.2, z1 - 0.1, 2.2, H + 2.0, z1 + 0.1, red, CE.mul(red, 0.6), 1); if (c.lod < 2) g.box('wall', -1.6, H + 0.6, z1 + 0.11, 1.6, H + 1.6, z1 + 0.15, [0.97, 0.97, 0.95], null, 0); }
    return { x0, x1, z0, z1 };
  };
  const craneAt = (g, c, mx, mz, H, jl, halt, hookY) => {
    const yel = CE.C(c.S.id === 'A' ? '#efe9dc' : '#e8b420');
    if (c.lod === 0) { for (const [ox, oz] of [[-0.9, -0.9], [0.9, -0.9], [0.9, 0.9], [-0.9, 0.9]]) g.beam('metal', [mx + ox, 0, mz + oz], [mx + ox, H, mz + oz], 0.22, 0.22, yel); for (let y = 0; y < H; y += 3) g.beam('metal', [mx - 0.9, y, mz - 0.9], [mx + 0.9, y + 3, mz + 0.9], 0.12, 0.12, yel); }
    else g.box('metal', mx - 0.9, 0, mz - 0.9, mx + 0.9, H, mz + 0.9, yel, null, 1);
    g.beam('metal', [mx, H, mz], [mx + jl, H, mz + 2], 1.0, 1.2, yel); g.beam('metal', [mx, H, mz], [mx - 10, H, mz - 0.5], 1.0, 1.2, yel); g.box('wall', mx - 10, H - 2.5, mz - 1.5, mx - 7, H - 0.4, mz + 1, CE.C('#8b8f93'));
    g.box('metal', mx - 1.2, H - 3, mz - 1.2, mx + 1.2, H - 0.5, mz + 1.2, CE.C(halt ? '#b9bcc0' : '#e8e8e2'), null, 0);
    if (c.lod === 0) g.beam('metal', [mx + jl * 0.6, H - 0.5, mz + 1.2], [mx + jl * 0.6, hookY, mz + 1.2], 0.06, 0.06, CE.C('#30343a'));
  };
  /* 工事中（Phase 4）— stages follow the economy's progress only: 0-25% site prep and foundations, 25-70% structural frame,
     70-100% finishing (the planned building with scaffold coming down), then the completed model replaces it */
  T.devsite = function (g, c, b) {
    const R = c.R, p = CE.clamp(b.progress || 0, 0, 1), halt = !!b.halt, F = Math.max(1, b.planFloors || 1), fh = b.plan === 'condo' || b.plan === 'apartment' ? 3.1 : 4;
    const { x0, x1, z0, z1 } = hoarding(g, c, b, halt), conc = CE.C(c.S.id === 'C' ? '#d9d4c5' : '#b9b5ac'), soilC = CE.C(c.S.id === 'A' ? '#d8cfbe' : '#8c7a60');
    const fx0 = -b.w / 2 + 1, fx1 = b.w / 2 - 1, fz0 = -b.d / 2 + 1, fz1 = b.d / 2 - 1, topH = F * fh + 6;
    g.flat('wall', x0 + 0.2, z0 + 0.2, x1 - 0.2, z1 - 0.2, 0.05, soilC);
    let h = 3.2, stage;
    if (p < 0.25) { stage = 'found'; const k = p / 0.25;
      g.flat('wall', fx0, fz0, fx1, fz1, 0.07, CE.mul(soilC, 0.7)); /* excavation */
      const nx = Math.max(2, Math.round((fx1 - fx0) / 6)), nz = Math.max(2, Math.round((fz1 - fz0) / 6)), n = Math.round(nx * nz * k);
      for (let i = 0, m = 0; i < nx; i++) for (let j = 0; j < nz; j++, m++) if (m < Math.max(1, n)) { const x = fx0 + (i + 0.5) * (fx1 - fx0) / nx, z = fz0 + (j + 0.5) * (fz1 - fz0) / nz; g.box('wall', x - 1.1, 0, z - 1.1, x + 1.1, 0.4 + 0.8 * k, z + 1.1, conc, null, 1); }
      if (k > 0.6) g.box('wall', fx0, 0, fz0, fx1, 0.35, fz1, conc, null, 1); /* base slab */
      if (c.lod < 2) { const rx = fx1 - 3, rz = fz0 + 3; g.box('metal', rx - 1.6, 0, rz - 1.2, rx + 1.6, 1.4, rz + 1.2, CE.C('#3d4650'), null, 1); g.box('metal', rx - 0.3, 1.4, rz - 0.3, rx + 0.3, 17, rz + 0.3, CE.C('#e8b420'), null, 1); h = 17; } /* piling rig */
    } else if (p < 0.7) { stage = 'frame'; const k = (p - 0.25) / 0.45, fl = Math.max(1, Math.round(F * k)), y1 = fl * fh;
      g.box('wall', fx0, 0, fz0, fx1, 0.35, fz1, conc, null, 1);
      for (let i = 1; i <= fl; i++) g.box('wall', fx0, i * fh - 0.35, fz0, fx1, i * fh, fz1, conc, null, i === fl ? 0 : 3);
      const sx = Math.max(2, Math.round((fx1 - fx0) / 7)), sz = Math.max(2, Math.round((fz1 - fz0) / 7));
      if (c.lod < 2) for (let i = 0; i <= sx; i++) for (let j = 0; j <= sz; j++) { const x = fx0 + i * (fx1 - fx0) / sx, z = fz0 + j * (fz1 - fz0) / sz; g.box('wall', x - 0.4, 0, z - 0.4, x + 0.4, y1, z + 0.4, conc, null, 3); }
      else g.box('wall', fx0 + 0.4, 0, fz0 + 0.4, fx1 - 0.4, y1, fz1 - 0.4, CE.mul(conc, 0.8), null, 1);
      const net = CE.C(halt ? '#5d6b63' : c.S.id === 'C' ? '#7fc89a' : '#6c8f78');
      g.box('glass', fx0 - 1, Math.max(0, y1 - 3 * fh), fz1 + 0.6, fx1 + 1, y1 + 1.5, fz1 + 0.9, net, null, 0); /* scaffold net on the street side, on the top floors being cast (the frame stays visible below and from the sides) */
      if (c.lod === 0) for (const x of [fx0 - 0.8, fx1 + 0.8]) for (let y = fh; y <= y1 + 0.1; y += fh) g.box('metal', x - 0.05, y - 0.05, fz0 - 0.8, x + 0.05, y + 0.05, fz1 + 0.8, CE.C('#8a8f96'), null, 0); /* scaffold ledgers on the sides */
      const H = topH + 14; craneAt(g, c, fx0 - 2.4, fz0 + 2, H, Math.min(40, b.w * 0.85), halt, halt ? 0.5 : y1 + 6); h = H + 1;
    } else { stage = 'finish'; const k = (p - 0.7) / 0.3, fn = b.planFn;
      const r = fn ? fn(g, c, Object.assign({}, b, { floors: F, owned: false })) || { h: topH } : { h: topH }; h = r.h;
      const net = CE.C(halt ? '#5d6b63' : c.S.id === 'C' ? '#7fc89a' : '#6c8f78'), cov = 1 - 0.85 * k, ny = h * cov; /* scaffold removed top-down */
      if (ny > 3) { g.box('glass', fx0 - 1.2, 0, fz1 + 0.8, fx1 + 1.2, ny, fz1 + 1.1, net, null, 0); if (c.lod < 2) { g.box('glass', fx0 - 1.2, 0, fz0 - 1.1, fx0 - 0.9, ny, fz1 + 1.1, net, null, 0); g.box('glass', fx1 + 0.9, 0, fz0 - 1.1, fx1 + 1.2, ny, fz1 + 1.1, net, null, 0); } }
      if (k < 0.6) { const H = h + 12; craneAt(g, c, fx0 - 2.4, fz0 + 2, H, Math.min(40, b.w * 0.85), halt, halt ? 0.5 : h + 4); h = H + 1; }
    }
    if (c.lod < 2) for (let i = 0; i < 2; i++) g.box('wall', x1 - 7.5, i * 2.7, z0 + 0.6, x1 - 1, i * 2.7 + 2.5, z0 + 2.8, CE.C(i % 2 ? '#e9e5dc' : '#d9d3c6'), null, 1); /* site office */
    void R; return { h, stage };
  };
})();

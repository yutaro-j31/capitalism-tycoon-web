/* =====================================================================
   Tokyo-only assets: landmarks and regional details.
   Kept out of the shared kit so other cities never inherit them.
   Scale: real heights compressed (~0.85-0.6) so they read with the
   compressed city, but the members keep real proportions.
   ===================================================================== */
'use strict';
CE.TOKYO_ASSETS = {};
(function () {
  const T = CE.TOKYO_ASSETS, A = CE.ASSETS, Geo = CE.Geo, mul = CE.mul;

  /* 東京タワー — four-legged steel lattice, arches at the base, two observation decks,
     antenna; international-orange and white bands; floodlit at night */
  T.tokyoTower = function (g, c) {
    const P = c.P, H = 232, hw = y => 2.0 + 36 * Math.pow(Math.max(0, 1 - y / 238), 1.75);
    const O = P.towerOrange, W = P.towerWhite, bandH = 280 / 11;
    const colAt = y => (Math.floor(y / bandH) % 2 === 0 ? O : W);
    const emAt = y => mul(CE.C('#ff8a3d'), 0.85 * (y < 120 ? 1 : 0.9));
    const L = c.lod || 0, thick = L === 2 ? 1.5 : 1, rings = L === 2 ? [0, 22, 52, 90, 120, 152, 188, 214, 232] : [0, 10, 22, 36, 52, 70, 90, 108, 120, 136, 152, 170, 188, 200, 214, 232];
    const corner = (y, sx, sz) => [sx * hw(y), y, sz * hw(y)];
    const C4 = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
    /* legs */
    for (let k = 0; k + 1 < rings.length; k++) {
      const ya = rings[k], yb = rings[k + 1], w = (2.6 * (1 - ya / 280) + 0.5) * thick, ym = (ya + yb) / 2;
      for (const [sx, sz] of C4) g.beam('metal', corner(ya, sx, sz), corner(yb, sx, sz), w, w, colAt(ym), emAt(ym));
    }
    /* faces: horizontals + X bracing, denser where the panel is wide */
    const faces = [[[1, 1], [-1, 1]], [[-1, 1], [-1, -1]], [[-1, -1], [1, -1]], [[1, -1], [1, 1]]];
    for (let k = 1; k + 1 < rings.length; k++) {
      const ya = rings[k], yb = rings[k + 1], wa = hw(ya), wb = hw(yb), nsub = L === 2 ? 1 : Math.max(1, Math.ceil(wa * 2 / (L === 1 ? 26 : 16))), th = Math.max(0.35, 1.0 * (1 - ya / 260)) * thick, ym = (ya + yb) / 2;
      for (const [[ax, az], [bx, bz]] of faces) {
        const P0 = t => [CE.lerp(ax, bx, t) * wa, ya, CE.lerp(az, bz, t) * wa], P1 = t => [CE.lerp(ax, bx, t) * wb, yb, CE.lerp(az, bz, t) * wb];
        g.beam('metal', P0(0), P0(1), th, th, colAt(ya), emAt(ya));
        for (let s = 0; s < nsub; s++) { const t0 = s / nsub, t1 = (s + 1) / nsub; g.beam('metal', P0(t0), P1(t1), th * 0.8, th * 0.8, colAt(ym), emAt(ym)); g.beam('metal', P0(t1), P1(t0), th * 0.8, th * 0.8, colAt(ym), emAt(ym)); }
      }
    }
    /* arches between the feet */
    for (const [[ax, az], [bx, bz]] of faces) {
      let prev = null;
      const NA = L === 0 ? 16 : L === 1 ? 10 : 6; for (let i = 0; i <= NA; i++) {
        const t = i / NA, y = 30 * Math.sin(Math.PI * t) * 0.96, w = hw(y) * 0.985, p = [CE.lerp(ax, bx, t) * w, y, CE.lerp(az, bz, t) * w];
        if (prev) g.beam('metal', prev, p, 1.6, 1.6, O, emAt(10)); prev = p;
      }
    }
    /* main deck (two storeys) and top deck */
    const md = hw(120) + 5.5; g.cyl('wall', 0, 112, 0, md, md, 1.2, 8, W); if (L < 2) { g.cyl('glass', 0, 113.2, 0, md - 0.3, md - 0.3, 5.5, 8, CE.mul(P.glass[0] || P.glass, 0.9), A.lit(c, 1.3), false);
    g.cyl('wall', 0, 118.7, 0, md, md, 0.8, 8, W, null, false); g.cyl('glass', 0, 119.5, 0, md - 0.6, md - 0.6, 4.5, 8, CE.mul(P.glass[0] || P.glass, 0.9), A.lit(c, 1.3), false); g.cyl('wall', 0, 124, 0, md + 0.4, md - 1, 1.6, 8, W); } else g.cyl('glass', 0, 113.2, 0, md - 0.3, md - 0.3, 12.4, 8, CE.mul(P.glass[0] || P.glass, 0.9), A.lit(c, 1.3));
    const td = hw(200) + 3.5; g.cyl('wall', 0, 197, 0, td, td, 0.8, 8, W); g.cyl('glass', 0, 197.8, 0, td - 0.2, td - 0.2, 4, 8, CE.mul(P.glass[0] || P.glass, 0.9), A.lit(c, 1.3), false); g.cyl('wall', 0, 201.8, 0, td + 0.2, td - 0.6, 1.2, 8, W);
    /* antenna mast with bands */
    for (let i = 0; i < 8; i++) { const y0 = H + i * 6, r0 = 1.5 - i * 0.14, r1 = 1.5 - (i + 1) * 0.14; g.cyl('metal', 0, y0, 0, r0, r1, 6, 8, i % 2 ? W : O, emAt(250), i === 7); }
    g.boxc('wall', 0, H + 48, 0, 0.6, 0.6, 0.6, CE.C('#aa1111'), CE.C('#ff2a1a'));
    /* foot building */
    if (L === 2) return { h: H + 48 };
    A.ribbon(g, c, -26, 26, -22, 22, 0, 4, 4.4, { wall: CE.vary(P.walls[0] || P.walls, c.R, 0.02), glass: P.glass[0] || P.glass, frame: P.frame, bay: 3, lit: 0.7 });
    A.roof(g, c, -26, 26, -22, 22, 17.6, { mech: 0.2, ac: 6 });
    return { h: H + 48 };
  };

  /* 東京スカイツリー — triangular base morphing into a circular lattice, two observation decks, antenna */
  T.skytree = function (g, c) {
    const P = c.P, col = P.skytree, Hl = 300, L = c.lod || 0, N = L === 2 ? 6 : 12, Rt = 18, thick = L === 2 ? 1.6 : 1;
    const em = CE.mul(CE.C('#7fc4ff'), 0.55), emP = CE.mul(CE.C('#b58cff'), 0.7);
    const rC = y => CE.lerp(Rt * 0.74, 6.2, Math.pow(y / Hl, 0.82));
    const rT = th => { const a = ((th - Math.PI / 2) % (2 * Math.PI / 3) + 2 * Math.PI / 3) % (2 * Math.PI / 3); return Rt * 0.5 / Math.cos(a - Math.PI / 3); };
    const pt = (i, y) => { const th = i / N * Math.PI * 2 + Math.PI / 2, s = CE.smooth(0, 170, y), r = CE.lerp(Math.min(rT(th), Rt), rC(y), s); return [Math.cos(th) * r, y, Math.sin(th) * r]; };
    const ys = []; for (let y = 0; y <= Hl; y += L === 0 ? 15 : L === 1 ? 20 : 30) ys.push(y);
    for (let k = 0; k + 1 < ys.length; k++) {
      const ya = ys[k], yb = ys[k + 1], th = Math.max(0.45, 1.5 * (1 - ya / Hl)) * thick, e = ya > 200 && ya < 240 ? emP : em;
      for (let i = 0; i < N; i++) {
        const leg = i % (N / 3) === 0 && ya < 200;
        g.beam('metal', pt(i, ya), pt(i, yb), leg ? th * 2.2 : th, leg ? th * 2.2 : th, col, e);
        g.beam('metal', pt(i, ya), pt(i + 1, yb), th * 0.7, th * 0.7, col, e);
        if (L < 2) g.beam('metal', pt(i + 1, ya), pt(i, yb), th * 0.7, th * 0.7, col, e);
        if (k % 2 === 0 && L < 2) g.beam('metal', pt(i, ya), pt(i + 1, ya), th * 0.7, th * 0.7, col, e);
      }
    }
    g.cyl('wall', 0, 0, 0, 5, 4, Hl, 12, CE.mul(col, 0.95));
    /* Tembo deck */
    const gl = CE.mul(P.glass[0] || P.glass, 0.95);
    const sg = A.segs(c, 24); g.lathe('wall', 0, 0, [[6, 196], [15.5, 204]], sg, col); g.cyl('glass', 0, 204, 0, 15.5, 15.5, 4.5, sg, gl, A.lit(c, 1.3), false); g.cyl('wall', 0, 208.5, 0, 15.8, 15.8, 0.8, sg, col, null, false);
    g.cyl('glass', 0, 209.3, 0, 15.5, 15.5, 4.5, sg, gl, A.lit(c, 1.3), false); g.cyl('wall', 0, 213.8, 0, 15.8, 15.8, 0.8, sg, col, null, false); g.cyl('glass', 0, 214.6, 0, 15.2, 15.2, 4, sg, gl, A.lit(c, 1.2), false); g.lathe('wall', 0, 0, [[15.5, 218.6], [8, 224]], sg, col);
    /* Tembo galleria (spiral glass) */
    g.lathe('wall', 0, 0, [[6, 258], [11, 262]], 20, col); g.cyl('glass', 0, 262, 0, 11, 10.6, 6, 20, gl, A.lit(c, 1.2), false); g.lathe('wall', 0, 0, [[11, 268], [6.5, 272]], 20, col);
    /* gain tower */
    for (let i = 0; i < 10; i++) { const y0 = Hl + i * 8, r0 = 3.2 - i * 0.22, r1 = 3.2 - (i + 1) * 0.22; g.cyl('metal', 0, y0, 0, r0, r1, 8, 10, i % 2 ? col : CE.mul(col, 0.88), em, i === 9); }
    g.boxc('wall', 0, Hl + 80, 0, 0.6, 0.6, 0.6, CE.C('#aa1111'), CE.C('#ff2a1a'));
    return { h: Hl + 80 };
  };

  /* 東京駅 (丸の内駅舎) — red brick with white stone bands, central pavilion, domes at both ends */
  T.tokyoStation = function (g, c, b) {
    const P = c.P, R = c.R, brick = CE.vary(P.brick[0] || P.brick, R, 0.02), trim = CE.C(c.S.id === 'C' ? '#ffffff' : c.S.id === 'A' ? '#f6f4ef' : '#e9e2d3'), slate = CE.C(c.S.id === 'A' ? '#bdbab3' : c.S.id === 'C' ? '#4f5d78' : '#3c4048'), glass = CE.mul(P.glass[0] || P.glass, 0.85);
    const L = b.w - 2, D = Math.min(b.d - 6, 18), x0 = -L / 2, x1 = L / 2, z0 = -b.d / 2 + 1, z1 = z0 + D, H = 3 * 4.6;
    const o = { wall: brick, trim, glass, frame: trim, bay: 3.4, winW: 0.42, winH: 0.6, lit: 0.65, sill: true };
    A.brick(g, c, x0 + 12, x1 - 12, z0, z1, 0, 3, 4.6, o);
    g.hip('metal', x0 + 12, z0, x1 - 12, z1, H, 4.2, slate);
    if (c.lod === 0) for (let x = x0 + 16; x < x1 - 14; x += 7) { g.box('wall', x - 0.9, H + 0.4, z1 - 1.6, x + 0.9, H + 2.2, z1 - 0.4, trim); g.gable('metal', x - 1.1, z1 - 1.8, x + 1.1, z1 - 0.2, H + 2.2, 0.9, false, slate); } /* dormers */
    /* central pavilion */
    A.brick(g, c, -9, 9, z0 - 1, z1 + 2, 0, 4, 4.6, o); g.hip('metal', -9.5, z0 - 1.5, 9.5, z1 + 2.5, 18.4, 4.5, slate);
    g.box('metal', -6, 5, z1 + 2, 6, 5.4, z1 + 5, P.metal, null, 0);
    /* end pavilions with octagonal domes */
    for (const ex of [x0 + 6, x1 - 6]) {
      A.brick(g, c, ex - 7, ex + 7, z0 - 1, z1 + 2.5, 0, 3, 4.6, o);
      const cz = (z0 + z1) / 2 + 0.6;
      g.cyl('wall', ex, H, cz, 7.6, 7.6, 1.0, 8, trim);
      g.cyl('wall', ex, H + 1, cz, 7.0, 7.0, 3.2, 8, brick, null, false);
      if (c.lod < 2) for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * Math.PI * 2; g.quad('glass', [ex + Math.cos(a - 0.15) * 7.05, H + 1.6, cz + Math.sin(a - 0.15) * 7.05], [ex + Math.cos(a + 0.15) * 7.05, H + 1.6, cz + Math.sin(a + 0.15) * 7.05], [ex + Math.cos(a + 0.15) * 7.05, H + 3.6, cz + Math.sin(a + 0.15) * 7.05], [ex + Math.cos(a - 0.15) * 7.05, H + 3.6, cz + Math.sin(a - 0.15) * 7.05], [Math.cos(a), 0, Math.sin(a)], glass, A.lit(c)); }
      g.lathe('metal', ex, cz, [[7.4, H + 4.2], [7.0, H + 6.5], [5.6, H + 9.5], [3.2, H + 11.8], [1.0, H + 12.8]], 8, slate);
      g.cyl('wall', ex, H + 12.6, cz, 1.0, 0.8, 2.2, 8, trim); g.lathe('metal', ex, cz, [[1.1, H + 14.8], [0.05, H + 17]], 8, slate);
      g.box('metal', ex - 4.5, 4.8, z1 + 2.5, ex + 4.5, 5.2, z1 + 5.5, P.metal, null, 0);
    }
    return { h: H + 17 };
  };

  /* 東京都庁 — granite grid slab that splits into twin towers with rotated caps; colonnaded citizens' plaza */
  T.tocho = function (g, c, b) {
    const P = c.P, R = c.R, gran = CE.C(c.S.id === 'A' ? '#dcd8cf' : c.S.id === 'C' ? '#d3dbe6' : '#a3a6a5'), fin = CE.mul(gran, 0.8), glass = CE.mul(P.glass[0] || P.glass, 0.8);
    const w = Math.min(b.w - 8, 50), d = Math.min(b.d * 0.42, 34), z0 = -b.d / 2 + 4, z1 = z0 + d;
    let y = A.grid(g, c, -w / 2, w / 2, z0, z1, 0, 32, 4.2, { wall: gran, glass, frame: fin, bay: 3.2, lit: 0.55, fin: 0.55 });
    g.box('wall', -w / 2 - 0.4, y, z0 - 0.4, w / 2 + 0.4, y + 1.2, z1 + 0.4, fin, null, 1); y += 1.2;
    for (const sx of [-1, 1]) {
      const cx = sx * (w / 2 - 10), cz = (z0 + z1) / 2;
      const t1 = A.grid(g, c, cx - 10, cx + 10, cz - 10, cz + 10, y, 12, 4.2, { wall: gran, glass, frame: fin, bay: 3.2, lit: 0.5, fin: 0.5 });
      g.push(); g.translate(cx, 0, cz); g.rotateY(Math.PI / 4);
      const t2 = A.grid(g, c, -8, 8, -8, 8, t1, 5, 4.2, { wall: gran, glass, frame: fin, bay: 3.2, lit: 0.45, fin: 0.5 });
      g.box('wall', -8.6, t2, -8.6, 8.6, t2 + 1.2, 8.6, fin, null, 1); A.roof(g, c, -8, 8, -8, 8, t2 + 1.2, { parapet: false, antenna: 14, heli: false });
      g.pop();
    }
    /* citizens' plaza with a curved colonnade */
    const pz = z1 + 8, pr = Math.min(b.w / 2 - 3, 26);
    g.flat('wall', -b.w / 2 + 2, z1, b.w / 2 - 2, b.d / 2 - 2, 0.06, CE.mul(P.plaza, 0.97));
    for (let i = 0; i <= 14; i++) { const a = Math.PI * (0.08 + 0.84 * i / 14), x = Math.cos(a) * pr, z = pz + Math.sin(a) * pr * 0.75; if (z > b.d / 2 - 3) continue; g.cyl('wall', x, 0, z, 0.7, 0.7, 9, 10, gran); }
    let prev = null; for (let i = 0; i <= 28; i++) { const a = Math.PI * (0.08 + 0.84 * i / 28), p = [Math.cos(a) * pr, 9, pz + Math.sin(a) * pr * 0.75]; if (p[2] > b.d / 2 - 3) { prev = null; continue; } if (prev) g.beam('wall', prev, p, 1.6, 1.0, fin); prev = p; }
    return { h: y + 12 * 4.2 + 5 * 4.2 + 16 };
  };

  /* レインボーブリッジ — double-deck suspension bridge, white portal towers, catenary cables, lit at night */
  T.rainbowBridge = function (g, c, s) {
    const P = c.P, white = CE.C(c.S.id === 'A' ? '#f4f2ee' : '#f1f1ee'), grey = CE.mul(white, 0.86), cableEm = CE.mul(CE.C('#e8f1ff'), 0.9);
    const { xa, xb, z, deck, t1, t2, H } = s, hw = 14, L = c.lod || 0, tStep = L === 0 ? 8 : L === 1 ? 16 : 32, cStep = L === 0 ? 3 : L === 1 ? 6 : 12, sStep = L === 0 ? 6 : L === 1 ? 12 : 24;
    /* decks and truss */
    g.box('wall', xa, deck, z - hw, xb, deck + 1.4, z + hw, grey, null, 0);
    g.box('wall', xa, deck - 8, z - hw + 3, xb, deck - 7, z + hw - 3, grey, null, 0);
    for (const sz of [-1, 1]) {
      const zz = z + sz * (hw - 2.6);
      g.beam('wall', [xa, deck, zz], [xb, deck, zz], 0.8, 0.8, white); g.beam('wall', [xa, deck - 7.5, zz], [xb, deck - 7.5, zz], 0.8, 0.8, white);
      for (let x = xa; x < xb - 1; x += tStep) { g.beam('wall', [x, deck - 7.5, zz], [x, deck, zz], 0.5, 0.5, white); g.beam('wall', [x, deck - 7.5, zz], [x + tStep, deck, zz], 0.45, 0.45, white); }
      g.box('wall', xa, deck + 1.4, zz + sz * 2.1 - 0.15, xb, deck + 2.5, zz + sz * 2.1 + 0.15, white, null, 0);
    }
    /* road markings on the upper deck */
    if (L === 0) for (let x = xa + 2; x < xb - 2; x += 8) for (const lz of [-7, -3.5, 3.5, 7]) g.flat('mark', x, z + lz - 0.08, x + 4, z + lz + 0.08, deck + 1.42, P.mark);
    /* towers */
    for (const tx of [t1, t2]) {
      for (const sz of [-1, 1]) { g.box('wall', tx - 2.6, -2, z + sz * 16 - 2.6, tx + 2.6, H, z + sz * 16 + 2.6, white, null, 1); }
      for (const yy of [deck - 9, deck + 22, H - 10, H - 2]) g.box('wall', tx - 2.2, yy, z - 16, tx + 2.2, yy + 3.2, z + 16, white, null, 0);
      g.boxc('wall', tx, -4, z, 12, 3, 40, CE.mul(grey, 0.8));
      for (const sz of [-1, 1]) g.boxc('wall', tx, H, z + sz * 16, 1, 1, 1, CE.C('#aa1111'), CE.C('#ff2a1a'));
    }
    /* anchorages */
    for (const ax of [xa, xb]) g.boxc('wall', ax, -2, z, 16, deck + 4, 34, CE.mul(grey, 0.9));
    /* cables + suspenders */
    const sag = deck + 6, cableY = x => {
      if (x <= t1) { const t = (x - xa) / (t1 - xa); return CE.lerp(deck + 4, H, t) - Math.sin(Math.PI * t) * 6; }
      if (x >= t2) { const t = (x - t2) / (xb - t2); return CE.lerp(H, deck + 4, t) - Math.sin(Math.PI * t) * 6; }
      const t = (x - t1) / (t2 - t1); return sag + (H - sag) * Math.pow(2 * t - 1, 2);
    };
    for (const sz of [-1, 1]) {
      const zz = z + sz * 16; let prev = null;
      for (let x = xa; x <= xb + 0.01; x += cStep) { const p = [x, cableY(x), zz]; if (prev) g.beam('metal', prev, p, 0.9, 0.9, white, cableEm); prev = p; }
      for (let x = xa + sStep; x < xb - 3; x += sStep) { if (Math.abs(x - t1) < 3 || Math.abs(x - t2) < 3) continue; g.beam('metal', [x, deck + 1.4, zz], [x, cableY(x), zz], 0.22, 0.22, grey); }
    }
  };
})();

/* register as Tokyo's city-specific asset set (landmarks); the generator looks assets up by city id */
CE.CITY_ASSETS = CE.CITY_ASSETS || {}; CE.CITY_ASSETS.tokyo = CE.TOKYO_ASSETS;

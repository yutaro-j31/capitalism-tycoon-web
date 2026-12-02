/* =====================================================================
   Regional asset kit: JAPAN (used by Tokyo; Osaka etc. would reuse it).
   Registered into CE.ASSETS.types like the common kit, but kept apart so
   a city outside Japan never inherits Japanese building forms.
   Same LOD contract as the common kit: structure from c.R only.
   ===================================================================== */
'use strict';
(function () {
  const A = CE.ASSETS, T = A.types, V = CE.vary, mul = CE.mul;
  /* 学校 — an L of 3-4 storey classroom wings, a gym, and the sandy schoolyard (校庭) with a running track */
  T.school = function (g, c, b) {
    const R = c.R, P = c.P, wall = V(CE.C(c.S.id === 'C' ? '#f4efe3' : c.S.id === 'A' ? '#efebe3' : '#dcd6c8'), R, 0.03), glass = A.col(c, 'glass'), frame = V(P.frame, R, 0.04);
    const x0 = -b.w / 2 + 1, x1 = b.w / 2 - 1, z0 = -b.d / 2 + 1, z1 = b.d / 2 - 1, n = 3 + (R() < 0.5 ? 1 : 0), fh = 3.6, wing = Math.min(12, b.d * 0.3);
    const yard = CE.C(c.S.id === 'C' ? '#e8cf9a' : c.S.id === 'A' ? '#e6ddcc' : '#b99b74');
    /* classroom wing along the back, a shorter wing down one side */
    let top = A.ribbon(g, c, x0, x1, z0, z0 + wing, 0, n, fh, { wall, glass, frame, bay: 3.2, lit: 0.35 });
    A.roof(g, c, x0, x1, z0, z0 + wing, top, { mech: 0.12, ac: 3, frame: wall });
    const side = R() < 0.5 ? -1 : 1, sx0 = side < 0 ? x0 : x1 - wing, sx1 = sx0 + wing;
    A.ribbon(g, c, sx0, sx1, z0 + wing, z0 + wing + Math.min(24, b.d * 0.45), 0, n - 1, fh, { wall, glass, frame, bay: 3.2, lit: 0.35 });
    /* gym: a barrel-roofed hall in the corner */
    const gx0 = side < 0 ? x1 - 22 : x0, gx1 = gx0 + 22, gz1 = z0 + wing + 18;
    if (b.w > 44) { g.box('wall', gx0, 0, z0 + wing + 2, gx1, 8, gz1, mul(wall, 0.95), null, 1); for (let k = 0; k < 6; k++) { const a0 = k / 6 * Math.PI, a1 = (k + 1) / 6 * Math.PI, r = (gz1 - z0 - wing - 2) / 2, cz = (z0 + wing + 2 + gz1) / 2; g.quad('roof', [gx0, 8 + Math.sin(a0) * 2.5, cz - Math.cos(a0) * r], [gx1, 8 + Math.sin(a0) * 2.5, cz - Math.cos(a0) * r], [gx1, 8 + Math.sin(a1) * 2.5, cz - Math.cos(a1) * r], [gx0, 8 + Math.sin(a1) * 2.5, cz - Math.cos(a1) * r], [0, 1, -Math.cos((a0 + a1) / 2)], CE.C(c.S.id === 'C' ? '#7fb3d6' : '#6f8790')); } }
    /* schoolyard with an oval track (a few laps of white lines), goal posts, a fence */
    const yx0 = x0 + 2, yx1 = x1 - 2, yz0 = Math.max(z0 + wing + 4, gz1 + 2), yz1 = z1 - 1;
    if (yz1 - yz0 > 12) {
      g.flat('green', yx0, yz0, yx1, yz1, 0.06, yard);
      if (c.lod < 2) { const cx = (yx0 + yx1) / 2, cz = (yz0 + yz1) / 2, rx = (yx1 - yx0) / 2 - 3, rz = (yz1 - yz0) / 2 - 2.5, N = c.lod ? 16 : 28;
        for (let i = 0; i < N; i++) { const a0 = i / N * Math.PI * 2, a1 = (i + 1) / N * Math.PI * 2; g.beam('mark', [cx + Math.cos(a0) * rx, 0.08, cz + Math.sin(a0) * rz], [cx + Math.cos(a1) * rx, 0.08, cz + Math.sin(a1) * rz], 0.18, 0.01, P.mark); }
        if (c.lod === 0) for (const sx of [-1, 1]) { const gx = cx + sx * (rx - 4); g.beam('metal', [gx, 0, cz - 2.5], [gx, 2.4, cz - 2.5], 0.12, 0.12, P.mark); g.beam('metal', [gx, 0, cz + 2.5], [gx, 2.4, cz + 2.5], 0.12, 0.12, P.mark); g.beam('metal', [gx, 2.4, cz - 2.5], [gx, 2.4, cz + 2.5], 0.12, 0.12, P.mark); }
        g.box('metal', yx0, 0, yz1 - 0.1, yx1, 1.8, yz1, mul(P.metal, 0.9), null, 0); }
      for (let x = yx0 + 4; x < yx1 - 2; x += 7) c.tree(x, 0, yz1 - 1.5, 0.55, 'cherry'); /* 校庭の桜 */
    }
    return { h: top + 2 };
  };
  A.REGIONAL = A.REGIONAL || {}; A.REGIONAL.japan = ['school', 'zakkyo', 'shrine', 'konbini', 'house'];
})();

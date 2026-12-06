/* =====================================================================
   Regional asset kit: GULF (Phase 7; used by Dubai). Original models built from the shared parts; no third-party artwork.
   Same LOD contract as the common kit: structure from c.R only, drawn in the same order in every LOD; per-window detail from c.Rd;
   small parts at near / mid LOD only.
     windtower  a traditional courtyard house of the old quarter by the creek (Al Fahidi / Bastakiya): two storeys of pale coral-stone
                and plaster walls round a courtyard, few small windows, a flat roof with a parapet and a square wind tower (barjeel)
                with tall vertical openings rising above it (docs/PHASE7.md §2)
     gulfvilla  a detached family villa of the low residential quarters (Jumeirah): one or two storeys of sand-coloured or white
                render, a flat roof with a parapet, deep window openings, a boundary wall round the plot
   ===================================================================== */
'use strict';
(function () {
  const A = CE.ASSETS, T = A.types, V = CE.vary, mul = CE.mul;
  const CORAL = ['#e2d3b4', '#d9c6a2', '#e9dcc2', '#d3bf9a'], RENDER = ['#efe6d4', '#e8dcc2', '#f3eee4', '#e0d2b6', '#ece0c8'];

  T.windtower = function (g, c, b) {
    const R = c.R, wall = V(CE.C(CORAL[Math.floor(R() * CORAL.length)]), c.R, 0.03), glass = mul(A.col(c, 'glass'), 0.6), wood = CE.C('#6b4a32');
    const w = Math.min(b.w - 0.6, 18), d = Math.min(b.d - 0.6, 18), x0 = -w / 2, x1 = w / 2, z1 = b.d / 2 - 0.3, z0 = z1 - d, ww = Math.max(3.6, Math.min(5, w * 0.32)), fh = 3.4;
    /* the rooms round a courtyard: the street wing at the front, the back wing and the side wings */
    const wings = [[x0, z1 - ww, x1, z1], [x0, z0, x1, z0 + ww], [x0, z0 + ww, x0 + ww, z1 - ww], [x1 - ww, z0 + ww, x1, z1 - ww]];
    for (const [a0, b0, a1, b1] of wings) A.punched(g, c, a0, a1, b0, b1, 0, 2, fh, { wall, glass, frame: mul(wall, 0.9), bay: 3.2, winW: 0.3, winH: 0.5, lit: 0.3 });
    for (const [a0, b0, a1, b1] of wings) g.box('wall', a0, 2 * fh, b0, a1, 2 * fh + 0.7, b1, mul(wall, 1.04), null, 1); /* the parapet */
    /* the wind tower over one corner of the street wing */
    const tx = R() < 0.5 ? x0 + 2.2 : x1 - 2.2, tz = z1 - ww / 2, th = 2 * fh + 6;
    g.box('wall', tx - 1.6, 2 * fh, tz - 1.6, tx + 1.6, th, tz + 1.6, mul(wall, 1.02), null, 1);
    g.box('wall', tx - 1.9, th, tz - 1.9, tx + 1.9, th + 0.5, tz + 1.9, mul(wall, 1.06), null, 1);
    if (c.lod < 2) for (const s of [-1, 1]) { g.box('wall', tx - 0.9, 2 * fh + 1.5, tz + s * 1.62 - 0.03, tx - 0.4, th - 0.6, tz + s * 1.62 + 0.03, mul(wall, 0.55), null, 1);
      g.box('wall', tx + 0.4, 2 * fh + 1.5, tz + s * 1.62 - 0.03, tx + 0.9, th - 0.6, tz + s * 1.62 + 0.03, mul(wall, 0.55), null, 1); } /* the tall openings */
    if (c.lod < 2) g.box('wall', -0.9, 0, z1, 0.9, 2.6, z1 + 0.1, wood, null, 1); /* the door */
    return { h: th + 0.5 };
  };

  T.gulfvilla = function (g, c, b) {
    const R = c.R, wall = V(CE.C(RENDER[Math.floor(R() * RENDER.length)]), c.R, 0.03), glass = mul(A.col(c, 'glass'), 0.75), n = R() < 0.6 ? 2 : 1;
    const w = Math.min(b.w - 5, 18), d = Math.min(b.d - 6, 16), x0 = -w / 2, x1 = w / 2, z1 = b.d / 2 - 4, z0 = z1 - d;
    const top = A.punched(g, c, x0, x1, z0, z1, 0, n, 3.6, { wall, glass, frame: mul(wall, 0.92), bay: 3.0, winW: 0.45, winH: 0.6, lit: 0.5 });
    g.box('wall', x0 - 0.2, top, z0 - 0.2, x1 + 0.2, top + 0.8, z1 + 0.2, mul(wall, 1.04), null, 1); /* the parapet */
    if (c.lod < 2) { const bx0 = -b.w / 2 + 0.4, bx1 = b.w / 2 - 0.4, bz0 = -b.d / 2 + 0.4, bz1 = b.d / 2 - 0.4, wc = mul(wall, 0.95); /* the boundary wall */
      g.box('wall', bx0, 0, bz1 - 0.3, bx1, 2.0, bz1, wc, null, 1); g.box('wall', bx0, 0, bz0, bx1, 2.0, bz0 + 0.3, wc, null, 1);
      g.box('wall', bx0, 0, bz0, bx0 + 0.3, 2.0, bz1, wc, null, 1); g.box('wall', bx1 - 0.3, 0, bz0, bx1, 2.0, bz1, wc, null, 1); }
    return { h: top + 0.8 };
  };

  A.REGIONAL = A.REGIONAL || {}; A.REGIONAL.gulf = ['windtower', 'gulfvilla'];
  CE.TYPE_EXTRA = CE.TYPE_EXTRA || {};
  Object.assign(CE.TYPE_EXTRA, {
    windtower: { min: [12, 12], max: [26, 32], feature: 2.4, name: '風の塔のある中庭の家（アル・ファヒディ）' },
    gulfvilla: { min: [16, 16], max: [40, 40], feature: 2.2, name: '塀に囲まれた戸建ての邸宅（ジュメイラ）' },
  });
})();

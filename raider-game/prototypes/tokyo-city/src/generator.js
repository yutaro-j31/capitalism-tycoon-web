/* =====================================================================
   City generator (city-agnostic). Order of work:
   1 terrain / river / coast  2 roads  3 railways  4 blocks  5 zoning
   6 lots  7 buildings  8 sidewalks & planting  9 street furniture  10 lights
   Buildings never come first: every lot is cut from land the raster says
   is free, so nothing can sit on a road, a river or a railway.
   ===================================================================== */
'use strict';
CE.ROAD = {
  arterial: { cw: 22, sw: 6, lanes: 3, laneW: 3.25, median: 2.5 },
  general: { cw: 13, sw: 4, lanes: 2, laneW: 3.25, median: 0 },
  local: { cw: 7, sw: 2.5, lanes: 1, laneW: 3.5, median: 0 },
};

CE.generate = function (profile, styleId, opts) {
  opts = opts || {};
  const S = CE.STYLES[styleId], D = S.detail, LU = CE.LU, t0 = performance.now();
  /* palette -> linear colours */
  const P = {}; for (const k in S.pal) { const v = S.pal[k]; P[k] = Array.isArray(v) ? v.map(CE.C) : CE.C(v); }
  const seed = profile.seed, R = CE.rng(seed);
  const out = { buildings: [], facilities: [], landmarks: [], trees: [], cars: [], people: [], lamps: [], signals: [], lanes: [], walkers: [], stats: {} };

  /* ---------- 1. terrain: smooth coast and river ---------- */
  const cr = (pts, t) => { /* Catmull-Rom over [key, value] pairs, sampled at key t */
    let i = 0; while (i < pts.length - 2 && pts[i + 1][0] < t) i++;
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const u = CE.clamp((t - p1[0]) / (p2[0] - p1[0]), 0, 1), u2 = u * u, u3 = u2 * u;
    return 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * u + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * u2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * u3);
  };
  const coastX = z => cr(profile.coast, z), riverZ = x => cr(profile.river.pts, x), RW = profile.river.w / 2;
  const isl = profile.island;
  const inIsland = (x, z) => { if (!isl) return false; const r = 22, cx = CE.clamp(x, isl.x0 + r, isl.x1 - r), cz = CE.clamp(z, isl.z0 + r, isl.z1 - r); return Math.hypot(x - cx, z - cz) <= r; };
  const water = (x, z) => (x > coastX(z) && !inIsland(x, z)) || (Math.abs(z - riverZ(x)) < RW && x < coastX(z) + 40);
  out.water = water; out.coastX = coastX; out.riverZ = riverZ;
  const pl = profile.plan, ras = new CE.Raster(pl.x0, pl.z0, pl.x1, pl.z1, 1);
  ras.fillFn((x, z) => water(x, z), LU.WATER);

  /* ---------- 2. roads ---------- */
  const roads = profile.roads.map((r, i) => {
    const d = CE.ROAD[r.cls], axis = r.v != null ? 'v' : 'h', at = r.v != null ? r.v : r.h;
    let a = r.a, b = r.b === 'coast' ? coastX(at) - 14 : r.b;
    return Object.assign({ id: i, axis, at, a, b, tot: d.cw / 2 + d.sw, half: d.cw / 2 }, d, r);
  });
  const rrect = (r, lo, hi) => r.axis === 'v' ? [r.at + lo, r.a, r.at + hi, r.b] : [r.a, r.at + lo, r.b, r.at + hi];
  for (const r of roads) { const a = rrect(r, -r.tot, -r.half), b = rrect(r, r.half, r.tot); ras.fill(a[0], a[1], a[2], a[3], LU.WALK); ras.fill(b[0], b[1], b[2], b[3], LU.WALK); }
  for (const r of roads) { const a = rrect(r, -r.half, r.half); ras.fill(a[0], a[1], a[2], a[3], LU.ROAD); }
  /* diagonal and curved roads (polylines): carriageway over everything but water, sidewalks over free land */
  const curves = (profile.curves || []).map(cv => { const d = CE.ROAD[cv.cls]; let pts = cv.pts; if (cv.fn) { pts = []; for (let x = cv.fn.x0; x <= cv.fn.x1 + 0.1; x += 10) pts.push([x, cv.fn.z + cv.fn.amp * Math.sin((x - cv.fn.x0) / cv.fn.len)]); }
    const dense = []; for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6)); for (let k = 0; k < n; k++) dense.push([CE.lerp(a[0], b[0], k / n), CE.lerp(a[1], b[1], k / n)]); } dense.push(pts[pts.length - 1]);
    return Object.assign({ tot: d.cw / 2 + d.sw, half: d.cw / 2, dense }, d, cv, { pts }); });
  const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1, t = CE.clamp(((x - a[0]) * dx + (z - a[1]) * dz) / L2, 0, 1); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
  const curveD = (cv, x, z) => { let m = 1e9; for (let i = 0; i + 1 < cv.pts.length; i++) m = Math.min(m, segD(x, z, cv.pts[i], cv.pts[i + 1])); return m; };
  const inGridCarriage = (x, z) => roads.some(r => r.axis === 'v' ? Math.abs(x - r.at) < r.half && z >= r.a && z <= r.b : Math.abs(z - r.at) < r.half && x >= r.a && x <= r.b);
  for (const cv of curves) for (let i = 0; i + 1 < cv.pts.length; i++) {
    const a = cv.pts[i], b = cv.pts[i + 1], x0 = Math.min(a[0], b[0]) - cv.tot - 1, x1 = Math.max(a[0], b[0]) + cv.tot + 1, z0 = Math.min(a[1], b[1]) - cv.tot - 1, z1 = Math.max(a[1], b[1]) + cv.tot + 1;
    for (let z = Math.max(pl.z0, z0) + 0.5; z < Math.min(pl.z1, z1); z += 1) for (let x = Math.max(pl.x0, x0) + 0.5; x < Math.min(pl.x1, x1); x += 1) {
      const dd = curveD(cv, x, z), v = ras.get(x, z); if (v === LU.WATER) continue;
      if (dd < cv.half) ras.fill(x - 0.5, z - 0.5, x + 0.5, z + 0.5, LU.ROAD); else if (dd < cv.tot && (v === LU.LAND || v === LU.BANK)) ras.fill(x - 0.5, z - 0.5, x + 0.5, z + 0.5, LU.WALK);
    }
  }
  out.curves = curves;
  const inter = [];
  for (const v of roads) if (v.axis === 'v') for (const h of roads) if (h.axis === 'h' && v.a <= h.at && h.at <= v.b && h.a <= v.at && v.at <= h.b) {
    const big = v.cls !== 'local' || h.cls !== 'local';
    inter.push({ x: v.at, z: h.at, v, h, signal: big, scramble: h.scramble === v.at, off: R() * 30 });
  }
  out.inter = inter;
  const crossOf = r => inter.filter(i => i.v === r || i.h === r).map(i => ({ i, c: i.v === r ? i.h : i.v, at: i.v === r ? i.z : i.x })).sort((p, q) => p.at - q.at);

  /* promenades along the river and the bay, then rails, parks, plazas, landmarks */
  ras.fillFn((x, z) => Math.abs(z - riverZ(x)) < RW + profile.river.promenade, LU.BANK, [LU.LAND]);
  ras.fillFn((x, z) => !inIsland(x, z) && x > coastX(z) - 9, LU.BANK, [LU.LAND]);
  for (const rl of profile.rails) ras.fill(rl.x - rl.w / 2 - 1, pl.z0, rl.x + rl.w / 2 + 1, pl.z1, LU.RAIL, [LU.LAND, LU.BANK, LU.WALK]);
  const br = profile.bridge; if (br) { ras.fill(br.xa - 14, br.z - 22, br.xa + 10, br.z + 22, LU.RESERVED, [LU.LAND, LU.BANK, LU.WALK]); ras.fill(br.xb - 10, br.z - 22, br.xb + 22, br.z + 22, LU.RESERVED, [LU.LAND, LU.BANK]); }
  for (const p of profile.parks) ras.fill(p.rect[0], p.rect[1], p.rect[2], p.rect[3], LU.PARK, [LU.LAND, LU.BANK]);
  const palace = profile.palace && profile.parks.find(p => p.name === profile.palace.park);
  if (palace) { const [x0, z0, x1, z1] = palace.rect, m = profile.palace.moat; ras.fill(x0, z0, x0 + m, z1, LU.WATER, [LU.PARK]); ras.fill(x0, z0, x1, z0 + m, LU.WATER, [LU.PARK]); ras.fill(x0, z1 - m, x1, z1, LU.WATER, [LU.PARK]); }
  for (const p of profile.plazas || []) ras.fill(p.rect[0], p.rect[1], p.rect[2], p.rect[3], LU.PLAZA, [LU.LAND]);
  for (const l of profile.landmarks) ras.fill(l.rect[0], l.rect[1], l.rect[2], l.rect[3], LU.RESERVED, [LU.LAND, LU.PARK]);

  /* ---------- 4-6. blocks, zoning, lots ---------- */
  const districtAt = (x, z) => profile.districts.find(d => x >= d.rect[0] && x < d.rect[2] && z >= d.rect[1] && z < d.rect[3]) || profile.districts[0];
  const blocks = ras.components(LU.LAND, 150);
  const lots = [];
  const fitLot = (x0, z0, x1, z1) => { /* shrink a candidate until it is entirely free land */
    for (let k = 0; k < 40; k++) {
      if (x1 - x0 < 7 || z1 - z0 < 7) return null;
      if (ras.all(x0, z0, x1, z1, [LU.LAND])) return [x0, z0, x1, z1];
      const c = [ras.count(x0, z0, x0 + 1, z1, LU.LAND) / (z1 - z0), ras.count(x1 - 1, z0, x1, z1, LU.LAND) / (z1 - z0), ras.count(x0, z0, x1, z0 + 1, LU.LAND) / (x1 - x0), ras.count(x0, z1 - 1, x1, z1, LU.LAND) / (x1 - x0)];
      const m = c.indexOf(Math.min(...c)); if (m === 0) x0++; else if (m === 1) x1--; else if (m === 2) z0++; else z1--;
    }
    return null;
  };
  const split = (x0, z0, x1, z1, dist, depth) => {
    const w = x1 - x0, d = z1 - z0, [mn, mx] = dist.lot;
    if ((w <= mx && d <= mx) || depth > 9 || (w < mn * 2 && d < mn * 2)) { const f = fitLot(x0, z0, x1, z1); if (f && !lots.some(o => f[0] < o.x1 && o.x0 < f[2] && f[1] < o.z1 && o.z0 < f[3])) lots.push({ x0: f[0], z0: f[1], x1: f[2], z1: f[3], dist }); return; } /* blocks with irregular outlines share bounding boxes: never let two lots overlap */
    const t = 0.38 + R() * 0.24;
    if (w >= d) { const xm = Math.round(x0 + w * t); split(x0, z0, xm, z1, dist, depth + 1); split(xm, z0, x1, z1, dist, depth + 1); }
    else { const zm = Math.round(z0 + d * t); split(x0, z0, x1, zm, dist, depth + 1); split(x0, zm, x1, z1, dist, depth + 1); }
  };
  for (const b of blocks) split(b.x0, b.z0, b.x1, b.z1, districtAt((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2), 0);
  /* frontage: the side that touches a sidewalk or road */
  for (const l of lots) {
    const sides = { S: ras.count(l.x0, l.z1, l.x1, l.z1 + 3, LU.WALK) + ras.count(l.x0, l.z1, l.x1, l.z1 + 3, LU.ROAD), N: ras.count(l.x0, l.z0 - 3, l.x1, l.z0, LU.WALK) + ras.count(l.x0, l.z0 - 3, l.x1, l.z0, LU.ROAD), E: ras.count(l.x1, l.z0, l.x1 + 3, l.z1, LU.WALK) + ras.count(l.x1, l.z0, l.x1 + 3, l.z1, LU.ROAD), W: ras.count(l.x0 - 3, l.z0, l.x0, l.z1, LU.WALK) + ras.count(l.x0 - 3, l.z0, l.x0, l.z1, LU.ROAD) };
    let best = 'S', bv = -1; for (const k of ['S', 'N', 'E', 'W']) if (sides[k] > bv) { bv = sides[k]; best = k; }
    l.front = best; l.frontage = bv; l.corner = Object.values(sides).filter(v => v > 4).length >= 2;
    l.cx = (l.x0 + l.x1) / 2; l.cz = (l.z0 + l.z1) / 2; l.W = l.x1 - l.x0; l.D = l.z1 - l.z0;
  }
  const rotOf = f => ({ S: 0, N: Math.PI, E: Math.PI / 2, W: -Math.PI / 2 })[f];
  const localWD = l => (l.front === 'E' || l.front === 'W') ? [l.D, l.W] : [l.W, l.D];
  const MIN = { curved: [34, 34], twin: [46, 34], court: [32, 30], terrace: [24, 26], zakkyo: [7, 12], historic: [18, 18], complex: [70, 52], construction: [26, 26], yard: [36, 28], tower: [30, 30], hq: [40, 40], dept: [30, 26], hotel: [30, 30], condo: [26, 26], commercial: [12, 14], office: [14, 14], apartment: [14, 16], house: [8, 11], restaurant: [7, 10], konbini: [16, 24], warehouse: [30, 26], factory: [36, 32], public: [30, 28], embassy: [28, 28], bank: [24, 26], exchange: [30, 30], shrine: [18, 22], parking: [12, 12], station: [30, 30] };
  const MAX = { house: [20, 22], restaurant: [14, 18], konbini: [30, 36], zakkyo: [12, 26], historic: [44, 40] };
  const fits = (t, l) => { const [w, d] = localWD(l), m = MIN[t], M = MAX[t]; return w >= m[0] && d >= m[1] && (!M || (w <= M[0] && d <= M[1])); };

  /* facilities: the nearest suitable street-facing lot */
  for (const f of profile.facilities) {
    let best = null, bd = 1e9;
    const ok = (l, k) => { if (l.fac || l.frontage < 4) return false; const [w, d] = localWD(l), m = MIN[f.type]; return w >= Math.max(f.min[0], m[0]) * k && d >= Math.max(f.min[1], m[1]) * k; }; /* a facility may take a larger lot than its type normally would */
    for (const [rad, k] of [[150, 1], [150, 0.85], [400, 0.85], [2000, 0.7]]) { for (const l of lots) { if (!ok(l, k)) continue; const dd = Math.hypot(l.cx - f.at[0], l.cz - f.at[1]); if (dd < rad && dd < bd) { bd = dd; best = l; } } if (best) break; }
    if (best) { best.fac = f; best.type = f.type; }
  }
  /* zoning -> building type per lot */
  for (const l of lots) {
    if (l.type) continue;
    if (l.frontage < 4) { /* landlocked: reached by a private lane — small homes, a car park, or a pocket green */
      const res = l.dist.utility || l.dist.id === 'minato', q = R();
      l.type = res && q < 0.55 && fits('house', l) ? 'house' : res && q < 0.75 && fits('apartment', l) ? 'apartment' : (l.W * l.D > 260 && q < 0.85) ? 'parking' : 'green'; continue; }
    const mix = Object.assign({}, l.dist.mix); let t = null;
    for (let k = 0; k < 8 && !t; k++) { const c = CE.wpick(R, mix); if (fits(c, l)) t = c; else delete mix[c]; if (!Object.keys(mix).length) break; }
    if (!t) { const order = ['office', 'commercial', 'apartment', 'restaurant', 'house', 'parking']; t = order.find(x => fits(x, l)) || 'green'; }
    l.type = t;
  }

  /* 商店街: the lots along the shopping street become shop-houses and eateries */
  const stg = profile.shotengai;
  if (stg) for (const l of lots) { if (l.fac || l.dist.id !== 'shitamachi' || l.cx < stg.x0 || l.cx > stg.x1) continue; const dz = Math.min(Math.abs(l.z0 - (stg.h + 6)), Math.abs(l.z1 - (stg.h - 6))); if (dz > 2.5) continue; const [w, d] = localWD(l); if (w >= 7 && d >= 10 && w <= 22) { l.type = 'restaurant'; l.shop = R() < 0.6; } }

  /* ---------- geometry ---------- */
  const g = new CE.Geo(660); g.lod = 'base'; /* terrain, roads, parks, infrastructure */
  const GL = [new CE.Geo(110), new CE.Geo(220), new CE.Geo(880)]; GL.forEach((x, i) => { x.lod = i; }); /* buildings: near / mid / far, tiled for culling */
  let curG = g;
  const root = new THREE.Group(); root.name = 'city';
  const toW = (lx, ly, lz) => { const e = curG.m.elements; return [e[0] * lx + e[4] * ly + e[8] * lz + e[12], e[1] * lx + e[5] * ly + e[9] * lz + e[13], e[2] * lx + e[6] * ly + e[10] * lz + e[14]]; };
  const yawW = ly => { const e = curG.m.elements; return Math.atan2(e[8], e[10]) + ly; };
  /* every LOD gets the same structural RNG (R) so shapes match; Rd drives per-window detail only */
  const ctxFor = (seedB, lod) => { const rr = CE.rng(seedB), rd = CE.rng(seedB ^ 0x5bd1e995); return {
    R: rr, Rd: rd, seed: seedB >>> 0, lod: lod || 0, S, P,
    tree: (x, y, z, s, kind) => { if (lod) return; const p = toW(x, y, z); out.trees.push({ x: p[0], y: p[1], z: p[2], s: s || 0.6, kind }); },
    car: (x, y, z, yaw, type) => { if (lod) return; const p = toW(x, y, z); out.cars.push({ x: p[0], y: p[1], z: p[2], yaw: yawW(yaw || 0), type: type || (rd() < 0.25 ? 'kei' : 'sedan'), parked: true }); },
  }; };

  /* ground: smooth land shapes cut by the river and the bay */
  const N = 220, landN = [], landS = [], zM = riverZ(coastX(-195));
  let mouth = 0; for (let x = -100; x < 900; x += 2) if (x > coastX(riverZ(x))) { mouth = x; break; }
  const shapeOf = (pts) => { const s = new THREE.Shape(); pts.forEach((p, i) => i ? s.lineTo(p[0], -p[1]) : s.moveTo(p[0], -p[1])); return s; };
  for (let i = 0; i <= N; i++) { const x = CE.lerp(-2400, mouth, i / N); landN.push([x, riverZ(x) - RW]); }
  for (let z = riverZ(mouth) - RW; z > -2400; z -= 12) landN.push([coastX(z), z]); landN.push([coastX(-2400), -2400], [-2400, -2400]);
  for (let i = 0; i <= N; i++) { const x = CE.lerp(-2400, mouth, i / N); landS.push([x, riverZ(x) + RW]); }
  for (let z = riverZ(mouth) + RW; z < 2400; z += 12) landS.push([coastX(z), z]); landS.push([coastX(2400), 2400], [-2400, 2400]);
  const groundMeshes = [];
  const addShape = (pts, colr) => {
    const geo = new THREE.ShapeGeometry(shapeOf(pts)); geo.rotateX(-Math.PI / 2);
    const n = geo.attributes.position.count, cA = new Float32Array(n * 3), eA = new Float32Array(n * 3); for (let i = 0; i < n; i++) cA.set(colr, i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(cA, 3)); geo.setAttribute('aEm', new THREE.BufferAttribute(eA, 3)); groundMeshes.push(geo);
  };
  addShape(landN, P.ground); addShape(landS, P.ground);
  if (isl) { const ip = []; const r = 22; for (let i = 0; i <= 64; i++) { const a = i / 64 * Math.PI * 2, q = Math.floor(i / 16) % 4; const cx = q === 0 || q === 3 ? isl.x1 - r : isl.x0 + r, cz = q < 2 ? isl.z1 - r : isl.z0 + r; ip.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); } addShape(ip, P.ground); }

  /* embankments: river walls with stepped revetment, bay seawall */
  const WL = -1.8;
  const edgeWall = (pts, outward) => { for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, n = outward(dx / L, dz / L);
    g.setTile(a[0], a[1]); g.quad('wall', [a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], WL - 0.4, b[1]], [a[0], WL - 0.4, a[1]], [n[0], 0, n[1]], P.bank); } };
  { const nE = [], sE = []; for (let x = -480; x <= mouth; x += 4) { nE.push([x, riverZ(x) - RW]); sE.push([x, riverZ(x) + RW]); } edgeWall(nE, (dx, dz) => [-dz, dx]); edgeWall(sE, (dx, dz) => [dz, -dx]);
    const cE = []; for (let z = -380; z <= 380; z += 4) { if (Math.abs(z - riverZ(coastX(z))) < RW) continue; cE.push([coastX(z), z]); } edgeWall(cE, (dx, dz) => [-dz, dx]);
    /* promenade paving with railing */
    for (const [pts, sgn] of [[nE, -1], [sE, 1]]) for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1]; g.setTile(a[0], a[1]); g.quad('ground', [a[0], 0.03, a[1]], [b[0], 0.03, b[1]], [b[0], 0.03, b[1] + sgn * profile.river.promenade], [a[0], 0.03, a[1] + sgn * profile.river.promenade], [0, 1, 0], P.path); g.beam('metal', [a[0], 1.0, a[1] + sgn * 0.3], [b[0], 1.0, b[1] + sgn * 0.3], 0.08, 0.08, P.metal); if (i % 3 === 0) { const r2 = CE.rng(i * 77 + 5); if (r2() < 0.8 && ras.get(a[0], a[1] + sgn * 4.5) === LU.BANK) out.trees.push({ x: a[0], y: 0, z: a[1] + sgn * 4.2, s: 0.55 + r2() * 0.2, kind: 'cherry' }); } }
    for (let i = 0; i + 1 < cE.length; i++) { const a = cE[i], b = cE[i + 1]; if (a[1] < pl.z0 || a[1] > pl.z1) continue; g.setTile(a[0], a[1]); g.quad('ground', [a[0], 0.03, a[1]], [b[0], 0.03, b[1]], [b[0] - 8, 0.03, b[1]], [a[0] - 8, 0.03, a[1]], [0, 1, 0], P.path); g.beam('metal', [a[0] - 0.3, 1.0, a[1]], [b[0] - 0.3, 1.0, b[1]], 0.08, 0.08, P.metal); if (i % 3 === 1 && ras.get(a[0] - 5, a[1]) === LU.BANK) out.trees.push({ x: a[0] - 5, y: 0, z: a[1], s: 0.6, kind: 'street' }); }
    if (isl) for (let x = isl.x0 + 22; x < isl.x1 - 22; x += 4) for (const z of [isl.z0, isl.z1]) { g.setTile(x, z); g.quad('wall', [x, 0, z], [x + 4, 0, z], [x + 4, WL - 0.4, z], [x, WL - 0.4, z], [0, 0, z === isl.z0 ? -1 : 1], P.bank); }
    if (isl) for (let z = isl.z0 + 22; z < isl.z1 - 22; z += 4) for (const x of [isl.x0, isl.x1]) { g.setTile(x, z); g.quad('wall', [x, 0, z], [x, 0, z + 4], [x, WL - 0.4, z + 4], [x, WL - 0.4, z], [x === isl.x0 ? -1 : 1, 0, 0], P.bank); }
  }

  /* roads: carriageway, raised sidewalks with curbs, bridges over the river, markings */
  const inPlan = (x, z, m) => x > pl.x0 - (m || 0) && x < pl.x1 + (m || 0) && z > pl.z0 - (m || 0) && z < pl.z1 + (m || 0);
  const Ylane = 0.05, Ywalk = 0.16;
  const rq = (r, lo, hi, s0, s1, y, slot, c, e) => { /* rectangle across [lo,hi] and along [s0,s1] */
    if (r.axis === 'v') g.flat(slot, r.at + lo, s0, r.at + hi, s1, y, c, e); else g.flat(slot, s0, r.at + lo, s1, r.at + hi, y, c, e);
  };
  const chunked = (r, s0, s1, fn) => { for (let s = s0; s < s1; s += 60) { const e = Math.min(s1, s + 60); if (r.axis === 'v') g.setTile(r.at, (s + e) / 2); else g.setTile((s + e) / 2, r.at); fn(s, e); } };
  for (const r of roads) {
    const a = Math.max(r.a, -1400), b = Math.min(r.b, 1400), xs = crossOf(r);
    chunked(r, a, b, (s, e) => rq(r, -r.half, r.half, s, e, Ylane, 'ground', r.pedestrian ? P.plaza : r.cls === 'arterial' ? P.asphalt : P.asphalt2));
    /* sidewalks: cut where crossing carriageways run through */
    const cuts = xs.map(x => [x.at - x.c.half, x.at + x.c.half]);
    for (const cv of curves) { let s0 = null; for (let q = Math.max(a, -600); q <= Math.min(b, 800); q += 1) { const x = r.axis === 'v' ? r.at : q, z = r.axis === 'v' ? q : r.at, hit = curveD(cv, x, z) < cv.half + r.tot * 0.8; if (hit && s0 == null) s0 = q; if (!hit && s0 != null) { cuts.push([s0, q]); s0 = null; } } if (s0 != null) cuts.push([s0, Math.min(b, 800)]); }
    cuts.sort((p, q) => p[0] - q[0]);
    const ivals = []; let cur = a; for (const [c0, c1] of cuts) { if (c0 > cur) ivals.push([cur, c0]); cur = Math.max(cur, c1); } if (cur < b) ivals.push([cur, b]);
    r.walkIvals = ivals;
    for (const [s0, s1] of ivals) chunked(r, s0, s1, (s, e) => {
      for (const sg of [-1, 1]) {
        const lo = sg < 0 ? -r.tot : r.half, hi = sg < 0 ? -r.half : r.tot;
        rq(r, lo, hi, s, e, Ywalk, 'ground', P.walk);
        const cx = sg < 0 ? -r.half : r.half; /* curb face */
        if (r.axis === 'v') g.quad('ground', [r.at + cx, Ylane, s], [r.at + cx, Ylane, e], [r.at + cx, Ywalk, e], [r.at + cx, Ywalk, s], [-sg, 0, 0], P.curb);
        else g.quad('ground', [s, Ylane, r.at + cx], [e, Ylane, r.at + cx], [e, Ywalk, r.at + cx], [s, Ywalk, r.at + cx], [0, 0, -sg], P.curb);
        if (r.boulevard && inPlan(r.axis === 'v' ? r.at : s, r.axis === 'v' ? s : r.at)) rq(r, sg < 0 ? -r.tot + 0.4 : r.tot - 1.2, sg < 0 ? -r.tot + 1.2 : r.tot - 0.4, s, e, Ywalk + 0.01, 'ground', CE.mul(P.walk, 0.9));
      }
    });
    /* bridge over the river: deck edge, girder and parapets */
    for (let s = a; s < b; s += 2) {
      const x = r.axis === 'v' ? r.at : s, z = r.axis === 'v' ? s : r.at;
      if (!(Math.abs(z - riverZ(x)) < RW + 1 && x < coastX(z))) continue;
      let e = s; while (e < b && Math.abs((r.axis === 'v' ? e : r.at) - riverZ(r.axis === 'v' ? r.at : e)) < RW + 1) e += 2;
      const s0 = s - 3, s1 = e + 3; g.setTile(x, z);
      if (r.axis === 'v') { g.box('wall', r.at - r.tot, -1.4, s0, r.at + r.tot, Ylane - 0.01, s1, P.bank, null, 3); for (const sg of [-1, 1]) g.box('wall', r.at + sg * r.tot - 0.3, Ywalk, s0, r.at + sg * r.tot + 0.3, Ywalk + 1.1, s1, P.curb, null, 1); }
      else { g.box('wall', s0, -1.4, r.at - r.tot, s1, Ylane - 0.01, r.at + r.tot, P.bank, null, 3); for (const sg of [-1, 1]) g.box('wall', s0, Ywalk, r.at + sg * r.tot - 0.3, s1, Ywalk + 1.1, r.at + sg * r.tot + 0.3, P.curb, null, 1); }
      s = e;
    }
    /* markings, crosswalks, stop lines (left-hand traffic: the incoming half is on the driver's left) */
    if (D.markings <= 0 || r.pedestrian) continue;
    const segs = []; cur = a; for (const x of xs) { const c0 = x.at - x.c.tot - 6.5, c1 = x.at + x.c.tot + 6.5; if (c0 > cur) segs.push([cur, c0]); cur = Math.max(cur, c1); } if (cur < b) segs.push([cur, b]);
    const M = P.mark;
    for (const [s0, s1] of segs) chunked(r, s0, s1, (s, e) => {
      const mid = r.axis === 'v' ? [r.at, (s + e) / 2] : [(s + e) / 2, r.at]; if (!inPlan(mid[0], mid[1], 40)) return;
      if (r.cls === 'arterial') { rq(r, -r.median / 2, r.median / 2, s, e, 0.2, 'ground', CE.mul(P.curb, 0.95)); rq(r, -r.median / 2 + 0.25, r.median / 2 - 0.25, s, e, 0.22, 'green', P.hedge); }
      else if (r.cls === 'general') rq(r, -0.075, 0.075, s, e, Ylane + 0.01, 'mark', P.markY);
      for (const sg of [-1, 1]) {
        rq(r, sg * (r.half - 0.45) - 0.075, sg * (r.half - 0.45) + 0.075, s, e, Ylane + 0.01, 'mark', M);
        for (let k = 1; k < r.lanes; k++) { const o = sg * (r.median / 2 + k * r.laneW); for (let q = s; q < e - 2; q += 10) rq(r, o - 0.075, o + 0.075, q, Math.min(e, q + 5), Ylane + 0.01, 'mark', M); }
        if (r.cls === 'local' && sg > 0) for (let q = s; q < e - 2; q += 8) rq(r, -0.06, 0.06, q, Math.min(e, q + 3), Ylane + 0.01, 'mark', CE.mul(M, 0.95));
      }
    });
    for (const x of xs) {
      if (!x.i.signal && r.cls === 'local' && x.c.cls === 'local') continue;
      const p = r.axis === 'v' ? [r.at, x.at] : [x.at, r.at]; if (!inPlan(p[0], p[1], 10)) continue; g.setTile(p[0], p[1]);
      for (const dir of [-1, 1]) {
        const c0 = x.at + dir * (x.c.tot + 0.6), c1 = x.at + dir * (x.c.tot + 4.6); const lo = Math.min(c0, c1), hi = Math.max(c0, c1);
        if ((dir < 0 && lo < r.a) || (dir > 0 && hi > r.b)) continue;
        if (x.i.signal) for (let o = -r.half + 0.6; o < r.half - 0.5; o += 0.9) rq(r, o, o + 0.45, lo, hi, Ylane + 0.012, 'mark', M); /* zebra bars along the traffic, no side lines */
        /* stop line on the incoming half */
        const s0 = x.at + dir * (x.c.tot + 6.2), sl = [Math.min(s0, s0 + dir * 0.45), Math.max(s0, s0 + dir * 0.45)];
        const incoming = (r.axis === 'v') ? (dir < 0 ? 1 : -1) : (dir < 0 ? -1 : 1); /* v: from north (dir<0 side) cars go south on +x */
        rq(r, incoming > 0 ? r.median / 2 : -r.half + 0.3, incoming > 0 ? r.half - 0.3 : -r.median / 2, sl[0], sl[1], Ylane + 0.012, 'mark', M);
      }
    }
  }
  /* curved / diagonal roads: carriageway strip, raised sidewalks with curbs, markings, street trees */
  for (const cv of curves) {
    const pts = cv.dense, N2 = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1; return [dz / L, -dx / L]; });
    const off = (i, o) => [pts[i][0] + N2[i][0] * o, pts[i][1] + N2[i][1] * o];
    for (let i = 0; i + 1 < pts.length; i++) {
      const mid = [(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2]; if (!inPlan(mid[0], mid[1], 60)) continue; g.setTile(mid[0], mid[1]);
      const A0 = off(i, -cv.half), A1 = off(i, cv.half), B0 = off(i + 1, -cv.half), B1 = off(i + 1, cv.half);
      g.quad('ground', [A0[0], Ylane, A0[1]], [A1[0], Ylane, A1[1]], [B1[0], Ylane, B1[1]], [B0[0], Ylane, B0[1]], [0, 1, 0], cv.cls === 'arterial' ? P.asphalt : P.asphalt2);
      for (const sg of [-1, 1]) {
        const ia = off(i, sg * cv.half), oa = off(i, sg * cv.tot), ib = off(i + 1, sg * cv.half), ob = off(i + 1, sg * cv.tot), wm = off(i, sg * (cv.half + cv.sw / 2));
        if (inGridCarriage(wm[0], wm[1]) || inGridCarriage(off(i + 1, sg * (cv.half + cv.sw / 2))[0], off(i + 1, sg * (cv.half + cv.sw / 2))[1]) || water(wm[0], wm[1])) continue;
        g.quad('ground', [ia[0], Ywalk, ia[1]], [oa[0], Ywalk, oa[1]], [ob[0], Ywalk, ob[1]], [ib[0], Ywalk, ib[1]], [0, 1, 0], P.walk);
        g.quad('ground', [ia[0], Ylane, ia[1]], [ib[0], Ylane, ib[1]], [ib[0], Ywalk, ib[1]], [ia[0], Ywalk, ia[1]], [-sg * N2[i][0], 0, -sg * N2[i][1]], P.curb);
        if (cv.cls !== 'local' && i % 2 === 0 && ras.get(oa[0] - N2[i][0] * sg * 1.2, oa[1] - N2[i][1] * sg * 1.2) === LU.WALK) out.trees.push({ x: oa[0] - N2[i][0] * sg * 1.3, y: Ywalk, z: oa[1] - N2[i][1] * sg * 1.3, s: 0.7, kind: R() < D.ginkgo * 2 ? 'ginkgo' : 'street' });
      }
      if (D.markings > 0 && !inGridCarriage(mid[0], mid[1])) {
        const line = (o, w, colr, dash) => { if (dash && i % 2) return; const a0 = off(i, o - w / 2), a1 = off(i, o + w / 2), b0 = off(i + 1, o - w / 2), b1 = off(i + 1, o + w / 2); g.quad('mark', [a0[0], Ylane + 0.01, a0[1]], [a1[0], Ylane + 0.01, a1[1]], [b1[0], Ylane + 0.01, b1[1]], [b0[0], Ylane + 0.01, b0[1]], [0, 1, 0], colr); };
        if (cv.cls === 'general') { line(0, 0.15, P.markY); line(-cv.laneW, 0.15, P.mark, true); line(cv.laneW, 0.15, P.mark, true); } else line(0, 0.12, P.mark, true);
        line(-cv.half + 0.45, 0.15, P.mark); line(cv.half - 0.45, 0.15, P.mark);
      }
    }
  }
  /* scramble crossing (diagonal zebra) */
  for (const i of inter) if (i.scramble) { g.setTile(i.x, i.z); const L = Math.hypot(i.v.half, i.h.half) * 2 - 4; for (const ang of [Math.PI / 4, -Math.PI / 4]) { g.push(); g.frame(i.x, i.z, ang); for (let o = -2; o < 2; o += 0.9) g.flat('mark', o, -L / 2, o + 0.45, L / 2, Ylane + 0.014, P.mark); g.pop(); } }

  /* ---------- 9. street furniture: lights, trees, signals, guard rails, bus stops, utility poles ---------- */
  const metal = P.metal, lampEm = CE.mul(P.lit, 1.6);
  const streetLight = (x, z, yaw, h) => { g.setTile(x, z); g.push(); g.frame(x, z, yaw); g.beam('furn', [0, Ywalk, 0], [0, h, 0], 0.18, 0.18, metal); g.beam('furn', [0, h, 0], [0, h + 0.2, 1.6], 0.12, 0.12, metal); g.box('furn', -0.25, h - 0.05, 1.2, 0.25, h + 0.15, 2.0, CE.mul(metal, 1.1), lampEm, 0); g.pop(); out.lamps.push([x + Math.sin(yaw) * 1.6, h - 0.3, z + Math.cos(yaw) * 1.6]); };
  for (const r of roads) {
    if (!r.walkIvals) continue; const dist = districtAt(r.axis === 'v' ? r.at : 0, r.axis === 'v' ? 0 : r.at);
    for (const [s0, s1] of r.walkIvals) for (const sg of [-1, 1]) {
      const off = sg * (r.tot - (r.sw > 3 ? 1.4 : 0.6));
      for (let s = s0 + 4; s < s1 - 4; s += 3) {
        const x = r.axis === 'v' ? r.at + off : s, z = r.axis === 'v' ? s : r.at + off; if (!inPlan(x, z, -4)) continue;
        if (ras.get(x, z) !== LU.WALK) continue;
        const k = Math.round((s - s0) / 3);
        if (k % 9 === 0 && r.cls !== 'local') streetLight(r.axis === 'v' ? r.at + sg * (r.half + 0.5) : s, r.axis === 'v' ? s : r.at + sg * (r.half + 0.5), r.axis === 'v' ? (sg < 0 ? Math.PI / 2 : -Math.PI / 2) : (sg < 0 ? 0 : Math.PI), r.cls === 'arterial' ? 9 : 7);
        else if (k % 9 === 0 && r.cls === 'local' && dist.utility && sg > 0) { /* utility pole with wires: shitamachi */
          const px = r.axis === 'v' ? r.at + sg * (r.half + 0.4) : s, pz = r.axis === 'v' ? s : r.at + sg * (r.half + 0.4); g.setTile(px, pz);
          g.beam('furn', [px, 0, pz], [px, 10, pz], 0.3, 0.3, CE.mul(P.curb, 0.8)); g.beam('furn', r.axis === 'v' ? [px - 0.9, 9, pz] : [px, 9, pz - 0.9], r.axis === 'v' ? [px + 0.9, 9, pz] : [px, 9, pz + 0.9], 0.12, 0.12, CE.mul(metal, 0.6));
          g.boxc('furn', px, 7.4, pz, 0.7, 0.9, 0.7, CE.mul(P.curb, 0.85));
          const nx = r.axis === 'v' ? px : s + 27, nz = r.axis === 'v' ? s + 27 : pz;
          if (s + 27 < s1 - 4) for (const dy of [0, 0.4]) g.beam('furn', [px, 9.3 - dy, pz], [nx, 9.3 - dy, nz], 0.04, 0.04, CE.mul(metal, 0.35));
        }
        else if (k % 3 === 1 && r.cls !== 'local' && r.sw >= 4) out.trees.push({ x, y: Ywalk, z, s: r.cls === 'arterial' ? 0.85 : 0.65, kind: (dist.id === 'marunouchi' || dist.id === 'ginza' || r.cls === 'arterial') && R() < D.ginkgo * 2.5 ? 'ginkgo' : 'street' });
        else if (r.boulevard && k % 2 === 0) out.trees.push({ x: r.axis === 'v' ? r.at + sg * (r.tot - 0.8) : s, y: Ywalk, z: r.axis === 'v' ? s : r.at + sg * (r.tot - 0.8), s: 0.55, kind: 'street' });
      }
      if (r.cls === 'arterial' && D.mullStep === 1) for (let s = s0 + 2; s < s1 - 2; s += 30) { const L = Math.min(18, s1 - 2 - s); const gx = r.axis === 'v' ? r.at + sg * (r.half + 0.35) : s, gz = r.axis === 'v' ? s : r.at + sg * (r.half + 0.35); if (!inPlan(gx, gz, -2)) continue; g.setTile(gx, gz); if (r.axis === 'v') g.box('furn', gx - 0.06, Ywalk + 0.5, s, gx + 0.06, Ywalk + 0.8, s + L, CE.C('#f2f2ee'), null, 0); else g.box('furn', s, Ywalk + 0.5, gz - 0.06, s + L, Ywalk + 0.8, gz + 0.06, CE.C('#f2f2ee'), null, 0); }
    }
  }
  /* traffic signals: Japanese horizontal three-lamp heads on mast arms */
  const lampDefs = [];
  for (const i of inter) {
    if (!i.signal || !inPlan(i.x, i.z, -4)) continue; g.setTile(i.x, i.z);
    for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
      const px = i.x + sx * (i.v.half + 1.2), pz = i.z + sz * (i.h.half + 1.2);
      g.beam('furn', [px, Ywalk, pz], [px, 6.2, pz], 0.24, 0.24, metal);
      /* head over the road for traffic on the v road (arm along x) and on the h road (arm along z) */
      const armV = [px - sx * Math.min(5, i.v.half), 5.9, pz], armH = [px, 5.9, pz - sz * Math.min(5, i.h.half)];
      g.beam('furn', [px, 5.9, pz], armV, 0.12, 0.12, metal); g.beam('furn', [px, 5.9, pz], armH, 0.12, 0.12, metal);
      /* v-road head faces cars coming from the far side of z: they approach heading -sz */
      g.box('furn', armV[0] - 0.75, 5.35, pz - 0.2, armV[0] + 0.75, 5.85, pz + 0.2, CE.mul(metal, 0.35), null, 0);
      g.box('furn', px - 0.2, 5.35, armH[2] - 0.75, px + 0.2, 5.85, armH[2] + 0.75, CE.mul(metal, 0.35), null, 0);
      for (let k = 0; k < 3; k++) { lampDefs.push({ i, axis: 'v', k, p: [armV[0] - 0.45 + k * 0.45, 5.6, pz + sz * 0.22] }); lampDefs.push({ i, axis: 'h', k, p: [px + sx * 0.22, 5.6, armH[2] - 0.45 + k * 0.45] }); }
    }
  }
  out.signals = lampDefs;
  /* bus stops on arterials */
  for (const r of roads) if (r.cls === 'arterial' && r.walkIvals) for (const [s0, s1] of r.walkIvals) if (s1 - s0 > 60) { const s = (s0 + s1) / 2 + 12, sg = 1, x = r.axis === 'v' ? r.at + sg * (r.half + 2.2) : s, z = r.axis === 'v' ? s : r.at + sg * (r.half + 2.2); if (!inPlan(x, z, -10) || ras.get(x, z) !== LU.WALK) continue; g.setTile(x, z); g.push(); g.frame(x, z, r.axis === 'v' ? Math.PI / 2 : 0); g.box('furn', -2.5, Ywalk, -0.8, 2.5, 2.6, -0.7, CE.mul(P.glass[0], 1.2), null, 1); g.box('furn', -2.6, 2.6, -1, 2.6, 2.8, 0.9, metal, null, 0); g.beam('furn', [-2.4, Ywalk, 0.7], [-2.4, 2.6, 0.7], 0.1, 0.1, metal); g.beam('furn', [2.4, Ywalk, 0.7], [2.4, 2.6, 0.7], 0.1, 0.1, metal); g.pop(); }

  /* ---------- parks, plazas ---------- */
  for (const p of profile.parks) {
    const [x0, z0, x1, z1] = p.rect, pr = CE.rng(CE.hash(p.name)); g.setTile((x0 + x1) / 2, (z0 + z1) / 2);
    if (p.beach) { g.flat('green', x0, z0, x1, z1, 0.04, CE.C(styleId === 'A' ? '#ece6d6' : '#e8d7ae')); for (let i = 0; i < 26; i++) out.trees.push({ x: x0 + 4 + pr() * (x1 - x0 - 8), y: 0, z: z0 + 4 + pr() * 18, s: 0.6 + pr() * 0.3, kind: 'palm' }); continue; }
    g.flat('green', x0 + 0.5, z0 + 0.5, x1 - 0.5, z1 - 0.5, 0.04, P.park);
    /* curving gravel paths: a loop and two cross paths */
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, rx = (x1 - x0) * 0.36, rz = (z1 - z0) * 0.36;
    for (let k = 0; k < 40; k++) { const a0 = k / 40 * Math.PI * 2, a1 = (k + 1) / 40 * Math.PI * 2; g.beam('ground', [cx + Math.cos(a0) * rx, 0.05, cz + Math.sin(a0) * rz], [cx + Math.cos(a1) * rx, 0.05, cz + Math.sin(a1) * rz], 2.6, 0.02, P.path); }
    g.beam('ground', [x0 + 1, 0.05, cz], [x1 - 1, 0.05, cz + rz * 0.3], 2.6, 0.02, P.path); g.beam('ground', [cx - rx * 0.2, 0.05, z0 + 1], [cx + rx * 0.1, 0.05, z1 - 1], 2.6, 0.02, P.path);
    if (palace && p === palace) { /* moat, stone wall (石垣) with a batter, a stone bridge */
      const m = profile.palace.moat, wc = CE.C(styleId === 'A' ? '#cfc9bd' : styleId === 'C' ? '#c9c2b0' : '#9c958a');
      for (const [a0, b0, a1, b1] of [[x0, z0, x0 + m, z1], [x0 + m, z0, x1, z0 + m], [x0 + m, z1 - m, x1, z1]]) { g.flat('green', a0, b0, a1, b1, 0.03, P.water); }
      g.box('wall', x0 + m, 0, z0 + m, x0 + m + 1.6, 2.6, z1 - m, wc, null, 1); g.box('wall', x0 + m, 0, z0 + m, x1 - 0.5, 2.6, z0 + m + 1.6, wc, null, 1); g.box('wall', x0 + m, 0, z1 - m - 1.6, x1 - 0.5, 2.6, z1 - m, wc, null, 1);
      const bx = (x0 + x1) / 2 + 6; g.box('wall', bx - 3, 0.2, z0 - 0.5, bx + 3, 1.2, z0 + m + 1.6, wc, null, 1); g.box('wall', bx - 3, 1.2, z0 - 0.5, bx - 2.6, 2.1, z0 + m + 1.6, wc, null, 1); g.box('wall', bx + 2.6, 1.2, z0 - 0.5, bx + 3, 2.1, z0 + m + 1.6, wc, null, 1);
    }
    if (p.pond) { const [px, pz, prr] = p.pond; g.cyl('green', px, 0.04, pz, prr + 1.2, prr + 1.2, 0.08, 24, P.bank); g.cyl('green', px, 0.05, pz, prr, prr, 0.1, 24, P.water); }
    if (p.fountain) { const [fx, fz] = p.fountain; g.cyl('wall', fx, 0, fz, 5, 5, 0.6, 20, P.curb); g.cyl('green', fx, 0.6, fz, 4.4, 4.4, 0.02, 20, P.water); g.cyl('wall', fx, 0.6, fz, 0.8, 0.5, 2.2, 10, P.curb); g.cyl('wall', fx, 2.8, fz, 2, 1.5, 0.3, 14, P.curb); }
    const dens = (p.trees || 1) * (x1 - x0) * (z1 - z0) / 140;
    for (let i = 0; i < dens; i++) { const x = x0 + 3 + pr() * (x1 - x0 - 6), z = z0 + 3 + pr() * (z1 - z0 - 6); if (ras.get(x, z) !== LU.PARK) continue; const onLoop = Math.abs(Math.hypot((x - cx) / rx, (z - cz) / rz) - 1) < 0.08; if (onLoop) continue; out.trees.push({ x, y: 0.04, z, s: 0.7 + pr() * 0.6, kind: p.pines ? (pr() < 0.75 ? 'pine' : 'park') : pr() < 0.25 ? 'conifer' : pr() < 0.4 ? 'cherry' : 'park' }); }
    for (let i = 0; i < 12; i++) { const a = pr() * Math.PI * 2, x = cx + Math.cos(a) * (rx + 2.2), z = cz + Math.sin(a) * (rz + 2.2); g.push(); g.frame(x, z, -a); g.box('wall', -0.9, 0.4, -0.25, 0.9, 0.5, 0.25, CE.C('#8a6a4f')); g.pop(); } /* benches */
  }
  for (const p of profile.plazas || []) { const [x0, z0, x1, z1] = p.rect; g.setTile((x0 + x1) / 2, (z0 + z1) / 2); g.flat('ground', x0, z0, x1, z1, 0.06, P.plaza); }

  /* 商店街 decoration: banner lamps on both sides, bunting across the street */
  if (stg) { const hr = roads.find(r => r.axis === 'h' && r.at === stg.h), cols = P.sign;
    for (let x = stg.x0; x <= stg.x1; x += 12) { if (inGridCarriage(x, stg.h + hr.tot - 0.6)) continue; g.setTile(x, stg.h);
      for (const sg of [-1, 1]) { const z = stg.h + sg * (hr.half + 0.4); g.beam('furn', [x, Ywalk, z], [x, 5.2, z], 0.14, 0.14, P.metal); g.box('furn', x - 0.35, 4.8, z - 0.35, x + 0.35, 5.4, z + 0.35, CE.C('#f4efe2'), CE.mul(P.lit, 1.6), 0); g.box('wall', x + 0.05, 2.8, z - 0.02, x + 0.75, 4.5, z + 0.02, cols[(((x / 12) | 0) % cols.length + cols.length) % cols.length], null, 0); out.lamps.push([x, 5.1, z]); }
      if (((x - stg.x0) / 12 | 0) % 2 === 0) { g.beam('furn', [x, 5.0, stg.h - hr.half - 0.4], [x + 6, 4.6, stg.h + hr.half + 0.4], 0.03, 0.03, CE.mul(P.metal, 0.5)); for (let k = 1; k < 6; k++) { const t = k / 6, px = x + 6 * t, pz = stg.h - hr.half - 0.4 + (hr.half * 2 + 0.8) * t, py = 5.0 - 0.4 * t - Math.sin(Math.PI * t) * 0.6; g.tri('wall', [px, py, pz], [px + 0.25, py, pz + 0.2], [px + 0.1, py - 0.6, pz + 0.1], null, cols[k % cols.length]); } }
    } }
  /* port: ship-to-shore container cranes on the wharf, booms over the water */
  if (profile.port) { const pt = profile.port, cc = CE.C(styleId === 'A' ? '#f0ede6' : styleId === 'C' ? '#ff6b5b' : '#c8462b'), cw = CE.C('#f2f1ec');
    for (let k = 0; k < pt.n; k++) { const z = pt.z0 + (k + 0.5) * (pt.z1 - pt.z0) / pt.n, xw = coastX(z); g.setTile(xw, z);
      for (const dz of [-7, 7]) { g.beam('metal', [xw - 8, 0, z + dz], [xw - 8, 38, z + dz], 1.2, 1.2, cc); g.beam('metal', [xw - 1, 0, z + dz], [xw - 1, 38, z + dz], 1.2, 1.2, cc); g.beam('metal', [xw - 8, 14, z + dz], [xw - 1, 14, z + dz], 0.8, 0.8, cw); g.beam('metal', [xw - 8, 0, z + dz], [xw - 1, 14, z + dz], 0.5, 0.5, cw); }
      g.beam('metal', [xw - 26, 40, z - 5], [xw + 34, 40, z - 5], 1.4, 1.8, cc); g.beam('metal', [xw - 26, 40, z + 5], [xw + 34, 40, z + 5], 1.4, 1.8, cc);
      g.box('metal', xw - 9, 38, z - 8, xw, 44, z + 8, cw, null, 0); g.beam('metal', [xw - 4, 44, z], [xw - 4, 54, z], 1.0, 1.0, cc); g.beam('metal', [xw - 4, 54, z], [xw + 30, 41, z], 0.25, 0.25, CE.mul(cc, 0.8)); g.beam('metal', [xw - 4, 54, z], [xw - 24, 41, z], 0.25, 0.25, CE.mul(cc, 0.8));
      g.box('wall', xw - 25, 36, z - 4, xw - 19, 40, z + 4, CE.C('#8b8f93'), null, 0);
    } }
  /* ---------- railways: viaduct, tracks, catenary, stations ---------- */
  for (const rl of profile.rails) {
    const x0 = rl.x - rl.w / 2, x1 = rl.x + rl.w / 2, Y = rl.deck, conc = CE.mul(P.bank, 1.04);
    for (let z = pl.z0 - 400; z < pl.z1 + 400; z += 40) {
      const z1 = z + 40; g.setTile(rl.x, z + 20);
      g.box('wall', x0, Y - 1.6, z, x1, Y, z1, conc, null, 0);
      g.box('wall', x0 - 0.1, Y, z, x0 + 0.3, Y + 1.3, z1, conc, null, 1); g.box('wall', x1 - 0.3, Y, z, x1 + 0.1, Y + 1.3, z1, conc, null, 1);
      for (const tx of [rl.x - 3.2, rl.x + 3.2]) { g.box('ground', tx - 1.6, Y, z, tx + 1.6, Y + 0.25, z1, CE.mul(P.asphalt2, 0.9), null, 1); for (const rx of [-0.55, 0.55]) g.box('metal', tx + rx - 0.06, Y + 0.25, z, tx + rx + 0.06, Y + 0.42, z1, CE.mul(metal, 0.7), null, 1); }
      if ((z / 40) % 1 === 0) { g.beam('metal', [x0 + 0.5, Y, z], [x0 + 0.5, Y + 7, z], 0.25, 0.25, metal); g.beam('metal', [x0 + 0.5, Y + 6.6, z], [x1 - 1, Y + 6.6, z], 0.18, 0.18, metal); }
      for (const tx of [rl.x - 3.2, rl.x + 3.2]) g.beam('metal', [tx, Y + 6.0, z], [tx, Y + 6.0, z1], 0.05, 0.05, CE.mul(metal, 0.4));
    }
    for (let z = pl.z0 - 400; z < pl.z1 + 400; z += 24) { /* piers, kept off carriageways */
      let zz = z; for (let k = 0; k < 6 && (ras.get(rl.x, zz) === LU.ROAD || water(rl.x, zz)); k++) zz += 3; if (ras.get(rl.x, zz) === LU.ROAD) continue;
      g.setTile(rl.x, zz); g.box('wall', rl.x - 4.5, 0, zz - 0.9, rl.x - 2.5, Y - 1.6, zz + 0.9, CE.mul(P.bank, 0.95), null, 1); g.box('wall', rl.x + 2.5, 0, zz - 0.9, rl.x + 4.5, Y - 1.6, zz + 0.9, CE.mul(P.bank, 0.95), null, 1);
    }
    for (const st of rl.stations) { /* platforms and canopies */
      g.setTile(rl.x, (st.z0 + st.z1) / 2); const extra = st.wide ? 14 : 6;
      g.box('wall', x0 - extra, Y - 1.6, st.z0, x0, Y, st.z1, conc, null, 0);
      for (let px = x0 - extra + 2; px < x1; px += 8) { g.box('ground', px, Y, st.z0, px + 3, Y + 1.0, st.z1, P.walk, null, 1); for (let z = st.z0 + 3; z < st.z1; z += 6) g.beam('metal', [px + 1.5, Y + 1, z], [px + 1.5, Y + 4.4, z], 0.2, 0.2, metal); g.box('metal', px - 1, Y + 4.4, st.z0, px + 4, Y + 4.8, st.z1, CE.mul(P.roof, 1.0), null, 0); }
      for (const z of [st.z0, st.z1]) g.box('wall', x0 - extra, 0, z - 1, x0 - extra + 3, Y - 1.6, z + 1, CE.mul(P.bank, 0.95), null, 1);
      out.landmarks.push({ id: 'st' + st.name, name: st.name, kind: 'station', aabb: [x0 - extra, 0, st.z0, x1, Y + 5, st.z1], top: [rl.x, Y + 6, (st.z0 + st.z1) / 2] });
    }
    out.rails = out.rails || []; out.rails.push(rl);
  }

  /* ---------- Metropolitan Expressway: over the river, along the waterfront, onto the bridge ---------- */
  const ew = profile.expressway, exPts = [];
  if (ew) {
    /* along the river to its mouth, then on piers just off the seawall, then up onto the bridge */
    let xm = -1400; for (; xm < 600; xm += 12) { if (xm + 20 > coastX(riverZ(xm))) break; exPts.push([xm, ew.y, riverZ(xm)]); }
    const z0e = riverZ(xm) + RW + 14; exPts.push([coastX(z0e) + 9, ew.y, z0e]);
    for (let z = z0e + 12; z <= br.z - 70; z += 12) exPts.push([coastX(z) + 9, ew.y, z]);
    const xs0 = coastX(br.z - 70) + 9; for (let k = 1; k <= 8; k++) { const t = k / 8; exPts.push([CE.lerp(xs0, br.xa, t), CE.lerp(ew.y, br.deck + 1.4, t * t * (3 - 2 * t)), CE.lerp(br.z - 70, br.z, Math.sin(t * Math.PI / 2))]); }
    for (let i = 0; i + 1 < exPts.length; i++) {
      const a = exPts[i], b = exPts[i + 1]; g.setTile(a[0], a[2]);
      g.beam('wall', [a[0], a[1] - 0.8, a[2]], [b[0], b[1] - 0.8, b[2]], ew.w, 1.6, CE.mul(P.bank, 1.05));
      const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz), nx = dz / L, nz = -dx / L;
      for (const sg of [-1, 1]) g.beam('wall', [a[0] + nx * sg * (ew.w / 2 - 0.2), a[1] + 0.55, a[2] + nz * sg * (ew.w / 2 - 0.2)], [b[0] + nx * sg * (ew.w / 2 - 0.2), b[1] + 0.55, b[2] + nz * sg * (ew.w / 2 - 0.2)], 0.35, 1.1, CE.mul(P.curb, 0.95));
      g.beam('ground', [a[0], a[1] + 0.02, a[2]], [b[0], b[1] + 0.02, b[2]], ew.w - 0.8, 0.02, P.asphalt);
      for (const o of [-3.5, 3.5]) if (i % 2 === 0) g.beam('mark', [a[0] + nx * o, a[1] + 0.05, a[2] + nz * o], [a[0] + nx * o + dx * 0.5, a[1] + 0.05 + (b[1] - a[1]) * 0.5, a[2] + nz * o + dz * 0.5], 0.15, 0.02, P.mark);
      if (i % 3 === 0 && (a[0] > pl.x0 - 200)) { /* T pier */
        let px = a[0], pz = a[2]; if (ras.get(px, pz) === LU.ROAD) continue;
        g.box('wall', px - 1.2, WL, pz - 1.2, px + 1.2, a[1] - 1.6, pz + 1.2, CE.mul(P.bank, 0.95), null, 1);
        if (i % 6 === 0 && inPlan(px, pz)) { out.lamps.push([px + nx * 7.2, a[1] + 6.6, pz + nz * 7.2]); g.beam('metal', [px + nx * 7.4, a[1], pz + nz * 7.4], [px + nx * 7.4, a[1] + 7, pz + nz * 7.4], 0.18, 0.18, metal); g.box('metal', px + nx * 7 - 0.3, a[1] + 6.8, pz + nz * 7 - 0.3, px + nx * 7 + 0.3, a[1] + 7.0, pz + nz * 7 + 0.3, metal, lampEm, 0); }
      }
    }
  }
  out.exPts = exPts;
  /* Rainbow Bridge */
  if (br && CE.TOKYO_ASSETS && profile.id === 'tokyo') { g.setTile((br.xa + br.xb) / 2, br.z); g.identity(); for (let L = 0; L < 3; L++) { curG = GL[L]; GL[L].setTile((br.xa + br.xb) / 2, br.z); GL[L].identity(); CE.TOKYO_ASSETS.rainbowBridge(GL[L], ctxFor(seed + 9, L), br); } curG = g; out.landmarks.push({ id: 'rainbow', name: 'レインボーブリッジ', kind: 'landmark', aabb: [br.xa, -2, br.z - 18, br.xb, br.H, br.z + 18], top: [(br.t1 + br.t2) / 2, br.H + 4, br.z] }); }

  /* ---------- landmarks ---------- */
  const LMA = profile.id === 'tokyo' ? CE.TOKYO_ASSETS : {};
  for (const l of profile.landmarks) {
    const fn = LMA[l.fn]; if (!fn) continue;
    const [x0, z0, x1, z1] = l.rect, rot = rotOf(l.front || 'S'), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const W = (l.front === 'E' || l.front === 'W') ? z1 - z0 : x1 - x0, Dd = (l.front === 'E' || l.front === 'W') ? x1 - x0 : z1 - z0;
    g.setTile(cx, cz); g.frame(cx, cz, rot); g.flat('ground', -W / 2, -Dd / 2, W / 2, Dd / 2, 0.05, P.plaza); g.identity();
    let res = null; for (let L = 0; L < 3; L++) { const G = GL[L]; curG = G; G.setTile(cx, cz); G.frame(cx, cz, rot); G.ao = true; const r = fn(G, ctxFor(seed + CE.hash(l.id), L), { w: W, d: Dd }) || { h: 30 }; if (!res) res = r; G.ao = false; G.identity(); } curG = g;
    const fac = l.facility ? profile.facilities.find(f => f.id === l.facility) : null;
    const rec = { id: l.id, name: l.name, kind: 'landmark', aabb: [x0, 0, z0, x1, res.h, z1], top: [l.at[0], res.h + 6, l.at[1]], fac: l.facility ? { id: 'station', name: '空港・駅', sub: l.name, cat: 'station', fn: ['都市間移動', '出張'] } : null };
    out.landmarks.push(rec);
  }

  /* ---------- 7. buildings ---------- */
  const floorsFor = (t, dist, rr, l) => {
    const big = dist.id === 'shinjuku' || dist.id === 'marunouchi';
    switch (t) {
      case 'tower': return Math.round((big ? 36 : 26) + rr() * (big ? 16 : 12));
      case 'hq': return Math.round(26 + rr() * 12);
      case 'office': return dist.utility ? Math.round(4 + rr() * 3) : Math.round(7 + rr() * 7);
      case 'commercial': return Math.round(5 + rr() * 5);
      case 'dept': return Math.round(8 + rr() * 2);
      case 'hotel': return Math.round(22 + rr() * 14);
      case 'condo': return Math.round(30 + rr() * 16);
      case 'apartment': return Math.round(3 + rr() * 4);
      case 'warehouse': return 2 + (rr() < 0.4 ? 1 : 0);
      case 'public': return Math.round(4 + rr() * 3);
      case 'curved': return Math.round(26 + rr() * 16);
      case 'twin': return Math.round(30 + rr() * 14);
      case 'complex': return Math.round(30 + rr() * 10);
      case 'court': return Math.round(5 + rr() * 4);
      case 'terrace': return Math.round(9 + rr() * 6);
      case 'zakkyo': return Math.round(7 + rr() * 4);
      case 'historic': return Math.round(3 + rr() * 1.4);
      case 'station': return 8;
      case 'exchange': return 5;
      case 'bank': return 4;
      case 'embassy': return 3;
      case 'konbini': case 'factory': return 1;
      default: return 2;
    }
  };
  let bid = 0;
  for (const l of lots) {
    const [w, d] = localWD(l), rot = rotOf(l.front), rr = CE.rng(seed ^ CE.hash(l.cx.toFixed(1) + ',' + l.cz.toFixed(1)));
    g.setTile(l.cx, l.cz); g.frame(l.cx, l.cz, rot);
    const siteC = l.type === 'green' ? P.grass : (l.dist.id === 'shitamachi' || l.dist.id === 'oshiage') ? CE.mul(P.site, 0.98) : P.site;
    g.flat(l.type === 'green' ? 'green' : 'ground', -w / 2 + 0.2, -d / 2 + 0.2, w / 2 - 0.2, d / 2 - 0.2, 0.03, CE.vary(siteC, rr, 0.03));
    if (l.type === 'green') { for (let i = 0; i < w * d / 60; i++) { const p = toW(-w / 2 + 2 + rr() * (w - 4), 0, -d / 2 + 2 + rr() * (d - 4)); out.trees.push({ x: p[0], y: 0.03, z: p[2], s: 0.55 + rr() * 0.3, kind: 'park' }); } g.identity(); continue; }
    const fn = CE.ASSETS.types[l.type]; if (!fn) { g.identity(); continue; }
    const b = { w, d, floors: floorsFor(l.type, l.dist, rr, l), owned: l.fac && l.fac.owned, corner: l.corner, shop: l.shop, res: l.res, shape: l.shape };
    g.identity(); const sb = (seed ^ CE.hash('b' + l.cx.toFixed(1) + ',' + l.cz.toFixed(1))) >>> 0;
    let res = null; for (let L = 0; L < 3; L++) { const G = GL[L]; curG = G; G.setTile(l.cx, l.cz); G.frame(l.cx, l.cz, rot); G.ao = true; const r = fn(G, ctxFor(sb, L), b) || { h: 10 }; if (!res) res = r; G.ao = false; G.identity(); } curG = g;
    if (l.type === 'tower' || l.type === 'hq' || l.type === 'office') { /* plaza planting in front of big buildings */
      g.frame(l.cx, l.cz, rot); if (l.type !== 'office') for (let i = 0; i < 4; i++) { const p = toW(-w / 2 + 3 + i * (w - 6) / 3, 0, d / 2 - 2); out.trees.push({ x: p[0], y: 0.03, z: p[2], s: 0.55, kind: 'street' }); } g.identity();
    }
    bid++; const rec = { id: profile.id + ':' + l.type + ':' + Math.round(l.cx) + ':' + Math.round(l.cz), owner: l.fac && l.fac.owned ? 'player' : null, kind: l.type, name: CE.TYPE_NAMES[l.type] || l.type, district: l.dist.name, floors: b.floors, h: res.h, aabb: [l.x0, 0, l.z0, l.x1, res.h, l.z1], top: [l.cx, res.h + 4, l.cz], fac: l.fac || null, lot: l };
    out.buildings.push(rec); if (l.fac) out.facilities.push(rec);
  }
  for (const l of out.landmarks) if (l.fac) out.facilities.push(l);

  /* ---------- outskirts: lower-detail city beyond the plan so the map has no hard edge ---------- */
  {
    const orr = CE.rng(seed + 31), longRoads = roads.filter(r => r.a <= -1400 || r.b >= 1400);
    for (let x = -1300; x < 900; x += 30) for (let z = -1300; z < 1300; z += 30) {
      const cx = x + orr() * 6, cz = z + orr() * 6; if (inPlan(cx, cz, 20)) continue; if (water(cx, cz) || water(cx + 12, cz) || water(cx - 12, cz) || Math.abs(cz - riverZ(cx)) < RW + 12) continue;
      if (longRoads.some(r => Math.abs((r.axis === 'v' ? cx : cz) - r.at) < r.tot + 9)) continue;
      if (profile.rails.some(rl => Math.abs(cx - rl.x) < rl.w / 2 + 9)) continue;
      const dist = Math.hypot(cx, cz), w = 12 + orr() * 12, d = 12 + orr() * 12, westTall = cx < -300 && cz < 120 && cz > -190 ? 2.4 : 1;
      if (orr() < 0.22) continue; /* gaps: courtyards, low roofs, parks */
      const h = Math.max(5, (6 + orr() * 22) * westTall * CE.clamp(1.25 - dist / 1500, 0.35, 1.1));
      const fogC = CE.C(S.light.day.fog), base = CE.mix(CE.vary(CE.pick(orr, P.walls), orr, 0.05), fogC, CE.clamp((dist - 500) / 900, 0.15, 0.6));
      g.setTile(cx, cz); const kind = h > 40 ? CE.pick(orr, ['curtain', 'grid', 'ribbon']) : CE.pick(orr, ['punched', 'ribbon', 'balcony', 'punched']);
      CE.ASSETS.tbox(g, { seed: (Math.abs(cx * 7 + cz * 13) | 0) + 11, lod: 2 }, cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2, 0, h, { kind, wall: base, glass: CE.mix(CE.pick(orr, P.glass), base, 0.35), fh: h > 40 ? 4 : 3.2, bay: 3, lit: 0.3, roof: CE.mul(P.roof, 0.95) });
      if (orr() < 0.25) out.trees.push({ x: cx + w / 2 + 3, y: 0, z: cz, s: 0.7, kind: 'park' });
    }
  }

  /* ---------- materials, meshes ---------- */
  const mats = CE.makeMaterials(S, opts.envMap);
  if (!S.lambert) mats.glassM = CE.patchEm(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.04, metalness: 0.75, envMap: opts.envMap || null, envMapIntensity: 1.5 }), true); else mats.glassM = mats.glass;
  const tex = CE.makeFacadeTextures(opts.renderer); for (const k of CE.FACADE_KINDS) mats['f_' + k] = CE.makeFacadeMaterial(S, tex[k], opts.envMap, S.pal.lit);
  const cast = { wall: { cast: true }, glass: { cast: false }, glassM: { cast: false }, metal: { cast: true }, furn: { cast: false }, ground: { cast: false }, mark: { cast: false }, green: { cast: false } }; for (const k of CE.FACADE_KINDS) cast['f_' + k] = { cast: true };
  const meshes = g.build(mats, cast); meshes.forEach(m => root.add(m));
  out.lodMeshes = GL.map(G => { const ms = G.build(mats, cast); ms.forEach(m => root.add(m)); return ms; });
  out.baseMeshes = meshes; out.lodVerts = GL.map(G => G.verts);
  for (const geo of groundMeshes) { const m = new THREE.Mesh(geo, mats.ground); m.receiveShadow = true; m.matrixAutoUpdate = false; root.add(m); }
  out.verts = g.verts + GL[0].verts; out.mats = mats;
  out.root = root; out.P = P; out.S = S; out.roads = roads; out.lots = lots; out.raster = ras;

  /* lanes for traffic (left-hand traffic) */
  for (const r of roads) {
    if (r.pedestrian) continue;
    const a = Math.max(r.a, pl.z0 - 80 + (r.axis === 'h' ? pl.x0 - pl.z0 : 0)), b = Math.min(r.b, (r.axis === 'v' ? pl.z1 : pl.x1) + 80);
    const lo = Math.max(r.a, (r.axis === 'v' ? pl.z0 : pl.x0) - 80), hi = Math.min(r.b, (r.axis === 'v' ? pl.z1 : pl.x1) + 80);
    const stops = crossOf(r).filter(x => x.i.signal);
    for (const dir of [1, -1]) for (let k = 0; k < r.lanes; k++) {
      const off = r.median / 2 + (k + 0.5) * r.laneW, side = r.axis === 'v' ? (dir > 0 ? 1 : -1) : (dir > 0 ? -1 : 1);
      out.lanes.push({ road: r, axis: r.axis, at: r.at + side * off, a: lo, b: hi, dir, y: Ylane, stops: stops.map(x => ({ s: dir > 0 ? (x.at - x.c.tot - 6.6) - lo : hi - (x.at + x.c.tot + 6.6), i: x.i })).filter(q => q.s > 0).sort((p, q) => p.s - q.s), len: hi - lo, cls: r.cls });
    }
  }
  /* expressway lanes (polyline), both directions, extended across the bridge */
  if (exPts.length) {
    const poly = exPts.concat([[br.xb + 40, br.deck + 1.4, br.z]]);
    for (const dir of [1, -1]) for (const o of [1.9, 5.3]) {
      const src = dir > 0 ? poly : poly.slice().reverse(), pts = [];
      for (let i = 0; i < src.length; i++) { const a = src[Math.max(0, i - 1)], b = src[Math.min(src.length - 1, i + 1)], dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz) || 1; pts.push([src[i][0] + dz / L * o, src[i][1] + 0.05, src[i][2] - dx / L * o]); }
      const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]));
      out.lanes.push({ poly: pts, cum, len: cum[cum.length - 1], stops: [], cls: 'express', dir });
    }
  }
  for (const cv of curves) for (const dir of [1, -1]) for (let k = 0; k < cv.lanes; k++) { /* curved roads */
    const o = cv.median / 2 + (k + 0.5) * cv.laneW, src = dir > 0 ? cv.dense : cv.dense.slice().reverse(), pts = [];
    for (let i = 0; i < src.length; i++) { const a = src[Math.max(0, i - 1)], b = src[Math.min(src.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1; pts.push([src[i][0] + dz / L * o, Ylane, src[i][1] - dx / L * o]); }
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]));
    out.lanes.push({ poly: pts, cum, len: cum[cum.length - 1], stops: [], cls: cv.cls, dir });
  }
  out.stats = { lots: lots.length, buildings: out.buildings.length, blocks: blocks.length, trees: out.trees.length, verts: g.verts + GL[0].verts + GL[1].verts + GL[2].verts, lodVerts: GL.map(G => G.verts), ms: Math.round(performance.now() - t0) };

  /* interference check: every building lot is free land; no two lots overlap; nothing on water, roads or rails */
  out.check = () => {
    const bad = { road: 0, water: 0, rail: 0, overlap: 0 }, L = out.buildings.map(b => b.lot);
    for (const l of L) { for (let x = l.x0 + 0.5; x < l.x1; x += 1) for (let z = l.z0 + 0.5; z < l.z1; z += 1) { const v = ras.get(x, z); if (v === LU.ROAD || v === LU.WALK) bad.road++; if (v === LU.WATER || water(x, z)) bad.water++; if (v === LU.RAIL) bad.rail++; } }
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; if (a.x0 < b.x1 - 0.01 && b.x0 < a.x1 - 0.01 && a.z0 < b.z1 - 0.01 && b.z0 < a.z1 - 0.01) bad.overlap++; }
    for (const lm of profile.landmarks) { const [x0, z0, x1, z1] = lm.rect; for (let x = x0 + 0.5; x < x1; x += 1) for (let z = z0 + 0.5; z < z1; z += 1) { const v = ras.get(x, z); if (v === LU.ROAD) bad.road++; if (water(x, z)) bad.water++; } }
    return bad;
  };
  return out;
};
CE.TYPE_NAMES = { tower: '超高層オフィスビル', hq: '大企業本社', office: '中層オフィスビル', bank: '銀行（石造）', exchange: '証券取引所', commercial: '商業ビル', dept: '百貨店', hotel: 'ホテル', condo: '高層マンション', apartment: '中低層マンション', house: '戸建て住宅', restaurant: '飲食店', konbini: 'コンビニエンスストア', station: '駅ビル', warehouse: '倉庫', factory: '工場', public: '公共施設', embassy: '大使館', shrine: '神社', parking: 'コインパーキング' };

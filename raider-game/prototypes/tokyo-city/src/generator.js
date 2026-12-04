/* =====================================================================
   City generator (city-agnostic). Order of work:
   1 terrain / water   2 arterial roads   3 rails, parks, reserved land
   4 district-grown local roads and alleys   5 frontage lots along curves
   6 blocks -> lots -> parcels   7 zoning (with district blending)
   8 base geometry (ground, roads, furniture, infrastructure, yards)
   9 buildings, emitted per spatial chunk in three LODs (rebuildable)
   Buildings never come first: every lot is cut from land the raster says
   is free, so nothing can sit on a road, water or a railway.
   City-specific data comes only from the profile and district profiles.
   ===================================================================== */
'use strict';
CE.ROAD = {
  arterial: { cw: 22, sw: 6, lanes: 3, laneW: 3.25, median: 2.5 },
  general: { cw: 13, sw: 4, lanes: 2, laneW: 3.25, median: 0 },
  local: { cw: 7, sw: 2.5, lanes: 1, laneW: 3.5, median: 0 },
  alley: { cw: 4, sw: 0, lanes: 0, laneW: 0, median: 0 },
};
CE.LU.LOT = 10;
CE.CHUNK = 200; CE.SUPER = 3; /* LOD chunk size (m) and how many chunks a far-LOD super-chunk merges per side */
/* the size of the detail that LOD 0 adds, per building type (m): drives the projected-size LOD choice */
CE.FEATURE = { school: 3.2, house: 2.2, restaurant: 2.2, shrine: 2.0, konbini: 2.6, zakkyo: 2.6, apartment: 2.8, historic: 2.6, bank: 3.0, embassy: 3.0, commercial: 3.2, court: 3.2, office: 3.4, terrace: 3.4, public: 3.4, exchange: 3.4, condo: 3.4, dept: 3.6, hotel: 3.6, station: 3.6, construction: 3.5, devsite: 3.5, vacant: 3.4, tower: 4.0, hq: 4.0, curved: 4.0, twin: 4.0, complex: 4.0, warehouse: 4.5, factory: 4.5, yard: 4.5, parking: 5, green: 5, reserve: 2.0 };

CE.TYPE_EXTRA = CE.TYPE_EXTRA || {};
CE.generate = function (profile, styleId, opts) {
  opts = opts || {};
  const S = CE.STYLES[styleId], D = S.detail, LU = CE.LU, t0 = performance.now(), state = opts.state || null;
  const P = {}; for (const k in S.pal) { const v = S.pal[k]; P[k] = Array.isArray(v) ? v.map(CE.C) : CE.C(v); }
  if (!P.alley) P.alley = CE.mix(P.walk, P.asphalt2, 0.45);
  const seed = profile.seed, R = CE.rng(seed);
  const out = { cityId: profile.id, layoutVersion: profile.layoutVersion, buildings: [], landmarks: [], trees: [], cars: [], lamps: [], signals: [], lanes: [], stats: {} };

  /* ---------- 1. terrain and water ---------- */
  const cr = (pts, t) => { /* Catmull-Rom over [key, value] pairs, sampled at key t */
    let i = 0; while (i < pts.length - 2 && pts[i + 1][0] < t) i++;
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const u = CE.clamp((t - p1[0]) / (p2[0] - p1[0]), 0, 1), u2 = u * u, u3 = u2 * u;
    return 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * u + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * u2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * u3);
  };
  const coastX = z => cr(profile.coast, z), riverZ = x => cr(profile.river.pts, x), RW = profile.river.w / 2;
  const islands = profile.islands || (profile.island ? [profile.island] : []), canals = profile.canals || [];
  const inIsl = (isl, x, z) => { const r = 22, cx = CE.clamp(x, isl.x0 + r, isl.x1 - r), cz = CE.clamp(z, isl.z0 + r, isl.z1 - r); return Math.hypot(x - cx, z - cz) <= r; };
  const inIsland = (x, z) => islands.some(i => inIsl(i, x, z));
  const inCanal = (x, z) => canals.some(c => x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1);
  /* Phase 6A: an optional second shore on the WEST (coastW: [z, x] points, water lies west of it), for a city on an island between two rivers
     (New York: the Hudson west of Manhattan, the East River east of it). A profile without coastW (Tokyo) takes none of these paths. */
  const coastWX = profile.coastW ? (z => cr(profile.coastW, z)) : null, westWet = (x, z) => !!coastWX && x < coastWX(z) && !inIsland(x, z);
  const water = (x, z) => (x > coastX(z) && !inIsland(x, z)) || westWet(x, z) || (Math.abs(z - riverZ(x)) < RW && x < coastX(z) + 40) || inCanal(x, z);
  out.coastWX = coastWX; out.water = water; out.coastX = coastX; out.riverZ = riverZ;
  const Ter = CE.makeTerrain(profile.terrain), H = Ter ? Ter.h : () => 0; out.terrain = Ter; out.H = H;
  const pl = profile.plan, ras = new CE.Raster(pl.x0, pl.z0, pl.x1, pl.z1, 1);
  ras.fillFn((x, z) => water(x, z), LU.WATER);

  /* districts: the most specific area wins; weights blend neighbours across a band */
  const DIST = profile.districts, DBY = {}; for (const d of DIST) DBY[d.id] = d;
  const districtAt = (x, z) => DIST.find(d => x >= d.area[0] && x < d.area[2] && z >= d.area[1] && z < d.area[3]) || DIST[DIST.length - 1];
  const coreOf = d => d.parent ? DBY[d.parent] : d;
  const sdist = (d, x, z) => Math.min(x - d.area[0], d.area[2] - x, z - d.area[1], d.area[3] - z);
  const weightsAt = (x, z) => {
    const w = []; let sum = 0;
    for (const d of DIST) { const B = d.blend || 0, s = sdist(d, x, z); const v = B > 0 ? CE.smooth(-B, B, s) : (s > 0 ? 1 : 0); if (v > 0.001) w.push({ d, v }); }
    for (const a of w) if (a.d.parent) { const p = w.find(q => q.d.id === a.d.parent); if (p) p.v *= 1 - a.v; } /* a sub-area replaces its parent */
    for (const a of w) sum += a.v; if (!sum) return [{ d: districtAt(x, z), v: 1 }];
    for (const a of w) a.v /= sum; return w.filter(a => a.v > 0.001);
  };

  /* ---------- 2. arterial roads (profile) ---------- */
  const roads = profile.roads.map((r, i) => {
    const d = CE.ROAD[r.cls], axis = r.v != null ? 'v' : 'h', at = r.v != null ? r.v : r.h;
    const a = r.a === 'coastW' ? coastWX(at) + 14 : r.a, b = r.b === 'coast' ? coastX(at) - 14 : r.b;
    return Object.assign({ id: 'r' + i, axis, at, a, b, tot: d.cw / 2 + d.sw, half: d.cw / 2 }, d, r);
  });
  const rrect = (r, lo, hi) => r.axis === 'v' ? [r.at + lo, r.a, r.at + hi, r.b] : [r.a, r.at + lo, r.b, r.at + hi];
  const rasterRoad = (r, only) => { if (r.sw > 0) { const a = rrect(r, -r.tot, -r.half), b = rrect(r, r.half, r.tot); ras.fill(a[0], a[1], a[2], a[3], LU.WALK, only); ras.fill(b[0], b[1], b[2], b[3], LU.WALK, only); } const c = rrect(r, -r.half, r.half); ras.fill(c[0], c[1], c[2], c[3], LU.ROAD, only ? only.concat([LU.WALK, LU.ROAD]) : null); };
  for (const r of roads) rasterRoad(r);
  /* diagonal and curved roads (polylines): carriageway over everything but water, sidewalks over free land */
  /* road shapes beyond the axis grid (schema v2): a rotated grid (rotGrid) and an irregular road graph (roadGraph: nodes + edges,
     T-junctions where an edge ends on another). Both become polyline roads, so lots, sidewalks and lanes come from the same code. */
  const DRIVE = (profile.style && profile.style.drive) === 'right' ? -1 : 1; out.drive = DRIVE > 0 ? 'left' : 'right'; /* +1: keep left (Japan, UK, HK) */
  const extraCurves = [];
  for (const gq of profile.rotGrid || []) { const c = Math.cos(gq.rot), sn = Math.sin(gq.rot), P2 = (u, v) => [gq.cx + u * c - v * sn, gq.cz + u * sn + v * c], [Lu, Lv] = gq.len, [su, sv] = gq.step;
    for (let v = -Lv / 2; v <= Lv / 2 + 0.1; v += sv) extraCurves.push({ name: `${gq.name || 'grid'} 通り ${Math.round(v)}`, cls: gq.cls[0], pts: [P2(-Lu / 2, v), P2(Lu / 2, v)], grid: true });
    for (let u = -Lu / 2; u <= Lu / 2 + 0.1; u += su) extraCurves.push({ name: `${gq.name || 'grid'} 横 ${Math.round(u)}`, cls: gq.cls[1], pts: [P2(u, -Lv / 2), P2(u, Lv / 2)], grid: true }); }
  if (profile.roadGraph) { const G2 = profile.roadGraph; G2.edges.forEach((e, i) => extraCurves.push({ name: (G2.names && G2.names[i]) || `道 ${i + 1}`, cls: e[2] || 'local', pts: [G2.nodes[e[0]]].concat(e[3] || [], [G2.nodes[e[1]]]), graph: true }));
    const deg = G2.nodes.map(() => 0); for (const e of G2.edges) { deg[e[0]]++; deg[e[1]]++; } out.graphJunctions = { T: deg.filter(d => d === 3).length, X: deg.filter(d => d >= 4).length, ends: deg.filter(d => d === 1).length }; }
  const curves = (profile.curves || []).concat(extraCurves).map(cv => { const d = CE.ROAD[cv.cls]; let pts = cv.pts; if (cv.fn) { pts = []; for (let x = cv.fn.x0; x <= cv.fn.x1 + 0.1; x += 10) pts.push([x, cv.fn.z + cv.fn.amp * Math.sin((x - cv.fn.x0) / cv.fn.len)]); }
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

  /* ---------- 3. promenades, rails, parks, plazas, landmarks ---------- */
  ras.fillFn((x, z) => Math.abs(z - riverZ(x)) < RW + profile.river.promenade, LU.BANK, [LU.LAND]);
  ras.fillFn((x, z) => !inIsland(x, z) && x > coastX(z) - 9, LU.BANK, [LU.LAND]);
  if (coastWX) ras.fillFn((x, z) => !inIsland(x, z) && x < coastWX(z) + 9, LU.BANK, [LU.LAND]);
  ras.fillFn((x, z) => canals.some(c => x > c.x0 - 5 && x < c.x1 && z > c.z0 - 5 && z < c.z1 + 5), LU.BANK, [LU.LAND]);
  for (const rl of profile.rails) ras.fill(rl.x - rl.w / 2 - 1, pl.z0, rl.x + rl.w / 2 + 1, pl.z1, LU.RAIL, [LU.LAND, LU.BANK, LU.WALK]);
  const br = profile.bridge; if (br) { ras.fill(br.xa - 14, br.z - 22, br.xa + 10, br.z + 22, LU.RESERVED, [LU.LAND, LU.BANK, LU.WALK]); ras.fill(br.xb - 10, br.z - 22, br.xb + 22, br.z + 22, LU.RESERVED, [LU.LAND, LU.BANK]); }
  for (const p of profile.parks) ras.fill(p.rect[0], p.rect[1], p.rect[2], p.rect[3], LU.PARK, [LU.LAND, LU.BANK]);
  const palace = profile.palace && profile.parks.find(p => p.name === profile.palace.park);
  if (palace) { const [x0, z0, x1, z1] = palace.rect, m = profile.palace.moat; ras.fill(x0, z0, x0 + m, z1, LU.WATER, [LU.PARK]); ras.fill(x0, z0, x1, z0 + m, LU.WATER, [LU.PARK]); ras.fill(x0, z1 - m, x1, z1, LU.WATER, [LU.PARK]); }
  for (const p of profile.plazas || []) ras.fill(p.rect[0], p.rect[1], p.rect[2], p.rect[3], LU.PLAZA, [LU.LAND]);
  for (const l of profile.landmarks) ras.fill(l.rect[0], l.rect[1], l.rect[2], l.rect[3], LU.RESERVED, [LU.LAND, LU.PARK]);
  for (const dk of profile.decks || []) for (let i = 0; i + 1 < dk.pts.length; i++) { const [ax, az] = dk.pts[i], [bx, bz] = dk.pts[i + 1], m = dk.w / 2 + 1.5; ras.fill(Math.min(ax, bx) - m - (i === 0 ? 11 : 0), Math.min(az, bz) - m - (i === 0 ? 11 : 0), Math.max(ax, bx) + m, Math.max(az, bz) + m, LU.RESERVED, [LU.LAND]); } /* keep buildings clear of the decks and their stairs */

  /* ---------- 4. district-grown local roads and alleys (road hierarchy: arterial > general > local > alley) ----------
     Lines are laid at each district's spacing, then kept only where they run over free land and join an
     existing street; some are dropped on purpose so blocks stay uneven and T-junctions appear. */
  const procRoads = [];
  const growRoads = (cls) => {
    const C = CE.ROAD[cls];
    for (const d of DIST) {
      const cfg = d.roads && d.roads[cls]; if (!cfg) continue;
      const rr = CE.rng(seed ^ CE.hash(d.id + ':' + cls)), w = cls === 'alley' ? (cfg.w || C.cw) : C.cw, tot = w / 2 + C.sw, half = w / 2;
      const ax0 = Math.max(d.area[0], pl.x0 + 8), ax1 = Math.min(d.area[2], pl.x1 - 8), az0 = Math.max(d.area[1], pl.z0 + 8), az1 = Math.min(d.area[3], pl.z1 - 8);
      if (ax1 - ax0 < 20 || az1 - az0 < 20) continue;
      for (const axis of cfg.axis ? [cfg.axis] : ['v', 'h']) {
        const [p0, p1, s0, s1] = axis === 'v' ? [ax0, ax1, az0, az1] : [az0, az1, ax0, ax1];
        for (let pos = p0 + cfg.spacing * 0.5; pos < p1 - 4; pos += cfg.spacing) {
          const at = Math.round(pos + (rr() - 0.5) * 2 * (cfg.jitter || 0));
          const cell = (s, o) => axis === 'v' ? ras.get(at + o, s) : ras.get(s, at + o);
          const free = s => { for (let o = -tot; o <= tot; o += 1) if (cell(s, o) !== LU.LAND) return false; const x = axis === 'v' ? at : s, z = axis === 'v' ? s : at; if (districtAt(x, z) !== d) return false; if (cfg.near && Math.hypot(x - cfg.near.x, z - cfg.near.z) > cfg.near.r) return false; return true; };
          const isRoad = s => { const v = cell(s, 0); return v === LU.ROAD || v === LU.WALK; };
          let s = s0;
          while (s < s1) {
            while (s < s1 && !free(s)) s++; const a0 = s; while (s < s1 && free(s)) s++; const b0 = s;
            if (b0 - a0 < (cls === 'alley' ? 12 : 26)) continue;
            /* reach into the street at each end so the new road joins it */
            const reach = (from, dir) => { let q = from; for (let k = 0; k < 36; k++) { const v = cell(q, 0); if (v === LU.ROAD) { let e = q; while (cell(e + dir, 0) === LU.ROAD && Math.abs(e - from) < 40) e += dir; return Math.round((q + e) / 2); } if (v !== LU.WALK && v !== LU.ROAD) return null; q += dir; } return null; };
            const ea = isRoad(a0 - 1) ? reach(a0 - 1, -1) : null, eb = isRoad(b0) ? reach(b0, 1) : null;
            const both = ea != null && eb != null, one = ea != null || eb != null;
            const keep = rr(), drop = rr();
            if (!one || (!both && keep > (cls === 'alley' ? 0.35 : 0.45))) continue;
            if (drop < (cfg.drop || 0) || (cls === 'alley' && drop > (cfg.prob == null ? 1 : cfg.prob))) continue;
            const r = Object.assign({ id: 'p' + (roads.length + procRoads.length), axis, at, a: ea != null ? ea : a0, b: eb != null ? eb : b0, tot, half, proc: true, district: d.id }, C, { cw: w, cls, pedestrian: cls === 'alley' });
            procRoads.push(r); rasterRoad(r, [LU.LAND]);
          }
        }
      }
    }
  };
  growRoads('local'); growRoads('alley');
  for (const r of procRoads) roads.push(r);
  const inter = [];
  for (const v of roads) if (v.axis === 'v') for (const h of roads) if (h.axis === 'h' && v.a <= h.at && h.at <= v.b && h.a <= v.at && v.at <= h.b) {
    const big = (v.cls !== 'local' && v.cls !== 'alley') || (h.cls !== 'local' && h.cls !== 'alley');
    inter.push({ x: v.at, z: h.at, v, h, signal: big && !v.proc && !h.proc, scramble: h.scramble === v.at, off: R() * 30 });
  }
  out.inter = inter;
  const crossOf = r => inter.filter(i => i.v === r || i.h === r).map(i => ({ i, c: i.v === r ? i.h : i.v, at: i.v === r ? i.z : i.x })).sort((p, q) => p.at - q.at);

  /* ---------- 5. frontage lots along curved and diagonal roads (rotated to face the street) ---------- */
  const lots = [];
  const lotPoly = (cx, cz, rot, w, d) => { const c = Math.cos(rot), s = Math.sin(rot), P = (lx, lz) => [cx + lx * c + lz * s, cz - lx * s + lz * c]; return [P(-w / 2, -d / 2), P(w / 2, -d / 2), P(w / 2, d / 2), P(-w / 2, d / 2)]; };
  const cellsIn = (cx, cz, rot, w, d, fn) => { const c = Math.cos(rot), s = Math.sin(rot); for (let lz = -d / 2 + 0.5; lz < d / 2; lz += 1) for (let lx = -w / 2 + 0.5; lx < w / 2; lx += 1) { if (fn(cx + lx * c + lz * s, cz - lx * s + lz * c) === false) return false; } return true; };
  for (const cv of curves) {
    const pts = cv.dense, cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const at = s => { let i = 1; while (i < cum.length - 1 && cum[i] < s) i++; const t = (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1), a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, tx: (b[0] - a[0]) / L, tz: (b[1] - a[1]) / L }; };
    const rc = CE.rng(seed ^ CE.hash('curve:' + cv.name));
    for (const sg of [-1, 1]) {
      let s = 8;
      while (s < cum[cum.length - 1] - 8) {
        const p0 = at(s), dist = districtAt(p0.x, p0.z), w = CE.clamp(dist.lot[0] + rc() * (Math.min(dist.lot[1], 24) - dist.lot[0]), 8, 24);
        const p = at(s + w / 2); let ok = false;
        for (const d of [CE.clamp(w * 1.35, 12, 26), CE.clamp(w, 10, 18)]) {
          const nx = p.tz * sg, nz = -p.tx * sg, off = cv.tot + 0.6 + d / 2, cx = p.x + nx * off, cz = p.z + nz * off, rot = Math.atan2(-nx, -nz);
          if (!cellsIn(cx, cz, rot, w, d, (x, z) => ras.get(x, z) === LU.LAND)) continue;
          cellsIn(cx, cz, rot, w, d, (x, z) => { ras.fill(x - 0.5, z - 0.5, x + 0.5, z + 0.5, LU.LOT); });
          const poly = lotPoly(cx, cz, rot, w, d), xs = poly.map(q => q[0]), zs = poly.map(q => q[1]);
          lots.push({ cx, cz, w, d, rot, rotated: true, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), poly, front: 'S', frontage: w, corner: false, street: cv.name });
          ok = true; break;
        }
        s += ok ? w + 0.4 : 5;
      }
    }
  }

  /* ---------- 6. blocks -> lots ---------- */
  const blocks = ras.components(LU.LAND, 150);
  const fitLot = (x0, z0, x1, z1) => { /* shrink a candidate until it is entirely free land */
    for (let k = 0; k < 90; k++) {
      if (x1 - x0 < 6 || z1 - z0 < 6) return null;
      if (ras.all(x0, z0, x1, z1, [LU.LAND])) return [x0, z0, x1, z1];
      const c = [ras.count(x0, z0, x0 + 1, z1, LU.LAND) / (z1 - z0), ras.count(x1 - 1, z0, x1, z1, LU.LAND) / (z1 - z0), ras.count(x0, z0, x1, z0 + 1, LU.LAND) / (x1 - x0), ras.count(x0, z1 - 1, x1, z1, LU.LAND) / (x1 - x0)];
      const m = c.indexOf(Math.min(...c)); if (m === 0) x0++; else if (m === 1) x1--; else if (m === 2) z0++; else z1--;
    }
    return null;
  };
  const axisLots = [];
  const split = (x0, z0, x1, z1, dist, depth, blk) => { /* blk: index of the road-bounded block the lot came from (Phase 5E tier 3; no random number drawn) */
    const w = x1 - x0, d = z1 - z0, [mn, mx] = dist.lot;
    if ((w <= mx && d <= mx) || depth > 13 || (w < mn * 2 && d < mn * 2)) { /* blocks with irregular outlines share bounding boxes: never let two lots overlap */
      const f = fitLot(x0, z0, x1, z1); if (f && !axisLots.some(o => f[0] < o.x1 && o.x0 < f[2] && f[1] < o.z1 && o.z0 < f[3])) { axisLots.push({ x0: f[0], z0: f[1], x1: f[2], z1: f[3], blk }); return; }
      if (depth > 13 || (w < mn * 1.3 && d < mn * 1.3)) return; /* an irregular leaf that does not fit: cut it smaller instead of losing the land */
    }
    const t = 0.38 + R() * 0.24;
    if (w >= d) { const xm = Math.round(x0 + w * t); split(x0, z0, xm, z1, dist, depth + 1, blk); split(xm, z0, x1, z1, dist, depth + 1, blk); }
    else { const zm = Math.round(z0 + d * t); split(x0, z0, x1, zm, dist, depth + 1, blk); split(x0, zm, x1, z1, dist, depth + 1, blk); }
  };
  blocks.forEach((b, bi) => split(b.x0, b.z0, b.x1, b.z1, districtAt((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2), 0, bi));
  out.blocks = blocks.map(b => ({ x0: b.x0, z0: b.z0, x1: b.x1, z1: b.z1 }));
  out.isLand = (x0, z0, x1, z1) => ras.all(x0, z0, x1, z1, [LU.LAND]); /* Phase 5E: true only when the whole rectangle is plain land (no road, walk, water, rail, park) */
  const roadish = v => v === LU.WALK || v === LU.ROAD;
  const cnt = (x0, z0, x1, z1) => ras.count(x0, z0, x1, z1, LU.WALK) + ras.count(x0, z0, x1, z1, LU.ROAD);
  for (const l of axisLots) { /* frontage: the side that touches a sidewalk or road */
    const sides = { S: cnt(l.x0, l.z1, l.x1, l.z1 + 3), N: cnt(l.x0, l.z0 - 3, l.x1, l.z0), E: cnt(l.x1, l.z0, l.x1 + 3, l.z1), W: cnt(l.x0 - 3, l.z0, l.x0, l.z1) };
    let best = 'S', bv = -1; for (const k of ['S', 'N', 'E', 'W']) if (sides[k] > bv) { bv = sides[k]; best = k; }
    l.front = best; l.frontage = bv; l.corner = Object.values(sides).filter(v => v > 4).length >= 2;
    l.cx = (l.x0 + l.x1) / 2; l.cz = (l.z0 + l.z1) / 2; l.rot = ({ S: 0, N: Math.PI, E: Math.PI / 2, W: -Math.PI / 2 })[best];
    [l.w, l.d] = (best === 'E' || best === 'W') ? [l.z1 - l.z0, l.x1 - l.x0] : [l.x1 - l.x0, l.z1 - l.z0];
    l.poly = [[l.x0, l.z0], [l.x1, l.z0], [l.x1, l.z1], [l.x0, l.z1]];
    lots.push(l);
  }
  void roadish;
  /* irregular parcels: a small landlocked remnant joins the street-facing neighbour it shares an edge with (L-shaped parcel) */
  const shares = (a, b) => { const e = 0.01; if (Math.abs(a.x1 - b.x0) < e || Math.abs(b.x1 - a.x0) < e) { const o = Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0); return o > 0.7 * Math.min(a.z1 - a.z0, b.z1 - b.z0) ? o : 0; } if (Math.abs(a.z1 - b.z0) < e || Math.abs(b.z1 - a.z0) < e) { const o = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0); return o > 0.7 * Math.min(a.x1 - a.x0, b.x1 - b.x0) ? o : 0; } return 0; };
  const gone = new Set();
  for (const l of lots) {
    if (l.rotated || l.frontage >= 4 || gone.has(l)) continue; const area = (l.x1 - l.x0) * (l.z1 - l.z0); if (area > 420) continue;
    let best = null, bo = 0; for (const o of lots) { if (o === l || o.rotated || gone.has(o) || o.frontage < 4 || o.ext) continue; if (Math.abs(o.cx - l.cx) > 60 || Math.abs(o.cz - l.cz) > 60) continue; const s = shares(l, o); if (s > bo) { bo = s; best = o; } }
    if (best) { best.ext = { x0: l.x0, z0: l.z0, x1: l.x1, z1: l.z1 }; gone.add(l); }
  }
  for (let i = lots.length - 1; i >= 0; i--) if (gone.has(lots[i])) lots.splice(i, 1);

  /* ---------- 7. zoning: district blending, setbacks (coverage), facilities, building types ---------- */
  const MIN = { school: [44, 40], curved: [34, 34], twin: [46, 34], court: [32, 30], terrace: [24, 26], zakkyo: [7, 12], historic: [18, 18], complex: [70, 52], construction: [22, 22], yard: [36, 28], tower: [30, 30], hq: [40, 40], dept: [30, 26], hotel: [30, 30], condo: [26, 26], commercial: [10, 12], office: [14, 14], apartment: [14, 16], house: [8, 10], restaurant: [6, 9], konbini: [16, 22], warehouse: [30, 26], factory: [36, 32], public: [30, 28], embassy: [28, 28], bank: [24, 26], exchange: [30, 30], shrine: [18, 22], parking: [10, 10], station: [30, 30] };
  const MAX = { house: [20, 22], restaurant: [14, 18], konbini: [30, 36], zakkyo: [12, 26], historic: [44, 40] };
  for (const t in CE.TYPE_EXTRA) { const e = CE.TYPE_EXTRA[t]; if (!MIN[t]) MIN[t] = e.min; if (e.max && !MAX[t]) MAX[t] = e.max; } /* regional kits (assets-usa.js) */
  for (const l of lots) {
    l.dist = districtAt(l.cx, l.cz); const W = weightsAt(l.cx, l.cz); l.weights = W;
    let r = R(), zd = W[W.length - 1].d; for (const a of W) { r -= a.v; if (r <= 0) { zd = a.d; break; } } l.zd = zd; /* the character this lot takes in a transition band */
    l.hmul = W.reduce((s, a) => s + a.v * (a.d.height.mul || 1), 0);
    const rl = CE.rng(seed ^ CE.hash('lot:' + l.cx.toFixed(1) + ',' + l.cz.toFixed(1))), sb = zd.setback || { front: [0, 0], side: [0, 0], rear: [0, 0] }, pick = q => q[0] + rl() * (q[1] - q[0]);
    l.sb = { front: pick(sb.front), side: pick(sb.side), rear: pick(sb.rear) }; l.rl = rl;
  }
  const bdims = (l, t, sbk) => { const k = sbk == null ? 1 : sbk; return [l.w - 2 * l.sb.side * k, l.d - (l.sb.front + l.sb.rear) * k]; };
  const fits = (t, l) => { const [w, d] = bdims(l, t), m = MIN[t], M = MAX[t]; return w >= m[0] && d >= m[1] && (!M || (w <= M[0] && d <= M[1])); };
  /* facilities: the nearest suitable street-facing lot (default placement; the game's state may move them later) */
  const defaultFac = {};
  for (const f of profile.facilities) {
    if (f.landmark) continue; /* lives in a landmark (station) */
    let best = null, bd = 1e9;
    const ok = (l, k) => { if (l.fac || l.frontage < 4) return false; const w = l.w, d = l.d, m = MIN[f.type]; return w >= Math.max(f.min[0], m[0]) * k && d >= Math.max(f.min[1], m[1]) * k; };
    for (const [rad, k] of [[150, 1], [150, 0.85], [400, 0.85], [2000, 0.7]]) { for (const l of lots) { if (!ok(l, k)) continue; const dd = Math.hypot(l.cx - f.at[0], l.cz - f.at[1]); if (dd < rad && dd < bd) { bd = dd; best = l; } } if (best) break; }
    if (best) { best.fac = f; best.type = f.type; const m = MIN[f.type]; best.sb.side = Math.min(best.sb.side, Math.max(0, (best.w - m[0]) / 2)); best.sb.front = Math.min(best.sb.front, Math.max(0, best.d - m[1] - best.sb.rear)); }
  }
  /* a type fits with the district's setbacks, or with them halved / dropped (small lots keep their building) */
  const fitK = (t, l) => { for (const k of [1, 0.5, 0]) { const sv = l.sb; l.sb = { front: sv.front * k, side: sv.side * k, rear: sv.rear * k }; const ok = fits(t, l); if (ok) return true; l.sb = sv; } return false; };
  for (const l of lots) {
    if (l.type) continue;
    const big = l.w * l.d > 700;
    if (l.frontage < 4 && !big) { /* landlocked: reached by a private lane — small homes, a car park, or a pocket green */
      const res = l.zd.res, q = R();
      l.type = res && q < 0.6 && fitK('house', l) ? 'house' : res && q < 0.8 && fitK('apartment', l) ? 'apartment' : (l.w * l.d > 220 && q < 0.7) ? 'parking' : fitK('house', l) && res ? 'house' : 'green'; continue; }
    const mix = Object.assign({}, l.zd.mix); let t = null; /* big landlocked lots are reached by a private drive and still built on */
    if (l.frontage < 4) delete mix.parking;
    for (let k = 0; k < 8 && !t; k++) { const c = CE.wpick(R, mix); if (fitK(c, l)) t = c; else delete mix[c]; if (!Object.keys(mix).length) break; }
    /* Phase 6C: a district may name its own fallback order (London has no 雑居ビル or konbini); without it, the order is the original one */
    if (!t) { const order = l.zd.fallback || (l.zd.res ? ['house', 'apartment', 'restaurant', 'konbini', 'parking'] : ['commercial', 'zakkyo', 'office', 'restaurant', 'parking']); t = order.find(x => fitK(x, l)) || 'green'; }
    l.type = t;
  }
  /* 商店街: the lots along the shopping street become shop-houses and eateries */
  const stg = profile.shotengai;
  if (stg) for (const l of lots) { if (l.fac || l.rotated || l.dist.id !== stg.district || l.cx < stg.x0 || l.cx > stg.x1) continue; const dz = Math.min(Math.abs(l.z0 - (stg.h + 6)), Math.abs(l.z1 - (stg.h - 6))); if (dz > 2.5) continue; if (l.w >= 6 && l.d >= 9 && l.w <= 22) { l.type = 'restaurant'; l.shop = R() < 0.6; l.sb = { front: 0, side: 0, rear: l.sb.rear }; } }

  /* heights: type range x blended district multiplier x local peak, capped by the district rule (銀座 56 m etc.) */
  const SCALE = new Set(['school', 'tower', 'hq', 'office', 'commercial', 'hotel', 'condo', 'apartment', 'curved', 'twin', 'complex', 'court', 'terrace', 'zakkyo']);
  const floorsFor = (t, rr) => {
    switch (t) {
      case 'tower': return 26 + rr() * 12; case 'hq': return 22 + rr() * 9; case 'office': return 7 + rr() * 7; case 'commercial': return 5 + rr() * 5; case 'dept': return Math.round(8 + rr() * 2);
      case 'hotel': return 20 + rr() * 12; case 'condo': return 28 + rr() * 14; case 'apartment': return 3 + rr() * 4; case 'warehouse': return 2 + (rr() < 0.4 ? 1 : 0); case 'public': return Math.round(4 + rr() * 3);
      case 'curved': return 24 + rr() * 14; case 'twin': return 26 + rr() * 12; case 'complex': return 26 + rr() * 9; case 'court': return 5 + rr() * 4; case 'terrace': return 9 + rr() * 6; case 'zakkyo': return 7 + rr() * 4;
      case 'historic': return Math.round(3 + rr() * 1.4); case 'school': return 4; case 'station': return 8; case 'exchange': return 5; case 'bank': return 4; case 'embassy': return 3; case 'konbini': case 'factory': return 1; default: return 2;
    }
  };
  const FH = t => (t === 'condo' || t === 'apartment' || t === 'court') ? 3.1 : t === 'zakkyo' ? 3.4 : 4;
  for (const l of lots) {
    const rr = CE.rng(seed ^ CE.hash(l.cx.toFixed(1) + ',' + l.cz.toFixed(1)));
    let f = floorsFor(l.type, rr);
    if (SCALE.has(l.type)) {
      let k = l.hmul; const fc = l.zd.height.focus; if (fc) k *= 1 + (fc.k - 1) * Math.max(0, 1 - Math.hypot(l.cx - fc.x, l.cz - fc.z) / fc.r);
      f *= k; const cap = l.zd.height.cap; if (cap) f = Math.min(f, Math.floor((cap - 6) / FH(l.type)));
      const lo = { tower: 18, hq: 16, curved: 16, twin: 18, complex: 18, condo: 12, hotel: 10 }[l.type] || 2; f = Math.max(lo, f);
    }
    l.floors = Math.round(f);
  }

  /* ---------- verification sites (更地): explicit profile data picks real lots and leaves them empty ----------
     A pair entry cuts one lot into two adjacent halves (for split / merge checks). Facilities, rotated and
     L-shaped lots are never taken, so nothing already for sale or in use disappears. */
  const cloneLot = (l, o) => Object.assign({}, l, { fac: null, ext: null }, o);
  for (const v of profile.vacantSites || []) {
    let best = null, bd = 1e9;
    for (const l of lots) { if (l.fac || l.rotated || l.ext || l.vacant || l.frontage < 4 || l.type === 'green') continue; const a = l.w * l.d; if (a < (v.minArea || 300) || a > (v.maxArea || 3200)) continue; if (v.district && (l.dist.parent || l.dist.id) !== v.district) continue; if (v.pair && l.w < 22) continue; const dd = Math.hypot(l.cx - v.at[0], l.cz - v.at[1]); if (dd < bd) { bd = dd; best = l; } }
    if (!best) continue;
    const mark = (l, key) => { l.vacant = true; l.type = 'vacant'; l.siteKey = key; l.zone = v.zone; l.floors = 0; };
    if (v.pair) { /* two halves side by side along the street */
      const l = best, i = lots.indexOf(l), half = l.w / 2, c = Math.cos(l.rot), sn = Math.sin(l.rot), mk = sg => { const cx = l.cx + sg * (half / 2) * c, cz = l.cz - sg * (half / 2) * sn, poly = lotPoly(cx, cz, l.rot, half, l.d), xs = poly.map(q => q[0]), zs = poly.map(q => q[1]); return cloneLot(l, { cx, cz, w: half, poly, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), frontage: l.frontage / 2, corner: false }); };
      const A = mk(-1), Bq = mk(1); mark(A, v.id + '-a'); mark(Bq, v.id + '-b'); lots.splice(i, 1, A, Bq);
    } else mark(best, v.id);
  }
  /* ---------- parcel IDs: stable for a given layout version (see docs/ID-API.md for migration) ---------- */
  const idOrder = lots.slice().sort((a, b) => (a.dist.parent || a.dist.id).localeCompare(b.dist.parent || b.dist.id) || Math.round(a.cz / 10) - Math.round(b.cz / 10) || a.cx - b.cx);
  const perD = {};
  for (const l of idOrder) { const did = l.dist.parent || l.dist.id; perD[did] = (perD[did] || 0) + 1; l.districtId = did; l.id = `${profile.id}.${did}.p${String(perD[did]).padStart(4, '0')}`; }
  /* Phase 5 B0: development pool. Surface car parks and lots under construction (no facility, not rotated or L-shaped,
     at least 8 m of street frontage and 150 m²) can stand for a rev85 site. They keep their normal look until the economy
     puts land on them (read-only bridge); the mock never does, so the mock map is unchanged. */
  for (const l of lots) l.pool = !l.vacant && (l.type === 'parking' || l.type === 'construction') && !l.fac && !l.rotated && !l.ext && l.w >= 8 && l.w * l.d >= 150;
  /* Phase 5C OD5B-04: a second, fallback pool (tier 2). Low-use lots -- warehouses, yards, factories, detached houses, apartment
     blocks and the small car parks / building sites the first pool leaves out -- may stand for a rev85 site only when no tier-1
     candidate fits (the allocator decides; docs/PHASE5C.md). No lot is added, moved or renumbered, and nothing changes on screen
     until the economy puts land on one (then the old building is cleared, as for the first pool). Never a facility, a site, a
     first-pool lot, a rotated or L-shaped lot, green or civic land. */
  const LOWUSE = new Set(['warehouse', 'yard', 'factory', 'house', 'apartment', 'parking', 'construction']);
  for (const l of lots) l.pool2 = !l.vacant && !l.pool && LOWUSE.has(l.type) && !l.fac && !l.rotated && !l.ext && l.w >= 6;
  /* Phase 5E OD5CD-01, tier 3: reserve sites (予備区画) for large rev85 sites. Each one is a whole block of the existing
     outskirts street grid just outside the detailed plan (the same grid the outskirts pass draws, rebuilt here from its own
     seeded stream), optionally cut in two along its street. Nothing in the plan moves: no lot is added before the parcel IDs
     are numbered, no global random number is drawn, no road, water, rail or park is covered (checked below; a site that
     fails is dropped and listed in out.reserveErrors). The site keeps a low-use look (yard / car park / site fence) until the
     economy puts land on it, like the first and second pools. IDs: <city>.<district>.<site id> (never renumbered). */
  out.reserveErrors = []; out.reserveCells = new Map();
  if ((profile.reserveSites || []).length) {
    const orr0 = CE.rng(seed + 31), gx = [], gz = []; /* the outskirts grid: exactly the first draws of the outskirts stream */
    for (let x = -1400; x <= 1000; x += 96) gx.push(x + (orr0() - 0.5) * 24); for (let z = -1400; z <= 1400; z += 96) gz.push(z + (orr0() - 0.5) * 24);
    const longR = roads.filter(r => r.a <= -1400 || r.b >= 1400); /* the arterials that run on through the outskirts */
    const wetR = (x, z) => water(x, z) || Math.abs(z - riverZ(x)) < RW + 10;
    /* null when the rectangle is dry land clear of the arterials that run on through the outskirts and of the rails */
    const rsvCheck = (x0, z0, x1, z1) => {
      for (let a = 0; a <= 8; a++) for (let b = 0; b <= 8; b++) if (wetR(x0 + (x1 - x0) * a / 8, z0 + (z1 - z0) * b / 8)) return { error: 'water' };
      const crossR = longR.find(r => { const m = r.tot + 4; return r.axis === 'v' ? r.at > x0 - m && r.at < x1 + m && Math.max(r.a, z0) < Math.min(r.b, z1) : r.at > z0 - m && r.at < z1 + m && Math.max(r.a, x0) < Math.min(r.b, x1); });
      if (crossR) return { error: 'road', road: crossR.name || crossR.axis + crossR.at };
      const crossRail = (profile.rails || []).find(rl => rl.x > x0 - rl.w / 2 - 6 && rl.x < x1 + rl.w / 2 + 6);
      if (crossRail) return { error: 'rail', rail: crossRail.id };
      if (x1 > pl.x0 - 10 && x0 < pl.x1 + 10 && z1 > pl.z0 - 10 && z0 < pl.z1 + 10) return { error: 'in-plan' };
      return null; };
    out.reserveCheck = rsvCheck; out.reserveGrid = { xs: gx.slice(), zs: gz.slice() };
    for (const v of profile.reserveSites) {
      const [i, j] = v.cell; if (!(i >= 0 && j >= 0 && i + 1 < gx.length && j + 1 < gz.length)) { out.reserveErrors.push({ id: v.id, error: 'cell-outside-grid' }); continue; }
      let x0 = gx[i] + 4, x1 = gx[i + 1] - 4, z0 = gz[j] + 4, z1 = gz[j + 1] - 4; const cell = [x0, z0, x1, z1];
      if (x1 > pl.x0 - 10 && x0 < pl.x1 + 10 && z1 > pl.z0 - 10 && z0 < pl.z1 + 10) { out.reserveErrors.push({ id: v.id, error: 'cell-in-plan' }); continue; }
      /* the outskirts streets run on the south and east edges of every cell (and so on the north / west edges of a cell from its neighbours) */
      const g4 = 1.5; /* a 3 m gap between two halves (fence line), never a road */
      if (v.half === 'w') x1 = (x0 + x1) / 2 - g4; else if (v.half === 'e') x0 = (x0 + x1) / 2 + g4; else if (v.half === 'n') z1 = (z0 + z1) / 2 - g4; else if (v.half === 's') z0 = (z0 + z1) / 2 + g4;
      const bad = rsvCheck(x0, z0, x1, z1); if (bad) { out.reserveErrors.push(Object.assign({ id: v.id }, bad)); continue; }
      const front = v.front || 'S', cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, dist = districtAt(cx, cz), did = dist.parent || dist.id;
      const rl = CE.rng(seed ^ CE.hash('reserve:' + v.id)), sbz = dist.setback || { front: [0, 0], side: [0, 0], rear: [0, 0] }, pick = q => q[0] + rl() * (q[1] - q[0]);
      const l = { x0, z0, x1, z1, cx, cz, front, rot: ({ S: 0, N: Math.PI, E: Math.PI / 2, W: -Math.PI / 2 })[front], corner: false, poly: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]],
        dist, weights: [{ d: dist, v: 1 }], zd: dist, hmul: (dist.height && dist.height.mul) || 1, sb: { front: pick(sbz.front), side: pick(sbz.side), rear: pick(sbz.rear) }, rl,
        type: v.look || 'yard', floors: 2, districtId: did, id: profile.id + '.' + did + '.' + v.id, pool3: true, reserve: v.id, zone: v.zone, reserveName: v.name || null, cell: cell, half: v.half || null };
      [l.w, l.d] = (front === 'E' || front === 'W') ? [z1 - z0, x1 - x0] : [x1 - x0, z1 - z0]; l.frontage = l.w;
      if (lots.some(q => q.id === l.id)) { out.reserveErrors.push({ id: v.id, error: 'duplicate-id' }); continue; }
      lots.push(l); out.reserveCells.set(i + ',' + j, (out.reserveCells.get(i + ',' + j) || []).concat({ id: v.id, x0, z0, x1, z1 }));
    }
  }
  /* footprint, terrain base and chunk per lot */
  const finishLot = l => {
    const [bw, bd] = bdims(l, l.type); l.bw = Math.max(4, bw); l.bd = Math.max(4, bd); l.off = (l.sb.rear - l.sb.front) / 2;
    const c = Math.cos(l.rot), s = Math.sin(l.rot), hs = [[-l.bw / 2, l.off - l.bd / 2], [l.bw / 2, l.off - l.bd / 2], [l.bw / 2, l.off + l.bd / 2], [-l.bw / 2, l.off + l.bd / 2], [0, l.off]].map(([lx, lz]) => H(l.cx + lx * c + lz * s, l.cz - lx * s + lz * c));
    l.base = Math.max(...hs); l.hmin = Math.min(...hs);
    l.chunk = Math.floor(l.cx / CE.CHUNK) + ',' + Math.floor(l.cz / CE.CHUNK);
  };
  lots.forEach(finishLot);
  /* ---------- Phase 4 topology: split / merge of vacant land. The same function runs at generation (replaying
     the state's topology log, so a reload or an import gives the same parcels) and live (one op, then only the
     touched chunks are rebuilt). Atomic: every check happens before anything changes. Retired parcel IDs are
     kept in out.retired and never reused (new IDs come from the state's sequence: <city>.<district>.t<n>). ---------- */
  out.retired = {}; out.topoErrors = [];
  const MIN_SPLIT = { w: 8, area: 150 };
  const halves = (l, ids) => { const half = l.w / 2, c = Math.cos(l.rot), sn = Math.sin(l.rot); return [-1, 1].map((sg, k) => { const cx = l.cx + sg * (half / 2) * c, cz = l.cz - sg * (half / 2) * sn, poly = lotPoly(cx, cz, l.rot, half, l.d), xs = poly.map(q => q[0]), zs = poly.map(q => q[1]); return cloneLot(l, { id: ids[k], cx, cz, w: half, poly, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), frontage: l.frontage / 2, corner: false, siteKey: (l.siteKey || 'site') + '/' + (k + 1), origin: l.id }); }); };
  /* local frame of a lot: x along the street; two lots are adjacent when they share a full side edge */
  const adjacent = (a, b) => { if (Math.abs(Math.atan2(Math.sin(a.rot - b.rot), Math.cos(a.rot - b.rot))) > 1e-3 || Math.abs(a.d - b.d) > 0.6) return false; const c = Math.cos(a.rot), sn = Math.sin(a.rot), dx = b.cx - a.cx, dz = b.cz - a.cz, lx = dx * c - dz * sn, lz = dx * sn + dz * c; return Math.abs(lz) < 0.6 && Math.abs(Math.abs(lx) - (a.w + b.w) / 2) < 0.6; };
  const topoCheck = op => {
    if (op.op === 'split') { const l = lots.find(q => q.id === op.pid); if (!l) return 'unknown-parcel'; if (!l.vacant && !l.pool && !l.pool2 && !l.pool3) return 'not-vacant'; if (l.w / 2 < MIN_SPLIT.w || l.w * l.d / 2 < MIN_SPLIT.area) return 'below-minimum'; if (!op.ids || op.ids.length !== 2 || op.ids.some(i => lots.some(q => q.id === i) || out.retired[i])) return 'bad-ids'; return null; }
    if (op.op === 'merge') { const ls = op.pids.map(id => lots.find(q => q.id === id)); if (ls.some(q => !q)) return 'unknown-parcel'; if (ls.some(q => !q.vacant && !q.pool && !q.pool2 && !q.pool3)) return 'not-vacant'; if (!adjacent(ls[0], ls[1])) return 'not-adjacent'; if (!op.id || lots.some(q => q.id === op.id) || out.retired[op.id]) return 'bad-ids'; return null; }
    return 'unknown-op';
  };
  out.topoCheck = topoCheck; out.adjacent = (pa, pb) => { const a = lots.find(q => q.id === pa), b = lots.find(q => q.id === pb); return !!(a && b && adjacent(a, b)); };
  const topoApply = op => {
    const err = topoCheck(op); if (err) return { ok: false, error: err };
    const chunks = new Set(); let born;
    if (op.op === 'split') { const l = lots.find(q => q.id === op.pid), i = lots.indexOf(l); born = halves(l, op.ids); born.forEach(finishLot); lots.splice(i, 1, ...born); chunks.add(l.chunk); out.retired[l.id] = { op: 'split', into: op.ids.slice(), area: Math.round(l.w * l.d) }; }
    else { const [a, b] = op.pids.map(id => lots.find(q => q.id === id)), c = Math.cos(a.rot), sn = Math.sin(a.rot), lx = (b.cx - a.cx) * c - (b.cz - a.cz) * sn, w = a.w + b.w, ox = (lx > 0 ? 1 : -1) * b.w / 2, cx = a.cx + ox * c, cz = a.cz - ox * sn;
      const poly = lotPoly(cx, cz, a.rot, w, a.d), xs = poly.map(q => q[0]), zs = poly.map(q => q[1]); const m = cloneLot(a, { id: op.id, cx, cz, w, d: (a.d + b.d) / 2, poly, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), frontage: a.frontage + b.frontage, corner: a.corner || b.corner, siteKey: (a.siteKey || 'a') + '+' + (b.siteKey || 'b'), origin: [a.id, b.id] });
      m.sb = { front: Math.min(a.sb.front, b.sb.front), side: Math.min(a.sb.side, b.sb.side), rear: Math.min(a.sb.rear, b.sb.rear) }; finishLot(m);
      lots.splice(lots.indexOf(a), 1, m); lots.splice(lots.indexOf(b), 1); born = [m]; chunks.add(a.chunk); chunks.add(b.chunk);
      for (const q of [a, b]) out.retired[q.id] = { op: 'merge', into: [op.id], area: Math.round(q.w * q.d) }; }
    born.forEach(q => chunks.add(q.chunk));
    return { ok: true, born: born.map(q => q.id), chunks: [...chunks] };
  };
  for (const op of (state && state.topo ? state.topo() : [])) { const r = topoApply(op); if (!r.ok) out.topoErrors.push({ op, error: r.error }); }
  out.lots = lots; out.parcels = lots; out.defaultFacilities = {};
  for (const l of lots) if (l.fac) out.defaultFacilities[l.fac.id] = l.id;
  for (const f of profile.facilities) if (f.landmark) out.defaultFacilities[f.id] = 'lm:' + f.landmark;

  const LMA = (CE.CITY_ASSETS && CE.CITY_ASSETS[profile.id]) || {};
  /* ---------- 8. base geometry ---------- */
  const g = new CE.Geo(660); g.lod = 'base'; g.terrain = Ter; g.alias = { metal: 'wall', green: 'ground', roof: 'wall' }; /* terrain, roads, parks, infrastructure: drapes over the hills */
  const root = new THREE.Group(); root.name = 'city';
  const toW = (G, lx, ly, lz) => { const e = G.m.elements; return [e[0] * lx + e[4] * ly + e[8] * lz + e[12], e[1] * lx + e[5] * ly + e[9] * lz + e[13], e[2] * lx + e[6] * ly + e[10] * lz + e[14]]; };
  const yawW = (G, ly) => { const e = G.m.elements; return Math.atan2(e[8], e[10]) + ly; };
  const gtree = (x, y, z, s, kind) => out.trees.push({ x, y, z, s, kind, g: 1 }); /* y relative to the ground: lifted onto the terrain at the end */

  /* ground: smooth land shapes cut by the river, the bay and the canals; the hill rect is a hole filled by the terrain mesh */
  const N = 220, landN = [], landS = [];
  let mouth = 0; for (let x = -100; x < 900; x += 2) if (x > coastX(riverZ(x))) { mouth = x; break; }
  const shapeOf = (pts) => { const s = new THREE.Shape(); pts.forEach((p, i) => i ? s.lineTo(p[0], -p[1]) : s.moveTo(p[0], -p[1])); return s; };
  for (let i = 0; i <= N; i++) { const x = CE.lerp(-2400, mouth, i / N); landN.push([x, riverZ(x) - RW]); }
  for (let z = riverZ(mouth) - RW; z > -2400; z -= 12) landN.push([coastX(z), z]); landN.push([coastX(-2400), -2400], [-2400, -2400]);
  for (let i = 0; i <= N; i++) { const x = CE.lerp(-2400, mouth, i / N); landS.push([x, riverZ(x) + RW]); }
  { let z = riverZ(mouth) + RW; const cs = canals.filter(c => c.x1 > coastX((c.z0 + c.z1) / 2)).sort((a, b) => a.z0 - b.z0);
    while (z < 2400) { const c = cs.find(q => q.z0 >= z && q.z0 < z + 12); if (c) { landS.push([coastX(c.z0), c.z0], [c.x0, c.z0], [c.x0, c.z1], [coastX(c.z1), c.z1]); z = c.z1 + 1; cs.splice(cs.indexOf(c), 1); continue; } landS.push([coastX(z), z]); z += 12; } }
  landS.push([coastX(2400), 2400], [-2400, 2400]);
  if (coastWX) { /* Phase 6A: cut both land shapes at the west shore: the far-west edge (x = -2400) is walked every 12 m, then every point lies east of coastW */
    const clipW = pts => { const o = []; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; o.push(a);
        if (a[0] <= -2000 && b[0] <= -2000) { const n = Math.ceil(Math.abs(b[1] - a[1]) / 12); for (let k = 1; k < n; k++) o.push([a[0], CE.lerp(a[1], b[1], k / n)]); } }
      return o.map(([x, z]) => [Math.max(x, Math.min(coastWX(z), coastX(z))), z]); };
    const n2 = clipW(landN), s2 = clipW(landS); landN.length = 0; landS.length = 0; landN.push(...n2); landS.push(...s2); }
  const groundMeshes = [];
  const addShape = (pts, colr, holes) => {
    const sh = shapeOf(pts); for (const hp of holes || []) { const p = new THREE.Path(); hp.forEach((q, i) => i ? p.lineTo(q[0], -q[1]) : p.moveTo(q[0], -q[1])); sh.holes.push(p); }
    const geo = new THREE.ShapeGeometry(sh); geo.rotateX(-Math.PI / 2);
    const n = geo.attributes.position.count, cA = new Float32Array(n * 3), eA = new Float32Array(n * 3); for (let i = 0; i < n; i++) cA.set(colr, i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(cA, 3)); geo.setAttribute('aEm', new THREE.BufferAttribute(eA, 3)); groundMeshes.push(geo);
  };
  const terHole = Ter ? [[Ter.rect[0], Ter.rect[1]], [Ter.rect[2], Ter.rect[1]], [Ter.rect[2], Ter.rect[3]], [Ter.rect[0], Ter.rect[3]]] : null;
  addShape(landN, P.ground); addShape(landS, P.ground, terHole ? [terHole] : []);
  for (const isl of islands) { const ip = [], r = 22; for (let i = 0; i <= 64; i++) { const a = i / 64 * Math.PI * 2, q = Math.floor(i / 16) % 4; const cx = q === 0 || q === 3 ? isl.x1 - r : isl.x0 + r, cz = q < 2 ? isl.z1 - r : isl.z0 + r; ip.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); } addShape(ip, P.ground); }
  /* terrain mesh: rows of cells; flat runs merge into one quad, slopes stay finely tessellated; tiled for culling */
  if (Ter) {
    const [tx0, tz0, tx1, tz1] = Ter.rect, xs = []; const fineFrom = Ter.spec.fineFrom != null ? Ter.spec.fineFrom : tx0; for (let x = tx0; x < fineFrom; x += 16) xs.push(x); for (let x = fineFrom; x < tx1; x += 8) xs.push(x); xs.push(tx1);
    const zs = []; for (let z = tz0; z < tz1; z += 8) zs.push(z); zs.push(tz1);
    const tiles = new Map(), tileOf = (x, z) => Math.floor(x / 240) + ',' + Math.floor(z / 240);
    const nrm = (x, z) => { const gx = H(x + 0.8, z) - H(x - 0.8, z), gz = H(x, z + 0.8) - H(x, z - 0.8), l = Math.hypot(gx / 1.6, 1, gz / 1.6); return [-gx / 1.6 / l, 1 / l, -gz / 1.6 / l]; };
    const col = (x, z) => { const h = H(x, z), t = h > 0 ? 0.9 + Math.min(0.16, h * 0.006) : 1; return CE.mul(CE.mix(P.ground, P.grass, Ter.spec.grassX ? 0.22 * CE.smooth(Ter.spec.grassX[0], Ter.spec.grassX[1], x) : 0), t); };
    for (let j = 0; j + 1 < zs.length; j++) {
      const za = zs[j], zb = zs[j + 1];
      let i = 0;
      while (i + 1 < xs.length) {
        const xa = xs[i]; let k = i + 1;
        const flat = q => H(xs[q], za) === 0 && H(xs[q], zb) === 0;
        if (flat(i) && flat(i + 1)) { while (k + 1 < xs.length && flat(k + 1) && xs[k + 1] - xa < 240) k++; }
        const xb = xs[k], key = tileOf((xa + xb) / 2, (za + zb) / 2); let t = tiles.get(key); if (!t) { t = { p: [], n: [], c: [] }; tiles.set(key, t); }
        const V = [[xa, za], [xb, za], [xb, zb], [xa, zb]].map(([x, z]) => ({ p: [x, H(x, z), z], n: nrm(x, z), c: col(x, z) }));
        for (const q of [V[0], V[3], V[2], V[0], V[2], V[1]]) { t.p.push(...q.p); t.n.push(...q.n); t.c.push(...q.c); }
        i = k;
      }
    }
    for (const t of tiles.values()) { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(t.p, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(t.n, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(t.c, 3)); geo.setAttribute('aEm', new THREE.Float32BufferAttribute(new Float32Array(t.p.length), 3)); geo.computeBoundingSphere(); groundMeshes.push(geo); }
  }

  /* embankments: river walls, bay seawall, island and canal walls */
  const WL = -1.8;
  const edgeWall = (pts, outward) => { for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, n = outward(dx / L, dz / L);
    g.setTile(a[0], a[1]); g.quad('wall', [a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], WL - 0.4, b[1]], [a[0], WL - 0.4, a[1]], [n[0], 0, n[1]], P.bank); } };
  { const nE = [], sE = []; for (let x = pl.x0 - 20; x <= mouth; x += 4) { nE.push([x, riverZ(x) - RW]); sE.push([x, riverZ(x) + RW]); } edgeWall(nE, (dx, dz) => [-dz, dx]); edgeWall(sE, (dx, dz) => [dz, -dx]);
    const cE = []; for (let z = -380; z <= 380; z += 4) { if (Math.abs(z - riverZ(coastX(z))) < RW || inCanal(coastX(z) - 1, z)) { if (cE.length) { edgeWall(cE, (dx, dz) => [-dz, dx]); cE.length = 0; } continue; } cE.push([coastX(z), z]); } edgeWall(cE, (dx, dz) => [-dz, dx]);
    if (coastWX) { const cW = []; for (let z = pl.z0 - 20; z <= pl.z1 + 20; z += 4) { const x = coastWX(z); if (x >= coastX(z) - 2) { if (cW.length) { edgeWall(cW, (dx, dz) => [dz, -dx]); cW.length = 0; } continue; } cW.push([x, z]); } edgeWall(cW, (dx, dz) => [dz, -dx]); }
    for (const [pts, sgn] of [[nE, -1], [sE, 1]]) for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1]; g.setTile(a[0], a[1]); g.quad('ground', [a[0], 0.03, a[1]], [b[0], 0.03, b[1]], [b[0], 0.03, b[1] + sgn * profile.river.promenade], [a[0], 0.03, a[1] + sgn * profile.river.promenade], [0, 1, 0], P.path); g.beam('metal', [a[0], 1.0, a[1] + sgn * 0.3], [b[0], 1.0, b[1] + sgn * 0.3], 0.08, 0.08, P.metal); if (i % 3 === 0) { const r2 = CE.rng(i * 77 + 5); if (r2() < 0.8 && ras.get(a[0], a[1] + sgn * 4.5) === LU.BANK) gtree(a[0], 0, a[1] + sgn * 4.2, 0.55 + r2() * 0.2, 'cherry'); } }
    for (let z = -380; z + 4 <= 380; z += 4) { const a = [coastX(z), z], b = [coastX(z + 4), z + 4]; if (Math.abs(z - riverZ(a[0])) < RW + 2 || inCanal(a[0] - 1, z) || inCanal(b[0] - 1, z + 4)) continue; g.setTile(a[0], a[1]); g.quad('ground', [a[0], 0.03, a[1]], [b[0], 0.03, b[1]], [b[0] - 8, 0.03, b[1]], [a[0] - 8, 0.03, a[1]], [0, 1, 0], P.path); g.beam('metal', [a[0] - 0.3, 1.0, a[1]], [b[0] - 0.3, 1.0, b[1]], 0.08, 0.08, P.metal); if ((z / 4 | 0) % 3 === 1 && ras.get(a[0] - 5, a[1]) === LU.BANK) gtree(a[0] - 5, 0, a[1], 0.6, 'street'); }
    for (const isl of islands) { for (let x = isl.x0 + 22; x < isl.x1 - 22; x += 4) for (const z of [isl.z0, isl.z1]) { g.setTile(x, z); g.quad('wall', [x, 0, z], [x + 4, 0, z], [x + 4, WL - 0.4, z], [x, WL - 0.4, z], [0, 0, z === isl.z0 ? -1 : 1], P.bank); }
      for (let z = isl.z0 + 22; z < isl.z1 - 22; z += 4) for (const x of [isl.x0, isl.x1]) { g.setTile(x, z); g.quad('wall', [x, 0, z], [x, 0, z + 4], [x, WL - 0.4, z + 4], [x, WL - 0.4, z], [x === isl.x0 ? -1 : 1, 0, 0], P.bank); }
      for (let q = 0; q < 4; q++) { const cx = q === 0 || q === 3 ? isl.x1 - 22 : isl.x0 + 22, cz = q < 2 ? isl.z1 - 22 : isl.z0 + 22; for (let k = 0; k < 8; k++) { const a0 = (q * 16 + k * 2) / 64 * Math.PI * 2, a1 = (q * 16 + k * 2 + 2) / 64 * Math.PI * 2, A = [cx + Math.cos(a0) * 22, cz + Math.sin(a0) * 22], B = [cx + Math.cos(a1) * 22, cz + Math.sin(a1) * 22]; g.setTile(A[0], A[1]); g.quad('wall', [A[0], 0, A[1]], [B[0], 0, B[1]], [B[0], WL - 0.4, B[1]], [A[0], WL - 0.4, A[1]], [Math.cos((a0 + a1) / 2), 0, Math.sin((a0 + a1) / 2)], P.bank); } } }
    for (const c of canals) { const xe = Math.min(c.x1, coastX((c.z0 + c.z1) / 2)); for (let x = c.x0; x < xe; x += 4) { const x2 = Math.min(xe, x + 4); g.setTile(x, c.z0); g.quad('wall', [x, 0, c.z0], [x2, 0, c.z0], [x2, WL - 0.4, c.z0], [x, WL - 0.4, c.z0], [0, 0, 1], P.bank); g.quad('wall', [x, 0, c.z1], [x2, 0, c.z1], [x2, WL - 0.4, c.z1], [x, WL - 0.4, c.z1], [0, 0, -1], P.bank); g.beam('metal', [x, 1.0, c.z0 - 0.3], [x2, 1.0, c.z0 - 0.3], 0.08, 0.08, P.metal); g.beam('metal', [x, 1.0, c.z1 + 0.3], [x2, 1.0, c.z1 + 0.3], 0.08, 0.08, P.metal); }
      g.setTile(c.x0, c.z0); g.quad('wall', [c.x0, 0, c.z0], [c.x0, 0, c.z1], [c.x0, WL - 0.4, c.z1], [c.x0, WL - 0.4, c.z0], [1, 0, 0], P.bank);
      for (let x = c.x0 + 6; x < xe - 4; x += 9) gtree(x, 0, c.z0 - 2.6, 0.6, 'cherry'); }
  }

  /* roads: carriageway, raised sidewalks with curbs, bridges over water, markings */
  const inPlan = (x, z, m) => x > pl.x0 - (m || 0) && x < pl.x1 + (m || 0) && z > pl.z0 - (m || 0) && z < pl.z1 + (m || 0);
  const Ylane = 0.05, Ywalk = 0.16;
  const rq = (r, lo, hi, s0, s1, y, slot, c, e) => { if (r.axis === 'v') g.flat(slot, r.at + lo, s0, r.at + hi, s1, y, c, e); else g.flat(slot, s0, r.at + lo, s1, r.at + hi, y, c, e); };
  const chunked = (r, s0, s1, fn) => { for (let s = s0; s < s1; s += 60) { const e = Math.min(s1, s + 60); if (r.axis === 'v') g.setTile(r.at, (s + e) / 2); else g.setTile((s + e) / 2, r.at); fn(s, e); } };
  for (const r of roads) {
    const a = Math.max(r.a, -1400), b = Math.min(r.b, 1400), xs = crossOf(r);
    chunked(r, a, b, (s, e) => rq(r, -r.half, r.half, s, e, Ylane, 'ground', r.cls === 'alley' ? P.alley : r.pedestrian ? P.plaza : r.cls === 'arterial' ? P.asphalt : P.asphalt2));
    const cuts = xs.map(x => [x.at - x.c.half, x.at + x.c.half]);
    for (const cv of curves) { let s0 = null; const q0 = Math.max(a, r.axis === 'v' ? pl.z0 - 40 : pl.x0 - 40), q1 = Math.min(b, r.axis === 'v' ? pl.z1 + 40 : pl.x1 + 40); for (let q = q0; q <= q1; q += 1) { const x = r.axis === 'v' ? r.at : q, z = r.axis === 'v' ? q : r.at, hit = curveD(cv, x, z) < cv.half + r.tot * 0.8; if (hit && s0 == null) s0 = q; if (!hit && s0 != null) { cuts.push([s0, q]); s0 = null; } } if (s0 != null) cuts.push([s0, q1]); }
    cuts.sort((p, q) => p[0] - q[0]);
    const ivals = []; let cur = a; for (const [c0, c1] of cuts) { if (c0 > cur) ivals.push([cur, c0]); cur = Math.max(cur, c1); } if (cur < b) ivals.push([cur, b]);
    r.walkIvals = ivals;
    if (r.sw > 0) for (const [s0, s1] of ivals) chunked(r, s0, s1, (s, e) => {
      for (const sg of [-1, 1]) {
        const lo = sg < 0 ? -r.tot : r.half, hi = sg < 0 ? -r.half : r.tot;
        rq(r, lo, hi, s, e, Ywalk, 'ground', P.walk);
        const cx = sg < 0 ? -r.half : r.half;
        if (r.axis === 'v') g.quad('ground', [r.at + cx, Ylane, s], [r.at + cx, Ylane, e], [r.at + cx, Ywalk, e], [r.at + cx, Ywalk, s], [-sg, 0, 0], P.curb);
        else g.quad('ground', [s, Ylane, r.at + cx], [e, Ylane, r.at + cx], [e, Ywalk, r.at + cx], [s, Ywalk, r.at + cx], [0, 0, -sg], P.curb);
        if (r.boulevard && inPlan(r.axis === 'v' ? r.at : s, r.axis === 'v' ? s : r.at)) rq(r, sg < 0 ? -r.tot + 0.4 : r.tot - 1.2, sg < 0 ? -r.tot + 1.2 : r.tot - 0.4, s, e, Ywalk + 0.01, 'ground', CE.mul(P.walk, 0.9));
      }
    });
    /* bridges where the road crosses water (river, bay, canal): deck, girder, parapets, piers on long spans */
    for (let s = a; s < b; s += 2) {
      const x = r.axis === 'v' ? r.at : s, z = r.axis === 'v' ? s : r.at; if (!water(x, z)) continue;
      let e = s; while (e < b && water(r.axis === 'v' ? r.at : e, r.axis === 'v' ? e : r.at)) e += 2;
      const s0 = s - 3, s1 = e + 3; g.setTile(x, z);
      if (r.axis === 'v') { g.box('wall', r.at - r.tot, -1.4, s0, r.at + r.tot, Ylane - 0.01, s1, P.bank, null, 3); for (const sg of [-1, 1]) g.box('wall', r.at + sg * r.tot - 0.3, Ywalk, s0, r.at + sg * r.tot + 0.3, Ywalk + 1.1, s1, P.curb, null, 1); }
      else { g.box('wall', s0, -1.4, r.at - r.tot, s1, Ylane - 0.01, r.at + r.tot, P.bank, null, 3); for (const sg of [-1, 1]) g.box('wall', s0, Ywalk, r.at + sg * r.tot - 0.3, s1, Ywalk + 1.1, r.at + sg * r.tot + 0.3, P.curb, null, 1); }
      if (e - s > 40) for (let q = s + 18; q < e - 10; q += 26) { if (r.axis === 'v') g.box('wall', r.at - r.tot + 1, WL - 0.4, q - 1.2, r.at + r.tot - 1, -1.4, q + 1.2, CE.mul(P.bank, 0.92), null, 1); else g.box('wall', q - 1.2, WL - 0.4, r.at - r.tot + 1, q + 1.2, -1.4, r.at + r.tot - 1, CE.mul(P.bank, 0.92), null, 1); }
      s = e;
    }
    /* markings, crosswalks, stop lines (the incoming half follows style.drive) */
    if (D.markings <= 0 || r.pedestrian) continue;
    const segs = []; cur = a; for (const x of xs) { const c0 = x.at - x.c.tot - (x.i.signal ? 6.5 : 1), c1 = x.at + x.c.tot + (x.i.signal ? 6.5 : 1); if (c0 > cur) segs.push([cur, c0]); cur = Math.max(cur, c1); } if (cur < b) segs.push([cur, b]);
    const M = P.mark;
    for (const [s0, s1] of segs) chunked(r, s0, s1, (s, e) => {
      const mid = r.axis === 'v' ? [r.at, (s + e) / 2] : [(s + e) / 2, r.at]; if (!inPlan(mid[0], mid[1], 40)) return;
      if (r.cls === 'arterial') { rq(r, -r.median / 2, r.median / 2, s, e, 0.2, 'ground', CE.mul(P.curb, 0.95)); rq(r, -r.median / 2 + 0.25, r.median / 2 - 0.25, s, e, 0.22, 'green', P.hedge); }
      else if (r.cls === 'general') rq(r, -0.075, 0.075, s, e, Ylane + 0.01, 'mark', P.markY);
      for (const sg of [-1, 1]) {
        if (r.cls !== 'local' || !r.proc) rq(r, sg * (r.half - 0.45) - 0.075, sg * (r.half - 0.45) + 0.075, s, e, Ylane + 0.01, 'mark', M);
        for (let k = 1; k < r.lanes; k++) { const o = sg * (r.median / 2 + k * r.laneW); for (let q = s; q < e - 2; q += 10) rq(r, o - 0.075, o + 0.075, q, Math.min(e, q + 5), Ylane + 0.01, 'mark', M); }
        if (r.cls === 'local' && sg > 0) for (let q = s; q < e - 2; q += 8) rq(r, -0.06, 0.06, q, Math.min(e, q + 3), Ylane + 0.01, 'mark', CE.mul(M, 0.95));
      }
    });
    for (const x of xs) {
      if (!x.i.signal) continue;
      const p = r.axis === 'v' ? [r.at, x.at] : [x.at, r.at]; if (!inPlan(p[0], p[1], 10)) continue; g.setTile(p[0], p[1]);
      for (const dir of [-1, 1]) {
        const c0 = x.at + dir * (x.c.tot + 0.6), c1 = x.at + dir * (x.c.tot + 4.6); const lo = Math.min(c0, c1), hi = Math.max(c0, c1);
        if ((dir < 0 && lo < r.a) || (dir > 0 && hi > r.b)) continue;
        for (let o = -r.half + 0.6; o < r.half - 0.5; o += 0.9) rq(r, o, o + 0.45, lo, hi, Ylane + 0.012, 'mark', M);
        const s0 = x.at + dir * (x.c.tot + 6.2), sl = [Math.min(s0, s0 + dir * 0.45), Math.max(s0, s0 + dir * 0.45)];
        const incoming = DRIVE * ((r.axis === 'v') ? (dir < 0 ? 1 : -1) : (dir < 0 ? -1 : 1)); /* the stop line spans the lanes that arrive at the junction (left half in left-hand traffic) */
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
        if (cv.cls !== 'local' && i % 2 === 0 && ras.get(oa[0] - N2[i][0] * sg * 1.2, oa[1] - N2[i][1] * sg * 1.2) === LU.WALK) gtree(oa[0] - N2[i][0] * sg * 1.3, Ywalk, oa[1] - N2[i][1] * sg * 1.3, 0.7, R() < D.ginkgo * 2 ? 'ginkgo' : (districtAt(mid[0], mid[1]).green || {}).street || 'street');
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

  /* ---------- street furniture: lights, trees, signals, guard rails, bus stops, utility poles ---------- */
  const metal = P.metal, lampEm = CE.mul(P.lit, 1.6);
  const streetLight = (x, z, yaw, h) => { g.setTile(x, z); g.push(); g.frame(x, z, yaw); g.beam('furn', [0, Ywalk, 0], [0, h, 0], 0.18, 0.18, metal); g.beam('furn', [0, h, 0], [0, h + 0.2, 1.6], 0.12, 0.12, metal); g.box('furn', -0.25, h - 0.05, 1.2, 0.25, h + 0.15, 2.0, CE.mul(metal, 1.1), lampEm, 0); g.pop(); const lx = x + Math.sin(yaw) * 1.6, lz = z + Math.cos(yaw) * 1.6; out.lamps.push([lx, h - 0.3 + H(lx, lz), lz]); };
  for (const r of roads) {
    if (!r.walkIvals || r.cls === 'alley') continue; const dist = districtAt(r.axis === 'v' ? r.at : CE.clamp((r.a + r.b) / 2, pl.x0, pl.x1), r.axis === 'v' ? CE.clamp((r.a + r.b) / 2, pl.z0, pl.z1) : r.at), sp = (dist.green && dist.green.street) || 'street', dens = dist.green && dist.green.density != null ? dist.green.density : 1;
    for (const [s0, s1] of r.walkIvals) for (const sg of [-1, 1]) {
      const off = sg * (r.tot - (r.sw > 3 ? 1.4 : 0.6));
      for (let s = s0 + 4; s < s1 - 4; s += 3) {
        const x = r.axis === 'v' ? r.at + off : s, z = r.axis === 'v' ? s : r.at + off; if (!inPlan(x, z, -4)) continue;
        if (ras.get(x, z) !== LU.WALK) continue;
        const k = Math.round((s - s0) / 3), dl = districtAt(x, z);
        if (k % 9 === 0 && r.cls !== 'local') streetLight(r.axis === 'v' ? r.at + sg * (r.half + 0.5) : s, r.axis === 'v' ? s : r.at + sg * (r.half + 0.5), r.axis === 'v' ? (sg < 0 ? Math.PI / 2 : -Math.PI / 2) : (sg < 0 ? 0 : Math.PI), r.cls === 'arterial' ? 9 : 7);
        else if (k % 9 === 0 && r.cls === 'local' && dl.utility && sg > 0) { /* utility pole with wires */
          const px = r.axis === 'v' ? r.at + sg * (r.half + 0.4) : s, pz = r.axis === 'v' ? s : r.at + sg * (r.half + 0.4); g.setTile(px, pz);
          g.beam('furn', [px, 0, pz], [px, 10, pz], 0.3, 0.3, CE.mul(P.curb, 0.8)); g.beam('furn', r.axis === 'v' ? [px - 0.9, 9, pz] : [px, 9, pz - 0.9], r.axis === 'v' ? [px + 0.9, 9, pz] : [px, 9, pz + 0.9], 0.12, 0.12, CE.mul(metal, 0.6));
          g.boxc('furn', px, 7.4, pz, 0.7, 0.9, 0.7, CE.mul(P.curb, 0.85));
          const nx = r.axis === 'v' ? px : s + 27, nz = r.axis === 'v' ? s + 27 : pz;
          if (s + 27 < s1 - 4) for (const dy of [0, 0.4]) g.beam('furn', [px, 9.3 - dy, pz], [nx, 9.3 - dy, nz], 0.04, 0.04, CE.mul(metal, 0.35));
        }
        else if (k % 12 === 6 && r.cls === 'local' && !dl.utility && sg > 0) streetLight(r.axis === 'v' ? r.at + sg * (r.half + 0.4) : s, r.axis === 'v' ? s : r.at + sg * (r.half + 0.4), r.axis === 'v' ? -Math.PI / 2 : Math.PI, 5.5);
        else if (k % 3 === 1 && r.cls !== 'local' && r.sw >= 4 && ((k * 7) % 10) / 10 < dens) gtree(x, Ywalk, z, r.cls === 'arterial' ? 0.85 : 0.65, (dl.id === 'marunouchi' || r.cls === 'arterial') && R() < D.ginkgo * 2.5 ? 'ginkgo' : (dl.green && dl.green.street) || sp);
        else if (r.boulevard && k % 2 === 0) gtree(r.axis === 'v' ? r.at + sg * (r.tot - 0.8) : s, Ywalk, r.axis === 'v' ? s : r.at + sg * (r.tot - 0.8), 0.55, 'street');
      }
      if (r.cls === 'arterial' && D.mullStep === 1) for (let s = s0 + 2; s < s1 - 2; s += 30) { const L = Math.min(18, s1 - 2 - s); const gx = r.axis === 'v' ? r.at + sg * (r.half + 0.35) : s, gz = r.axis === 'v' ? s : r.at + sg * (r.half + 0.35); if (!inPlan(gx, gz, -2)) continue; g.setTile(gx, gz); if (r.axis === 'v') g.box('furn', gx - 0.06, Ywalk + 0.5, s, gx + 0.06, Ywalk + 0.8, s + L, CE.C('#f2f2ee'), null, 0); else g.box('furn', s, Ywalk + 0.5, gz - 0.06, s + L, Ywalk + 0.8, gz + 0.06, CE.C('#f2f2ee'), null, 0); }
    }
  }
  /* bus stops on the kerb of the travel direction (left kerb in left-hand traffic, right kerb in right-hand): one per direction per main road */
  out.busStops = [];
  for (const r of roads) {
    if (r.proc || r.pedestrian || !r.walkIvals || !(r.cls === 'arterial' || r.cls === 'general')) continue;
    const lo = r.axis === 'v' ? pl.z0 + 8 : pl.x0 + 8, hi = r.axis === 'v' ? pl.z1 - 8 : pl.x1 - 8;
    const iv = r.walkIvals.map(([a, b]) => [Math.max(a, lo), Math.min(b, hi)]).filter(([a, b]) => b - a > 40).sort((p, q) => (q[1] - q[0]) - (p[1] - p[0]))[0]; if (!iv) continue;
    for (const dir of [1, -1]) {
      const side = DRIVE * (r.axis === 'v' ? (dir > 0 ? 1 : -1) : (dir > 0 ? -1 : 1)), off = r.half + Math.min(r.sw - 0.6, 1.6);
      let x = 0, z = 0, ok = false;
      for (const f of [0.62, 0.45, 0.78, 0.3, 0.9]) { const sAt = dir > 0 ? iv[0] + (iv[1] - iv[0]) * f : iv[1] - (iv[1] - iv[0]) * f; x = r.axis === 'v' ? r.at + side * off : sAt; z = r.axis === 'v' ? sAt : r.at + side * off; if (inPlan(x, z, -6) && ras.get(x, z) === LU.WALK && (r.axis === 'v' ? ras.get(x, z - 3) === LU.WALK && ras.get(x, z + 3) === LU.WALK : ras.get(x - 3, z) === LU.WALK && ras.get(x + 3, z) === LU.WALK)) { ok = true; break; } }
      if (!ok) continue;
      const yaw = r.axis === 'v' ? (side > 0 ? -Math.PI / 2 : Math.PI / 2) : (side > 0 ? Math.PI : 0), y0 = Ywalk; g.setTile(x, z); g.push(); g.frame(x, z, yaw, y0); /* base geometry drapes: y is relative to the ground */
      g.box('furn', -2.2, 2.4, -0.2, 2.2, 2.55, 1.3, CE.mul(metal, 0.9), null, 0); for (const px of [-2, 2]) g.box('furn', px - 0.06, 0, 1.1, px + 0.06, 2.4, 1.2, metal, null, 1);
      g.box('glass', -2, 0.3, 1.15, 2, 2.3, 1.2, CE.C('#a9c6d6'), null, 0); g.box('furn', -1.4, 0.45, 0.6, 1.4, 0.55, 1.0, CE.C('#7b6a55'), null, 1);
      g.box('furn', 2.6, 0, -0.1, 2.72, 2.6, 0.02, metal, null, 1); g.box('furn', 2.3, 2.2, -0.12, 3.0, 2.9, 0.04, CE.C('#2f6fb3'), null, 0); g.pop();
      out.busStops.push({ road: r.id, cls: r.cls, axis: r.axis, dir, side, x: +x.toFixed(1), z: +z.toFixed(1) });
    }
  }
  /* retaining walls along terrace risers (stepped lots): runs of 4 m segments, broken at roads / rail / water */
  out.retainingWalls = { runs: 0, segs: 0, len: 0 };
  if (Ter && Ter.risers && Ter.risers.length) g.terrain = null; /* walls use absolute heights */
  if (Ter && Ter.risers) for (const rs of Ter.risers) {
    const f = rs.f, [x0, z0, x1, z1] = f.rect, along = Math.abs(f._d[0]) > Math.abs(f._d[1]) ? 'z' : 'x', sg = along === 'z' ? Math.sign(f._d[0]) : Math.sign(f._d[1]);
    const pos = sg * rs.at, a0 = along === 'x' ? x0 : z0, a1 = along === 'x' ? x1 : z1; let open = false;
    const feA = Array.isArray(f._fe) ? (along === 'x' ? f._fe[0] : f._fe[1]) : f._fe; for (let s0 = a0 + feA * 0.5; s0 + 4 <= a1 - feA * 0.5; s0 += 4) {
      const xm = along === 'x' ? s0 + 2 : pos, zm = along === 'x' ? pos : s0 + 2, v = ras.get(xm, zm);
      if (!inPlan(xm, zm, -2) || v === LU.ROAD || v === LU.WALK || v === LU.RAIL || v === LU.WATER) { open = false; continue; }
      const lo = H(xm - f._d[0] * 2, zm - f._d[1] * 2), hi = H(xm + f._d[0] * 2, zm + f._d[1] * 2); if (hi - lo < 0.6) { open = false; continue; }
      g.setTile(xm, zm); const c = CE.mul(P.bank, 0.85);
      if (along === 'x') g.box('wall', s0, lo - 0.4, pos - 0.35 * sg - 0.2, s0 + 4, hi + 0.5, pos - 0.35 * sg + 0.2, c, null, 1);
      else g.box('wall', pos - 0.35 * sg - 0.2, lo - 0.4, s0, pos - 0.35 * sg + 0.2, hi + 0.5, s0 + 4, c, null, 1);
      if (!open) out.retainingWalls.runs++; open = true; out.retainingWalls.segs++; out.retainingWalls.len += 4;
    }
  }
  g.terrain = Ter;
  /* traffic signals: Japanese horizontal three-lamp heads on mast arms */
  const lampDefs = [];
  for (const i of inter) {
    if (!i.signal || !inPlan(i.x, i.z, -4)) continue; g.setTile(i.x, i.z); const hy = H(i.x, i.z);
    for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
      const px = i.x + sx * (i.v.half + 1.2), pz = i.z + sz * (i.h.half + 1.2);
      g.beam('furn', [px, Ywalk, pz], [px, 6.2, pz], 0.24, 0.24, metal);
      const armV = [px - sx * Math.min(5, i.v.half), 5.9, pz], armH = [px, 5.9, pz - sz * Math.min(5, i.h.half)];
      g.beam('furn', [px, 5.9, pz], armV, 0.12, 0.12, metal); g.beam('furn', [px, 5.9, pz], armH, 0.12, 0.12, metal);
      g.box('furn', armV[0] - 0.75, 5.35, pz - 0.2, armV[0] + 0.75, 5.85, pz + 0.2, CE.mul(metal, 0.35), null, 0);
      g.box('furn', px - 0.2, 5.35, armH[2] - 0.75, px + 0.2, 5.85, armH[2] + 0.75, CE.mul(metal, 0.35), null, 0);
      for (let k = 0; k < 3; k++) { lampDefs.push({ i, axis: 'v', k, p: [armV[0] - 0.45 + k * 0.45, 5.6 + hy, pz + sz * 0.22] }); lampDefs.push({ i, axis: 'h', k, p: [px + sx * 0.22, 5.6 + hy, armH[2] - 0.45 + k * 0.45] }); }
    }
  }
  out.signals = lampDefs;
  for (const r of roads) if (r.cls === 'arterial' && r.walkIvals) for (const [s0, s1] of r.walkIvals) if (s1 - s0 > 60) { const s = (s0 + s1) / 2 + 12, sg = 1, x = r.axis === 'v' ? r.at + sg * (r.half + 2.2) : s, z = r.axis === 'v' ? s : r.at + sg * (r.half + 2.2); if (!inPlan(x, z, -10) || ras.get(x, z) !== LU.WALK) continue; g.setTile(x, z); g.push(); g.frame(x, z, r.axis === 'v' ? Math.PI / 2 : 0); g.box('furn', -2.5, Ywalk, -0.8, 2.5, 2.6, -0.7, CE.mul(P.glass[0], 1.2), null, 1); g.box('furn', -2.6, 2.6, -1, 2.6, 2.8, 0.9, metal, null, 0); g.beam('furn', [-2.4, Ywalk, 0.7], [-2.4, 2.6, 0.7], 0.1, 0.1, metal); g.beam('furn', [2.4, Ywalk, 0.7], [2.4, 2.6, 0.7], 0.1, 0.1, metal); g.pop(); }

  /* ---------- parks, plazas ---------- */
  for (const p of profile.parks) {
    const [x0, z0, x1, z1] = p.rect, pr = CE.rng(CE.hash(p.name)); g.setTile((x0 + x1) / 2, (z0 + z1) / 2);
    if (p.beach) { g.flat('green', x0, z0, x1, z1, 0.04, CE.C(styleId === 'A' ? '#ece6d6' : '#e8d7ae')); for (let i = 0; i < 26; i++) gtree(x0 + 4 + pr() * (x1 - x0 - 8), 0, z0 + 4 + pr() * 18, 0.6 + pr() * 0.3, 'palm'); continue; }
    if (p.lawn) { for (let x = x0; x < x1; x += 60) { g.setTile(x + 30, (z0 + z1) / 2); g.flat('green', x, z0, Math.min(x1, x + 60), z1, 0.04, P.park); } for (let i = 0; i < (x1 - x0) * (p.trees || 0.3) / 8; i++) { const x = x0 + 3 + pr() * (x1 - x0 - 6), z = z0 + 3 + pr() * (z1 - z0 - 6); if (ras.get(x, z) === LU.PARK) gtree(x, 0.04, z, 0.6 + pr() * 0.4, 'park'); } continue; }
    g.flat('green', x0 + 0.5, z0 + 0.5, x1 - 0.5, z1 - 0.5, 0.04, P.park);
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, rx = (x1 - x0) * 0.36, rz = (z1 - z0) * 0.36;
    for (let k = 0; k < 40; k++) { const a0 = k / 40 * Math.PI * 2, a1 = (k + 1) / 40 * Math.PI * 2; g.beam('ground', [cx + Math.cos(a0) * rx, 0.05, cz + Math.sin(a0) * rz], [cx + Math.cos(a1) * rx, 0.05, cz + Math.sin(a1) * rz], 2.6, 0.02, P.path); }
    g.beam('ground', [x0 + 1, 0.05, cz], [x1 - 1, 0.05, cz + rz * 0.3], 2.6, 0.02, P.path); g.beam('ground', [cx - rx * 0.2, 0.05, z0 + 1], [cx + rx * 0.1, 0.05, z1 - 1], 2.6, 0.02, P.path);
    if (palace && p === palace) {
      const m = profile.palace.moat, wc = CE.C(styleId === 'A' ? '#cfc9bd' : styleId === 'C' ? '#c9c2b0' : '#9c958a');
      for (const [a0, b0, a1, b1] of [[x0, z0, x0 + m, z1], [x0 + m, z0, x1, z0 + m], [x0 + m, z1 - m, x1, z1]]) { g.flat('green', a0, b0, a1, b1, 0.03, P.water); }
      g.box('wall', x0 + m, 0, z0 + m, x0 + m + 1.6, 2.6, z1 - m, wc, null, 1); g.box('wall', x0 + m, 0, z0 + m, x1 - 0.5, 2.6, z0 + m + 1.6, wc, null, 1); g.box('wall', x0 + m, 0, z1 - m - 1.6, x1 - 0.5, 2.6, z1 - m, wc, null, 1);
      const bx = (x0 + x1) / 2 + 6; g.box('wall', bx - 3, 0.2, z0 - 0.5, bx + 3, 1.2, z0 + m + 1.6, wc, null, 1); g.box('wall', bx - 3, 1.2, z0 - 0.5, bx - 2.6, 2.1, z0 + m + 1.6, wc, null, 1); g.box('wall', bx + 2.6, 1.2, z0 - 0.5, bx + 3, 2.1, z0 + m + 1.6, wc, null, 1);
    }
    if (p.pond) { const [px, pz, prr] = p.pond; g.cyl('green', px, 0.04, pz, prr + 1.2, prr + 1.2, 0.08, 24, P.bank); g.cyl('green', px, 0.05, pz, prr, prr, 0.1, 24, P.water); }
    if (p.fountain) { const [fx, fz] = p.fountain; g.cyl('wall', fx, 0, fz, 5, 5, 0.6, 20, P.curb); g.cyl('green', fx, 0.6, fz, 4.4, 4.4, 0.02, 20, P.water); g.cyl('wall', fx, 0.6, fz, 0.8, 0.5, 2.2, 10, P.curb); g.cyl('wall', fx, 2.8, fz, 2, 1.5, 0.3, 14, P.curb); }
    const dens = (p.trees || 1) * (x1 - x0) * (z1 - z0) / 140;
    for (let i = 0; i < dens; i++) { const x = x0 + 3 + pr() * (x1 - x0 - 6), z = z0 + 3 + pr() * (z1 - z0 - 6); if (ras.get(x, z) !== LU.PARK) continue; const onLoop = Math.abs(Math.hypot((x - cx) / rx, (z - cz) / rz) - 1) < 0.08; if (onLoop) continue; gtree(x, 0.04, z, 0.7 + pr() * 0.6, p.pines ? (pr() < 0.75 ? 'pine' : 'park') : pr() < 0.25 ? 'conifer' : pr() < 0.4 ? 'cherry' : 'park'); }
    for (let i = 0; i < 12; i++) { const a = pr() * Math.PI * 2, x = cx + Math.cos(a) * (rx + 2.2), z = cz + Math.sin(a) * (rz + 2.2); g.push(); g.frame(x, z, -a); g.box('wall', -0.9, 0.4, -0.25, 0.9, 0.5, 0.25, CE.C('#8a6a4f')); g.pop(); }
  }
  for (const p of profile.plazas || []) { const [x0, z0, x1, z1] = p.rect; g.setTile((x0 + x1) / 2, (z0 + z1) / 2); g.flat('ground', x0, z0, x1, z1, 0.06, P.plaza); }

  /* elevated pedestrian decks: deck, glass parapets, pillars kept off carriageways, stairs at the ends */
  for (const dk of profile.decks || []) for (let i = 0; i + 1 < dk.pts.length; i++) {
    const [ax, az] = dk.pts[i], [bx, bz] = dk.pts[i + 1], L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, nx = -uz, nz = ux; g.setTile((ax + bx) / 2, (az + bz) / 2);
    const yb = dk.y + H(ax, az); g.terrain = null; /* the deck is level: no draping */
    g.beam('wall', [ax, yb, az], [bx, yb, bz], dk.w, 0.7, CE.mul(P.curb, 0.92)); g.beam('ground', [ax, yb + 0.36, az], [bx, yb + 0.36, bz], dk.w - 0.4, 0.02, P.plaza);
    for (const sg of [-1, 1]) g.beam('glass', [ax + nx * sg * dk.w / 2, yb + 0.9, az + nz * sg * dk.w / 2], [bx + nx * sg * dk.w / 2, yb + 0.9, bz + nz * sg * dk.w / 2], 0.08, 1.1, CE.mul(P.glass[0], 1.25));
    for (let t = 4; t < L - 2; t += 12) { const px = ax + ux * t, pz = az + uz * t; if (ras.get(px, pz) === LU.ROAD || ras.get(px, pz) === LU.RAIL) continue; g.beam('wall', [px, H(px, pz) - 0.5, pz], [px, yb - 0.35, pz], 0.8, 0.8, CE.mul(P.bank, 1.02)); }
    if (i === 0) { const sx = ax - ux * 10, sz = az - uz * 10; g.beam('wall', [sx, H(sx, sz), sz], [ax, yb, az], 2.2, 0.4, CE.mul(P.curb, 0.9)); }
    g.terrain = Ter;
  }
  /* 商店街 decoration: banner lamps on both sides, bunting across the street */
  if (stg) { const hr = roads.find(r => r.axis === 'h' && r.at === stg.h), cols = P.sign;
    if (hr) for (let x = stg.x0; x <= stg.x1; x += 12) { if (inGridCarriage(x, stg.h + hr.tot - 0.6)) continue; g.setTile(x, stg.h);
      for (const sg of [-1, 1]) { const z = stg.h + sg * (hr.half + 0.4); g.beam('furn', [x, Ywalk, z], [x, 5.2, z], 0.14, 0.14, P.metal); g.box('furn', x - 0.35, 4.8, z - 0.35, x + 0.35, 5.4, z + 0.35, CE.C('#f4efe2'), CE.mul(P.lit, 1.6), 0); g.box('wall', x + 0.05, 2.8, z - 0.02, x + 0.75, 4.5, z + 0.02, cols[(((x / 12) | 0) % cols.length + cols.length) % cols.length], null, 0); out.lamps.push([x, 5.1 + H(x, z), z]); }
      if (((x - stg.x0) / 12 | 0) % 2 === 0) { g.beam('furn', [x, 5.0, stg.h - hr.half - 0.4], [x + 6, 4.6, stg.h + hr.half + 0.4], 0.03, 0.03, CE.mul(P.metal, 0.5)); for (let k = 1; k < 6; k++) { const t = k / 6, px = x + 6 * t, pz = stg.h - hr.half - 0.4 + (hr.half * 2 + 0.8) * t, py = 5.0 - 0.4 * t - Math.sin(Math.PI * t) * 0.6; g.tri('wall', [px, py, pz], [px + 0.25, py, pz + 0.2], [px + 0.1, py - 0.6, pz + 0.1], null, cols[k % cols.length]); } }
    } }
  /* yokocho (横丁) lanterns: red paper lanterns along the alleys of a drinking-street sub-area */
  for (const r of procRoads) if (r.cls === 'alley' && DBY[r.district] && /横丁/.test(DBY[r.district].name)) for (let s = r.a + 3; s < r.b - 2; s += 4) { const x = r.axis === 'v' ? r.at - r.half + 0.3 : s, z = r.axis === 'v' ? s : r.at - r.half + 0.3; g.setTile(x, z); g.boxc('furn', x, 2.6, z, 0.45, 0.6, 0.45, CE.C('#d23a2a'), CE.mul(CE.C('#ff7a3a'), 1.6)); if ((s | 0) % 8 < 4) out.lamps.push([x, 2.9 + H(x, z), z]); }
  /* ports: ship-to-shore container cranes on the wharf, booms over the water */
  for (const pt of profile.ports || []) { const cc = CE.C(styleId === 'A' ? '#f0ede6' : styleId === 'C' ? '#ff6b5b' : '#c8462b'), cw = CE.C('#f2f1ec'), isl = pt.island && islands.find(i => i.id === pt.island);
    for (let k = 0; k < pt.n; k++) { const z = pt.z0 + (k + 0.5) * (pt.z1 - pt.z0) / pt.n, xw = isl ? isl.x0 : coastX(z), q = pt.dir || 1; g.setTile(xw, z);
      const X = v => xw + q * v; /* local x measured from the wharf edge, + over the water */
      for (const dz of [-7, 7]) { g.beam('metal', [X(-8), 0, z + dz], [X(-8), 38, z + dz], 1.2, 1.2, cc); g.beam('metal', [X(-1), 0, z + dz], [X(-1), 38, z + dz], 1.2, 1.2, cc); g.beam('metal', [X(-8), 14, z + dz], [X(-1), 14, z + dz], 0.8, 0.8, cw); g.beam('metal', [X(-8), 0, z + dz], [X(-1), 14, z + dz], 0.5, 0.5, cw); }
      g.beam('metal', [X(-26), 40, z - 5], [X(34), 40, z - 5], 1.4, 1.8, cc); g.beam('metal', [X(-26), 40, z + 5], [X(34), 40, z + 5], 1.4, 1.8, cc);
      g.box('metal', Math.min(X(-9), X(0)), 38, z - 8, Math.max(X(-9), X(0)), 44, z + 8, cw, null, 0); g.beam('metal', [X(-4), 44, z], [X(-4), 54, z], 1.0, 1.0, cc); g.beam('metal', [X(-4), 54, z], [X(30), 41, z], 0.25, 0.25, CE.mul(cc, 0.8)); g.beam('metal', [X(-4), 54, z], [X(-24), 41, z], 0.25, 0.25, CE.mul(cc, 0.8));
      g.box('wall', Math.min(X(-25), X(-19)), 36, z - 4, Math.max(X(-25), X(-19)), 40, z + 4, CE.C('#8b8f93'), null, 0);
    } }
  /* ---------- railways: viaduct, tracks, catenary, stations ---------- */
  for (const rl of profile.rails) {
    const x0 = rl.x - rl.w / 2, x1 = rl.x + rl.w / 2, Y = rl.deck, conc = CE.mul(P.bank, 1.04);
    for (let z = pl.z0 - 400; z < pl.z1 + 400; z += 40) {
      const z1 = z + 40; g.setTile(rl.x, z + 20);
      g.box('wall', x0, Y - 1.6, z, x1, Y, z1, conc, null, 0);
      g.box('wall', x0 - 0.1, Y, z, x0 + 0.3, Y + 1.3, z1, conc, null, 1); g.box('wall', x1 - 0.3, Y, z, x1 + 0.1, Y + 1.3, z1, conc, null, 1);
      for (const tx of [rl.x - 3.2, rl.x + 3.2]) { g.box('ground', tx - 1.6, Y, z, tx + 1.6, Y + 0.25, z1, CE.mul(P.asphalt2, 0.9), null, 1); for (const rx of [-0.55, 0.55]) g.box('metal', tx + rx - 0.06, Y + 0.25, z, tx + rx + 0.06, Y + 0.42, z1, CE.mul(metal, 0.7), null, 1); }
      g.beam('metal', [x0 + 0.5, Y, z], [x0 + 0.5, Y + 7, z], 0.25, 0.25, metal); g.beam('metal', [x0 + 0.5, Y + 6.6, z], [x1 - 1, Y + 6.6, z], 0.18, 0.18, metal);
      for (const tx of [rl.x - 3.2, rl.x + 3.2]) g.beam('metal', [tx, Y + 6.0, z], [tx, Y + 6.0, z1], 0.05, 0.05, CE.mul(metal, 0.4));
    }
    for (let z = pl.z0 - 400; z < pl.z1 + 400; z += 24) {
      let zz = z; for (let k = 0; k < 6 && (ras.get(rl.x, zz) === LU.ROAD || water(rl.x, zz)); k++) zz += 3; if (ras.get(rl.x, zz) === LU.ROAD) continue;
      g.setTile(rl.x, zz); g.box('wall', rl.x - 4.5, 0, zz - 0.9, rl.x - 2.5, Y - 1.6, zz + 0.9, CE.mul(P.bank, 0.95), null, 1); g.box('wall', rl.x + 2.5, 0, zz - 0.9, rl.x + 4.5, Y - 1.6, zz + 0.9, CE.mul(P.bank, 0.95), null, 1);
    }
    for (const st of rl.stations) {
      g.setTile(rl.x, (st.z0 + st.z1) / 2); const extra = st.wide ? 14 : 6;
      g.box('wall', x0 - extra, Y - 1.6, st.z0, x0, Y, st.z1, conc, null, 0);
      for (let px = x0 - extra + 2; px < x1; px += 8) { g.box('ground', px, Y, st.z0, px + 3, Y + 1.0, st.z1, P.walk, null, 1); for (let z = st.z0 + 3; z < st.z1; z += 6) g.beam('metal', [px + 1.5, Y + 1, z], [px + 1.5, Y + 4.4, z], 0.2, 0.2, metal); g.box('metal', px - 1, Y + 4.4, st.z0, px + 4, Y + 4.8, st.z1, CE.mul(P.roof, 1.0), null, 0); }
      for (const z of [st.z0, st.z1]) g.box('wall', x0 - extra, 0, z - 1, x0 - extra + 3, Y - 1.6, z + 1, CE.mul(P.bank, 0.95), null, 1);
      out.landmarks.push({ id: 'st:' + st.name, name: st.name, kind: 'station', aabb: [x0 - extra, 0, st.z0, x1, Y + 5, st.z1], top: [rl.x, Y + 6, (st.z0 + st.z1) / 2] });
    }
    out.rails = out.rails || []; out.rails.push(rl);
  }
  /* ---------- expressway: over the river, along the waterfront, onto the bridge ---------- */
  const ew = profile.expressway, exPts = [];
  if (ew) {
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
      if (i % 3 === 0 && (a[0] > pl.x0 - 200)) {
        const px = a[0], pz = a[2]; if (ras.get(px, pz) === LU.ROAD) continue;
        g.box('wall', px - 1.2, WL, pz - 1.2, px + 1.2, a[1] - 1.6, pz + 1.2, CE.mul(P.bank, 0.95), null, 1);
        if (i % 6 === 0 && inPlan(px, pz)) { out.lamps.push([px + nx * 7.2, a[1] + 6.6, pz + nz * 7.2]); g.beam('metal', [px + nx * 7.4, a[1], pz + nz * 7.4], [px + nx * 7.4, a[1] + 7, pz + nz * 7.4], 0.18, 0.18, metal); g.box('metal', px + nx * 7 - 0.3, a[1] + 6.8, pz + nz * 7 - 0.3, px + nx * 7 + 0.3, a[1] + 7.0, pz + nz * 7 + 0.3, metal, lampEm, 0); }
      }
    }
  }
  out.exPts = exPts;

  /* ---------- lots: ground, yards in the setback, contact shadow (all in the base pass: independent of what stands there) ---------- */
  const yardOf = l => l.type === 'green' ? 'green' : l.type === 'parking' || l.type === 'yard' || l.type === 'construction' || l.vacant ? 'none' : (l.zd.yard || 'none');
  for (const l of lots) {
    const rl = CE.rng(seed ^ CE.hash('yard:' + l.id)), w = l.w, d = l.d, dg = l.zd.green || {};
    g.setTile(l.cx, l.cz); g.frame(l.cx, l.cz, l.rot);
    const siteC = l.type === 'green' ? P.grass : CE.vary(l.dist.res ? CE.mul(P.site, 0.98) : P.site, rl, 0.03), yd = yardOf(l);
    g.flat(l.type === 'green' ? 'green' : 'ground', -w / 2 + 0.2, -d / 2 + 0.2, w / 2 - 0.2, d / 2 - 0.2, 0.03, yd === 'garden' ? CE.vary(P.grass, rl, 0.05) : siteC);
    if (l.type === 'green') { for (let i = 0; i < w * d / 60; i++) { const p = toW(g, -w / 2 + 2 + rl() * (w - 4), 0, -d / 2 + 2 + rl() * (d - 4)); gtree(p[0], 0.03, p[2], 0.55 + rl() * 0.3, 'park'); } g.identity(); continue; }
    const bw = l.bw, bd = l.bd, of = l.off, zf = of + bd / 2, fs = d / 2 - zf; /* building front face and front setback depth */
    if (yd === 'plaza' && fs > 2.5) { /* 公開空地: paving, planters, trees, benches */
      g.flat('ground', -w / 2 + 0.3, zf + 0.2, w / 2 - 0.3, d / 2 - 0.3, 0.045, CE.vary(P.plaza, rl, 0.03));
      const nT = Math.max(1, Math.floor(w / 9) * (dg.density || 1)); for (let i = 0; i < nT; i++) { const x = -w / 2 + 3 + (i + 0.5) * (w - 6) / nT, z = zf + fs * 0.55; g.box('green', x - 1.3, 0.03, z - 1.3, x + 1.3, 0.55, z + 1.3, P.hedge, null, 1); const p = toW(g, x, 0.55, z); gtree(p[0], 0.55, p[2], 0.55 + rl() * 0.2, dg.yard || 'zelkova'); }
      for (let i = 0; i < Math.floor(w / 14); i++) { const x = -w / 2 + 7 + i * 14; g.box('wall', x - 0.9, 0.4, zf + fs * 0.85 - 0.25, x + 0.9, 0.5, zf + fs * 0.85 + 0.25, CE.C('#8a6a4f')); }
    } else if (yd === 'garden') { /* 庭: hedge along the street with a gate gap, a tree or two, a parking slot */
      g.box('green', -w / 2 + 0.3, 0.03, d / 2 - 0.9, -1.4, 1.05, d / 2 - 0.3, P.hedge, null, 1); g.box('green', 1.6, 0.03, d / 2 - 0.9, w / 2 - 0.3, 1.05, d / 2 - 0.3, P.hedge, null, 1);
      g.flat('ground', -1.3, zf, 1.5, d / 2 - 0.2, 0.04, CE.mul(P.walk, 0.95));
      if (fs > 2 || l.sb.side > 1) { const p = toW(g, w / 2 - 1.6, 0, CE.clamp(zf + fs * 0.5, -d / 2 + 1.5, d / 2 - 1.5)); gtree(p[0], 0.03, p[2], 0.5 + rl() * 0.25, rl() < 0.3 ? 'cherry' : 'park'); }
    } else if (yd === 'parking' && fs > 3) { /* forecourt parking with bay lines */
      g.flat('ground', -w / 2 + 0.3, zf + 0.2, w / 2 - 0.3, d / 2 - 0.3, 0.045, CE.mul(P.asphalt2, 1.05));
      for (let x = -w / 2 + 2.5; x < w / 2 - 2; x += 2.6) g.flat('mark', x - 0.06, zf + 0.6, x + 0.06, d / 2 - 1, 0.055, P.mark);
    }
    /* contact shadow: a soft dark ring hugging the footprint so buildings sit on the ground */
    if (l.type !== 'parking' && l.type !== 'construction' && !l.vacant) {
      const inC = CE.mul(yd === 'garden' ? P.grass : siteC, 0.62), outC = yd === 'garden' ? P.grass : siteC, e = 1.3, y = 0.05;
      const x0 = -bw / 2, x1 = bw / 2, z0 = of - bd / 2, z1 = of + bd / 2;
      g.quadC('ground', [[x0, y, z1], [x1, y, z1], [x1 + e, y, z1 + e], [x0 - e, y, z1 + e]], [0, 1, 0], [inC, inC, outC, outC]);
      g.quadC('ground', [[x1, y, z0], [x0, y, z0], [x0 - e, y, z0 - e], [x1 + e, y, z0 - e]], [0, 1, 0], [inC, inC, outC, outC]);
      g.quadC('ground', [[x1, y, z1], [x1, y, z0], [x1 + e, y, z0 - e], [x1 + e, y, z1 + e]], [0, 1, 0], [inC, inC, outC, outC]);
      g.quadC('ground', [[x0, y, z0], [x0, y, z1], [x0 - e, y, z1 + e], [x0 - e, y, z0 - e]], [0, 1, 0], [inC, inC, outC, outC]);
    }
    g.identity();
    if (l.ext) { const e = l.ext, ec = CE.vary(P.site, rl, 0.03); g.setTile((e.x0 + e.x1) / 2, (e.z0 + e.z1) / 2); /* the L-shaped part: parking or garden */
      if (l.zd.res || l.zd.yard === 'garden') { g.flat('green', e.x0 + 0.2, e.z0 + 0.2, e.x1 - 0.2, e.z1 - 0.2, 0.03, CE.vary(P.grass, rl, 0.05)); gtree((e.x0 + e.x1) / 2, 0.03, (e.z0 + e.z1) / 2, 0.6, 'park'); }
      else { g.flat('ground', e.x0 + 0.2, e.z0 + 0.2, e.x1 - 0.2, e.z1 - 0.2, 0.03, CE.mul(P.asphalt2, 1.08)); for (let x = e.x0 + 2.5; x < e.x1 - 2; x += 2.6) g.flat('mark', x - 0.06, e.z0 + 1, x + 0.06, Math.min(e.z1 - 1, e.z0 + 6), 0.04, P.mark); void ec; } }
  }

  /* landmark plazas belong to the base pass */
  for (const l of profile.landmarks) { if (!LMA[l.fn]) continue; const [x0, z0, x1, z1] = l.rect, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; g.setTile(cx, cz); g.flat('ground', x0, z0, x1, z1, 0.05, P.plaza); }

  /* ---------- outskirts: a continuous low-detail city beyond the plan (no hard edge) ----------
     A jittered street grid continues past the plan; each block is lined with buildings along its edges
     (heights follow the district it extends), with courtyards, the odd park, and colours fading into haze. */
  {
    const orr = CE.rng(seed + 31), longRoads = roads.filter(r => r.a <= -1400 || r.b >= 1400), fogC = CE.C(S.light.day.fog), SP = 96, OSK = profile.outskirts || null; /* Phase 6B: dense = no low houses */
    const xs = [], zs = []; for (let x = -1400; x <= 1000; x += SP) xs.push(x + (orr() - 0.5) * 24); for (let z = -1400; z <= 1400; z += SP) zs.push(z + (orr() - 0.5) * 24);
    const nearRoad = (x, z, m) => longRoads.some(r => Math.abs((r.axis === 'v' ? x : z) - r.at) < r.tot + m) || profile.rails.some(rl => Math.abs(x - rl.x) < rl.w / 2 + m);
    const wet = (x, z) => water(x, z) || Math.abs(z - riverZ(x)) < RW + 10;
    let nB = 0;
    for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < zs.length; j++) {
      const x0 = xs[i] + 4, x1 = xs[i + 1] - 4, z0 = zs[j] + 4, z1 = zs[j + 1] - 4, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      const rsvL = out.reserveCells.get(i + ',' + j) || null, rsv = !!rsvL, NOP = () => null; /* Phase 5E: in a cell with a reserve site, backdrop buildings and trees that would stand on the site are left out (the random stream is consumed exactly as before) */
      const onRsv = (x, z, hw, hd) => !!rsvL && rsvL.some(q => x + hw > q.x0 - 2 && x - hw < q.x1 + 2 && z + hd > q.z0 - 2 && z - hd < q.z1 + 2);
      const cellRec = { i, j, rsv, x0, z0, x1, z1, plan: !!(inPlan(cx, cz, 30) || (x1 > pl.x0 - 10 && x0 < pl.x1 + 10 && z1 > pl.z0 - 10 && z0 < pl.z1 + 10)), wet: !!(wet(cx, cz) || wet(x0, z0) || wet(x1, z1) || wet(x0, z1) || wet(x1, z0)), district: districtAt(cx, cz).id, near: !!nearRoad(cx, cz, 0) }; (out.outCells = out.outCells || []).push(cellRec);
      if (inPlan(cx, cz, 30) || (x1 > pl.x0 - 10 && x0 < pl.x1 + 10 && z1 > pl.z0 - 10 && z0 < pl.z1 + 10)) continue;
      const dist = Math.hypot(cx, cz), fade = CE.clamp((dist - 600) / 1100, 0.08, 0.42), sub = districtAt(cx, cz), low = !!sub.res && !(OSK && OSK.dense), tallW = cx < -300 && cx > -470 && cz < 120 && cz > -190;
      const road = CE.mix(P.asphalt2, fogC, fade * 0.8); g.setTile(cx, cz);
      /* Phase 6B: profile.outskirts.forest — cells on a wooded hillside (Hong Kong's Peak) are forest: no streets, no buildings.
         Only a profile with this field takes the branch (Tokyo and New York draw exactly as before). */
      if (OSK && OSK.forest && OSK.forest.some(r => cx > r[0] && cx < r[2] && cz > r[1] && cz < r[3]) && !wet(cx, cz)) { cellRec.forest = true;
        g.flat('green', x0 - 4, z0 - 4, x1 + 4, z1 + 4, 0.035, CE.mix(P.park, fogC, fade * 0.6));
        for (let k = 0; k < 10; k++) { const tx = x0 + 4 + orr() * (x1 - x0 - 8), tz = z0 + 4 + orr() * (z1 - z0 - 8); if (!wet(tx, tz)) gtree(tx, 0.03, tz, 0.8 + orr() * 0.6, orr() < 0.5 ? 'conifer' : 'park'); }
        continue; }
      /* streets on the south and east edges of each block (together they make the grid) */
      for (const [a, b, c2, d2] of [[xs[i] - 3.5, zs[j + 1] - 3.5, xs[i + 1] + 3.5, zs[j + 1] + 3.5], [xs[i + 1] - 3.5, zs[j] - 3.5, xs[i + 1] + 3.5, zs[j + 1] + 3.5]]) { if (wet((a + c2) / 2, (b + d2) / 2) || wet(a, b) || wet(c2, d2) || (c2 > pl.x0 && a < pl.x1 && d2 > pl.z0 && b < pl.z1)) continue; g.flat('ground', a, b, c2, d2, 0.04, road); }
      if (wet(cx, cz) || wet(x0, z0) || wet(x1, z1) || wet(x0, z1) || wet(x1, z0)) continue;
      if (orr() < 0.07) { cellRec.park = true; if (rsv) out.reserveErrors.push({ id: rsvL.map(q => q.id).join('+'), error: 'park-cell' }); g.flat('green', x0, z0, x1, z1, 0.035, CE.mix(P.park, fogC, fade * 0.7)); for (let k = 0; k < 14; k++) gtree(x0 + 4 + orr() * (x1 - x0 - 8), 0.03, z0 + 4 + orr() * (z1 - z0 - 8), 0.7 + orr() * 0.5, orr() < 0.3 ? 'conifer' : 'park'); continue; }
      g.flat('ground', x0, z0, x1, z1, 0.03, CE.mix(CE.vary(low ? CE.mix(P.site, P.grass, 0.5) : CE.mix(P.site, P.asphalt2, 0.25), orr, 0.05), fogC, fade * 0.5));
      const keep = CE.clamp(1.05 - dist / 2600, 0.45, 0.95);
      for (const side of [0, 1, 2, 3]) { /* lots along each edge, facing out */
        const horiz = side % 2 === 0, L = horiz ? x1 - x0 : z1 - z0; let t = 0;
        while (t < L - 6) {
          const w = (low ? 9 : 12) + orr() * (low ? 8 : 14), d = (low ? 9 : 12) + orr() * (low ? 6 : 10); if (t + w > L) break;
          const bx = horiz ? x0 + t + w / 2 : side === 1 ? x1 - d / 2 : x0 + d / 2, bz = horiz ? (side === 0 ? z0 + d / 2 : z1 - d / 2) : z0 + t + w / 2, W = horiz ? w : d, Dd = horiz ? d : w;
          t += w + 1 + orr() * 2;
          if (orr() > keep || nearRoad(bx, bz, Math.max(W, Dd) / 2 + 3) || wet(bx, bz)) continue;
          if (!horiz && (bz - Dd / 2 < z0 + 12 || bz + Dd / 2 > z1 - 12)) continue; /* corners belong to the horizontal edges */
          const h = low ? 4.5 + orr() * (orr() < 0.15 ? 14 : 5) : Math.max(6, (7 + orr() * 26) * (tallW ? 2.4 : 1) * CE.clamp(1.3 - dist / 1600, 0.35, 1.1));
          const wallC = CE.mix(CE.vary(CE.pick(orr, P.walls), orr, 0.1), fogC, fade * 0.8), kind = low && h < 12 ? 'house' : h > 40 ? CE.pick(orr, ['curtain', 'grid', 'ribbon']) : CE.pick(orr, ['punched', 'ribbon', 'balcony', 'punched', 'brick']);
          const roofC = low && h < 12 ? CE.mix(CE.vary(CE.pick(orr, P.roofHouse), orr, 0.12), fogC, fade * 0.5) : CE.mix(CE.vary(CE.mul(P.roof, 0.85), orr, 0.1), fogC, fade * 0.5);
          const skipB = onRsv(bx, bz, W / 2, Dd / 2); (skipB ? NOP : CE.ASSETS.tbox)(g, { seed: (Math.abs(bx * 7 + bz * 13) | 0) + 11, lod: 2 }, bx - W / 2, bx + W / 2, bz - Dd / 2, bz + Dd / 2, 0, h, { kind, wall: wallC, glass: CE.mix(CE.pick(orr, P.glass), wallC, 0.35), fh: h > 40 ? 4 : kind === 'house' ? 2.9 : 3.2, bay: 3, lit: 0.3, roof: roofC });
          if (low && h < 12 && !skipB) g.gable('wall', bx - W / 2, bz - Dd / 2, bx + W / 2, bz + Dd / 2, h, 1.8, W > Dd, roofC, wallC); /* pitched roofs on the houses */
          if (!skipB) nB++;
        }
      }
      for (let k = 0, nT = low ? 5 : 2; k < nT; k++) (rsv ? (x, y, z, ...r) => onRsv(x, z, 3, 3) ? null : gtree(x, y, z, ...r) : gtree)(cx + (orr() - 0.5) * (x1 - x0 - 30), 0.03, cz + (orr() - 0.5) * (z1 - z0 - 30), 0.75 + orr() * 0.4, orr() < 0.25 ? 'cherry' : 'park'); /* courtyard and garden trees */
    }
    out.outskirtsBuildings = nB;
  }

  /* ---------- materials ---------- */
  const mats = CE.makeMaterials(S, opts.envMap);
  if (!S.lambert) mats.glassM = CE.patchEm(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.04, metalness: 0.75, envMap: opts.envMap || null, envMapIntensity: 1.5 }), true); else mats.glassM = mats.glass;
  mats.f = CE.makeFacadeMaterial(S, CE.makeFacadeTextures(opts.renderer), opts.envMap, S.pal.lit);
  const cast = { wall: { cast: true }, roof: { cast: false }, glass: { cast: false }, glassM: { cast: false }, metal: { cast: true }, furn: { cast: false }, ground: { cast: false }, mark: { cast: false }, green: { cast: false }, f: { cast: true } };
  const castFar = Object.assign({}, cast, { wall: { cast: false }, metal: { cast: false } }); /* far LOD: only the facade volumes cast (simplified far shadows) */
  const meshes = g.build(mats, cast); meshes.forEach(m => root.add(m));
  out.baseMeshes = meshes; out.mats = mats;
  for (const geo of groundMeshes) { const m = new THREE.Mesh(geo, mats.ground); m.receiveShadow = true; m.matrixAutoUpdate = false; m.userData.slot = 'ground'; root.add(m); out.baseMeshes.push(m); }
  for (const t of out.trees) if (t.g) { t.y += H(t.x, t.z); delete t.g; }
  const baseTrees = out.trees.slice();

  /* ---------- 9. buildings and landmarks, emitted per chunk (and per landmark) in three LODs ----------
     Structure (sizes, colours, variants) comes from the same RNG in every LOD, so LOD never changes a
     building's outline, position or ID. A chunk can be rebuilt alone when the game changes a parcel. */
  const ctxFor = (seedB, lod, G, bag) => { const rr = CE.rng(seedB), rd = CE.rng(seedB ^ 0x5bd1e995); return {
    R: rr, Rd: rd, seed: seedB >>> 0, lod: lod || 0, S, P,
    tree: (x, y, z, s, kind) => { if (lod) return; const p = toW(G, x, y, z); bag.trees.push({ x: p[0], y: p[1], z: p[2], s: s || 0.6, kind }); },
    car: (x, y, z, yaw, type) => { if (lod) return; const p = toW(G, x, y, z); bag.cars.push({ x: p[0], y: p[1], z: p[2], yaw: yawW(G, yaw || 0), type: type || (rd() < 0.25 ? 'kei' : 'sedan'), parked: true }); },
  }; };
  const groups = new Map(), supers = new Map();
  const supOf = key => { const [i, j] = key.split(',').map(Number); return Math.floor(i / CE.SUPER) + ',' + Math.floor(j / CE.SUPER); };
  for (const l of lots) { if (l.type === 'green') continue; let gr = groups.get(l.chunk); if (!gr) { gr = { key: l.chunk, kind: 'chunk', lots: [], sup: supOf(l.chunk) }; groups.set(l.chunk, gr); } gr.lots.push(l); }
  for (const lm of profile.landmarks) if (LMA[lm.fn]) groups.set('lm:' + lm.id, { key: 'lm:' + lm.id, kind: 'landmark', lm, lots: [] });
  if (br && LMA[br.fn]) groups.set('lm:' + br.id, { key: 'lm:' + br.id, kind: 'landmark', lm: Object.assign({ bridge: true }, br), lots: [] });
  const ST = s => (state && state.parcel) ? state.parcel(s) : null;
  /* a development kind of the economy -> an existing asset type that fits the lot (the map only draws; the floor area comes from the economy) */
  const KIND_ASSET = { office: f => f > 22 ? 'tower' : 'office', retail: () => 'commercial', resi: f => f > 12 ? 'condo' : 'apartment', apt: () => 'apartment', condo: f => f > 14 ? 'condo' : 'apartment', tower: () => 'condo', hotel: () => 'hotel', mixed: () => 'complex', lab: () => 'office', medical: () => 'public', care: () => 'apartment', arena: () => 'complex', logi: () => 'warehouse', factory: () => 'factory', dc: () => 'warehouse', solar: () => 'yard', parking: () => 'parking', house: () => 'house' };
  const FALLBACK = ['office', 'commercial', 'apartment', 'house'];
  const fitsDims = (t, l) => { const m = MIN[t], M = MAX[t]; return !m || (l.bw >= m[0] * 0.9 && l.bd >= m[1] * 0.9 && (!M || (l.bw <= M[0] && l.bd <= M[1]))); };
  /* gfa (economy) -> floors on this footprint; the district height cap may shorten the drawing (the accounting floor area does not change) */
  const projectBuild = (l, kind, gfa) => {
    const foot = Math.max(30, l.bw * l.bd * 0.85), raw = Math.max(1, Math.round(gfa / foot)); let t = (KIND_ASSET[kind] || (() => 'office'))(raw);
    if (!fitsDims(t, l)) t = FALLBACK.find(x => fitsDims(x, l)) || 'vacant';
    const fh = t === 'condo' || t === 'apartment' ? 3.1 : 4, cap = l.zd.height && l.zd.height.cap ? Math.floor((l.zd.height.cap - 6) / fh) : 999, floors = Math.min(raw, cap);
    return { type: t, floors, rawFloors: raw, capped: floors < raw, fh };
  };
  const landOf = ov => ov && ov.land ? ov.land : null;
  const modelOf = (l, ov) => {
    if (l.vacant) { const ld = landOf(ov), ph = ld && ld.phase;
      if (ph === 'build' || ph === 'halt') { const pj = projectBuild(l, ld.kind, ld.gfa); return { type: 'devsite', floors: pj.floors, planned: pj.type, proj: pj, modelId: `devsite@${styleId}:${pj.type}:f${pj.floors}:p${Math.round((ld.progress || 0) * 100)}` }; }
      if (ph === 'done' || ph === 'sold') { const pj = projectBuild(l, ld.kind, ld.gfa); return { type: pj.type, floors: pj.floors, planned: pj.type, proj: pj, modelId: `${pj.type}@${styleId}:${((seed ^ CE.hash('b' + l.id + ':' + (ld.gen || 1))) >>> 0).toString(36)}:f${pj.floors}` }; }
      return { type: 'vacant', floors: 0, planned: 'vacant', modelId: `vacant@${styleId}` }; }
    const type = ov && ov.status === 'construction' ? 'construction' : (ov && ov.type) || l.type, floors = (ov && ov.floors) || l.floors; return { type, floors, planned: (ov && ov.type) || l.type, modelId: `${type}@${styleId}:${((seed ^ CE.hash('b' + l.id)) >>> 0).toString(36)}:f${floors}` }; };
  const recs = new Map(); /* parcelId -> building record (replaced on rebuild) */
  const emitLot = (l, Gs, bag) => {
    const ov0 = ST(l.id); if (l.pool || l.pool2 || l.pool3) { const ld0 = landOf(ov0); l.vacant = !!(ld0 && (ld0.listed || (ld0.phase && ld0.phase !== 'none'))); }
    const ov = ov0, md = modelOf(l, ov), fn = CE.ASSETS.types[md.type]; if (!fn) return null;
    const ld = landOf(ov);
    const b = { w: l.bw, d: l.bd, floors: md.floors, owned: !!(l.fac && l.fac.entity === 'ent.player'), corner: l.corner, shop: l.shop, res: l.res, shape: l.shape, lot: { w: l.w, d: l.d, off: l.off }, land: ld, plan: md.planned, planFloors: md.floors, progress: ld ? ld.progress || 0 : 0, halt: !!(ld && ld.phase === 'halt'), planFn: md.type === 'devsite' ? CE.ASSETS.types[md.planned] : null };
    const sb = (seed ^ CE.hash('b' + l.id + (l.vacant && ld && ld.gen ? ':' + ld.gen : ''))) >>> 0, found = l.base - l.hmin > 0.2, owner0 = (ov && ov.owner !== undefined) ? ov.owner : (l.fac ? l.fac.entity : null), logo = state && state.logoOf ? state.logoOf(owner0) : null;
    let res = null;
    for (let L = 0; L < 3; L++) {
      const G = Gs[L]; G.frame(l.cx, l.cz, l.rot, l.base); G.translate(0, 0, l.off); G.ao = true; G.aoY = l.base;
      if (found) G.box('wall', -l.bw / 2 - 0.4, l.hmin - l.base - 0.3, -l.bd / 2 - 0.4, l.bw / 2 + 0.4, 0.06, l.bd / 2 + 0.4, CE.mul(P.bank, 0.92), null, 1); /* retaining plinth on slopes */
      let r;
      if (l.pool3 && !l.vacant && md.type === l.type) { /* Phase 5E: an untouched reserve site (up to 10,000 m²). Yard / parking / hoarding are drawn per metre, so over the whole
           site they cost ten normal lots (E09). The whole site is graded land with a rope fence (the vacant-lot model); the site's look stands in one corner
           (at most 40 x 32 m, the back left, away from the street), drawn with the site's own random stream as before */
        const cxV = ctxFor(sb ^ 0x9e3779b9, L, G, bag); CE.ASSETS.types.vacant(G, cxV, b);
        const w2 = Math.min(b.w - 4, 40), d2 = Math.min(b.d - 4, 32), dx = -(b.w - w2) / 2 + 2, dz = -(b.d - d2) / 2 + 2;
        G.translate(dx, 0, dz); r = fn(G, ctxFor(sb, L, G, bag), Object.assign({}, b, { w: w2, d: d2, lot: { w: w2, d: d2, off: 0 } })) || { h: 10 }; G.translate(-dx, 0, -dz); }
      else r = fn(G, ctxFor(sb, L, G, bag), b) || { h: 10 };
      if (!res) res = r;
      if (L < 2 && ov) overlays(G, L, l, ov, r);
      if (logo && r.h > 9 && md.type !== 'construction' && md.type !== 'devsite') { /* the owner's sign on the roof edge, facing the street (changes with ownership / acquisition) */
        const c = CE.C(logo.color), sw = Math.min(l.bw * 0.62, 16), zz = l.bd / 2 - 1.2;
        G.box('wall', -sw / 2, r.h - 0.2, zz - 0.35, sw / 2, r.h + 2.6, zz, c, CE.mul(c, 0.7), 1);
        if (L < 2) G.box('wall', -sw * 0.16, r.h + 0.4, zz + 0.01, sw * 0.16, r.h + 2.0, zz + 0.06, [0.95, 0.95, 0.93], [0.6, 0.6, 0.58], 0);
      }
      G.ao = false; G.aoY = 0; G.identity();
    }
    const fe = l.fac ? l.fac.entity : null, gen = l.vacant ? (ld && ld.gen) || 0 : ((ov && ov.gen) || 1), bid = l.vacant && (!ld || !['build', 'halt', 'done', 'sold'].includes(ld.phase)) ? null : 'B:' + l.id + ':' + gen;
    const rec = { id: bid || ('P:' + l.id), buildingId: bid, vacant: !!l.vacant && !bid, siteKey: l.siteKey || null, pool: !!l.pool, pool2: !!l.pool2, pool3: !!l.pool3, reserve: l.reserve || null, zone: l.zone || null, area: Math.round(l.w * l.d), lotW: +l.w.toFixed(1), lotD: +l.d.toFixed(1), land: ld ? Object.assign({}, ld) : null, proj: md.proj || null, parcelId: l.id, districtId: l.districtId, subAreaId: l.dist.parent ? l.dist.id : null, modelId: md.modelId, kind: md.type, planned: md.planned, name: CE.TYPE_NAMES[md.type] || md.type, district: (DBY[l.districtId] || l.dist).name, floors: md.floors, h: res.h, base: l.base,
      owner: (ov && ov.owner !== undefined) ? ov.owner : fe, status: (ov && ov.status) || null, vacancy: (ov && ov.vacancy) || 0, store: (ov && ov.store) || null,
      aabb: [l.x0, Math.min(l.hmin, l.base), l.z0, l.x1, l.base + res.h, l.z1], obb: { cx: l.cx, cz: l.cz, rot: l.rot, w: l.w, d: l.d }, top: [l.cx, l.base + res.h + 4, l.cz], fac: null, lot: l };
    recs.set(l.id, rec); return rec;
  };
  /* store sign / closed shutter / vacancy banner drawn on top of whatever model stands there */
  const overlays = (G, L, l, ov, r) => {
    const zf = l.bd / 2, w = l.bw;
    if (ov.store) { const c = CE.C(ov.store.color || '#d24a3d'); if (ov.store.open !== false) { G.box('wall', -w / 2 + 0.6, 3.3, zf, w / 2 - 0.6, 4.1, zf + 0.35, c, CE.mul(c, 0.9), 0); G.quad('wall', [-w / 2 + 0.8, 3.2, zf + 0.3], [w / 2 - 0.8, 3.2, zf + 0.3], [w / 2 - 0.8, 2.6, zf + 1.6], [-w / 2 + 0.8, 2.6, zf + 1.6], [0, 0.9, 0.44], CE.mix(c, [1, 1, 1], 0.15)); }
      else G.box('metal', -w / 2 + 0.6, 0.2, zf + 0.05, w / 2 - 0.6, 3.2, zf + 0.25, CE.C('#9a9c9f'), null, 1); }
    if (ov.vacancy > 0 && md0(r)) { const h = Math.min(9, r.h * 0.35), x = w / 2 - 1.6; G.box('wall', x - 0.9, 4.2, zf + 0.1, x + 0.9, 4.2 + h, zf + 0.35, CE.C('#f2c94c'), CE.mul(CE.C('#f2c94c'), 0.5), 0); if (L === 0) for (let k = 0; k < 3; k++) G.box('wall', x - 0.7, 4.6 + k * h / 3, zf + 0.36, x + 0.7, 4.6 + k * h / 3 + h / 6, zf + 0.4, CE.C('#2b2b2b'), null, 0); }
  };
  const md0 = r => r && r.h > 6;
  const emitLandmark = (gr, Gs, bag) => {
    const l = gr.lm, fn = LMA[l.fn];
    if (l.bridge) { let res = null; for (let L = 0; L < 3; L++) { const G = Gs[L]; G.identity(); const r = fn(G, ctxFor(seed + 9, L, G, bag), l); if (!res) res = r; }
      return { id: l.id, name: l.name, kind: 'landmark', group: gr.key, aabb: [l.xa, -2, l.z - 18, l.xb, l.H, l.z + 18], top: [(l.t1 + l.t2) / 2, l.H + 4, l.z] }; }
    const [x0, z0, x1, z1] = l.rect, rot = ({ S: 0, N: Math.PI, E: Math.PI / 2, W: -Math.PI / 2 })[l.front || 'S'], cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const W = (l.front === 'E' || l.front === 'W') ? z1 - z0 : x1 - x0, Dd = (l.front === 'E' || l.front === 'W') ? x1 - x0 : z1 - z0;
    let res = null; for (let L = 0; L < 3; L++) { const G = Gs[L]; G.frame(cx, cz, rot); G.ao = true; const r = fn(G, ctxFor(seed + CE.hash(l.id), L, G, bag), { w: W, d: Dd }) || { h: 30 }; if (!res) res = r; G.ao = false; G.identity(); }
    return { id: l.id, name: l.name, kind: 'landmark', group: gr.key, aabb: [x0, 0, z0, x1, res.h, z1], top: [l.at[0], res.h + 6, l.at[1]], anchor: 'lm:' + l.id, rect: l.rect, front: l.front };
  };
  const lmRecs = new Map();
  const emitGroup = (gr) => {
    const Gs = [new CE.Geo(1e9), new CE.Geo(1e9), new CE.Geo(1e9)], bag = { trees: [], cars: [] }; Gs.forEach((G, i) => { G.lod = i; G.setTile(0, 0); G.roofSplit = true; if (i === 1) G.alias = { green: 'wall', metal: 'wall', glassM: 'glass' }; if (i === 2) G.alias = { green: 'wall', metal: 'wall', glassM: 'wall', glass: 'wall', roof: 'wall' }; });
    const built = [];
    if (gr.kind === 'landmark') { const rec = emitLandmark(gr, Gs, bag); lmRecs.set(gr.key, rec); built.push(rec); }
    else for (const l of gr.lots) { const rec = emitLot(l, Gs, bag); if (rec) built.push(rec); }
    const ms = Gs.map((G, i) => { const list = G.build(mats, i === 2 ? castFar : cast); list.forEach(m => { m.userData.group = gr.key; m.userData.lod = i; }); return list; });
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9, y0 = 1e9, y1 = 0; for (const r of built) { x0 = Math.min(x0, r.aabb[0]); y0 = Math.min(y0, r.aabb[1]); z0 = Math.min(z0, r.aabb[2]); x1 = Math.max(x1, r.aabb[3]); y1 = Math.max(y1, r.aabb[4]); z1 = Math.max(z1, r.aabb[5]); }
    const fs = gr.kind === 'landmark' ? (gr.lm.lodFeature || 3) : (() => { const v = built.map(r => r.lot && r.lot.pool3 && !r.lot.vacant ? CE.FEATURE.reserve : CE.FEATURE[r.kind] || 3.4).sort((a, b) => a - b); /* Phase 5E: an untouched reserve site is open land: it goes to the far level early (draw calls, qa3 budgets) */ return v.length ? v[v.length >> 1] : 3.4; })();
    gr.meshes = ms; gr.tris = ms.map(list => list.reduce((s, m) => s + m.userData.tris, 0)); gr.bbox = [x0, y0, z0, x1, y1, z1]; gr.feature = fs; gr.trees = bag.trees; gr.cars = bag.cars; gr.recs = built;
    return gr;
  };
  const buildSuper = (sk) => {
    const sp = supers.get(sk); if (sp && sp.meshes) sp.meshes.forEach(m => { m.geometry.dispose(); });
    const kids = [...groups.values()].filter(g2 => g2.kind === 'chunk' && g2.sup === sk && g2.meshes);
    const merged = CE.mergeMeshes(kids.flatMap(k => k.meshes[2]), 'S' + sk); merged.forEach(m => { m.userData.group = 'S' + sk; m.userData.lod = 2; m.castShadow = m.userData.slot === 'f'; });
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9, y1 = 0; for (const k of kids) { x0 = Math.min(x0, k.bbox[0]); z0 = Math.min(z0, k.bbox[2]); x1 = Math.max(x1, k.bbox[3]); z1 = Math.max(z1, k.bbox[5]); y1 = Math.max(y1, k.bbox[4]); }
    const s2 = { key: 'S' + sk, kids: kids.map(k => k.key), meshes: merged, tris: merged.reduce((s, m) => s + m.userData.tris, 0), bbox: [x0, 0, z0, x1, y1, z1] }; supers.set(sk, s2); return s2;
  };
  for (const gr of groups.values()) emitGroup(gr);
  for (const gr of groups.values()) if (gr.kind === 'chunk' && !supers.has(gr.sup)) buildSuper(gr.sup);
  out.groups = groups; out.supers = supers;
  const collect = () => { out.buildings = [...groups.values()].filter(g2 => g2.kind === 'chunk').flatMap(g2 => g2.recs); out.landmarks = out.landmarks.filter(l => !l.group).concat([...lmRecs.values()]); out.trees = baseTrees.concat([...groups.values()].flatMap(g2 => g2.trees)); out.cars = [...groups.values()].flatMap(g2 => g2.cars); };
  collect();
  /* rebuild the chunks holding these parcels (state changed): returns the old and new meshes for the app to swap */
  const regroup = keys => { for (const k of keys) { let gr = groups.get(k); if (!gr) { gr = { key: k, kind: 'chunk', lots: [], sup: supOf(k) }; groups.set(k, gr); } gr.lots = lots.filter(l => l.chunk === k && l.type !== 'green'); } };
  /* live topology op: mutate the parcels, then rebuild only the chunks that held or now hold them */
  out.applyTopology = op => { const r = topoApply(op); if (!r.ok) return r; for (const pid of Object.keys(out.retired)) recs.delete(pid); regroup(r.chunks); r.changes = out.rebuildParcels([], r.chunks); return r; };
  out.rebuildParcels = (pids, extraKeys) => {
    const keys = new Set(extraKeys || []); for (const pid of pids) { const l = lots.find(q => q.id === pid); if (l && groups.has(l.chunk)) keys.add(l.chunk); }
    const changes = [];
    for (const k of keys) { const gr = groups.get(k), old = gr.meshes ? gr.meshes.flat() : []; emitGroup(gr); changes.push({ key: k, old, fresh: gr.meshes.flat() }); }
    const sks = new Set([...keys].map(k => groups.get(k).sup)); for (const sk of sks) { const old = supers.has(sk) ? supers.get(sk).meshes.slice() : []; const s2 = buildSuper(sk); changes.push({ key: s2.key, old, fresh: s2.meshes, disposed: true }); }
    collect(); return changes;
  };
  out.recByParcel = pid => recs.get(pid) || null;
  out.projectBuild = (pid, kind, gfa) => { const l = lots.find(q => q.id === pid); return l ? projectBuild(l, kind, gfa) : null; };
  /* plan preview (no state change): the building the economy's plan would make, drawn once at LOD1 for a translucent ghost,
     with the fit check (does the asset fit the lot, does the height cap shorten it). Floors come from the economy's floor area. */
  out.previewPlan = (pid, kind, gfa) => {
    const l = lots.find(q => q.id === pid); if (!l || !gfa) return null;
    const pj = projectBuild(l, kind, gfa), fn = CE.ASSETS.types[pj.type]; if (!fn) return null;
    const G = new CE.Geo(1e9); G.lod = 1; G.setTile(0, 0); G.alias = { green: 'wall', metal: 'wall', glassM: 'glass' }; G.frame(l.cx, l.cz, l.rot, l.base); G.translate(0, 0, l.off);
    const bag = { trees: [], cars: [] }, r = fn(G, ctxFor((seed ^ CE.hash('plan:' + l.id)) >>> 0, 1, G, bag), { w: l.bw, d: l.bd, floors: pj.floors, corner: l.corner, shop: l.shop, res: l.res, shape: l.shape, lot: { w: l.w, d: l.d, off: l.off } }) || { h: 10 }; G.identity();
    const want = (KIND_ASSET[kind] || (() => pj.type))(pj.rawFloors), cap = l.zd.height && l.zd.height.cap ? l.zd.height.cap : null;
    const fit = { ok: !pj.capped && pj.type === want, capped: pj.capped, typeAdjusted: pj.type !== want, wantType: want, type: pj.type, floors: pj.floors, rawFloors: pj.rawFloors, heightCap: cap, footprint: Math.round(l.bw * l.bd), h: Math.round(r.h) };
    return { meshes: G.build(mats, false), fit, poly: l.poly, base: l.base };
  };
  out.root = root; out.P = P; out.S = S; out.roads = roads; out.raster = ras; out.districts = DIST; out.districtAt = districtAt;

  /* lanes for traffic (left-hand traffic); district-grown streets carry parked cars only */
  for (const r of roads) {
    if (r.pedestrian || r.proc) continue;
    const lo = Math.max(r.a, (r.axis === 'v' ? pl.z0 : pl.x0) - 80), hi = Math.min(r.b, (r.axis === 'v' ? pl.z1 : pl.x1) + 80);
    const stops = crossOf(r).filter(x => x.i.signal);
    for (const dir of [1, -1]) for (let k = 0; k < r.lanes; k++) {
      const off = r.median / 2 + (k + 0.5) * r.laneW, side = DRIVE * (r.axis === 'v' ? (dir > 0 ? 1 : -1) : (dir > 0 ? -1 : 1));
      out.lanes.push({ road: r, axis: r.axis, at: r.at + side * off, a: lo, b: hi, dir, y: Ylane, stops: stops.map(x => ({ s: dir > 0 ? (x.at - x.c.tot - 6.6) - lo : hi - (x.at + x.c.tot + 6.6), i: x.i })).filter(q => q.s > 0).sort((p, q) => p.s - q.s), len: hi - lo, cls: r.cls });
    }
  }
  if (exPts.length) {
    const poly = exPts.concat([[br.xb + 40, br.deck + 1.4, br.z]]);
    for (const dir of [1, -1]) for (const o of [1.9, 5.3]) {
      const src = dir > 0 ? poly : poly.slice().reverse(), pts = [];
      for (let i = 0; i < src.length; i++) { const a = src[Math.max(0, i - 1)], b = src[Math.min(src.length - 1, i + 1)], dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz) || 1; pts.push([src[i][0] + dz / L * o * DRIVE, src[i][1] + 0.05, src[i][2] - dx / L * o * DRIVE]); }
      const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]));
      out.lanes.push({ poly: pts, cum, len: cum[cum.length - 1], stops: [], cls: 'express', dir });
    }
  }
  for (const cv of curves) for (const dir of [1, -1]) for (let k = 0; k < cv.lanes; k++) {
    const o = DRIVE * (cv.median / 2 + (k + 0.5) * cv.laneW), src = dir > 0 ? cv.dense : cv.dense.slice().reverse(), pts = [];
    for (let i = 0; i < src.length; i++) { const a = src[Math.max(0, i - 1)], b = src[Math.min(src.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, x = src[i][0] + dz / L * o, z = src[i][1] - dx / L * o; pts.push([x, Ylane + H(x, z), z]); }
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]));
    out.lanes.push({ poly: pts, cum, len: cum[cum.length - 1], stops: [], cls: cv.cls, dir });
  }
  const triL = [0, 1, 2].map(L => [...groups.values()].reduce((s, g2) => s + g2.tris[L], 0));
  out.stats = { lots: lots.length, buildings: out.buildings.length, blocks: blocks.length, roads: roads.length, procRoads: procRoads.length, alleys: procRoads.filter(r => r.cls === 'alley').length, rotatedLots: lots.filter(l => l.rotated).length, lShaped: lots.filter(l => l.ext).length, chunks: [...groups.values()].filter(g2 => g2.kind === 'chunk').length, supers: supers.size, trees: out.trees.length, baseTris: meshes.reduce((s, m) => s + (m.userData.tris || 0), 0), lodTris: triL, ms: Math.round(performance.now() - t0) };

  /* per-district statistics: building coverage (建ぺい率) and height distribution */
  out.districtStats = () => {
    const st = {};
    for (const l of lots) { const id = l.districtId, s = st[id] || (st[id] = { id, name: (DBY[id] || l.dist).name, lots: 0, buildings: 0, area: 0, foot: 0, hs: [], types: {} }); s.lots++; s.area += l.w * l.d + (l.ext ? (l.ext.x1 - l.ext.x0) * (l.ext.z1 - l.ext.z0) : 0); const r = recs.get(l.id); if (r) { s.buildings++; s.foot += l.bw * l.bd; s.hs.push(r.h); s.types[r.kind] = (s.types[r.kind] || 0) + 1; } }
    return Object.values(st).map(s => { s.hs.sort((a, b) => a - b); const q = p => s.hs.length ? Math.round(s.hs[Math.min(s.hs.length - 1, Math.floor(p * s.hs.length))]) : 0; return { id: s.id, name: s.name, lots: s.lots, buildings: s.buildings, coverage: +(s.foot / s.area).toFixed(2), h50: q(0.5), h90: q(0.9), hmax: q(0.999), types: s.types }; });
  };
  /* interference check: every parcel cell is free land, no two parcels share a cell, nothing on water, roads or rails */
  out.check = () => {
    const bad = { road: 0, water: 0, rail: 0, overlap: 0 }, occ = new Uint16Array(ras.W * ras.H);
    const mark = (x, z, id) => { const i = ras.ix(x), j = ras.iz(z); if (i < 0 || j < 0 || i >= ras.W || j >= ras.H) return; const k = j * ras.W + i; if (occ[k] && occ[k] !== id) bad.overlap++; occ[k] = id; const v = ras.a[k]; if (v === LU.ROAD || v === LU.WALK) bad.road++; if (v === LU.WATER || water(x, z)) bad.water++; if (v === LU.RAIL) bad.rail++; };
    lots.forEach((l, n) => { const id = (n % 65000) + 1; cellsIn(l.cx, l.cz, l.rot, l.w - 0.02, l.d - 0.02, (x, z) => { mark(x, z, id); }); if (l.ext) for (let x = l.ext.x0 + 0.5; x < l.ext.x1; x += 1) for (let z = l.ext.z0 + 0.5; z < l.ext.z1; z += 1) mark(x, z, id); });
    for (const lm of profile.landmarks) { const [x0, z0, x1, z1] = lm.rect; for (let x = x0 + 0.5; x < x1; x += 1) for (let z = z0 + 0.5; z < z1; z += 1) { const v = ras.get(x, z); if (v === LU.ROAD) bad.road++; if (water(x, z)) bad.water++; } }
    return bad;
  };
  return out;
};
CE.TYPE_NAMES = { vacant: '更地', devsite: '工事中', school: '学校', tower: '超高層オフィスビル', hq: '大企業本社', office: '中層オフィスビル', bank: '銀行（石造）', exchange: '証券取引所', commercial: '商業ビル', dept: '百貨店', hotel: 'ホテル', condo: '高層マンション', apartment: '中低層マンション', house: '戸建て住宅', restaurant: '飲食店', konbini: 'コンビニエンスストア', station: '駅ビル', warehouse: '倉庫', factory: '工場', public: '公共施設', embassy: '大使館', shrine: '神社', parking: 'コインパーキング', curved: '曲面ガラスのビル', twin: 'ツインタワー', court: '中庭型の建物', terrace: 'テラス付きオフィス', zakkyo: '雑居ビル', historic: '歴史的建築', complex: '再開発の複合施設', construction: '建設中', yard: 'コンテナヤード' };
/* building types added by a regional kit: size limits, LOD feature size and display name, registered next to the model */
for (const t in CE.TYPE_EXTRA) { const e = CE.TYPE_EXTRA[t]; if (CE.FEATURE[t] == null) CE.FEATURE[t] = e.feature; if (!CE.TYPE_NAMES[t]) CE.TYPE_NAMES[t] = e.name; }

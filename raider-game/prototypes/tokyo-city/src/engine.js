/* =====================================================================
   CityEngine — shared, city-agnostic 3D map core
   (RNG, geometry builder, land-use raster, materials, lighting presets).
   Nothing in this file knows about Tokyo. 1 world unit = 1 metre.
   ===================================================================== */
'use strict';
const CE = {};
/* storage namespace: a QA/test run never touches the normal play state (?qa or ?navtest in the URL) */
CE.STORE = /[?&#](qa|navtest)\b/.test(typeof location !== 'undefined' ? location.href : '') ? '-test' : '';
/* Phase 5 B0: ?econ=rev85ro (or #econ=rev85ro) opens the map on a READ-ONLY rev85 snapshot instead of the mock.
   It keeps its own storage keys (…-ro) so it can never touch the mock map's save or settings. */
CE.RO = /[?&#]econ=rev85ro\b/.test(typeof location !== 'undefined' ? location.href : '');
if (CE.RO) CE.STORE += '-ro';
/* Phase 5B: the map runs inside an isolated COPY of rev85 (same-origin iframe) and acts through window.parent.__atlasBridge (B1),
   reading confirmed game events from its log (B2). ?econ=rev85bridge forces the mode (a test can then provide window.__atlasBridgeHost). */
CE.bridgeHost = () => { try { if (typeof window === 'undefined') return null; if (window.__atlasBridgeHost) return window.__atlasBridgeHost; return window.parent && window.parent !== window && window.parent.__atlasBridge ? window.parent.__atlasBridge : null; } catch (e) { return null; } };
CE.BRIDGE = !CE.RO && (/[?&#]econ=rev85bridge\b/.test(typeof location !== 'undefined' ? location.href : '') || !!CE.bridgeHost());
if (CE.BRIDGE) CE.STORE += '-bridge';
CE.ECON = CE.RO || CE.BRIDGE; /* the picture comes from rev85, not from the mock economy */

/* ---------- deterministic RNG (map only; never the economy's RNG) ---------- */
CE.rng = function (seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
CE.hash = function (s) { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
CE.pick = (R, a) => a[Math.floor(R() * a.length) % a.length];
CE.wpick = (R, w) => { let s = 0; for (const k in w) s += w[k]; let r = R() * s; for (const k in w) { r -= w[k]; if (r <= 0) return k; } return Object.keys(w)[0]; };
CE.lerp = (a, b, t) => a + (b - a) * t;
CE.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
CE.smooth = (a, b, x) => { const t = CE.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/* ---------- colours: sRGB hex -> linear [r,g,b] ---------- */
const _col = new THREE.Color();
CE.C = function (hex) { _col.set(hex); return [_col.r, _col.g, _col.b]; };
CE.mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
CE.mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
CE.vary = (c, R, amt) => { const k = 1 + (R() - 0.5) * 2 * amt; return [c[0] * k, c[1] * k, c[2] * k]; };
CE.Z3 = [0, 0, 0];

/* ---------- Geo: merged, non-indexed geometry builder ----------
   Every slot (material) is split into spatial tiles so the GPU can cull.
   Each vertex carries a colour and an emissive colour (aEm), so lit windows,
   signs and landmark lighting come from the same merged meshes. */
class Geo {
  constructor(tileSize) {
    this.slots = new Map(); this.m = new THREE.Matrix4(); this.stack = [];
    this.tileSize = tileSize || 220; this.lod = null; this.tileKey = '0,0'; this.ao = false; this.aoH = 7; this.verts = 0;
    this.aoY = 0; this.terrain = null; /* optional CE.Terrain: base geometry drapes over it (quads are subdivided on slopes) */
  }
  setTile(x, z) { this.tileKey = Math.floor(x / this.tileSize) + ',' + Math.floor(z / this.tileSize); }
  buf(slot) {
    if (this.alias && this.alias[slot]) slot = this.alias[slot]; /* coarser LODs fold small material families together: fewer draw calls */
    const k = slot + '|' + this.tileKey; let b = this.slots.get(k);
    if (!b) { b = { slot, tile: this.tileKey, p: [], n: [], c: [], e: [], u: [], gl: [], k: [] }; this.slots.set(k, b); }
    return b;
  }
  frame(x, z, rot, y) { this.m.makeRotationY(rot || 0); this.m.setPosition(x, y || 0, z); }
  identity() { this.m.identity(); }
  push() { this.stack.push(this.m.clone()); }
  pop() { this.m.copy(this.stack.pop()); }
  translate(x, y, z) { const t = new THREE.Matrix4().makeTranslation(x, y, z); this.m.multiply(t); }
  rotateY(a) { this.m.multiply(new THREE.Matrix4().makeRotationY(a)); }

  _v(b, x, y, z, nx, ny, nz, c, e) {
    const m = this.m.elements;
    const X = m[0] * x + m[4] * y + m[8] * z + m[12], Y = m[1] * x + m[5] * y + m[9] * z + m[13], Z = m[2] * x + m[6] * y + m[10] * z + m[14];
    const NX = m[0] * nx + m[4] * ny + m[8] * nz, NY = m[1] * nx + m[5] * ny + m[9] * nz, NZ = m[2] * nx + m[6] * ny + m[10] * nz;
    let k = 1; if (this.ao && Math.abs(NY) < 0.5) k = 0.64 + 0.36 * Math.min(1, Math.max(0, Y - this.aoY) / this.aoH); /* baked ground occlusion on walls */
    const T = this.terrain;
    if (T && T.inside(X, Z)) { const h = T.h(X, Z); if (h > 0) { const t = 0.9 + Math.min(0.16, h * 0.006); c = [c[0] * t, c[1] * t, c[2] * t]; } /* hypsometric tint: valley floors darker, ridges lighter */ if (NY > 0.9) { const gx = T.h(X + 0.6, Z) - T.h(X - 0.6, Z), gz = T.h(X, Z + 0.6) - T.h(X, Z - 0.6), l = Math.hypot(gx / 1.2, 1, gz / 1.2); b.p.push(X, Y + h, Z); b.n.push(-gx / 1.2 / l, 1 / l, -gz / 1.2 / l); } else { b.p.push(X, Y + h, Z); b.n.push(NX, NY, NZ); } }
    else { b.p.push(X, Y, Z); b.n.push(NX, NY, NZ); }
    b.c.push(c[0] * k, c[1] * k, c[2] * k); b.e.push(e[0], e[1], e[2]);
    this.verts++;
  }
  /* textured quad for LOD facades: uv in (bays, floors), gl = glass colour, e = [seedX, seedY, litShare] */
  quadT(slot, P4, n, c, U4, gl, e, kind) {
    const b = this.buf(slot); let [p0, p1, p2, p3] = P4, [u0, u1, u2, u3] = U4;
    const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2], bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    if ((ay * bz - az * by) * n[0] + (az * bx - ax * bz) * n[1] + (ax * by - ay * bx) * n[2] < 0) { let t = p1; p1 = p3; p3 = t; t = u1; u1 = u3; u3 = t; }
    const P = [p0, p1, p2, p0, p2, p3], UV = [u0, u1, u2, u0, u2, u3];
    for (let i = 0; i < 6; i++) { this._v(b, P[i][0], P[i][1], P[i][2], n[0], n[1], n[2], c, e); b.u.push(UV[i][0], UV[i][1]); b.gl.push(gl[0], gl[1], gl[2]); b.k.push(kind || 0); }
  }
  /* quad with one colour per corner (contact shadows, gradients) */
  quadC(slot, P4, n, C4) {
    const b = this.buf(slot); let [p0, p1, p2, p3] = P4, [c0, c1, c2, c3] = C4;
    const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2], bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    if ((ay * bz - az * by) * n[0] + (az * bx - ax * bz) * n[1] + (ax * by - ay * bx) * n[2] < 0) { let t = p1; p1 = p3; p3 = t; t = c1; c1 = c3; c3 = t; }
    const P = [p0, p1, p2, p0, p2, p3], C = [c0, c1, c2, c0, c2, c3];
    for (let i = 0; i < 6; i++) this._v(b, P[i][0], P[i][1], P[i][2], n[0], n[1], n[2], C[i], CE.Z3);
  }
  /* quad p0..p3 (any winding: fixed to face normal n) */
  quad(slot, p0, p1, p2, p3, n, c, e) {
    e = e || CE.Z3; if (this.roofSplit && slot === 'wall' && n[1] > 0.9) slot = 'roof'; /* tops of building masses use the roof material */
    const b = this.buf(slot);
    const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2], bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;
    if (cx * n[0] + cy * n[1] + cz * n[2] < 0) { const t = p1; p1 = p3; p3 = t; }
    if (this.terrain && this._onSlope(p0, p1, p2, p3)) { /* drape: split long edges so the quad follows the ground */
      const st = this.terrain.step, hl = (a, q) => Math.hypot(q[0] - a[0], q[2] - a[2]), nu = Math.min(48, Math.max(1, Math.ceil(Math.max(hl(p0, p1), hl(p3, p2)) / st))), nv = Math.min(48, Math.max(1, Math.ceil(Math.max(hl(p1, p2), hl(p0, p3)) / st)));
      const L = (a, q, t) => [a[0] + (q[0] - a[0]) * t, a[1] + (q[1] - a[1]) * t, a[2] + (q[2] - a[2]) * t], P = (u, v) => L(L(p0, p1, u), L(p3, p2, u), v);
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = P(i / nu, j / nv), q = P((i + 1) / nu, j / nv), r = P((i + 1) / nu, (j + 1) / nv), s = P(i / nu, (j + 1) / nv); for (const p of [a, q, r, a, r, s]) this._v(b, p[0], p[1], p[2], n[0], n[1], n[2], c, e); }
      return;
    }
    for (const p of [p0, p1, p2, p0, p2, p3]) this._v(b, p[0], p[1], p[2], n[0], n[1], n[2], c, e);
  }
  _onSlope(p0, p1, p2, p3) { /* world-space bounds of the quad touch the terrain region */
    const m = this.m.elements, T = this.terrain; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const p of [p0, p1, p2, p3]) { const X = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], Z = m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]; if (X < x0) x0 = X; if (X > x1) x1 = X; if (Z < z0) z0 = Z; if (Z > z1) z1 = Z; }
    return T.overlaps(x0, z0, x1, z1);
  }
  tri(slot, p0, p1, p2, n, c, e) {
    e = e || CE.Z3; const b = this.buf(slot);
    const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2], bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    let cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;
    if (!n) { const l = Math.hypot(cx, cy, cz) || 1; n = [cx / l, cy / l, cz / l]; }
    else if (cx * n[0] + cy * n[1] + cz * n[2] < 0) { const t = p1; p1 = p2; p2 = t; }
    for (const p of [p0, p1, p2]) this._v(b, p[0], p[1], p[2], n[0], n[1], n[2], c, e);
  }
  /* axis-aligned box in the current frame; skip: 1 = bottom, 2 = top, 4 = sides */
  box(slot, x0, y0, z0, x1, y1, z1, c, e, skip) {
    skip = skip || 1;
    if (!(skip & 4)) {
      this.quad(slot, [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0], c, e);
      this.quad(slot, [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0], [-1, 0, 0], c, e);
      this.quad(slot, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], c, e);
      this.quad(slot, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], c, e);
    }
    if (!(skip & 2)) this.quad(slot, [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0], c, e);
    if (!(skip & 1)) this.quad(slot, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], c, e);
  }
  /* box by centre-bottom and size */
  boxc(slot, cx, y0, cz, sx, sy, sz, c, e, skip) { this.box(slot, cx - sx / 2, y0, cz - sz / 2, cx + sx / 2, y0 + sy, cz + sz / 2, c, e, skip); }
  /* a square beam between two points */
  beam(slot, a, b, w, h, c, e) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz) || 1;
    const d = [dx / L, dy / L, dz / L]; let up = Math.abs(d[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0];
    let s = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]]; let ls = Math.hypot(...s); s = s.map(v => v / ls);
    let u = [s[1] * d[2] - s[2] * d[1], s[2] * d[0] - s[0] * d[2], s[0] * d[1] - s[1] * d[0]];
    const hw = w / 2, hh = (h || w) / 2;
    const P = (p, i, j) => [p[0] + s[0] * hw * i + u[0] * hh * j, p[1] + s[1] * hw * i + u[1] * hh * j, p[2] + s[2] * hw * i + u[2] * hh * j];
    const a1 = P(a, -1, -1), a2 = P(a, 1, -1), a3 = P(a, 1, 1), a4 = P(a, -1, 1), b1 = P(b, -1, -1), b2 = P(b, 1, -1), b3 = P(b, 1, 1), b4 = P(b, -1, 1);
    this.quad(slot, a1, a2, b2, b1, u.map(v => -v), c, e);
    this.quad(slot, a2, a3, b3, b2, s, c, e);
    this.quad(slot, a3, a4, b4, b3, u, c, e);
    this.quad(slot, a4, a1, b1, b4, s.map(v => -v), c, e);
    this.quad(slot, b1, b2, b3, b4, d, c, e);
  }
  /* cylinder / frustum around the Y axis, faceted */
  cyl(slot, cx, y0, cz, r0, r1, h, seg, c, e, cap) {
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2, am = (a0 + a1) / 2;
      const n = [Math.cos(am), (r0 - r1) / h, Math.sin(am)]; const l = Math.hypot(...n);
      this.quad(slot, [cx + Math.cos(a0) * r0, y0, cz + Math.sin(a0) * r0], [cx + Math.cos(a1) * r0, y0, cz + Math.sin(a1) * r0],
        [cx + Math.cos(a1) * r1, y0 + h, cz + Math.sin(a1) * r1], [cx + Math.cos(a0) * r1, y0 + h, cz + Math.sin(a0) * r1], n.map(v => v / l), c, e);
      if (cap !== false && r1 > 0) this.tri(slot, [cx, y0 + h, cz], [cx + Math.cos(a0) * r1, y0 + h, cz + Math.sin(a0) * r1], [cx + Math.cos(a1) * r1, y0 + h, cz + Math.sin(a1) * r1], [0, 1, 0], c, e);
    }
  }
  /* surface of revolution: prof = [[r, y], ...] bottom to top */
  lathe(slot, cx, cz, prof, seg, c, e) {
    for (let k = 0; k + 1 < prof.length; k++) {
      const [r0, y0] = prof[k], [r1, y1] = prof[k + 1];
      for (let i = 0; i < seg; i++) {
        const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2, am = (a0 + a1) / 2;
        const dy = y1 - y0, dr = r0 - r1; const n = [Math.cos(am) * dy, dr, Math.sin(am) * dy]; const l = Math.hypot(...n) || 1;
        const P = (r, y, a) => [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r];
        if (r0 < 1e-4) this.tri(slot, P(0, y0, 0), P(r1, y1, a1), P(r1, y1, a0), n.map(v => v / l), c, e);
        else if (r1 < 1e-4) this.tri(slot, P(r0, y0, a0), P(r0, y0, a1), P(0, y1, 0), n.map(v => v / l), c, e);
        else this.quad(slot, P(r0, y0, a0), P(r0, y0, a1), P(r1, y1, a1), P(r1, y1, a0), n.map(v => v / l), c, e);
      }
    }
  }
  /* pitched roofs on a rectangle at height y */
  gable(slot, x0, z0, x1, z1, y, h, alongX, c, cEnd) {
    cEnd = cEnd || c;
    if (alongX) {
      const zm = (z0 + z1) / 2, nn = Math.hypot(h, (z1 - z0) / 2);
      this.quad(slot, [x0, y, z0], [x1, y, z0], [x1, y + h, zm], [x0, y + h, zm], [0, (z1 - z0) / 2 / nn, -h / nn], c);
      this.quad(slot, [x0, y, z1], [x1, y, z1], [x1, y + h, zm], [x0, y + h, zm], [0, (z1 - z0) / 2 / nn, h / nn], c);
      this.tri(slot, [x0, y, z0], [x0, y, z1], [x0, y + h, zm], [-1, 0, 0], cEnd);
      this.tri(slot, [x1, y, z0], [x1, y, z1], [x1, y + h, zm], [1, 0, 0], cEnd);
    } else {
      const xm = (x0 + x1) / 2, nn = Math.hypot(h, (x1 - x0) / 2);
      this.quad(slot, [x0, y, z0], [x0, y, z1], [xm, y + h, z1], [xm, y + h, z0], [-h / nn, (x1 - x0) / 2 / nn, 0], c);
      this.quad(slot, [x1, y, z0], [x1, y, z1], [xm, y + h, z1], [xm, y + h, z0], [h / nn, (x1 - x0) / 2 / nn, 0], c);
      this.tri(slot, [x0, y, z0], [x1, y, z0], [xm, y + h, z0], [0, 0, -1], cEnd);
      this.tri(slot, [x0, y, z1], [x1, y, z1], [xm, y + h, z1], [0, 0, 1], cEnd);
    }
  }
  hip(slot, x0, z0, x1, z1, y, h, c) {
    const w = x1 - x0, d = z1 - z0, alongX = w >= d, inset = Math.min(w, d) / 2;
    if (alongX) {
      const zm = (z0 + z1) / 2, ra = x0 + inset, rb = x1 - inset;
      this.quad(slot, [x0, y, z0], [x1, y, z0], [rb, y + h, zm], [ra, y + h, zm], [0, inset, -h], c);
      this.quad(slot, [x0, y, z1], [x1, y, z1], [rb, y + h, zm], [ra, y + h, zm], [0, inset, h], c);
      this.tri(slot, [x0, y, z0], [x0, y, z1], [ra, y + h, zm], null, c);
      this.tri(slot, [x1, y, z1], [x1, y, z0], [rb, y + h, zm], null, c);
    } else {
      const xm = (x0 + x1) / 2, ra = z0 + inset, rb = z1 - inset;
      this.quad(slot, [x0, y, z0], [x0, y, z1], [xm, y + h, rb], [xm, y + h, ra], [-h, inset, 0], c);
      this.quad(slot, [x1, y, z0], [x1, y, z1], [xm, y + h, rb], [xm, y + h, ra], [h, inset, 0], c);
      this.tri(slot, [x0, y, z0], [xm, y + h, ra], [x1, y, z0], null, c);
      this.tri(slot, [x1, y, z1], [xm, y + h, rb], [x0, y, z1], null, c);
    }
  }
  /* flat horizontal rectangle at height y (decals, markings, paving) */
  flat(slot, x0, z0, x1, z1, y, c, e) { this.quad(slot, [x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], [0, 1, 0], c, e); }

  /* face helpers for axis-aligned volumes: returns the 4 vertical faces, each with u (along) and off (outward) */
  static faces(x0, x1, z0, z1) {
    return [
      { id: 'S', len: x1 - x0, n: [0, 0, 1], P: (u, y, o) => [x0 + u, y, z1 + o] },
      { id: 'E', len: z1 - z0, n: [1, 0, 0], P: (u, y, o) => [x1 + o, y, z1 - u] },
      { id: 'N', len: x1 - x0, n: [0, 0, -1], P: (u, y, o) => [x1 - u, y, z0 - o] },
      { id: 'W', len: z1 - z0, n: [-1, 0, 0], P: (u, y, o) => [x0 - o, y, z0 + u] },
    ];
  }
  rectF(slot, f, u0, u1, y0, y1, off, c, e) { this.quad(slot, f.P(u0, y0, off), f.P(u1, y0, off), f.P(u1, y1, off), f.P(u0, y1, off), f.n, c, e); }
  boxF(slot, f, u0, u1, y0, y1, o0, o1, c, e, skip) {
    const a = f.P(u0, y0, o0), b = f.P(u1, y1, o1);
    this.box(slot, Math.min(a[0], b[0]), y0, Math.min(a[2], b[2]), Math.max(a[0], b[0]), y1, Math.max(a[2], b[2]), c, e, skip);
  }

  build(materials, opts) {
    const out = [];
    for (const b of this.slots.values()) {
      if (!b.p.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3));
      g.setAttribute('aEm', new THREE.Float32BufferAttribute(b.e, 3));
      if (b.u.length) { g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); g.setAttribute('aGl', new THREE.Float32BufferAttribute(b.gl, 3)); g.setAttribute('aKind', new THREE.Float32BufferAttribute(b.k, 1)); }
      g.computeBoundingSphere(); g.computeBoundingBox();
      const mat = materials[b.slot]; if (!mat) continue;
      const mesh = new THREE.Mesh(g, mat); mesh.name = b.slot + '@' + b.tile; mesh.userData.lod = this.lod; mesh.userData.slot = b.slot; mesh.userData.tile = b.tile; mesh.userData.tris = b.p.length / 9;
      const o = (opts && opts[b.slot]) || {};
      mesh.castShadow = !!o.cast; mesh.receiveShadow = o.receive !== false; mesh.matrixAutoUpdate = false; mesh.updateMatrix();
      out.push(mesh);
    }
    this.slots.clear(); /* the JS arrays are large: keep only the GPU-side copies */
    return out;
  }
}
/* merge meshes that share a material into one (used for far-LOD super-chunks) */
CE.mergeMeshes = function (meshes, name) {
  const by = new Map();
  for (const m of meshes) { const k = m.userData.slot; if (!by.has(k)) by.set(k, []); by.get(k).push(m); }
  const out = [];
  for (const [slot, list] of by) {
    const g0 = list[0].geometry, names = Object.keys(g0.attributes), g = new THREE.BufferGeometry();
    for (const a of names) { const it = g0.attributes[a].itemSize; let n = 0; for (const m of list) n += m.geometry.attributes[a].array.length; const arr = new Float32Array(n); let o = 0; for (const m of list) { arr.set(m.geometry.attributes[a].array, o); o += m.geometry.attributes[a].array.length; } g.setAttribute(a, new THREE.BufferAttribute(arr, it)); }
    g.computeBoundingSphere(); g.computeBoundingBox();
    const mesh = new THREE.Mesh(g, list[0].material); mesh.name = slot + '@' + name; Object.assign(mesh.userData, list[0].userData, { tile: name, tris: list.reduce((s, m) => s + m.userData.tris, 0) });
    mesh.castShadow = list[0].castShadow; mesh.receiveShadow = list[0].receiveShadow; mesh.matrixAutoUpdate = false; mesh.updateMatrix(); out.push(mesh);
  }
  return out;
};
CE.Geo = Geo;

/* ---------- land-use raster: what is where, at 1 m ---------- */
CE.LU = { LAND: 0, ROAD: 1, WALK: 2, WATER: 3, RAIL: 4, PARK: 5, RESERVED: 6, PLAZA: 7, BANK: 8, OUT: 9 };
class Raster {
  constructor(x0, z0, x1, z1, cell) {
    this.x0 = x0; this.z0 = z0; this.cell = cell || 1;
    this.W = Math.ceil((x1 - x0) / this.cell); this.H = Math.ceil((z1 - z0) / this.cell);
    this.a = new Uint8Array(this.W * this.H);
  }
  ix(x) { return Math.floor((x - this.x0) / this.cell); }
  iz(z) { return Math.floor((z - this.z0) / this.cell); }
  get(x, z) { const i = this.ix(x), j = this.iz(z); if (i < 0 || j < 0 || i >= this.W || j >= this.H) return CE.LU.OUT; return this.a[j * this.W + i]; }
  fill(x0, z0, x1, z1, v, onlyOver) {
    const i0 = Math.max(0, this.ix(Math.min(x0, x1))), i1 = Math.min(this.W - 1, this.ix(Math.max(x0, x1) - 1e-6));
    const j0 = Math.max(0, this.iz(Math.min(z0, z1))), j1 = Math.min(this.H - 1, this.iz(Math.max(z0, z1) - 1e-6));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * this.W + i; if (!onlyOver || onlyOver.includes(this.a[k])) this.a[k] = v; }
  }
  fillFn(fn, v, onlyOver) {
    for (let j = 0; j < this.H; j++) { const z = this.z0 + (j + 0.5) * this.cell; for (let i = 0; i < this.W; i++) { const x = this.x0 + (i + 0.5) * this.cell; const k = j * this.W + i; if ((!onlyOver || onlyOver.includes(this.a[k])) && fn(x, z)) this.a[k] = v; } }
  }
  /* every cell in the rectangle is one of `allowed` */
  all(x0, z0, x1, z1, allowed) {
    const i0 = this.ix(x0), i1 = this.ix(x1 - 1e-6), j0 = this.iz(z0), j1 = this.iz(z1 - 1e-6);
    if (i0 < 0 || j0 < 0 || i1 >= this.W || j1 >= this.H) return false;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (!allowed.includes(this.a[j * this.W + i])) return false;
    return true;
  }
  count(x0, z0, x1, z1, v) {
    let n = 0; const i0 = Math.max(0, this.ix(x0)), i1 = Math.min(this.W - 1, this.ix(x1 - 1e-6)), j0 = Math.max(0, this.iz(z0)), j1 = Math.min(this.H - 1, this.iz(z1 - 1e-6));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (this.a[j * this.W + i] === v) n++;
    return n;
  }
  /* connected components of one class (4-neighbour) -> bounding boxes */
  components(v, minCells) {
    const seen = new Uint8Array(this.a.length), out = [], st = [];
    for (let k = 0; k < this.a.length; k++) {
      if (seen[k] || this.a[k] !== v) continue;
      let n = 0, i0 = 1e9, i1 = -1, j0 = 1e9, j1 = -1; st.length = 0; st.push(k); seen[k] = 1;
      while (st.length) {
        const q = st.pop(), i = q % this.W, j = (q / this.W) | 0; n++;
        if (i < i0) i0 = i; if (i > i1) i1 = i; if (j < j0) j0 = j; if (j > j1) j1 = j;
        const nb = [i > 0 ? q - 1 : -1, i < this.W - 1 ? q + 1 : -1, j > 0 ? q - this.W : -1, j < this.H - 1 ? q + this.W : -1];
        for (const r of nb) if (r >= 0 && !seen[r] && this.a[r] === v) { seen[r] = 1; st.push(r); }
      }
      if (n >= (minCells || 1)) out.push({ n, x0: this.x0 + i0 * this.cell, z0: this.z0 + j0 * this.cell, x1: this.x0 + (i1 + 1) * this.cell, z1: this.z0 + (j1 + 1) * this.cell });
    }
    return out;
  }
}
CE.Raster = Raster;

/* ---------- materials: one shader family with per-vertex emissive ---------- */
CE.night = { value: 0 }; /* 0 day .. 1 night: drives every aEm */
/* buildings in front of the selected one: up to 8 boxes drawn with a screen-door pattern (no sorting, no extra passes) */
CE.occ = { n: { value: 0 }, a: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) }, b: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) } };
CE.patchOcc = function (sh) {
  sh.uniforms.uOccN = CE.occ.n; sh.uniforms.uOccA = CE.occ.a; sh.uniforms.uOccB = CE.occ.b;
  sh.vertexShader = 'varying vec3 vWP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  sh.fragmentShader = 'uniform int uOccN; uniform vec3 uOccA[8]; uniform vec3 uOccB[8]; varying vec3 vWP;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n for (int i = 0; i < 8; i++) { if (i >= uOccN) break; if (all(greaterThan(vWP, uOccA[i])) && all(lessThan(vWP, uOccB[i]))) { float d = mod(floor(gl_FragCoord.x), 3.0) + mod(floor(gl_FragCoord.y), 3.0) * 3.0; if (d < 6.5) discard; } }');
};
CE.patchEm = function (mat, occ) {
  mat.onBeforeCompile = sh => {
    if (occ) CE.patchOcc(sh);
    sh.uniforms.uNight = CE.night;
    sh.vertexShader = 'attribute vec3 aEm;\nvarying vec3 vEm;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vEm = aEm;');
    sh.fragmentShader = 'uniform float uNight;\nvarying vec3 vEm;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vEm * uNight;');
  };
  mat.customProgramCacheKey = () => 'aEm' + mat.type + (occ ? 'o' : '');
  return mat;
};
CE.makeMaterials = function (theme, envMap) {
  const M = theme.lambert ? THREE.MeshLambertMaterial : THREE.MeshStandardMaterial;
  const mk = (o) => {
    const p = Object.assign({ vertexColors: true }, o);
    if (theme.lambert) { delete p.roughness; delete p.metalness; delete p.envMapIntensity; }
    if (!theme.lambert && p.envMapIntensity != null) p.envMap = envMap || null;
    const occ = !!p.occ, rn = !!p.roofNoise; delete p.occ; delete p.roofNoise; const m = new M(p); if (theme.flat) m.flatShading = true; CE.patchEm(m, occ);
    if (rn) { const base = m.onBeforeCompile; m.onBeforeCompile = sh => { base(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n { vec2 q = floor(vWP.xz * 1.4); float h = fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453); float k = fract(sin(dot(floor(vWP.xz * 0.25), vec2(39.3468, 11.135))) * 43758.5453); diffuseColor.rgb *= 0.9 + 0.07 * h + 0.06 * k; }'); }; m.customProgramCacheKey = () => 'aEm' + m.type + 'o-roof'; }
    return m;
  };
  const T = theme.mat;
  return {
    wall: mk({ roughness: T.wallR, metalness: 0, envMapIntensity: T.wallEnv, occ: true }),
    roof: mk({ roughness: Math.min(1, T.wallR + 0.08), metalness: 0, envMapIntensity: T.wallEnv * 0.4, occ: true, roofNoise: !theme.flat }),
    glass: mk({ roughness: T.glassR, metalness: T.glassM, envMapIntensity: T.glassEnv, occ: true }),
    metal: mk({ roughness: T.metalR, metalness: T.metalM, envMapIntensity: T.metalEnv, occ: true }),
    furn: mk({ roughness: T.metalR, metalness: T.metalM, envMapIntensity: T.metalEnv }),
    ground: mk({ roughness: 1, metalness: 0, envMapIntensity: 0.25, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }),
    mark: mk({ roughness: 0.9, metalness: 0, envMapIntensity: 0.2, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    green: mk({ roughness: 1, metalness: 0, envMapIntensity: 0.2 }),
  };
};

/* a soft sky used for reflections (B) — built once, no external files */
CE.makeEnv = function (renderer, top, mid, bottom) {
  const scene = new THREE.Scene();
  const geo = new THREE.SphereGeometry(50, 32, 16); const cols = []; const pos = geo.attributes.position; const a = new THREE.Color(top), b = new THREE.Color(mid), c = new THREE.Color(bottom);
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) / 50; const col = y > 0 ? b.clone().lerp(a, Math.pow(y, 0.6)) : b.clone().lerp(c, Math.min(1, -y * 3)); cols.push(col.r, col.g, col.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  /* a few bright "buildings" on the horizon so glass shows some structure */
  const bm = new THREE.MeshBasicMaterial({ color: 0x8a96a0 });
  for (let i = 0; i < 18; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(4 + (i % 3) * 3, 6 + (i * 7 % 11), 4), bm); const ang = i / 18 * Math.PI * 2; m.position.set(Math.cos(ang) * 40, -2, Math.sin(ang) * 40); scene.add(m); }
  const pm = new THREE.PMREMGenerator(renderer); const rt = pm.fromScene(scene, 0.02); pm.dispose();
  geo.dispose(); scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  rt.texture.userData.rt = rt; /* dispose the whole render target, not only its texture */
  return rt.texture;
};

/* dispose everything under an object */
CE.disposeTree = function (obj) {
  obj.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { for (const k in m) if (m[k] && m[k].isTexture) m[k].dispose(); m.dispose(); }); }
  });
};

/* ---------- textured facades for LOD 1/2: one small mask tile per facade system ----------
   R = glass mask, G = relief shading. The shader mixes the wall colour (vertex colour) and the
   glass colour (aGl) by the mask, so every building keeps its own colours with shared textures.
   Lit windows at night are chosen per window cell by a hash: no per-window geometry. */
CE.FACADE_KINDS = ['curtain', 'punched', 'ribbon', 'grid', 'balcony', 'brick', 'house'];
CE.FACADE_INDEX = {}; CE.FACADE_KINDS.forEach((k, i) => { CE.FACADE_INDEX[k] = i; });
/* one atlas (4 x 2 cells of 64 px, each padded by 4 px of its own wrap) so every textured facade shares a
   single material: one draw call per chunk instead of seven */
CE.ATLAS = { cols: 4, rows: 2, cell: 64, pad: 4 };
CE.makeFacadeTextures = function (renderer) {
  const A = CE.ATLAS, S = A.cell, st = S + A.pad * 2, aniso = renderer ? renderer.capabilities.getMaxAnisotropy() : 1;
  const draw = {
    curtain: x => { x.fillStyle = 'rgb(255,235,0)'; x.fillRect(4, 0, 56, 52); x.fillStyle = 'rgb(0,200,0)'; x.fillRect(0, 52, 64, 12); x.fillStyle = 'rgb(0,150,0)'; x.fillRect(0, 0, 4, 64); x.fillRect(60, 0, 4, 64); },
    punched: x => { x.fillStyle = 'rgb(0,150,0)'; x.fillRect(13, 17, 38, 37); x.fillStyle = 'rgb(255,240,0)'; x.fillRect(15, 17, 34, 35); x.fillStyle = 'rgb(0,255,0)'; x.fillRect(12, 52, 40, 3); },
    ribbon: x => { x.fillStyle = 'rgb(255,240,0)'; x.fillRect(0, 10, 64, 34); x.fillStyle = 'rgb(0,140,0)'; x.fillRect(0, 7, 64, 3); x.fillRect(31, 10, 2, 34); },
    grid: x => { x.fillStyle = 'rgb(0,120,0)'; x.fillRect(0, 0, 64, 64); x.fillStyle = 'rgb(255,230,0)'; x.fillRect(9, 6, 46, 48); x.fillStyle = 'rgb(0,255,0)'; x.fillRect(0, 0, 6, 64); x.fillRect(58, 0, 6, 64); },
    balcony: x => { x.fillStyle = 'rgb(255,230,0)'; x.fillRect(8, 6, 48, 40); x.fillStyle = 'rgb(0,255,0)'; x.fillRect(0, 46, 64, 4); x.fillStyle = 'rgb(0,210,0)'; x.fillRect(0, 50, 64, 14); x.fillStyle = 'rgb(0,130,0)'; x.fillRect(0, 0, 3, 64); },
    brick: x => { x.fillStyle = 'rgb(0,235,0)'; x.fillRect(0, 58, 64, 6); x.fillStyle = 'rgb(255,240,0)'; x.fillRect(20, 16, 24, 34); x.fillStyle = 'rgb(0,255,0)'; x.fillRect(18, 12, 28, 4); },
    house: x => { x.fillStyle = 'rgb(255,240,0)'; x.fillRect(22, 22, 20, 24); x.fillStyle = 'rgb(0,170,0)'; x.fillRect(20, 46, 24, 3); },
  };
  const atlas = document.createElement('canvas'); atlas.width = st * A.cols; atlas.height = st * A.rows; const ax = atlas.getContext('2d');
  CE.FACADE_KINDS.forEach((k, i) => {
    const cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d');
    x.fillStyle = 'rgb(0,230,0)'; x.fillRect(0, 0, S, S); draw[k](x);
    const ox = (i % A.cols) * st, oy = Math.floor(i / A.cols) * st;
    ax.save(); ax.beginPath(); ax.rect(ox, oy, st, st); ax.clip();
    /* flipY is off for the atlas: draw each tile upside down so v still runs up the floor */
    ax.translate(ox + A.pad, oy + A.pad + S); ax.scale(1, -1);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) ax.drawImage(cv, dx * S, dy * S);
    ax.restore();
  });
  const t = new THREE.CanvasTexture(atlas); t.flipY = false; t.anisotropy = Math.min(8, aniso); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true;
  return t;
};
CE.makeFacadeMaterial = function (theme, tex, envMap, litHex) {
  const T = theme.mat, lam = theme.lambert, M = lam ? THREE.MeshLambertMaterial : THREE.MeshStandardMaterial, A = CE.ATLAS;
  const p = { vertexColors: true, map: tex }; if (!lam) Object.assign(p, { roughness: T.wallR, metalness: 0, envMap: T.glassEnv > 0 ? (envMap || null) : null, envMapIntensity: T.glassEnv });
  const m = new M(p); if (theme.flat) m.flatShading = true;
  const lit = new THREE.Color(litHex || '#ffd9a1'), st = A.cell + A.pad * 2, W = st * A.cols, H = st * A.rows;
  m.onBeforeCompile = sh => {
    CE.patchOcc(sh);
    sh.uniforms.uNight = CE.night; sh.uniforms.uLit = { value: new THREE.Vector3(lit.r, lit.g, lit.b) }; sh.uniforms.uGR = { value: T.glassR }; sh.uniforms.uGM = { value: T.glassM };
    sh.vertexShader = 'attribute vec3 aEm; attribute vec3 aGl; attribute float aKind; varying vec3 vEm; varying vec3 vGl; varying float vKind;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vEm = aEm; vGl = aGl; vKind = aKind;');
    let f = 'uniform float uNight; uniform vec3 uLit; uniform float uGR; uniform float uGM; varying vec3 vEm; varying vec3 vGl; varying float vKind;\n' + sh.fragmentShader;
    /* atlas lookup: wrap inside the cell, explicit gradients (no seams), mip level capped so cells never bleed */
    f = f.replace('#include <map_fragment>', `vec2 aCell = vec2(mod(vKind + 0.5, ${A.cols}.0) - 0.5, floor((vKind + 0.5) / ${A.cols}.0));
      vec2 aUv = (aCell * ${st}.0 + ${A.pad}.0 + fract(vMapUv) * ${A.cell}.0) / vec2(${W}.0, ${H}.0);
      vec2 aGx = dFdx(vMapUv) * ${A.cell}.0 / vec2(${W}.0, ${H}.0) * 0.6, aGy = dFdy(vMapUv) * ${A.cell}.0 / vec2(${W}.0, ${H}.0) * 0.6;
      float aL = max(length(aGx * vec2(${W}.0, ${H}.0)), length(aGy * vec2(${W}.0, ${H}.0))); if (aL > 8.0) { aGx *= 8.0 / aL; aGy *= 8.0 / aL; }
      vec4 fm = textureGrad(map, aUv, aGx, aGy);`);
    f = f.replace('#include <color_fragment>', 'diffuseColor.rgb = mix(vColor.rgb, vGl * 0.86, fm.r) * (0.45 + 0.55 * fm.g);');
    if (!lam) { f = f.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, uGR, fm.r);'); f = f.replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(metalness, uGM, fm.r);'); }
    f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n { vec2 cell = floor(vMapUv); float h = fract(sin(dot(cell + vEm.xy, vec2(12.9898, 78.233))) * 43758.5453); totalEmissiveRadiance += fm.r * uLit * step(1.0 - vEm.z, h) * uNight; }');
    sh.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'facadeAtlas' + (lam ? 'L' : 'S');
  return m;
};

/* ---------- terrain: a smooth height field made of data-driven features (no city is hard-coded) ----------
   spec = { rect:[x0,z0,x1,z1], step, features:[ {type:'band', h, x:[a,b,c,d], z:[a,b,c,d]} | {type:'hills', base, amp, x:[..], z:[..], waves:[[wx,wz,phase,k],..]} ] }
   band(v; a,b,c,d) rises a->b and falls c->d (smoothstep). The height is 0 on the rect border so flat ground meets it. */
CE.makeTerrain = function (spec) {
  if (!spec) return null;
  const [rx0, rz0, rx1, rz1] = spec.rect, sm = CE.smooth;
  const band = (v, q) => (q[0] === q[1] ? 1 : sm(q[0], q[1], v)) * (q.length > 2 ? 1 - sm(q[2], q[3], v) : 1);
  const F = spec.features.map(f => Object.assign({}, f));
  /* slope / terrace: a ramp rising along dir across rect (HK-style hillside), feathered to 0 at the rect edges;
     terrace quantises it into flat steps joined by short steep risers (retaining walls are drawn by the generator) */
  for (const f of F) if (f.type === 'slope' || f.type === 'terrace') {
    const [x0, z0, x1, z1] = f.rect, d = f.dir || [0, 1], L = Math.hypot(d[0], d[1]) || 1; f._d = [d[0] / L, d[1] / L];
    const dots = [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].map(([x, z]) => x * f._d[0] + z * f._d[1]); f._lo = Math.min(...dots); f._hi = Math.max(...dots);
    f._fe = f.feather || 24; if (f.type === 'terrace') { f._n = Math.max(1, Math.round(f.h / f.step)); f._run = (f._hi - f._lo) / f._n; f._riser = f.riser || 1.2; }
  }
  const ramp = (f, x, z) => {
    const [x0, z0, x1, z1] = f.rect; if (x <= x0 || x >= x1 || z <= z0 || z >= z1) return 0;
    const [fx, fz] = Array.isArray(f._fe) ? f._fe : [f._fe, f._fe], m = sm(x0, x0 + fx, x) * (1 - sm(x1 - fx, x1, x)) * sm(z0, z0 + fz, z) * (1 - sm(z1 - fz, z1, z)); if (m <= 0) return 0;
    const t = Math.min(1, Math.max(0, (x * f._d[0] + z * f._d[1] - f._lo) / (f._hi - f._lo)));
    if (f.type === 'slope') return ((f.base || 0) + f.h * t) * m;
    const fr = t * f._n, q = Math.min(f._n - 1, Math.floor(fr)), r = fr - q, rr = sm(1 - f._riser / f._run, 1, r);
    return f.step * (q + rr) * m;
  };
  const h = (x, z) => {
    if (x <= rx0 || x >= rx1 || z <= rz0 || z >= rz1) return 0;
    let y = 0;
    for (const f of F) {
      if (f.type === 'slope' || f.type === 'terrace') { const v = ramp(f, x, z); y += v; continue; }
      const m = band(x, f.x) * band(z, f.z); if (m <= 0) continue;
      if (f.type === 'band') y += f.h * m;
      else { let w = f.base; for (const [wx, wz, ph, k] of f.waves) w += f.amp * k * Math.sin(x / wx + ph) * Math.cos(z / wz - ph * 0.7); y += Math.max(0, w) * m; }
    }
    return y;
  };
  /* does a box touch any slope? (sampled; used to decide whether a quad needs draping) */
  const overlaps = (x0, z0, x1, z1) => {
    if (!(x1 > rx0 && x0 < rx1 && z1 > rz0 && z0 < rz1)) return false;
    const n = Math.min(12, Math.max(2, Math.ceil(Math.max(x1 - x0, z1 - z0) / 10)));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) if (h(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * j / n) > 0) return true;
    return false;
  };
  /* terrace risers: the step lines (in world space) where retaining walls stand */
  const risers = []; for (const f of F) if (f.type === 'terrace') for (let q = 1; q < f._n; q++) risers.push({ f, at: f._lo + q * f._run, k: q, h: f.step });
  return { rect: spec.rect, step: spec.step || 8, h, risers, inside: (x, z) => x > rx0 && x < rx1 && z > rz0 && z < rz1, overlaps, spec };
};
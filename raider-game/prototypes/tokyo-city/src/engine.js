/* =====================================================================
   CityEngine — shared, city-agnostic 3D map core
   (RNG, geometry builder, land-use raster, materials, lighting presets).
   Nothing in this file knows about Tokyo. 1 world unit = 1 metre.
   ===================================================================== */
'use strict';
const CE = {};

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
    this.tileSize = tileSize || 220; this.tileKey = '0,0'; this.ao = false; this.aoH = 7; this.verts = 0;
  }
  setTile(x, z) { this.tileKey = Math.floor(x / this.tileSize) + ',' + Math.floor(z / this.tileSize); }
  buf(slot) {
    const k = slot + '|' + this.tileKey; let b = this.slots.get(k);
    if (!b) { b = { slot, tile: this.tileKey, p: [], n: [], c: [], e: [] }; this.slots.set(k, b); }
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
    let k = 1; if (this.ao && Math.abs(NY) < 0.5) k = 0.64 + 0.36 * Math.min(1, Math.max(0, Y) / this.aoH); /* baked ground occlusion on walls */
    b.p.push(X, Y, Z); b.n.push(NX, NY, NZ); b.c.push(c[0] * k, c[1] * k, c[2] * k); b.e.push(e[0], e[1], e[2]);
    this.verts++;
  }
  /* quad p0..p3 (any winding: fixed to face normal n) */
  quad(slot, p0, p1, p2, p3, n, c, e) {
    e = e || CE.Z3; const b = this.buf(slot);
    const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2], bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;
    if (cx * n[0] + cy * n[1] + cz * n[2] < 0) { const t = p1; p1 = p3; p3 = t; }
    for (const p of [p0, p1, p2, p0, p2, p3]) this._v(b, p[0], p[1], p[2], n[0], n[1], n[2], c, e);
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
      g.computeBoundingSphere(); g.computeBoundingBox();
      const mat = materials[b.slot]; if (!mat) continue;
      const mesh = new THREE.Mesh(g, mat); mesh.name = b.slot + '@' + b.tile;
      const o = (opts && opts[b.slot]) || {};
      mesh.castShadow = !!o.cast; mesh.receiveShadow = o.receive !== false; mesh.matrixAutoUpdate = false; mesh.updateMatrix();
      out.push(mesh);
    }
    return out;
  }
}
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
CE.patchEm = function (mat) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uNight = CE.night;
    sh.vertexShader = 'attribute vec3 aEm;\nvarying vec3 vEm;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vEm = aEm;');
    sh.fragmentShader = 'uniform float uNight;\nvarying vec3 vEm;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vEm * uNight;');
  };
  mat.customProgramCacheKey = () => 'aEm' + mat.type;
  return mat;
};
CE.makeMaterials = function (theme, envMap) {
  const M = theme.lambert ? THREE.MeshLambertMaterial : THREE.MeshStandardMaterial;
  const mk = (o) => {
    const p = Object.assign({ vertexColors: true }, o);
    if (theme.lambert) { delete p.roughness; delete p.metalness; delete p.envMapIntensity; }
    if (!theme.lambert && p.envMapIntensity != null) p.envMap = envMap || null;
    const m = new M(p); if (theme.flat) m.flatShading = true; return CE.patchEm(m);
  };
  const T = theme.mat;
  return {
    wall: mk({ roughness: T.wallR, metalness: 0, envMapIntensity: T.wallEnv }),
    glass: mk({ roughness: T.glassR, metalness: T.glassM, envMapIntensity: T.glassEnv }),
    metal: mk({ roughness: T.metalR, metalness: T.metalM, envMapIntensity: T.metalEnv }),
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
  geo.dispose(); return rt.texture;
};

/* dispose everything under an object */
CE.disposeTree = function (obj) {
  obj.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { for (const k in m) if (m[k] && m[k].isTexture) m[k].dispose(); m.dispose(); }); }
  });
};

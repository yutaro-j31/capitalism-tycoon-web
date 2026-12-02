/* =====================================================================
   Runtime (city-agnostic): instanced trees, cars, people, trains, boats,
   street-light glow and traffic signals. Traffic keeps to the left, follows
   the car ahead and stops at red. Uses its own RNG, never the economy's.
   ===================================================================== */
'use strict';
CE.Runtime = function (scene, city, opts) {
  const S = city.S, P = city.P, D = S.detail, R = CE.rng(city.stats.lots * 7919 + 17), grp = new THREE.Group(); grp.name = 'runtime'; scene.add(grp);
  const self = { group: grp, t: 0 };
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), SC = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), COL = new THREE.Color();
  const mkMat = (o) => { if (S.lambert) { o = Object.assign({}, o); delete o.roughness; delete o.metalness; } const m = S.lambert ? new THREE.MeshLambertMaterial(Object.assign({ vertexColors: true }, o)) : new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: 0.6, metalness: 0.05 }, o)); if (S.flat) m.flatShading = true; return CE.patchEm(m); };
  const geoFrom = (build) => { const g = new CE.Geo(1e9); build(g); const b = [...g.slots.values()]; const P2 = [], N2 = [], C2 = [], E2 = []; for (const s of b) { P2.push(...s.p); N2.push(...s.n); C2.push(...s.c); E2.push(...s.e); } const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P2, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N2, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C2, 3)); geo.setAttribute('aEm', new THREE.Float32BufferAttribute(E2, 3)); geo.computeBoundingSphere(); return geo; };
  const fromStd = (geo, colr) => { geo = geo.index ? geo.toNonIndexed() : geo; const n = geo.attributes.position.count, c = new Float32Array(n * 3), e = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set(colr || [1, 1, 1], i * 3); geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); geo.setAttribute('aEm', new THREE.BufferAttribute(e, 3)); return geo; };
  const merge = (list) => { const P2 = [], N2 = [], C2 = [], E2 = []; for (const g of list) { P2.push(...g.attributes.position.array); N2.push(...g.attributes.normal.array); C2.push(...g.attributes.color.array); E2.push(...g.attributes.aEm.array); } const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P2, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N2, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C2, 3)); geo.setAttribute('aEm', new THREE.Float32BufferAttribute(E2, 3)); geo.computeBoundingSphere(); return geo; };
  const inst = (geo, mat, n, cast) => { const m = new THREE.InstancedMesh(geo, mat, Math.max(1, n)); m.count = n; m.castShadow = !!cast; m.receiveShadow = true; m.frustumCulled = false; grp.add(m); return m; };
  const set = (m, i, x, y, z, yaw, sx, sy, sz) => { Q.setFromAxisAngle(UP, yaw || 0); V.set(x, y, z); SC.set(sx || 1, sy || sx || 1, sz || sx || 1); M4.compose(V, Q, SC); m.setMatrixAt(i, M4); };

  /* ---------- trees ---------- */
  {
    const kinds = { round: [], cone: [], palm: [] }, tree = city.trees;
    const crownKind = t => t.kind === 'conifer' ? 'cone' : t.kind === 'palm' ? 'palm' : (D.tree === 'stylized' && (CE.hash(t.x.toFixed(1)) % 3 === 0)) ? 'cone' : 'round';
    for (const t of tree) kinds[crownKind(t)].push(t);
    const trunk = fromStd(new THREE.CylinderGeometry(0.16, 0.24, 1, 6).translate(0, 0.5, 0));
    let round;
    if (D.tree === 'model') round = fromStd(new THREE.IcosahedronGeometry(2.2, 2));
    else if (D.tree === 'stylized') round = fromStd(new THREE.IcosahedronGeometry(2.3, 0));
    else { const a = fromStd(new THREE.IcosahedronGeometry(1.9, 1).translate(0, 0, 0)), b = fromStd(new THREE.IcosahedronGeometry(1.5, 1).translate(1.1, -0.3, 0.5)), c = fromStd(new THREE.IcosahedronGeometry(1.4, 1).translate(-0.9, -0.2, -0.6)), d = fromStd(new THREE.IcosahedronGeometry(1.2, 1).translate(0.2, 0.9, -0.2)); round = merge([a, b, c, d]); }
    const cone = fromStd(new THREE.ConeGeometry(1.8, 5.5, D.tree === 'stylized' ? 6 : 9).translate(0, 2.75, 0));
    const palm = fromStd(new THREE.ConeGeometry(2.6, 0.9, 7).translate(0, 0, 0));
    const leafMat = mkMat({ roughness: 0.95 }), trunkMat = mkMat({ roughness: 1 });
    const pal = k => k === 'ginkgo' ? P.ginkgo : k === 'cherry' ? (S.id === 'B' ? CE.C('#9c5a3c') : S.id === 'C' ? CE.C('#ff9eb5') : CE.C('#d9c8bd')) : k === 'conifer' ? CE.mul(CE.pick(R, P.tree), 0.75) : CE.pick(R, P.tree);
    const trunkM = inst(trunk, trunkMat, tree.length, true); let ti = 0;
    for (const k of ['round', 'cone', 'palm']) {
      const L = kinds[k]; if (!L.length) continue; const m = inst(k === 'round' ? round : k === 'cone' ? cone : palm, leafMat, L.length, true);
      L.forEach((t, i) => { const s = t.s, th = k === 'palm' ? 6 * s : k === 'cone' ? 1.6 * s : 3.2 * s, yaw = R() * 6.28;
        if (k === 'round') set(m, i, t.x, t.y + th + 1.6 * s, t.z, yaw, s, s * (0.9 + R() * 0.25), s); else if (k === 'cone') set(m, i, t.x, t.y + th, t.z, yaw, s, s, s); else set(m, i, t.x, t.y + th, t.z, yaw, s, s, s);
        COL.setRGB(...CE.vary(pal(t.kind), R, 0.08)); m.setColorAt(i, COL);
        set(trunkM, ti, t.x, t.y, t.z, 0, s * 1.6, th + (k === 'round' ? 1.4 * s : 0.3), s * 1.6); COL.setRGB(...P.trunk); trunkM.setColorAt(ti, COL); ti++; });
      m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    trunkM.count = ti; trunkM.instanceMatrix.needsUpdate = true; if (trunkM.instanceColor) trunkM.instanceColor.needsUpdate = true;
  }

  /* ---------- vehicles ---------- */
  const glassC = [0.06, 0.07, 0.08], tyre = [0.05, 0.05, 0.055], head = CE.mul(CE.C('#fff4dc'), 2.2), tail = CE.mul(CE.C('#ff2a1a'), 1.6), W = [1, 1, 1];
  const carGeo = {
    sedan: geoFrom(g => { g.box('m', -0.87, 0.28, -2.3, 0.87, 0.85, 2.3, W); g.box('m', -0.8, 0.85, -1.25, 0.8, 1.42, 0.95, glassC); g.box('m', -0.78, 1.42, -1.15, 0.78, 1.46, 0.85, W); for (const [x, z] of [[-0.8, -1.45], [0.8, -1.45], [-0.8, 1.45], [0.8, 1.45]]) g.box('m', x - 0.12, 0, z - 0.34, x + 0.12, 0.62, z + 0.34, tyre); g.box('m', -0.7, 0.55, 2.29, -0.35, 0.72, 2.32, [1, 1, 0.9], head); g.box('m', 0.35, 0.55, 2.29, 0.7, 0.72, 2.32, [1, 1, 0.9], head); g.box('m', -0.75, 0.6, -2.32, -0.4, 0.75, -2.29, [0.6, 0.05, 0.05], tail); g.box('m', 0.4, 0.6, -2.32, 0.75, 0.75, -2.29, [0.6, 0.05, 0.05], tail); }),
    kei: geoFrom(g => { g.box('m', -0.74, 0.25, -1.7, 0.74, 0.9, 1.7, W); g.box('m', -0.72, 0.9, -1.4, 0.72, 1.62, 1.2, glassC); g.box('m', -0.72, 1.62, -1.4, 0.72, 1.68, 1.2, W); for (const [x, z] of [[-0.68, -1.1], [0.68, -1.1], [-0.68, 1.1], [0.68, 1.1]]) g.box('m', x - 0.1, 0, z - 0.28, x + 0.1, 0.52, z + 0.28, tyre); g.box('m', -0.6, 0.55, 1.69, -0.3, 0.72, 1.72, [1, 1, 0.9], head); g.box('m', 0.3, 0.55, 1.69, 0.6, 0.72, 1.72, [1, 1, 0.9], head); g.box('m', -0.65, 0.55, -1.72, -0.4, 0.75, -1.69, [0.6, 0.05, 0.05], tail); g.box('m', 0.4, 0.55, -1.72, 0.65, 0.75, -1.69, [0.6, 0.05, 0.05], tail); }),
    taxi: geoFrom(g => { g.box('m', -0.85, 0.28, -2.35, 0.85, 0.85, 2.35, W); g.box('m', -0.78, 0.85, -1.2, 0.78, 1.42, 0.9, glassC); g.box('m', -0.78, 1.42, -1.1, 0.78, 1.46, 0.8, W); g.box('m', -0.3, 1.46, -0.3, 0.3, 1.7, 0.1, [1, 0.95, 0.85], CE.mul(CE.C('#ffe8b0'), 1.2)); for (const [x, z] of [[-0.8, -1.45], [0.8, -1.45], [-0.8, 1.45], [0.8, 1.45]]) g.box('m', x - 0.12, 0, z - 0.34, x + 0.12, 0.62, z + 0.34, tyre); g.box('m', -0.7, 0.55, 2.34, -0.35, 0.72, 2.37, [1, 1, 0.9], head); g.box('m', 0.35, 0.55, 2.34, 0.7, 0.72, 2.37, [1, 1, 0.9], head); }),
    bus: geoFrom(g => { g.box('m', -1.25, 0.35, -5.5, 1.25, 3.0, 5.5, W); g.box('m', -1.27, 1.35, -4.6, 1.27, 2.5, 5.2, glassC); g.box('m', -1.27, 0.4, 5.3, 1.27, 2.6, 5.52, glassC); g.box('m', -0.9, 3.0, -3, 0.9, 3.35, 1, [0.8, 0.8, 0.8]); g.box('m', -1.26, 0.45, -5.5, 1.26, 0.9, 5.5, CE.C('#2f7d4f')); for (const z of [-3.8, 3.4]) for (const x of [-1.15, 1.15]) g.box('m', x - 0.15, 0, z - 0.5, x + 0.15, 0.9, z + 0.5, tyre); g.box('m', -1.0, 0.6, 5.5, -0.6, 0.85, 5.55, [1, 1, 0.9], head); g.box('m', 0.6, 0.6, 5.5, 1.0, 0.85, 5.55, [1, 1, 0.9], head); }),
    truck: geoFrom(g => { g.box('m', -1.1, 0.4, 1.6, 1.1, 2.6, 3.4, W); g.box('m', -1.0, 1.5, 3.39, 1.0, 2.4, 3.42, glassC); g.box('m', -1.15, 0.6, -3.5, 1.15, 3.2, 1.45, [0.9, 0.9, 0.88]); for (const z of [-2.6, 2.6]) for (const x of [-1.0, 1.0]) g.box('m', x - 0.15, 0, z - 0.45, x + 0.15, 0.85, z + 0.45, tyre); g.box('m', -0.9, 0.7, 3.4, -0.6, 0.95, 3.44, [1, 1, 0.9], head); g.box('m', 0.6, 0.7, 3.4, 0.9, 0.95, 3.44, [1, 1, 0.9], head); }),
  };
  const carMat = mkMat({ roughness: S.id === 'B' ? 0.35 : 0.7, metalness: S.id === 'B' ? 0.3 : 0.05 });
  if (S.id === 'B' && opts.envMap) { carMat.envMap = opts.envMap; carMat.envMapIntensity = 0.8; }
  const carColor = (type) => type === 'taxi' ? (R() < 0.5 ? P.taxi : CE.C(S.id === 'A' ? '#dcdad3' : S.id === 'C' ? '#3d8bfd' : '#1b1d22')) : type === 'bus' ? P.bus : type === 'truck' ? CE.vary(CE.C('#eeeeea'), R, 0.05) : CE.vary(CE.pick(R, P.car), R, 0.05);
  /* moving cars on lanes */
  const cars = [], lanes = city.lanes;
  for (const L of lanes) {
    const spacing = L.cls === 'arterial' ? 32 : L.cls === 'general' ? 44 : L.cls === 'express' ? 38 : 80, n = Math.floor(L.len / spacing * D.cars * (0.6 + R() * 0.6));
    L.cars = [];
    for (let i = 0; i < n; i++) { const r = R(), type = L.cls === 'express' ? (r < 0.25 ? 'truck' : r < 0.4 ? 'bus' : 'sedan') : L.cls === 'arterial' ? (r < 0.28 ? 'taxi' : r < 0.36 ? 'bus' : r < 0.46 ? 'truck' : r < 0.6 ? 'kei' : 'sedan') : (r < 0.3 ? 'kei' : r < 0.45 ? 'taxi' : r < 0.52 ? 'truck' : 'sedan'); const c = { L, s: (i + R() * 0.5) / n * L.len, v: 0, vmax: (L.cls === 'express' ? 17 : L.cls === 'arterial' ? 12 : 9) * (0.85 + R() * 0.3), type, len: type === 'bus' ? 12 : type === 'truck' ? 8 : 5.5 }; cars.push(c); L.cars.push(c); }
  }
  const byType = {}; for (const k in carGeo) byType[k] = [];
  for (const c of cars) byType[c.type].push(c);
  for (const p of city.cars) { const c = { parked: true, x: p.x, y: p.y, z: p.z, yaw: p.yaw, type: p.type }; byType[c.type].push(c); }
  self.carMeshes = {};
  for (const k in byType) {
    const L = byType[k]; if (!L.length) continue; const m = inst(carGeo[k], carMat, L.length, false); self.carMeshes[k] = m;
    L.forEach((c, i) => { c.m = m; c.i = i; COL.setRGB(...carColor(k)); m.setColorAt(i, COL); if (c.parked) set(m, i, c.x, c.y, c.z, c.yaw); });
    if (m.instanceColor) m.instanceColor.needsUpdate = true; m.instanceMatrix.needsUpdate = true;
  }
  /* ---------- signals ---------- */
  const phase = (i, axis, t) => { const u = ((t + i.off) % 30 + 30) % 30; if (axis === 'v') return u < 13 ? 0 : u < 15 ? 1 : 2; return u < 15 ? 2 : u < 28 ? 0 : 1; };
  self.phase = phase;
  const sig = city.signals;
  const lampM = inst(new THREE.BoxGeometry(0.34, 0.34, 0.08), new THREE.MeshBasicMaterial({ color: 0xffffff }), sig.length, false);
  sig.forEach((s, i) => set(lampM, i, s.p[0], s.p[1], s.p[2], s.axis === 'v' ? 0 : Math.PI / 2));
  lampM.instanceMatrix.needsUpdate = true;
  const LAMP = [CE.mul(CE.C('#18c7a6'), 1.5), CE.mul(CE.C('#ffb21a'), 1.4), CE.mul(CE.C('#ff2d1d'), 1.4)], OFF = CE.C('#2a2d31');
  let lastSig = -1;
  const updSignals = t => { const q = Math.floor(t * 4); if (q === lastSig) return; lastSig = q; sig.forEach((s, i) => { const ph = phase(s.i, s.axis, t); COL.setRGB(...(ph === s.k ? LAMP[s.k] : OFF)); lampM.setColorAt(i, COL); }); if (lampM.instanceColor) lampM.instanceColor.needsUpdate = true; };

  /* ---------- people on sidewalks ---------- */
  const walkers = [];
  for (const r of city.roads) {
    if (!r.walkIvals || r.sw < 2) continue; const busy = r.cls === 'arterial' ? 1 : r.cls === 'general' ? 0.7 : 0.35;
    for (const [s0, s1] of r.walkIvals) {
      const lo = Math.max(s0, (r.axis === 'v' ? city.raster.z0 : city.raster.x0) + 10), hi = Math.min(s1, (r.axis === 'v' ? city.raster.z0 + city.raster.H : city.raster.x0 + city.raster.W) - 10); if (hi - lo < 8) continue;
      const n = Math.floor((hi - lo) / 14 * busy * D.people);
      for (let i = 0; i < n; i++) { const sg = R() < 0.5 ? -1 : 1; walkers.push({ r, lo, hi, off: sg * (r.half + 0.6 + R() * (r.sw - 1.2)), s: lo + R() * (hi - lo), v: (R() < 0.5 ? -1 : 1) * (1.0 + R() * 0.5) }); }
    }
  }
  /* a crowd on the scramble crossing */
  for (const i of city.inter) if (i.scramble) for (let k = 0; k < 90 * D.people; k++) { const a = R() * 6.28, rr = Math.sqrt(R()) * Math.min(i.v.half, i.h.half) * 0.9; walkers.push({ cross: i, x: i.x + Math.cos(a) * rr, z: i.z + Math.sin(a) * rr, dir: R() < 0.5 ? 1 : -1, ang: R() < 0.5 ? Math.PI / 4 : -Math.PI / 4, v: 1.2 + R() * 0.4, d0: (R() - 0.5) * 2 }); }
  const bodyG = fromStd(new THREE.CylinderGeometry(0.2, 0.17, 1.42, 6).translate(0, 0.71, 0)), headG = fromStd(new THREE.SphereGeometry(0.13, 6, 4).translate(0, 1.56, 0), CE.C('#e8c9a8'));
  const pMat = mkMat({ roughness: 0.9 }), bodyM = inst(bodyG, pMat, walkers.length, false), headM = inst(headG, pMat, walkers.length, false);
  walkers.forEach((w, i) => { COL.setRGB(...CE.pick(R, P.people)); bodyM.setColorAt(i, COL); COL.setRGB(1, 1, 1); headM.setColorAt(i, COL); });
  if (bodyM.instanceColor) bodyM.instanceColor.needsUpdate = true; if (headM.instanceColor) headM.instanceColor.needsUpdate = true;

  /* ---------- trains ---------- */
  const trains = [];
  const tcar = (band) => geoFrom(g => { g.box('m', -1.45, 0.9, -9.8, 1.45, 3.75, 9.8, W); g.box('m', -1.47, 1.0, -9.8, 1.47, 1.35, 9.8, band); g.box('m', -1.47, 1.9, -9.2, 1.47, 2.85, 9.2, glassC); for (const z of [-6, -2, 2, 6]) g.box('m', -1.48, 1.0, z - 0.65, 1.48, 3.3, z + 0.65, CE.mul(band, 0.8)); g.box('m', -1.2, 3.75, -6, 1.2, 4.15, -2.5, [0.7, 0.7, 0.7]); g.box('m', -1.2, 3.75, 2.5, 1.2, 4.15, 6, [0.7, 0.7, 0.7]); g.box('m', -1.3, 0.4, -9.6, 1.3, 0.95, 9.6, [0.2, 0.2, 0.22]); g.box('m', -1.0, 1.4, 9.79, 1.0, 1.7, 9.82, [1, 1, 1], head); });
  const tMat = mkMat({ roughness: 0.35, metalness: 0.4 }); if (S.id === 'B' && opts.envMap) { tMat.envMap = opts.envMap; tMat.envMapIntensity = 0.7; }
  for (const rl of city.rails || []) {
    const geo = tcar(P[rl.band] || P.trainBand), nc = 10, m = inst(geo, tMat, nc * 2, false);
    for (let k = 0; k < 2; k++) { trains.push({ m, base: k * nc, nc, x: rl.x + (k ? -3.2 : 3.2), y: rl.deck + 0.42, dir: k ? -1 : 1, s: R() * 1600, v: 14 + R() * 3 }); for (let j = 0; j < nc; j++) { COL.setRGB(...P.train); m.setColorAt(k * nc + j, COL); } }
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }
  /* ---------- boats: yakatabune on the river, a ferry on the bay ---------- */
  const boats = [];
  const yakata = geoFrom(g => { g.box('m', -2.1, -0.2, -8, 2.1, 1.0, 8, [0.32, 0.22, 0.16]); g.box('m', -1.9, 1.0, -6.5, 1.9, 2.8, 6.5, [0.85, 0.8, 0.7], CE.mul(CE.C('#ffcf8a'), 0.9)); g.gable('m', -2.2, -7, 2.2, 7, 2.8, 0.9, false, [0.3, 0.3, 0.32]); for (let z = -6; z <= 6; z += 3) g.box('m', 2.0, 2.2, z - 0.25, 2.3, 2.6, z + 0.25, [0.9, 0.2, 0.15], CE.mul(CE.C('#ff5a30'), 1.5)); });
  const ferry = geoFrom(g => { g.box('m', -4, -0.4, -16, 4, 2.2, 16, [0.95, 0.95, 0.95]); g.box('m', -3.4, 2.2, -10, 3.4, 5, 9, [0.92, 0.94, 0.96]); g.box('m', -3.45, 3, -9, 3.45, 4.4, 8, glassC, CE.mul(CE.C('#ffe1a8'), 0.8)); g.box('m', -1, 5, -2, 1, 7, 1, [0.2, 0.4, 0.7]); });
  const bMat = mkMat({ roughness: 0.6 });
  const yb = inst(yakata, bMat, 3, true), fb = inst(ferry, bMat, 2, true); COL.setRGB(1, 1, 1); for (let i = 0; i < 3; i++) yb.setColorAt(i, COL); for (let i = 0; i < 2; i++) fb.setColorAt(i, COL);
  for (let i = 0; i < 3; i++) boats.push({ m: yb, i, river: true, x: -400 + i * 230 + R() * 60, v: (i % 2 ? -1 : 1) * (2 + R()) });
  for (let i = 0; i < 2; i++) boats.push({ m: fb, i, bay: true, z: -250 + i * 300, v: (i ? -1 : 1) * 5 });

  /* ---------- street-light glow (night) ---------- */
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const cx = cv.getContext('2d'); const gr = cx.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,230,180,1)'); gr.addColorStop(0.25, 'rgba(255,210,150,.55)'); gr.addColorStop(1, 'rgba(255,200,140,0)'); cx.fillStyle = gr; cx.fillRect(0, 0, 64, 64);
  const lamps = city.lamps, lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lamps.flat(), 3));
  const glowMat = new THREE.PointsMaterial({ size: 26, sizeAttenuation: false, map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
  const glow = new THREE.Points(lg, glowMat); glow.frustumCulled = false; grp.add(glow);
  self.setNight = (k, zoom) => { glowMat.opacity = k; glow.visible = k > 0.01; glowMat.size = CE.clamp(18 * zoom, 6, 46); };

  /* ---------- update ---------- */
  const laneXZ = (L, s) => {
    if (L.poly) { const pts = L.poly, cum = L.cum; let i = 1; while (i < cum.length - 1 && cum[i] < s) i++; const t = (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1), a = pts[i - 1], b = pts[i]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, Math.atan2(b[0] - a[0], b[2] - a[2])]; }
    const c = L.dir > 0 ? L.a + s : L.b - s; return L.axis === 'v' ? [L.at, L.y, c, L.dir > 0 ? 0 : Math.PI] : [c, L.y, L.at, L.dir > 0 ? Math.PI / 2 : -Math.PI / 2];
  };
  self.animate = true;
  self.update = function (dt, zoom) {
    if (!self.animate) dt = 0;
    dt = Math.min(dt, 0.1); self.t += dt; const t = self.t;
    updSignals(t);
    for (const L of lanes) {
      if (!L.cars || !L.cars.length) continue;
      L.cars.sort((a, b) => b.s - a.s);
      for (let k = 0; k < L.cars.length; k++) {
        const c = L.cars[k]; let lim = 1e9;
        if (k > 0) lim = L.cars[k - 1].s - L.cars[k - 1].len - 2.5; else if (L.cars.length > 1) { const last = L.cars[L.cars.length - 1]; lim = last.s + L.len - last.len - 2.5; }
        for (const st of L.stops) { const d = st.s - c.s; if (d < -1) continue; if (d > 45) break; const ph = phase(st.i, L.axis, t); if (ph === 2 || (ph === 1 && d > 6)) { lim = Math.min(lim, st.s - 0.5); } break; }
        const want = Math.min(c.vmax, Math.max(0, (lim - c.s) * 0.9));
        c.v += CE.clamp(want - c.v, -9 * dt, 3.5 * dt); if (c.v < 0) c.v = 0;
        c.s += c.v * dt; if (c.s > L.len) c.s -= L.len;
        const p = laneXZ(L, c.s); set(c.m, c.i, p[0], p[1], p[2], p[3]);
      }
    }
    for (const k in self.carMeshes) self.carMeshes[k].instanceMatrix.needsUpdate = true;
    walkers.forEach((w, i) => {
      let x, z, yaw;
      if (w.cross) { const ph = phase(w.cross, 'v', t + 0), go = ((t + w.cross.off) % 30 + 30) % 30; const k = (go % 30) / 30; const L = Math.min(w.cross.v.half, w.cross.h.half) * 2.2; const along = ((k * 30 * w.v * w.dir) % L + L) % L - L / 2; x = w.cross.x + Math.cos(w.ang) * along + Math.sin(w.ang) * w.d0; z = w.cross.z + Math.sin(w.ang) * along - Math.cos(w.ang) * w.d0; yaw = w.dir > 0 ? Math.PI / 2 - w.ang : -Math.PI / 2 - w.ang; }
      else { w.s += w.v * dt; if (w.s > w.hi) w.s = w.lo; if (w.s < w.lo) w.s = w.hi; x = w.r.axis === 'v' ? w.r.at + w.off : w.s; z = w.r.axis === 'v' ? w.s : w.r.at + w.off; yaw = w.r.axis === 'v' ? (w.v > 0 ? 0 : Math.PI) : (w.v > 0 ? Math.PI / 2 : -Math.PI / 2); }
      const y = w.cross ? 0.06 : 0.16; set(bodyM, i, x, y, z, yaw); set(headM, i, x, y, z, yaw);
    });
    bodyM.instanceMatrix.needsUpdate = true; headM.instanceMatrix.needsUpdate = true;
    for (const tr of trains) { tr.s = (tr.s + tr.v * dt) % 1700; for (let j = 0; j < tr.nc; j++) { const z = tr.dir > 0 ? -850 + tr.s - j * 20.2 : 850 - tr.s + j * 20.2; set(tr.m, tr.base + j, tr.x, tr.y, z, tr.dir > 0 ? 0 : Math.PI); } tr.m.instanceMatrix.needsUpdate = true; }
    for (const b of boats) {
      if (b.river) { b.x += b.v * dt; if (b.x > 260) b.x = -460; if (b.x < -460) b.x = 260; const z = city.riverZ(b.x) + (b.v > 0 ? 5 : -5), z2 = city.riverZ(b.x + 1) + (b.v > 0 ? 5 : -5); set(b.m, b.i, b.x, -1.6, z, Math.atan2(b.v > 0 ? 1 : -1, (z2 - z) * (b.v > 0 ? 1 : -1))); }
      else { b.z += b.v * dt; if (b.z > 340) b.z = -340; if (b.z < -340) b.z = 340; set(b.m, b.i, 380, -1.6, b.z, b.v > 0 ? 0 : Math.PI); }
      b.m.instanceMatrix.needsUpdate = true;
    }
  };
  self.counts = { cars: cars.length, parked: city.cars.length, people: walkers.length, trees: city.trees.length, lamps: lamps.length, signals: sig.length };
  self.update(0.016, 1);
  self.dispose = () => { scene.remove(grp); CE.disposeTree(grp); };
  return self;
};

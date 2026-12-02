/* =====================================================================
   Runtime (city-agnostic): instanced trees, cars, people, trains, boats,
   street-light glow and traffic signals. Traffic keeps to the left, follows
   the car ahead and stops at red. Uses its own RNG, never the economy's.
   LOD: trees have 3 geometries, cars a far box, people hide when far.
   Everything is culled on the CPU against the view, so instance counts
   follow what is on screen.
   ===================================================================== */
'use strict';
CE.Runtime = function (scene, city, opts) {
  const S = city.S, P = city.P, D = S.detail, R = CE.rng(city.stats.lots * 7919 + 17), grp = new THREE.Group(); grp.name = 'runtime'; scene.add(grp);
  const self = { group: grp, t: 0, lod: 1 };
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), SC = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), COL = new THREE.Color();
  const mkMat = (o) => { if (S.lambert) { o = Object.assign({}, o); delete o.roughness; delete o.metalness; } const m = S.lambert ? new THREE.MeshLambertMaterial(Object.assign({ vertexColors: true }, o)) : new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: 0.6, metalness: 0.05 }, o)); if (S.flat) m.flatShading = true; return CE.patchEm(m); };
  const geoFrom = (build) => { const g = new CE.Geo(1e9); build(g); const b = [...g.slots.values()]; const P2 = [], N2 = [], C2 = [], E2 = []; for (const s of b) { P2.push(...s.p); N2.push(...s.n); C2.push(...s.c); E2.push(...s.e); } const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P2, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N2, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C2, 3)); geo.setAttribute('aEm', new THREE.Float32BufferAttribute(E2, 3)); geo.computeBoundingSphere(); return geo; };
  const fromStd = (geo, colr) => { geo = geo.index ? geo.toNonIndexed() : geo; const n = geo.attributes.position.count, c = new Float32Array(n * 3), e = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set(colr || [1, 1, 1], i * 3); geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); geo.setAttribute('aEm', new THREE.BufferAttribute(e, 3)); if (geo.attributes.uv) geo.deleteAttribute('uv'); return geo; };
  const merge = (list) => { const P2 = [], N2 = [], C2 = [], E2 = []; for (const g of list) { P2.push(...g.attributes.position.array); N2.push(...g.attributes.normal.array); C2.push(...g.attributes.color.array); E2.push(...g.attributes.aEm.array); } const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P2, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N2, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C2, 3)); geo.setAttribute('aEm', new THREE.Float32BufferAttribute(E2, 3)); geo.computeBoundingSphere(); return geo; };
  const inst = (geo, mat, n, cast) => { const m = new THREE.InstancedMesh(geo, mat, Math.max(1, n)); m.count = 0; m.castShadow = !!cast; m.receiveShadow = true; m.frustumCulled = false; grp.add(m); return m; };
  const compose = (x, y, z, yaw, sx, sy, sz) => { Q.setFromAxisAngle(UP, yaw || 0); V.set(x, y, z); SC.set(sx || 1, sy || sx || 1, sz || sx || 1); M4.compose(V, Q, SC); return M4; };
  /* view test: the app passes the camera's projection * view matrix */
  let PV = null; const vis = (x, y, z, m) => { if (!PV) return true; const e = PV; const w = e[3] * x + e[7] * y + e[11] * z + e[15]; const cx = (e[0] * x + e[4] * y + e[8] * z + e[12]) / w, cy = (e[1] * x + e[5] * y + e[9] * z + e[13]) / w; const k = 1 + (m || 0.08); return cx > -k && cx < k && cy > -k && cy < k; };

  const Hh = city.H || (() => 0);
  /* ---------- trees: 3 LOD geometries per crown kind, culled ---------- */
  /* crown shapes: three round variants (dome, wide flat keyaki, clustered) chosen per tree from its position, plus cones and palms */
  let tree = city.trees; const kindOf = t => { if (t.kind === 'conifer') return 'cone'; if (t.kind === 'palm') return 'palm'; const h = CE.hash(t.x.toFixed(1) + t.z.toFixed(1)); if (D.tree === 'stylized') return h % 3 === 0 ? 'cone' : 'round'; if (t.kind === 'zelkova') return 'round2'; if (t.kind === 'willow') return 'round3'; return ['round', 'round2', 'round3', 'round'][h % 4]; };
  const crown = {
    round: [D.tree === 'model' ? fromStd(new THREE.IcosahedronGeometry(2.2, 2)) : D.tree === 'stylized' ? fromStd(new THREE.IcosahedronGeometry(2.3, 0)) : merge([fromStd(new THREE.IcosahedronGeometry(1.9, 1)), fromStd(new THREE.IcosahedronGeometry(1.5, 0).translate(1.1, -0.3, 0.5)), fromStd(new THREE.IcosahedronGeometry(1.4, 0).translate(-0.9, -0.2, -0.6)), fromStd(new THREE.IcosahedronGeometry(1.2, 0).translate(0.2, 0.9, -0.2))]),
      D.tree === 'natural' ? merge([fromStd(new THREE.IcosahedronGeometry(1.95, 0)), fromStd(new THREE.IcosahedronGeometry(1.5, 0).translate(0.9, -0.2, 0.4))]) : fromStd(new THREE.IcosahedronGeometry(2.2, D.tree === 'model' ? 1 : 0)),
      fromStd(new THREE.OctahedronGeometry(2.2, 0))],
    round2: [merge([fromStd(new THREE.IcosahedronGeometry(2.2, 1).scale(1.35, 0.62, 1.25)), fromStd(new THREE.IcosahedronGeometry(1.3, 0).translate(1.2, 0.5, -0.4)), fromStd(new THREE.IcosahedronGeometry(1.2, 0).translate(-1.1, 0.4, 0.7))]),
      merge([fromStd(new THREE.IcosahedronGeometry(2.2, 0).scale(1.35, 0.62, 1.25)), fromStd(new THREE.IcosahedronGeometry(1.2, 0).translate(1.1, 0.5, -0.4))]), fromStd(new THREE.OctahedronGeometry(2.2, 0).scale(1.35, 0.65, 1.25))],
    round3: [merge([[0, 0.3, 0, 1.25], [1.1, -0.2, 0.5, 1.0], [-0.9, -0.1, -0.7, 1.05], [0.3, 1.0, -0.5, 0.95], [-0.6, 0.6, 0.9, 0.9], [0.9, 0.5, -1.0, 0.85]].map(([x, y, z, r]) => fromStd(new THREE.IcosahedronGeometry(r, 0).translate(x, y, z)))),
      merge([[0, 0.3, 0, 1.4], [1.0, -0.1, 0.4, 1.1], [-0.8, 0.2, -0.6, 1.1]].map(([x, y, z, r]) => fromStd(new THREE.IcosahedronGeometry(r, 0).translate(x, y, z)))), fromStd(new THREE.OctahedronGeometry(2.0, 0).scale(1, 1.1, 1))],
    cone: [fromStd(new THREE.ConeGeometry(1.8, 5.5, D.tree === 'stylized' ? 6 : 9).translate(0, 2.75, 0)), fromStd(new THREE.ConeGeometry(1.8, 5.5, 6).translate(0, 2.75, 0)), fromStd(new THREE.ConeGeometry(1.9, 5.5, 4).translate(0, 2.75, 0))],
    palm: [fromStd(new THREE.ConeGeometry(2.6, 0.9, 7)), fromStd(new THREE.ConeGeometry(2.6, 0.9, 5)), fromStd(new THREE.ConeGeometry(2.6, 0.9, 4))],
  };
  const trunkG = [fromStd(new THREE.CylinderGeometry(0.16, 0.24, 1, 6).translate(0, 0.5, 0)), fromStd(new THREE.CylinderGeometry(0.16, 0.24, 1, 4).translate(0, 0.5, 0))];
  const leafMat = mkMat({ roughness: 0.95 }), trunkMat = mkMat({ roughness: 1 });
  /* species: ginkgo (yellow), cherry, pine, zelkova (keyaki: wide), willow (銀座の柳: tall, drooping, light green), palm */
  const pal = (k, tr) => k === 'ginkgo' ? P.ginkgo : k === 'cherry' ? (S.id === 'B' ? CE.C('#b07d78') : S.id === 'C' ? CE.C('#ff9eb5') : CE.C('#d9c8bd')) : k === 'conifer' || k === 'pine' ? CE.mul(CE.pick(tr, P.tree), 0.72) : k === 'willow' ? CE.mix(CE.pick(tr, P.tree), CE.C('#b8c96a'), 0.45) : k === 'zelkova' ? CE.mul(CE.pick(tr, P.tree), 1.08) : CE.pick(tr, P.tree);
  let TK, treeM = {}, trunkM = [];
  const buildTrees = () => {
    const tr = CE.rng(tree.length * 31 + 7); TK = { round: [], round2: [], round3: [], cone: [], palm: [] };
    for (const t of tree) { const k = kindOf(t), s = t.s, th = k === 'palm' ? 6 * s : k === 'cone' ? 1.6 * s : 3.2 * s, yaw = tr() * 6.28, pine = t.kind === 'pine', wil = t.kind === 'willow', zel = t.kind === 'zelkova';
      const sx = s * (pine ? 1.25 : zel ? 1.3 : wil ? 0.8 : 1), sy = s * (pine ? 0.5 : wil ? 1.35 : zel ? 0.85 : 0.9 + tr() * 0.25);
      const m = (k.startsWith('round') ? compose(t.x, t.y + th + 1.6 * s - (wil ? 0.6 * s : 0), t.z, yaw, sx, sy, sx) : compose(t.x, t.y + th, t.z, yaw, s, s, s)).clone();
      const tm = compose(t.x, t.y, t.z, 0, s * 1.6, th + (k.startsWith('round') ? 1.4 * s : 0.3), s * 1.6).clone();
      TK[k].push({ x: t.x, y: t.y + th, z: t.z, m, tm, c: CE.mix(CE.vary(pal(t.kind, tr), tr, 0.12), CE.pick(tr, P.tree), t.kind === 'park' || t.kind === 'street' ? tr() * 0.35 : 0) }); }
    for (const k in treeM) treeM[k].forEach(m => { grp.remove(m); m.dispose(); }); trunkM.forEach(m => { grp.remove(m); m.dispose(); });
    treeM = {}; for (const k in TK) treeM[k] = crown[k].map(g => inst(g, leafMat, TK[k].length, true));
    trunkM = trunkG.map(g => inst(g, trunkMat, tree.length, true));
  };
  buildTrees();
  const fillTrees = () => {
    const L = self.lod, tl = L === 0 ? 0 : 1; let nt = 0;
    for (const k in TK) { treeM[k].forEach((m, i) => { m.visible = i === L; }); const m = treeM[k][L]; let n = 0;
      for (const t of TK[k]) { if (!vis(t.x, t.y, t.z, 0.1)) continue; m.setMatrixAt(n, t.m); COL.setRGB(t.c[0], t.c[1], t.c[2]); m.setColorAt(n, COL); n++; if (L < 2) { trunkM[tl].setMatrixAt(nt, t.tm); COL.setRGB(...P.trunk); trunkM[tl].setColorAt(nt, COL); nt++; } }
      m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    trunkM.forEach((m, i) => { m.visible = L < 2 && i === tl; }); trunkM[tl].count = nt; trunkM[tl].instanceMatrix.needsUpdate = true; if (trunkM[tl].instanceColor) trunkM[tl].instanceColor.needsUpdate = true;
  };

  /* ---------- vehicles: near geometry + far box ---------- */
  const glassC = [0.06, 0.07, 0.08], tyre = [0.05, 0.05, 0.055], head = CE.mul(CE.C('#fff4dc'), 2.2), tail = CE.mul(CE.C('#ff2a1a'), 1.6), W = [1, 1, 1];
  const carGeo = {
    sedan: geoFrom(g => { g.box('m', -0.87, 0.28, -2.3, 0.87, 0.85, 2.3, W); g.box('m', -0.8, 0.85, -1.25, 0.8, 1.42, 0.95, glassC); g.box('m', -0.78, 1.42, -1.15, 0.78, 1.46, 0.85, W); for (const [x, z] of [[-0.8, -1.45], [0.8, -1.45], [-0.8, 1.45], [0.8, 1.45]]) g.box('m', x - 0.12, 0, z - 0.34, x + 0.12, 0.62, z + 0.34, tyre); g.box('m', -0.7, 0.55, 2.29, -0.35, 0.72, 2.32, [1, 1, 0.9], head); g.box('m', 0.35, 0.55, 2.29, 0.7, 0.72, 2.32, [1, 1, 0.9], head); g.box('m', -0.75, 0.6, -2.32, -0.4, 0.75, -2.29, [0.6, 0.05, 0.05], tail); g.box('m', 0.4, 0.6, -2.32, 0.75, 0.75, -2.29, [0.6, 0.05, 0.05], tail); }),
    kei: geoFrom(g => { g.box('m', -0.74, 0.25, -1.7, 0.74, 0.9, 1.7, W); g.box('m', -0.72, 0.9, -1.4, 0.72, 1.62, 1.2, glassC); g.box('m', -0.72, 1.62, -1.4, 0.72, 1.68, 1.2, W); for (const [x, z] of [[-0.68, -1.1], [0.68, -1.1], [-0.68, 1.1], [0.68, 1.1]]) g.box('m', x - 0.1, 0, z - 0.28, x + 0.1, 0.52, z + 0.28, tyre); g.box('m', -0.6, 0.55, 1.69, -0.3, 0.72, 1.72, [1, 1, 0.9], head); g.box('m', 0.3, 0.55, 1.69, 0.6, 0.72, 1.72, [1, 1, 0.9], head); g.box('m', -0.65, 0.55, -1.72, -0.4, 0.75, -1.69, [0.6, 0.05, 0.05], tail); g.box('m', 0.4, 0.55, -1.72, 0.65, 0.75, -1.69, [0.6, 0.05, 0.05], tail); }),
    taxi: geoFrom(g => { g.box('m', -0.85, 0.28, -2.35, 0.85, 0.85, 2.35, W); g.box('m', -0.78, 0.85, -1.2, 0.78, 1.42, 0.9, glassC); g.box('m', -0.78, 1.42, -1.1, 0.78, 1.46, 0.8, W); g.box('m', -0.3, 1.46, -0.3, 0.3, 1.7, 0.1, [1, 0.95, 0.85], CE.mul(CE.C('#ffe8b0'), 1.2)); for (const [x, z] of [[-0.8, -1.45], [0.8, -1.45], [-0.8, 1.45], [0.8, 1.45]]) g.box('m', x - 0.12, 0, z - 0.34, x + 0.12, 0.62, z + 0.34, tyre); g.box('m', -0.7, 0.55, 2.34, -0.35, 0.72, 2.37, [1, 1, 0.9], head); g.box('m', 0.35, 0.55, 2.34, 0.7, 0.72, 2.37, [1, 1, 0.9], head); }),
    bus: geoFrom(g => { g.box('m', -1.25, 0.35, -5.5, 1.25, 3.0, 5.5, W); g.box('m', -1.27, 1.35, -4.6, 1.27, 2.5, 5.2, glassC); g.box('m', -1.27, 0.4, 5.3, 1.27, 2.6, 5.52, glassC); g.box('m', -0.9, 3.0, -3, 0.9, 3.35, 1, [0.8, 0.8, 0.8]); g.box('m', -1.26, 0.45, -5.5, 1.26, 0.9, 5.5, CE.C('#2f7d4f')); for (const z of [-3.8, 3.4]) for (const x of [-1.15, 1.15]) g.box('m', x - 0.15, 0, z - 0.5, x + 0.15, 0.9, z + 0.5, tyre); g.box('m', -1.0, 0.6, 5.5, -0.6, 0.85, 5.55, [1, 1, 0.9], head); g.box('m', 0.6, 0.6, 5.5, 1.0, 0.85, 5.55, [1, 1, 0.9], head); }),
    truck: geoFrom(g => { g.box('m', -1.1, 0.4, 1.6, 1.1, 2.6, 3.4, W); g.box('m', -1.0, 1.5, 3.39, 1.0, 2.4, 3.42, glassC); g.box('m', -1.15, 0.6, -3.5, 1.15, 3.2, 1.45, [0.9, 0.9, 0.88]); for (const z of [-2.6, 2.6]) for (const x of [-1.0, 1.0]) g.box('m', x - 0.15, 0, z - 0.45, x + 0.15, 0.85, z + 0.45, tyre); g.box('m', -0.9, 0.7, 3.4, -0.6, 0.95, 3.44, [1, 1, 0.9], head); g.box('m', 0.6, 0.7, 3.4, 0.9, 0.95, 3.44, [1, 1, 0.9], head); }),
  };
  const farGeo = { sedan: geoFrom(g => { g.box('m', -0.87, 0.1, -2.3, 0.87, 1.4, 2.3, W, head, 1); }), kei: geoFrom(g => g.box('m', -0.74, 0.1, -1.7, 0.74, 1.65, 1.7, W, head, 1)), taxi: geoFrom(g => g.box('m', -0.85, 0.1, -2.35, 0.85, 1.45, 2.35, W, head, 1)), bus: geoFrom(g => g.box('m', -1.25, 0.1, -5.5, 1.25, 3.0, 5.5, W, head, 1)), truck: geoFrom(g => g.box('m', -1.15, 0.1, -3.5, 1.15, 3.1, 3.4, W, head, 1)) };
  const carMat = mkMat({ roughness: S.id === 'B' ? 0.35 : 0.7, metalness: S.id === 'B' ? 0.3 : 0.05 });
  if (S.id === 'B' && opts.envMap) { carMat.envMap = opts.envMap; carMat.envMapIntensity = 0.8; }
  const carColor = (type) => type === 'taxi' ? (R() < 0.5 ? P.taxi : CE.C(S.id === 'A' ? '#dcdad3' : S.id === 'C' ? '#3d8bfd' : '#1b1d22')) : type === 'bus' ? P.bus : type === 'truck' ? CE.vary(CE.C('#eeeeea'), R, 0.05) : CE.vary(CE.pick(R, P.car), R, 0.05);
  const cars = [], lanes = city.lanes;
  for (const L of lanes) {
    const spacing = L.cls === 'arterial' ? 32 : L.cls === 'general' ? 44 : L.cls === 'express' ? 38 : 80, n = Math.floor(L.len / spacing * D.cars * (0.6 + R() * 0.6));
    L.cars = [];
    for (let i = 0; i < n; i++) { const r = R(), type = L.cls === 'express' ? (r < 0.25 ? 'truck' : r < 0.4 ? 'bus' : 'sedan') : L.cls === 'arterial' ? (r < 0.28 ? 'taxi' : r < 0.36 ? 'bus' : r < 0.46 ? 'truck' : r < 0.6 ? 'kei' : 'sedan') : (r < 0.3 ? 'kei' : r < 0.45 ? 'taxi' : r < 0.52 ? 'truck' : 'sedan'); const c = { L, s: (i + R() * 0.5) / n * L.len, v: 0, vmax: (L.cls === 'express' ? 17 : L.cls === 'arterial' ? 12 : 9) * (0.85 + R() * 0.3), type, len: type === 'bus' ? 12 : type === 'truck' ? 8 : 5.5, col: carColor(type), x: 0, y: 0, z: 0, yaw: 0 }; cars.push(c); L.cars.push(c); }
  }
  const byType = {}; for (const k in carGeo) byType[k] = [];
  for (const c of cars) byType[c.type].push(c);
  for (const p of city.cars) byType[p.type].push({ parked: true, x: p.x, y: p.y, z: p.z, yaw: p.yaw, type: p.type, col: carColor(p.type) });
  self.carMeshes = {};
  for (const k in byType) { const n = byType[k].length; self.carMeshes[k] = [inst(carGeo[k], carMat, n, false), inst(farGeo[k], carMat, n, false)]; }
  const drawCars = () => { const far = self.lod === 2 ? 1 : 0;
    for (const k in byType) { const [mh, mf] = self.carMeshes[k], m = far ? mf : mh; mh.visible = !far; mf.visible = !!far; let n = 0;
      for (const c of byType[k]) { if (far && c.parked) continue; if (!vis(c.x, c.y, c.z, 0.05)) continue; m.setMatrixAt(n, compose(c.x, c.y, c.z, c.yaw)); COL.setRGB(c.col[0], c.col[1], c.col[2]); m.setColorAt(n, COL); n++; }
      m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } };

  /* ---------- signals ---------- */
  const phase = (i, axis, t) => { const u = ((t + i.off) % 30 + 30) % 30; if (axis === 'v') return u < 13 ? 0 : u < 15 ? 1 : 2; return u < 15 ? 2 : u < 28 ? 0 : 1; };
  self.phase = phase;
  const sig = city.signals;
  const lampM = inst(new THREE.BoxGeometry(0.34, 0.34, 0.08), new THREE.MeshBasicMaterial({ color: 0xffffff }), sig.length, false); lampM.count = sig.length;
  sig.forEach((s, i) => lampM.setMatrixAt(i, compose(s.p[0], s.p[1], s.p[2], s.axis === 'v' ? 0 : Math.PI / 2)));
  lampM.instanceMatrix.needsUpdate = true;
  const LAMP = [CE.mul(CE.C('#18c7a6'), 1.5), CE.mul(CE.C('#ffb21a'), 1.4), CE.mul(CE.C('#ff2d1d'), 1.4)], OFF = CE.C('#2a2d31');
  let lastSig = -1;
  const updSignals = t => { const q = Math.floor(t * 4); if (q === lastSig) return; lastSig = q; sig.forEach((s, i) => { const ph = phase(s.i, s.axis, t); COL.setRGB(...(ph === s.k ? LAMP[s.k] : OFF)); lampM.setColorAt(i, COL); }); if (lampM.instanceColor) lampM.instanceColor.needsUpdate = true; };

  /* ---------- people on sidewalks and the pedestrian street ---------- */
  const walkers = [];
  for (const r of city.roads) {
    if (!r.walkIvals || (r.sw < 2 && !r.pedestrian)) continue; const busy = r.cls === 'alley' ? 0.5 : r.pedestrian ? 1.4 : r.cls === 'arterial' ? 1 : r.cls === 'general' ? 0.7 : 0.35;
    for (const [s0, s1] of r.walkIvals) {
      const lo = Math.max(s0, (r.axis === 'v' ? city.raster.z0 : city.raster.x0) + 10), hi = Math.min(s1, (r.axis === 'v' ? city.raster.z0 + city.raster.H : city.raster.x0 + city.raster.W) - 10); if (hi - lo < 8) continue;
      const n = Math.floor((hi - lo) / 14 * busy * D.people);
      for (let i = 0; i < n; i++) { const onRoad = r.pedestrian && (r.sw < 2 || R() < 0.5), sg = R() < 0.5 ? -1 : 1; walkers.push({ r, lo, hi, off: onRoad ? (R() - 0.5) * r.cw * 0.9 : sg * (r.half + 0.6 + R() * (r.sw - 1.2)), s: lo + R() * (hi - lo), v: (R() < 0.5 ? -1 : 1) * (1.0 + R() * 0.5), y: onRoad ? 0.06 : 0.16 }); }
    }
  }
  for (const i of city.inter) if (i.scramble) for (let k = 0; k < 90 * D.people; k++) { const a = R() * 6.28, rr = Math.sqrt(R()) * Math.min(i.v.half, i.h.half) * 0.9; walkers.push({ cross: i, x: i.x + Math.cos(a) * rr, z: i.z + Math.sin(a) * rr, dir: R() < 0.5 ? 1 : -1, ang: R() < 0.5 ? Math.PI / 4 : -Math.PI / 4, v: 1.2 + R() * 0.4, d0: (R() - 0.5) * 2, y: 0.06 }); }
  const bodyG = fromStd(new THREE.CylinderGeometry(0.2, 0.17, 1.42, 6).translate(0, 0.71, 0)), headG = fromStd(new THREE.SphereGeometry(0.13, 6, 4).translate(0, 1.56, 0), CE.C('#e8c9a8'));
  const pMat = mkMat({ roughness: 0.9 }), bodyM = inst(bodyG, pMat, walkers.length, false), headM = inst(headG, pMat, walkers.length, false);
  walkers.forEach(w => { w.col = CE.pick(R, P.people); });

  /* ---------- trains ---------- */
  const trains = [];
  const tcar = (band) => geoFrom(g => { g.box('m', -1.45, 0.9, -9.8, 1.45, 3.75, 9.8, W); g.box('m', -1.47, 1.0, -9.8, 1.47, 1.35, 9.8, band); g.box('m', -1.47, 1.9, -9.2, 1.47, 2.85, 9.2, glassC); for (const z of [-6, -2, 2, 6]) g.box('m', -1.48, 1.0, z - 0.65, 1.48, 3.3, z + 0.65, CE.mul(band, 0.8)); g.box('m', -1.2, 3.75, -6, 1.2, 4.15, -2.5, [0.7, 0.7, 0.7]); g.box('m', -1.2, 3.75, 2.5, 1.2, 4.15, 6, [0.7, 0.7, 0.7]); g.box('m', -1.3, 0.4, -9.6, 1.3, 0.95, 9.6, [0.2, 0.2, 0.22]); g.box('m', -1.0, 1.4, 9.79, 1.0, 1.7, 9.82, [1, 1, 1], head); });
  const tMat = mkMat({ roughness: 0.35, metalness: 0.4 }); if (S.id === 'B' && opts.envMap) { tMat.envMap = opts.envMap; tMat.envMapIntensity = 0.7; }
  for (const rl of city.rails || []) {
    const geo = tcar(P[rl.band] || P.trainBand), nc = 10, m = inst(geo, tMat, nc * 2, false); m.count = nc * 2;
    for (let k = 0; k < 2; k++) { trains.push({ m, base: k * nc, nc, x: rl.x + (k ? -3.2 : 3.2), y: rl.deck + 0.42, dir: k ? -1 : 1, s: R() * 1600, v: 14 + R() * 3 }); for (let j = 0; j < nc; j++) { COL.setRGB(...P.train); m.setColorAt(k * nc + j, COL); } }
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }
  /* ---------- boats: yakatabune on the river, a ferry on the bay ---------- */
  const boats = [];
  const yakata = geoFrom(g => { g.box('m', -2.1, -0.2, -8, 2.1, 1.0, 8, [0.32, 0.22, 0.16]); g.box('m', -1.9, 1.0, -6.5, 1.9, 2.8, 6.5, [0.85, 0.8, 0.7], CE.mul(CE.C('#ffcf8a'), 0.9)); g.gable('m', -2.2, -7, 2.2, 7, 2.8, 0.9, false, [0.3, 0.3, 0.32]); for (let z = -6; z <= 6; z += 3) g.box('m', 2.0, 2.2, z - 0.25, 2.3, 2.6, z + 0.25, [0.9, 0.2, 0.15], CE.mul(CE.C('#ff5a30'), 1.5)); });
  const ferry = geoFrom(g => { g.box('m', -4, -0.4, -16, 4, 2.2, 16, [0.95, 0.95, 0.95]); g.box('m', -3.4, 2.2, -10, 3.4, 5, 9, [0.92, 0.94, 0.96]); g.box('m', -3.45, 3, -9, 3.45, 4.4, 8, glassC, CE.mul(CE.C('#ffe1a8'), 0.8)); g.box('m', -1, 5, -2, 1, 7, 1, [0.2, 0.4, 0.7]); });
  const bMat = mkMat({ roughness: 0.6 });
  const yb = inst(yakata, bMat, 3, true), fb = inst(ferry, bMat, 2, true); yb.count = 3; fb.count = 2; COL.setRGB(1, 1, 1); for (let i = 0; i < 3; i++) yb.setColorAt(i, COL); for (let i = 0; i < 2; i++) fb.setColorAt(i, COL);
  for (let i = 0; i < 3; i++) boats.push({ m: yb, i, river: true, x: -400 + i * 230 + R() * 60, v: (i % 2 ? -1 : 1) * (2 + R()) });
  for (let i = 0; i < 2; i++) boats.push({ m: fb, i, bay: true, z: 40 + i * 220, v: (i ? -1 : 1) * 5 });

  /* ---------- street-light glow (night) ---------- */
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const cx = cv.getContext('2d'); const gr = cx.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,230,180,1)'); gr.addColorStop(0.25, 'rgba(255,210,150,.55)'); gr.addColorStop(1, 'rgba(255,200,140,0)'); cx.fillStyle = gr; cx.fillRect(0, 0, 64, 64);
  const lamps = city.lamps, lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lamps.flat(), 3));
  const glowMat = new THREE.PointsMaterial({ size: 26, sizeAttenuation: false, map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
  const glow = new THREE.Points(lg, glowMat); glow.frustumCulled = false; grp.add(glow);
  self.setNight = (k, zoom) => { glowMat.opacity = k; glow.visible = k > 0.01; glowMat.size = CE.clamp(18 * zoom, 6, 46); };

  /* ---------- view: LOD level + frustum from the app ---------- */
  self.setView = (lod, pv) => { const changed = lod !== self.lod; self.lod = lod; PV = pv ? pv.slice() : null; fillTrees(); lampM.visible = lod < 2; bodyM.visible = headM.visible = lod < 2; if (changed || !self.animate) { drawCars(); drawPeople(); } };

  /* ---------- update ---------- */
  const laneXZ = (L, s) => {
    if (L.poly) { const pts = L.poly, cum = L.cum; let i = 1; while (i < cum.length - 1 && cum[i] < s) i++; const t = (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1), a = pts[i - 1], b = pts[i]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, Math.atan2(b[0] - a[0], b[2] - a[2])]; }
    const c = L.dir > 0 ? L.a + s : L.b - s; return L.axis === 'v' ? [L.at, L.y + Hh(L.at, c), c, L.dir > 0 ? 0 : Math.PI] : [c, L.y + Hh(c, L.at), L.at, L.dir > 0 ? Math.PI / 2 : -Math.PI / 2];
  };
  const drawPeople = () => { if (self.lod === 2) { bodyM.count = headM.count = 0; return; } let n = 0; for (const w of walkers) { if (!vis(w.x, w.yy != null ? w.yy : w.y, w.z, 0.03)) continue; const m = compose(w.x, w.yy != null ? w.yy : w.y, w.z, w.yaw); bodyM.setMatrixAt(n, m); headM.setMatrixAt(n, m); COL.setRGB(w.col[0], w.col[1], w.col[2]); bodyM.setColorAt(n, COL); COL.setRGB(1, 1, 1); headM.setColorAt(n, COL); n++; } bodyM.count = headM.count = n; bodyM.instanceMatrix.needsUpdate = headM.instanceMatrix.needsUpdate = true; if (bodyM.instanceColor) bodyM.instanceColor.needsUpdate = true; if (headM.instanceColor) headM.instanceColor.needsUpdate = true; };
  const stepWalkers = (dt, t) => { for (const w of walkers) {
    if (w.cross) { const go = ((t + w.cross.off) % 30 + 30) % 30, L = Math.min(w.cross.v.half, w.cross.h.half) * 2.2, along = ((go * w.v * w.dir) % L + L) % L - L / 2; w.x = w.cross.x + Math.cos(w.ang) * along + Math.sin(w.ang) * w.d0; w.z = w.cross.z + Math.sin(w.ang) * along - Math.cos(w.ang) * w.d0; w.yaw = w.dir > 0 ? Math.PI / 2 - w.ang : -Math.PI / 2 - w.ang; }
    else { w.s += w.v * dt; if (w.s > w.hi) w.s = w.lo; if (w.s < w.lo) w.s = w.hi; w.x = w.r.axis === 'v' ? w.r.at + w.off : w.s; w.z = w.r.axis === 'v' ? w.s : w.r.at + w.off; w.yy = w.y + Hh(w.x, w.z); w.yaw = w.r.axis === 'v' ? (w.v > 0 ? 0 : Math.PI) : (w.v > 0 ? Math.PI / 2 : -Math.PI / 2); } } };
  self.animate = true;
  let frame = 0;
  self.update = function (dt) {
    if (!self.animate) return;
    dt = Math.min(dt, 0.1); self.t += dt; const t = self.t; frame++;
    if (self.lod < 2) updSignals(t);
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
        const p = laneXZ(L, c.s); c.x = p[0]; c.y = p[1]; c.z = p[2]; c.yaw = p[3];
      }
    }
    if (self.lod < 2 || frame % 2 === 0) drawCars(); /* far view: half rate */
    if (self.lod < 2) { stepWalkers(dt, t); drawPeople(); }
    for (const tr of trains) { tr.s = (tr.s + tr.v * dt) % 1700; for (let j = 0; j < tr.nc; j++) { const z = tr.dir > 0 ? -850 + tr.s - j * 20.2 : 850 - tr.s + j * 20.2; tr.m.setMatrixAt(tr.base + j, compose(tr.x, tr.y, z, tr.dir > 0 ? 0 : Math.PI)); } tr.m.instanceMatrix.needsUpdate = true; }
    for (const b of boats) {
      if (b.river) { b.x += b.v * dt; if (b.x > 260) b.x = -820; if (b.x < -820) b.x = 260; const z = city.riverZ(b.x) + (b.v > 0 ? 5 : -5), z2 = city.riverZ(b.x + 1) + (b.v > 0 ? 5 : -5); b.m.setMatrixAt(b.i, compose(b.x, -1.6, z, Math.atan2(b.v > 0 ? 1 : -1, (z2 - z) * (b.v > 0 ? 1 : -1)))); }
      else { b.z += b.v * dt; if (b.z > 330) { b.z = 330; b.v = -Math.abs(b.v); } if (b.z < 0) { b.z = 0; b.v = Math.abs(b.v); } b.m.setMatrixAt(b.i, compose(380, -1.6, b.z, b.v > 0 ? 0 : Math.PI)); }
      b.m.instanceMatrix.needsUpdate = true;
    }
  };
  self.counts = { cars: cars.length, parked: city.cars.length, people: walkers.length, trees: city.trees.length, lamps: lamps.length, signals: sig.length };
  /* first placement */
  for (const L of lanes) if (L.cars) for (const c of L.cars) { const p = laneXZ(L, c.s); c.x = p[0]; c.y = p[1]; c.z = p[2]; c.yaw = p[3]; }
  stepWalkers(0, 0); fillTrees(); drawCars(); drawPeople();
  for (const tr of trains) for (let j = 0; j < tr.nc; j++) { const z = tr.dir > 0 ? -850 + tr.s - j * 20.2 : 850 - tr.s + j * 20.2; tr.m.setMatrixAt(tr.base + j, compose(tr.x, tr.y, z, tr.dir > 0 ? 0 : Math.PI)); }
  self.setTrees = list => { tree = list; buildTrees(); fillTrees(); };
  self.setParked = list => { for (const k in byType) byType[k] = byType[k].filter(c => !c.parked); for (const p of list) byType[p.type].push({ parked: true, x: p.x, y: p.y, z: p.z, yaw: p.yaw, type: p.type, col: carColor(p.type) }); for (const k in byType) { const need = byType[k].length; self.carMeshes[k].forEach((m, i) => { if (m.instanceMatrix.count < need) { grp.remove(m); m.dispose(); self.carMeshes[k][i] = inst(i ? farGeo[k] : carGeo[k], carMat, Math.ceil(need * 1.3), false); } }); } drawCars(); };
  self.dispose = () => { scene.remove(grp); CE.disposeTree(grp); };
  return self;
};

/* =====================================================================
   App: camera rig, input, picking, markers, HUD, panels, render loop.
   Talks to a game only through window.CityMap (see bottom).
   ===================================================================== */
'use strict';
(function () {
  const $ = s => document.querySelector(s);
  const fatal = (title, detail) => { const f = $('#fatal'); f.hidden = false; $('#fatal-title').textContent = title; $('#fatal-detail').textContent = detail || ''; const l = $('#loading'); if (l) l.hidden = true; };
  window.addEventListener('error', e => { if (!window.__cityReady) fatal('地図の準備中にエラーが起きました', String(e.message || e.error || e)); });
  if (!window.THREE) { fatal('3D描画ライブラリを読み込めませんでした', 'three.js が見つかりません。ファイルが壊れているか、読み込みが途中で止まりました。'); return; }

  /* ---------- renderer (WebGL with a readable failure) ---------- */
  const canvas = $('#view');
  const probe = (() => { try { const c = document.createElement('canvas'); return c.getContext('webgl2') ? 'webgl2' : c.getContext('webgl') ? 'webgl' : null; } catch (e) { return null; } })();
  if (!probe) { fatal('この端末・ブラウザでは WebGL を使えません', 'iPhone / iPad の場合: 設定 > アプリ > Safari > 詳細 > 機能フラグ で WebGL 関連の項目がオフになっていないか確認し、Safari で開き直してください。低電力モード中は描画が制限されることがあります。'); return; }
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!window.__keepBuffer }); }
  catch (e) { fatal('WebGL の初期化に失敗しました', String(e && e.message || e)); return; }
  const mobile = matchMedia('(pointer: coarse)').matches || /iPhone|iPad|Android/.test(navigator.userAgent);
  const DPR_MAX = Math.min(window.devicePixelRatio || 1, mobile ? 2 : 2);
  let dpr = Math.min(DPR_MAX, mobile ? 1.6 : 2), quality = 'auto';
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; /* static city: redraw shadows only when the view or the light changes */
  /* context loss: keep the page, rebuild every GPU resource when the browser gives the context back */
  let lostAt = 0, staleGL = false; /* after a context loss the old GL objects belong to a dead context: drop them, never delete them */
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lostAt = performance.now(); staleGL = true; $('#loading').hidden = false; $('#loading-msg').textContent = '描画を復旧しています（GPU のメモリが不足しました）'; setTimeout(() => { if (lostAt) { fatal('描画を復旧できませんでした', '画面を再読み込みしてください。描画品質を「低」にすると起きにくくなります。'); $('#fatal-retry').hidden = false; } }, 8000); });
  canvas.addEventListener('webglcontextrestored', () => { lostAt = 0; build(st.style).catch(err => fatal('都市を再生成できませんでした', String(err))); });
  $('#fatal-retry').addEventListener('click', () => location.reload());

  const scene = new THREE.Scene();
  const hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1); scene.add(hemi);
  const amb = new THREE.AmbientLight(0xffffff, 0.1); scene.add(amb);
  const sun = new THREE.DirectionalLight(0xffffff, 2); sun.castShadow = true; scene.add(sun); scene.add(sun.target);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 10, 9000);

  /* ---------- state ---------- */
  /* ?city=qa-ny / qa-hk / qa-ldn opens a small engine test area (not a real city build); default Tokyo */
  /* Phase 6A: an embedding page (the game copy's map overlay, srcdoc: no URL) names the city in window.CE_CITY */
  const CITYQ = (typeof window.CE_CITY === 'string' && /^[a-z-]+$/.test(window.CE_CITY) ? window.CE_CITY : null) || (/[?&#]city=([a-z-]+)/.exec(location.href) || [])[1];
  const SEEDQ = +((/[?&#]seed=(\d+)/.exec(location.href) || [])[1] || 0); /* QA: determinism across seeds (the profile's own seed otherwise) */
  const PMIG = CE.migrateProfile(CE.PROFILES[CITYQ] || CE.PROFILES.tokyo), PROFILE = SEEDQ ? Object.assign({}, PMIG.profile, { seed: SEEDQ }) : PMIG.profile;
  const PCHECK = CE.validateProfile(PROFILE); PCHECK.migration = { from: PMIG.from, to: PMIG.to, changes: PMIG.changes }; /* a city is data: check it before generating anything */
  if (!PCHECK.ok) { fatal('都市データ（プロファイル）に誤りがあります', PCHECK.errors.join(' / ')); return; }
  const st = { style: 'B', time: 'day', labels: 'auto', markers: true, anim: true, fps: false };
  try { const s = JSON.parse(localStorage.getItem('cityproto' + CE.STORE) || '{}'); Object.assign(st, s); } catch (e) { /* storage blocked */ }
  if (/[?&#]style=([ABC])/.test(location.href)) st.style = RegExp.$1;
  if (/[?&#]time=(day|dusk|night)/.test(location.href)) st.time = RegExp.$1;
  const persist = () => { try { localStorage.setItem('cityproto' + CE.STORE, JSON.stringify({ style: st.style, time: st.time, labels: st.labels, markers: st.markers, anim: st.anim })); } catch (e) { /* ignore */ } };
  let V = PROFILE.view; /* Phase 5E: widened after generation so the camera can reach the reserve sites (the profile's view is unchanged) */
  const camS = { tx: -40, tz: -20, yaw: Math.PI / 4, pitch: Math.atan(1 / Math.SQRT2), span: 620 };
  const HOME = Object.assign({}, camS);
  let city = null, rt = null, env = null, dirty = true;
  /* the economy-facing state: owned by the game in production; here it lives beside the map and is kept
     across style switches, context loss and reloads (renderer is never the source of truth) */
  let CS = new CE.CityState(PROFILE), devCands = null;
  /* the read-only bridge (CE.RO) never loads or writes the mock map's saved state: its picture is rebuilt from the game snapshot */
  if (!CE.ECON) try { const j = JSON.parse(localStorage.getItem('cityproto-state' + CE.STORE) || 'null'); if (j && !/[?&#]fresh/.test(location.href)) CS = CE.CityState.from(j, PROFILE); } catch (e) { /* storage blocked */ }
  const STATE_VIEW = { parcel: pid => CS.parcel(pid), logoOf: id => CS.logoOf(id), topo: () => CS.topo || [] };
  const saveState = () => { if (CE.ECON) return; try { localStorage.setItem('cityproto-state' + CE.STORE, JSON.stringify(CS)); } catch (e) { /* ignore */ } };
  const LODMODE = /[?&#]lod=global/.test(location.href) ? 'global' : 'chunk';

  /* ---------- camera ---------- */
  const cdir = new THREE.Vector3(), right = new THREE.Vector3(), fwd = new THREE.Vector3();
  function applyCam() {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1, a = w / h;
    camS.span = CE.clamp(camS.span, 45, 1500); camS.pitch = CE.clamp(camS.pitch, 0.38, 1.2);
    camS.tx = CE.clamp(camS.tx, V.x0, V.x1); camS.tz = CE.clamp(camS.tz, V.z0, V.z1);
    cdir.set(Math.sin(camS.yaw) * Math.cos(camS.pitch), Math.sin(camS.pitch), Math.cos(camS.yaw) * Math.cos(camS.pitch));
    cam.position.set(camS.tx + cdir.x * 3000, cdir.y * 3000, camS.tz + cdir.z * 3000); cam.up.set(0, 1, 0); cam.lookAt(camS.tx, 0, camS.tz);
    cam.left = -camS.span * a / 2; cam.right = camS.span * a / 2; cam.top = camS.span / 2; cam.bottom = -camS.span / 2; cam.near = 10; cam.far = 9000; cam.updateProjectionMatrix();
    right.set(Math.cos(camS.yaw), 0, -Math.sin(camS.yaw)); fwd.set(-Math.sin(camS.yaw), 0, -Math.cos(camS.yaw));
    if (scene.fog) { const Sx = Math.max(camS.span, 700); scene.fog.near = 3000 - 0.2 * Sx; scene.fog.far = 3000 + 1.5 * Sx; } /* haze grows with distance from the view centre, never on the subject */
    /* shadows follow the view: a tighter frustum when zoomed in keeps them sharp */
    const sd = CE.clamp(camS.span * 0.9, 160, 1100), L = LIGHT;
    if (L) { sun.position.set(camS.tx + L.sunDir[0] * 900, L.sunDir[1] * 900, camS.tz + L.sunDir[2] * 900); sun.target.position.set(camS.tx, 0, camS.tz); const sc = sun.shadow.camera; sc.left = -sd; sc.right = sd; sc.top = sd; sc.bottom = -sd; sc.near = 50; sc.far = 2400; sc.updateProjectionMatrix(); }
    renderer.shadowMap.needsUpdate = true; dirty = true; updateLOD(); if (sel.rec) occDirty = true;
  }
  /* ---------- LOD ----------
     Runtime objects (trees, cars, people, signals) follow one global level from the zoom.
     Buildings and landmarks choose a level per spatial chunk (200 m) or per landmark from the projected size
     of the detail that level adds (orthographic camera: px = feature size x pixels per metre x facade
     foreshortening), with hysteresis, a triangle budget that demotes the groups farthest from the screen
     centre first, and staggered promotions so a zoom never adds a burst of geometry in one frame.
     Far chunks whose 3x3 neighbourhood is entirely far are drawn as one merged super-chunk (fewer draw calls).
     ?lod=global reproduces the Phase 2 behaviour (one level for the whole city) for comparison. */
  let LOD = -1; const pvM = new THREE.Matrix4();
  const lodFor = span => { if (st.forceLod != null) return st.forceLod; const L = LOD < 0 ? 1 : LOD; if (L === 0) return span > 200 ? (span > 700 ? 2 : 1) : 0; if (L === 1) return span < 170 ? 0 : span > 700 ? 2 : 1; return span < 620 ? (span < 170 ? 0 : 1) : 2; };
  /* runtime objects (thousands of trees, cars, people) drop detail earlier than buildings do */
  let RTL = -1; const rtLodFor = span => { if (st.forceLod != null) return st.forceLod; const L = RTL < 0 ? 1 : RTL; if (L === 0) return span > 200 ? (span > 410 ? 2 : 1) : 0; if (L === 1) return span < 170 ? 0 : span > 410 ? 2 : 1; return span < 370 ? (span < 170 ? 0 : 1) : 2; };
  const LM = { cur: new Map(), supShown: new Map(), budget: 440000, target: 470000, other: 0, step: 8, pending: false, stats: { tris: 0, groups: 0, L: [0, 0, 0], super: 0, demoted: 0 } };
  const corner = new THREE.Vector3();
  const boxOnScreen = (b, m) => { let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (let k = 0; k < 8; k++) { corner.set(k & 1 ? b[3] : b[0], k & 2 ? b[4] : b[1], k & 4 ? b[5] : b[2]).applyMatrix4(pvM); if (corner.x < x0) x0 = corner.x; if (corner.x > x1) x1 = corner.x; if (corner.y < y0) y0 = corner.y; if (corner.y > y1) y1 = corner.y; } const k = 1 + (m || 0.05); return x1 > -k && x0 < k && y1 > -k && y0 < k ? Math.hypot((x0 + x1) / 2, (y0 + y1) / 2) : -1; };
  function updateLOD() {
    if (!city) return;
    cam.updateMatrixWorld(); pvM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const L = lodFor(camS.span), changed = L !== LOD; LOD = L; if (city && !city.baseMeshes) return;
    if (changed) renderer.shadowMap.needsUpdate = true; city.baseMeshes.forEach(m => { if (m.userData.slot === 'mark' || m.userData.slot === 'furn') m.visible = (LODMODE === 'global' ? L : rtLodFor(camS.span)) < 2; });
    const RL = LODMODE === 'global' ? L : rtLodFor(camS.span); RTL = RL; if (rt) rt.setView(RL, pvM.elements);
    const ppm = (canvas.clientHeight || 800) / camS.span, ff = Math.sqrt(Math.max(0.25, Math.cos(camS.pitch))), want = new Map(), vis = [];
    for (const gr of city.groups.values()) {
      const d = boxOnScreen(gr.bbox, 0.08), prev = LM.cur.has(gr.key) ? LM.cur.get(gr.key) : 2; let t;
      if (st.forceLod != null) t = st.forceLod;
      else if (LODMODE === 'global') t = L;
      else { const px = gr.feature * ppm * ff; t = px >= (prev === 0 ? 11 : 13) ? 0 : px < (prev === 2 ? 4.8 : 4.2) ? 2 : 1; }
      if (d < 0 && st.forceLod == null) t = Math.max(t, prev === 2 ? 2 : t); /* off screen: do not promote */
      want.set(gr.key, t); if (d >= 0) vis.push({ gr, d });
    }
    /* triangle budget over what is on screen: demote the farthest from the centre (landmarks last) */
    let demoted = 0;
    if (LODMODE === 'chunk' && st.forceLod == null) {
      LM.budget = Math.max(70000, LM.target - LM.other); /* what is left after ground, roads, trees, cars (measured last frame) */
      const triOf = () => vis.reduce((s2, v) => s2 + v.gr.tris[want.get(v.gr.key)], 0); let tot = triOf();
      const order = vis.slice().sort((a, b) => (b.d + (b.gr.kind === 'landmark' ? -1 : 0)) - (a.d + (a.gr.kind === 'landmark' ? -1 : 0)));
      for (let pass = 0; pass < 2 && tot > LM.budget; pass++) for (const v of order) { const w = want.get(v.gr.key); if (w < 2 && w === pass) { want.set(v.gr.key, w + 1); tot += v.gr.tris[w + 1] - v.gr.tris[w]; demoted++; if (tot <= LM.budget) break; } }
    }
    /* apply: demotions at once, promotions a few per frame, central groups first */
    const promo = []; LM.pending = false;
    for (const gr of city.groups.values()) { const w = want.get(gr.key), c = LM.cur.has(gr.key) ? LM.cur.get(gr.key) : 2; if (w >= c || !LM.cur.has(gr.key)) LM.cur.set(gr.key, w); else promo.push(gr); }
    const dOf = new Map(vis.map(v => [v.gr.key, v.d])); promo.sort((a, b) => (dOf.has(a.key) ? dOf.get(a.key) : 9) - (dOf.has(b.key) ? dOf.get(b.key) : 9));
    const stepN = (LODMODE === 'global' || st.forceLod != null) ? 1e9 : LM.step;
    promo.forEach((gr, i) => { if (i < stepN) LM.cur.set(gr.key, want.get(gr.key)); else LM.pending = true; });
    applyLOD(); LM.stats.demoted = demoted;
  }
  function applyLOD() {
    const sup = new Map(); for (const gr of city.groups.values()) if (gr.kind === 'chunk') { const ok = LM.cur.get(gr.key) === 2; sup.set(gr.sup, (sup.has(gr.sup) ? sup.get(gr.sup) : true) && ok); }
    let changed = false, tris = 0, nL = [0, 0, 0], nS = 0;
    for (const gr of city.groups.values()) {
      const L = LM.cur.get(gr.key), useSup = gr.kind === 'chunk' && sup.get(gr.sup);
      gr.meshes.forEach((list, i) => list.forEach(m => { const v = i === L && !(useSup && i === 2); if (m.visible !== v) { m.visible = v; changed = true; } }));
      if (boxOnScreen(gr.bbox, 0) >= 0) { nL[L]++; if (!useSup) tris += gr.tris[L]; }
    }
    for (const [sk, sp] of city.supers) { const v = !!sup.get(sk); sp.meshes.forEach(m => { if (m.visible !== v) { m.visible = v; changed = true; } }); if (v && boxOnScreen(sp.bbox, 0) >= 0) { tris += sp.tris; nS++; } }
    if (changed) { renderer.shadowMap.needsUpdate = true; dirty = true; }
    LM.stats.tris = tris; LM.stats.L = nL; LM.stats.super = nS;
  }
  const ndc = new THREE.Vector2(), ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  const groundAt = (px, py) => { const r = canvas.getBoundingClientRect(); ndc.set((px - r.left) / r.width * 2 - 1, -(py - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, cam); return ray.ray.intersectPlane(plane, hit) ? hit.clone() : null; };
  const upp = () => camS.span / (canvas.clientHeight || 1);
  function pan(dx, dy) { const k = upp(); camS.tx -= right.x * dx * k - fwd.x * dy * k / Math.sin(camS.pitch); camS.tz -= right.z * dx * k - fwd.z * dy * k / Math.sin(camS.pitch); applyCam(); }
  function zoomAt(f, px, py) { const before = px != null ? groundAt(px, py) : null; camS.span *= f; applyCam(); if (before) { const after = groundAt(px, py); if (after) { camS.tx += before.x - after.x; camS.tz += before.z - after.z; applyCam(); } } }
  function rotateAt(da, px, py) { const piv = px != null ? groundAt(px, py) : null; camS.yaw += da; if (piv) { const dx = camS.tx - piv.x, dz = camS.tz - piv.z, c = Math.cos(-da), s = Math.sin(-da); camS.tx = piv.x + dx * c - dz * s; camS.tz = piv.z + dx * s + dz * c; } applyCam(); }
  /* tween */
  let tw = null;
  function tweenTo(to, ms) { const from = Object.assign({}, camS); let dy = (to.yaw != null ? to.yaw : from.yaw) - from.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); tw = { from, to: Object.assign({}, from, to, { yaw: from.yaw + dy }), t0: performance.now(), ms: ms || 650 }; }
  function stepTween(now) { if (!tw) return; const k = CE.clamp((now - tw.t0) / tw.ms, 0, 1), e = 1 - Math.pow(1 - k, 3); for (const key of ['tx', 'tz', 'yaw', 'pitch', 'span']) camS[key] = CE.lerp(tw.from[key], tw.to[key], e); applyCam(); if (k >= 1) tw = null; }
  /* overview framing. Landscape: the whole plan in the classic 45° view. Portrait: the city's long (east-west)
     axis is turned towards the screen's long side and the seven core districts fill the width, instead of the
     whole plan shrinking into a small diamond. */
  const portrait = () => (canvas.clientWidth || 1) / (canvas.clientHeight || 1) < 0.8;
  function overviewCam() {
    const a = (canvas.clientWidth || 1) / (canvas.clientHeight || 1), P2 = portrait(), R0 = P2 ? (PROFILE.core || V) : V, yaw = P2 ? Math.PI / 2 - 0.32 : Math.PI / 4, pitch = Math.atan(1 / Math.SQRT2);
    const cx = (R0.x0 + R0.x1) / 2 - (P2 ? 0 : 20), cz = (R0.z0 + R0.z1) / 2, rt = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)), up = new THREE.Vector3().crossVectors(dir, rt).normalize();
    let mx = 0, my = 0; for (const x of [R0.x0, R0.x1]) for (const z of [R0.z0, R0.z1]) for (const y of [0, 120]) { const dx = x - cx, dz = z - cz; mx = Math.max(mx, Math.abs(dx * rt.x + dz * rt.z)); my = Math.max(my, Math.abs(dx * up.x + y * up.y + dz * up.z)); }
    return { tx: cx, tz: cz, yaw, pitch, span: P2 ? Math.min(my * 2 * 1.04, mx * 2 / a * 1.02) : Math.max(my * 2, mx * 2 / a) * 0.92 };
  }
  function fitAll() { tweenTo(overviewCam(), 700); }

  /* ---------- lighting per style/time ---------- */
  let LIGHT = null;
  function applyLight() {
    const S = CE.STYLES[st.style], L = S.light[st.time]; LIGHT = L;
    renderer.toneMappingExposure = L.exposure;
    sun.color.set(L.sun[0]); sun.intensity = L.sun[1]; hemi.color.set(L.hemi[0]); hemi.groundColor.set(L.hemi[1]); hemi.intensity = L.hemi[2]; amb.intensity = L.amb;
    scene.background = new THREE.Color(L.bg); scene.fog = new THREE.Fog(L.fog, 2000, 5000);
    const sh = S.shadow, q = quality === 'low' ? 0.5 : 1; const size = Math.max(1024, (mobile ? Math.min(sh.size, 2048) : sh.size) * q);
    if (sun.shadow.mapSize.x !== size) { sun.shadow.mapSize.set(size, size); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
    sun.shadow.radius = sh.radius; sun.shadow.bias = sh.bias; sun.shadow.normalBias = 0.6;
    CE.night.value = L.night || 0;
    document.documentElement.dataset.tod = st.time; document.documentElement.dataset.style = st.style;
    $('#vignette').style.background = S.vignette === 'none' ? 'transparent' : S.vignette;
    applyCam(); dirty = true;
  }

  /* ---------- build / rebuild the city ---------- */
  const hooks = { panel: null, pickMode: null, afterRefresh: null, onWeek: null };
  const sel = { rec: null, box: null, ring: null, prev: null }; let occDirty = false, occT = 0;
  async function build(styleId) {
    const ld = $('#loading'); ld.hidden = false; $('#loading-msg').textContent = `${PROFILE.name}を生成しています（${CE.STYLES[styleId].name}）`;
    await new Promise(r => setTimeout(r, 30));
    if (rt) { if (staleGL) scene.remove(rt.group); else rt.dispose(); rt = null; }
    if (city) { scene.remove(city.root); if (!staleGL) CE.disposeTree(city.root); city = null; }
    clearSelection();
    if (env) { if (!staleGL) { if (env.userData.rt) env.userData.rt.dispose(); else env.dispose(); } env = null; }
    if (staleGL && sun.shadow.map) sun.shadow.map = null; staleGL = false;
    if (styleId === 'B') env = CE.makeEnv(renderer, '#9fb8cf', '#dfe7ec', '#6f6a62');
    const t0 = performance.now();
    city = CE.generate(PROFILE, styleId, { envMap: env, renderer, state: STATE_VIEW }); /* a live view: CS can be replaced (reset / import) without regenerating */ LOD = -1; LM.cur.clear();
    { const rs = city.lots.filter(l => l.reserve); V = rs.length ? { x0: Math.min(PROFILE.view.x0, ...rs.map(l => l.cx)), x1: Math.max(PROFILE.view.x1, ...rs.map(l => l.cx)), z0: Math.min(PROFILE.view.z0, ...rs.map(l => l.cz)), z1: Math.max(PROFILE.view.z1, ...rs.map(l => l.cz)) } : PROFILE.view; }
    const mig = CE.migrateState(CS, city, PROFILE); if (mig.moved || mig.unplaced.length) { city.rebuildParcels(Object.keys(CS.parcels)); saveState(); }
    for (const gr of city.groups.values()) gr.meshes.flat().forEach(m => city.root.add(m)); for (const sp of city.supers.values()) sp.meshes.forEach(m => city.root.add(m));
    resolveFacilities();
    scene.add(city.root);
    rt = CE.Runtime(scene, city, { envMap: env }); rt.animate = st.anim; updateLOD();
    perf.gen = Math.round(performance.now() - t0);
    buildMarkers(); applyLight(); ld.hidden = true; dirty = true;
    window.__city.ready = true;
  }

  /* ---------- markers ---------- */
  const ICON = {
    own: '<path d="M4 20V9l8-5 8 5v11h-5v-6H9v6z"/>', prop: '<path d="M5 21V5h9v16zM16 21V10h4v11zM7 7h2v2H7zm3 0h2v2h-2zM7 11h2v2H7zm3 0h2v2h-2zM7 15h2v2H7zm3 0h2v2h-2z"/>', store: '<path d="M4 9l1.5-5h13L20 9c0 1.7-1.3 3-3 3s-3-1.3-3-3c0 1.7-1.3 3-3 3S8 10.7 8 9c0 1.7-1.3 3-3 3M5 12v9h14v-9M10 21v-5h4v5"/>', bank: '<path d="M3 9l9-5 9 5zM5 10h2v7H5zm4 0h2v7H9zm4 0h2v7h-2zm4 0h2v7h-2zM3 18h18v2H3z"/>', exchange: '<path d="M3 19h18v2H3zM5 15l4-5 4 3 6-8 1.5 1.2L13 15.5l-4-3-2.6 3.3z"/>', ib: '<path d="M7 3h10v18H7zM9 6h2v2H9zm4 0h2v2h-2zM9 10h2v2H9zm4 0h2v2h-2zM9 14h2v2H9zm4 0h2v2h-2z"/>',
    pe: '<path d="M12 3l8 4v6c0 4-3.4 7.3-8 8-4.6-.7-8-4-8-8V7z"/>', vc: '<path d="M12 2c3 2 5 6 5 10l-2 4H9l-2-4c0-4 2-8 5-10zm-2 15h4l-.5 3h-3zM12 7a2 2 0 100 4 2 2 0 000-4z"/>', re: '<path d="M3 21V10l6-4v4l6-4v15zM17 21V8h4v13z"/>', rival: '<path d="M7 3h10v18H7zM10 6h4v3h-4zm0 5h4v3h-4z"/>',
    factory: '<path d="M2 21V10l6 3V10l6 3V6h3l1 15z"/>',
    /* land states: each has its own shape as well as its own words (never colour alone) */
    'l-none': '<path d="M3 12V4h8l10 10-8 8zM7 6.5a1.5 1.5 0 100 3 1.5 1.5 0 000-3z"/>', 'l-dd': '<path d="M10 3a7 7 0 015.6 11.2l5.6 5.6-1.4 1.4-5.6-5.6A7 7 0 1110 3zm0 2a5 5 0 100 10 5 5 0 000-10z"/>',
    'l-land': '<path d="M5 21V3h2v1h12l-3 4.5L19 13H7v8z"/>', 'l-build': '<path d="M4 21V9h2v12zm0-14V5h16v3h-2V7H9v2H7V7zm5 4h2v10H9zm4 3h7v7h-7z"/>',
    'l-halt': '<path d="M8 2h8l6 6v8l-6 6H8l-6-6V8zm-1 9v2h10v-2z"/>', 'l-done': '<path d="M5 21V4h10v17zm12 0V9h3v12zM7 6h2v2H7zm4 0h2v2h-2zM7 10h2v2H7zm4 0h2v2h-2zM7 14h2v2H7zm4 0h2v2h-2z"/>',
    'l-sold': '<path d="M3 11l5-5 4 2 4-2 5 5-3 3-2-1-4 4-3-1-3-3zm7 1l2 2 3-3-1-1z"/>', 'l-group': '<path d="M8 13a3 3 0 010-4l3-3a3 3 0 014 4l-1 1-1.4-1.4 1-1a1 1 0 00-1.4-1.4l-3 3a1 1 0 000 1.4zm8-2a3 3 0 010 4l-3 3a3 3 0 01-4-4l1-1 1.4 1.4-1 1a1 1 0 001.4 1.4l3-3a1 1 0 000-1.4z"/>', home: '<path d="M3 11l9-7 9 7v10h-6v-6H9v6H3z"/>', news: '<path d="M4 5h13v14H4zM18 8h2v10a1 1 0 01-1 1h-1zM6 7h9v3H6zm0 5h9v1.5H6zm0 3h9v1.5H6z"/>', station: '<path d="M7 3h10a3 3 0 013 3v9a3 3 0 01-3 3l2 3h-2l-2-3h-6l-2 3H5l2-3a3 3 0 01-3-3V6a3 3 0 013-3zm0 3v5h10V6zm1 7a1 1 0 100 2 1 1 0 000-2zm8 0a1 1 0 100 2 1 1 0 000-2z"/>',
  };
  let markers = [];
  const relOf = e => (e && CS.entities[e] && CS.entities[e].rel) || null;
  const ownedBySelf = e => /^self/.test(relOf(e) || '');
  /* facility table: profile facilities at their default parcel, unless the state moved them; plus created ones (stores) */
  let FAC = [];
  function resolveFacilities() {
    if (!city) return;
    for (const r of city.buildings) r.fac = null; for (const r of city.landmarks) r.fac = null;
    FAC = [];
    const defs = PROFILE.facilities.map(f => Object.assign({}, f)).concat(Object.values(CS.facilities).filter(f => f.def).map(f => Object.assign({}, f.def)));
    for (const f of defs) {
      const sf = CS.facilities[f.id]; if (sf && sf.closed) continue;
      const at = (sf && sf.parcelId) || city.defaultFacilities[f.id]; if (!at) continue;
      const rec = at.startsWith('lm:') ? city.landmarks.find(l => l.anchor === at) : city.recByParcel(at); if (!rec) continue;
      f.owned = ownedBySelf(f.entity); f.anchorId = at; rec.fac = f; FAC.push({ f, rec });
    }
  }
  function buildMarkers() {
    const host = $('#markers'); host.innerHTML = ''; markers = [];
    const add = (rec, kind, prio, extra) => {
      const el = document.createElement('button'); el.type = 'button'; if (rec.parcelId) el.dataset.pid = rec.parcelId;
      const f = rec.fac, cat = f ? f.cat : kind === 'prop' ? 'prop' : 'landmark';
      if (kind === 'land') { const ld = rec.land || { phase: 'none' }, ph = ld.phase, mine = ld.owner === 'ent.player', txt = LAND_PH[ph] || ph, pct = ph === 'build' || ph === 'halt' ? ` ${Math.round((ld.progress || 0) * 100)}%` : '';
        el.className = 'mk fac c-land ph-' + ph + (mine ? ' owned' : '') + ' small'; el.dataset.phase = ph;
        const title = rec.vacant ? '更地（検証用地）' : (ld.kindName || rec.name), sub = txt + pct + (ld.stage ? '・' + STAGE_TXT[ld.stage] : '');
        el.setAttribute('aria-label', `${title}：${sub}`);
        el.innerHTML = `<span class="pin"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON['l-' + ph] || ICON['l-none']}</svg><i class="bdg">${landChip(ld)}</i></span><span class="lab">${title}<small>${sub}</small></span>`;
        el.addEventListener('click', e => { e.stopPropagation(); select(rec, true); }); host.appendChild(el); markers.push({ el, rec, kind: 'prop', land: true, prio: (mine ? 2.6 : 1.6) + (ph === 'halt' ? 0.5 : 0), v: new THREE.Vector3(...rec.top) }); return; }
      el.className = 'mk ' + (kind === 'landmark' ? 'lm' : 'fac') + ' c-' + cat + ((f && f.owned) || (kind === 'prop' && ownedBySelf(rec.owner)) ? ' owned' : '') + (kind === 'prop' && relOf(rec.owner) === 'rival' ? ' c-rival' : '') + (kind === 'prop' ? ' small' : '');
      const badge = rec.status === 'construction' ? '<i class="bdg">建設中</i>' : rec.vacancy > 0 ? `<i class="bdg">空室${Math.round(rec.vacancy * 100)}%</i>` : rec.store && rec.store.open === false ? '<i class="bdg">閉店</i>' : '';
      const title = f ? f.name : kind === 'prop' ? (ownedBySelf(rec.owner) ? '自社の不動産' : (CS.entities[rec.owner] || {}).name || '他社の不動産') : rec.name, sub = f ? (f.sub || '') : kind === 'prop' ? rec.name : '';
      el.setAttribute('aria-label', title + (sub ? '：' + sub : ''));
      el.innerHTML = kind === 'landmark' ? `<span class="lab">${rec.name}</span>` : `<span class="pin"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[cat] || ICON.rival}</svg>${badge}</span><span class="lab">${title}<small>${sub}</small></span>`;
      el.addEventListener('click', e => { e.stopPropagation(); select(rec, true); });
      host.appendChild(el); markers.push({ el, rec, kind, prio, v: new THREE.Vector3(...rec.top) });
    };
    for (const { rec } of FAC) add(rec, 'fac', rec.fac.owned ? 3 : 2);
    for (const r of city.buildings) if (!r.fac && (r.vacant || (r.lot && r.lot.vacant)) && !(CE.ECON && !r.land)) add(r, 'land', 2); /* read-only: only parcels that carry a rev85 site get a land marker */
    for (const r of city.buildings) if (!r.fac && !(r.lot && r.lot.vacant) && (r.owner && (ownedBySelf(r.owner) || relOf(r.owner) === 'rival') || r.status || r.vacancy > 0 || r.store)) add(r, 'prop', ownedBySelf(r.owner) ? 2.5 : 1.5);
    for (const r of city.landmarks) if (!r.fac && r.kind === 'landmark') add(r, 'landmark', 1);
  }
  const pv = new THREE.Vector3();
  let hudCache = null, hudT = 0; const topHud = () => { const now = performance.now(); if (!hudCache || now - hudT > 1000) { const t = document.querySelector('.top'), b = document.querySelector('.bottom'), r = canvas.getBoundingClientRect(); hudCache = { top: t ? t.getBoundingClientRect().bottom - r.top : 0, bottom: b ? r.bottom - b.getBoundingClientRect().top : 0 }; hudT = now; } return hudCache; };
  function placeMarkers() {
    const show = st.markers, w = canvas.clientWidth, h = canvas.clientHeight, placed = [], hud = topHud();
    const zoomFar = camS.span > 1000, labelsOn = st.labels === 'on' || (st.labels === 'auto' && camS.span < 430);
    const list = markers.slice().sort((a, b) => (b.rec === sel.rec) - (a.rec === sel.rec) || b.prio - a.prio);
    for (const m of list) {
      pv.copy(m.v).project(cam); const x = (pv.x + 1) / 2 * w, y = (1 - pv.y) / 2 * h;
      let vis = show && x > -40 && x < w + 40 && y > -40 && y < h + 40 && !(zoomFar && m.kind === 'landmark');
      if (m.kind === 'landmark' && camS.span > 760) vis = false;
      const isSel = m.rec === sel.rec, lab = isSel || labelsOn || m.kind === 'landmark';
      const small = m.kind === 'prop' && !isSel; if (small && !m.land && camS.span > 520 && !lab) vis = vis && camS.span < 700;
      if (m.land) { m.el.classList.toggle('far', camS.span > 520 && !isSel); if (camS.span > 1700) vis = false; } /* P1: development status stays readable from afar (text chip, not colour alone) */
      const bw = m.kind === 'landmark' ? 110 : lab ? 150 : small ? 28 : 36, bh = lab ? 46 : small ? 30 : 36;
      const box = [x - (m.kind === 'landmark' ? bw / 2 : 18), y - bh, x - (m.kind === 'landmark' ? bw / 2 : 18) + bw, y];
      if (vis && !isSel && (y - bh < hud.top || y > h - hud.bottom)) vis = false; /* never under the HUD bars */
      if (vis && !isSel) for (const p of placed) if (box[0] < p[2] && p[0] < box[2] && box[1] < p[3] && p[1] < box[3]) { vis = false; break; }
      if (vis) placed.push(box);
      m.el.classList.toggle('hide', !vis); m.el.classList.toggle('sel', isSel); m.el.classList.toggle('lbl', lab);
      if (vis) m.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
    }
  }

  /* ---------- selection & panels ---------- */
  function clearOcc() { CE.occ.n.value = 0; }
  function clearSelection() { clearOcc(); if (sel.box) { scene.remove(sel.box); sel.box.geometry.dispose(); sel.box.material.dispose(); sel.box = null; } if (sel.ring) { scene.remove(sel.ring); sel.ring.geometry.dispose(); sel.ring.material.dispose(); sel.ring = null; } if (sel.outline) { scene.remove(sel.outline); sel.outline.geometry.dispose(); sel.outline.material.dispose(); sel.outline = null; } sel.rec = null; }
  function highlight(rec) {
    clearSelection(); sel.rec = rec; const [x0, y0, z0, x1, y1, z1] = rec.aabb;
    const g = new THREE.EdgesGeometry(new THREE.BoxGeometry(x1 - x0 + 1, y1 - y0 + 1, z1 - z0 + 1));
    sel.box = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: rec.fac && rec.fac.owned ? 0xe2b341 : 0x3fd0ff, transparent: true, opacity: 0.95, depthTest: false }));
    sel.box.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); sel.box.renderOrder = 10; scene.add(sel.box);
    const r = Math.max(x1 - x0, z1 - z0) * 0.72; sel.ring = new THREE.Mesh(new THREE.RingGeometry(r, r + 1.6, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: rec.fac && rec.fac.owned ? 0xe2b341 : 0x3fd0ff, transparent: true, opacity: 0.85, depthWrite: false }));
    sel.ring.position.set((x0 + x1) / 2, y0 + 0.3, (z0 + z1) / 2); scene.add(sel.ring); dirty = true;
    if (rec.lot && rec.lot.vacant) { /* the parcel's own outline (land has no building to box) */ const pts = rec.lot.poly.map(([x, z]) => new THREE.Vector3(x, rec.base + 0.35, z)); sel.outline = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true })); sel.outline.renderOrder = 12; scene.add(sel.outline); }
    setOcc(rec);
  }
  /* buildings standing between the camera and the selection are drawn see-through (screen-door), max 8 */
  function setOcc(rec) {
    const [x0, y0, z0, x1, y1, z1] = rec.aabb, d = new THREE.Vector3(Math.sin(camS.yaw) * Math.cos(camS.pitch), Math.sin(camS.pitch), Math.cos(camS.yaw) * Math.cos(camS.pitch)), r = new THREE.Ray(), bb = new THREE.Box3(), hitP = new THREE.Vector3();
    const pts = [[(x0 + x1) / 2, y1 * 0.25, (z0 + z1) / 2], [(x0 + x1) / 2, y1 * 0.6, (z0 + z1) / 2], [(x0 + x1) / 2, y1, (z0 + z1) / 2], [x0, y1 * 0.5, z1], [x1, y1 * 0.5, z0], [x1, y1 * 0.5, z1]];
    const hits = [];
    for (const o of city.buildings.concat(city.landmarks)) { if (o === rec) continue; const a = o.aabb; bb.min.set(a[0], a[1], a[2]); bb.max.set(a[3], a[4], a[5]); let best = 1e9;
      for (const p of pts) { r.origin.set(p[0], p[1], p[2]); r.direction.copy(d); if (r.intersectBox(bb, hitP)) best = Math.min(best, hitP.distanceTo(r.origin)); }
      if (best < 1e9 && a[4] > 6) hits.push([best, a]); }
    hits.sort((p, q) => p[0] - q[0]); const n = Math.min(8, hits.length);
    for (let i = 0; i < n; i++) { const a = hits[i][1]; CE.occ.a.value[i].set(a[0] - 0.6, a[1] - 0.5, a[2] - 0.6); CE.occ.b.value[i].set(a[3] + 0.6, a[4] + 12, a[5] + 0.6); }
    CE.occ.n.value = n; sel.occ = n; dirty = true;
  }
  function select(rec, focus) {
    if (!sel.prev) sel.prev = Object.assign({}, camS);
    highlight(rec);
    if (focus !== false) { const [x0, , z0, x1, y1, z1] = rec.aabb; tweenTo({ tx: (x0 + x1) / 2 + fwd.x * y1 * 0.35 / Math.tan(camS.pitch), tz: (z0 + z1) / 2 + fwd.z * y1 * 0.35 / Math.tan(camS.pitch), span: CE.clamp(Math.max(x1 - x0, z1 - z0, y1) * 2.6, 170, 520) }, 650); }
    openPanel(rec);
  }
  function openPanel(rec) {
    const p = $('#panel'), f = rec.fac;
    const rows = [];
    if (rec.kind && CE.TYPE_NAMES[rec.kind]) rows.push(['建物', CE.TYPE_NAMES[rec.kind]]); else if (rec.kind === 'landmark') rows.push(['建物', 'ランドマーク']); else if (rec.kind === 'station') rows.push(['建物', '鉄道駅']);
    if (rec.floors && rec.kind !== 'house') rows.push(['階数', rec.floors + '階']);
    if (rec.h) rows.push(['高さ', Math.round(rec.h) + ' m']);
    if (rec.district) rows.push(['地区', rec.district]);
    const ent = rec.owner && CS.entities[rec.owner]; rows.push(['所有', ent ? ent.name : f && f.cat === 'rival' ? 'ライバル企業' : rec.kind === 'landmark' ? '—' : '不明（他社）']);
    if (rec.status === 'construction') rows.push(['状態', '建設中（完成後：' + (CE.TYPE_NAMES[rec.planned] || rec.planned) + '）']); else if (rec.vacancy > 0) rows.push(['空室', Math.round(rec.vacancy * 100) + '%（テナント募集中）']);
    if (rec.store) rows.push(['店舗', rec.store.brand + (rec.store.open === false ? '（閉店）' : '（営業中）')]);
    if (rec.lot && rec.lot.vacant) { const ld = rec.land || { phase: 'none' }, ph = ld.phase, ZN = { com: '商業地', res: '住宅地', ind: '工業地' };
      rows.length = 0; rows.push(['状態', `<span class="lstate ph-${ph}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON['l-' + ph] || ICON['l-none']}</svg>${LAND_PH[ph] || ph}${ph === 'build' || ph === 'halt' ? `（${STAGE_TXT[ld.stage] || ''}・${Math.round((ld.progress || 0) * 100)}%）` : ''}</span>`]);
      rows.push(['都市・地区', `${PROFILE.name}・${rec.district}`]); rows.push(['用途地域', ZN[ld.zone || rec.zone] || '—']); rows.push(['面積', CE.ECON && ld.area && ld.area !== rec.area ? `経済 ${ld.area.toLocaleString()} m²（変えない）／地図 ${rec.area.toLocaleString()} m²（間口 ${rec.lotW} m × 奥行 ${rec.lotD} m）` : `${(ld.area || rec.area).toLocaleString()} m²（間口 ${rec.lotW} m × 奥行 ${rec.lotD} m）`]);
      if (ld.far) rows.push(['容積率', Math.round(ld.far * 100) + '%（経済側の値）']);
      const owner = ld.owner ? (CS.entities[ld.owner] ? CS.entities[ld.owner].name : ld.owner) : '—（売り出し' + (ld.listed !== false && ph === 'none' ? '中' : 'なし') + '）'; rows.push(['土地の所有', owner]);
      if (ph === 'done' || ph === 'sold') rows.push(['建物の所有', ld.buildingOwner ? (CS.entities[ld.buildingOwner] || {}).name || ld.buildingOwner : '—']);
      if (ld.kindName) rows.push(['計画', `${ld.kindName}・延床 ${(ld.gfa || 0).toLocaleString()} m²${rec.proj ? `・地図上 ${rec.proj.floors}階${rec.proj.capped ? '（高さ制限で表示を調整）' : ''}` : ''}`]);
      if (ph === 'none') rows.push(['取引', ld.listed === false ? '売り出しなし' : '売り出し中（取得は「用地」から）']);
      if (rec.buildingId) rows.push(['ID', `<small class="ids">${rec.parcelId}<br>${rec.buildingId}</small>`]); else rows.push(['ID', `<small class="ids">${rec.parcelId}<br>建物なし（buildingId: null）</small>`]);
    } else if (rec.parcelId) rows.push(['ID', `<small class="ids">${rec.parcelId}<br>${rec.buildingId}${f ? '<br>facility: ' + f.id : ''}</small>`]);
    p.querySelector('.p-cat').textContent = rec.lot && rec.lot.vacant ? (rec.vacant ? '更地' : '開発用地') : f ? ({ own: '自社', store: '店舗', bank: '銀行', exchange: '証券取引所', ib: '投資銀行', pe: 'PEファンド', vc: 'VCファンド', re: '不動産会社', rival: '他社本社', factory: '工場', home: '自宅', news: '新聞社', station: '空港・駅' })[f.cat] || '' : rec.kind === 'landmark' ? 'ランドマーク' : '建物';
    p.querySelector('.p-title').textContent = f ? (f.sub || f.name) : rec.name;
    p.querySelector('.p-rows').innerHTML = rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    const acts = p.querySelector('.p-acts'); acts.innerHTML = '';
    if (hooks.panel) hooks.panel(rec, acts, p); else
    (f ? f.fn : ['建物の情報']).forEach((fn, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn' + (i === 0 ? ' primary' : ''); b.textContent = fn + (f ? 'を開く' : ''); b.addEventListener('click', () => { CityMap._emit(f ? f.id : rec.id, fn, { parcelId: rec.parcelId, buildingId: rec.buildingId }); toast(`試作：ここから本編の「${fn}」画面に接続します`); }); acts.appendChild(b); });
    p.classList.toggle('owned', !!(f && f.owned)); p.hidden = false; $('#app').classList.add('panel-open'); requestAnimationFrame(() => p.classList.add('open'));
  }
  function closePanel() {
    const p = $('#panel'); p.classList.remove('open'); $('#app').classList.remove('panel-open'); setTimeout(() => { if (!p.classList.contains('open')) p.hidden = true; }, 220);
    clearSelection(); if (sel.prev) { tweenTo(sel.prev, 600); sel.prev = null; } dirty = true;
  }
  $('#panel-close').addEventListener('click', closePanel);
  window.addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('#panel').hidden) closePanel(); else closeSheets(); } });
  /* picking: ray against each building's oriented box (rotated lots stay tight); if nothing is hit, the nearest
     building top within 24 px is taken, so low houses and small shops stay easy to tap */
  const ob = new THREE.Box3(), lo = new THREE.Vector3(), ld = new THREE.Vector3(), hp = new THREE.Vector3();
  function pick(px, py) {
    const r = canvas.getBoundingClientRect(); ndc.set((px - r.left) / r.width * 2 - 1, -(py - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, cam);
    let best = null, bt = 1e12; const o = ray.ray.origin, d = ray.ray.direction;
    for (const rec of city.buildings.concat(city.landmarks)) {
      const a = rec.aabb; ob.min.set(a[0], a[1], a[2]); ob.max.set(a[3], a[4], a[5]); if (!ray.ray.intersectsBox(ob)) continue;
      let t;
      if (rec.obb) { const B = rec.obb, c = Math.cos(-B.rot), s2 = Math.sin(-B.rot), tx = o.x - B.cx, tz = o.z - B.cz; lo.set(tx * c + tz * s2, o.y, -tx * s2 + tz * c); ld.set(d.x * c + d.z * s2, d.y, -d.x * s2 + d.z * c); const r2 = new THREE.Ray(lo, ld); ob.min.set(-B.w / 2, a[1], -B.d / 2); ob.max.set(B.w / 2, a[4], B.d / 2); if (!r2.intersectBox(ob, hp)) continue; t = hp.distanceTo(lo); }
      else { ray.ray.intersectBox(ob, hp); t = hp.distanceTo(o); }
      if (t < bt) { bt = t; best = rec; }
    }
    if (best) return best;
    let bd = 24; for (const rec of city.buildings) { pv.set(rec.top[0], rec.top[1] - 4, rec.top[2]).project(cam); const x = (pv.x + 1) / 2 * r.width + r.left, y = (1 - pv.y) / 2 * r.height + r.top, dd = Math.hypot(x - px, y - py); if (dd < bd) { bd = dd; best = rec; } }
    return best;
  }

  /* ---------- input: one-finger pan, pinch zoom + twist rotate, two-finger tilt, wheel, right-drag ---------- */
  const ptr = new Map(); let gest = null, moved = 0, downT = 0, vel = { x: 0, y: 0 }, lastMove = 0;
  canvas.addEventListener('pointerdown', e => { try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* synthetic or already released pointer */ } ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button }); tw = null; vel = { x: 0, y: 0 };
    if (ptr.size === 1) { moved = 0; downT = performance.now(); gest = { mode: e.button === 2 || e.shiftKey ? 'orbit' : 'pan' }; }
    if (ptr.size === 2) { const [a, b] = [...ptr.values()]; gest = { mode: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y), ang: Math.atan2(b.y - a.y, b.x - a.x), my: (a.y + b.y) / 2 }; moved = 99; } });
  canvas.addEventListener('pointermove', e => {
    const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (!gest) return;
    if (gest.mode === 'pan' && ptr.size === 1 && moved > 6) { pan(dx, dy); const now = performance.now(), k = Math.max(1, now - lastMove); vel = { x: dx / k * 16, y: dy / k * 16 }; lastMove = now; }
    else if (gest.mode === 'orbit') { rotateAt(-dx * 0.006); camS.pitch -= dy * 0.004; applyCam(); }
    else if (gest.mode === 'pinch' && ptr.size === 2) {
      const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y), ang = Math.atan2(b.y - a.y, b.x - a.x), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      if (gest.d > 0) zoomAt(gest.d / d, mx, my);
      let da = ang - gest.ang; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.abs(da) > 0.004) rotateAt(-da, mx, my);
      const dyy = my - gest.my; if (Math.abs(dyy) > 0 && Math.abs(d - gest.d) < 4) { camS.pitch -= dyy * 0.004; applyCam(); }
      gest.d = d; gest.ang = ang; gest.my = my;
    }
  });
  const end = e => {
    const p = ptr.get(e.pointerId); if (!p) return; ptr.delete(e.pointerId);
    if (ptr.size === 0) { if (gest && gest.mode === 'pan' && moved <= 8 && performance.now() - downT < 450 && p) { const r = pick(p.x, p.y); if (r && hooks.pickMode) { const f = hooks.pickMode; f(r); } else if (r) select(r, true); } else if (gest && gest.mode === 'pan' && Math.hypot(vel.x, vel.y) > 0.5) inertia(); gest = null; }
    else if (ptr.size === 1) { gest = { mode: 'pan' }; moved = 99; }
  };
  canvas.addEventListener('pointerup', end);
  /* pointercancel (iOS system gesture, call, notification): forget the gesture, never treat it as a tap */
  canvas.addEventListener('pointercancel', e => { ptr.delete(e.pointerId); if (ptr.size === 0) gest = null; else { gest = { mode: 'pan' }; moved = 99; } });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => { e.preventDefault(); tw = null; if (e.ctrlKey) zoomAt(Math.exp(e.deltaY * 0.01), e.clientX, e.clientY); else zoomAt(Math.exp(e.deltaY * 0.0015), e.clientX, e.clientY); }, { passive: false });
  function inertia() { let v = Object.assign({}, vel); const f = () => { if (ptr.size || tw) return; v.x *= 0.9; v.y *= 0.9; pan(v.x, v.y); if (Math.hypot(v.x, v.y) > 0.3) requestAnimationFrame(f); }; requestAnimationFrame(f); }
  /* iOS: keep the page itself from zooming */
  document.addEventListener('gesturestart', e => e.preventDefault());

  /* ---------- HUD controls ---------- */
  const on = (id, fn) => $(id).addEventListener('click', fn);
  on('#zin', () => { tw = null; tweenTo({ span: camS.span / 1.6 }, 300); });
  on('#zout', () => { tw = null; tweenTo({ span: camS.span * 1.6 }, 300); });
  on('#rotl', () => tweenTo({ yaw: Math.round((camS.yaw - Math.PI / 2) / (Math.PI / 4)) * Math.PI / 4 }, 600));
  on('#rotr', () => tweenTo({ yaw: Math.round((camS.yaw + Math.PI / 2) / (Math.PI / 4)) * Math.PI / 4 }, 600));
  const TILTS = [Math.atan(0.5), Math.atan(1 / Math.SQRT2), Math.PI / 4, Math.PI / 3];
  on('#tilt', () => { const i = TILTS.findIndex(t => Math.abs(t - camS.pitch) < 0.03); tweenTo({ pitch: TILTS[(i + 1) % TILTS.length] }, 500); toast('カメラ角度 ' + Math.round(TILTS[(i + 1) % TILTS.length] * 180 / Math.PI * 10) / 10 + '°'); });
  on('#fit', fitAll);
  on('#reset', () => { closePanelQuiet(); tweenTo(HOME, 700); });
  on('#mkt', () => { st.markers = !st.markers; persist(); syncSettings(); dirty = true; });
  function closePanelQuiet() { const p = $('#panel'); p.classList.remove('open'); $('#app').classList.remove('panel-open'); p.hidden = true; clearSelection(); sel.prev = null; }
  let week = 1; const dateTxt = () => `2027年1月 第${week}週`;
  on('#next', () => { if (hooks.onWeek) return hooks.onWeek(); week++; if (week > 4) week = 1; $('#date').textContent = dateTxt(); toast('1週進めました（試作：経済エンジンは未接続）'); CityMap._emit('nextWeek'); });
  on('#bell', () => { if (hooks.bell) hooks.bell(); else toggleSheet('#notes'); });
  on('#world', () => { if (hooks.world) hooks.world(); else toggleSheet('#worldsheet'); });
  on('#gear', () => toggleSheet('#settings'));
  document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', closeSheets));
  function toggleSheet(id) { const s = $(id), open = s.hidden; closeSheets(); s.hidden = !open; }
  function closeSheets() { document.querySelectorAll('.sheet').forEach(s => s.hidden = true); }
  /* settings */
  function syncSettings() {
    document.querySelectorAll('[data-style]').forEach(b => b.setAttribute('aria-pressed', b.dataset.style === st.style));
    document.querySelectorAll('[data-time]').forEach(b => b.setAttribute('aria-pressed', b.dataset.time === st.time));
    document.querySelectorAll('[data-labels]').forEach(b => b.setAttribute('aria-pressed', b.dataset.labels === st.labels));
    document.querySelectorAll('[data-quality]').forEach(b => b.setAttribute('aria-pressed', b.dataset.quality === quality));
    $('#opt-markers').checked = st.markers; $('#opt-anim').checked = st.anim; $('#opt-fps').checked = st.fps;
    $('#mkt').setAttribute('aria-pressed', st.markers); $('#markers').hidden = !st.markers; $('#fpsbox').hidden = !st.fps;
  }
  document.querySelectorAll('[data-style]').forEach(b => b.addEventListener('click', () => { if (st.style === b.dataset.style) return; st.style = b.dataset.style; persist(); syncSettings(); build(st.style); }));
  document.querySelectorAll('[data-time]').forEach(b => b.addEventListener('click', () => { st.time = b.dataset.time; persist(); syncSettings(); applyLight(); }));
  document.querySelectorAll('[data-labels]').forEach(b => b.addEventListener('click', () => { st.labels = b.dataset.labels; persist(); syncSettings(); dirty = true; }));
  document.querySelectorAll('[data-quality]').forEach(b => b.addEventListener('click', () => { quality = b.dataset.quality; dpr = quality === 'high' ? DPR_MAX : quality === 'low' ? 1 : Math.min(DPR_MAX, mobile ? 1.6 : 2); renderer.setPixelRatio(dpr); resize(); applyLight(); syncSettings(); }));
  $('#opt-markers').addEventListener('change', e => { st.markers = e.target.checked; persist(); syncSettings(); dirty = true; });
  $('#opt-anim').addEventListener('change', e => { st.anim = e.target.checked; if (rt) rt.animate = st.anim; persist(); syncSettings(); });
  $('#opt-fps').addEventListener('change', e => { st.fps = e.target.checked; syncSettings(); });
  let toastT = 0; function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.hidden = true, 250); }, 2400); }

  /* ---------- resize & loop with adaptive resolution ---------- */
  function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; renderer.setSize(w, h, false); applyCam(); }
  new ResizeObserver(resize).observe(canvas);
  const perf = { fps: 0, ms: 0, dpr, calls: 0, tris: 0, gen: 0 };
  let last = performance.now(), acc = 0, frames = 0, slow = 0, fast = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden || !city) { last = now; return; }
    const dt = (now - last) / 1000; last = now; stepTween(now);
    if (LM.pending) updateLOD();
    if (occDirty && sel.rec && !tw && now - occT > 120) { occDirty = false; occT = now; setOcc(sel.rec); }
    if (window.__city.forceDirty) dirty = true;
    if (window.__city.onFrame) window.__city.onFrame(now);
    if (rt && (st.anim || CE.night.value > 0)) { rt.update(dt, camS.span > 0 ? 620 / camS.span : 1); rt.setNight(CE.night.value, 620 / camS.span); dirty = true; }
    if (!dirty) return;
    renderer.render(scene, cam); dirty = false; placeMarkers(); LM.other = Math.max(0, renderer.info.render.triangles - LM.stats.tris); if (LODMODE === 'chunk' && LM.stats.tris + LM.other > LM.target + 8000 && LM.stats.tris > 70000) LM.pending = true;
    acc += dt; frames++;
    if (acc > 1) { perf.fps = Math.round(frames / acc); perf.ms = Math.round(acc / frames * 1000); perf.calls = renderer.info.render.calls; perf.tris = renderer.info.render.triangles; perf.dpr = dpr; acc = 0; frames = 0;
      if (quality === 'auto' && st.anim && !st.benchLock) { if (perf.fps < 28) slow++; else slow = 0; if (perf.fps > 55) fast++; else fast = 0; if (slow >= 2 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); renderer.setPixelRatio(dpr); resize(); slow = 0; } if (fast >= 4 && dpr < Math.min(DPR_MAX, mobile ? 1.6 : 2)) { dpr = Math.min(DPR_MAX, dpr + 0.25); renderer.setPixelRatio(dpr); resize(); fast = 0; } }
      if (st.fps) $('#fpsbox').textContent = `${perf.fps} fps · ${perf.ms} ms · DPR ${dpr} · ${perf.calls} draw · ${(perf.tris / 1000).toFixed(0)}k tri · LOD ${LM.stats.L.join('/')}${LM.stats.super ? ' +' + LM.stats.super + 'S' : ''}`; }
  }

  /* app to the background and back (iOS Safari tab switch, lock screen, bfcache) */
  const wake = () => { last = performance.now(); if (renderer.getContext().isContextLost()) return; renderer.shadowMap.needsUpdate = true; dirty = true; if (city) updateLOD(); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); else { ptr.clear(); gest = null; } });
  window.addEventListener('pageshow', wake);

  /* ---------- applying state changes: rebuild only the chunks that hold the changed parcels ---------- */
  /* chunk rebuild metrics (PERF-02): how many chunks, how long, per refresh */
  const RB = { refreshes: 0, chunks: 0, ms: 0, maxMs: 0, last: null };
  function swap(ch) {
    for (const c of ch) { for (const m of c.old) { city.root.remove(m); if (!c.disposed) m.geometry.dispose(); } for (const m of c.fresh) { m.visible = false; city.root.add(m); } }
    if (rt) { rt.setTrees(city.trees); rt.setParked(city.cars); }
    applyLOD(); updateLOD(); renderer.shadowMap.needsUpdate = true;
  }
  function refresh(pids) {
    if (!city) return;
    if (pids && pids.length) {
      const t0 = performance.now(), ch = city.rebuildParcels(pids); swap(ch);
      const ms = performance.now() - t0, n = ch.filter(c => !/^S/.test(c.key)).length; RB.refreshes++; RB.chunks += n; RB.ms += ms; RB.maxMs = Math.max(RB.maxMs, ms); RB.last = { chunks: n, supers: ch.length - n, ms: +ms.toFixed(1), parcels: pids.length };
    }
    const selPid = sel.rec && sel.rec.parcelId; resolveFacilities(); buildMarkers(); saveState(); if (hooks.afterRefresh) hooks.afterRefresh();
    if (selPid) { const r = city.recByParcel(selPid); if (r) { sel.rec = r; openPanel(r); } }
    dirty = true;
  }
  const pidOf = id => { if (!city || !id) return null; if (city.lots.some(l => l.id === id)) return id; const m = /^B:(.+):\d+$/.exec(id); if (m) return m[1]; const f = FAC.find(q => q.f.id === id); if (f) return f.rec.parcelId || f.f.anchorId; return null; };
  const lotOf = pid => city.lots.find(l => l.id === pid);
  const anchorOf = pid => { const l = lotOf(pid); return l ? { x: +l.cx.toFixed(2), z: +l.cz.toFixed(2) } : null; };
  const pub = r => r && JSON.parse(JSON.stringify({ parcelId: r.parcelId, buildingId: r.buildingId, districtId: PROFILE.id + ':' + r.districtId, subAreaId: r.subAreaId, modelId: r.modelId, type: r.kind, floors: r.floors, height: Math.round(r.h), owner: r.owner || null, status: r.status, vacancy: r.vacancy, store: r.store, facilityId: r.fac ? r.fac.id : null, vacant: !!r.vacant, landPhase: r.land ? r.land.phase : (r.vacant ? 'none' : null) }));


  /* ---------- Phase 4: land life cycle. The map DRAWS the economy's land state; it never decides it. ----------
     Land events are state events with a revision (rev) that only grows: an event older than what a parcel
     already shows is ignored (never a roll-back); an unknown parcel is rejected and NOT marked applied (so a
     retry after the map catches up works); topology (split / merge) is derived from the economy's site record
     and logged in CS.topo with fresh parcel IDs (never reused). See docs/LAND-LIFECYCLE.md. */
  /* short status text on the land marker (text + colour + icon, so it never relies on colour alone) */
  const landChip = ld => { const ph = ld.phase, pct = Math.round((ld.progress || 0) * 100); return ({ none: ld.listed ? '売出中' : '更地', dd: '調査中', land: '保有地', build: '建設中 ' + pct + '%', halt: '⛔中断 ' + pct + '%', done: '✓完成', sold: '売却済', group: 'グループ' })[ph] || ph; };
  const LAND_PH = { none: '未取得', dd: '権利調査中', land: '保有・着工可能', build: '建設中', halt: '工事中断', done: '完成・保有（賃貸）', sold: '完成・売却済み', group: '統合（非隣接・グループ）' };
  const STAGE_TXT = { found: '整地・基礎', frame: '躯体', finish: '仕上げ' };
  const stageOf = p => p < 0.25 ? 'found' : p < 0.7 ? 'frame' : 'finish';
  const liveLot = pid => city && city.lots.find(l => l.id === pid);
  /* follow retired IDs forward: a merge has one successor; a split has two (part picks one) */
  function resolvePid(pid, part) { let p = pid, n = 0; while (p && !liveLot(p) && city.retired[p] && n++ < 32) { const r = city.retired[p]; if (r.into.length === 1) p = r.into[0]; else if (part) { p = r.into[part - 1]; part = null; } else return null; } return liveLot(p) ? p : null; }
  const newPid = pid => { const l = liveLot(pid); return `${PROFILE.id}.${l ? l.districtId : 'x'}.t${++CS.tseq}`; };
  function retireParcel(old, into, op) { const ov = CS.parcels[old]; if (ov) { CS.history.push({ n: ++CS.seq, kind: 'parcelRetired', parcelId: old, into, op, data: ov }); delete CS.parcels[old]; } else CS.note('parcelRetired', { parcelId: old, into, op }); }
  function topology(op) { /* live split / merge: the generator checks it atomically; on success only the touched chunks are rebuilt */
    const t0 = performance.now(), r = city.applyTopology(op); if (!r.ok) return r;
    op.anchors = r.born.map(anchorOf); CS.topo.push(op); swap(r.changes);
    const olds = op.op === 'split' ? [op.pid] : op.pids; for (const o of olds) retireParcel(o, r.born, op.op);
    for (const b of r.born) CS.patchParcel(b, {}, anchorOf(b));
    RB.topo = (RB.topo || 0) + 1; RB.last = { topo: op.op, chunks: r.chunks.length, ms: +(performance.now() - t0).toFixed(1) }; return r;
  }
  const visKey = ld => !ld ? 'v' : [ld.phase, ld.kind || '', ld.gfa || 0, ld.gen || 0, ld.phase === 'build' || ld.phase === 'halt' ? Math.floor((ld.progress || 0) * 20) : 0, ld.owner || ''].join(':');
  /* one land STATE event -> the parcel(s). Returns { ok, stale, reason, pids } */
  function applyLand(e, opts) {
    const force = opts && opts.force, parts = Array.isArray(e.parcels) ? e.parcels : []; if (!parts.length) return { ok: false, reason: 'no-parcel' };
    const res = parts.map(q => resolvePid(q, parts.length === 1 ? e.part : null)), needSplit = parts.length === 1 && e.part && liveLot(parts[0]);
    if (res.some(q => !q)) return { ok: false, reason: 'unknown-parcel' };
    const cur = [...new Set(res.filter(Boolean))];
    if (!force) for (const q of cur) { const ld = (CS.parcels[q] || {}).land; if (ld && ld.rev >= e.rev) return { ok: true, stale: true, pids: [] }; }
    const touched = new Set(); let target;
    if (needSplit) { /* QA split: the economy split this site; draw the halves */
      const pid = parts[0], ids = [newPid(pid), newPid(pid)], r = topology({ op: 'split', pid, ids, n: CS.tseq });
      if (!r.ok) { CS.tseq -= 2; return { ok: false, reason: 'topology-' + r.error }; } target = ids[e.part - 1]; ids.forEach(i => touched.add(i));
      const sib = ids[2 - e.part], pl = (CS.parcels[sib] || {}); if (!pl.land) CS.patchParcel(sib, { owner: e.owner || null, land: { phase: 'land', rev: 0, pending: true } }, anchorOf(sib)); /* the other half's own event follows */
    } else if (cur.length >= 2) { /* assembled land: merge neighbours into one parcel; land that does not touch stays a group (never invented) */
      let list = cur.slice(), merged = true;
      while (merged && list.length > 1) { merged = false; for (let i = 0; i < list.length && !merged; i++) for (let j = i + 1; j < list.length && !merged; j++) if (city.adjacent(list[i], list[j])) { const id = newPid(list[i]), r = topology({ op: 'merge', pids: [list[i], list[j]], id, n: CS.tseq }); if (r.ok) { list = list.filter((_, k) => k !== i && k !== j).concat([id]); merged = true; } else CS.tseq--; } }
      target = list[0]; list.forEach(q => touched.add(q));
      if (list.length > 1) { CS.groups[e.siteId] = { parcels: list.slice(), primary: target, adjacent: false }; for (const q of list.slice(1)) CS.patchParcel(q, { owner: e.owner || null, land: { phase: 'group', primary: target, rev: e.rev, siteId: e.siteId, devId: e.devId } }, anchorOf(q)); }
      else delete CS.groups[e.siteId];
    } else target = cur[0];
    const prev = (CS.parcels[target] || {}).land || null;
    let gen = prev ? prev.gen || 0 : 0;
    if (e.buildKey) { if (!CS.builds[e.buildKey]) { CS.builds[e.buildKey] = (CS.gens[target] || 0) + 1; CS.gens[target] = CS.builds[e.buildKey]; CS.note('buildingStarted', { parcelId: target, buildingId: 'B:' + target + ':' + CS.builds[e.buildKey] }); } gen = CS.builds[e.buildKey]; }
    else if (prev && prev.gen && (prev.phase === 'done' || prev.phase === 'sold' || prev.phase === 'build' || prev.phase === 'halt')) { CS.note('buildingRetired', { parcelId: target, buildingId: 'B:' + target + ':' + prev.gen, cause: e.cause || null }); gen = 0; }
    const land = { phase: e.gone ? 'none' : e.phase, rev: e.rev, siteId: e.siteId, devId: e.devId, zone: e.zone, area: e.area, far: e.far, listed: !!e.listed, priceMock: e.priceMock, owner: e.gone ? null : e.owner || null, ready: e.ready, kind: e.kind || null, kindName: e.kindName || null, grade: e.grade || null, gfa: e.gfa || null, cost: e.cost || null, spent: e.spent || 0, progress: e.progress || 0,
      stage: e.phase === 'build' || e.phase === 'halt' ? stageOf(e.progress || 0) : null, doneWeek: e.doneWeek || null, weeks: e.weeks || null, how: e.how || null, halt: e.halt || 0, qaHalt: !!e.qaHalt, gen, propId: e.propId || null, buildingOwner: e.buildingOwner || null, merged: e.merged || 0, cause: e.cause || null, week: e.week };
    const before = visKey(prev); CS.patchParcel(target, { owner: land.owner, land }, anchorOf(target));
    CS.links['site:' + e.siteId] = target; if (e.devId != null) CS.links['dev:' + e.devId] = target; if (e.propId) CS.links['prop:' + e.propId] = target; if (e.retiredSite) CS.links['site:' + e.retiredSite] = target;
    if (before !== visKey(land) || touched.size) touched.add(target); else if (!touched.size) touched.add('#' + target); /* '#': state changed, model unchanged (no rebuild) */
    return { ok: true, pids: [...touched] };
  }
  /* the land snapshot from the economy replaces what the map shows (after a load, a missed event, or a desync) */
  function resyncLand(snap) {
    if (!snap || !Array.isArray(snap.sites)) return { ok: false, reason: 'no-snapshot' };
    /* a split / merge the economy no longer has (e.g. an older save of the map) cannot be kept: the parcels are rebuilt
       from the profile and the snapshot's own topology is applied again. Parcel IDs made before stay retired (tseq is kept). */
    const implied = op => snap.sites.some(e => op.op === 'merge' ? op.pids.every(q => e.parcels.includes(q) || (city.retired[q] && city.retired[q].op === 'split' && e.parcels.includes(city.retired[q].from))) || e.parcels.length > 1 : e.part && e.parcels[0] === op.pid);
    if ((CS.topo || []).length && !CS.topo.every(implied)) { const n = CS.topo.length; CS.topo = []; CS.note('topologyReset', { ops: n, reason: 'resync' }); clearPreview(); return build(st.style).then(() => Object.assign(resyncLand(snap), { regenerated: true })); }
    const prevLand = Object.entries(CS.parcels).filter(([, p]) => p.land).map(([k]) => k), touched = new Set(prevLand), rejected = [];
    for (const k of prevLand) { const p = CS.parcels[k]; delete p.land; p.owner = null; }
    CS.groups = {};
    for (const e of snap.sites) { const r = applyLand(Object.assign({}, e, { rev: snap.landRev }), { force: true }); if (!r.ok) rejected.push({ siteId: e.siteId, reason: r.reason }); else r.pids.forEach(q => touched.add(q.replace(/^#/, ''))); }
    CS.landRev = snap.landRev; CS.note('resync', { landRev: snap.landRev, sites: snap.sites.length, rejected: rejected.length });
    refresh([...touched].filter(liveLot)); return { ok: true, rejected, parcels: touched.size };
  }
  function getParcel(id) {
    if (!city) return null; const pid = pidOf(id) || id, l = liveLot(pid);
    if (!l) { const r = city.retired[pid]; if (!r) return null; return { parcelId: pid, retired: true, op: r.op, successors: r.into.slice(), area: r.area, history: CS.history.filter(h => h.parcelId === pid).map(h => ({ kind: h.kind, into: h.into })) }; }
    const rec = city.recByParcel(pid), ov = CS.parcel(pid) || {}, ld = ov.land || null, grp = Object.entries(CS.groups).find(([, g]) => g.parcels.includes(pid));
    return JSON.parse(JSON.stringify({ parcelId: pid, cityId: PROFILE.id, gameCityId: PROFILE.gameCityId || null, districtId: PROFILE.id + ':' + l.districtId, subAreaId: l.dist.parent ? l.dist.id : null,
      vacant: !!(rec && rec.vacant), qaSite: l.siteKey || null, buildingId: rec ? rec.buildingId : null, modelId: rec ? rec.modelId : null, type: rec ? rec.kind : null,
      area: Math.round(l.w * l.d), frontage: +l.w.toFixed(1), depth: +l.d.toFixed(1), zone: l.zone || null, heightCap: l.zd.height && l.zd.height.cap || null,
      landOwner: ld ? ld.owner : (rec ? rec.owner || null : null), buildingOwner: rec && rec.buildingId ? (ld ? ld.buildingOwner || ld.owner : rec.owner || null) : null, operator: rec && rec.store ? rec.store.facilityId || null : null, facilityId: rec && rec.fac ? rec.fac.id : null,
      land: ld, group: grp ? { groupId: grp[0], parcels: grp[1].parcels, primary: grp[1].primary } : null, origin: l.origin || null,
      links: Object.entries(CS.links).filter(([, v]) => v === pid).map(([k]) => k), generationMax: CS.gens[pid] || 0 }));
  }
  /* plan preview: a translucent ghost of what the economy's plan would build (no state change, cancellable) */
  const PV = { meshes: [], line: null, pid: null, fit: null };
  function clearPreview() { for (const m of PV.meshes) { scene.remove(m); m.geometry.dispose(); } if (PV.mat) { PV.mat.dispose(); PV.mat = null; } if (PV.line) { scene.remove(PV.line); PV.line.geometry.dispose(); PV.line.material.dispose(); PV.line = null; } PV.meshes = []; PV.pid = null; PV.fit = null; dirty = true; }
  function previewPlan(id, plan) {
    clearPreview(); const pid = pidOf(id) || id; if (!plan || !plan.gfa || !liveLot(pid)) return null;
    const r = city.previewPlan(pid, plan.kind, plan.gfa); if (!r) return null;
    PV.mat = new THREE.MeshBasicMaterial({ color: r.fit.ok ? 0x56d68a : 0xf2b84b, transparent: true, opacity: 0.42, depthWrite: false });
    for (const m of r.meshes) { m.material = PV.mat; m.castShadow = false; m.receiveShadow = false; m.renderOrder = 6; scene.add(m); PV.meshes.push(m); }
    const pts = r.poly.map(([x, z]) => new THREE.Vector3(x, r.base + 0.5, z)); PV.line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: r.fit.ok ? 0x56d68a : 0xf2b84b, depthTest: false, transparent: true }));
    PV.line.renderOrder = 11; scene.add(PV.line); PV.pid = pid; PV.fit = r.fit; dirty = true; return r.fit;
  }

  /* ---------- public API for a game (and for tests) ---------- */
  const listeners = [];
  window.CityMap = {
    version: '4.0',
    onOpen(fn) { listeners.push(fn); }, _emit(id, fn, info) { listeners.forEach(f => { try { f(id, fn, info); } catch (e) { /* listener error */ } }); },
    setHud(o) { if (o.date) $('#date').textContent = o.date; if (o.cash) $('#cash').textContent = o.cash; if (o.nw) $('#nw').textContent = o.nw; },
    cityId: () => PROFILE.id,
    getCity: () => ({ cityId: PROFILE.id, name: PROFILE.name, layoutVersion: PROFILE.layoutVersion, districts: PROFILE.districts.filter(d => !d.parent).map(d => ({ districtId: PROFILE.id + ':' + d.id, name: d.name, role: d.role, core: !!d.core })) }),
    getDistrictStats: () => city ? city.districtStats() : [],
    /* parcels / buildings: filter by districtId ('tokyo:ginza'), type, owner (entityId) */
    getParcels(q) { q = q || {}; if (!city) return []; const did = q.districtId && q.districtId.split(':').pop(); return city.buildings.filter(r => (!did || r.districtId === did) && (!q.type || r.kind === q.type) && (q.owner === undefined || r.owner === q.owner)).map(pub); },
    getBuildings(q) { return this.getParcels(q).filter(b => b.buildingId); }, /* a vacant parcel has no building (buildingId null) */
    /* Phase 4: one parcel with its land state, owners and links (also answers for a retired parcel: its successors) */
    getParcel: id => getParcel(id),
    getSiteParcels: () => city ? city.lots.filter(l => l.vacant).map(l => getParcel(l.id)).filter(g => g && !g.retired) : [], /* every verification site, whatever its state (vacant, building, built) */
    getVacantParcels: () => city ? city.lots.filter(l => l.vacant).map(l => getParcel(l.id)).filter(g => g && !g.retired && !g.buildingId) : [], /* l.vacant marks a verification site; only those with no building right now are vacant */
    canSplit(id) { const pid = pidOf(id) || id; if (!city) return { ok: false, error: 'no-city' }; const e = city.topoCheck({ op: 'split', pid, ids: ['#chk1', '#chk2'] }); return { ok: !e, error: e || null }; },
    /* Phase 5 B0: where a rev85 site may stand. Verification sites (fixed zoning) + the development pool (car parks and lots
       under construction) + adjacent pairs of pool lots (one site drawn on two neighbouring lots). Computed once from the
       layout as generated, before any split / merge, so the list (and every candidate ID) is the same on every run. */
    getDevCandidates() {
      if (!city) return []; if (devCands && devCands.layout === PROFILE.layoutVersion) return JSON.parse(JSON.stringify(devCands.list));
      const base = city.lots.filter(l => !l.origin && (l.siteKey || l.pool)), list = [], did = l => l.districtId, cap = l => (l.zd.height && l.zd.height.cap) || null;
      for (const l of base) list.push({ id: l.id, parcels: [l.id], area: Math.round(l.w * l.d), frontage: +l.w.toFixed(1), depth: +l.d.toFixed(1), district: did(l), zone: l.siteKey ? l.zone : null, heightCap: cap(l), kind: l.siteKey ? 'qa-site' : 'pool-' + l.type });
      for (let i = 0; i < base.length; i++) for (let j = i + 1; j < base.length; j++) { const a = base[i], b = base[j]; if (!!a.siteKey !== !!b.siteKey || did(a) !== did(b) || (a.siteKey && a.zone !== b.zone) || !city.adjacent(a.id, b.id)) continue;
        const [x, y] = a.id < b.id ? [a, b] : [b, a]; list.push({ id: 'set:' + x.id + '+' + y.id, parcels: [x.id, y.id], area: Math.round(x.w * x.d + y.w * y.d), frontage: +(x.w + y.w).toFixed(1), depth: +Math.min(x.d, y.d).toFixed(1), district: did(x), zone: x.siteKey ? x.zone : null, heightCap: cap(x), kind: 'set' }); }
      /* Phase 5C OD5B-04, tier 2 (fallback only): large low-use lots (>= 1,200 m²) and rows of 3-8 side-by-side low-use lots
         (>= 450 m², one district, one street, aspect <= 8). Their parcels never overlap a tier-1 candidate, so a tier-1 placement can never change. */
      const low = city.lots.filter(l => !l.origin && l.pool2), aspect = (w, d) => Math.max(w, d) / Math.max(1, Math.min(w, d));
      for (const l of low) if (l.w * l.d >= 1200 && aspect(l.w, l.d) <= 8) list.push({ id: l.id, parcels: [l.id], area: Math.round(l.w * l.d), frontage: +l.w.toFixed(1), depth: +l.d.toFixed(1), district: did(l), zone: null, heightCap: cap(l), kind: 'pool2-' + l.type, tier: 2 });
      const right = l => { const c = Math.cos(l.rot), sn = Math.sin(l.rot); return low.filter(q => q.districtId === l.districtId && city.adjacent(l.id, q.id) && ((q.cx - l.cx) * c - (q.cz - l.cz) * sn) > 0).sort((a, b) => a.id < b.id ? -1 : 1)[0] || null; };
      for (const l of low) { const row = [l]; let w = l.w, a = l.w * l.d;
        for (let n = 2; n <= 8; n++) { const q = right(row[row.length - 1]); if (!q || row.includes(q)) break; row.push(q); w += q.w; a += q.w * q.d; const d = Math.min(...row.map(x => x.d));
          if (n >= 3 && a >= 450 && aspect(w, d) <= 8) { const ids = row.map(x => x.id); list.push({ id: 'chain:' + ids.join('+'), parcels: ids, area: Math.round(a), frontage: +w.toFixed(1), depth: +d.toFixed(1), district: did(l), zone: null, heightCap: Math.min(...row.map(x => cap(x) || 1e9)) === 1e9 ? null : Math.min(...row.map(x => cap(x) || 1e9)), kind: 'chain', tier: 2 }); } } }
      /* Phase 5E OD5CD-01, tier 3: the reserve sites (予備区画) just outside the plan, one parcel each, with the use fixed by the profile.
         Their parcels are new lots that no tier-1 / tier-2 candidate touches, so the earlier tiers (IDs and parcels) are unchanged. */
      for (const l of city.lots) if (l.reserve && !l.origin) list.push({ id: l.id, parcels: [l.id], area: Math.round(l.w * l.d), frontage: +l.w.toFixed(1), depth: +l.d.toFixed(1), district: did(l), zone: l.zone, heightCap: cap(l), kind: 'reserve-' + l.type, tier: 3 });
      list.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0); devCands = { layout: PROFILE.layoutVersion, list }; return JSON.parse(JSON.stringify(list));
    },
    /* owners known only to the read-only bridge (rev85 companies): names for the panels, never saved */
    setRoEntities(list) { if (!CE.ECON) return false; for (const e of list || []) CS.entities[e.id] = Object.assign({}, CS.entities[e.id] || {}, { name: e.name, rel: e.rel }); return true; },
    isAdjacent: (a, b) => !!city && city.adjacent(pidOf(a) || a, pidOf(b) || b),
    previewPlan: (id, plan) => previewPlan(id, plan), clearPreview: () => clearPreview(), get preview() { return PV.pid ? { parcelId: PV.pid, fit: PV.fit } : null; },
    resync: snap => resyncLand(snap),
    landStages: () => Object.assign({}, LAND_PH),
    rebuildStats: () => Object.assign({}, RB),
    getBuilding(id) { const p = pidOf(id); return p ? pub(city.recByParcel(p)) : null; },
    findFacilities(q) { q = q || {}; const did = q.districtId && q.districtId.split(':').pop(); return FAC.filter(({ f, rec }) => (!did || rec.districtId === did || (!rec.districtId && did === 'marunouchi')) && (!q.cat || f.cat === q.cat) && (!q.entityId || f.entity === q.entityId)).map(({ f, rec }) => ({ facilityId: f.id, name: f.name, sub: f.sub, cat: f.cat, entityId: f.entity || null, parcelId: rec.parcelId || f.anchorId, buildingId: rec.buildingId || null, districtId: rec.districtId ? PROFILE.id + ':' + rec.districtId : null })); },
    /* ownership and property deals (visual only: no money moves here) */
    setOwner(id, entityId) { const p = pidOf(id); if (!p) return false; const r = city.recByParcel(p); CS.patchParcel(p, { owner: entityId || null }, anchorOf(p)); CS.note('owner', { parcelId: p, from: r && r.owner, to: entityId || null }); if (r) r.owner = entityId || null; refresh([]); return true; },
    transferProperty(id, toEntity) { return this.setOwner(id, toEntity); },
    /* facilities */
    moveFacility(fid, toId) { const p = pidOf(toId); const f = FAC.find(q => q.f.id === fid); if (!p || !f) return false; const sf = CS.facilities[fid] || (CS.facilities[fid] = {}); sf.parcelId = p; sf.anchor = anchorOf(p); CS.note('move', { facilityId: fid, to: p }); refresh([]); return true; },
    openStore(id, o) { o = o || {}; const p = pidOf(id); if (!p) return null; const fid = 'store:' + String(++CS.seq).padStart(4, '0'); CS.facilities[fid] = { parcelId: p, anchor: anchorOf(p), def: { id: fid, name: '店舗', sub: o.brand || '新店舗', cat: 'store', entity: o.entityId || 'ent.player', fn: ['店舗の運営', '売上'] } }; CS.patchParcel(p, { store: { brand: o.brand || '新店舗', color: o.color || '#d24a3d', open: true, facilityId: fid } }, anchorOf(p)); CS.note('open', { facilityId: fid, parcelId: p }); refresh([p]); return fid; },
    closeStore(fid) { const sf = CS.facilities[fid]; if (!sf) return false; sf.closed = true; const pp = CS.parcels[sf.parcelId]; if (pp && pp.store) pp.store.open = false; CS.note('close', { facilityId: fid }); refresh([sf.parcelId]); return true; },
    /* buildings: rebuild (new buildingId; the parcel and its owner stay), construction, vacancy */
    rebuild(id, o) { o = o || {}; const p = pidOf(id); if (!p) return null; const old = city.recByParcel(p), pp = CS.parcel(p) || {}; const gen = (pp.gen || 1) + 1; CS.patchParcel(p, { type: o.type || (old && old.planned), floors: o.floors || null, gen, status: null }, anchorOf(p)); CS.note('rebuild', { parcelId: p, retired: old && old.buildingId, gen }); refresh([p]); return 'B:' + p + ':' + gen; },
    setConstruction(id, on, o) { o = o || {}; const p = pidOf(id); if (!p) return false; if (on) { const pp = CS.parcel(p) || {}, old = city.recByParcel(p); CS.patchParcel(p, { status: 'construction', type: o.type || (pp.type) || (old && old.planned), floors: o.floors || pp.floors || null, gen: (pp.gen || 1) + 1 }, anchorOf(p)); CS.note('construction', { parcelId: p, retired: old && old.buildingId }); } else { CS.patchParcel(p, { status: null }); CS.note('completed', { parcelId: p }); } refresh([p]); return true; },
    setVacancy(id, ratio) { const p = pidOf(id); if (!p) return false; CS.patchParcel(p, { vacancy: CE.clamp(+ratio || 0, 0, 1) }, anchorOf(p)); refresh([p]); return true; },
    focus(id) { if (!city) return false; let r = null; const p = pidOf(id); if (p) r = city.recByParcel(p); if (!r) { const f = FAC.find(q => q.f.id === id); r = f && f.rec; } if (!r) r = city.landmarks.find(l => l.id === id); if (r) select(r, true); return !!r; },
    exportState: () => JSON.parse(JSON.stringify(CS)),
    /* a different topology (split / merge log) means different parcels: the city is regenerated from the new log */
    importState(j) { const pids = Object.keys(CS.parcels), t0 = JSON.stringify(CS.topo || []); CS = CE.CityState.from(j, PROFILE); if (JSON.stringify(CS.topo || []) !== t0) { clearPreview(); return build(st.style).then(() => ({ regenerated: true })); } const m = city ? CE.migrateState(CS, city, PROFILE) : null; refresh([...new Set(pids.concat(Object.keys(CS.parcels)))].filter(liveLot)); return m; },
    resetState() { const pids = Object.keys(CS.parcels).concat(city ? city.buildings.filter(b => b.owner && CS.logoOf(b.owner)).map(b => b.parcelId) : []), topo = (CS.topo || []).length; CS = new CE.CityState(PROFILE); clearPreview(); if (topo) return build(st.style); refresh([...new Set(pids)].filter(liveLot)); },
    /* a company joins a group (acquisition): every building it owns shows the group's sign */
    setEntityParent(entityId, parent) { const e = CS.entities[entityId]; if (!e) return false; e.parent = parent || null; CS.note('parent', { entityId, parent: parent || null }); refresh(city.buildings.filter(b => b.owner === entityId).map(b => b.parcelId)); return true; },
    getEntity: id => CS.entities[id] ? JSON.parse(JSON.stringify(CS.entities[id])) : null,
    /* events from the economy (rev85 in the future, the mock now). Idempotent: an eventId is applied once, even across reloads.
       A failed request never reaches here, so a failure never changes the map. */
    applyEvents(events) {
      const done = [], rejected = [], landPids = new Set(); for (const e of events || []) { if (!e || !e.eventId || CS.applied[e.eventId]) continue; let ok = true;
        if (e.type === 'landState') { const r = applyLand(e); if (!r.ok) { rejected.push({ eventId: e.eventId, reason: r.reason }); continue; } r.pids.forEach(q => landPids.add(q)); CS.applied[e.eventId] = 1; done.push(e.eventId); continue; }
        switch (e.type) {
          case 'ownerChanged': ok = this.setOwner(e.parcelId, e.to); break;
          case 'companyAcquired': ok = this.setEntityParent(e.entityId, e.parent); break;
          case 'companyReleased': ok = this.setEntityParent(e.entityId, null); break;
          case 'storeOpened': ok = !!this.openStore(e.parcelId, { brand: e.brand, color: e.color, entityId: e.entityId }); break;
          case 'storeClosed': ok = this.closeStore(e.facilityId); break;
          case 'hqMoved': ok = this.moveFacility('hq', e.parcelId); break;
          case 'constructionStarted': ok = this.setConstruction(e.parcelId, true, { type: e.building || 'tower', floors: e.floors }); break;
          case 'constructionCompleted': ok = this.setConstruction(e.parcelId, false); break;
          case 'vacancyChanged': ok = this.setVacancy(e.parcelId, e.ratio); break;
          case 'landMerged': case 'landSplit': ok = true; break; /* informational: the landState that follows carries the parcels */
          default: ok = true; /* trades, loans, the week: no change on the map itself (HUD only) */
        }
        if (ok !== false) { CS.applied[e.eventId] = 1; done.push(e.eventId); } }
      if (landPids.size) refresh([...landPids].filter(q => q[0] !== '#' && liveLot(q))); /* one rebuild per batch, only chunks whose drawing changed */
      if (rejected.length) CS.note('rejected', { events: rejected });
      saveState(); done.rejected = rejected; return done;
    },
    pickMode(fn) { hooks.pickMode = fn || null; $('#app').classList.toggle('picking', !!fn); },
    closePanel: () => closePanel(), closePanelQuiet: () => closePanelQuiet(),
    camera: () => Object.assign({}, tw ? tw.to : camS), /* where the camera is going: leaving mid-tween restores the intended view */ setCamera(c, ms) { if (ms) tweenTo(c, ms); else { tw = null; Object.assign(camS, c); applyCam(); } },
    /* keep the selected building visible above a bottom sheet (phone) or beside a side sheet (wide screens) */
    frameSelection(mode) { if (!sel.rec) return; const [x0, , z0, x1, y1, z1] = sel.rec.aabb, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, span = CE.clamp(Math.max(x1 - x0, z1 - z0, y1) * 2.4, 170, 520), a = (canvas.clientWidth || 1) / (canvas.clientHeight || 1);
      const t = { tx: cx + fwd.x * y1 * 0.35 / Math.tan(camS.pitch), tz: cz + fwd.z * y1 * 0.35 / Math.tan(camS.pitch), span };
      if (mode === 'bottom') { const k = span * 0.27 / Math.sin(camS.pitch); t.tx -= fwd.x * k; t.tz -= fwd.z * k; } else if (mode === 'side') { const k = span * a * 0.2; t.tx += right.x * k; t.tz += right.z * k; }
      tweenTo(t, 500); },
    hooks,
    get selected() { return sel.rec ? pub(sel.rec) : null; },
    get state() { return CS; },
  };
  window.__city = {
    get gen() { return city; }, profileCheck: PCHECK, get rt() { return rt; }, perf, st, camS, renderer, cam, groundAt: (x, y) => groundAt(x, y),
    view(name) { tw = null; const BV = PROFILE.benchViews || {}; const v = { overview: () => { tw = null; Object.assign(camS, overviewCam()); applyCam(); }, mid: () => { Object.assign(camS, Object.assign({ tx: -60, tz: -40, span: 260 }, BV.mid)); applyCam(); }, max: () => { Object.assign(camS, Object.assign({ tx: -50, tz: -10, span: 60 }, BV.max)); applyCam(); } }; /* Phase 6B: profile.benchViews moves the fixed test cameras onto a city's core (Hong Kong: Central, not the harbour); without it, the old values */ (v[name] || (() => { }))(); dirty = true; },
    set(o) { Object.assign(camS, o); applyCam(); }, style: s => { st.style = s; syncSettings(); return build(s); }, time: t => { st.time = t; syncSettings(); applyLight(); },
    select(id) { return CityMap.focus(id); }, close: closePanel, pickAt: (x, y) => { const r = pick(x, y); return r && (r.fac ? r.fac.id : r.id); },
    lod(n) { st.forceLod = n; LOD = -1; LM.cur.clear(); updateLOD(); dirty = true; }, get LOD() { return LOD; }, get LM() { return LM; }, get state() { return CS; }, LODMODE, applyCam, get tw() { return tw; }, get sel() { return sel.rec; }, pick: (x, y) => pick(x, y), get dpr() { return dpr; }, setDpr(v) { dpr = v; renderer.setPixelRatio(dpr); resize(); }, rebuild: () => build(st.style), forceDirty: false, onFrame: null,
    render() { if (tw) { Object.assign(camS, tw.to); tw = null; applyCam(); } for (let k = 0; k < 3; k++) { while (LM.pending) updateLOD(); renderer.render(scene, cam); LM.other = Math.max(0, renderer.info.render.triangles - LM.stats.tris); if (LODMODE !== 'chunk' || st.forceLod != null || LM.stats.tris + LM.other <= LM.target + 8000 || LM.stats.tris <= 70000) break; updateLOD(); } placeMarkers(); }, ready: false,
  };
  /* boot */
  $('#date').textContent = dateTxt(); syncSettings(); if (PROFILE.id !== 'tokyo') { $('#cityname').textContent = PROFILE.name; if (PROFILE.name.length > 3) $('.city').classList.add('long'); }
  build(st.style).then(() => { resize(); if (portrait()) { Object.assign(camS, overviewCam()); Object.assign(HOME, camS); applyCam(); } requestAnimationFrame(frame); window.__cityReady = true; }).catch(e => fatal('都市の生成に失敗しました', String(e && e.stack || e)));
})();

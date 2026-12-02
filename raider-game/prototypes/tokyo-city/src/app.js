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
  let lostAt = 0;
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lostAt = performance.now(); $('#loading').hidden = false; $('#loading-msg').textContent = '描画を復旧しています（GPU のメモリが不足しました）'; setTimeout(() => { if (lostAt) { fatal('描画を復旧できませんでした', '画面を再読み込みしてください。描画品質を「低」にすると起きにくくなります。'); $('#fatal-retry').hidden = false; } }, 8000); });
  canvas.addEventListener('webglcontextrestored', () => { lostAt = 0; build(st.style).catch(err => fatal('都市を再生成できませんでした', String(err))); });
  $('#fatal-retry').addEventListener('click', () => location.reload());

  const scene = new THREE.Scene();
  const hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1); scene.add(hemi);
  const amb = new THREE.AmbientLight(0xffffff, 0.1); scene.add(amb);
  const sun = new THREE.DirectionalLight(0xffffff, 2); sun.castShadow = true; scene.add(sun); scene.add(sun.target);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 10, 9000);

  /* ---------- state ---------- */
  const PROFILE = CE.PROFILES.tokyo;
  const st = { style: 'B', time: 'day', labels: 'auto', markers: true, anim: true, fps: false };
  try { const s = JSON.parse(localStorage.getItem('cityproto') || '{}'); Object.assign(st, s); } catch (e) { /* storage blocked */ }
  if (/[?&#]style=([ABC])/.test(location.href)) st.style = RegExp.$1;
  if (/[?&#]time=(day|dusk|night)/.test(location.href)) st.time = RegExp.$1;
  const persist = () => { try { localStorage.setItem('cityproto', JSON.stringify({ style: st.style, time: st.time, labels: st.labels, markers: st.markers, anim: st.anim })); } catch (e) { /* ignore */ } };
  const V = PROFILE.view;
  const camS = { tx: -40, tz: -20, yaw: Math.PI / 4, pitch: Math.atan(1 / Math.SQRT2), span: 620 };
  const HOME = Object.assign({}, camS);
  let city = null, rt = null, env = null, dirty = true;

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
    renderer.shadowMap.needsUpdate = true; dirty = true; updateLOD();
  }
  /* LOD by on-screen size: with an orthographic camera every building has the same scale, so the
     visible span (metres per screen height) decides. Hysteresis keeps it from flickering at a threshold. */
  let LOD = -1; const pvM = new THREE.Matrix4();
  const lodFor = span => { if (st.forceLod != null) return st.forceLod; const L = LOD < 0 ? 1 : LOD; if (L === 0) return span > 200 ? (span > 700 ? 2 : 1) : 0; if (L === 1) return span < 170 ? 0 : span > 700 ? 2 : 1; return span < 620 ? (span < 170 ? 0 : 1) : 2; };
  function updateLOD() {
    if (!city) return; const L = lodFor(camS.span), changed = L !== LOD; LOD = L;
    if (changed) { city.lodMeshes.forEach((ms, i) => ms.forEach(m => { m.visible = i === L; })); city.baseMeshes.forEach(m => { if (m.userData.slot === 'mark' || m.userData.slot === 'furn') m.visible = L < 2; }); renderer.shadowMap.needsUpdate = true; }
    cam.updateMatrixWorld(); pvM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); if (rt) rt.setView(L, pvM.elements);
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
  function fitAll() {
    const a = (canvas.clientWidth || 1) / (canvas.clientHeight || 1), cx = (V.x0 + V.x1) / 2 - 20, cz = (V.z0 + V.z1) / 2;
    const up = new THREE.Vector3().crossVectors(new THREE.Vector3(Math.sin(camS.yaw) * Math.cos(camS.pitch), Math.sin(camS.pitch), Math.cos(camS.yaw) * Math.cos(camS.pitch)), right).normalize();
    let mx = 0, my = 0; for (const x of [V.x0, V.x1]) for (const z of [V.z0, V.z1]) for (const y of [0, 120]) { const dx = x - cx, dz = z - cz; mx = Math.max(mx, Math.abs(dx * right.x + dz * right.z)); my = Math.max(my, Math.abs(dx * up.x + y * up.y + dz * up.z)); }
    tweenTo({ tx: cx, tz: cz, span: Math.max(my * 2, mx * 2 / a) * 0.92 }, 700);
  }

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
  const sel = { rec: null, box: null, ring: null, prev: null };
  async function build(styleId) {
    const ld = $('#loading'); ld.hidden = false; $('#loading-msg').textContent = `東京を生成しています（${CE.STYLES[styleId].name}）`;
    await new Promise(r => setTimeout(r, 30));
    if (rt) { rt.dispose(); rt = null; }
    if (city) { scene.remove(city.root); CE.disposeTree(city.root); city = null; }
    clearSelection();
    if (env) { env.dispose(); env = null; }
    if (styleId === 'B') env = CE.makeEnv(renderer, '#9fb8cf', '#dfe7ec', '#6f6a62');
    const t0 = performance.now();
    city = CE.generate(PROFILE, styleId, { envMap: env, renderer }); LOD = -1;
    scene.add(city.root);
    rt = CE.Runtime(scene, city, { envMap: env }); rt.animate = st.anim; updateLOD();
    perf.gen = Math.round(performance.now() - t0);
    buildMarkers(); applyLight(); ld.hidden = true; dirty = true;
    window.__city.ready = true;
  }

  /* ---------- markers ---------- */
  const ICON = {
    own: '<path d="M4 20V9l8-5 8 5v11h-5v-6H9v6z"/>', bank: '<path d="M3 9l9-5 9 5zM5 10h2v7H5zm4 0h2v7H9zm4 0h2v7h-2zm4 0h2v7h-2zM3 18h18v2H3z"/>', exchange: '<path d="M3 19h18v2H3zM5 15l4-5 4 3 6-8 1.5 1.2L13 15.5l-4-3-2.6 3.3z"/>', ib: '<path d="M7 3h10v18H7zM9 6h2v2H9zm4 0h2v2h-2zM9 10h2v2H9zm4 0h2v2h-2zM9 14h2v2H9zm4 0h2v2h-2z"/>',
    pe: '<path d="M12 3l8 4v6c0 4-3.4 7.3-8 8-4.6-.7-8-4-8-8V7z"/>', vc: '<path d="M12 2c3 2 5 6 5 10l-2 4H9l-2-4c0-4 2-8 5-10zm-2 15h4l-.5 3h-3zM12 7a2 2 0 100 4 2 2 0 000-4z"/>', re: '<path d="M3 21V10l6-4v4l6-4v15zM17 21V8h4v13z"/>', rival: '<path d="M7 3h10v18H7zM10 6h4v3h-4zm0 5h4v3h-4z"/>',
    factory: '<path d="M2 21V10l6 3V10l6 3V6h3l1 15z"/>', home: '<path d="M3 11l9-7 9 7v10h-6v-6H9v6H3z"/>', news: '<path d="M4 5h13v14H4zM18 8h2v10a1 1 0 01-1 1h-1zM6 7h9v3H6zm0 5h9v1.5H6zm0 3h9v1.5H6z"/>', station: '<path d="M7 3h10a3 3 0 013 3v9a3 3 0 01-3 3l2 3h-2l-2-3h-6l-2 3H5l2-3a3 3 0 01-3-3V6a3 3 0 013-3zm0 3v5h10V6zm1 7a1 1 0 100 2 1 1 0 000-2zm8 0a1 1 0 100 2 1 1 0 000-2z"/>',
  };
  let markers = [];
  function buildMarkers() {
    const host = $('#markers'); host.innerHTML = ''; markers = [];
    const add = (rec, kind, prio) => {
      const el = document.createElement('button'); el.type = 'button';
      const f = rec.fac, cat = f ? f.cat : 'landmark';
      el.className = 'mk ' + (kind === 'landmark' ? 'lm' : 'fac') + ' c-' + cat + (f && f.owned ? ' owned' : '');
      el.setAttribute('aria-label', (f ? f.name + '：' + (f.sub || '') : rec.name));
      el.innerHTML = kind === 'landmark' ? `<span class="lab">${rec.name}</span>` : `<span class="pin"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[cat] || ICON.rival}</svg></span><span class="lab">${f.name}<small>${f.sub || ''}</small></span>`;
      el.addEventListener('click', e => { e.stopPropagation(); select(rec, true); });
      host.appendChild(el); markers.push({ el, rec, kind, prio, v: new THREE.Vector3(...rec.top) });
    };
    for (const r of city.facilities) add(r, 'fac', r.fac.owned ? 3 : 2);
    for (const r of city.landmarks) if (!r.fac && r.kind === 'landmark') add(r, 'landmark', 1);
  }
  const pv = new THREE.Vector3();
  function placeMarkers() {
    const show = st.markers, w = canvas.clientWidth, h = canvas.clientHeight, placed = [];
    const zoomFar = camS.span > 1000, labelsOn = st.labels === 'on' || (st.labels === 'auto' && camS.span < 430);
    const list = markers.slice().sort((a, b) => (b.rec === sel.rec) - (a.rec === sel.rec) || b.prio - a.prio);
    for (const m of list) {
      pv.copy(m.v).project(cam); const x = (pv.x + 1) / 2 * w, y = (1 - pv.y) / 2 * h;
      let vis = show && x > -40 && x < w + 40 && y > -40 && y < h + 40 && !(zoomFar && m.kind === 'landmark');
      if (m.kind === 'landmark' && camS.span > 760) vis = false;
      const isSel = m.rec === sel.rec, lab = isSel || labelsOn || m.kind === 'landmark';
      const bw = m.kind === 'landmark' ? 110 : lab ? 150 : 36, bh = lab ? 46 : 36;
      const box = [x - (m.kind === 'landmark' ? bw / 2 : 18), y - bh, x - (m.kind === 'landmark' ? bw / 2 : 18) + bw, y];
      if (vis && !isSel) for (const p of placed) if (box[0] < p[2] && p[0] < box[2] && box[1] < p[3] && p[1] < box[3]) { vis = false; break; }
      if (vis) placed.push(box);
      m.el.classList.toggle('hide', !vis); m.el.classList.toggle('sel', isSel); m.el.classList.toggle('lbl', lab);
      if (vis) m.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
    }
  }

  /* ---------- selection & panels ---------- */
  function clearOcc() { CE.occ.n.value = 0; }
  function clearSelection() { clearOcc(); if (sel.box) { scene.remove(sel.box); sel.box.geometry.dispose(); sel.box = null; } if (sel.ring) { scene.remove(sel.ring); sel.ring.geometry.dispose(); sel.ring = null; } sel.rec = null; }
  function highlight(rec) {
    clearSelection(); sel.rec = rec; const [x0, y0, z0, x1, y1, z1] = rec.aabb;
    const g = new THREE.EdgesGeometry(new THREE.BoxGeometry(x1 - x0 + 1, y1 - y0 + 1, z1 - z0 + 1));
    sel.box = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: rec.fac && rec.fac.owned ? 0xe2b341 : 0x3fd0ff, transparent: true, opacity: 0.95, depthTest: false }));
    sel.box.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); sel.box.renderOrder = 10; scene.add(sel.box);
    const r = Math.max(x1 - x0, z1 - z0) * 0.72; sel.ring = new THREE.Mesh(new THREE.RingGeometry(r, r + 1.6, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: rec.fac && rec.fac.owned ? 0xe2b341 : 0x3fd0ff, transparent: true, opacity: 0.85, depthWrite: false }));
    sel.ring.position.set((x0 + x1) / 2, 0.3, (z0 + z1) / 2); scene.add(sel.ring); dirty = true;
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
    rows.push(['所有', rec.owner === 'player' || (f && f.owned) ? 'あなたの会社' : rec.owner ? rec.owner : f && f.cat === 'rival' ? 'ライバル企業' : f ? '取引先' : rec.kind === 'landmark' ? '—' : '他社']);
    p.querySelector('.p-cat').textContent = f ? ({ own: '自社', bank: '銀行', exchange: '証券取引所', ib: '投資銀行', pe: 'PEファンド', vc: 'VCファンド', re: '不動産会社', rival: '他社本社', factory: '工場', home: '自宅', news: '新聞社', station: '空港・駅' })[f.cat] || '' : rec.kind === 'landmark' ? 'ランドマーク' : '建物';
    p.querySelector('.p-title').textContent = f ? (f.sub || f.name) : rec.name;
    p.querySelector('.p-rows').innerHTML = rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    const acts = p.querySelector('.p-acts'); acts.innerHTML = '';
    (f ? f.fn : ['建物の情報']).forEach((fn, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn' + (i === 0 ? ' primary' : ''); b.textContent = fn + (f ? 'を開く' : ''); b.addEventListener('click', () => { CityMap._emit(f ? f.id : rec.id, fn); toast(`試作：ここから本編の「${fn}」画面に接続します`); }); acts.appendChild(b); });
    p.classList.toggle('owned', !!(f && f.owned)); p.hidden = false; $('#app').classList.add('panel-open'); requestAnimationFrame(() => p.classList.add('open'));
  }
  function closePanel() {
    const p = $('#panel'); p.classList.remove('open'); $('#app').classList.remove('panel-open'); setTimeout(() => { if (!p.classList.contains('open')) p.hidden = true; }, 220);
    clearSelection(); if (sel.prev) { tweenTo(sel.prev, 600); sel.prev = null; } dirty = true;
  }
  $('#panel-close').addEventListener('click', closePanel);
  window.addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('#panel').hidden) closePanel(); else closeSheets(); } });
  function pick(px, py) {
    const r = canvas.getBoundingClientRect(); ndc.set((px - r.left) / r.width * 2 - 1, -(py - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, cam);
    let best = null, bt = 1e12; const bb = new THREE.Box3(), out = new THREE.Vector3();
    for (const rec of city.buildings.concat(city.landmarks)) { const a = rec.aabb; bb.min.set(a[0], a[1], a[2]); bb.max.set(a[3], a[4], a[5]); if (ray.ray.intersectBox(bb, out)) { const t = out.distanceTo(ray.ray.origin); if (t < bt) { bt = t; best = rec; } } }
    return best;
  }

  /* ---------- input: one-finger pan, pinch zoom + twist rotate, two-finger tilt, wheel, right-drag ---------- */
  const ptr = new Map(); let gest = null, moved = 0, downT = 0, vel = { x: 0, y: 0 }, lastMove = 0;
  canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button }); tw = null; vel = { x: 0, y: 0 };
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
    const p = ptr.get(e.pointerId); ptr.delete(e.pointerId);
    if (ptr.size === 0) { if (gest && gest.mode === 'pan' && moved <= 8 && performance.now() - downT < 450 && p) { const r = pick(p.x, p.y); if (r) select(r, true); } else if (gest && gest.mode === 'pan' && Math.hypot(vel.x, vel.y) > 0.5) inertia(); gest = null; }
    else if (ptr.size === 1) { gest = { mode: 'pan' }; moved = 99; }
  };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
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
  on('#next', () => { week++; if (week > 4) week = 1; $('#date').textContent = dateTxt(); toast('1週進めました（試作：経済エンジンは未接続）'); CityMap._emit('nextWeek'); });
  on('#bell', () => toggleSheet('#notes'));
  on('#world', () => toggleSheet('#worldsheet'));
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
    if (rt && (st.anim || CE.night.value > 0)) { rt.update(dt, camS.span > 0 ? 620 / camS.span : 1); rt.setNight(CE.night.value, 620 / camS.span); dirty = true; }
    if (!dirty) return;
    renderer.render(scene, cam); dirty = false; placeMarkers();
    acc += dt; frames++;
    if (acc > 1) { perf.fps = Math.round(frames / acc); perf.ms = Math.round(acc / frames * 1000); perf.calls = renderer.info.render.calls; perf.tris = renderer.info.render.triangles; perf.dpr = dpr; acc = 0; frames = 0;
      if (quality === 'auto' && st.anim) { if (perf.fps < 28) slow++; else slow = 0; if (perf.fps > 55) fast++; else fast = 0; if (slow >= 2 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); renderer.setPixelRatio(dpr); resize(); slow = 0; } if (fast >= 4 && dpr < Math.min(DPR_MAX, mobile ? 1.6 : 2)) { dpr = Math.min(DPR_MAX, dpr + 0.25); renderer.setPixelRatio(dpr); resize(); fast = 0; } }
      if (st.fps) $('#fpsbox').textContent = `${perf.fps} fps · ${perf.ms} ms · DPR ${dpr} · LOD ${LOD} · ${perf.calls} draw · ${(perf.tris / 1000).toFixed(0)}k tri`; }
  }

  /* ---------- public API for a game (and for tests) ---------- */
  const listeners = [];
  window.CityMap = {
    onOpen(fn) { listeners.push(fn); }, _emit(id, fn) { listeners.forEach(f => { try { f(id, fn); } catch (e) { /* listener error */ } }); },
    setHud(o) { if (o.date) $('#date').textContent = o.date; if (o.cash) $('#cash').textContent = o.cash; if (o.nw) $('#nw').textContent = o.nw; },
    focus(id) { const r = city && (city.facilities.find(f => f.fac && f.fac.id === id) || city.buildings.find(b => b.id === id)); if (r) select(r, true); },
    cityId: () => PROFILE.id,
    /* stable ids: '<city>:<type>:<x>:<z>' — the same seed always gives the same ids */
    getBuildings() { return city ? city.buildings.map(b => ({ id: b.id, kind: b.kind, name: b.name, district: b.district, floors: b.floors, height: Math.round(b.h), owner: b.owner || null, facility: b.fac ? b.fac.id : null })) : []; },
    setOwner(id, owner) { const b = city && city.buildings.find(x => x.id === id); if (!b) return false; b.owner = owner || null; if (sel.rec === b) openPanel(b); return true; },
  };
  window.__city = {
    get gen() { return city; }, get rt() { return rt; }, perf, st, camS, renderer,
    view(name) { tw = null; const v = { overview: () => { fitAll(); tw && (Object.assign(camS, tw.to), tw = null, applyCam()); }, mid: () => { Object.assign(camS, { tx: -60, tz: -40, span: 260 }); applyCam(); }, max: () => { Object.assign(camS, { tx: -50, tz: -10, span: 60 }); applyCam(); } }; (v[name] || (() => { }))(); dirty = true; },
    set(o) { Object.assign(camS, o); applyCam(); }, style: s => { st.style = s; syncSettings(); return build(s); }, time: t => { st.time = t; syncSettings(); applyLight(); },
    select(id) { const r = city.facilities.find(f => (f.fac && f.fac.id === id) || f.id === id) || city.landmarks.find(l => l.id === id); if (r) select(r, true); return !!r; }, close: closePanel, pickAt: (x, y) => { const r = pick(x, y); return r && (r.fac ? r.fac.id : r.id); },
    lod(n) { st.forceLod = n; LOD = -1; updateLOD(); dirty = true; }, get LOD() { return LOD; },
    render() { if (tw) { Object.assign(camS, tw.to); tw = null; applyCam(); } renderer.render(scene, cam); placeMarkers(); }, ready: false,
  };
  /* boot */
  $('#date').textContent = dateTxt(); syncSettings();
  build(st.style).then(() => { resize(); requestAnimationFrame(frame); window.__cityReady = true; }).catch(e => fatal('都市の生成に失敗しました', String(e && e.stack || e)));
})();

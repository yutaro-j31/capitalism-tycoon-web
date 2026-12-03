/* =====================================================================
   On-device performance test (設定 > 実機性能テスト, or ?bench=1).
   Runs 10 scripted scenes (Phase 4 adds a vacant-parcel focus and 10-20 concurrent projects), forcing a render every frame, and records per
   scene: average / lowest FPS, mean and 95th-percentile frame time,
   triangles, draw calls and the render resolution. Only values the
   browser actually reports are recorded: device temperature and GPU
   memory are not available to a web page and are never estimated.
   ===================================================================== */
'use strict';
CE.Bench = (function () {
  const PI = Math.PI, ISO = Math.atan(1 / Math.SQRT2);
  const TESTS = [
    { id: 'overview', name: '全景表示', start: C => C.view('overview') },
    { id: 'mid', name: '中距離表示', start: C => C.set({ tx: -60, tz: -40, span: 260, yaw: PI / 4, pitch: ISO }) },
    { id: 'max', name: '最大ズーム', start: C => C.set({ tx: -50, tz: -10, span: 60, yaw: PI / 4, pitch: ISO }) },
    { id: 'pan', name: '都市内の連続移動', start: C => C.set({ span: 300, yaw: PI / 4, pitch: ISO }), tick: (C, t) => { const a = t * 0.35; C.set({ tx: -120 + Math.cos(a) * 320, tz: -20 + Math.sin(a * 1.3) * 200 }); } },
    { id: 'rotate', name: 'カメラの連続回転', start: C => C.set({ tx: -60, tz: -30, span: 300, pitch: ISO }), tick: (C, t) => C.set({ yaw: PI / 4 + t * 0.9 }) },
    { id: 'landmark', name: 'ランドマークへのフォーカス', start: () => CityMap.focus('tokyoTower'), tick: (C, t, s) => { const k = Math.floor(t / 2.2) % 3; if (k !== s.k) { s.k = k; C.close(); CityMap.focus(['tokyoTower', 'tocho', 'skytree'][k]); } } },
    { id: 'select', name: '建物の選択と解除', start: C => C.set({ tx: -60, tz: -40, span: 300, yaw: PI / 4, pitch: ISO }), tick: (C, t, s) => { const k = Math.floor(t / 0.6); if (k !== s.k) { s.k = k; if (k % 2) C.close(); else CityMap.focus(['hq', 'bank', 'exchange', 'ib', 'news'][(k / 2) % 5]); } } },
    /* Phase 4: land cases. The construction load runs on the prototype's mock economy and map state, which are saved first and restored afterwards */
    { id: 'vacant', name: '更地の選択（Phase 4）', start: C => { const v = CityMap.getVacantParcels()[0]; if (v) CityMap.focus(v.parcelId); } },
    { id: 'construct', name: '複数工事＋週ごとの更新（Phase 4・試作の経済）', start: C => { landLoad(); C.close(); C.set({ tx: -60, tz: -40, span: 900, yaw: PI / 4, pitch: ISO }); }, tick: (C, t, s) => { const k = Math.floor(t); if (k !== s.k) { s.k = k; const B = window.__bridge; if (B) B.request({ kind: 'nextWeek' }); } } },
    { id: 'idle', name: 'アイドル（操作なし・描画抑制あり）', idle: true, start: C => { C.close(); C.set({ tx: -60, tz: -40, span: 300, yaw: PI / 4, pitch: ISO }); } },
    { id: 'daynight', name: '昼夜の切り替え', start: C => C.set({ tx: -60, tz: -40, span: 300, yaw: PI / 4, pitch: ISO }), tick: (C, t, s) => { const k = Math.floor(t / 1.5) % 3; if (k !== s.k) { s.k = k; C.time(['day', 'dusk', 'night'][k]); } } },
  ];
  let landKeep = null; /* map + mock economy before the construction load */
  function landLoad() { const M = window.CityMap, G = window.__mock, B = window.__bridge; if (!M || !G || !B || landKeep) return; landKeep = { map: M.exportState(), econ: JSON.stringify(G.s) };
    G.s.cash += 2000e8; if (!G.s.invDept) B.request({ kind: 'setInvDept' }); const kinds = { com: 'office', res: 'resi', ind: 'logi' };
    for (const v of M.getVacantParcels()) { const st = G.siteByParcel(v.parcelId); if (st) B.request({ kind: 'devBuy', siteId: st.id, dd: false }); }
    for (const v of M.getVacantParcels()) if (v.area >= 300 && M.canSplit(v.parcelId).ok) { const d = G.devByParcel(v.parcelId); if (d) B.request({ kind: 'qaSplit', devId: d.id, mapOk: true }); }
    for (const v of M.getVacantParcels()) { const d = G.devByParcel(v.parcelId); if (d && d.st === 'land') B.request({ kind: 'devStart', devId: d.id, devKind: kinds[d.site.zone] || 'parking', grade: 'std', f: 1, how: 'hold' }); } }
  async function landRestore() { if (!landKeep) return; const M = window.CityMap, G = window.__mock; G.s = JSON.parse(landKeep.econ); await M.importState(landKeep.map); await M.resync(G.landSnapshot()); landKeep = null; }
  const q = (a, p) => { if (!a.length) return 0; const b = a.slice().sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(p * b.length))]; };
  function device(C) {
    const gl = C.renderer.getContext(); let gpu = '取得不可（ブラウザが公開していません）';
    try { const ext = gl.getExtension('WEBGL_debug_renderer_info'); if (ext) gpu = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL); else gpu = gl.getParameter(gl.RENDERER) || gpu; } catch (e) { /* blocked */ }
    return { ua: navigator.userAgent, screen: `${screen.width}x${screen.height}`, viewport: `${innerWidth}x${innerHeight}`, nativeDpr: window.devicePixelRatio || 1, webgl: gl instanceof WebGL2RenderingContext ? 'WebGL2' : 'WebGL1', gpu, style: C.st.style, quality: C.st.quality || 'auto', lodMode: C.LODMODE };
  }
  async function run(opts) {
    opts = opts || {}; const C = window.__city, dur = opts.dur || 5, warm = opts.warm || 0.8, onProgress = opts.onProgress || (() => { });
    const keep = { cam: Object.assign({}, C.camS), time: C.st.time, anim: C.st.anim };
    C.st.benchLock = true; C.forceDirty = true; C.st.anim = true; if (C.rt) C.rt.animate = true;
    const res = [];
    for (let i = 0; i < TESTS.length; i++) {
      const T = TESTS[i]; onProgress(i, T.name); C.forceDirty = !T.idle; C.st.anim = !T.idle; if (C.rt) C.rt.animate = !T.idle; const f0 = C.renderer.info.render.frame; C.close(); if (T.id !== 'daynight') C.time(keep.time === 'night' ? 'night' : 'day');
      T.start(C); const s = { k: -1 };
      const r = await new Promise(done => {
        let t0 = 0, last = 0; const ft = [], ts = [], tris = [], calls = [];
        if (T.idle) { const s0 = performance.now(); C.onFrame = now => { if (now - s0 > (warm + dur) * 1000) { C.onFrame = null; done({ ft: [], ts: [], tris: [], calls: [], idleMs: now - s0 }); } }; return; }
        C.onFrame = now => {
          if (!t0) { t0 = now; last = now; return; }
          const t = (now - t0) / 1000; if (T.tick) T.tick(C, t, s);
          if (t > warm) { ft.push(now - last); ts.push(now); const R = C.renderer.info.render; tris.push(R.triangles); calls.push(R.calls); }
          last = now;
          if (t > warm + dur) { C.onFrame = null; done({ ft, ts, tris, calls }); }
        };
      });
      if (T.idle) { const rendered = C.renderer.info.render.frame - f0; res.push({ id: T.id, name: T.name, idle: true, renderedFrames: rendered, seconds: +(r.idleMs / 1000).toFixed(1), rendersPerSec: +(rendered / (r.idleMs / 1000)).toFixed(2), geometries: C.renderer.info.memory.geometries, textures: C.renderer.info.memory.textures }); continue; }
      let minFps = 1e9; for (let a = 0, b = 0; a < r.ts.length; a++) { while (b < r.ts.length && r.ts[b] - r.ts[a] < 1000) b++; if (r.ts[r.ts.length - 1] - r.ts[a] < 999) break; minFps = Math.min(minFps, b - a); }
      if (minFps === 1e9) minFps = Math.round(r.ft.length / dur);
      const span = (r.ts[r.ts.length - 1] - r.ts[0]) / 1000 || dur, gl = C.renderer.getContext();
      res.push({ id: T.id, name: T.name, frames: r.ft.length, avgFps: +(r.ft.length / span).toFixed(1), minFps, frameMs: +(r.ft.reduce((a, b) => a + b, 0) / r.ft.length).toFixed(1), p95Ms: +q(r.ft, 0.95).toFixed(1), low1Fps: (() => { const sorted = r.ft.slice().sort((a, b) => b - a), k = Math.max(1, Math.floor(sorted.length * 0.01)), m = sorted.slice(0, k).reduce((a, b) => a + b, 0) / k; return +(1000 / m).toFixed(1); })(), maxMs: +Math.max(...r.ft).toFixed(1), trisAvg: Math.round(r.tris.reduce((a, b) => a + b, 0) / r.tris.length), trisMax: Math.max(...r.tris), callsAvg: Math.round(r.calls.reduce((a, b) => a + b, 0) / r.calls.length), callsMax: Math.max(...r.calls), resolution: `${gl.drawingBufferWidth}x${gl.drawingBufferHeight}`, dpr: C.dpr, geometries: C.renderer.info.memory.geometries, textures: C.renderer.info.memory.textures });
    }
    const projects = landKeep ? window.__mock.s.devp.filter(d => d.st === 'build' || d.st === 'done').length : 0; await landRestore();
    C.close(); C.time(keep.time); C.set(keep.cam); C.forceDirty = false; C.st.benchLock = false; C.st.anim = keep.anim; if (C.rt) C.rt.animate = keep.anim;
    const heap = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) + ' MB（JavaScript ヒープ。端末のメモリ使用量ではありません）' : '取得不可';
    return { kind: 'tokyo-city-bench', version: '4.0', landProjects: projects, date: new Date().toISOString(), device: device(C), results: res, memory: { threeGeometries: C.renderer.info.memory.geometries, threeTextures: C.renderer.info.memory.textures, jsHeap: heap }, notMeasured: ['端末温度（ブラウザから取得できません）', 'GPUメモリ（ブラウザから取得できません）'], note: '各テスト5秒（開始0.8秒は除外）。操作中のテストは毎フレーム描画を強制し、描画解像度の自動調整は止めて計測。アイドルのテストは描画の強制をせず、5秒間に実際に描画したフレーム数を数える（描画抑制の確認）。1% low ＝ 遅い順に上位1%のフレーム時間の平均から求めたFPS。最低FPS ＝ 1秒ごとの区間で最も少ないフレーム数。' };
  }
  function toText(R) {
    const d = R.device, L = [`東京3D都市マップ 実機性能テスト（Phase ${R.version}）`, `日時: ${R.date}`, `端末: ${d.ua}`, `画面: ${d.screen} / 表示領域 ${d.viewport} / 端末DPR ${d.nativeDpr}`, `GPU: ${d.gpu} (${d.webgl})`, `デザイン: ${d.style}  LOD方式: ${d.lodMode}`, ''];
    L.push('テスト | 平均FPS | 1% low | 最低FPS(1秒区間) | 平均ms | 95%ms | 最大ms | 三角形(平均/最大) | 描画コール(平均/最大) | 描画解像度 | DPR | geometry/texture');
    for (const r of R.results) L.push(r.idle ? `${r.name} | ${r.seconds}秒で ${r.renderedFrames} 回描画（${r.rendersPerSec}回/秒） | | | | | | | | | | ${r.geometries}/${r.textures}` : `${r.name} | ${r.avgFps} | ${r.low1Fps} | ${r.minFps} | ${r.frameMs} | ${r.p95Ms} | ${r.maxMs} | ${(r.trisAvg / 1000).toFixed(0)}k/${(r.trisMax / 1000).toFixed(0)}k | ${r.callsAvg}/${r.callsMax} | ${r.resolution} | ${r.dpr} | ${r.geometries}/${r.textures}`);
    L.push('', `Three.js のリソース数: geometry ${R.memory.threeGeometries} / texture ${R.memory.threeTextures}`, `JSヒープ: ${R.memory.jsHeap}`, `未計測: ${R.notMeasured.join('、')}`, R.note);
    return L.join('\n');
  }
  return { TESTS, run, toText };
})();
/* UI glue: settings buttons, result sheet with copy (text / JSON), ?bench=1 autostart; demo events for the API */
(function () {
  const $ = s => document.querySelector(s);
  const ready = () => new Promise(r => { const f = () => (window.__city && window.__city.ready) ? r() : setTimeout(f, 200); f(); });
  let last = null;
  const copy = async txt => { try { await navigator.clipboard.writeText(txt); return true; } catch (e) { const t = $('#bench-out'); t.value = txt; t.hidden = false; t.focus(); t.select(); try { return document.execCommand('copy'); } catch (e2) { return false; } } };
  async function start() {
    await ready(); document.querySelectorAll('.sheet').forEach(s => { s.hidden = true; });
    const box = $('#benchbox'); box.hidden = false; $('#bench-res').innerHTML = ''; $('#bench-copy').disabled = $('#bench-json').disabled = true; $('#bench-out').hidden = true;
    const st = $('#bench-status');
    last = await CE.Bench.run({ onProgress: (i, n) => { st.textContent = `計測中 ${i + 1}/${CE.Bench.TESTS.length}：${n}（約${(CE.Bench.TESTS.length - i) * 6}秒）`; } });
    st.textContent = '計測が終わりました。結果をコピーして共有できます。';
    $('#bench-res').innerHTML = '<table><thead><tr><th>テスト</th><th>平均FPS</th><th>1% low</th><th>95% ms</th><th>三角形</th><th>描画コール</th><th>解像度</th></tr></thead><tbody>' + last.results.map(r => r.idle ? `<tr><td>${r.name}</td><td colspan="6">${r.seconds}秒で ${r.renderedFrames} 回描画</td></tr>` : `<tr><td>${r.name}</td><td>${r.avgFps}</td><td>${r.low1Fps}</td><td>${r.p95Ms}</td><td>${(r.trisMax / 1000).toFixed(0)}k</td><td>${r.callsMax}</td><td>${r.resolution}</td></tr>`).join('') + '</tbody></table><p class="note">端末温度・GPUメモリはブラウザから取得できないため記録していません。</p>';
    $('#bench-copy').disabled = $('#bench-json').disabled = false;
  }
  window.addEventListener('DOMContentLoaded', () => { });
  const wire = () => {
    if (!$('#bench-run')) return;
    $('#bench-run').addEventListener('click', start);
    $('#bench-close').addEventListener('click', () => { $('#benchbox').hidden = true; });
    $('#bench-copy').addEventListener('click', async () => { if (last) $('#bench-status').textContent = (await copy(CE.Bench.toText(last))) ? 'テキストをコピーしました' : '下の欄を長押ししてコピーしてください'; });
    $('#bench-json').addEventListener('click', async () => { if (last) $('#bench-status').textContent = (await copy(JSON.stringify(last, null, 1))) ? 'JSONをコピーしました' : '下の欄を長押ししてコピーしてください'; });
    let ev = 0;
    $('#demo-ev').addEventListener('click', async () => { await ready(); const e = CE.demoEvents[ev % CE.demoEvents.length]; const r = e.run(window.CityMap); ev++; const t = $('#toast'); t.textContent = `ダミーイベント：${e.label}${r ? '' : '（対象なし）'}`; t.hidden = false; t.classList.add('show'); setTimeout(() => { t.classList.remove('show'); t.hidden = true; }, 2200); if (e.label.startsWith('建て替え')) setTimeout(() => { const p = window.CityMap.getParcels({}).find(q => q.status === 'construction'); if (p) window.CityMap.setConstruction(p.parcelId, false); }, 4000); });
    $('#demo-reset').addEventListener('click', () => window.CityMap.resetState());
    if (/[?&#]bench=1/.test(location.href)) start();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire); else wire();
})();

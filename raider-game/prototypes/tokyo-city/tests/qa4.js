/* Phase 4 acceptance tests: LAND-01..23, ENG-01..04, NAV-01, PERF-01/02 (+ interaction, bench cases).
   node tests/qa4.js [land|eng|nav|ix|perf|all]      (needs Playwright + Chromium; SwiftShader WebGL)
   Results: shots/v4/qa-report[-section].json and shots/v4/<TEST-ID>*.jpg
   Every case reports 成功 / 失敗 / 未実施 with steps, expected and actual. A failure is reported, never hidden.
   The mock economy (window.__mock) is a test fixture: where a case needs a condition (cash shortage, a reload)
   the test sets it on the MOCK and says so in the steps. The map is never asked to change money. */
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const URL = process.env.URL || 'file://' + path.resolve(__dirname, '../dist/tokyo-city.html');
const OUT = process.env.OUT || path.resolve(__dirname, '../shots/v4') + '/'; fs.mkdirSync(OUT, { recursive: true });
const only = process.argv[2] || 'all'; const rep = {}; const net = [];
const T = (id, title, steps, expected, pass, actual, shots) => {
  const result = pass === null ? '未実施' : pass ? '成功' : '失敗';
  rep[id] = Object.assign(rep[id] || {}, { id, title, steps, expected, result, actual, shots: shots || (rep[id] && rep[id].shots) || [] });
  try { fs.writeFileSync(OUT + 'qa-report' + (only === 'all' ? '' : '-' + only) + '.json', JSON.stringify(rep, null, 1)); } catch (e) {}
  console.log((pass === null ? 'NOTRUN ' : pass ? 'PASS ' : 'FAIL ') + id + ' ' + title + ' ' + JSON.stringify(actual).slice(0, 400));
};
const wait = ms => new Promise(r => setTimeout(r, ms));
const FLAGS = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--js-flags=--expose-gc', '--enable-precise-memory-info'];
const PAR = require('./qa-par.js'), ALS = new (require('async_hooks').AsyncLocalStorage)(), LAUNCH = () => chromium.launch({ args: FLAGS });
(async () => {
  const b = await chromium.launch({ args: FLAGS });
  /* Phase 5F: the five sections (land / eng / nav / ix / perf) are independent: each opens its own contexts and pages and shares nothing but the report.
     They run through tests/qa-par.js: QA_JOBS=1 = the Fix2 order on the one browser `b`; QA_JOBS=N = N sections at a time, each on its OWN browser process (same flags).
     B() is the browser of the section that is running (AsyncLocalStorage follows the awaits of that section). */
  const SECT = {}, B = () => ALS.getStore() || b;
  const open = async (hash, ctxo, keep) => {
    const ctx = await B().newContext(ctxo || { viewport: { width: 1280, height: 800 } }); const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('error: ' + m.text()); });
    p.on('request', r => { if (!/^(file|data|blob):/.test(r.url())) net.push(r.url()); });
    await p.addInitScript(() => { window.__keepBuffer = true; });
    await p.goto(URL + '#qa&' + (hash || 'style=B') + (keep ? '' : '&fresh'), { timeout: 300000 });
    await p.waitForFunction(() => (window.__city && window.__city.ready && window.__mock && window.CityMap && window.CityMap.hooks) || !document.getElementById('fatal').hidden, null, { timeout: 600000 });
    await p.evaluate(() => { const C = window.__city; C.st.anim = false; C.rt.animate = false; });
    return { ctx, p, errs };
  };
  /* focus a parcel and take a JPEG named after the test id */
  const shot = async (p, id, pid, opt) => {
    opt = opt || {};
    await p.evaluate(async ([pid, opt]) => { const M = window.CityMap, C = window.__city; if (pid) { M.focus(pid); } if (opt.cam) C.set(opt.cam); if (opt.hidePanel) document.querySelectorAll('#panel,.panel').forEach(e => e.style.visibility = 'hidden'); await new Promise(r => setTimeout(r, 300)); C.render(); await new Promise(r => setTimeout(r, 200)); C.render(); }, [pid || null, opt]);
    await p.waitForFunction(() => !window.__city.tw, null, { timeout: 60000 }).catch(() => { });
    await p.evaluate(() => window.__city.render());
    const f = id + '.jpg'; await p.screenshot({ path: OUT + f, type: 'jpeg', quality: 80 });
    if (opt.hidePanel) await p.evaluate(() => document.querySelectorAll('#panel,.panel').forEach(e => e.style.visibility = ''));
    return f;
  };
  /* page-side helpers installed once per page */
  const helpers = async p => p.evaluate(() => {
    const M = window.CityMap, G = window.__mock, B = window.__bridge, C = window.__city;
    const H = window.__qa = {
      byQa: q => { const v = M.getSiteParcels().find(x => x.qaSite === q); return v && v.parcelId; },
      P: id => M.getParcel(id), phase: id => { const g = M.getParcel(id); return g && g.land ? g.land.phase : null; },
      site: pid => G.siteByParcel(pid), /* the economy keeps the ORIGINAL parcel ids after a merge / split; the map knows the devId */
      dev: pid => { const g = M.getParcel(pid), id = g && g.land ? g.land.devId : null; return (id != null && G.s.devp && G.s.devp.find(d => d.id === id)) || G.devByParcel(pid); },
      req: I => B.request(I), week: n => { const ev = []; for (let i = 0; i < (n || 1); i++) ev.push(...(B.request({ kind: 'nextWeek' }).events || [])); return ev; },
      mapState: () => JSON.stringify(M.exportState()), econ: () => JSON.stringify(G.s), cash: () => G.s.cash,
      lot: pid => C.gen.lots.find(l => l.id === pid), rec: pid => C.gen.recByParcel(pid),
      fits: pid => { const l = C.gen.lots.find(x => x.id === pid), r = C.gen.recByParcel(pid); if (!l || !r) return null; return { ok: l.bw <= l.w + 0.01 && l.bd <= l.d + 0.01, bw: +l.bw.toFixed(1), bd: +l.bd.toFixed(1), w: +l.w.toFixed(1), d: +l.d.toFixed(1), type: r.type || r.modelId, floors: r.floors }; },
      check: () => C.gen.check(),
      mem: () => { const i = C.renderer.info; return { geo: i.memory.geometries, tex: i.memory.textures, prog: (i.programs || []).length, markers: document.querySelectorAll('.mk').length, heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null }; },
    };
    return true;
  });

  /* =============================== LAND =============================== */
  SECT.land = async () => {
    const { ctx, p, errs } = await open('style=B'); await helpers(p);
    const ids = await p.evaluate(() => { const q = window.__qa; return { fin: q.byQa('qa-fin'), com: q.byQa('qa-com'), kanda: q.byQa('qa-kanda'), res: q.byQa('qa-res'), pa: q.byQa('qa-pair-a'), pb: q.byQa('qa-pair-b'), bay: q.byQa('qa-bay') }; });
    console.log('parcels', JSON.stringify(ids));

    /* LAND-01 */
    {
      const r = await p.evaluate(async ids => { const M = window.CityMap, C = window.__city, out = []; for (const pid of Object.values(ids)) { const okF = M.focus(pid); await new Promise(r => setTimeout(r, 150)); const s = M.selected, pnl = (document.querySelector('#panel') || {}).textContent || ''; out.push({ pid, focus: okF, sel: s && s.parcelId, buildingId: s ? s.buildingId : 'n/a', vacant: !!(s && s.vacant), panelHasState: /未取得/.test(pnl), panelHasMock: /試作/.test(pnl), area: s && s.area }); } M.closePanel(); return out; }, ids);
      /* a real tap: project the marker of one vacant parcel and click it */
      const tap = await p.evaluate(async pid => { const M = window.CityMap; M.focus(pid); await new Promise(r => setTimeout(r, 700)); const cam = M.camera(); M.closePanelQuiet(); M.setCamera(cam); /* closing the panel returns the camera to the previous view; keep the focused view for the tap */ await new Promise(r => setTimeout(r, 300)); window.__city.render(); await new Promise(r => setTimeout(r, 100)); const mk = document.querySelector(`.mk[data-pid="${pid}"]`); if (!mk) return { found: false }; const r = (mk.querySelector('.pin') || mk).getBoundingClientRect(); if (!r.width) return { found: false, zero: true }; return { found: true, x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, ids.fin);
      let tapped = null; if (tap.found) { await p.mouse.click(tap.x, tap.y); await wait(500); tapped = await p.evaluate(() => { const s = window.CityMap.selected; return s && { parcelId: s.parcelId, buildingId: s.buildingId }; }); }
      const f = await shot(p, 'LAND-01', ids.fin);
      const pass = r.every(x => x.focus && x.sel === x.pid && x.buildingId === null && x.vacant && x.panelHasState) && tapped && tapped.parcelId === ids.fin && errs.length === 0;
      T('LAND-01', '建物のない売却可能な敷地をタップ', ['7 区画の更地を CityMap.focus で選択し、パネル表示を確認', '丸の内の更地マーカーを画面上でクリック'], '敷地情報を表示し、buildingId=null でもエラーにならない', pass, { parcels: r, tap: tapped, errors: errs.slice(0, 3) }, [f]);
      await p.evaluate(() => window.CityMap.closePanel());
    }
    /* LAND-02 */
    {
      const r = await p.evaluate(ids => { const M = window.CityMap, C = window.__city, G = window.__mock, B = window.__bridge, q = window.__qa; const before = q.mapState(), cashB = q.cash();
        const bld = C.gen.buildings.find(x => x.buildingId && x.kind !== 'vacant' && !x.fac); const pidB = bld.parcelId;
        const tries = { building: G.siteByParcel(pidB) || null, buyNoSite: B.request({ kind: 'devBuy', siteId: 'Ltyo_road_0001', dd: false }), buyBuildingAsSite: B.request({ kind: 'devBuy', siteId: 'L' + pidB, dd: false }), startNoDev: B.request({ kind: 'devStart', devId: 9999, devKind: 'office', grade: 'std', f: 1 }), splitBuilding: M.canSplit(pidB), road: M.getParcel('tokyo.road.r0'), water: C.pickAt ? null : null };
        /* sample water, a road and a park cell: none of them is a parcel */
        const ras = C.gen.raster, LU = CE.LU, kinds = {}; for (let x = -800; x < 600 && Object.keys(kinds).length < 3; x += 7) for (let z = -330; z < 330; z += 11) { const v = ras.get(x, z); const k = v === LU.ROAD ? 'road' : v === LU.WATER ? 'water' : v === LU.PARK ? 'park' : null; if (k && !kinds[k]) kinds[k] = [x, z]; }
        const fns = (() => { M.focus(pidB); const btns = [...document.querySelectorAll('#panel [data-fn]')].map(b => b.dataset.fn); M.closePanel(); return btns; })();
        return { pidB, tries: { building: tries.building, buyNoSite: tries.buyNoSite.ok, buyBuildingAsSite: tries.buyBuildingAsSite.ok, startNoDev: tries.startNoDev.ok, splitBuilding: tries.splitBuilding.ok, splitErr: tries.splitBuilding.error }, kinds, fnsOnBuilding: fns, landFnsOnBuilding: fns.filter(f => /^land\./.test(f)), unchanged: before === q.mapState(), cash: cashB === q.cash() };
      }, ids);
      const pass = !r.tries.building && !r.tries.buyNoSite && !r.tries.buyBuildingAsSite && !r.tries.startNoDev && !r.tries.splitBuilding && r.landFnsOnBuilding.length === 0 && r.unchanged && r.cash;
      T('LAND-02', '道路・公園・水域・非売却地', ['既存ビル区画・存在しない用地 ID で devBuy / devStart / 分筆を要求', '既存ビルのパネルに用地機能が出ないことを確認', '道路・水域・公園セルはラスタ上で区画ではない'], '誤って取得/着工できない', pass, r);
    }
    /* LAND-04 (locks first, before the investment department exists) + LAND-03 */
    {
      const r = await p.evaluate(ids => { const q = window.__qa, G = window.__mock, out = {}; const s0 = q.mapState(), c0 = q.cash(), e0 = JSON.stringify(G.s.devp);
        const st = q.site(ids.fin); const lock = q.req({ kind: 'devBuy', siteId: st.id, dd: true }); out.lock = { ok: lock.ok, error: lock.error, mapSame: s0 === q.mapState(), cashSame: c0 === q.cash(), econSame: e0 === JSON.stringify(G.s.devp), phase: q.phase(ids.fin) };
        out.inv = q.req({ kind: 'setInvDept' }).ok;
        const keep = G.s.cash; G.s.cash = 0.5e8; const s1 = q.mapState(); const poor = q.req({ kind: 'devBuy', siteId: st.id, dd: true }); out.cash = { ok: poor.ok, error: poor.error, mapSame: s1 === q.mapState(), cashSame: G.s.cash === 0.5e8, phase: q.phase(ids.fin) }; G.s.cash = keep;
        return out; }, ids);
      const r3 = await p.evaluate(ids => { const q = window.__qa, out = {}; const st = q.site(ids.fin); const c0 = q.cash();
        const buy = q.req({ kind: 'devBuy', siteId: st.id, dd: true }); out.buy = { ok: buy.ok, applied: buy.applied && buy.applied.length, phase: q.phase(ids.fin), owner: q.P(ids.fin).landOwner, paid: (c0 - q.cash()) / 1e8 };
        const d = q.dev(ids.fin); const s1 = q.mapState(); const st1 = q.req({ kind: 'devStart', devId: d.id, devKind: 'office', grade: 'std', f: 1, how: 'hold' }); out.startDuringDD = { ok: st1.ok, error: st1.error, mapSame: s1 === q.mapState() };
        out.planDuringDDfns = (() => { window.CityMap.focus(ids.fin); const l = [...document.querySelectorAll('#panel [data-fn]')].map(b => b.dataset.fn + (b.classList.contains('locked') ? ':locked' : '')); window.CityMap.closePanel(); return l; })();
        q.week(2); out.after2w = q.phase(ids.fin); out.devId = d.id; return out; }, ids);
      const f3 = await shot(p, 'LAND-03', ids.fin);
      const r4b = await p.evaluate(ids => { const q = window.__qa, d = q.dev(ids.fin), s = q.mapState(), c = q.cash(); const v = q.req({ kind: 'devStart', devId: d.id, devKind: 'resi', grade: 'std', f: 1, how: 'hold' }); return { ok: v.ok, error: v.error, mapSame: s === q.mapState(), cashSame: c === q.cash() }; }, ids);
      T('LAND-03', '更地取得・権利調査', ['投資部門を置く', '丸の内の更地を権利調査つきで取得', '調査中に着工を要求', '2 週進める'], '経済判定成功後のみ所有表示を変更、調査中は着工不可', r.lock.phase === 'none' && r3.buy.ok && r3.buy.phase === 'dd' && r3.buy.owner === 'ent.player' && !r3.startDuringDD.ok && r3.startDuringDD.mapSame && r3.after2w === 'land', Object.assign({ phaseBeforeBuy: r.lock.phase }, r3), [f3]);
      T('LAND-04', '資金不足・ロック・用途違反', ['投資部門なしで取得（ロック）', 'モックの現金を 0.5億 に設定して取得（資金不足、テスト後に戻す）', '商業地に賃貸マンションで着工（用途違反）'], '経済/地図とも変更なし、理由を表示', !r.lock.ok && r.lock.mapSame && r.lock.cashSame && r.lock.econSame && !r.cash.ok && r.cash.mapSame && r.cash.cashSame && !r4b.ok && r4b.mapSame && r4b.cashSame && !!(r.lock.error && r.cash.error && r4b.error), { lock: r.lock, cash: r.cash, use: r4b });
    }
    /* LAND-05 */
    {
      const r = await p.evaluate(async ids => { const q = window.__qa, M = window.CityMap, G = window.__mock, C = window.__city; const d = q.dev(ids.fin); const s0 = q.mapState(), e0 = q.econ(), n0 = C.gen.root.children.length;
        const pl = G.request({ kind: 'devPlan', devId: d.id, devKind: 'office', grade: 'std', f: 1 }); const pv = M.previewPlan(ids.fin, { kind: 'office', gfa: pl.plan.gfa }); const shown = !!M.preview;
        return { plan: { gfa: pl.plan.gfa, cost: pl.plan.cost, weeks: pl.plan.weeks }, fit: pv, shown, s0, e0, n0 }; }, ids);
      const f = await shot(p, 'LAND-05', ids.fin);
      const r2 = await p.evaluate(([ids, r]) => { const q = window.__qa, M = window.CityMap, C = window.__city; M.clearPreview(); return { cleared: !M.preview, mapSame: r.s0 === q.mapState(), econSame: r.e0 === q.econ(), sceneSame: r.n0 === C.gen.root.children.length }; }, [ids, r]);
      T('LAND-05', '建設プレビュー→取消', ['devPlan（純関数）で計画を取得', 'previewPlan でゴーストと適合判定を表示', 'clearPreview で取消'], '恒久的な差分なし', r.shown && !!r.fit && r2.cleared && r2.mapSame && r2.econSame && r2.sceneSame, { plan: r.plan, fit: r.fit, shown: r.shown, after: r2 }, [f]);
    }
    /* LAND-06 / 07 / 08 / 12 / 18: three uses on three sites, weekly progress, a cash-shortage halt and resume */
    {
      const setup = await p.evaluate(ids => { const q = window.__qa, G = window.__mock, M = window.CityMap, out = {};
        G.s.cash += 400e8; out.topUp = 'モックの現金に +400億（テスト用。複数案件を同時に走らせるため）';
        for (const k of ['kanda', 'bay']) { const r = q.req({ kind: 'devBuy', siteId: q.site(ids[k]).id, dd: false }); out['buy_' + k] = r.ok || r.error; }
        const plans = { fin: ['office', 'hold'], kanda: ['retail', 'sell'], bay: ['logi', 'hold'] }; out.fit = {}; out.start = {};
        for (const [k, [kind, how]] of Object.entries(plans)) { const d = q.dev(ids[k]); const pl = G.request({ kind: 'devPlan', devId: d.id, devKind: kind, grade: 'std', f: 1 }); if (!pl.ok) { out.start[k] = pl.error; continue; } const pv = M.previewPlan(ids[k], { kind, gfa: pl.plan.gfa }); out.fit[k] = pv; M.clearPreview(); const s = q.req({ kind: 'devStart', devId: d.id, devKind: kind, grade: 'std', f: 1, how }); out.start[k] = s.ok || s.error; out[k + 'Weeks'] = pl.plan.weeks; }
        return out; }, ids);
      console.log('setup', JSON.stringify(setup));
      const stages = { fin: [], bay: [], kanda: [] }, shots7 = [], seen = new Set(); let halt = null, w = 0;
      for (; w < 220; w++) {
        if (w === 6) { /* LAND-08: shortage for 3 weeks, then resume */
          halt = await p.evaluate(ids => { const q = window.__qa, G = window.__mock; const d = q.dev(ids.bay); const before = { prog: q.P(ids.bay).land.progress, done: d.done, cash: G.s.cash }; window.__keepCash = G.s.cash; G.s.cash = 0; const wk = []; for (let i = 0; i < 3; i++) { q.week(1); const g = q.P(ids.bay); wk.push({ phase: g.land.phase, prog: g.land.progress, done: q.dev(ids.bay).done, stage: g.land.stage }); } return { before, during: wk, finPhase: q.phase(ids.fin) }; }, ids);
          halt.shot = await shot(p, 'LAND-08-halt', ids.bay);
          halt.after = await p.evaluate(ids => { const q = window.__qa, G = window.__mock; G.s.cash = window.__keepCash; q.week(1); const g = q.P(ids.bay); return { phase: g.land.phase, prog: g.land.progress, done: q.dev(ids.bay).done }; }, ids);
          w += 4; continue;
        }
        const st = await p.evaluate(ids => { const q = window.__qa; q.week(1); const o = {}; for (const k of ['fin', 'bay', 'kanda']) { const g = q.P(ids[k]); const d = q.dev(ids[k]); o[k] = { phase: g.land.phase, prog: g.land.progress, stage: g.land.stage, type: g.type, model: g.modelId, econ: d ? d.st : null, bid: g.buildingId }; } return o; }, ids);
        for (const k of Object.keys(stages)) stages[k].push(st[k]);
        const fs0 = st.fin; const key = fs0.phase === 'build' ? fs0.stage : fs0.phase; if (!seen.has(key) && (key === 'found' || key === 'frame' || key === 'finish' || key === 'done')) { seen.add(key); shots7.push(await shot(p, 'LAND-07-' + key, ids.fin)); }
        if (['fin', 'bay', 'kanda'].every(k => ['done', 'sold'].includes(st[k].phase))) break;
      }
      const fin = await p.evaluate(ids => { const q = window.__qa, out = {}; for (const k of ['fin', 'bay', 'kanda']) { const g = q.P(ids[k]), d = q.dev(ids[k]); out[k] = { phase: g.land.phase, econ: d && d.st, type: g.type, bid: g.buildingId, owner: g.buildingOwner, links: g.links, fit: q.fits(g.parcelId) }; } return out; }, ids);
      const mapEcon = Object.values(fin).every(x => (x.phase === 'done' && x.econ === 'done') || (x.phase === 'sold' && x.econ === 'sold'));
      T('LAND-06', '更地から3種類以上の許容用途を着工・竣工', ['丸の内=オフィス(保有)、神田=商業施設(竣工時売却)、湾岸=物流倉庫(保有) を devPlan→previewPlan→devStart', '通常の週送り（nextWeek）で竣工まで進める'], '敷地に収まり、地図と経済モックの状態が一致', mapEcon && Object.values(fin).every(x => x.fit && x.fit.ok) && Object.values(setup.start).every(v => v === true), { setup, final: fin, weeks: w });
      const mono = k => { let last = -1, okk = true; for (const s of stages[k]) { if (s.phase !== 'build') continue; if (s.prog < last - 1e-9) okk = false; last = s.prog; } return okk; };
      const stageOk = k => stages[k].filter(s => s.phase === 'build').every(s => s.stage === (s.prog < 0.25 ? 'found' : s.prog < 0.7 ? 'frame' : 'finish') && s.type === 'devsite' && /^devsite@/.test(s.model));
      T('LAND-07', '工事段階の更新', ['週ごとに丸の内・湾岸・神田の進捗・段階・モデルを記録', '各段階で画像を撮影'], '基礎・躯体・仕上げ・完成等が週次状態と一致', ['fin', 'bay', 'kanda'].every(k => mono(k) && stageOk(k)) && ['found', 'frame', 'finish', 'done'].every(k => seen.has(k)), { seen: [...seen], samplesFin: stages.fin.filter((_, i) => i % 12 === 0).map(s => [s.phase, s.stage, s.prog && +s.prog.toFixed(3)]) }, shots7);
      const h = halt; const haltOk = h && h.during.every(x => x.phase === 'halt' && Math.abs(x.prog - h.before.prog) < 1e-9) && h.during[2].done === h.before.done + 3 && h.after.phase === 'build' && h.after.prog > h.before.prog;
      T('LAND-08', '資金不足の工事中断→再開', ['着工 6 週目にモックの現金を 0 にして 3 週進める', '現金を戻して 1 週進める'], '進捗停止・予定変更・再開、勝手に完成しない', !!haltOk, h, h ? [h.shot] : []);
      /* LAND-12: hold vs sell */
      const r12 = await p.evaluate(ids => { const q = window.__qa, G = window.__mock, out = {}; const d = q.dev(ids.bay); out.prop = !!G.s.props['D' + d.id]; const c0 = q.cash(); const s = q.req({ kind: 'qaSellBuilding', devId: d.id }); out.sell = s.ok; out.cashUp = (q.cash() - c0) / 1e8; const g = q.P(ids.bay); out.after = { phase: g.land.phase, owner: g.buildingOwner, prop: !!G.s.props['D' + d.id] }; const k = q.P(ids.kanda); out.kanda = { phase: k.land.phase, owner: k.buildingOwner }; const f = q.P(ids.fin); out.fin = { phase: f.land.phase, owner: f.buildingOwner, prop: !!G.s.props['D' + q.dev(ids.fin).id] }; return out; }, ids);
      const f12 = await shot(p, 'LAND-12', ids.fin);
      T('LAND-12', '竣工物件を選択・保有/売却', ['丸の内（保有）を選択', '神田は竣工時売却（rev85 どおり）', '湾岸の保有ビルを QA 売却（試作/QA）'], '所有と施設の状態を経済判定に従って更新', r12.prop && r12.sell && r12.cashUp > 0 && r12.after.phase === 'sold' && r12.after.owner === 'ent.buyer' && !r12.after.prop && r12.kanda.phase === 'sold' && r12.fin.phase === 'done' && r12.fin.owner === 'ent.player' && r12.fin.prop, r12, [f12]);
      /* LAND-18 */
      const r18 = await p.evaluate(ids => { const M = window.CityMap, q = window.__qa, out = {}; const g = q.P(ids.fin); out.type = g.type; out.links = g.links; out.stores = Object.entries(M.state.facilities).filter(([k, v]) => v.parcelId === ids.fin).map(([k]) => k); M.focus(ids.fin); out.fns = [...document.querySelectorAll('#panel [data-fn]')].map(b => b.dataset.fn); out.panel = (document.querySelector('#panel') || {}).textContent.slice(0, 200); M.closePanel(); return out; }, ids);
      T('LAND-18', '建設完了後の施設入口・看板', ['竣工した丸の内オフィスのパネル・機能・施設を確認'], '機能と施設の経済的条件に一致、勝手に営業開始しない', r18.type === 'office' && r18.stores.length === 0 && (r18.links || []).some(l => /^prop:D/.test(l)) && /完成/.test(r18.panel), r18);
    }
    /* LAND-09: replay, reverse order, stale generation */
    {
      const r = await p.evaluate(ids => { const q = window.__qa, M = window.CityMap, B = window.__bridge, out = {}; const before = JSON.stringify(q.P(ids.fin));
        const evs = q.req({ kind: 'devPlan', devId: q.dev(ids.fin).id, devKind: 'office', grade: 'std', f: 1 }); /* preview: no events */ out.planEvents = (evs.events || []).length;
        const wk = q.week(1); out.replaySame = B.replay(wk).length; const logs = JSON.parse(JSON.stringify(window.__mock.s.devLog.slice(-1)));
        /* a full older history for the parcel, delivered newest-first with new eventIds (a retry with different ids) */
        const hist = []; for (let r = 1; r <= 5; r++) hist.push({ eventId: 'old-' + r, type: 'landState', rev: r, parcels: [ids.fin], siteId: q.dev(ids.fin).site.id, phase: r < 3 ? 'dd' : 'build', progress: r / 10, gen: 1 }); const ap = M.applyEvents(hist.reverse());
        out.olderAcked = ap.length; out.olderNote = '古い rev は受理済み（eventId を記録）として扱い、状態は変えない'; out.olderRejected = (ap.rejected || []).length; out.after = JSON.stringify(q.P(ids.fin)) === before ? 'unchanged' : JSON.stringify(q.P(ids.fin)).slice(0, 200); out.phase = q.phase(ids.fin); return out; }, ids);
      T('LAND-09', '同じイベントの再送・順序逆転・旧世代', ['nextWeek のイベントを再送', '古い rev の landState 5 件を逆順・別 eventId で配送'], '二重適用や状態の巻き戻りなし', r.replaySame === 0 && r.phase === 'done' && r.after === 'unchanged', r);
    }
    /* LAND-13: demolish -> vacant -> rebuild, new generation */
    {
      const r = await p.evaluate(ids => { const q = window.__qa, out = {}; const g0 = q.P(ids.fin); out.bid0 = g0.buildingId; const d = q.dev(ids.fin);
        const dm = q.req({ kind: 'qaDemolish', devId: d.id }); const g1 = q.P(ids.fin); out.demolish = { ok: dm.ok, pid: g1.parcelId, phase: g1.land.phase, bid: g1.buildingId, type: g1.type };
        const s = q.req({ kind: 'devStart', devId: d.id, devKind: 'parking', grade: 'std', f: 1, how: 'hold' }); out.restart = s.ok || s.error; out.bidBuild = q.P(ids.fin).buildingId;
        let n = 0; while (q.phase(ids.fin) !== 'done' && n++ < 60) q.week(1); const g2 = q.P(ids.fin); out.final = { phase: g2.land.phase, bid: g2.buildingId, type: g2.type };
        out.retired = window.CityMap.state.gens; return out; }, ids);
      const f = await shot(p, 'LAND-13', ids.fin);
      const gen = s => +(String(s).split(':').pop());
      T('LAND-13', '解体→更地→再建設（QA限定）', ['丸の内オフィスを QA 解体', '同じ土地で駐車場を着工・竣工'], '土地ID保持、旧建物世代退役、新世代を使用', r.demolish.ok && r.demolish.pid === ids.fin && r.demolish.bid === null && r.final.phase === 'done' && r.final.bid && r.final.bid !== r.bid0 && gen(r.final.bid) > gen(r.bid0), r, [f]);
    }
    /* LAND-14: adjacent merge -> large building */
    {
      const r = await p.evaluate(ids => { const q = window.__qa, M = window.CityMap, C = window.__city, out = {}; const others0 = C.gen.lots.filter(l => l.id !== ids.pa && l.id !== ids.pb).map(l => l.id + ':' + l.cx.toFixed(2) + ':' + l.cz.toFixed(2)).join('|');
        for (const k of ['pa', 'pb']) q.req({ kind: 'devBuy', siteId: q.site(ids[k]).id, dd: false }); out.adj = M.isAdjacent(ids.pa, ids.pb); const aA = q.P(ids.pa).area, aB = q.P(ids.pb).area;
        const m = q.req({ kind: 'devMerge', devId: q.dev(ids.pa).id, otherId: q.dev(ids.pb).id }); out.merge = m.ok || m.error; const ga = q.P(ids.pa); const mid = ga.successors && ga.successors[0]; out.mid = mid; const gm = q.P(mid); out.area = { a: aA, b: aB, merged: gm && gm.area, econ: q.dev(mid) && q.dev(mid).site.area };
        out.retired = [ga.retired, q.P(ids.pb).retired]; const others1 = C.gen.lots.filter(l => l.id !== mid).map(l => l.id + ':' + l.cx.toFixed(2) + ':' + l.cz.toFixed(2)).join('|'); out.neighboursSame = others0 === others1;
        const d = q.dev(mid); const pl = window.__mock.request({ kind: 'devPlan', devId: d.id, devKind: 'resi', grade: 'std', f: 1 }); const s = q.req({ kind: 'devStart', devId: d.id, devKind: 'resi', grade: 'std', f: 1, how: 'hold' }); out.start = s.ok || s.error; out.gfa = pl.plan && pl.plan.gfa;
        let n = 0; while (q.phase(mid) !== 'done' && n++ < 200) q.week(1); out.final = { phase: q.phase(mid), fit: q.fits(mid), check: q.check() }; return out; }, ids);
      const f = await shot(p, 'LAND-14', r.mid);
      T('LAND-14', '隣接更地の統合→大型建設', ['多摩の隣接 2 区画を取得', 'devMerge', '統合地に賃貸マンションを着工・竣工'], '面積・境界・参照を保持、隣地へ侵入しない', r.adj && r.merge === true && Math.abs(r.area.merged - (r.area.a + r.area.b)) < 2 && r.retired.every(Boolean) && r.neighboursSame && r.final.phase === 'done' && r.final.fit && r.final.fit.ok && Object.values(r.final.check).every(v => v === 0), r, [f]);
      ids.merged = r.mid;
    }
    /* LAND-15: split -> build on one half */
    {
      const r = await p.evaluate(ids => { const q = window.__qa, M = window.CityMap, C = window.__city, out = {}; q.req({ kind: 'devBuy', siteId: q.site(ids.com).id, dd: false }); const a0 = q.P(ids.com).area;
        out.canSplit = M.canSplit(ids.com); const sp = q.req({ kind: 'qaSplit', devId: q.dev(ids.com).id, mapOk: out.canSplit.ok }); out.split = sp.ok || sp.error; const g = q.P(ids.com); out.parent = { retired: g.retired, successors: g.successors };
        out.children = (g.successors || []).map(id => { const c = q.P(id), l = q.lot(id); return { id, area: c.area, owner: c.landOwner, phase: c.land.phase, dev: c.land.devId, frontage: l && l.frontage, origin: c.origin }; });
        out.areaSum = out.children.reduce((s, c) => s + c.area, 0); out.a0 = a0;
        const c1 = out.children[0]; const s = q.req({ kind: 'devStart', devId: c1.dev, devKind: 'retail', grade: 'std', f: 1, how: 'hold' }); out.start = s.ok || s.error; let n = 0; while (q.phase(c1.id) !== 'done' && n++ < 200) q.week(1);
        out.final = { built: q.phase(c1.id), other: q.phase(out.children[1].id), fit: q.fits(c1.id) }; return out; }, ids);
      const f = await shot(p, 'LAND-15', r.children[0] && r.children[0].id);
      T('LAND-15', '更地分割→一方に建設（QA限定）', ['銀座の更地を取得', 'canSplit → qaSplit（試作/QA）', '片方に商業施設を着工・竣工'], '親子ID・面積・所有・道路接続を保持', r.split === true && r.parent.retired && r.children.length === 2 && Math.abs(r.areaSum - r.a0) < 2 && r.children.every(c => c.owner === 'ent.player' && c.frontage > 0) && r.final.built === 'done' && r.final.other === 'land' && r.final.fit.ok, r, [f]);
      ids.child2 = r.children[1] && r.children[1].id;
    }
    /* LAND-16: invalid operations */
    {
      const r = await p.evaluate(ids => { const q = window.__qa, M = window.CityMap, out = {}; const chk = (name, fn) => { const s = q.mapState(), e = q.econ(); const res = fn(); out[name] = { ok: res.ok, error: res.error, mapSame: s === q.mapState(), econSame: e === q.econ() }; };
        chk('splitMerged', () => q.req({ kind: 'qaSplit', devId: q.dev(ids.merged).id, mapOk: true }));
        chk('splitWithoutMapOk', () => q.req({ kind: 'qaSplit', devId: q.dev(ids.child2).id, mapOk: false }));
        /* 最低面積の確認：先に child2（約306m²）を正しく分筆して約153m²にし、それをさらに分筆しようとする（半分が150m²未満）。
           mapOk:true は地図の判定を飛ばして経済側の最低面積の規則だけを確かめるため */
        const d2 = q.dev(ids.child2); out.prepSplit = d2 && d2.site.area >= 300 ? q.req({ kind: 'qaSplit', devId: d2.id, mapOk: true }).ok : 'skip'; out.tooSmallArea = q.dev(ids.child2) && q.dev(ids.child2).site.area;
        chk('splitTooSmall', () => q.req({ kind: 'qaSplit', devId: q.dev(ids.child2).id, mapOk: true }));
        chk('mergeSelf', () => q.req({ kind: 'devMerge', devId: q.dev(ids.child2).id, otherId: q.dev(ids.child2).id }));
        chk('mergeAcrossZones', () => q.req({ kind: 'devMerge', devId: q.dev(ids.child2).id, otherId: q.dev(ids.merged).id }));
        out.canSplitBuilding = M.canSplit(window.__city.gen.buildings.find(b => b.buildingId && !b.vacant).parcelId);
        /* non-adjacent, same zone: the economy allows it (rev85 has no adjacency rule); the map keeps it as a group, never invents land */
        q.req({ kind: 'devBuy', siteId: q.site(ids.res).id, dd: false });
        const lots0 = window.__city.gen.lots.length; out.adj = M.isAdjacent(ids.res, ids.merged);
        const m = q.req({ kind: 'devMerge', devId: q.dev(ids.res).id, otherId: q.dev(ids.merged).id }); out.nonAdjacent = { ok: m.ok, error: m.error, phase: q.phase(ids.res), group: q.P(ids.res).group, lotsSame: lots0 === window.__city.gen.lots.length };
        return out; }, ids);
      const fails = ['splitMerged', 'splitWithoutMapOk', 'splitTooSmall', 'mergeSelf', 'mergeAcrossZones'];
      T('LAND-16', '不正な分割/統合・非隣接', ['統合済み・地図未承認・最低面積未満の分筆', '自分自身・用途地域違いの統合', '既存ビルの分筆判定', '非隣接の同用途地統合'], '安全に拒否、または未解決として保持。状態破壊なし', fails.every(k => !r[k].ok && r[k].mapSame && r[k].econSame && r[k].error) && !r.canSplitBuilding.ok && (!r.nonAdjacent.ok || (r.nonAdjacent.lotsSame && !r.adj)), r);
    }
    /* LAND-17: slope / water / rail / narrow */
    {
      const r = await p.evaluate(ids => { const q = window.__qa, M = window.CityMap, C = window.__city, out = {}; out.check = q.check();
        const l = q.lot(ids.kanda); out.narrow = { area: Math.round(l.w * l.d), w: +l.w.toFixed(1), d: +l.d.toFixed(1), built: q.P(ids.kanda).type, fit: q.fits(ids.kanda) };
        const res = q.lot(ids.merged) || {}; out.slope = { parcel: ids.merged, groundRange: +(res.base - res.hmin || 0).toFixed(2) };
        out.tooBig = (() => { const v = M.previewPlan(ids.child2, { kind: 'office', gfa: 999999 }); M.clearPreview(); return v; })();
        return out; }, ids);
      T('LAND-17', '斜面・水際・鉄道・狭小敷地', ['全工事後に干渉チェック（道路・水域・鉄道・重なり）', '神田の狭小地（約 224m²）の竣工物を確認', '多摩の傾斜地の統合地', '過大な延床をプレビュー'], '衝突ゼロまたは適切な拒否、立体交差を誤検出しない', Object.values(r.check).every(v => v === 0) && r.narrow.fit && r.narrow.fit.ok && r.tooBig && (r.tooBig.capped || r.tooBig.adjusted || r.tooBig.ok === false), r);
    }
    /* LAND-19: concurrent projects, corporate vs personal, id uniqueness */
    {
      const r = await p.evaluate(ids => { const q = window.__qa, G = window.__mock, M = window.CityMap, C = window.__city, out = {};
        const devs = G.s.devp.map(d => ({ id: d.id, site: d.site.id, own: d.own, st: d.st })); out.devs = devs; out.uniqueDev = new Set(devs.map(d => d.id)).size === devs.length; out.uniqueSite = new Set(devs.map(d => d.site)).size === devs.length;
        const bids = C.gen.buildings.filter(b => b.buildingId).map(b => b.buildingId); out.uniqueBid = new Set(bids).size === bids.length; out.allCorporate = devs.every(d => d.own === 'P');
        const home = M.findFacilities({ cat: 'home' })[0]; out.home = home && { entity: home.entity || (home.f && home.f.entity), owner: M.getBuilding(home.parcelId || (home.rec && home.rec.parcelId)) && M.getBuilding(home.parcelId || home.rec.parcelId).owner };
        out.devOwners = [...new Set(M.getVacantParcels().map(v => v.landOwner).filter(Boolean))]; out.vacantOwned = M.getVacantParcels().filter(v => v.landOwner).map(v => ({ id: v.id || v.parcelId, owner: v.landOwner, phase: v.land && v.land.phase, bid: v.buildingId, type: v.type }));
        /* a second map city: site ids must not collide (qa-hk parcels map to 'hkg') */
        const fake = G.siteGen({ parcelId: 'qa-hk.tama.p0283', city: 'hkg', area: 440, zone: 'res' }), tok = G.siteGen({ parcelId: 'tokyo.tama.p0283', city: 'tyo', area: 440, zone: 'res' }); out.crossCity = [fake.id, tok.id];
        return out; }, ids);
      T('LAND-19', '複数都市/同時案件・個人/法人所有', ['同時に走った全案件の devId・siteId・buildingId の重複確認', '開発は法人（own=P）、自宅は個人のまま', '別の地図都市の用地 ID 生成'], 'ID衝突・資金主体の混同なし', r.uniqueDev && r.uniqueSite && r.uniqueBid && r.allCorporate && r.devOwners.every(o => o === 'ent.player') && r.crossCity[0] !== r.crossCity[1], r);
    }
    /* LAND-22: fraud on the economy side */
    {
      const r = await p.evaluate(ids => { const q = window.__qa, G = window.__mock, out = {}; const pid = ids.res; out.before = q.phase(pid); const d = q.dev(pid);
        /* the res site is in a (non-adjacent) group after LAND-16; use the kanda-free child2 if res is gone */
        const tgt = d ? pid : ids.child2; const dd = q.dev(tgt); const f = q.req({ kind: 'qaFraud', devId: dd.id }); out.fraudReq = f.ok; const ev = q.week(2); out.fraudEvent = ev.filter(e => e.type === 'landState' && e.cause === 'fraud').map(e => ({ parcels: e.parcels, gone: e.gone, lost: e.lost }));
        const g = q.P(tgt); out.after = { target: tgt, phase: g.land.phase, owner: g.landOwner, listed: g.land.listed, building: g.buildingId }; out.econ = !!q.dev(tgt);
        q.week(27); const g2 = q.P(tgt); out.relisted = { phase: g2.land.phase, listed: g2.land.listed }; return out; }, ids);
      const f = await shot(p, 'LAND-22', r.after.target);
      T('LAND-22', '地面師詐欺等の経済側での権利取消', ['QA で詐欺を発生させ 2 週進める', '26 週後の再売出しまで進める'], '本編の結果を模した明示的イベントで所有表示・進捗を整合、消失を放置しない', r.fraudReq && r.fraudEvent.length > 0 && r.after.phase === 'none' && !r.after.owner && !r.econ && r.relisted.phase === 'none' && r.relisted.listed !== false, r, [f]);
    }
    /* LAND-23: failure + resync */
    {
      const r = await p.evaluate(async ids => { const q = window.__qa, M = window.CityMap, G = window.__mock, out = {}; const c0 = q.cash(), e0 = q.econ();
        const bad = M.applyEvents([{ eventId: 'bad-1', type: 'landState', rev: 1e9, parcels: ['tokyo.nowhere.p9999'], phase: 'land' }]); out.rejected = bad.rejected; out.econSame = e0 === q.econ() && c0 === q.cash();
        /* a lost event: the economy moves, the map does not hear about it */
        const tgt = ids.child2; const st = q.site(tgt) || null; const d = q.dev(tgt); let lost;
        if (d && d.st === 'land') lost = G.request({ kind: 'devStart', devId: d.id, devKind: 'office', grade: 'std', f: 1, how: 'hold' }); else if (st) lost = G.request({ kind: 'devBuy', siteId: st.id, dd: false });
        out.lostOk = lost && lost.ok; out.mapBefore = q.phase(tgt); out.econNow = q.dev(tgt) && q.dev(tgt).st;
        const rs = await M.resync(G.landSnapshot()); out.resync = { ok: rs.ok, rejected: rs.rejected && rs.rejected.length }; out.mapAfter = q.phase(tgt);
        const st0 = M.exportState(); const ra = M.applyEvents(lost.events); const st1 = M.exportState(); out.retryChangedKeys = Object.keys(st1).filter(k => JSON.stringify(st0[k]) !== JSON.stringify(st1[k])); /* 'applied' (received eventIds) is expected to grow */ out.retry = { acked: ra.length, rejected: (ra.rejected || []).length, note: '古い rev は受理済みとして記録し、状態は変えない' }; out.retryMapSame = out.retryChangedKeys.every(k => k === 'applied'); out.mapAfterRetry = q.phase(tgt); return out; }, ids);
      T('LAND-23', '地図イベント適用失敗・再同期', ['未知の区画への landState を配送（拒否）', '経済だけを進めてイベントを落とす', 'landSnapshot で resync、落としたイベントを後から再送'], '経済正本を巻き戻さず、再送・snapshot復元で整合', r.rejected.length === 1 && r.econSame && r.lostOk && r.mapBefore !== r.mapAfter && r.resync.ok && r.retryMapSame && r.retry.rejected === 0 && r.mapAfterRetry === r.mapAfter, r);
    }
    /* LAND-11: style, time, LOD, re-entry keep state and placement */
    {
      const r = await p.evaluate(async ids => { const q = window.__qa, M = window.CityMap, C = window.__city; const pids = [ids.fin, ids.merged, ids.kanda, ids.bay].filter(Boolean);
        const snap = () => JSON.stringify(pids.map(id => { const g = q.P(id), rr = q.rec(id); return [id, g.land && g.land.phase, g.buildingId, g.type, g.landOwner, rr && rr.aabb && rr.aabb.map(v => +v.toFixed(1))]; }));
        const s0 = snap(), out = { steps: {} }; for (const st of ['A', 'C', 'B']) { await C.style(st); out.steps['style' + st] = snap() === s0; }
        for (const t of ['dusk', 'night', 'day']) { C.time(t); } out.steps.time = snap() === s0; for (const L of [0, 1, 2]) C.lod(L); C.lod(null); out.steps.lod = snap() === s0;
        await C.rebuild(); out.steps.reentry = snap() === s0; return out; }, ids);
      T('LAND-11', 'A/B/C・昼夕夜・LOD・都市再入場', ['スタイル A→C→B、時刻 夕→夜→昼、LOD 0/1/2、都市を再生成'], '状態と物理配置が維持される', Object.values(r.steps).every(Boolean), r);
    }
    /* LAND-10: save -> reload (build / halt / done) */
    {
      const pre = await p.evaluate(ids => { const q = window.__qa, G = window.__mock, out = {}; /* one project mid-build, one halted */
        const d = q.dev(ids.child2); if (d && d.st === 'land') q.req({ kind: 'devStart', devId: d.id, devKind: 'office', grade: 'std', f: 1, how: 'hold' }); q.week(3);
        const dm = q.dev(ids.merged); if (dm && dm.st === 'done') { q.req({ kind: 'qaDemolish', devId: dm.id }); q.req({ kind: 'devStart', devId: dm.id, devKind: 'resi', grade: 'std', f: 1, how: 'hold' }); q.week(2); q.req({ kind: 'qaHalt', devId: dm.id }); q.week(1); }
        const pids = [ids.child2, ids.merged, ids.fin]; const sig = pids.map(id => { const g = q.P(id), r = q.rec(id); return { id, phase: g.land.phase, bid: g.buildingId, owner: g.landOwner, prog: g.land.progress, aabb: r && r.aabb.map(v => +v.toFixed(1)) }; });
        return { map: window.CityMap.exportState(), econ: JSON.parse(q.econ()), sig, pids }; }, ids);
      const { ctx: c2, p: p2, errs: e2 } = await open('style=B'); await helpers(p2);
      const post = await p2.evaluate(async pre => { const M = window.CityMap, G = window.__mock, q = window.__qa; G.s = pre.econ; /* the game's own load (mock) */ const r = await M.importState(pre.map); await M.resync(G.landSnapshot());
        return { regenerated: r && r.regenerated, sig: pre.pids.map(id => { const g = q.P(id), rr = q.rec(id); return { id, phase: g && g.land.phase, bid: g && g.buildingId, owner: g && g.landOwner, prog: g && g.land.progress, aabb: rr && rr.aabb.map(v => +v.toFixed(1)) }; }) }; }, pre);
      const f = await shot(p2, 'LAND-10', pre.pids[0]);
      T('LAND-10', '着工中/中断中/完成後の保存・再読込', ['着工中（銀座の分筆地）・中断中（多摩の統合地）・完成（丸の内）を作る', 'exportState とモック経済を保存し、新しいページで読み込み'], '同じID、所有、進捗、配置を復元', JSON.stringify(pre.sig) === JSON.stringify(post.sig) && pre.sig.some(s => s.phase === 'halt') && pre.sig.some(s => s.phase === 'build'), { before: pre.sig, after: post.sig, regenerated: post.regenerated, errors: e2.slice(0, 3) }, [f]);
      await c2.close();
    }
    /* LAND-20: repeated build / demolish cycles: no leaks, no stale meshes or markers */
    {
      const r = await p.evaluate(ids => { const q = window.__qa, M = window.CityMap, C = window.__city, out = { cycles: [] }; const d = q.dev(ids.fin); if (window.gc) window.gc();
        for (let i = 0; i < 6; i++) { if (q.phase(ids.fin) === 'done') q.req({ kind: 'qaDemolish', devId: d.id }); q.req({ kind: 'devStart', devId: d.id, devKind: 'parking', grade: 'std', f: 1, how: 'hold' }); let n = 0; while (q.phase(ids.fin) !== 'done' && n++ < 40) q.week(1); M.previewPlan(ids.fin, { kind: 'office', gfa: 5000 }); M.clearPreview(); if (window.gc) window.gc(); out.cycles.push(Object.assign({ bid: q.P(ids.fin).buildingId }, q.mem())); }
        const bids = out.cycles.map(c => c.bid); out.uniqueGens = new Set(bids).size === bids.length; out.staleRecords = C.gen.buildings.filter(b => b.parcelId === ids.fin).length; out.rb = M.rebuildStats(); return out; }, ids);
      const c = r.cycles; const growth = c[c.length - 1].geo - c[1].geo, mk = c[c.length - 1].markers - c[1].markers;
      T('LAND-20', '連続建設・解体・分割/統合の負荷', ['丸の内で 解体→駐車場着工→竣工→プレビュー/取消 を 6 回', '各回の geometry/texture/marker 数を記録'], 'リソース漏れ・古いメッシュ・マーカー残存なし', Math.abs(growth) <= 4 && mk === 0 && r.uniqueGens && r.staleRecords === 1, { growthGeo: growth, markerDelta: mk, cycles: c, uniqueGens: r.uniqueGens, staleRecords: r.staleRecords, rebuild: r.rb });
    }
    /* LAND-21: old saves */
    {
      const r = await p.evaluate(async () => { const M = window.CityMap, q = window.__qa, C = window.__city, out = {};
        const anyB = C.gen.buildings.find(b => b.buildingId && !b.vacant && !b.fac && !b.owner && !(M.getBuilding(b.parcelId) || {}).owner); const ax = (anyB.aabb[0] + anyB.aabb[3]) / 2, az = (anyB.aabb[2] + anyB.aabb[5]) / 2; /* Phase 3 saved anchors as {x,z} */
        const v1 = { v: 1, cityId: 'tokyo', layoutVersion: 'tokyo-L3.0', seq: 3, parcels: { [anyB.parcelId]: { owner: 'ent.rival.shinjuku', anchor: { x: ax, z: az } }, 'tokyo.ghost.p9999': { owner: 'ent.player', anchor: { x: 9999, z: 9999 } } }, facilities: {}, entities: {}, applied: {}, log: [] };
        const r1 = await M.importState(v1); const st = M.exportState(); out.v1 = { migratedNote: (st.history || []).some(l => l.kind === 'stateMigrated'), layoutNote: (st.history || []).some(l => l.kind === 'migrate'), v: st.v, ownerBefore: anyB.owner || null, ghostKept: !!st.parcels['tokyo.ghost.p9999'] || (st.unplaced || []).some(u => u.parcelId === 'tokyo.ghost.p9999'), unplaced: (st.unplaced || []).map(u => u.parcelId), ghostRendered: !!q.P('tokyo.ghost.p9999'), ownerApplied: (M.getBuilding(anyB.parcelId) || {}).owner };
        const r2 = await M.importState({}); out.empty = { buildings: C.gen.buildings.length, vacant: M.getVacantParcels().length }; const r3 = await M.importState({ cityId: 'osaka' }); out.otherCity = { vacant: M.getVacantParcels().length }; return out; });
      T('LAND-21', '保存した旧版地図からの移行', ['Phase 3 形式（v1）の CityState を読み込み：既知区画の所有と、存在しない区画を含む', '地図差分のない旧セーブ（空）と別都市のセーブ'], '不明・曖昧な参照は保持し、誤った敷地に割り当てない', r.v1.migratedNote && r.v1.v === 2 && r.v1.ghostKept && !r.v1.ghostRendered && r.v1.ownerApplied === 'ent.rival.shinjuku' && r.empty.vacant > 0 && r.otherCity.vacant > 0, r);
    }
    T('LAND-errors', 'land: JS エラーなし', [], 'コンソールエラー 0', errs.length === 0, errs.slice(0, 5));
    await ctx.close();
  };

  /* =============================== ENG =============================== */
  SECT.eng = async () => {
    const { ctx, p, errs } = await open('style=B'); await helpers(p);
    /* ENG-01 */
    const g = await p.evaluate(async () => { const C = window.__city, out = {};
      const norm = G => JSON.stringify({ parcels: G.lots.map(l => [l.id, l.type, l.floors, +l.cx.toFixed(2), +l.cz.toFixed(2), +l.w.toFixed(2), +l.d.toFixed(2), +l.rot.toFixed(4)]), buildings: G.buildings.map(b => [b.buildingId, b.modelId, b.kind]), bus: G.busStops, walls: G.retainingWalls });
      for (const id of ['tokyo', 'qa-ny', 'qa-hk', 'qa-ldn']) { const P0 = CE.migrateProfile(CE.PROFILES[id]).profile; for (const seed of [P0.seed, 7, 424242]) { const prof = Object.assign({}, P0, { seed }); const a = CE.generate(prof, 'B', { renderer: C.renderer }), na = norm(a), ca = a.check(), ids1 = a.lots.map(l => l.id); CE.disposeTree(a.root); const b = CE.generate(prof, 'B', { renderer: C.renderer }), nb = norm(b), ids2 = b.lots.map(l => l.id); CE.disposeTree(b.root); out[id + ':' + seed] = { same: na === nb, idsStable: JSON.stringify(ids1) === JSON.stringify(ids2), uniqueIds: new Set(ids1).size === ids1.length, check: ca, lots: a.lots.length, len: na.length }; await new Promise(r => setTimeout(r, 10)); } }
      return out; });
    const allSame = Object.values(g).every(v => v.same && v.idsStable && v.uniqueIds && Object.values(v.check).every(x => x === 0));
    T('ENG-01', '同じプロファイル・複数シード', ['東京・qa-ny・qa-hk・qa-ldn × シード 3 種で 2 回ずつ生成し正規化比較', 'ID の安定性・一意性、干渉チェック'], '決定論、ID安定、衝突チェック', allSame, g);
    /* ENG-02 */
    const d = await p.evaluate(async () => { const C = window.__city, out = {}; const gen = id => { const P0 = CE.migrateProfile(CE.PROFILES[id]).profile; const a = CE.generate(Object.assign({}, P0, { seed: 1868 }), 'B', { renderer: C.renderer }); const o = { drive: a.drive, lanes: a.lanes.filter(l => l.road).map(l => ({ k: l.road.id + ':' + l.dir + ':' + l.cls, off: +(l.at - l.road.at).toFixed(2) })), poly: a.lanes.filter(l => l.poly && l.cls !== 'express').slice(0, 4).map(l => l.poly[0].map ? l.poly[0] : l.poly[0]), bus: a.busStops.map(b => ({ k: b.road + ':' + b.dir, side: b.side })) }; CE.disposeTree(a.root); return o; };
      const L = gen('tokyo'), R = gen('qa-ny'); out.drives = [L.drive, R.drive]; const mapR = new Map(R.lanes.map(x => [x.k + ':' + Math.abs(x.off), x.off]));
      let pairs = 0, opposite = 0; const byK = new Map(); for (const x of R.lanes) { (byK.get(x.k) || byK.set(x.k, []).get(x.k)).push(x.off); }
      for (const x of L.lanes) { const r = byK.get(x.k); if (!r) continue; pairs++; if (r.some(o => Math.abs(o + x.off) < 0.01)) opposite++; }
      out.lanePairs = pairs; out.laneOpposite = opposite; let bp = 0, bo = 0; const RB = new Map(R.bus.map(b => [b.k, b.side])); for (const b of L.bus) if (RB.has(b.k)) { bp++; if (RB.get(b.k) === -b.side) bo++; } out.busPairs = bp; out.busOpposite = bo;
      /* keep-left check in world terms: for a north-south road, travel +z: left-hand traffic keeps to +x?  derive from the sign convention and report */
      out.sampleL = L.lanes.slice(0, 3); out.sampleR = R.lanes.slice(0, 3); return out; });
    T('ENG-02', '左側通行と右側通行', ['同じ道路網・シードで東京（左）と qa-ny（右）を生成', '道路・方向・車線ごとの中心線からのオフセット、停留所の側を比較'], '車線・方向・交差点が設定どおり', d.drives[0] === 'left' && d.drives[1] === 'right' && d.lanePairs > 50 && d.laneOpposite === d.lanePairs && d.busPairs > 0 && d.busOpposite === d.busPairs, d);
    await ctx.close();
    /* ENG-03: each QA profile generated AND operated */
    const e3 = {}, s3 = [];
    for (const [city, kind] of [['qa-ny', 'resi'], ['qa-hk', 'resi'], ['qa-ldn', 'resi']]) {
      const { ctx: c, p: pp, errs: ee } = await open('style=B&city=' + city); await helpers(pp);
      const r = await pp.evaluate(kind => { const q = window.__qa, C = window.__city, M = window.CityMap, out = {}; out.profile = { ok: C.profileCheck.ok, errors: C.profileCheck.errors, name: M.getCity().name }; out.drive = C.gen.drive; out.curves = C.gen.curves.length; out.junctions = C.gen.graphJunctions || null; out.walls = C.gen.retainingWalls; out.bus = C.gen.busStops.length;
        let hmax = 0; for (let x = -1000; x < -420; x += 8) for (let z = -150; z < 330; z += 8) hmax = Math.max(hmax, C.gen.H(x, z)); out.hmax = +hmax.toFixed(1);
        q.req({ kind: 'setInvDept' }); const pid = q.byQa('qa-res'); out.pid = pid; out.siteId = q.site(pid).id; const b = q.req({ kind: 'devBuy', siteId: out.siteId, dd: false }); out.buy = b.ok || b.error;
        const d = q.dev(pid); const s = q.req({ kind: 'devStart', devId: d.id, devKind: kind, grade: 'std', f: 1, how: 'hold' }); out.start = s.ok || s.error; let n = 0; while (q.phase(pid) !== 'done' && n++ < 200) q.week(1);
        const l = q.lot(pid); out.final = { phase: q.phase(pid), fit: q.fits(pid), ground: +(l.base - l.hmin).toFixed(2), check: q.check() }; return out; }, kind);
      const f = await shot(pp, 'ENG-03-' + city, r.pid); const f2 = await shot(pp, 'ENG-03-' + city + '-area', null, { cam: { tx: -680, tz: 60, span: 460 }, hidePanel: true }); s3.push(f, f2);
      e3[city] = Object.assign(r, { errors: ee.slice(0, 3) }); await c.close();
    }
    const okNy = e3['qa-ny'].drive === 'right' && e3['qa-ny'].curves > 10, okHk = e3['qa-hk'].walls.runs > 0 && e3['qa-hk'].hmax > 60, okLd = e3['qa-ldn'].junctions && e3['qa-ldn'].junctions.T >= 3;
    const ops = Object.values(e3).every(r => r.profile.ok && r.buy === true && r.start === true && r.final.phase === 'done' && r.final.fit.ok && Object.values(r.final.check).every(v => v === 0) && r.errors.length === 0 && r.siteId.includes('_qa'));
    T('ENG-03', '急斜面・不規則道路・回転格子', ['?city=qa-ny / qa-hk / qa-ldn を実際に生成', '各都市で用地取得→着工→竣工（通常の週送り）', '特徴量：右側通行・回転格子、最大標高・擁壁、T字路数'], 'テストプロファイルの実際の生成と操作', okNy && okHk && okLd && ops, e3, s3);
    /* ENG-04: Phase 3 regression = tests/qa3.js on this build (run separately, merged by the runner) */
    const reg = process.env.REG3 && fs.existsSync(process.env.REG3) ? JSON.parse(fs.readFileSync(process.env.REG3, 'utf8')) : null;
    if (reg) { const vals = Object.entries(reg).filter(([k, v]) => v && v.result); const fail = vals.filter(([k, v]) => v.result === '失敗').map(([k]) => k); T('ENG-04', '東京景観・既存API・旧試作セーブ', ['Phase 3 のテスト（tests/qa3.js）を v4 ビルドに対して再実行', '旧試作セーブの読込は LAND-21'], 'Phase 3 との回帰比較、既存テスト再実行', fail.length === 0, { total: vals.length, pass: vals.filter(([k, v]) => v.result === '成功').length, fail, unverified: vals.filter(([k, v]) => v.result === '未検証').map(([k]) => k) }); }
    else T('ENG-04', '東京景観・既存API・旧試作セーブ', ['tests/qa3.js を実行し REG3=<qa-report.json> を渡す'], 'Phase 3 との回帰比較、既存テスト再実行', null, 'REG3 未指定');
    T('ENG-errors', 'eng: JS エラーなし', [], 'コンソールエラー 0', errs.length === 0, errs.slice(0, 5));
  };

  /* =============================== NAV =============================== */
  SECT.nav = async () => {
    const res = {}; const shotsN = [];
    for (const [tag, vp] of [['desktop', { viewport: { width: 1280, height: 800 } }], ['iphone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }]]) {
      const { ctx, p, errs } = await open('style=B', vp); await helpers(p); const o = {};
      const fin = await p.evaluate(() => window.__qa.byQa('qa-fin'));
      /* search -> vacant parcel */
      await p.click('#searchbtn'); await p.fill('#search input[type=search]', '更地'); await wait(300);
      o.searchHits = await p.evaluate(() => [...document.querySelectorAll('#search [data-pid], #search .row, #search button')].filter(e => /更地|用地/.test(e.textContent)).length);
      const hit = await p.$('#search button:has-text("更地"), #search .row:has-text("更地"), #search [data-pid]'); if (hit) { await hit.click(); await wait(900); }
      o.selectedAfterSearch = await p.evaluate(() => { const s = window.CityMap.selected; return s && { pid: s.parcelId, vacant: s.vacant }; });
      await p.evaluate(fin => window.CityMap.focus(fin), fin); await wait(700);
      /* locked entrance: land.buy before the investment department -> same reason as gate() */
      o.btns = await p.evaluate(() => [...document.querySelectorAll('#panel [data-fn]')].map(b => b.dataset.fn + (b.classList.contains('locked') ? ':locked' : '')));
      const btn = await p.waitForSelector('#panel [data-fn="land.buy"]', { state: 'visible', timeout: 20000 }).catch(() => null); if (btn) { await btn.click(); await wait(500); }
      o.lockedScreen = await p.evaluate(() => { const fs = document.querySelector('#fs'); return { open: fs && !fs.hidden, text: fs ? fs.querySelector('.fs-body').textContent.slice(0, 160) : '', gate: window.__bridge.gate({ inv: true }) }; });
      shotsN.push(await shot(p, 'NAV-01-' + tag + '-locked'));
      await p.click('#fs-back').catch(() => { }); await wait(300); o.backClosed = await p.evaluate(() => document.querySelector('#fs').hidden || !document.querySelector('#fs').classList.contains('open'));
      /* HQ -> investment department first (PE/VC go through it) */
      const hq = await p.evaluate(() => { window.CityMap.focus('hq'); return true; }); await wait(700);
      const inv = await p.waitForSelector('#panel [data-fn="hq.inv"]', { state: 'visible', timeout: 20000 }).catch(() => null); o.hqInvEntrance = !!inv; if (inv) { await inv.click(); await wait(400); const d = await p.$('#fs [data-a="invdept"]'); if (d) { await d.click(); await wait(300); } }
      o.invOpened = await p.evaluate(() => window.__mock.s.invDept);
      await p.click('#fs-close').catch(() => { }); await wait(300);
      /* now buy through the UI, plan with preview, cancel (no change) */
      await p.evaluate(fin => window.CityMap.focus(fin), fin); await wait(700); const b2 = await p.waitForSelector('#panel [data-fn="land.buy"]', { state: 'visible', timeout: 20000 }).catch(() => null); /* 7c-fast-1: under load the button was in the DOM but not yet visible: wait for it (as qa5b openFnBtn) */ if (b2) { await b2.click(); await wait(400); }
      const buy = await p.$('#fs [data-a="ldbuy"][data-v=""]'); if (buy) { await buy.click(); await wait(600); }
      o.phaseAfterUiBuy = await p.evaluate(fin => window.__qa.phase(fin), fin);
      await p.click('#fs-close').catch(() => { }); await wait(300); await p.evaluate(fin => window.CityMap.focus(fin), fin); await wait(700);
      const pl = await p.waitForSelector('#panel [data-fn="land.plan"]', { state: 'visible', timeout: 20000 }).catch(() => null); if (pl) { await pl.click(); await wait(800); }
      const before = await p.evaluate(() => window.__qa.mapState());
      o.previewShown = await p.evaluate(() => !!window.CityMap.preview); shotsN.push(await shot(p, 'NAV-01-' + tag + '-plan'));
      const cancel = await p.$('#fs [data-a="plcancel"]'); if (cancel) { await cancel.click(); await wait(400); }
      o.cancelNoChange = await p.evaluate(b => window.__qa.mapState() === b && !window.CityMap.preview, before);
      await p.click('#fs-close').catch(() => { }); await wait(300);
      /* notifications open and link to the map */
      const bell = await p.$('#notibtn, #bell, [aria-label*="通知"]'); if (bell) { await bell.click(); await wait(400); } o.notifications = await p.evaluate(() => { const s = document.querySelector('#notes'); return !!(s && !s.hidden); });
      o.errors = errs.slice(0, 3); res[tag] = o; await ctx.close();
    }
    const okv = o => o.searchHits > 0 && o.btns.includes('land.buy:locked') && o.lockedScreen.open && !o.lockedScreen.gate.ok && o.lockedScreen.text.includes(o.lockedScreen.gate.reason.slice(0, 10)) && o.backClosed && o.hqInvEntrance && o.invOpened && o.phaseAfterUiBuy === 'land' && o.previewShown && o.cancelNoChange && o.errors.length === 0;
    T('NAV-01', '施設→機能→戻る、検索・通知', ['デスクトップ・iPhone 縦で：検索「更地」→ 区画', 'ロック中の「用地を取得」を開き理由が gate() と一致', '戻る', '本社→投資部門（PE/VC より先）→ 設置', 'UI から取得 → 計画・プレビュー → 取消（差分なし）', '通知'], '既存の導線、カメラ、権限チェックを維持', okv(res.desktop) && okv(res.iphone), res, shotsN);
  };

  /* ======================= interaction (portrait / landscape / gestures / no-WebGL) ======================= */
  SECT.ix = async () => {
    const out = {};
    for (const [tag, vp] of [['portrait', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }], ['landscape', { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }]]) {
      const { ctx, p, errs } = await open('style=B', vp); await helpers(p); const o = {};
      const cv = await p.evaluate(() => { const r = document.querySelector('canvas').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      const ptr = (type, id, x, y, kind) => p.evaluate(([type, id, x, y, kind]) => { const c = document.querySelector('canvas'); c.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, pointerType: kind || 'touch', isPrimary: id === 1, bubbles: true, cancelable: true, buttons: type === 'pointerup' || type === 'pointercancel' ? 0 : 1 })); }, [type, id, x, y, kind]);
      const cam = () => p.evaluate(() => JSON.parse(JSON.stringify(window.CityMap.camera())));
      const c0 = await cam(); await ptr('pointerdown', 1, cv.x, cv.y); for (let i = 1; i <= 6; i++) await ptr('pointermove', 1, cv.x + i * 20, cv.y); await ptr('pointerup', 1, cv.x + 120, cv.y); await wait(200); const c1 = await cam(); o.drag = c1.tx !== c0.tx || c1.tz !== c0.tz;
      await ptr('pointerdown', 1, cv.x - 40, cv.y); await ptr('pointerdown', 2, cv.x + 40, cv.y); for (let i = 1; i <= 5; i++) { await ptr('pointermove', 1, cv.x - 40 - i * 15, cv.y); await ptr('pointermove', 2, cv.x + 40 + i * 15, cv.y); } await ptr('pointerup', 1, cv.x - 115, cv.y); await ptr('pointerup', 2, cv.x + 115, cv.y); await wait(200); const c2 = await cam(); o.pinch = c2.span !== c1.span;
      await p.evaluate(() => document.querySelector('[aria-label*="回転"], #rotl, .rot-l') && document.querySelector('[aria-label*="回転"], #rotl, .rot-l').click()); await wait(500); const c3 = await cam(); o.rotate = c3.yaw !== c2.yaw || c3.rot !== c2.rot;
      await ptr('pointerdown', 1, cv.x, cv.y); await ptr('pointermove', 1, cv.x + 30, cv.y); await ptr('pointercancel', 1, cv.x + 30, cv.y); await wait(100);
      const fin = await p.evaluate(() => window.__qa.byQa('qa-fin')); await p.evaluate(fin => window.CityMap.focus(fin), fin); await wait(800); await p.evaluate(() => { const M = window.CityMap, c = M.camera(); M.closePanelQuiet(); M.setCamera(c); }); await wait(300);
      const mk = await p.evaluate(fin => { window.__city.render(); const e = document.querySelector(`.mk[data-pid="${fin}"]`); if (!e) return null; const r = (e.querySelector('.pin') || e).getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2;
        /* effective hit area: how far from the pin centre a tap still lands on this marker (horizontal / vertical) */
        const hits = d => [[d, 0], [-d, 0], [0, d], [0, -d]].every(([dx, dy]) => { const el = document.elementFromPoint(x + dx, y + dy); return !!(el && el.closest && el.closest('.mk') === e); });
        let reach = 0; for (let d = 1; d <= 40; d++) { if (hits(d)) reach = d; else break; } return { x, y, pin: [Math.round(r.width), Math.round(r.height)], hitSpan: reach * 2 + 1 }; }, fin);
      if (mk) { await p.touchscreen.tap(mk.x, mk.y); await wait(600); } o.tapAfterCancel = await p.evaluate(fin => { const s = window.CityMap.selected; return !!(s && s.parcelId === fin); }, fin); o.landMarkerHit = mk && { pin: mk.pin, hitSpan: mk.hitSpan, min44: mk.hitSpan >= 44 };
      o.sheet = await p.evaluate(() => { const pn = document.querySelector('#panel'); if (!pn) return null; const r = pn.getBoundingClientRect(); return { top: Math.round(r.top), h: Math.round(r.height), vh: innerHeight }; });
      o.shot = await shot(p, 'IX-' + tag, null);
      /* back: Escape / history */
      await p.keyboard.press('Escape'); await wait(300); o.backClosesPanel = await p.evaluate(() => !window.CityMap.selected);
      /* background return */
      const f0 = await p.evaluate(() => window.__city.perf && window.__city.perf.frames || 0); await p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); await wait(300); await p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); window.__city.forceDirty && window.__city.forceDirty(); }); await wait(600);
      o.background = await p.evaluate(() => ({ ready: window.__city.ready, fatal: !document.getElementById('fatal').hidden }));
      /* overlap picking: two markers close together -> nearest wins, never a hidden one */
      o.overlap = await p.evaluate(() => { const ms = [...document.querySelectorAll('.mk')].filter(m => m.offsetParent); let best = null; for (let i = 0; i < ms.length; i++) for (let j = i + 1; j < ms.length; j++) { const a = ms[i].getBoundingClientRect(), b = ms[j].getBoundingClientRect(); const d = Math.hypot(a.left - b.left, a.top - b.top); if (!best || d < best.d) best = { d, a: ms[i], b: ms[j], ax: a.left + a.width / 2, ay: a.top + a.height / 2 }; } if (!best) return null; const top = document.elementFromPoint(best.ax, best.ay); return { d: +best.d.toFixed(1), topIsMarker: !!(top && top.closest('.mk')) }; });
      o.errors = errs.slice(0, 3); out[tag] = o; await ctx.close();
    }
    /* re-entry: world map -> city */
    { const { ctx, p, errs } = await open('style=B'); const r = await p.evaluate(async () => { const st = window.CityMap.exportState(); await window.__city.rebuild(); return { same: JSON.stringify(window.CityMap.exportState()) === JSON.stringify(st), vacant: window.CityMap.getVacantParcels().length }; }); out.reentry = r; await ctx.close(); }
    /* no WebGL */
    { const ctx = await B().newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage(); await p.addInitScript(() => { const o = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, a) { if (/webgl/.test(t)) return null; return o.call(this, t, a); }; }); await p.goto(URL + '#qa&fresh'); await p.waitForFunction(() => !document.getElementById('fatal').hidden || (window.__city && window.__city.ready), null, { timeout: 120000 }).catch(() => { }); out.noWebGL = await p.evaluate(() => ({ fatal: !document.getElementById('fatal').hidden, text: document.getElementById('fatal').textContent.slice(0, 120) })); await p.screenshot({ path: OUT + 'IX-nowebgl.jpg', type: 'jpeg', quality: 80 }); await ctx.close(); }
    const okT = o => o.drag && o.pinch && o.tapAfterCancel && o.landMarkerHit && o.landMarkerHit.min44 && o.backClosesPanel && o.background.ready && !o.background.fatal && o.errors.length === 0;
    T('IX-01', '縦横・片手タップ・ドラッグ・ピンチ・回転・pointercancel・背景復帰・重なり・ボトムシート・戻る・再入場・WebGLなし', ['iPhone 縦 390×844 / 横 844×390 で Pointer Events を合成', 'ドラッグ・2 本指ピンチ・回転ボタン・pointercancel 後のタップ・Escape・visibilitychange', '再生成（再入場）・WebGL 無効のページ'], 'すべての操作が効き、固まらない。WebGL なしは理由を表示', okT(out.portrait) && okT(out.landscape) && out.reentry.same && out.noWebGL.fatal, out, ['IX-portrait.jpg', 'IX-landscape.jpg', 'IX-nowebgl.jpg']);
  };

  /* =============================== PERF =============================== */
  SECT.perf = async () => {
    const { ctx, p, errs } = await open('style=B'); await helpers(p);
    const measure = async (label, cam) => p.evaluate(async ([label, cam]) => { const C = window.__city; if (cam) C.view(cam); await new Promise(r => setTimeout(r, 300)); C.render(); const i = C.renderer.info.render; const t0 = performance.now(); for (let k = 0; k < 5; k++) C.render(); return { label, view: cam, tris: i.triangles, calls: i.calls, msPerFrameSW: +((performance.now() - t0) / 5).toFixed(1) }; }, [label, cam]);
    const bench = []; const views = ['overview', 'mid', 'max'];
    for (const v of views) bench.push(await measure('baseline', v));
    /* B1 vacant selection */
    await p.evaluate(() => window.CityMap.focus(window.__qa.byQa('qa-fin'))); await wait(600); bench.push(await measure('vacant-selected', null));
    /* B2 multiple constructions: 10-20 concurrent projects (QA load) — every vacant parcel + split children, all started */
    const load = await p.evaluate(() => { const q = window.__qa, G = window.__mock, M = window.CityMap; G.s.cash += 2000e8; q.req({ kind: 'setInvDept' }); const t0 = performance.now();
      const started = []; for (const v of M.getVacantParcels()) { const st = q.site(v.parcelId); if (!st) continue; q.req({ kind: 'devBuy', siteId: st.id, dd: false }); }
      for (const v of M.getVacantParcels()) { if (M.canSplit(v.parcelId).ok && v.area >= 300) { const d = q.dev(v.parcelId); if (d) q.req({ kind: 'qaSplit', devId: d.id, mapOk: true }); } }
      const kinds = { com: 'office', res: 'resi', ind: 'logi' }; for (const v of M.getVacantParcels()) { const d = q.dev(v.parcelId); if (!d || d.st !== 'land') continue; const r = q.req({ kind: 'devStart', devId: d.id, devKind: kinds[d.site.zone] || 'parking', grade: 'std', f: 1, how: 'hold' }); if (r.ok) started.push(v.parcelId); }
      return { started: started.length, ms: Math.round(performance.now() - t0), rb: M.rebuildStats() }; });
    for (const v of views) bench.push(Object.assign(await measure('construction-' + load.started, v), { projects: load.started }));
    /* LOD switching peak, measured the Phase 2.5 way (automatic LOD and budget, zoom in/out at 5 points, worst frame) */
    const sweep = label => p.evaluate(label => { const C = window.__city; let worst = { tris: 0 };
      for (const [tx, tz] of [[-60, -40], [-330, -40], [120, 60], [-650, 150], [480, -20]]) for (const dir of [1, -1]) { const spans = []; for (let s = 900; s >= 55; s *= 0.9) spans.push(s); if (dir < 0) spans.reverse();
        for (const span of spans) { C.set({ tx, tz, span, yaw: Math.PI / 4, pitch: Math.atan(1 / Math.SQRT2) }); for (let f = 0; f < 4; f++) { C.render(); const R = C.renderer.info.render; if (R.triangles > worst.tris) worst = { label, view: 'lod-sweep', tris: R.triangles, calls: R.calls, span: Math.round(span), tx, tz }; } } }
      return worst; }, label);
    bench.push(await sweep('lod-peak-construction'));
    /* B3 continuous updates: 30 weeks with every project advancing */
    const cont = await p.evaluate(() => { const q = window.__qa, M = window.CityMap; const t = []; for (let i = 0; i < 30; i++) { const t0 = performance.now(); q.week(1); t.push(performance.now() - t0); } t.sort((a, b) => a - b); return { weeks: 30, medianMs: Math.round(t[15]), p95Ms: Math.round(t[28]), rb: M.rebuildStats() }; });
    for (const v of views) bench.push(await measure('continuous-30w', v));
    /* B4 just completed: fast-forward until every project is done */
    const ff = await p.evaluate(() => { const q = window.__qa, G = window.__mock; let n = 0; while (G.s.devp.some(d => d.st === 'build') && n++ < 300) q.week(1); return { weeks: n, done: G.s.devp.filter(d => d.st === 'done').length }; });
    for (const v of views) bench.push(await measure('completed', v));
    /* B5 after split/merge (already in the load); LOD peak: force near LOD everywhere */
    bench.push(await sweep('lod-peak-completed'));
    /* reference only: LOD 0 forced everywhere (a debug override; the app never does this in normal play) */
    await p.evaluate(() => window.__city.lod(0)); const forced = await measure('forced-lod0-reference', 'mid'); await p.evaluate(() => window.__city.lod(null));
    const f1 = await shot(p, 'PERF-01', null, { cam: { tx: -60, tz: -40, span: 900 }, hidePanel: true });
    const near = r => r.view === 'max' || r.view === 'lod-sweep' || r.label === 'vacant-selected'; /* the focus camera (span 170) is closer than the max view */
    const budget = r => (near(r) ? r.tris <= 500000 : r.tris <= 300000) && r.calls <= 150;
    const over = bench.filter(r => !budget(r));
    T('PERF-01', '既存都市＋新築＋複数工事', ['同じカメラ（overview/mid/max）で：基準・更地選択・' + load.started + ' 件同時工事・30 週連続更新・全竣工・LOD 切替のピーク（自動 LOD でズーム往復・5 地点、工事中と竣工後）・参考：LOD 0 強制', '三角形数・描画呼び出し・チャンク再構築時間を記録（SwiftShader のフレーム時間は参考値）'], '同条件で描画負荷を測定、予算超過を明記（≤300k / 近景 ≤500k、≤150 draw calls）', over.length === 0 && load.started >= 10, { bench, overBudget: over, forcedLod0Reference: forced, load, continuous: cont, fastForward: ff, budget: 'overview/mid ≤300k tris, near/LOD peak ≤500k, ≤150 calls' }, [f1]);
    T('PERF-02', '実機iPhone/iPad', ['実機での計測'], '測れる場合のみ実測。未実施なら未承認のまま', null, '実機が使えないため未実施（発熱・メモリの数値は作らない）。端末 JSON の取得手順は README の Owner 手順を参照');
    T('PERF-errors', 'perf: JS エラーなし', [], 'コンソールエラー 0', errs.length === 0, errs.slice(0, 5));
    await ctx.close();
  };
  await PAR.each(['land', 'eng', 'nav', 'ix', 'perf'].filter(n => only === 'all' || only === n), (n, _i, br) => ALS.run(br, SECT[n]), b, LAUNCH, { weight: n => n === 'perf' ? 1 : 0 }); /* QA_JOBS>1: PERF-01 (~27 min, one page) starts first */
  T('NET', 'ネットワーク要求なし（オフライン単一ファイル）', [], '外部要求 0', net.length === 0, net.slice(0, 3));
  fs.writeFileSync(OUT + 'qa-report' + (only === 'all' ? '' : '-' + only) + '.json', JSON.stringify(rep, null, 1));
  await b.close();
})();

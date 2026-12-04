#!/usr/bin/env node
/* Phase 6A — two map cities (Tokyo + New York) on the isolated game copy.   node tests/qa6a.js [all|map|game|long|ui]
   env: GAME (bridge copy, default dist/atlas-rev85-bridge.html), MAP (default dist/tokyo-city.html), OUT (default shots/v6a/n),
        REV85 (attached rev85, for N07), TOKYO_REF_MAP (the Phase 5F map build, for N02: Tokyo's generated world must not change)
   HARNESS steps (never counted as natural behaviour): new game seed/cash (window.__atlas.newGame), investment department on, dialogs closed with the
   game's closeModal, the development screen's city selector set to New York with the game's own input handler (data-act-input="devcity"),
   cash added for the long run. Every purchase is the game's own button. */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.resolve(process.env.OUT || path.join(ROOT, 'shots/v6a/n')); fs.mkdirSync(OUT, { recursive: true });
process.env.GAME = process.env.GAME || path.join(ROOT, 'dist/atlas-rev85-bridge.html');
const GAME = path.resolve(process.env.GAME), MAP = path.resolve(process.env.MAP || path.join(ROOT, 'dist/tokyo-city.html')), REV85 = process.env.REV85 || null, REF = process.env.TOKYO_REF_MAP || null;
const { PAGE_LIB, openGame, openMap } = require('./qa5b.js'), R = require('../src/econ-rev85-readonly.js');
const SECTION = process.argv[2] || 'all', on = s => SECTION === 'all' || SECTION === s || (SECTION === 'short' && s !== 'long'); /* short = map + game + ui (the runner runs long as its own step) */
const results = [], extra = {}, repFile = path.join(OUT, 'qa6a-report' + (SECTION === 'all' ? '' : '-' + SECTION) + '.json');
const sha = f => { try { return crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'); } catch (e) { return null; } };
const T = (id, name, status, detail) => { results.push({ id, name, status, detail }); fs.writeFileSync(repFile, JSON.stringify({ section: SECTION, when: new Date().toISOString(), game: path.basename(GAME), gameSha: sha(GAME), mapSha: sha(MAP), results, extra }, null, 1)); console.log(id, status, name, '—', JSON.stringify(detail).slice(0, 700)); };
const ok = (id, name, cond, detail) => T(id, name, cond ? '成功' : '失敗', detail);
const stable = R.stable, H = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
const LAUNCH = { args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info'] };

/* ---------- the map alone ---------- */
async function mapPage(browser, file, city) {
  const ctx = await browser.newContext({ viewport: { width: 800, height: 600 }, deviceScaleFactor: 1 }), p = await ctx.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message)); await p.goto('file://' + file + (city ? '?city=' + city : ''), { timeout: 180000 });
  await p.waitForFunction(() => window.__cityReady || document.querySelector('#fatal:not([hidden])'), null, { timeout: 240000 }); return { ctx, p, errs };
}
/* the generated world as data (records only; the generation time is left out) */
const worldOf = p => p.evaluate(() => { const g = window.__city.gen, r = x => typeof x === 'number' ? Math.round(x * 1000) / 1000 : x;
  const strip = o => { const q = {}; for (const k in o) { const v = o[k]; if (v == null || typeof v === 'function' || (typeof v === 'object' && !Array.isArray(v))) continue; if (Array.isArray(v)) { try { q[k] = JSON.stringify(v).slice(0, 200); } catch (e) { q[k] = 'circ' + v.length; } } else q[k] = r(v); } return q; };
  const out = {}; for (const k of ['buildings', 'landmarks', 'trees', 'cars', 'lamps', 'signals', 'lanes', 'busStops']) if (Array.isArray(g[k])) out[k] = g[k].map(strip);
  const st = Object.assign({}, g.stats); delete st.ms; out.stats = st; return { world: out, check: window.__city.profileCheck, reserveErrors: g.reserveErrors, layout: CityMap.getCity().layoutVersion, cityId: CityMap.getCity().cityId, cands: CityMap.getDevCandidates() }; });
const digest = w => Object.fromEntries(Object.entries(w).map(([k, v]) => [k, H(JSON.stringify(v)) + (Array.isArray(v) ? ' n=' + v.length : '')]));

async function mapTests(browser) {
  const a = await mapPage(browser, MAP, 'newyork'), wa = await worldOf(a.p); await a.ctx.close();
  const b = await mapPage(browser, MAP, 'newyork'), wb = await worldOf(b.p); await b.ctx.close();
  const da = digest(wa.world), db = digest(wb.world), types = {}; for (const x of wa.world.buildings) types[x.kind] = (types[x.kind] || 0) + 1;
  extra.nyWorld = { digest: da, types };
  ok('N01', 'NY の地図：プロファイル検査・予備区画 46・2 回の生成が同一（決定的）', wa.check.ok && wa.reserveErrors.length === 0 && wa.cityId === 'newyork' && wa.cands.filter(c => c.tier === 3).length === 46 && stable(da) === stable(db) && !a.errs.length && !b.errs.length && ['brownstone', 'castiron', 'deco'].every(t => types[t] > 0),
    { check: wa.check.errors, warnings: wa.check.warnings, reserveErrors: wa.reserveErrors, tier3: wa.cands.filter(c => c.tier === 3).length, same: stable(da) === stable(db), buildings: wa.world.buildings.length, usa: { brownstone: types.brownstone, castiron: types.castiron, deco: types.deco }, errs: a.errs.concat(b.errs) });
  const fx = JSON.parse(fs.readFileSync(path.join(ROOT, 'fixtures/map/newyork-candidates.json'), 'utf8')), ids = fx.candidates.map(c => c.id);
  ok('N03', 'NY 候補地の固定ファイル＝地図が出す候補（版・内容とも同一、ID 重複なし）', fx.layoutVersion === wa.layout && stable(fx.candidates) === stable(wa.cands) && new Set(ids).size === ids.length,
    { layout: [fx.layoutVersion, wa.layout], count: [fx.candidates.length, wa.cands.length], same: stable(fx.candidates) === stable(wa.cands), byTier: [1, 2, 3].map(t => fx.candidates.filter(c => (c.tier || 1) === t).length) });
  /* N02: Tokyo's generated world is the Phase 5F one, record for record */
  if (!REF) T('N02', '東京の生成結果が 5F と同一（全記録）', '未検証', { why: 'TOKYO_REF_MAP not set' });
  else { const t = await mapPage(browser, MAP, null), wt = await worldOf(t.p); await t.ctx.close(); const r = await mapPage(browser, REF, null), wr = await worldOf(r.p); await r.ctx.close();
    const dt = digest(wt.world), dr = digest(wr.world), diff = Object.keys(dr).filter(k => dt[k] !== dr[k]);
    ok('N02', '東京の生成結果が 5F と同一（全記録）', !diff.length && wt.layout === wr.layout && stable(wt.cands) === stable(wr.cands) && !t.errs.length, { ref: path.basename(REF), refSha: sha(REF), diff, layout: wt.layout, cands: wt.cands.length, digest: dt }); }
}

/* ---------- N12: the two cities side by side: look, load time, render budget, memory, touch E2E (iPhone / iPad sized viewports) ----------
   SwiftShader (software GL in this container): triangles / draw calls / load seconds are this machine's numbers, NOT device FPS or device memory. */
const VPS = { iphone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }, ipad: { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }, desktop: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 } };
async function lookTests(browser) {
  const rows = {}, bad = [];
  for (const city of ['tokyo', 'newyork']) for (const [vp, opt] of Object.entries(VPS)) {
    const ctx = await browser.newContext(opt), p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    const t0 = Date.now(); await p.goto('file://' + MAP + (city === 'tokyo' ? '' : '?city=' + city), { timeout: 180000 });
    await p.waitForFunction(() => window.__cityReady || document.querySelector('#fatal:not([hidden])'), null, { timeout: 240000 }); const loadMs = Date.now() - t0;
    const o = { loadMs, city: await p.evaluate(() => CityMap.getCity().cityId), fatal: await p.evaluate(() => !!document.querySelector('#fatal:not([hidden])')), perf: {} };
    for (const n of ['overview', 'mid', 'max']) { await p.evaluate(n => window.__city.view(n), n); await p.waitForTimeout(900);
      o.perf[n] = await p.evaluate(() => { const c = window.__city; c.render(); c.render(); const R = c.renderer.info.render; return { tris: R.triangles, calls: R.calls }; });
      if (vp !== 'desktop' || n !== 'overview') await p.screenshot({ path: path.join(OUT, `n12-${city}-${vp}-${n}.jpg`), type: 'jpeg', quality: 78 }); }
    await p.evaluate(() => window.__city.view('overview')); await p.waitForTimeout(600);
    o.mem = await p.evaluate(() => { const i = window.__city.renderer.info; return { geometries: i.memory.geometries, textures: i.memory.textures, programs: (i.programs || []).length, heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null, dom: document.getElementsByTagName('*').length }; });
    if (opt.hasTouch) { /* drag / pinch / tap a building, with Pointer Events as qa4 IX-01 does */
      const cv = await p.evaluate(() => { const r = document.querySelector('canvas').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      const ptr = (type, id, x, y) => p.evaluate(([type, id, x, y]) => document.querySelector('canvas').dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, pointerType: 'touch', isPrimary: id === 1, bubbles: true, cancelable: true, buttons: type === 'pointerup' ? 0 : 1 })), [type, id, x, y]);
      const cam = () => p.evaluate(() => JSON.parse(JSON.stringify(CityMap.camera())));
      const c0 = await cam(); await ptr('pointerdown', 1, cv.x, cv.y); for (let i = 1; i <= 6; i++) await ptr('pointermove', 1, cv.x + i * 20, cv.y + i * 6); await ptr('pointerup', 1, cv.x + 120, cv.y + 36); await p.waitForTimeout(250); const c1 = await cam(); o.drag = c1.tx !== c0.tx || c1.tz !== c0.tz;
      await ptr('pointerdown', 1, cv.x - 40, cv.y); await ptr('pointerdown', 2, cv.x + 40, cv.y); for (let i = 1; i <= 5; i++) { await ptr('pointermove', 1, cv.x - 40 - i * 15, cv.y); await ptr('pointermove', 2, cv.x + 40 + i * 15, cv.y); } await ptr('pointerup', 1, cv.x - 115, cv.y); await ptr('pointerup', 2, cv.x + 115, cv.y); await p.waitForTimeout(250); const c2 = await cam(); o.pinch = c2.span < c1.span;
      await p.evaluate(() => window.__city.view('mid')); await p.waitForTimeout(900);
      /* a point on screen whose pick is a building (scan a grid), then a real touch tap there must select it */
      const hit = await p.evaluate(() => { const c = window.__city; c.render(); const W = innerWidth, Hh = innerHeight; for (let gy = 0.35; gy <= 0.65; gy += 0.05) for (let gx = 0.3; gx <= 0.7; gx += 0.05) { const x = Math.round(W * gx), y = Math.round(Hh * gy), el = document.elementFromPoint(x, y); if (!el || el.tagName !== 'CANVAS') continue; const id = c.pickAt(x, y); if (id) return { x, y, id }; } return null; });
      if (hit) { await p.touchscreen.tap(hit.x, hit.y); await p.waitForTimeout(700); }
      o.tap = hit && await p.evaluate(id => { const s = CityMap.selected; return { want: id, got: s && (s.id || s.parcelId || s.facilityId) || null, open: !!s, panel: !!document.querySelector('#panel:not([hidden])') }; }, hit.id);
      await p.screenshot({ path: path.join(OUT, `n12-${city}-${vp}-tap.jpg`), type: 'jpeg', quality: 78 });
      await p.keyboard.press('Escape'); await p.waitForTimeout(300); o.closed = await p.evaluate(() => !CityMap.selected); }
    const lodTarget = await p.evaluate(() => window.__city.LM.target);
    o.errs = errs.slice(0, 3); await ctx.close(); rows[city + '/' + vp] = o;
    /* budget: on the desktop viewport E09's (overview/mid 300k, max 500k, the camera E09 uses); on the touch viewports the map's own LOD ceiling
       (LM.target + 8,000, the value the renderer itself demotes detail to stay under) and max 500k; draw calls 225 everywhere */
    o.lodCeiling = lodTarget + 8000;
    const budget = n => n === 'max' ? 500000 : opt.hasTouch ? o.lodCeiling : 300000, over = Object.entries(o.perf).filter(([n, r]) => r.tris > budget(n) || r.calls > 225).map(([n, r]) => n + ':' + r.tris + '/' + r.calls);
    const fail = [o.fatal && 'fatal', o.city !== city && 'city', over.length && 'budget ' + over, errs.length && 'errors', opt.hasTouch && !o.drag && 'drag', opt.hasTouch && !o.pinch && 'pinch', opt.hasTouch && !(o.tap && o.tap.open) && 'tap', opt.hasTouch && !o.closed && 'close'].filter(Boolean);
    if (fail.length) bad.push(city + '/' + vp + ': ' + fail.join(', ')); }
  ok('N12', '2 都市の比較（iPhone 390×844・iPad 820×1180・デスクトップ）：ロード・全景/中距離/最接近の三角形と描画呼び出し（デスクトップは E09 と同じ 30 万・50 万、タッチの画面は地図自身の LOD の上限〔LM.target＋8,000〕・最接近 50 万、描画呼び出し 225 以内）・メモリ（ジオメトリ・テクスチャ・JS ヒープ）・タッチのドラッグ／ピンチ／建物のタップで選択／閉じる、ページのエラー 0。数値は SwiftShader（実機の FPS・メモリではない）',
    !bad.length, { bad, rows, shots: 'n12-{tokyo,newyork}-{iphone,ipad,desktop}-{overview,mid,max,tap}.jpg', note: 'SwiftShader software rendering in a container; not device numbers' });
}

/* ---------- the game copy ---------- */
const ui = (p, o) => p.evaluate(o => window.__qa.ui(o), o);
const setCity = (p, c) => p.evaluate(c => { const d = document.querySelector('#devCity'); if (!d) return { ok: false, error: 'no #devCity' }; d.value = c; d.dispatchEvent(new Event('input', { bubbles: true })); d.dispatchEvent(new Event('change', { bubbles: true })); window.__qa.cm(); return { ok: window.__atlas.ui.devCity === c, harness: true }; }, c);
const KIND = { com: 'office', res: 'resi', ind: 'logi' }; /* one use the game offers in each zoning (ZONE[zone].kinds) */
const buyIn = async (p, city, site) => { const c = await setCity(p, city); if (!c.ok) return c; return ui(p, { op: 'buy', site }); };
async function steps(p, n) { for (let i = 0; i < n; i++) { const r = await ui(p, { op: 'step' }); if (!r.ok) return r; } return { ok: true }; }
const views = p => p.evaluate(() => { const s = v => v.ok ? { placed: v.out.alloc.placements.map(q => [q.key, q.cand, q.state]).sort(), held: v.out.alloc.held.map(h => [h.key, h.state]).sort(), unplaced: v.out.alloc.unplaced.map(u => [u.key, u.reason]).sort() } : { error: v.error };
  return { tyo: s(window.__atlasMap.view('qa6a')), tyo2: s(window.__atlasMap.view('qa6a', 'tyo')), nyc: s(window.__atlasMap.view('qa6a', 'nyc')) }; });
const stored = p => p.evaluate(() => JSON.parse(localStorage.getItem(window.__atlas.SAVE_KEY)));
async function reload(p) { await p.reload({ timeout: 180000 }); await p.waitForFunction(() => window.__atlasBridge && window.__atlas && window.__atlas.S, null, { timeout: 180000 }); await p.evaluate(PAGE_LIB);
  await p.evaluate(() => { const b = document.querySelector('[data-act="continue"]'); if (b) b.click(); window.__qa.cm(); window.__qa.both({ op: 'tab', v: 'pres', hq: 'inv' }); }); }
/* the scenario of N04-N07: Tokyo and New York sites bought with the game's buttons, a few weeks, a start in New York */
async function scenario(p) {
  await p.evaluate(() => window.__qa.setup(24680, 4000)); const log = [];
  log.push(['nyc0', await buyIn(p, 'nyc', 'Lnyc0')], ['nyc1', await buyIn(p, 'nyc', 'Lnyc1')], ['tyo0', await buyIn(p, 'tyo', 'Ltyo0')]);
  log.push(['weeks', await steps(p, 3)]);
  const dev = await p.evaluate(() => (window.__atlas.S.devp || []).filter(d => d.site.city === 'nyc' && d.st === 'land').map(d => [d.id, d.site.zone])[0]);
  if (dev) { await setCity(p, 'nyc'); log.push(['start', await ui(p, { op: 'start', id: dev[0], plan: { kind: KIND[dev[1]], grade: 'std', f: 0.9, how: 'hold' } })]); }
  log.push(['weeks2', await steps(p, 4)]); return { log, dev };
}

async function gameTests(browser) {
  const g = await openGame(browser), p = g.p; const sc = await scenario(p);
  const econ = await p.evaluate(() => ({ devp: window.__atlas.S.devp.map(d => [d.id, d.site.id, d.site.city, d.st]), hash: window.__qa.hash() }));
  const v = await views(p), ver = await p.evaluate(() => [window.__atlasMap.verify(), window.__atlasMap.verify(true)]);
  const nycKeys = econ.devp.filter(d => d[2] === 'nyc').map(d => 'site:' + d[1]);
  const onNy = nycKeys.every(k => v.nyc.placed.some(q => q[0] === k && q[1].startsWith('newyork.') && q[2] === 'occupy')), offTyo = nycKeys.every(k => v.tyo.unplaced.some(u => u[0] === k && u[1] === 'other-map-city'));
  const tyoOnTyo = v.tyo.placed.filter(q => /Ltyo/.test(q[0])).every(q => q[1].startsWith('tokyo.')) && v.nyc.placed.every(q => q[1].startsWith('newyork.'));
  ok('N04', '2 都市の割り当て：NY の用地は NY の区画に、東京の表では「別の地図都市」。増分＝全再計算（両都市、表あり・表なし）', sc.log.every(([, r]) => r.ok) && nycKeys.length >= 2 && onNy && offTyo && tyoOnTyo && stable(v.tyo) === stable(v.tyo2) && ver.every(x => x.ok && x.same && x.allSame) && !g.errs.length,
    { log: sc.log.map(([k, r]) => [k, r.ok, r.error || null]), devp: econ.devp, nyc: v.nyc.placed, verify: ver, errs: g.errs.slice(0, 5) });
  /* N05: save and load */
  await p.evaluate(() => window.__atlas.save()); const s1 = await stored(p), t1 = await p.evaluate(() => [window.__atlasMap.table(), window.__atlasMap.table('nyc')]);
  await reload(p); const st2 = await p.evaluate(() => window.__atlasMap.status()), t2 = await p.evaluate(() => [window.__atlasMap.table(), window.__atlasMap.table('nyc')]), v2 = await views(p);
  const strip = t => t && Object.assign({}, t, { history: undefined });
  ok('N05', 'セーブ／読み込み：S.map に東京と NY の表、読み込み後は両都市とも復元（表・配置が同一）', s1.map && s1.map.alloc.tyo && s1.map.alloc.nyc && s1.map.cities.nyc.layoutVersion === 'newyork-L1.0' && st2.mode === 'restored' && st2.cities.nyc.mode === 'restored'
    && stable(strip(t1[0])) === stable(strip(t2[0])) && stable(strip(t1[1])) === stable(strip(t2[1])) && stable(v.nyc) === stable(v2.nyc) && stable(v.tyo) === stable(v2.tyo),
    { cities: s1.map && s1.map.cities, mode: st2.mode, nycMode: st2.cities.nyc.mode, bytes: JSON.stringify(s1.map).length, nycEntries: Object.keys((s1.map.alloc.nyc || {}).entries || {}).length });
  /* N06: a save made before Phase 6A (S.map with Tokyo only): New York is rebuilt from the economy; Tokyo's table is untouched */
  await p.evaluate(() => { const k = window.__atlas.SAVE_KEY, o = JSON.parse(localStorage.getItem(k)); delete o.map.alloc.nyc; delete o.map.cities.nyc; localStorage.setItem(k, JSON.stringify(o)); });
  await reload(p); const st3 = await p.evaluate(() => window.__atlasMap.status()), v3 = await views(p), t3 = await p.evaluate(() => window.__atlasMap.table());
  await p.evaluate(() => window.__atlas.save()); const s3 = await stored(p);
  ok('N06', '6A より前のセーブ（東京の表だけ）：NY は経済から作り直し（配置は同一）、東京の表は変わらない、次のセーブで NY の表が書かれる', st3.mode === 'restored' && st3.cities.nyc.mode === 'rebuilt-city' && stable(v3.nyc.placed) === stable(v.nyc.placed) && stable(v3.nyc.unplaced) === stable(v.nyc.unplaced) && stable(strip(t3)) === stable(strip(t1[0])) && !!(s3.map.alloc.nyc && s3.map.cities.nyc),
    { mode: st3.mode, nycMode: st3.cities.nyc.mode, placed: v3.nyc.placed, savedAgain: !!(s3.map.alloc.nyc) });
  /* N09: a broken New York table: the map data is quarantined (named by city), the economy loads, nothing is overwritten */
  const bad = await p.evaluate(() => { const k = window.__atlas.SAVE_KEY, o = JSON.parse(localStorage.getItem(k)), e = o.map.alloc.nyc.entries, ks = Object.keys(e).filter(x => e[x].state !== 'release' && e[x].state !== 'merged');
    if (ks.length < 2) return { error: 'not enough entries' }; e[ks[1]].parcels = e[ks[0]].parcels.slice(); const why = window.__atlasMap.validate(o.map); localStorage.setItem(k, JSON.stringify(o)); return { why, week: o.week, raw: JSON.stringify(o.map) }; });
  await reload(p); const st4 = await p.evaluate(() => window.__atlasMap.status()), wk = await p.evaluate(() => window.__atlas.S.week);
  await p.evaluate(() => window.__atlas.save()); const s4 = await stored(p);
  ok('N09', 'NY の表が壊れたセーブ：検査が都市名つきで拒否（nyc:…）、地図データは隔離・上書きしない、経済は読み込み済み', /^nyc:duplicate-parcel:/.test(bad.why || '') && st4.mode === 'quarantined' && wk === bad.week && JSON.stringify(s4.map) === bad.raw,
    { why: bad.why, mode: st4.mode, reason: st4.reason, week: wk, kept: JSON.stringify(s4.map) === bad.raw });
  extra.n04 = { econHash: econ.hash };
  await g.ctx.close();
  /* N07: the economy is the original's: the same scenario on the attached rev85 (no map, no patch) gives the same economy */
  if (!REV85) T('N07', '経済は原本 rev85 と同一（NY の用地取得を含む同じ操作）', '未検証', { why: 'REV85 not set' });
  else { const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }), q = await ctx.newPage(), errs = []; q.on('pageerror', e => errs.push(e.message));
    await q.goto('file://' + REV85, { timeout: 180000 }); await q.waitForFunction(() => window.__atlas && window.__atlas.S, null, { timeout: 180000 }); await q.evaluate(PAGE_LIB);
    const so = await scenario(q), ho = await q.evaluate(() => window.__qa.hash()); await ctx.close();
    ok('N07', '経済は原本 rev85 と同一（NY の用地取得を含む同じ操作）', ho === econ.hash && so.log.every(([, r]) => r.ok) && !errs.length, { original: ho, copy: econ.hash, errs: errs.slice(0, 3) }); }
}

/* ---------- N08: long runs in both cities (the Tokyo long gate E04 has 5 seeds x 52/156/520 weeks; New York gets the same design) ----------
   The developer is qa5c G322 / qa5e E04's (normal UI buttons: every 4 weeks buy the cheapest site it can afford, start every surveyed plot; sell at
   completion on most weeks, hold on every 8th), done in BOTH cities: the dev screen's city selector (#devCity, a UI field outside the economy hash)
   is switched to the city first, as a player does. Rival companies act on their own. The same steps on the 5F bridge copy (N08_BEFORE, no NY map)
   must give the same economy at every checkpoint: the second city's map never changes the economy. */
const DEV2 = `(n) => { const A = window.__atlas, Q = window.__qa, out = { saveMs: [], buys: { tyo: 0, nyc: 0 }, starts: { tyo: 0, nyc: 0 } };
  const city = c => { const d = document.querySelector('#devCity'); if (!d) return false; d.value = c; d.dispatchEvent(new Event('input', { bubbles: true })); d.dispatchEvent(new Event('change', { bubbles: true })); Q.cm(); return A.ui.devCity === c; };
  for (let i = 0; i < n; i++) { const S = A.S;
    if (S.week % 4 === 0) for (const c of ['tyo', 'nyc']) { if (!city(c)) return { error: 'no #devCity' };
      const free = S.sites.filter(s => s.city === c).sort((a, b) => A.sitePrice(a) - A.sitePrice(b))[0];
      if (free && A.sitePrice(free) * 1.3 < S.player.cash && Q.ui({ op: 'buy', site: free.id, dd: true }).ok) out.buys[c]++;
      for (const d of S.devp.filter(d => d.own === 'P' && d.st === 'land' && d.site.city === c)) { const kind = d.site.zone === 'com' ? 'office' : d.site.zone === 'ind' ? 'logi' : 'resi'; if (Q.ui({ op: 'start', id: d.id, plan: { kind, grade: 'std', f: 0.9, how: S.week % 8 ? 'sell' : 'hold' } }).ok) out.starts[c]++; } }
    const x = Q.ui({ op: 'step' }); if (!x.ok) return { error: 'week ' + S.week + ': ' + x.error };
    const t = performance.now(); A.save(); out.saveMs.push(performance.now() - t); }
  return out; }`;
const CHECK2 = `() => { const A = window.__atlas, M = window.__atlasMap, Q = window.__qa; if (!M) return { week: A.S.week, error: 'no __atlasMap' };
  const zoneOf = e => e.site ? e.site.zone : ({ office: 'com', retail: 'com', hotel: 'com', resi: 'res', condo: 'res', logi: 'ind', factory: 'ind' })[e.building && e.building.kind] || '?';
  const text = localStorage.getItem(A.SAVE_KEY), o = JSON.parse(text), out = { week: A.S.week, econHash: Q.hash(), saveBytes: text.length, mapBytes: o.map ? JSON.stringify(o.map).length : 0, mapMode: o.map && o.map.evicted ? 'evicted' : 'full', city: {} };
  for (const c of ['tyo', 'nyc']) { const v = M.view('qa6a-long', c); if (!v.ok) return { error: c + ':' + v.error };
    const a = v.out.alloc, ents = v.out.model.entities.filter(e => e.city === c), placed = new Map(a.placements.map(q => [q.key, q])), z = {};
    for (const e of ents) { const k = e.siteKey || e.key, zz = zoneOf(e), r = z[zz] || (z[zz] = { n: 0, placed: 0 }); r.n++; if (placed.has(k)) r.placed++; }
    const used = new Map(), dup = []; for (const q of a.placements) for (const x of q.parcels.concat(...(q.group || []).map(g => g.parcels))) { if (used.has(x)) dup.push(x); used.set(x, q.key); }
    const T = a.table, present = new Set(a.placements.map(q => q.key).concat(a.unplaced.map(u => u.key))), leak = Object.entries(T.entries).filter(([k, e]) => !present.has(k) && (e.state === 'reserve' || e.state === 'occupy') && !e.conflict).map(([k]) => k);
    const tiers = {}; for (const q of a.placements) { const t = (T.entries[q.key] || {}).tier || 1; tiers[t] = (tiers[t] || 0) + 1; }
    const pre = c === 'tyo' ? 'tokyo.' : 'newyork.', wrong = a.placements.filter(q => q.parcels.concat(...(q.group || []).map(g => g.parcels)).some(x => !x.startsWith(pre))).map(q => q.key); /* every parcel (a set: candidate joins several) is the city's own */
    out.city[c] = { n: ents.length, placed: a.placements.filter(q => ents.some(e => (e.siteKey || e.key) === q.key)).length, byZone: z, tiers, duplicates: dup.length, leak, wrongCity: wrong,
      unplaced: a.unplaced.filter(u => u.reason !== 'city-not-built' && u.reason !== 'other-map-city').map(u => ({ key: u.key, reason: u.reason, zone: u.entity && u.entity.zone, area: u.entity && Math.round(u.entity.area || 0) })),
      historyLen: o.map && o.map.alloc && o.map.alloc[c] ? (o.map.alloc[c].history || []).length : null }; }
  /* one parcel never used by both cities (the parcel ids carry the map city) */
  const ver = M.verify(), verS = M.verify(true), s = M.info().stats;
  Object.assign(out, { allSame: ver.allSame, allSameScratch: verS.allSame, mapErrors: s.errors.length, mode: M.status().mode, nycMode: (M.status().cities || {}).nyc && M.status().cities.nyc.mode });
  return out; }`;
async function longOne(browser, game, seed, W, CHK, econOnly) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 }), p = await ctx.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('console:' + m.text()); });
  await p.goto('file://' + game, { timeout: 180000 }); await p.waitForFunction(() => window.__atlas && window.__atlas.S, null, { timeout: 180000 }); await p.evaluate(PAGE_LIB); await p.evaluate(s => window.__qa.setup(s, 3000), seed);
  const rows = [], saveMs = [], ops = { buys: { tyo: 0, nyc: 0 }, starts: { tyo: 0, nyc: 0 } }, t0 = Date.now();
  for (let w = 0; w < W;) { const n = Math.min(26, W - w); const r = await p.evaluate(`(${DEV2})(${n})`); if (r.error) { rows.push({ week: w, error: r.error }); break; }
    saveMs.push(...r.saveMs); for (const c of ['tyo', 'nyc']) { ops.buys[c] += r.buys[c]; ops.starts[c] += r.starts[c]; } w += n;
    if (CHK.includes(w)) rows.push(econOnly ? await p.evaluate(() => ({ week: window.__atlas.S.week, econHash: window.__qa.hash() })) : await p.evaluate(`(${CHECK2})()`)); }
  const z = saveMs.slice().sort((a, b) => a - b), pc = q => z.length ? +z[Math.min(z.length - 1, Math.floor(z.length * q))].toFixed(2) : null;
  await ctx.close(); return { seed, weeks: W, gameSha: sha(game), rows, ops, saveMs: { p50: pc(0.5), p95: pc(0.95) }, sec: Math.round((Date.now() - t0) / 1000), jsErrors: errs.slice(0, 5) };
}
async function longTest(browser) {
  const PAR = require('./qa-par.js'), W = +(process.env.N08_WEEKS || 520), SEEDS = (process.env.N08_SEEDS || '777,2468,9001,12345,31337').split(',').map(Number), CHK = [52, 156, 520].filter(w => w < W).concat([W]);
  const BEFORE = process.env.N08_BEFORE ? path.resolve(process.env.N08_BEFORE) : null, jobs = [];
  for (const seed of SEEDS) { jobs.push({ k: 'after', seed }); if (BEFORE) jobs.push({ k: 'before', seed }); }
  const res = { after: {}, before: {} };
  await PAR.each(jobs, async (j, i, br) => { const game = j.k === 'after' ? GAME : BEFORE; res[j.k][j.seed] = await longOne(br, game, j.seed, W, CHK, j.k === 'before');
    console.log('N08', j.k, j.seed, JSON.stringify(res[j.k][j.seed].rows.map(r => r.city ? [r.week, r.city.tyo.placed + '/' + r.city.tyo.n, r.city.nyc.placed + '/' + r.city.nyc.n] : [r.week, r.error || r.econHash])), res[j.k][j.seed].sec + 's'); }, browser, () => chromium.launch(LAUNCH), { weight: j => j.k === 'after' ? 1 : 0 });
  const rows = SEEDS.flatMap(sd => (res.after[sd] || { rows: [{ error: 'not run' }] }).rows), rate = c => c.n ? c.placed / c.n : 1;
  /* the same contract as Tokyo's E04: the incremental table == a full recomputation from a copy of the table (verify(), all cities). A recomputation from NO table
     (verify(true)) does not keep placements made in earlier weeks, so it can differ after history exists (Tokyo E04/E05 in 5F: 30 of 40 checkpoints); recorded, not judged */
  const bad = rows.filter(r => r.error || !r.city || r.mapErrors || !r.allSame || ['tyo', 'nyc'].some(c => r.city[c].duplicates || r.city[c].leak.length || r.city[c].wrongCity.length || (r.city[c].historyLen || 0) > 1000));
  const full = SEEDS.every(sd => res.after[sd] && res.after[sd].rows.filter(r => !r.error).map(r => r.week).join() === CHK.join());
  const nyAct = SEEDS.every(sd => res.after[sd] && res.after[sd].ops.buys.nyc > 0 && res.after[sd].ops.starts.nyc > 0);
  const econSame = !BEFORE ? 'not run' : SEEDS.every(sd => res.before[sd] && res.before[sd].rows.length === res.after[sd].rows.length && res.before[sd].rows.every((r, i) => r.econHash === res.after[sd].rows[i].econHash));
  const worst = c => Math.min(...rows.filter(r => r.city).map(r => rate(r.city[c])));
  ok('N08', `長期（${SEEDS.length} seed × ${CHK.join('/')} 週、E04 と同じ操作を東京と NY の両方で）：両都市の地図対応の現存案件の配置率 90% 以上（全 seed・全時点）。区画の二重使用・予約リーク・別都市の区画・地図のエラー 0、増分＝表の写しからの全再計算（全都市、E04 と同じ）、履歴 1,000 件以内、経済は 5F の隔離コピーと同一`,
    !bad.length && full && nyAct && rows.every(r => r.city && rate(r.city.tyo) >= 0.9 && rate(r.city.nyc) >= 0.9) && (econSame === 'not run' || econSame === true) && SEEDS.every(sd => res.after[sd] && !res.after[sd].jsErrors.length),
    { worst: { tyo: +worst('tyo').toFixed(3), nyc: +worst('nyc').toFixed(3) }, econSameAsBefore: econSame, bad: bad.length, scratchSame: rows.filter(r => r.city).map(r => r.allSameScratch).reduce((a, x) => (a[x] = (a[x] || 0) + 1, a), {}),
      badRows: bad.slice(0, 10).map(r => r.error ? { error: r.error } : { week: r.week, allSame: r.allSame, allSameScratch: r.allSameScratch, mapErrors: r.mapErrors, mode: r.mode, nycMode: r.nycMode, why: Object.fromEntries(['tyo', 'nyc'].map(c => [c, { duplicates: r.city[c].duplicates, leak: r.city[c].leak.slice(0, 5), wrongCity: r.city[c].wrongCity.slice(0, 5), hist: r.city[c].historyLen }])) }),
      perSeed: Object.fromEntries(SEEDS.map(sd => [sd, res.after[sd] && { ops: res.after[sd].ops, sec: res.after[sd].sec, saveMs: res.after[sd].saveMs, jsErrors: res.after[sd].jsErrors,
        rows: res.after[sd].rows.map(r => r.city ? { week: r.week, saveBytes: r.saveBytes, mapBytes: r.mapBytes, mapMode: r.mapMode, tyo: { n: r.city.tyo.n, placed: r.city.tyo.placed, byZone: r.city.tyo.byZone, tiers: r.city.tyo.tiers, unplaced: r.city.tyo.unplaced, hist: r.city.tyo.historyLen }, nyc: { n: r.city.nyc.n, placed: r.city.nyc.placed, byZone: r.city.nyc.byZone, tiers: r.city.nyc.tiers, unplaced: r.city.nyc.unplaced, hist: r.city.nyc.historyLen } } : r) }])),
      before: BEFORE ? Object.fromEntries(SEEDS.map(sd => [sd, res.before[sd] && res.before[sd].rows.map(r => [r.week, r.econHash])])) : null });
}

/* ---------- N10 / N11: switching city on the map (the world view) ---------- */
async function uiTests(browser) {
  const g = await openGame(browser), p = g.p; await p.evaluate(() => window.__qa.setup(24680, 4000)); await buyIn(p, 'nyc', 'Lnyc0'); await steps(p, 1); await p.evaluate(() => window.__qa.cm());
  const { f } = await openMap(p); const c0 = await f.evaluate(() => CityMap.getCity().cityId);
  await f.click('.city'); await f.waitForSelector('#worldmap [data-city="nyc"]', { state: 'visible', timeout: 30000 }); await p.screenshot({ path: path.join(OUT, 'n10-world.png') });
  await f.click('#worldmap [data-city="nyc"] circle'); /* the dot (the group's centre lies between the dot and its label) */
  await p.waitForFunction(() => { const fr = document.getElementById('b5frame'); try { return fr && fr.contentWindow.__b5Ready && fr.contentWindow.CityMap.getCity().cityId === 'newyork'; } catch (e) { return false; } }, null, { timeout: 240000 });
  const fn = await (await p.$('#b5frame')).contentFrame(); await p.waitForTimeout(1200); await p.screenshot({ path: path.join(OUT, 'n10-newyork.png') });
  const ny = await fn.evaluate(async () => ({ city: CityMap.getCity().cityId, ready: await window.__b5Ready, title: window.frameElement && window.frameElement.title })), /* __b5Ready is a promise */ co = await p.evaluate(() => window.__atlasMap.view('qa6a', 'nyc').out.alloc.placements.length);
  await fn.click('.city'); await fn.waitForSelector('#worldmap [data-city="tyo"]', { state: 'visible', timeout: 30000 }); await fn.click('#worldmap [data-city="tyo"] circle');
  await p.waitForFunction(() => { const fr = document.getElementById('b5frame'); try { return fr && fr.contentWindow.__b5Ready && fr.contentWindow.CityMap.getCity().cityId === 'tokyo'; } catch (e) { return false; } }, null, { timeout: 240000 });
  const back = await p.evaluate(() => ({ city: window.__b5map.city, frames: document.querySelectorAll('#b5frame').length }));
  ok('N10', '地図の都市切替：世界地図から NY に入る→NY の地図（本編の割り当て）→東京に戻る（iframe は常に 1 つ）', c0 === 'tokyo' && ny.city === 'newyork' && ny.ready.ok && ny.ready.placed === co && /ニューヨーク/.test(ny.title || '') && back.city === 'tyo' && back.frames === 1 && !g.errs.length,
    { start: c0, ny: { city: ny.city, placed: ny.ready.placed, coordinator: co, title: ny.title }, back, errs: g.errs.slice(0, 5) });
  const unk = await p.evaluate(() => [window.__b5map.switchCity('xxx'), window.__atlasMap.view('qa6a', 'xxx')]);
  ok('N11', '知らない都市は開かない（切替・投影とも明示的に拒否）', !unk[0].ok && unk[0].error === 'unknown-city' && !unk[1].ok && unk[1].error === 'unknown-city', { unk });
  await g.ctx.close();
}

(async () => {
  const browser = await chromium.launch(LAUNCH);
  try { if (on('map')) await mapTests(browser); if (on('look')) await lookTests(browser); if (on('game')) await gameTests(browser); if (on('ui')) await uiTests(browser); if (on('long')) await longTest(browser); }
  catch (e) { T('N99', '試験の実行', '失敗', { error: String(e && e.stack || e).slice(0, 600) }); }
  await browser.close();
  const bad = results.filter(r => r.status === '失敗').length; console.log('qa6a', results.length, 'tests,', bad, 'failed'); process.exit(bad ? 1 : 0);
})();

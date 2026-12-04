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
const SECTION = process.argv[2] || 'all', on = s => SECTION === 'all' || SECTION === s;
const results = [], extra = {}, repFile = path.join(OUT, 'qa6a-report' + (SECTION === 'all' ? '' : '-' + SECTION) + '.json');
const sha = f => { try { return crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'); } catch (e) { return null; } };
const T = (id, name, status, detail) => { results.push({ id, name, status, detail }); fs.writeFileSync(repFile, JSON.stringify({ section: SECTION, when: new Date().toISOString(), game: path.basename(GAME), gameSha: sha(GAME), mapSha: sha(MAP), results, extra }, null, 1)); console.log(id, status, name, '—', JSON.stringify(detail).slice(0, 700)); };
const ok = (id, name, cond, detail) => T(id, name, cond ? '成功' : '失敗', detail);
const stable = R.stable, H = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
const LAUNCH = { args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] };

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

/* ---------- N08: a long run in both cities ---------- */
async function longTest(browser) {
  const g = await openGame(browser), p = g.p, W = +(process.env.N08_WEEKS || 260); await p.evaluate(() => window.__qa.setup(13579, 9000));
  let bought = 0, started = 0; const t0 = Date.now();
  for (let w = 0; w < W; w++) {
    if (w % 13 === 0) { await p.evaluate(() => window.__qa.both({ op: 'cash', add: 3000 }));
      for (const c of ['nyc', 'tyo']) { await setCity(p, c); const ids = await p.evaluate(c => (window.__atlas.S.sites || []).filter(s => s.city === c).map(s => s.id), c); for (const id of ids.slice(0, 2)) { const r = await ui(p, { op: 'buy', site: id }); if (r.ok) bought++; } }
      const land = await p.evaluate(() => (window.__atlas.S.devp || []).filter(d => d.st === 'land' && d.own === 'P').map(d => [d.id, d.site.city, d.site.zone]));
      for (const [id, c, z] of land) { await setCity(p, c); const kind = KIND[z]; const r = await ui(p, { op: 'start', id, plan: { kind, grade: 'std', f: 0.9, how: 'hold' } }); if (r.ok) started++; } }
    const r = await ui(p, { op: 'step' }); if (!r.ok) break; }
  const v = await views(p), ver = await p.evaluate(() => window.__atlasMap.verify()), info = await p.evaluate(() => window.__atlasMap.info()), week = await p.evaluate(() => window.__atlas.S.week);
  const lost = c => v[c].unplaced.filter(u => !['other-map-city', 'city-not-built'].includes(u[1]));
  const nyKeys = await p.evaluate(() => (window.__atlas.S.devp || []).filter(d => d.site.city === 'nyc').length + (window.__atlas.S.props || []).filter(q => /^D\d+$/.test(q.id) && q.city === 'nyc').length);
  await p.evaluate(() => window.__atlas.save()); const bytes = await p.evaluate(() => localStorage.getItem(window.__atlas.SAVE_KEY).length);
  ok('N08', `長期 ${W} 週（東京と NY で取得・着工を繰り返す）：両都市で置けない用地 0、増分＝全再計算、エラーなし`, week === W && lost('nyc').length === 0 && lost('tyo').length === 0 && ver.allSame && info.stats.errors.length === 0 && nyKeys > 0 && !g.errs.length,
    { week, bought, started, nycPlaced: v.nyc.placed.length, tyoPlaced: v.tyo.placed.length, lostNyc: lost('nyc').slice(0, 5), lostTyo: lost('tyo').slice(0, 5), verify: ver, syncMaxMs: +info.stats.maxMs.toFixed(1), nycSync: info.stats.city.nyc, saveBytes: bytes, sec: Math.round((Date.now() - t0) / 1000) });
  await g.ctx.close();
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
  try { if (on('map')) await mapTests(browser); if (on('game')) await gameTests(browser); if (on('ui')) await uiTests(browser); if (on('long')) await longTest(browser); }
  catch (e) { T('N99', '試験の実行', '失敗', { error: String(e && e.stack || e).slice(0, 600) }); }
  await browser.close();
  const bad = results.filter(r => r.status === '失敗').length; console.log('qa6a', results.length, 'tests,', bad, 'failed'); process.exit(bad ? 1 : 0);
})();

#!/usr/bin/env node
/* Phase 6C — four map cities (Tokyo + New York + Hong Kong + London) on the isolated game copy.   node tests/qa6c.js [all|short|map|look|game|ui|long]
   env: GAME (bridge copy, default dist/atlas-rev85-bridge.html), MAP (default dist/tokyo-city.html), OUT (default shots/v6c/p),
        REV85 (attached rev85, for Q07), REF6B_MAP (the Phase 6B map build, for Q02: Tokyo's, New York's and Hong Kong's generated worlds must not change),
        N08_BEFORE (the Phase 6B bridge copy, for Q08: the economy must not change)
   The same design as qa6b (docs/PHASE6B.md §6), with London added to every check; the city list is data (CITIES below).
   HARNESS steps (never counted as natural behaviour): new game seed/cash (window.__atlas.newGame), investment department on, dialogs closed with the
   game's closeModal, the development screen's city selector set with the game's own input handler (data-act-input="devcity"), cash added for the
   long run. Every purchase is the game's own button. */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.resolve(process.env.OUT || path.join(ROOT, 'shots/v6c/p')); fs.mkdirSync(OUT, { recursive: true });
process.env.GAME = process.env.GAME || path.join(ROOT, 'dist/atlas-rev85-bridge.html');
const GAME = path.resolve(process.env.GAME), MAP = path.resolve(process.env.MAP || path.join(ROOT, 'dist/tokyo-city.html')), REV85 = process.env.REV85 || null, REF = process.env.REF6B_MAP || null;
const { PAGE_LIB, openGame, openMap } = require('./qa5b.js'), R = require('../src/econ-rev85-readonly.js');
const SECTION = process.argv[2] || 'all', on = s => SECTION === 'all' || SECTION === s || (SECTION === 'short' && s !== 'long');
const results = [], extra = {}, repFile = path.join(OUT, 'qa6c-report' + (SECTION === 'all' ? '' : '-' + SECTION) + '.json');
const sha = f => { try { return crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'); } catch (e) { return null; } };
const T = (id, name, status, detail) => { results.push({ id, name, status, detail }); fs.writeFileSync(repFile, JSON.stringify({ section: SECTION, when: new Date().toISOString(), game: path.basename(GAME), gameSha: sha(GAME), mapSha: sha(MAP), results, extra }, null, 1)); console.log(id, status, name, '—', JSON.stringify(detail).slice(0, 700)); };
const ok = (id, name, cond, detail) => T(id, name, cond ? '成功' : '失敗', detail);
const stable = R.stable, H = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
const LAUNCH = { args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info'] };
/* the map cities of this phase: rev85 id -> map id (the same pairs as GAME_TO_MAP; checked in Q04) */
const CITIES = [['tyo', 'tokyo'], ['nyc', 'newyork'], ['hkg', 'hongkong'], ['lon', 'london']], GC = CITIES.map(c => c[0]), MAPID = Object.fromEntries(CITIES);
/* a city of rev85's table that still has no map (Q11): Lagos (Paris until Phase 7f, which gave Paris a map) */
const UNMAPPED = 'los';

/* ---------- the map alone ---------- */
async function mapPage(browser, file, city) {
  const ctx = await browser.newContext({ viewport: { width: 800, height: 600 }, deviceScaleFactor: 1 }), p = await ctx.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message)); await p.goto('file://' + file + (city ? '?city=' + city : ''), { timeout: 180000 });
  await p.waitForFunction(() => window.__cityReady || document.querySelector('#fatal:not([hidden])'), null, { timeout: 240000 }); return { ctx, p, errs };
}
/* the generated world as data (records only; the generation time is left out) — the same reduction as qa6a / qa6b */
const worldOf = p => p.evaluate(() => { const g = window.__city.gen, r = x => typeof x === 'number' ? Math.round(x * 1000) / 1000 : x;
  const strip = o => { const q = {}; for (const k in o) { const v = o[k]; if (v == null || typeof v === 'function' || (typeof v === 'object' && !Array.isArray(v))) continue; if (Array.isArray(v)) { try { q[k] = JSON.stringify(v).slice(0, 200); } catch (e) { q[k] = 'circ' + v.length; } } else q[k] = r(v); } return q; };
  const out = {}; for (const k of ['buildings', 'landmarks', 'trees', 'cars', 'lamps', 'signals', 'lanes', 'busStops']) if (Array.isArray(g[k])) out[k] = g[k].map(strip);
  const st = Object.assign({}, g.stats); delete st.ms; out.stats = st;
  /* the city's look, as data: buildings by district and type, their heights, the river */
  const look = { byDist: {}, tall: {}, river: null }; for (const b of g.buildings || []) { const d = look.byDist[b.district] || (look.byDist[b.district] = {}); d[b.kind] = (d[b.kind] || 0) + 1;
    const h = b.h || 0; if (h > (look.tall[b.district] || 0)) look.tall[b.district] = Math.round(h); }
  const pf = typeof CE !== "undefined" && CE.PROFILES[CityMap.getCity().cityId], rv = pf && pf.river; if (rv) look.river = { pts: (rv.pts || []).length, w: rv.w };
  return { world: out, look, check: window.__city.profileCheck, reserveErrors: g.reserveErrors, layout: CityMap.getCity().layoutVersion, cityId: CityMap.getCity().cityId, drive: g.drive, cands: CityMap.getDevCandidates() }; });
const digest = w => Object.fromEntries(Object.entries(w).map(([k, v]) => [k, H(JSON.stringify(v)) + (Array.isArray(v) ? ' n=' + v.length : '')]));

/* Q14: a regional kit adds types under NEW names only. A name defined twice (e.g. a UK 'terrace' over the common kit's 'terrace') would silently
   change the other cities' buildings, and the generator keeps the first MIN/MAX entry. Static check over the asset sources. */
function kitNames() {
  const files = fs.readdirSync(path.join(ROOT, 'src')).filter(f => /^assets-.*\.js$/.test(f)), defs = {}, extras = {};
  for (const f of files) { const s = fs.readFileSync(path.join(ROOT, 'src', f), 'utf8');
    const names = new Set([...s.matchAll(/\bT\.([a-z0-9_]+)\s*=(?!=)/g)].map(m => m[1]));
    if (f === 'assets-common.js') for (const m of s.matchAll(/^\s{2}T\.([a-z0-9_]+)\s*=/gm)) names.add(m[1]);
    for (const n of names) (defs[n] = defs[n] || []).push(f);
    const te = s.match(/Object\.assign\(CE\.TYPE_EXTRA,\s*\{([\s\S]*?)\n\s*\}\);/); if (te) for (const m of te[1].matchAll(/^\s*([a-z0-9_]+):\s*\{/gm)) (extras[m[1]] = extras[m[1]] || []).push(f); }
  return { files, twice: Object.entries(defs).filter(([, v]) => v.length > 1), extraTwice: Object.entries(extras).filter(([, v]) => v.length > 1), extraUndefined: Object.keys(extras).filter(n => !defs[n]), n: Object.keys(defs).length };
}

async function mapTests(browser) {
  const a = await mapPage(browser, MAP, 'london'), wa = await worldOf(a.p); await a.ctx.close();
  const b = await mapPage(browser, MAP, 'london'), wb = await worldOf(b.p); await b.ctx.close();
  const da = digest(wa.world), db = digest(wb.world), types = {}; for (const x of wa.world.buildings) types[x.kind] = (types[x.kind] || 0) + 1;
  extra.lonWorld = { digest: da, types, look: wa.look };
  ok('Q01', 'ロンドンの地図：プロファイル検査・予備区画 46・2 回の生成が同一（決定的）・英国の素材 4 種が実際に建つ・左側通行', wa.check.ok && wa.reserveErrors.length === 0 && wa.cityId === 'london' && wa.cands.filter(c => c.tier === 3).length === 46 && stable(da) === stable(db) && !a.errs.length && !b.errs.length && ['victorian', 'georgian', 'mansion', 'slimtower'].every(t => types[t] > 0) && wa.drive === 'left',
    { check: wa.check.errors, warnings: wa.check.warnings, reserveErrors: wa.reserveErrors, tier3: wa.cands.filter(c => c.tier === 3).length, same: stable(da) === stable(db), buildings: wa.world.buildings.length, uk: { victorian: types.victorian, georgian: types.georgian, mansion: types.mansion, slimtower: types.slimtower }, drive: wa.drive, errs: a.errs.concat(b.errs) });
  const fx = JSON.parse(fs.readFileSync(path.join(ROOT, 'fixtures/map/london-candidates.json'), 'utf8')), ids = fx.candidates.map(c => c.id);
  ok('Q03', 'ロンドン 候補地の固定ファイル＝地図が出す候補（版・内容とも同一、ID 重複なし）', fx.layoutVersion === wa.layout && stable(fx.candidates) === stable(wa.cands) && new Set(ids).size === ids.length,
    { layout: [fx.layoutVersion, wa.layout], count: [fx.candidates.length, wa.cands.length], same: stable(fx.candidates) === stable(wa.cands), byTier: [1, 2, 3].map(t => fx.candidates.filter(c => (c.tier || 1) === t).length) });
  /* Q13: London's look as data (docs/PHASE6C.md §2): Victorian terraces fill the inner suburbs, Georgian town houses the West End / Mayfair /
     Bloomsbury squares, the City is offices with slim towers on small plots, Canary Wharf is the tallest cluster, the river is the Thames */
  const L = wa.look, d = n => L.byDist[n] || {}, sum = (ns, k) => ns.reduce((s, n) => s + (d(n)[k] || 0), 0);
  const vic = sum(['北ロンドンの住宅地', '南ロンドンの住宅地', 'イースト・エンド'], 'victorian'), geo = sum(['ブルームズベリー', 'メイフェア', 'ウエスト・エンド'], 'georgian');
  const citySlim = d('シティ').slimtower || 0, cw = (d('カナリー・ワーフ').tower || 0) + (d('カナリー・ワーフ').slimtower || 0) + (d('カナリー・ワーフ').curved || 0) + (d('カナリー・ワーフ').twin || 0);
  const vicElsewhere = sum(['シティ', 'カナリー・ワーフ'], 'victorian'), coreN = ['シティ', 'カナリー・ワーフ'].reduce((t, n) => t + Object.values(d(n)).reduce((a, x) => a + x, 0), 0), konbini = Object.values(L.byDist).reduce((s, x) => s + (x.konbini || 0) + (x.zakkyo || 0), 0);
  const tallCW = L.tall['カナリー・ワーフ'] || 0, tallWE = Math.max(L.tall['ウエスト・エンド'] || 0, L.tall['メイフェア'] || 0, L.tall['ブルームズベリー'] || 0);
  ok('Q13', 'ロンドンらしさ（データで確認）：連棟住宅は北・南の住宅地とイースト・エンドに、ジョージアン様式はブルームズベリー・メイフェア・ウエスト・エンドに、シティには細い超高層、カナリー・ワーフは超高層の集まりで一番高い、シティとカナリー・ワーフの連棟住宅は地区の境の混ざり（blend）だけ（その 2 地区の建物の 2% 未満）、日本の雑居ビル・コンビニなし、川（テムズ）あり',
    vic >= 300 && geo >= 60 && citySlim >= 5 && cw >= 3 && tallCW > tallWE && coreN > 0 && vicElsewhere / coreN < 0.02 && konbini === 0 && !!L.river,
    { victorian: vic, georgian: geo, citySlimtower: citySlim, canaryTowers: cw, tallest: { canaryWharf: tallCW, westEndGeorgian: tallWE }, vicInCityOrCW: vicElsewhere, cityAndCWBuildings: coreN, japaneseTypes: konbini, river: L.river, note: '正確な街区配置は主張しない（docs/PHASE6C.md §2）' });
  const kn = kitNames();
  ok('Q14', '地域素材の型名は新しい名前だけ（共通・他都市の型を上書きしない、TYPE_EXTRA も重複なし・定義あり）', !kn.twice.length && !kn.extraTwice.length && !kn.extraUndefined.length && kn.n > 30, kn);
  /* Q02: Tokyo's, New York's and Hong Kong's generated worlds are the Phase 6B ones, record for record (London was added as data) */
  if (!REF) T('Q02', '東京・NY・香港の生成結果が 6B と同一（全記録・候補）', '未検証', { why: 'REF6B_MAP not set' });
  else { const rows = {}, diffAll = [];
    for (const city of ['tokyo', 'newyork', 'hongkong']) { const t = await mapPage(browser, MAP, city === 'tokyo' ? null : city), wt = await worldOf(t.p); await t.ctx.close(); const r = await mapPage(browser, REF, city === 'tokyo' ? null : city), wr = await worldOf(r.p); await r.ctx.close();
      const dt = digest(wt.world), dr = digest(wr.world), diff = Object.keys(dr).filter(k => dt[k] !== dr[k]);
      rows[city] = { diff, layout: [wt.layout, wr.layout], cands: [wt.cands.length, wr.cands.length], candsSame: stable(wt.cands) === stable(wr.cands), errs: t.errs.slice(0, 3), digest: dt };
      if (diff.length || wt.layout !== wr.layout || !rows[city].candsSame || t.errs.length) diffAll.push(city); }
    ok('Q02', '東京・NY・香港の生成結果が 6B と同一（全記録・候補）', !diffAll.length, { ref: path.basename(REF), refSha: sha(REF), rows, differ: diffAll }); }
}

/* ---------- Q12: the four cities side by side (the same measurements and budgets as qa6a N12 / qa6b P12) ----------
   SwiftShader (software GL in this container): triangles / draw calls / load seconds are this machine's numbers, NOT device FPS or device memory. */
const VPS = { iphone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }, ipad: { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }, desktop: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 } };
async function lookTests(browser) {
  const rows = {}, bad = [];
  for (const city of CITIES.map(c => c[1])) for (const [vp, opt] of Object.entries(VPS)) {
    const ctx = await browser.newContext(opt), p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    const t0 = Date.now(); await p.goto('file://' + MAP + (city === 'tokyo' ? '' : '?city=' + city), { timeout: 180000 });
    await p.waitForFunction(() => window.__cityReady || document.querySelector('#fatal:not([hidden])'), null, { timeout: 240000 }); const loadMs = Date.now() - t0;
    const o = { loadMs, city: await p.evaluate(() => CityMap.getCity().cityId), fatal: await p.evaluate(() => !!document.querySelector('#fatal:not([hidden])')), perf: {} };
    for (const n of ['overview', 'mid', 'max']) { await p.evaluate(n => window.__city.view(n), n); await p.waitForTimeout(900);
      o.perf[n] = await p.evaluate(() => { const c = window.__city; c.render(); c.render(); const R = c.renderer.info.render; return { tris: R.triangles, calls: R.calls }; });
      if (vp !== 'desktop' || n !== 'overview') await p.screenshot({ path: path.join(OUT, `q12-${city}-${vp}-${n}.jpg`), type: 'jpeg', quality: 78 }); }
    if (city === 'london' && vp === 'desktop') for (const [n, v] of Object.entries({ city: { tx: 130, tz: -130, span: 420 }, westend: { tx: -330, tz: -250, span: 480 }, canarywharf: { tx: 720, tz: 130, span: 520 }, thames: { tx: 0, tz: 80, span: 900, yaw: 3.3, pitch: 0.35 } })) {
      await p.evaluate(v => window.__city.set(v), v); await p.waitForTimeout(900); await p.evaluate(() => window.__city.render()); await p.screenshot({ path: path.join(OUT, `q13-london-${n}.jpg`), type: 'jpeg', quality: 80 }); }
    await p.evaluate(() => window.__city.view('overview')); await p.waitForTimeout(600);
    o.mem = await p.evaluate(() => { const i = window.__city.renderer.info; return { geometries: i.memory.geometries, textures: i.memory.textures, programs: (i.programs || []).length, heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null, dom: document.getElementsByTagName('*').length }; });
    if (opt.hasTouch) { /* drag / pinch / tap a building, with Pointer Events as qa4 IX-01 does */
      const cv = await p.evaluate(() => { const r = document.querySelector('canvas').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      const ptr = (type, id, x, y) => p.evaluate(([type, id, x, y]) => document.querySelector('canvas').dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, pointerType: 'touch', isPrimary: id === 1, bubbles: true, cancelable: true, buttons: type === 'pointerup' ? 0 : 1 })), [type, id, x, y]);
      const cam = () => p.evaluate(() => JSON.parse(JSON.stringify(CityMap.camera())));
      const c0 = await cam(); await ptr('pointerdown', 1, cv.x, cv.y); for (let i = 1; i <= 6; i++) await ptr('pointermove', 1, cv.x + i * 20, cv.y + i * 6); await ptr('pointerup', 1, cv.x + 120, cv.y + 36); await p.waitForTimeout(250); const c1 = await cam(); o.drag = c1.tx !== c0.tx || c1.tz !== c0.tz;
      await ptr('pointerdown', 1, cv.x - 40, cv.y); await ptr('pointerdown', 2, cv.x + 40, cv.y); for (let i = 1; i <= 5; i++) { await ptr('pointermove', 1, cv.x - 40 - i * 15, cv.y); await ptr('pointermove', 2, cv.x + 40 + i * 15, cv.y); } await ptr('pointerup', 1, cv.x - 115, cv.y); await ptr('pointerup', 2, cv.x + 115, cv.y); await p.waitForTimeout(250); const c2 = await cam(); o.pinch = c2.span < c1.span;
      await p.evaluate(() => window.__city.view('mid')); await p.waitForTimeout(900);
      const hit = await p.evaluate(() => { const c = window.__city; c.render(); const W = innerWidth, Hh = innerHeight; for (let gy = 0.35; gy <= 0.65; gy += 0.05) for (let gx = 0.3; gx <= 0.7; gx += 0.05) { const x = Math.round(W * gx), y = Math.round(Hh * gy), el = document.elementFromPoint(x, y); if (!el || el.tagName !== 'CANVAS') continue; const id = c.pickAt(x, y); if (id) return { x, y, id }; } return null; });
      if (hit) { await p.touchscreen.tap(hit.x, hit.y); await p.waitForTimeout(700); }
      o.tap = hit && await p.evaluate(id => { const s = CityMap.selected; return { want: id, got: s && (s.id || s.parcelId || s.facilityId) || null, open: !!s, panel: !!document.querySelector('#panel:not([hidden])') }; }, hit.id);
      await p.screenshot({ path: path.join(OUT, `q12-${city}-${vp}-tap.jpg`), type: 'jpeg', quality: 78 });
      await p.keyboard.press('Escape'); await p.waitForTimeout(300); o.closed = await p.evaluate(() => !CityMap.selected); }
    const lodTarget = await p.evaluate(() => window.__city.LM.target);
    o.errs = errs.slice(0, 3); await ctx.close(); rows[city + '/' + vp] = o;
    o.lodCeiling = lodTarget + 8000;
    const budget = n => n === 'max' ? 500000 : opt.hasTouch ? o.lodCeiling : 300000, over = Object.entries(o.perf).filter(([n, r]) => r.tris > budget(n) || r.calls > 225).map(([n, r]) => n + ':' + r.tris + '/' + r.calls);
    const fail = [o.fatal && 'fatal', o.city !== city && 'city', over.length && 'budget ' + over, errs.length && 'errors', opt.hasTouch && !o.drag && 'drag', opt.hasTouch && !o.pinch && 'pinch', opt.hasTouch && !(o.tap && o.tap.open) && 'tap', opt.hasTouch && !o.closed && 'close'].filter(Boolean);
    if (fail.length) bad.push(city + '/' + vp + ': ' + fail.join(', ')); }
  ok('Q12', '4 都市の比較（iPhone 390×844・iPad 820×1180・デスクトップ）：ロード・全景/中距離/最接近の三角形と描画呼び出し（デスクトップは E09 と同じ 30 万・50 万、タッチの画面は地図自身の LOD の上限〔LM.target＋8,000〕・最接近 50 万、描画呼び出し 225 以内）・メモリ・タッチのドラッグ／ピンチ／建物のタップで選択／閉じる、ページのエラー 0。数値は SwiftShader（実機の FPS・メモリではない）',
    !bad.length, { bad, rows, shots: 'q12-{tokyo,newyork,hongkong,london}-{iphone,ipad,desktop}-{overview,mid,max,tap}.jpg, q13-london-{city,westend,canarywharf,thames}.jpg', note: 'SwiftShader software rendering in a container; not device numbers' });
}

/* ---------- the game copy ---------- */
const ui = (p, o) => p.evaluate(o => window.__qa.ui(o), o);
const setCity = (p, c) => p.evaluate(c => { const d = document.querySelector('#devCity'); if (!d) return { ok: false, error: 'no #devCity' }; d.value = c; d.dispatchEvent(new Event('input', { bubbles: true })); d.dispatchEvent(new Event('change', { bubbles: true })); window.__qa.cm(); return { ok: window.__atlas.ui.devCity === c, harness: true }; }, c);
const KIND = { com: 'office', res: 'resi', ind: 'logi' };
const buyIn = async (p, city, site) => { const c = await setCity(p, city); if (!c.ok) return c; return ui(p, { op: 'buy', site }); };
async function steps(p, n) { for (let i = 0; i < n; i++) { const r = await ui(p, { op: 'step' }); if (!r.ok) return r; } return { ok: true }; }
const views = p => p.evaluate(GC => { const s = v => v.ok ? { placed: v.out.alloc.placements.map(q => [q.key, q.cand, q.state]).sort(), held: v.out.alloc.held.map(h => [h.key, h.state]).sort(), unplaced: v.out.alloc.unplaced.map(u => [u.key, u.reason]).sort() } : { error: v.error };
  const o = { tyo0: s(window.__atlasMap.view('qa6c')) }; for (const c of GC) o[c] = s(window.__atlasMap.view('qa6c', c)); return o; }, GC);
const stored = p => p.evaluate(() => JSON.parse(localStorage.getItem(window.__atlas.SAVE_KEY)));
async function reload(p) { await p.reload({ timeout: 180000 }); await p.waitForFunction(() => window.__atlasBridge && window.__atlas && window.__atlas.S, null, { timeout: 180000 }); await p.evaluate(PAGE_LIB);
  await p.evaluate(() => { const b = document.querySelector('[data-act="continue"]'); if (b) b.click(); window.__qa.cm(); window.__qa.both({ op: 'tab', v: 'pres', hq: 'inv' }); }); }
/* the scenario of Q04-Q07: sites in all four cities bought with the game's buttons, a few weeks, a start in London, Hong Kong and New York */
async function scenario(p) {
  await p.evaluate(() => window.__qa.setup(24680, 6000)); const log = [];
  log.push(['lon0', await buyIn(p, 'lon', 'Llon0')], ['lon2', await buyIn(p, 'lon', 'Llon2')], ['hkg0', await buyIn(p, 'hkg', 'Lhkg0')], ['nyc0', await buyIn(p, 'nyc', 'Lnyc0')], ['tyo0', await buyIn(p, 'tyo', 'Ltyo0')]);
  log.push(['weeks', await steps(p, 3)]);
  for (const c of ['lon', 'hkg', 'nyc']) { const dev = await p.evaluate(c => (window.__atlas.S.devp || []).filter(d => d.site.city === c && d.st === 'land').map(d => [d.id, d.site.zone])[0], c);
    if (dev) { await setCity(p, c); log.push(['start-' + c, await ui(p, { op: 'start', id: dev[0], plan: { kind: KIND[dev[1]], grade: 'std', f: 0.9, how: 'hold' } })]); } }
  log.push(['weeks2', await steps(p, 4)]); return { log };
}

async function gameTests(browser) {
  const g = await openGame(browser), p = g.p; const sc = await scenario(p);
  const econ = await p.evaluate(() => ({ devp: window.__atlas.S.devp.map(d => [d.id, d.site.id, d.site.city, d.st]), hash: window.__qa.hash() }));
  const v = await views(p), ver = await p.evaluate(() => [window.__atlasMap.verify(), window.__atlasMap.verify(true)]), st0 = await p.evaluate(() => window.__atlasMap.status());
  const keysOf = c => econ.devp.filter(d => d[2] === c).map(d => 'site:' + d[1]);
  /* a candidate id names its parcels: 'tokyo.x.p1', or 'chain:a+b+c' / 'set:a+b' for joined parcels — every parcel must be the city's own */
  const inCity = (cand, c) => cand.replace(/^[a-z]+:/, '').split('+').every(x => x.startsWith(MAPID[c] + '.'));
  /* every city's sites sit on its own parcels; the other map cities' tables list them as 'other-map-city' */
  const own = GC.every(c => keysOf(c).every(k => v[c].placed.some(q => q[0] === k && inCity(q[1], c)))) && GC.every(c => v[c].placed.every(q => inCity(q[1], c)));
  const others = GC.every(c => GC.filter(o => o !== c).every(o => keysOf(o).every(k => v[c].unplaced.some(u => u[0] === k && u[1] === 'other-map-city'))));
  const ids = GC.every(c => R.GAME_TO_MAP[c] === MAPID[c] && R.MAP_TO_GAME[MAPID[c]] === c) && GC.filter(c => c !== 'tyo').every(c => Object.keys(st0.cities || {}).includes(c)) && Object.keys(st0.cities || {}).every(c => R.GAME_TO_MAP[c]); /* Phase 7: the four 6C cities must be listed and every listed city must be a map city (Chicago and Buenos Aires are listed too); the exact list is qa7 S04. */ /* status().cities lists the cities besides Tokyo (the primary city) */
  ok('Q04', '4 都市の割り当て：各都市の用地はその都市の区画に、ほかの 3 都市の表では「別の地図都市」。増分＝全再計算（4 都市、表あり）。都市 ID の表は明示（tyo/nyc/hkg/lon）',
    sc.log.every(([, r]) => r.ok) && keysOf('lon').length >= 2 && keysOf('hkg').length >= 1 && keysOf('nyc').length >= 1 && own && others && ids && stable(v.tyo0) === stable(v.tyo) && ver[0].ok && ver[0].same && ver[0].allSame && !g.errs.length,
    { log: sc.log.map(([k, r]) => [k, r.ok, r.error || null]), devp: econ.devp, lon: v.lon.placed, own, others, ids, cities: Object.keys(st0.cities || {}), verify: ver, errs: g.errs.slice(0, 5), note: 'verify(true)（表なしの再計算）は E04 と同じく記録のみ' });
  /* Q05: save and load (four tables) */
  await p.evaluate(() => window.__atlas.save()); const s1 = await stored(p), t1 = await p.evaluate(GC => GC.map(c => window.__atlasMap.table(c)), GC);
  await reload(p); const st2 = await p.evaluate(() => window.__atlasMap.status()), t2 = await p.evaluate(GC => GC.map(c => window.__atlasMap.table(c)), GC), v2 = await views(p);
  const strip = t => t && Object.assign({}, t, { history: undefined });
  ok('Q05', 'セーブ／読み込み：S.map に 4 都市の表、読み込み後は 4 都市とも復元（表・配置が同一）', s1.map && GC.every(c => s1.map.alloc[c]) && s1.map.cities.lon && s1.map.cities.lon.layoutVersion === 'london-L1.0' && s1.map.cities.hkg && s1.map.cities.hkg.layoutVersion === 'hongkong-L1.0' && st2.mode === 'restored' && ['nyc', 'hkg', 'lon'].every(c => st2.cities[c].mode === 'restored')
    && GC.every((c, i) => stable(strip(t1[i])) === stable(strip(t2[i])) && stable(v[c]) === stable(v2[c])),
    { cities: s1.map && s1.map.cities, mode: st2.mode, modes: Object.fromEntries(GC.map(c => [c, st2.cities[c] && st2.cities[c].mode])), bytes: JSON.stringify(s1.map).length, lonEntries: Object.keys((s1.map.alloc.lon || {}).entries || {}).length });
  /* Q06: a save made in Phase 6B (S.map with Tokyo, New York and Hong Kong only): London is rebuilt from the economy; the three tables are untouched */
  await p.evaluate(() => { const k = window.__atlas.SAVE_KEY, o = JSON.parse(localStorage.getItem(k)); delete o.map.alloc.lon; delete o.map.cities.lon; localStorage.setItem(k, JSON.stringify(o)); });
  await reload(p); const st3 = await p.evaluate(() => window.__atlasMap.status()), v3 = await views(p), t3 = await p.evaluate(() => [window.__atlasMap.table('tyo'), window.__atlasMap.table('nyc'), window.__atlasMap.table('hkg')]);
  await p.evaluate(() => window.__atlas.save()); const s3 = await stored(p);
  ok('Q06', '6B のセーブ（東京・NY・香港の表だけ）：ロンドンは経済から作り直し（配置は同一）、3 都市の表は変わらない、次のセーブでロンドンの表が書かれる', st3.mode === 'restored' && st3.cities.lon.mode === 'rebuilt-city' && st3.cities.nyc.mode === 'restored' && st3.cities.hkg.mode === 'restored' && stable(v3.lon.placed) === stable(v.lon.placed) && stable(v3.lon.unplaced) === stable(v.lon.unplaced)
    && [0, 1, 2].every(i => stable(strip(t3[i])) === stable(strip(t1[i]))) && !!(s3.map.alloc.lon && s3.map.cities.lon),
    { mode: st3.mode, lonMode: st3.cities.lon.mode, nycMode: st3.cities.nyc.mode, hkgMode: st3.cities.hkg.mode, placed: v3.lon.placed, savedAgain: !!(s3.map.alloc.lon) });
  /* Q09: a broken London table: the map data is quarantined (named by city), the economy loads, nothing is overwritten */
  const bad = await p.evaluate(() => { const k = window.__atlas.SAVE_KEY, o = JSON.parse(localStorage.getItem(k)), e = o.map.alloc.lon.entries, ks = Object.keys(e).filter(x => e[x].state !== 'release' && e[x].state !== 'merged');
    if (ks.length < 2) return { error: 'not enough entries' }; e[ks[1]].parcels = e[ks[0]].parcels.slice(); const why = window.__atlasMap.validate(o.map); localStorage.setItem(k, JSON.stringify(o)); return { why, week: o.week, raw: JSON.stringify(o.map) }; });
  await reload(p); const st4 = await p.evaluate(() => window.__atlasMap.status()), wk = await p.evaluate(() => window.__atlas.S.week);
  await p.evaluate(() => window.__atlas.save()); const s4 = await stored(p);
  ok('Q09', 'ロンドンの表が壊れたセーブ：検査が都市名つきで拒否（lon:…）、地図データは隔離・上書きしない、経済は読み込み済み', /^lon:duplicate-parcel:/.test(bad.why || '') && st4.mode === 'quarantined' && wk === bad.week && JSON.stringify(s4.map) === bad.raw,
    { why: bad.why, mode: st4.mode, reason: st4.reason, week: wk, kept: JSON.stringify(s4.map) === bad.raw });
  extra.q04 = { econHash: econ.hash };
  await g.ctx.close();
  /* Q07: the economy is the original's: the same scenario on the attached rev85 (no map, no patch) gives the same economy (funds and accounting included in the hash) */
  if (!REV85) T('Q07', '経済は原本 rev85 と同一（ロンドン・香港・NY・東京の用地取得と着工を含む同じ操作）', '未検証', { why: 'REV85 not set' });
  else { const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }), q = await ctx.newPage(), errs = []; q.on('pageerror', e => errs.push(e.message));
    await q.goto('file://' + REV85, { timeout: 180000 }); await q.waitForFunction(() => window.__atlas && window.__atlas.S, null, { timeout: 180000 }); await q.evaluate(PAGE_LIB);
    const so = await scenario(q), ho = await q.evaluate(() => window.__qa.hash()), cash = await q.evaluate(() => [window.__atlas.S.player.cash, (window.__atlas.S.ledger || []).length]); await ctx.close();
    ok('Q07', '経済は原本 rev85 と同一（ロンドン・香港・NY・東京の用地取得と着工を含む同じ操作）', ho === econ.hash && so.log.every(([, r]) => r.ok) && !errs.length, { original: ho, copy: econ.hash, originalCash: cash, errs: errs.slice(0, 3) }); }
}

/* ---------- Q08: long runs in all four cities (Tokyo's E04 design: 5 seeds x 52/156/520 weeks) ----------
   The developer of qa6a N08 (the game's own buttons: every 4 weeks buy the cheapest site it can afford, start every surveyed plot; sell at completion on
   most weeks, hold on every 8th), done in EVERY map city: the dev screen's city selector (#devCity, a UI field outside the economy hash) is switched
   to the city first, as a player does. The same steps on the 6B bridge copy (N08_BEFORE, no London map) must give the same economy at every checkpoint. */
const DEV3 = `(n, GC) => { const A = window.__atlas, Q = window.__qa, out = { saveMs: [], buys: {}, starts: {} }; for (const c of GC) { out.buys[c] = 0; out.starts[c] = 0; }
  const city = c => { const d = document.querySelector('#devCity'); if (!d) return false; d.value = c; d.dispatchEvent(new Event('input', { bubbles: true })); d.dispatchEvent(new Event('change', { bubbles: true })); Q.cm(); return A.ui.devCity === c; };
  for (let i = 0; i < n; i++) { const S = A.S;
    if (S.week % 4 === 0) for (const c of GC) { if (!city(c)) return { error: 'no #devCity' };
      const free = S.sites.filter(s => s.city === c).sort((a, b) => A.sitePrice(a) - A.sitePrice(b))[0];
      if (free && A.sitePrice(free) * 1.3 < S.player.cash && Q.ui({ op: 'buy', site: free.id, dd: true }).ok) out.buys[c]++;
      for (const d of S.devp.filter(d => d.own === 'P' && d.st === 'land' && d.site.city === c)) { const kind = d.site.zone === 'com' ? 'office' : d.site.zone === 'ind' ? 'logi' : 'resi'; if (Q.ui({ op: 'start', id: d.id, plan: { kind, grade: 'std', f: 0.9, how: S.week % 8 ? 'sell' : 'hold' } }).ok) out.starts[c]++; } }
    const x = Q.ui({ op: 'step' }); if (!x.ok) return { error: 'week ' + S.week + ': ' + x.error };
    const t = performance.now(); A.save(); out.saveMs.push(performance.now() - t); }
  return out; }`;
const CHECK3 = `(CITIES) => { const A = window.__atlas, M = window.__atlasMap, Q = window.__qa; if (!M) return { week: A.S.week, error: 'no __atlasMap' };
  const zoneOf = e => e.site ? e.site.zone : ({ office: 'com', retail: 'com', hotel: 'com', resi: 'res', condo: 'res', logi: 'ind', factory: 'ind' })[e.building && e.building.kind] || '?';
  const text = localStorage.getItem(A.SAVE_KEY), o = JSON.parse(text), out = { week: A.S.week, econHash: Q.hash(), saveBytes: text.length, mapBytes: o.map ? JSON.stringify(o.map).length : 0, mapMode: o.map && o.map.evicted ? 'evicted' : 'full', city: {} };
  for (const [c, mc] of CITIES) { const v = M.view('qa6c-long', c); if (!v.ok) return { error: c + ':' + v.error };
    const a = v.out.alloc, ents = v.out.model.entities.filter(e => e.city === c), placed = new Map(a.placements.map(q => [q.key, q])), z = {};
    for (const e of ents) { const k = e.siteKey || e.key, zz = zoneOf(e), r = z[zz] || (z[zz] = { n: 0, placed: 0 }); r.n++; if (placed.has(k)) r.placed++; }
    const used = new Map(), dup = []; for (const q of a.placements) for (const x of q.parcels.concat(...(q.group || []).map(g => g.parcels))) { if (used.has(x)) dup.push(x); used.set(x, q.key); }
    const T = a.table, present = new Set(a.placements.map(q => q.key).concat(a.unplaced.map(u => u.key))), leak = Object.entries(T.entries).filter(([k, e]) => !present.has(k) && (e.state === 'reserve' || e.state === 'occupy') && !e.conflict).map(([k]) => k);
    const tiers = {}; for (const q of a.placements) { const t = (T.entries[q.key] || {}).tier || 1; tiers[t] = (tiers[t] || 0) + 1; }
    const pre = mc + '.', wrong = a.placements.filter(q => q.parcels.concat(...(q.group || []).map(g => g.parcels)).some(x => !x.startsWith(pre))).map(q => q.key);
    out.city[c] = { n: ents.length, placed: a.placements.filter(q => ents.some(e => (e.siteKey || e.key) === q.key)).length, byZone: z, tiers, duplicates: dup.length, leak, wrongCity: wrong,
      unplaced: a.unplaced.filter(u => u.reason !== 'city-not-built' && u.reason !== 'other-map-city').map(u => ({ key: u.key, reason: u.reason, zone: u.entity && u.entity.zone, area: u.entity && Math.round(u.entity.area || 0) })),
      historyLen: o.map && o.map.alloc && o.map.alloc[c] ? (o.map.alloc[c].history || []).length : null }; }
  const ver = M.verify(), verS = M.verify(true), s = M.info().stats, st = M.status();
  Object.assign(out, { allSame: ver.allSame, allSameScratch: verS.allSame, mapErrors: s.errors.length, mode: st.mode, modes: Object.fromEntries(CITIES.map(([c]) => [c, (st.cities || {})[c] && st.cities[c].mode])) });
  return out; }`;
async function longOne(browser, game, seed, W, CHK, econOnly) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 }), p = await ctx.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('console:' + m.text()); });
  await p.goto('file://' + game, { timeout: 180000 }); await p.waitForFunction(() => window.__atlas && window.__atlas.S, null, { timeout: 180000 }); await p.evaluate(PAGE_LIB); await p.evaluate(s => window.__qa.setup(s, 3000), seed);
  const rows = [], saveMs = [], ops = { buys: {}, starts: {} }, t0 = Date.now(); for (const c of GC) { ops.buys[c] = 0; ops.starts[c] = 0; }
  for (let w = 0; w < W;) { const n = Math.min(26, W - w); const r = await p.evaluate(`(${DEV3})(${n}, ${JSON.stringify(GC)})`); if (r.error) { rows.push({ week: w, error: r.error }); break; }
    saveMs.push(...r.saveMs); for (const c of GC) { ops.buys[c] += r.buys[c]; ops.starts[c] += r.starts[c]; } w += n;
    if (CHK.includes(w)) rows.push(econOnly ? await p.evaluate(() => ({ week: window.__atlas.S.week, econHash: window.__qa.hash() })) : await p.evaluate(`(${CHECK3})(${JSON.stringify(CITIES)})`)); }
  const z = saveMs.slice().sort((a, b) => a - b), pc = q => z.length ? +z[Math.min(z.length - 1, Math.floor(z.length * q))].toFixed(2) : null;
  await ctx.close(); return { seed, weeks: W, gameSha: sha(game), rows, ops, saveMs: { p50: pc(0.5), p95: pc(0.95) }, sec: Math.round((Date.now() - t0) / 1000), jsErrors: errs.slice(0, 5) };
}
async function longTest(browser) {
  const PAR = require('./qa-par.js'), W = +(process.env.N08_WEEKS || 520), SEEDS = (process.env.N08_SEEDS || '777,2468,9001,12345,31337').split(',').map(Number), CHK = [52, 156, 520].filter(w => w < W).concat([W]);
  const BEFORE = process.env.N08_BEFORE ? path.resolve(process.env.N08_BEFORE) : null, jobs = [];
  for (const seed of SEEDS) { jobs.push({ k: 'after', seed }); if (BEFORE) jobs.push({ k: 'before', seed }); }
  const res = { after: {}, before: {} };
  await PAR.each(jobs, async (j, i, br) => { const game = j.k === 'after' ? GAME : BEFORE; res[j.k][j.seed] = await longOne(br, game, j.seed, W, CHK, j.k === 'before');
    console.log('Q08', j.k, j.seed, JSON.stringify(res[j.k][j.seed].rows.map(r => r.city ? [r.week].concat(GC.map(c => r.city[c].placed + '/' + r.city[c].n)) : [r.week, r.error || r.econHash])), res[j.k][j.seed].sec + 's'); }, browser, () => chromium.launch(LAUNCH), { weight: j => j.k === 'after' ? 1 : 0 });
  const rows = SEEDS.flatMap(sd => (res.after[sd] || { rows: [{ error: 'not run' }] }).rows), rate = c => c.n ? c.placed / c.n : 1;
  /* the same contract as Tokyo's E04 and qa6a N08: the incremental table == a full recomputation from a copy of the table (verify(), all cities);
     a recomputation from NO table (verify(true)) is recorded, not judged */
  const bad = rows.filter(r => r.error || !r.city || r.mapErrors || !r.allSame || GC.some(c => r.city[c].duplicates || r.city[c].leak.length || r.city[c].wrongCity.length || (r.city[c].historyLen || 0) > 1000));
  const full = SEEDS.every(sd => res.after[sd] && res.after[sd].rows.filter(r => !r.error).map(r => r.week).join() === CHK.join());
  const act = SEEDS.every(sd => res.after[sd] && GC.every(c => res.after[sd].ops.buys[c] > 0 && res.after[sd].ops.starts[c] > 0));
  const econSame = !BEFORE ? 'not run' : SEEDS.every(sd => res.before[sd] && res.before[sd].rows.length === res.after[sd].rows.length && res.before[sd].rows.every((r, i) => r.econHash === res.after[sd].rows[i].econHash));
  const worst = c => Math.min(...rows.filter(r => r.city).map(r => rate(r.city[c])));
  const maxSave = Math.max(0, ...rows.filter(r => r.city).map(r => r.saveBytes)), evicted = rows.filter(r => r.city && r.mapMode !== 'full').length;
  ok('Q08', `長期（${SEEDS.length} seed × ${CHK.join('/')} 週、E04 と同じ操作を東京・NY・香港・ロンドンの 4 都市で）：各都市の地図対応の現存案件の配置率 90% 以上（全 seed・全時点）。区画の二重使用・予約リーク・別都市の区画・地図のエラー 0、増分＝表の写しからの全再計算（全都市）、履歴 1,000 件以内、セーブは地図ごと保存（退避なし）、経済は 6B の隔離コピーと同一`,
    !bad.length && full && act && evicted === 0 && rows.every(r => r.city && GC.every(c => rate(r.city[c]) >= 0.9)) && (econSame === 'not run' || econSame === true) && SEEDS.every(sd => res.after[sd] && !res.after[sd].jsErrors.length),
    { worst: Object.fromEntries(GC.map(c => [c, +worst(c).toFixed(3)])), econSameAsBefore: econSame, bad: bad.length, maxSaveBytes: maxSave, evicted, scratchSame: rows.filter(r => r.city).map(r => r.allSameScratch).reduce((a, x) => (a[x] = (a[x] || 0) + 1, a), {}),
      badRows: bad.slice(0, 10).map(r => r.error ? { error: r.error } : { week: r.week, allSame: r.allSame, mapErrors: r.mapErrors, mode: r.mode, modes: r.modes, why: Object.fromEntries(GC.map(c => [c, { duplicates: r.city[c].duplicates, leak: r.city[c].leak.slice(0, 5), wrongCity: r.city[c].wrongCity.slice(0, 5), hist: r.city[c].historyLen }])) }),
      perSeed: Object.fromEntries(SEEDS.map(sd => [sd, res.after[sd] && { ops: res.after[sd].ops, sec: res.after[sd].sec, saveMs: res.after[sd].saveMs, jsErrors: res.after[sd].jsErrors,
        rows: res.after[sd].rows.map(r => r.city ? Object.assign({ week: r.week, saveBytes: r.saveBytes, mapBytes: r.mapBytes, mapMode: r.mapMode }, Object.fromEntries(GC.map(c => [c, { n: r.city[c].n, placed: r.city[c].placed, byZone: r.city[c].byZone, tiers: r.city[c].tiers, unplaced: r.city[c].unplaced, hist: r.city[c].historyLen }]))) : r) }])),
      before: BEFORE ? Object.fromEntries(SEEDS.map(sd => [sd, res.before[sd] && res.before[sd].rows.map(r => [r.week, r.econHash])])) : null });
}

/* ---------- Q10 / Q11: switching between four cities; the hidden cities keep in sync ---------- */
const frameCity = (p, id) => p.waitForFunction(id => { const fr = document.getElementById('b5frame'); try { return fr && fr.contentWindow.__b5Ready && fr.contentWindow.CityMap.getCity().cityId === id; } catch (e) { return false; } }, id, { timeout: 240000 });
async function enterVia(p, f, gc, mc) { await f.click('.city'); await f.waitForSelector(`#worldmap [data-city="${gc}"]`, { state: 'visible', timeout: 30000 }); await f.click(`#worldmap [data-city="${gc}"] circle`); await frameCity(p, mc); return (await p.$('#b5frame')).contentFrame(); }
async function uiTests(browser) {
  const g = await openGame(browser), p = g.p; await p.evaluate(() => window.__qa.setup(24680, 6000)); await buyIn(p, 'lon', 'Llon0'); await steps(p, 1); await p.evaluate(() => window.__qa.cm());
  const { f } = await openMap(p); const c0 = await f.evaluate(() => CityMap.getCity().cityId);
  await f.click('.city'); await f.waitForSelector('#worldmap [data-city="lon"]', { state: 'visible', timeout: 30000 });
  const pins = await f.evaluate(() => [...document.querySelectorAll('#worldmap .pin.on')].map(e => e.dataset.city).sort()); await p.screenshot({ path: path.join(OUT, 'q10-world.png') });
  await f.click('#worldmap [data-city="lon"] circle'); await frameCity(p, 'london');
  let fl = await (await p.$('#b5frame')).contentFrame(); await p.waitForTimeout(1200); await p.screenshot({ path: path.join(OUT, 'q10-london.png') });
  const ld = await fl.evaluate(async () => ({ city: CityMap.getCity().cityId, ready: await window.__b5Ready, title: window.frameElement && window.frameElement.title })), coL = await p.evaluate(() => window.__atlasMap.view('qa6c', 'lon').out.alloc.placements.length);
  /* hidden-city sync: while London is on screen, buy in Hong Kong, New York and Tokyo with the game's buttons and play a week; then enter Hong Kong
     and New York: each map shows the coordinator's placements, the new site included (the hidden cities' tables kept up to date) */
  const stateOf = (c, k) => p.evaluate(([c, k]) => { const q = window.__atlasMap.view('qa6c', c).out.alloc.placements.find(x => x.key === k); return q ? q.state : null; }, [c, k]);
  const before = { hkg: await stateOf('hkg', 'site:Lhkg0'), nyc: await stateOf('nyc', 'site:Lnyc0'), tyo: await stateOf('tyo', 'site:Ltyo0') }; /* an unbought site can already hold a reservation; buying it makes it 'occupy' */
  const bH = await buyIn(p, 'hkg', 'Lhkg0'), bN = await buyIn(p, 'nyc', 'Lnyc0'), bT = await buyIn(p, 'tyo', 'Ltyo0'); await steps(p, 1); await p.evaluate(() => window.__qa.cm());
  const co = c => p.evaluate(c => { const v = window.__atlasMap.view('qa6c', c).out.alloc; return { n: v.placements.length, keys: v.placements.map(q => q.key) }; }, c);
  const coH = await co('hkg'), coN = await co('nyc');
  const after = { hkg: await stateOf('hkg', 'site:Lhkg0'), nyc: await stateOf('nyc', 'site:Lnyc0'), tyo: await stateOf('tyo', 'site:Ltyo0') };
  const verMid = await p.evaluate(() => window.__atlasMap.verify());
  const fh = await enterVia(p, fl, 'hkg', 'hongkong'); await p.waitForTimeout(1000); await p.screenshot({ path: path.join(OUT, 'q10-hongkong.png') });
  const hk = await fh.evaluate(async () => { const r = await window.__b5Ready, q = window.__b5.view.alloc.placements.find(x => x.key === 'site:Lhkg0'); return { city: CityMap.getCity().cityId, ready: r, title: window.frameElement && window.frameElement.title, site: q ? q.state : null }; });
  const fn = await enterVia(p, fh, 'nyc', 'newyork'); await p.waitForTimeout(1000); await p.screenshot({ path: path.join(OUT, 'q10-newyork.png') });
  const ny = await fn.evaluate(async () => { const r = await window.__b5Ready, q = window.__b5.view.alloc.placements.find(x => x.key === 'site:Lnyc0'); return { city: CityMap.getCity().cityId, ready: r, title: window.frameElement && window.frameElement.title, site: q ? q.state : null }; });
  const fl2 = await enterVia(p, fn, 'lon', 'london'); const ld2 = await fl2.evaluate(async () => { const r = await window.__b5Ready, q = window.__b5.view.alloc.placements.find(x => x.key === 'site:Llon0'); return { city: CityMap.getCity().cityId, ready: r, site: q ? q.state : null }; }), coL2 = await p.evaluate(() => window.__atlasMap.view('qa6c', 'lon').out.alloc.placements.length);
  const ft = await enterVia(p, fl2, 'tyo', 'tokyo'); const ty = await ft.evaluate(async () => ({ city: CityMap.getCity().cityId, ready: await window.__b5Ready })), coT = await p.evaluate(() => window.__atlasMap.view('qa6c', 'tyo').out.alloc.placements.length);
  const back = await p.evaluate(() => ({ city: window.__b5map.city, frames: document.querySelectorAll('#b5frame').length }));
  ok('Q10', '地図の都市切替（4 都市）：世界地図の入れる都市は東京・NY・香港・ロンドンの 4 つ、東京→ロンドン→香港→NY→ロンドン→東京（iframe は常に 1 つ）。ロンドンを表示中に香港・NY・東京で取得して週を進めると、表示していない都市の表も更新され、香港・NY に入ると新しい用地を含む本編の割り当てが出る',
    c0 === 'tokyo' && ['hkg', 'lon', 'nyc', 'tyo'].every(c => pins.includes(c)) && pins.every(c => R.GAME_TO_MAP[c]) /* Phase 7: Chicago's and Buenos Aires' pins are on too; every pin on is a map city (the exact list is qa7 S10) */ && ld.city === 'london' && ld.ready.ok && ld.ready.placed === coL && /ロンドン/.test(ld.title || '') && bH.ok && bN.ok && bT.ok && coH.keys.includes('site:Lhkg0') && coN.keys.includes('site:Lnyc0')
      && after.hkg === 'occupy' && after.nyc === 'occupy' && after.tyo === 'occupy' && verMid.ok && verMid.allSame
      && hk.city === 'hongkong' && hk.ready.ok && hk.ready.placed === coH.n && hk.site === 'occupy' && ny.city === 'newyork' && ny.ready.ok && ny.ready.placed === coN.n && ny.site === 'occupy'
      && ld2.city === 'london' && ld2.ready.ok && ld2.ready.placed === coL2 && ld2.site === 'occupy' && ty.city === 'tokyo' && ty.ready.ok && ty.ready.placed === coT && back.city === 'tyo' && back.frames === 1 && !g.errs.length,
    { start: c0, pins, london: { placed: ld.ready.placed, coordinator: coL, title: ld.title }, hidden: { before, after, hkgPlaced: coH.n, nycPlaced: coN.n, verify: verMid }, hk: { placed: hk.ready.placed, coordinator: coH.n, site: hk.site }, ny: { placed: ny.ready.placed, coordinator: coN.n, site: ny.site }, london2: { placed: ld2.ready.placed, coordinator: coL2, site: ld2.site }, tokyo: { placed: ty.ready.placed, coordinator: coT }, back, errs: g.errs.slice(0, 5) });
  const unk = await p.evaluate(u => [window.__b5map.switchCity('xxx'), window.__atlasMap.view('qa6c', 'xxx'), window.__atlasMap.view('qa6c', u), window.__b5map.switchCity(u)], UNMAPPED);
  ok('Q11', '知らない都市・地図のない都市は開かない（切替・投影とも明示的に拒否、ラゴスはまだ地図がない）', !unk[0].ok && unk[0].error === 'unknown-city' && !unk[1].ok && unk[1].error === 'unknown-city' && !unk[2].ok && !unk[3].ok, { unk });
  await g.ctx.close();
}

(async () => {
  const browser = await chromium.launch(LAUNCH);
  try { if (on('map')) await mapTests(browser); if (on('look')) await lookTests(browser); if (on('game')) await gameTests(browser); if (on('ui')) await uiTests(browser); if (on('long')) await longTest(browser); }
  catch (e) { T('Q99', '試験の実行', '失敗', { error: String(e && e.stack || e).slice(0, 600) }); }
  await browser.close();
  const bad = results.filter(r => r.status === '失敗').length; console.log('qa6c', results.length, 'tests,', bad, 'failed'); process.exit(bad ? 1 : 0);
})();

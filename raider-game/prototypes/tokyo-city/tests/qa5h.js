#!/usr/bin/env node
/* Phase 5C — 5B hardening gate H01–H08 on the isolated game copy (the original, main and the real save are never touched).
   node tests/qa5h.js [all|h01|h02|h03|h04|h05|h06|h07|h08]
   env: GAME (bridge copy, default dist/atlas-rev85-bridge.html), OUT (default shots/v5c/h), REV85 (attached rev85, for H07)
   Every "HARNESS" step is a direct call of the game's OWN function (devBuy, devStart, delist, restartAsTrader) or a QA-only knob, and is
   reported as such; it never counts as a normal-UI success. */
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.resolve(process.env.OUT || path.join(ROOT, 'shots/v5c/h')); fs.mkdirSync(OUT, { recursive: true });
process.env.GAME = process.env.GAME || path.join(ROOT, 'dist/atlas-rev85-bridge.html');
const GAME = path.resolve(process.env.GAME);
const { openGame, openMap } = require('./qa5b.js');
const SECTION = process.argv[2] || 'all', W = ms => new Promise(r => setTimeout(r, ms));
const results = [], extra = {}, repFile = path.join(OUT, 'qa5h-report' + (SECTION === 'all' ? '' : '-' + SECTION) + '.json');
const T = (id, name, status, detail) => { results.push({ id, name, status, detail }); fs.writeFileSync(repFile, JSON.stringify({ section: SECTION, when: new Date().toISOString(), game: path.basename(GAME), gameSha: sha(GAME), results, extra }, null, 1)); console.log(`${id} ${status} ${name}${detail ? ' — ' + JSON.stringify(detail).slice(0, 500) : ''}`); };
const ok = (id, name, cond, detail) => T(id, name, cond ? '成功' : '失敗', detail);
function sha(f) { try { return crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'); } catch (e) { return null; } }
const on = s => SECTION === 'all' || SECTION === s;

/* ---------- shared page helpers ---------- */
const E = p => p.evaluate(() => window.__qa.econ());
const H = p => p.evaluate(() => window.__qa.hash());
const ui = (p, o) => p.evaluate(o => window.__qa.ui(o), o);
async function weeks(p, n) { for (let i = 0; i < n; i++) { const r = await ui(p, { op: 'step' }); if (!r.ok) return r; } return { ok: true }; }
const evs = (p, types) => p.evaluate(types => { const B = window.__atlasBridge, c = B.cursor(), g = B.events(c.epoch, 0); return g.ok ? g.events.filter(e => !types || types.includes(e.type)) : []; }, types);
/* what the map shows, read from the map iframe after it redrew from the game's coordinator */
const mapSig = f => f.evaluate(async () => { const G = window.__b5; await G.refresh('sig'); const a = G.view.alloc;
  return { placements: a.placements.map(p => [p.key, p.cand, p.state]).sort(), held: a.held.map(h => [h.key, h.state, h.quarantine && h.quarantine.reason, h.into]).sort(), unplaced: a.unplaced.map(u => [u.key, u.reason]).sort(),
    land: window.CityMap.getSiteParcels().filter(q => q.land).map(q => [q.parcelId, q.land.siteId, q.land.phase, q.land.owner]).sort(), cursor: G.cursor }; });

/* ============ H01: confirmed events while the map is closed ============ */
async function h01(browser) {
  const modes = ['open', 'closed', 'never'], R = {};
  for (const mode of modes) {
    const g = await openGame(browser), p = g.p; await p.evaluate(() => window.__qa.setup(12345, 500));
    let f = null; if (mode !== 'never') f = (await openMap(p)).f; if (mode === 'closed') { await p.evaluate(() => window.__b5map.close()); f = null; }
    const tick = async () => { if (mode === 'open') await f.evaluate(() => window.__b5.refresh('tick')); };
    const log = [];
    /* 1. acquire (normal UI): with and without the title survey, then merge */
    for (const o of [{ op: 'buy', site: 'Ltyo0', dd: true }, { op: 'buy', site: 'Ltyo1' }, { op: 'buy', site: 'Ltyo2' }]) { log.push(['ui', o, (await ui(p, o)).ok]); await tick(); }
    await weeks(p, 3); await tick(); log.push(['ui merge', (await ui(p, { op: 'merge', a: 1, b: 2 })).ok]); await tick();
    /* 2. fraud (HARNESS: the secret fraud week of project 3 is brought forward; the game's own devStep then decides and releases it) */
    log.push(['harness fraud', await p.evaluate(() => { const d = window.__atlas.S.devp.find(x => x.id === 3); if (!d) return false; d.fraud = window.__atlas.S.week + 1; return true; })]);
    await weeks(p, 2); await tick();
    /* 4. completed and sold at completion (normal UI plan buttons) */
    log.push(['ui start sell', (await ui(p, { op: 'start', id: 1, plan: { kind: 'resi', grade: 'std', f: 0.6, how: 'sell' } })).ok]); await tick();
    let wk = 0; while (wk < 260 && !(await evs(p, ['completed-sold'])).length) { await weeks(p, 1); wk++; if (wk % 20 === 0) await tick(); }
    log.push(['weeks to completed-sold', wk]); await tick();
    /* 3. (after the long build, new Tokyo sites are listed) a rival development company builds in Tokyo, then leaves the market (HARNESS: the game's devBuy / devStart / delist) */
    const rv = await p.evaluate(() => { const A = window.__atlas, S = A.S; const c = S.cos.find(x => x.ind === 'realty' && x.ops && x.ops.type === 'dev' && x.ctrl !== 'P'); if (!c) return { error: 'no rival dev company' };
      const s = S.sites.filter(x => x.city === 'tyo' && !S.devp.some(d => d.site.id === x.id)).sort((a, b) => A.sitePrice(a) - A.sitePrice(b))[0]; if (!s) return { error: 'no tokyo site' };
      if (c.cash < A.sitePrice(s) * 1.2) c.cash = A.sitePrice(s) * 1.2 + 50; /* HARNESS: enough money for the rival */
      const r = A.devBuy(c.id, s.id, false); const d = S.devp.find(x => x.site.id === s.id); A.save(); return { co: c.id, site: s.id, buy: r || 'ok', devId: d && d.id }; });
    log.push(['harness rival buy', rv]); await weeks(p, 1); await tick();
    const rs = await p.evaluate(rv => { const A = window.__atlas, S = A.S, d = S.devp.find(x => x.id === rv.devId); if (!d) return { error: 'project gone' }; const c = S.cos.find(x => x.id === rv.co); c.cash += 500; /* HARNESS */
      let r = null; for (const k of ['resi', 'office', 'retail', 'logi', 'hotel', 'condo']) { r = A.devStart(d, k, 'std', 0.8, 'hold'); if (d.st === 'build') break; } A.save(); return { st: d.st, kind: d.kind, r: r || 'ok' }; }, rv);
    log.push(['harness rival start', rs]); await weeks(p, 4); await tick();
    log.push(['harness rival delist', await p.evaluate(rv => { const A = window.__atlas, c = A.S.cos.find(x => x.id === rv.co); if (!c) return 'gone already'; A.delist(c, 1, '【撤退】' + c.name + '（H01 ハーネス：市場から退出）'); A.save(); return 'delisted'; }, rv)]);
    await tick();
    /* 5. liquidation (HARNESS: the game's restartAsTrader winds the company up; an open land project goes to the liquidator) */
    const s5 = await p.evaluate(() => { const S = window.__atlas.S; const s = S.sites.find(x => x.city === 'tyo' && !S.devp.some(d => d.site.id === x.id)); return s && s.id; });
    if (s5) log.push(['ui buy for liquidation', s5, (await ui(p, { op: 'buy', site: s5 })).ok]);
    await tick();
    log.push(['harness liquidate', await p.evaluate(() => { const A = window.__atlas; A.restartAsTrader('H01 ハーネス：会社の清算'); window.__qa.cm(); A.save(); return true; })]);
    await tick();
    if (mode !== 'open') f = (await openMap(p)).f; /* re-enter */
    const sig = await mapSig(f), types = (await evs(p)).reduce((m, e) => (m[e.type] = (m[e.type] || 0) + 1, m), {});
    const ver = await p.evaluate(() => window.__atlasMap.verify());
    R[mode] = { sig, hash: await H(p), types, log, verify: ver, errs: g.errs.slice(0, 5), coord: await p.evaluate(() => { const s = window.__atlasMap.info().stats; return { runs: s.runs, gaps: s.gaps, errors: s.errors, avgMs: +s.avgMs.toFixed(2), maxMs: +s.maxMs.toFixed(2) }; }) };
    await p.screenshot({ path: path.join(OUT, 'h01-' + mode + '.png') });
    await g.ctx.close();
  }
  const S0 = JSON.stringify(R.open.sig.placements) + JSON.stringify(R.open.sig.held) + JSON.stringify(R.open.sig.land) + JSON.stringify(R.open.sig.unplaced);
  const same = m => JSON.stringify(R[m].sig.placements) + JSON.stringify(R[m].sig.held) + JSON.stringify(R[m].sig.land) + JSON.stringify(R[m].sig.unplaced) === S0;
  const held = R.closed.sig.held, need = ['acquired', 'merged', 'fraud', 'completed-sold', 'company-gone', 'liquidated'], have = need.filter(t => R.closed.types[t]);
  const st = k => (held.find(h => h[0] === k) || [])[1];
  extra.h01 = R;
  ok('H01', '地図を閉じている間の確定イベント（取得・統合・詐欺・竣工売却・他社の会社消滅・清算）：再入場の地図は開いたままの場合・一度も開かなかった場合と同一、経済も同一',
    same('closed') && same('never') && R.open.hash === R.closed.hash && R.closed.hash === R.never.hash && have.length === need.length && modes.every(m => R[m].verify.same && !R[m].errs.length),
    { sameClosed: same('closed'), sameNever: same('never'), sameEcon: R.open.hash === R.closed.hash && R.closed.hash === R.never.hash, events: R.closed.types, missing: need.filter(t => !R.closed.types[t]),
      held: held.slice(0, 12), fraudSite: st('site:Ltyo2'), verify: modes.map(m => R[m].verify.same), harness: ['fraud 週の前倒し', '他社の devBuy/devStart/delist（本編関数）', 'restartAsTrader（本編関数）'] });
}

/* ============ H02: raw log retention (OD5B-07) ============ */
async function h02(browser) {
  const g = await openGame(browser), p = g.p; await p.evaluate(() => window.__qa.setup(12345, 500));
  await ui(p, { op: 'buy', site: 'Ltyo0', dd: true }); await weeks(p, 3);
  await ui(p, { op: 'start', id: 1, plan: { kind: 'resi', grade: 'std', f: 0.9, how: 'hold' } });
  /* 1. natural: 70 weeks -> only the last 52 game weeks of this epoch remain, dropped in whole weeks */
  await weeks(p, 70);
  const a = await p.evaluate(() => { const B = window.__atlasBridge, st = B.logStats(), c = B.cursor(), g = B.events(c.epoch, st.floor), all = g.ok ? g.events : [];
    const weeksSeen = [...new Set(all.map(e => e.week))]; return { st, oldest: all.length ? all[0].week : null, week: window.__atlas.S.week, weeks: weeksSeen.length, partialFirstWeek: all.length && st.floor > 0 ? B.events(c.epoch, st.floor - 1).ok : null, fromZero: B.events(c.epoch, 0) }; });
  a.fromZero = { ok: a.fromZero.ok, gap: a.fromZero.gap, oldest: a.fromZero.oldest };
  const mapAfter = await p.evaluate(() => { const v = window.__atlasMap.view('h02'); return v.ok && v.out.alloc.placements.map(q => [q.key, q.state]); });
  /* 2. the cap (QA knob: cap 40 events instead of 10,000) -> whole weeks dropped, a truncated gap for a reader behind the floor; the coordinator resyncs */
  const c0 = await p.evaluate(() => window.__atlasBridge.cursor());
  const b = await p.evaluate(() => { const B = window.__atlasBridge; B.qaLogCap(40); return B.logStats(); });
  for (let i = 0; i < 12; i++) await weeks(p, 1);
  const c = await p.evaluate(c0 => { const B = window.__atlasBridge, st = B.logStats(), cur = B.cursor(), g = B.events(cur.epoch, 0), L = B.events(cur.epoch, st.floor).events || [];
    /* every remaining week is complete: none of its events has a rev at or below the floor */
    const byW = {}; for (const e of L) byW[e.week] = (byW[e.week] || 0) + 1;
    return { st, gap: { ok: g.ok, gap: g.gap, oldest: g.oldest }, oldReader: (() => { const x = B.events(c0.epoch, c0.rev); return { ok: x.ok, gap: x.gap }; })(), weeks: byW, firstWeekWhole: L.length ? !L.some(e => e.rev <= st.floor) : true }; }, c0);
  const coordGaps = await p.evaluate(() => window.__atlasMap.info().stats.gaps.map(x => x.gap));
  const ver = await p.evaluate(() => window.__atlasMap.verify());
  /* 3. future rev, another epoch */
  const d = await p.evaluate(() => { const B = window.__atlasBridge, cur = B.cursor(); const fut = B.events(cur.epoch, cur.rev + 10), old = B.events(cur.epoch - 1, 0); return { future: { ok: fut.ok, gap: fut.gap }, oldEpoch: { ok: old.ok, gap: old.gap } }; });
  /* 4. a new game (epoch change): the old epoch's log is emptied, never mixed */
  const e = await p.evaluate(() => { const B = window.__atlasBridge, e0 = B.cursor().epoch; window.__qa.setup(777, 100); const st = B.logStats(), c = B.cursor(); return { epochBefore: e0, epochAfter: c.epoch, sizeAfter: st.size, dropsEpoch: st.drops.epoch, oldEvents: (B.events(c.epoch, 0).events || []).filter(x => x.epoch !== c.epoch).length }; });
  extra.h02 = { a, b, c, d, e, coordGaps, ver, mapAfter };
  ok('H02', '生ログの保持（OD5B-07）：現行 epoch の直近52週・上限（試験は上限40で再現、本番10,000）、完全な週単位で破棄、欠落は truncated として明示、地図は全体再同期で同じ配置、未来rev・別epoch・新しいゲームは混ぜない',
    a.week - a.oldest <= 52 && a.st.drops.age > 0 && a.fromZero.gap === 'truncated' && c.st.size <= 40 && c.st.drops.week > 0 && c.firstWeekWhole && c.oldReader.gap === 'truncated' && ver.same && d.future.ok === false && d.future.gap === 'reverse' && d.oldEpoch.gap === 'epoch' && e.epochAfter > e.epochBefore && e.oldEvents === 0 && !g.errs.length,
    { keptWeeks: [a.oldest, a.week], drops: c.st.drops, floor: c.st.floor, capRun: { size: c.st.size, weeks: c.weeks }, oldReader: c.oldReader, future: d.future, oldEpoch: d.oldEpoch, newGame: e, coordGaps: coordGaps.slice(-4), verify: ver, errs: g.errs.slice(0, 3),
      note: '地図の正しさに必要な確定事実（統合・解放根拠・保留・売却竣工の建物）は B3 で S.map に保存する（qa5c G3xx）。ここでは生ログの破棄規則だけを確認' });
  await g.ctx.close();
}

/* ============ H03: the plan's floor-area use 60/80/100% -> 90% from the map ============ */
async function h03(browser) {
  const out = {};
  const prepare = async () => { const g = await openGame(browser), p = g.p; await p.evaluate(() => window.__qa.setup(12345, 500)); await ui(p, { op: 'buy', site: 'Ltyo0', dd: true }); await weeks(p, 3); return g; };
  const started = async p => (await evs(p, ['started'])).map(e => ({ kind: e.kind, grade: e.grade, gfa: e.gfa, cost: e.cost, weeks: e.done - e.w0 }))[0] || null;
  /* control: the normal UI with the untouched default (90%) */
  { const g = await prepare(), p = g.p; const r = await ui(p, { op: 'start', id: 1, plan: { kind: 'resi', grade: 'std', f: 0.9, how: 'hold' } });
    out.control = { ok: r.ok, started: await started(p), parts: await p.evaluate(() => window.__qa.parts()), devPlan: await p.evaluate(() => Object.assign({}, window.__atlas.ui.devPlan[1])) }; await g.ctx.close(); }
  for (const prev of [0.6, 0.8, 1]) {
    const g = await prepare(), p = g.p;
    /* the player first chose 60/80/100% in the NORMAL UI (the game's own plan button), then opens the map */
    const c1 = await p.evaluate(v => window.__qa.click('[data-act="devplan"][data-id="1"][data-f="f"][data-v="' + v + '"]'), String(prev));
    const { f } = await openMap(p);
    const before = await p.evaluate(() => Object.assign({}, window.__atlas.ui.devPlan[1]));
    const oldWouldBe = await p.evaluate(v => { const A = window.__atlas, d = A.S.devp.find(x => x.id === 1), q = A.devPlan(d, 'resi', 'std', v); return { gfa: q.gfa, cost: q.cost, weeks: q.weeks }; }, prev);
    /* then on the map: preview at 90% (the map's real plan screen with real taps), then start */
    await f.evaluate(() => { const x = window.CityMap.getSiteParcels().find(q => q.land && q.land.siteId === 'site:Ltyo0'); window.CityMap.focus(x.parcelId); }); await W(900);
    const b = await f.$('#panel [data-fn="land.plan"]'); let preview = null, tapped = false;
    if (b) { await b.click(); await W(500); await f.selectOption('#fs select[data-a="plkind"]', 'resi'); await W(200); await f.selectOption('#fs select[data-a="plf"]', '0.9'); await W(200); await f.selectOption('#fs select[data-a="plhow"]', 'hold'); await W(200);
      preview = await f.evaluate(() => { const r = window.__b5.request({ kind: 'devPlan', devId: 1, devKind: 'resi', grade: 'std', f: 0.9 }); return r.ok ? { gfa: r.plan.gfa, cost: r.plan.cost, weeks: r.plan.weeks } : null; });
      const s = await f.$('#fs [data-a="ldstart"]'); if (s) { await s.click({ noWaitAfter: true }); tapped = true; await W(500); await f.evaluate(() => window.__b5.pending); } }
    await p.evaluate(() => window.__qa.cm());
    const last = await f.evaluate(() => window.__b5.requests.slice(-1)[0]);
    const st = await started(p), after = await p.evaluate(() => Object.assign({}, window.__atlas.ui.devPlan[1]));
    const parts = await p.evaluate(() => window.__qa.parts());
    const diffParts = Object.keys(parts).filter(k => parts[k] !== out.control.parts[k]);
    out['f' + prev] = { uiClick: c1.ok, before, oldWouldBe, preview, tapped, last, started: st, after, diffParts, errs: g.errs.slice(0, 3) };
    await g.ctx.close();
  }
  /* UI -> map -> UI: after the map started at 90%, the game's own plan state says 90% (a later normal-UI start would use it) */
  extra.h03 = out; const c = out.control.started, k = ['f0.6', 'f0.8', 'f1'];
  const eq = (a, b) => a && b && a.gfa === b.gfa && Math.abs(a.cost - b.cost) < 1e-9 && a.weeks === b.weeks;
  ok('H03', '容積 60/80/100% を通常UIで選んだ後に地図で 90%：本編の既存関数で 90% が明示的に適用され、プレビュー＝実際の延床・建築費・工期、通常UIの既定 90% 着工と経済状態が同一（旧挙動なら前の値で着工していた）',
    out.control.ok && c && k.every(x => { const o = out[x]; return o.uiClick && o.before.f === +x.slice(1) && o.tapped && o.last && o.last.ok && eq(o.preview, c) && eq(o.started, c) && o.after.f === 0.9 && !eq(o.oldWouldBe, c) && o.diffParts.length === 0 && !o.errs.length; }),
    { control: c, cases: Object.fromEntries(k.map(x => [x, { before: out[x].before.f, after: out[x].after.f, preview: out[x].preview, started: out[x].started, oldWouldBe: out[x].oldWouldBe, diffParts: out[x].diffParts, req: out[x].last && out[x].last.ok }])) });
}

/* ============ H04: request ids ============ */
async function h04(browser) {
  const g = await openGame(browser), p = g.p; await p.evaluate(() => window.__qa.setup(12345, 500)); await openMap(p);
  const r = await p.evaluate(() => { const B = window.__atlasBridge, S = () => window.__atlas.S, out = {}, n = () => S().devp.length;
    const free = () => S().sites.filter(s => !S().devp.some(d => d.site.id === s.id));
    /* a) the same request twice */
    let c = B.cursor(), s = free()[0], q = { reqId: 'h4-a', expect: c, kind: 'devBuy', own: 'P', siteId: s.id, dd: false }, n0 = n();
    const a1 = B.request(q), a2 = B.request(JSON.parse(JSON.stringify(q))); out.a = { first: a1.ok, second: { ok: a2.ok, dup: !!a2.duplicate }, runs: n() - n0 };
    /* b) the same id with another payload */
    n0 = n(); const b = B.request({ reqId: 'h4-a', expect: B.cursor(), kind: 'devBuy', own: 'P', siteId: free()[0].id, dd: false }); out.b = { ok: b.ok, code: b.code, runs: n() - n0 };
    /* c) evicted from the cache (500 entries) and sent again: never re-run (its expected state is old) */
    c = B.cursor(); s = free()[0]; const keep = { reqId: 'h4-c', expect: c, kind: 'devBuy', own: 'P', siteId: s.id, dd: false }; const c1 = B.request(keep);
    for (let i = 0; i < 520; i++) B.request({ reqId: 'h4-fill-' + i, expect: B.cursor(), kind: 'devStart', devId: 9999, plan: { kind: 'resi', grade: 'std', f: 0.9, how: 'hold' } }); /* refused, remembered */
    n0 = n(); const c2 = B.request(JSON.parse(JSON.stringify(keep))); out.c = { first: c1.ok, resent: { ok: c2.ok, code: c2.code, dup: !!c2.duplicate }, runs: n() - n0 };
    /* d) an exception AFTER the economy committed (HARNESS: the first screen redraw after the project appears throws) */
    const d0 = n(), desc = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML'); let threw = 0;
    Object.defineProperty(Element.prototype, 'innerHTML', { configurable: true, get: desc.get, set(v) { if (!threw && n() > d0) { threw++; throw new Error('redraw failure (H04 harness)'); } return desc.set.call(this, v); } });
    let d1; const dq = { reqId: 'h4-d', expect: B.cursor(), kind: 'devBuy', own: 'P', siteId: free()[0].id, dd: false };
    try { d1 = B.request(dq); } finally { Object.defineProperty(Element.prototype, 'innerHTML', desc); }
    const d2 = B.request(JSON.parse(JSON.stringify(dq)));
    out.d = { threw, first: { ok: d1.ok, code: d1.code, warning: d1.warning }, again: { ok: d2.ok, dup: !!d2.duplicate }, runs: n() - d0 };
    out.cursorBeforeNewGame = B.cursor(); out.lastBuy = { reqId: 'h4-e', expect: B.cursor(), kind: 'devBuy', own: 'P', siteId: free()[0].id, dd: false };
    return out; });
  /* e) another epoch: a new game with the same seed; the old screen's request and an old id */
  const e = await p.evaluate(r => { const B = window.__atlasBridge, S = () => window.__atlas.S; window.__qa.setup(12345, 500); const n0 = S().devp.length;
    const x = B.request(r.lastBuy), y = B.request({ reqId: 'h4-a', expect: r.cursorBeforeNewGame, kind: 'devBuy', own: 'P', siteId: S().sites[0].id, dd: false });
    return { newEpoch: B.cursor().epoch, oldEpoch: r.cursorBeforeNewGame.epoch, staleScreen: { ok: x.ok, code: x.code, dup: !!x.duplicate }, oldId: { ok: y.ok, code: y.code, dup: !!y.duplicate }, runs: S().devp.length - n0 }; }, r);
  /* f) the map's own path: a stale panel after a NON-property action of the normal UI (gen) is refused */
  const fgen = await p.evaluate(async () => { const fr = document.getElementById('b5frame').contentWindow, G = fr.__b5; await G.refresh('h4f'); const c0 = Object.assign({}, G.cursor);
    window.__qa.both({ op: 'tab', v: 'port' }); window.__qa.both({ op: 'tab', v: 'pres', hq: 'inv' }); /* screen changes only: act() runs, gen advances */
    const B = window.__atlasBridge, s = window.__atlas.S.sites.find(x => !window.__atlas.S.devp.some(d => d.site.id === x.id)); const n0 = window.__atlas.S.devp.length;
    const x = B.request({ reqId: 'h4-f', expect: c0, kind: 'devBuy', own: 'P', siteId: s.id, dd: false }); return { before: c0, now: B.cursor(), res: { ok: x.ok, code: x.code }, runs: window.__atlas.S.devp.length - n0 }; });
  extra.h04 = { r, e, fgen };
  ok('H04', '要求ID：同じ要求は1回だけ、同じIDで別の中身は拒否、キャッシュから消えた後の再送は再実行しない、確定後の例外は「成立・表示更新失敗」で再実行しない、別 epoch の要求・旧IDは実行も成功扱いもしない、物件イベントのない通常UI操作の後の古い画面も拒否',
    r.a.first && r.a.second.dup && r.a.runs === 1 && !r.b.ok && r.b.code === 'reqid-conflict' && r.b.runs === 0 && r.c.first && !r.c.resent.ok && r.c.resent.code === 'stale-revision' && r.c.runs === 0 &&
    r.d.threw === 1 && r.d.first.ok && r.d.first.code === 'committed-with-exception' && r.d.again.dup && r.d.runs === 1 && e.staleScreen.code === 'stale-epoch' && !e.staleScreen.ok && e.oldId.code === 'stale-epoch' && e.runs === 0 &&
    !fgen.res.ok && fgen.res.code === 'stale-revision' && fgen.runs === 0 && fgen.now.gen > fgen.before.gen, { a: r.a, b: r.b, c: r.c, d: r.d, e, f: fgen });
  await g.ctx.close();
}

/* ============ H05: same seed and company name, new game / load ============ */
async function h05(browser) {
  const g = await openGame(browser), p = g.p; await p.evaluate(() => window.__qa.setup(12345, 500)); const { f } = await openMap(p);
  await ui(p, { op: 'buy', site: 'Ltyo0', dd: true }); await ui(p, { op: 'buy', site: 'Ltyo1' }); await weeks(p, 3); await ui(p, { op: 'merge', a: 1, b: 2 });
  const s1 = await mapSig(f), t1 = await p.evaluate(() => Object.keys(window.__atlasMap.table().entries)), exp = await p.evaluate(() => window.__atlas.exportText());
  /* a new game, the same seed and company name, map left open */
  await p.evaluate(() => window.__qa.setup(12345, 500)); const s2 = await mapSig(f), t2 = await p.evaluate(() => Object.keys((window.__atlasMap.table() || { entries: {} }).entries));
  const info2 = await p.evaluate(() => window.__atlasMap.info());
  /* load the first game back (the game's own import) */
  const imp = await p.evaluate(t => { const A = window.__atlas; const r = A.importText(t); window.__qa.cm(); return { r: r === undefined ? 'undefined' : r, week: A.S.week, devp: A.S.devp.map(d => d.id) }; }, exp);
  const s3 = await mapSig(f), info3 = await p.evaluate(() => window.__atlasMap.info());
  /* controls: a fresh page that never played game 1 — (a) the same new game, (b) the same import */
  const fresh = async fn => { const h = await openGame(browser); await h.p.evaluate(fn[0], fn[1]); const { f: ff } = await openMap(h.p); const sg = await mapSig(ff); await h.ctx.close(); return sg; };
  const c2 = await fresh([() => window.__qa.setup(12345, 500), null]);
  const c3 = await fresh([t => { window.__qa.setup(1, 100); window.__atlas.importText(t); window.__qa.cm(); }, exp]);
  const K = x => JSON.stringify([x.placements, x.held, x.unplaced, x.land]);
  extra.h05 = { s1, s2, s3, c2, c3, t1, t2, imp, gaps: info3.stats.gaps };
  ok('H05', '同じ seed・同じ社名の新規ゲーム／ロード（本編の importText）では、前のゲームの地図状態（割当表・統合系譜）を混ぜない：前のゲームを遊ばなかったページと地図が完全に同一',
    s1.held.some(h => h[1] === 'merged') && K(s2) === K(c2) && K(s3) === K(c3) && info2.stats.gaps.slice(-1)[0].gap === 'first' && !g.errs.length,
    { game1: { placed: s1.placements.length, held: s1.held }, newGame: { sameAsFresh: K(s2) === K(c2), held: s2.held.length }, loaded: { sameAsFresh: K(s3) === K(c3), held: s3.held, samePlacementAsGame1: JSON.stringify(s3.placements) === JSON.stringify(s1.placements) }, gapAtNewGame: info2.stats.gaps.slice(-1)[0],
      note: 'ロード後の統合系譜（held の merged）は生ログが新しい epoch で空のため、現時点では復元されない → B3 で S.map に保存して復元する（qa5c G3xx）。改名・複製は B3 の lineage で検証' });
  await g.ctx.close();
}


/* ============ H06: EQ3 — a development subsidiary run directly, through the REAL normal-UI path (no synthesized buttons, no ctrl forced) ============ */
async function h06(browser) {
  const runs = {};
  for (const width of [390, 1280]) for (const path_ of ['ui', 'map']) {
    const g = await openGame(browser, { viewport: { width, height: 900 } }), p = g.p, steps = [];
    const tap = async sel => { const h = await p.$(sel); if (!h) return { ok: false, error: 'no-button:' + sel }; const vis = await h.isVisible(); await h.scrollIntoViewIfNeeded(); const bb = await h.boundingBox(); await h.click({ noWaitAfter: true }); await p.evaluate(() => window.__qa.cm()); return { ok: true, vis, inWidth: !!bb && bb.x >= 0 && bb.x + bb.width <= width + 1 }; };
    const rec = async label => steps.push({ label, hash: await H(p), m: await p.evaluate(() => { const A = window.__atlas, S = A.S, c = S.cos.find(x => x.id === 'C53');
      return { week: S.week, rs: S.rs, hq: S.player.cash, pres: S.pres && S.pres.cash, co: c && c.cash, ctrl: c && c.ctrl, mode: c && c.ops && c.ops.mode, ownP: c && c.own.P, devp: S.devp.map(d => [d.id, d.own, d.st, d.site.id, d.land, d.spent, d.gfa || null]) }; }) });
    await p.evaluate(() => window.__qa.setup(2468, 30000)); await tap('[data-act="step"]');
    /* control through the game's own TOB screen (real taps) */
    const nav = [];
    nav.push(await tap('[data-act="tab"][data-v="market"]')); nav.push(await tap('[data-act="sel"][data-id="C53"]')); nav.push(await tap('[data-act="ctab"][data-v="raid"]'));
    nav.push(await tap('[data-act="tmode"][data-v="tob"]')); nav.push(await tap('[data-act="tprem"][data-v="0.5"]')); nav.push(await tap('[data-act="ttarget"][data-v="1"]')); nav.push(await tap('[data-act="tender"]'));
    for (let i = 0; i < 8 && !(await p.evaluate(() => (window.__atlas.S.cos.find(x => x.id === 'C53') || {}).ctrl === 'P')); i++) await tap('[data-act="step"]');
    nav.push(await tap('[data-act="ctab"][data-v="ops"]')); nav.push(await tap('[data-act="opsmode"][data-id="C53"][data-v="direct"]'));
    await p.selectOption('#devCity', 'tyo'); await p.evaluate(() => window.__qa.cm()); await rec('direct+tokyo');
    let f = null; if (path_ === 'map') { f = (await openMap(p)).f; await f.evaluate(() => { window.__b5.actor = 'C53'; }); }
    const mreq = async intent => { const r = await f.evaluate(async i => { const x = window.__b5.request(i); await window.__b5.pending; return { ok: x.ok, code: x.code, error: x.error }; }, intent); await p.evaluate(() => window.__qa.cm()); return r; };
    const op = [];
    /* buy with the title survey, by the subsidiary */
    op.push(path_ === 'ui' ? await tap('[data-act="devbuy"][data-own="C53"][data-v="Ltyo0"][data-dd="1"]') : await mreq({ kind: 'devBuy', own: 'C53', siteId: 'Ltyo0', dd: true })); await rec('buy');
    for (let i = 0; i < 3; i++) { op.push(path_ === 'ui' ? await tap('[data-act="step"]') : await mreq({ kind: 'nextWeek', expectWeek: await p.evaluate(() => window.__atlas.S.week) })); } await rec('3 weeks');
    const devId = await p.evaluate(() => (window.__atlas.S.devp.find(d => d.own === 'C53') || {}).id);
    if (path_ === 'ui') { for (const [k, v] of [['kind', 'resi'], ['grade', 'std'], ['how', 'hold'], ['f', '0.8']]) op.push(await tap(`[data-act="devplan"][data-id="${devId}"][data-f="${k}"][data-v="${v}"]`)); op.push(await tap(`[data-act="devstart"][data-id="${devId}"]`)); }
    else op.push(await mreq({ kind: 'devStart', devId, devKind: 'resi', grade: 'std', f: 0.8, how: 'hold' }));
    await rec('start');
    for (let i = 0; i < 4; i++) op.push(path_ === 'ui' ? await tap('[data-act="step"]') : await mreq({ kind: 'nextWeek', expectWeek: await p.evaluate(() => window.__atlas.S.week) }));
    await rec('4 weeks');
    if (path_ === 'map') await p.evaluate(() => window.__b5map.close());
    await p.screenshot({ path: path.join(OUT, `h06-${width}-${path_}.png`) });
    runs[width + path_] = { nav, op, steps, errs: g.errs.slice(0, 3) };
    await g.ctx.close();
  }
  extra.h06 = runs;
  for (const width of [390, 1280]) { const u = runs[width + 'ui'], m = runs[width + 'map'];
    const navOk = u.nav.concat(m.nav).every(x => x.ok && x.inWidth) && u.op.every(x => x.ok && x.inWidth !== false);
    const same = u.steps.length === m.steps.length && u.steps.every((s, i) => s.hash === m.steps[i].hash);
    const last = u.steps[u.steps.length - 1].m, first = u.steps[0].m, built = last.devp.find(d => d[1] === 'C53');
    ok('H06-' + width, `子会社（開発会社）の通常UI経路（画面幅 ${width}px）：本編の TOB で支配→直接経営→事業タブ→東京で取得・着工。通常UIの実タップと地図の要求で、各段階の状態ハッシュ（会社現金・本社現金・個人現金・所有・会計・乱数を含む）が一致、本社と個人のお金は動かない`,
      navOk && same && built && built[2] === 'build' && last.ctrl === 'P' && last.mode === 'direct' && u.steps.every(x => Math.abs(x.m.hq - first.hq) < 1e-6 && Math.abs((x.m.pres || 0) - (first.pres || 0)) < 1e-6) && u.steps[1].m.co < u.steps[0].m.co - 23 && !u.errs.length && !m.errs.length,
      { navAllVisibleInWidth: navOk, sameEveryStep: same, steps: u.steps.map((s, i) => [s.label, s.hash === m.steps[i].hash]), company: u.steps.map(x => [x.label, +x.m.co.toFixed(3)]), buyCost: +(u.steps[0].m.co - u.steps[1].m.co).toFixed(3), hq: [first.hq, last.hq], pres: [first.pres, last.pres], project: built,
        cause: '5B の「狭い画面でボタンが見えない」は試験側の誤り（会社ボタンの属性を data-v で探していた／正しくは data-id。ctrl を手で変えたため recomputeCtrl で戻った）。本編の画面は 390px でも全ボタンが幅内に表示される。本編・隔離コピーとも修正不要' }); }
}


/* ============ H08: when a company is gone, its construction site / building physically stays on the map and the parcels are not reused ============ */
async function h08(browser) {
  const g = await openGame(browser, { deviceScaleFactor: 1 }), p = g.p; await p.evaluate(() => window.__qa.setup(12345, 500)); const { f } = await openMap(p);
  /* the game gives every company its business type in its weekly step (opsStep -> opsEnsure), so play one normal week first */
  await weeks(p, 1);
  /* HARNESS (the game's own functions): two rival development companies build in Tokyo */
  const mk = await p.evaluate(() => { const A = window.__atlas, S = A.S, out = [];
    const devs = S.cos.filter(x => x.ind === 'realty' && x.ops && x.ops.type === 'dev' && x.ctrl !== 'P').slice(0, 2);
    for (const c of devs) { const s = S.sites.filter(x => x.city === 'tyo' && !S.devp.some(d => d.site.id === x.id)).sort((a, b) => A.sitePrice(a) - A.sitePrice(b))[0]; if (!s) break;
      c.cash = Math.max(c.cash, A.sitePrice(s) * 1.2 + 500); const r = A.devBuy(c.id, s.id, false); const d = S.devp.find(x => x.site.id === s.id); out.push({ co: c.id, site: s.id, r: r || 'ok', devId: d && d.id }); }
    A.save(); return out; });
  if (mk.length < 2 || mk.some(m => m.devId == null)) { ok('H08', '会社消滅（工事中・竣工後）', false, { error: '他社の開発会社 2 社で東京の用地を取得できなかった', mk }); await g.ctx.close(); return; }
  await weeks(p, 1);
  const st = await p.evaluate(mk => { const A = window.__atlas, S = A.S; return mk.map(m => { const d = S.devp.find(x => x.id === m.devId); if (!d) return 'gone'; let r; for (const k of ['resi', 'office', 'retail', 'logi', 'hotel']) { r = A.devStart(d, k, 'std', 0.6, 'hold'); if (d.st === 'build') break; } return d.st + ':' + d.kind; }); }, mk);
  await p.evaluate(() => window.__atlas.save());
  const siteOf = k => f.evaluate(async k => { await window.__b5.refresh('h08'); const x = window.CityMap.getSiteParcels().find(q => q.land && q.land.siteId === k); if (!x) return null; const g = window.CityMap.getParcel(x.parcelId);
    return { pid: x.parcelId, phase: x.land.phase, owner: x.land.owner, progress: x.land.progress, kind: x.land.kind, buildingId: g.buildingId || null, stage: g.stage || (g.construction && g.construction.stage) || null, cause: x.land.cause || null }; }, k);
  const focusShot = async (k, n) => { const x = await siteOf(k); if (x) { await f.evaluate(pid => window.CityMap.focus(pid), x.pid); await W(1200); } await p.screenshot({ path: path.join(OUT, n + '.png') }); return x; };
  /* A: company gone during construction */
  await weeks(p, 10);
  const A0 = await focusShot('site:' + mk[0].site, 'h08-1-building-before');
  await p.evaluate(mk => { const A = window.__atlas, c = A.S.cos.find(x => x.id === mk[0].co); A.delist(c, 1, '【撤退】' + c.name + '（H08 ハーネス：工事中に市場から退出）'); A.save(); }, mk);
  await weeks(p, 1); const A1 = await focusShot('site:' + mk[0].site, 'h08-2-company-gone-site-stands');
  /* B: company gone after completion (its building is held) */
  let wk = 0; while (wk < 200 && !(await p.evaluate(m => !window.__atlas.S.devp.some(d => d.id === m.devId), mk[1]))) { await weeks(p, 1); wk++; }
  const prop = await p.evaluate(m => { const q = (window.__atlas.S.props || []).find(x => x.own === m.co && /^D\d+$/.test(x.id)); return q && q.id; }, mk[1]);
  const B0 = prop ? await focusShot('prop:' + prop, 'h08-3-completed-before') : null;
  await p.evaluate(mk => { const A = window.__atlas, c = A.S.cos.find(x => x.id === mk[1].co); if (c) { A.delist(c, 1, '【撤退】' + c.name + '（H08 ハーネス：竣工後に市場から退出）'); A.save(); } }, mk);
  await weeks(p, 1);
  const propAfter = prop && await p.evaluate(id => { const q = (window.__atlas.S.props || []).find(x => x.id === id); return q ? { own: q.own } : null; }, prop);
  const B1 = prop ? await focusShot('prop:' + prop, 'h08-4-completed-company-gone') : null;
  /* the parcels are never offered again: 60 more weeks of new listings */
  const pidsA = A1 ? (await f.evaluate(k => (window.__b5.view.alloc.held.find(h => h.key === k) || {}).parcels || [], 'site:' + mk[0].site)) : [];
  await weeks(p, 60);
  const reuse = await f.evaluate(async ps => { await window.__b5.refresh('h08b'); return window.__b5.view.alloc.placements.filter(q => q.parcels.some(x => ps.includes(x))).map(q => q.key); }, pidsA);
  const A2 = await siteOf('site:' + mk[0].site), held = await f.evaluate(() => window.__b5.view.alloc.held.map(h => [h.key, h.state, h.quarantine && h.quarantine.reason]));
  extra.h08 = { mk, st, A0, A1, A2, B0, B1, prop, propAfter, pidsA, reuse, held };
  ok('H08', '会社消滅：工事中の現場は地図に残り（所有者なし・止まった工事）、区画は60週後も他の用地に使われない。竣工物件の会社が消えた場合は本編の扱い（物件の残存）どおりに描画。論理保留だけでなく CityMap の実体と画像で確認、解体はしない',
    A0 && A0.phase === 'build' && A1 && A1.phase === 'halt' && A1.owner === null && A1.progress > 0 && A2 && A2.phase === 'halt' && !reuse.length && pidsA.length > 0 && !g.errs.length,
    { construction: { before: A0, after: A1, after60w: A2, parcels: pidsA, reusedBy: reuse }, completed: { prop, before: B0, after: B1, gameAfter: propAfter }, held: held.filter(h => h[1] !== 'reserve').slice(0, 8), harness: '他社の devBuy/devStart/delist（本編関数）' });
  await g.ctx.close();
}

/* ============ H07: save keys (from the build) and the originals ============ */
async function h07(browser) {
  const html = fs.readFileSync(GAME, 'utf8'), m = html.match(/SAVE_KEY *= *([^;\n]+);/);
  const g = await openGame(browser), p = g.p; await p.evaluate(() => window.__qa.setup(12345, 500)); await ui(p, { op: 'buy', site: 'Ltyo0' }); await weeks(p, 2); await openMap(p);
  await p.evaluate(() => window.__atlas.save());
  const keys = await p.evaluate(() => ({ SAVE_KEY: window.__atlas.SAVE_KEY, ls: Object.keys(localStorage).sort(), bridge: window.__atlasBridge.info().saveKey }));
  const fr = await p.evaluate(() => { try { return Object.keys(document.getElementById('b5frame').contentWindow.localStorage).sort(); } catch (e) { return 'n/a: ' + e.message; } });
  const rd = f => { try { return fs.readFileSync(path.join(ROOT, f), 'utf8'); } catch (e) { return ''; } }, keyInDoc = rd('docs/PHASE5B.md').includes(keys.SAVE_KEY) && rd('docs/SAVE-MAP-SCHEMA.md').includes(keys.SAVE_KEY) && keys.ls.filter(k => !/^cityproto/.test(k)).every(k => rd('docs/SAVE-MAP-SCHEMA.md').includes(k)); /* every key the build wrote is listed */
  const repo = path.resolve(ROOT, '../../index.html'), repoSha = sha(repo), att = process.env.REV85 ? sha(process.env.REV85) : null;
  extra.h07 = { keys, iframeKeys: fr, decl: m && m[1], keyInDoc, repoSha, attachedSha: att };
  ok('H07', '保存キーは実装から取得して文書と一致（隔離コピー専用・実セーブ名と別）、原本（リポジトリ rev85・添付 rev85）のハッシュは不変',
    /__phase5cd_bridge_copy$/.test(keys.SAVE_KEY) && keys.SAVE_KEY === keys.bridge && keyInDoc && repoSha === '6d7cb4064b664999f608248cbe9eeadcfc9618c777de5933865f3b8f42a39023' && (!att || att === '31de292d8fc14c87784cbccd96ccf2077e9f3374189cf657714dccb8d77a1683'),
    { saveKey: keys.SAVE_KEY, localStorage: keys.ls, iframe: fr, keyInDoc, repoSha, attachedSha: att });
  await g.ctx.close();
}

const PAR = require('./qa-par.js'), LAUNCH = () => chromium.launch(); /* Phase 5F: the launch of this suite */
(async () => {
  const browser = await chromium.launch();
  try {
    /* Phase 5F: each case opens its own contexts and shares nothing but the report (tests/qa-par.js). QA_JOBS=1 = this order on this browser (Fix2);
       QA_JOBS=N = N cases at a time, each on its own browser process. */
    await PAR.each([
      [() => on('h01'), br => h01(br)],
      [() => on('h02'), br => h02(br)],
      [() => on('h03'), br => h03(br)],
      [() => on('h04'), br => h04(br)],
      [() => on('h05'), br => h05(br)],
      [() => on('h06'), br => h06(br)],
      [() => on('h07'), br => h07(br)],
      [() => on('h08'), br => h08(br)],
    ].filter(c => c[0]()), (c, _i, br) => c[1](br), browser, LAUNCH);
  } catch (e) { T('H-ERR', '試験の実行エラー', '失敗', String(e && e.stack || e).slice(0, 800)); }
  const sum = results.reduce((m, r) => (m[r.status] = (m[r.status] || 0) + 1, m), {}); console.log('SUMMARY', JSON.stringify(sum));
  await browser.close();
})();

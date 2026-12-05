/* Phase 5B acceptance tests (B1 map -> game requests, B2 confirmed events) on the ISOLATED bridge copy of rev85.
   Results are 成功 / 失敗 / 未実施 / 未確認 — a case that was not run is never counted as a success.
   Sections: node (allocation rules, OD5), equiv (normal UI vs map, separate browser contexts),
             accept (B1xx/B2xx in the map), capacity (C01-C03), all (default).
   env: GAME (bridge copy, default dist/atlas-rev85-bridge.html), OUT (default shots/v5b), SECTION, REG (qa3/qa4/qa5 reports for A02) */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..'), R = require(path.join(ROOT, 'src/econ-rev85-readonly.js'));
const OUT = path.resolve(process.env.OUT || path.join(ROOT, 'shots/v5b')), SECTION = process.env.SECTION || process.argv[2] || 'all';
const GAME = path.resolve(process.env.GAME || path.join(ROOT, 'dist/atlas-rev85-bridge.html'));
const CANDS = path.join(ROOT, 'fixtures/map/tokyo-candidates.json');
fs.mkdirSync(OUT, { recursive: true });
const repFile = path.join(OUT, 'qa5b-report' + (SECTION === 'all' ? '' : '-' + SECTION) + '.json');
const results = [], extra = {};
const T = (id, name, status, detail) => { results.push({ id, name, status, detail }); fs.writeFileSync(repFile, JSON.stringify({ section: SECTION, when: new Date().toISOString(), game: path.basename(GAME), results, extra }, null, 1)); console.log(`${id} ${status} ${name}${detail ? ' — ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 400) : ''}`); };
const ok = (id, name, cond, detail) => T(id, name, cond ? '成功' : '失敗', detail);
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const W = ms => new Promise(r => setTimeout(r, ms));

/* ---------------- in-page helpers for the game copy (installed with addInitScript) ----------------
   HARNESS (applied identically in both paths, never counted as natural behaviour):
   H1 new game seed/cash through window.__atlas.newGame, H2 investment department switched on (S.dept.inv.on = true),
   H3 modals closed with the game's closeModal (start screen, weekly report), H4 the same game tab (本社＞投資) clicked in both paths. */
const PAGE_LIB = `window.__qa = (() => {
  const A = () => window.__atlas, $ = s => document.querySelector(s);
  /* fields that are not part of the economy: the screen and time-of-day only (listed in the report) */
  const EXCL = ${JSON.stringify(['ui', 'map'])}; /* 5C: S.map (the map's own namespace, B3) is compared separately as its projection */
  function stable(v) { if (v === null || typeof v !== 'object') return JSON.stringify(v === undefined ? null : v); if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']'; return '{' + Object.keys(v).sort().filter(k => v[k] !== undefined && typeof v[k] !== 'function').map(k => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}'; }
  function fnv(s) { let h1 = 0x811c9dc5, h2 = 0x01000193 ^ 0x5bd1e995; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619) >>> 0; h2 = Math.imul(h2 ^ c, 2246822519) >>> 0; } return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0'); }
  function parts() { const S = A().S, o = {}; for (const k of Object.keys(S).sort()) if (!EXCL.includes(k)) o[k] = fnv(stable(S[k])); return o; }
  function hash() { return fnv(stable(parts())); }
  function econ() { const S = A().S; return { week: S.week, rs: S.rs, cash: S.player.cash, devp: (S.devp || []).map(d => [d.id, d.own, d.st, d.site.id, d.spent, d.land]), props: (S.props || []).filter(q => /^D\\d+$/.test(q.id)).map(q => [q.id, q.own]), sites: (S.sites || []).length, cos: S.cos.length, ledger: (S.ledger || S.led || []).length }; }
  function cm() { let n = 0; while (!$('#modal').hidden && n < 10) { A().closeModal(); n++; } return n; }
  function click(sel) { const e = $(sel); if (!e) return { ok: false, error: 'no-button:' + sel }; if (e.disabled) return { ok: false, error: 'disabled:' + sel }; e.click(); return { ok: true }; }
  function setup(seed, cash) { A().newGame(seed, 'normal', 'テスト開発', '', 'std', true, { cash }); A().hqInit(); A().S.dept.inv.on = true; cm(); click('[data-act="tab"][data-v="pres"]'); click('[data-act="hqtab"][data-v="inv"]'); cm(); return { hash: hash(), econ: econ() }; }
  /* the NORMAL UI path: the same buttons a player taps (devBox, property list, +1週) */
  function ui(op) {
    const S = A().S; let r;
    if (op.op === 'buy') r = click('[data-act="devbuy"][data-own="' + (op.own || 'P') + '"][data-v="' + op.site + '"]' + (op.dd ? '[data-dd="1"]' : ':not([data-dd])'));
    else if (op.op === 'start') { const p = op.plan, seq = [['kind', p.kind], ['grade', p.grade]]; if (p.how) seq.push(['how', p.how]); if (+p.f !== 0.9) seq.push(['f', String(p.f)]);
      for (const [f, v] of seq) { r = click('[data-act="devplan"][data-id="' + op.id + '"][data-f="' + f + '"][data-v="' + v + '"]'); if (!r.ok) return r; }
      r = click('[data-act="devstart"][data-id="' + op.id + '"]'); }
    else if (op.op === 'merge') r = click('[data-act="devmerge"][data-id="' + op.a + '"][data-v="' + op.b + '"]');
    else if (op.op === 'sell') r = click('[data-act="psell"][data-id="' + op.prop + '"]');
    else if (op.op === 'step') r = click('[data-act="step"]');
    else return { ok: false, error: 'unknown op' };
    cm(); return r; }
  /* screen / harness ops (both paths) */
  function both(op) { if (op.op === 'tab') { const r = click('[data-act="tab"][data-v="' + op.v + '"]'); if (op.hq) click('[data-act="hqtab"][data-v="' + op.hq + '"]'); cm(); return r; }
    if (op.op === 'cash') { A().S.player.cash += op.add; return { ok: true, harness: true }; }
    if (op.op === 'devco') { const S = A().S, c = S.cos.find(x => x.ind === 'realty' && x.ops && x.ops.type === 'dev'); if (!c) return { ok: false, error: 'no dev company' }; c.ctrl = 'P'; c.ops.mode = 'direct'; window.__qaCo = c.id; return { ok: true, harness: true, id: c.id, city: c.city, cash: c.cash, why: window.__atlasBridge.actorWhy(c.id) }; }
    /* navigation to the company's development screen: the game's own click handler; a button the current screen does not show is inserted for the click (harness H6) */
    if (op.op === 'conav') { const id = window.__qaCo, made = []; for (const [a, v] of [['tab', 'market'], ['sel', id], ['ctab', 'ops']]) { const sel = '[data-act="' + a + '"][data-v="' + v + '"]'; let e = $(sel), tmp = null; if (!e) { tmp = document.createElement('button'); tmp.dataset.act = a; tmp.dataset.v = v; tmp.hidden = true; document.body.appendChild(tmp); e = tmp; made.push(a + ':' + v); } e.click(); if (tmp) tmp.remove(); cm(); }
      const d = $('#devCity'); if (d) { d.value = op.city || 'tyo'; d.dispatchEvent(new Event('input', { bubbles: true })); d.dispatchEvent(new Event('change', { bubbles: true })); }
      return { ok: !!d, harness: true, synthesized: made, devCity: A().ui.devCity, buttons: document.querySelectorAll('[data-act="devbuy"][data-own="' + id + '"]').length }; }
    return { ok: false, error: 'unknown both-op' }; }
  return { hash, parts, econ, cm, click, setup, ui, both, stable, fnv, EXCL };
})();`;

async function openGame(browser, opts) {
  const ctx = await browser.newContext(Object.assign({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 }, opts || {}));
  const p = await ctx.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('console:' + m.text()); });
  await p.goto('file://' + GAME, { timeout: 180000 });
  await p.waitForFunction(() => window.__atlasBridge && window.__atlas && window.__atlas.S, null, { timeout: 180000 });
  await p.evaluate(PAGE_LIB);
  return { ctx, p, errs };
}
async function openMap(p) {
  await p.click('#b5map'); const fh = await p.waitForSelector('#b5frame', { timeout: 60000 }); const f = await fh.contentFrame();
  await f.waitForFunction(() => window.__b5Ready, null, { timeout: 180000 }); const r = await f.evaluate(() => window.__b5Ready); return { f, r };
}
/* the MAP path: the map's own adapter (window.__bridge = CE.EconAdapter(BridgeSession)), the same call the map buttons make */
async function mapOp(p, f, op) {
  let intent;
  if (op.op === 'buy') intent = { kind: 'devBuy', siteId: op.site, dd: !!op.dd, own: op.own || 'P' };
  else if (op.op === 'start') intent = { kind: 'devStart', devId: op.id, devKind: op.plan.kind, grade: op.plan.grade, f: op.plan.f, how: op.plan.how };
  else if (op.op === 'merge') intent = { kind: 'devMerge', devId: op.a, otherId: op.b };
  else if (op.op === 'sell') intent = { kind: 'propSell', propId: op.prop };
  else if (op.op === 'step') intent = 'week';
  const r = await f.evaluate(async intent => { const G = window.__b5; if (intent === 'week') intent = { kind: 'nextWeek', expectWeek: G.s.week };
    const x = window.__bridge.request(intent); await G.pending; return { ok: x.ok, code: x.code, error: x.error, dup: x.duplicate }; }, intent);
  await p.evaluate(() => window.__qa.cm());
  return r;
}
const expand = ops => { const out = []; for (const o of ops) { if (o.op === 'step' && o.n > 1) for (let i = 0; i < o.n; i++) out.push({ op: 'step' }); else out.push(o); } return out; };

/* ================= scenarios (the same list for both paths) ================= */
const SCEN = {
  /* EQ1: buy with/without survey, merge, start (hold), risky buy, start (sell), long build to completion, sale of the finished building */
  EQ1: { seed: 12345, cash: 500, ops: [{ op: 'buy', site: 'Ltyo0', dd: true }, { op: 'buy', site: 'Ltyo1' }, { op: 'step', n: 3 }, { op: 'merge', a: 1, b: 2 },
    { op: 'start', id: 1, plan: { kind: 'resi', grade: 'std', f: 0.9, how: 'hold' } }, { op: 'buy', site: 'Ltyo2' }, { op: 'step', n: 2 },
    { op: 'start', id: 3, plan: { kind: 'office', grade: 'hi', f: 1, how: 'sell' } }, { op: 'step', n: 160 },
    { op: 'tab', v: 'port' }, { op: 'sell', prop: 'D1' }, { op: 'tab', v: 'pres', hq: 'inv' }, { op: 'step', n: 2 }] },
  /* EQ2: a project that runs out of money (halt), then cash comes back (harness) and it resumes; failures on the way */
  EQ2: { seed: 12345, cash: 45, ops: [{ op: 'buy', site: 'Ltyo0', dd: true }, { op: 'buy', site: 'Ltyo2' }, { op: 'step', n: 3 },
    { op: 'start', id: 1, plan: { kind: 'resi', grade: 'std', f: 0.6, how: 'hold' } }, { op: 'start', id: 99, plan: { kind: 'resi', grade: 'std', f: 0.6, how: 'hold' } },
    { op: 'step', n: 70 }, { op: 'cash', add: 80 }, { op: 'step', n: 8 }] },
  /* EQ3: a development company run directly (harness H5: an existing dev company is put under direct control), its own buy/start */
  EQ3: { seed: 2468, cash: 300, ops: [{ op: 'step', n: 1 }, { op: 'devco' }, { op: 'conav', city: 'tyo' }, { op: 'buy', site: 'Ltyo0', own: '@co', dd: true }, { op: 'tab', v: 'pres', hq: 'inv' }, { op: 'buy', site: 'Ltyo1', own: 'P' }, { op: 'step', n: 3 },
    { op: 'conav', city: 'tyo' }, { op: 'start', id: 1, plan: { kind: 'resi', grade: 'std', f: 0.8, how: 'sell' } }, { op: 'step', n: 4 }] },
};

async function equivTests(browser) {
  const runs = {};
  async function runPath(name, kind) {
    const sc = SCEN[name], g = await openGame(browser); const p = g.p; const t0 = Date.now();
    const s0 = await p.evaluate(([s, c]) => window.__qa.setup(s, c), [sc.seed, sc.cash]);
    let f = null; if (kind === 'map') ({ f } = await openMap(p));
    let ops = expand(sc.ops); const trace = [{ op: 'setup', hash: s0.hash, econ: s0.econ }];
    /* OD5B-07: the game keeps only the last 52 weeks of events, so the chain is read after every step (never all at once at the end) */
    const evAcc = [], evGaps = []; let evRev = 0, evEpoch = null;
    const pull = async () => { const g = await p.evaluate(([r, ep]) => { const c = window.__atlasBridge.cursor(); if (ep !== null && ep !== c.epoch) r = 0; const x = window.__atlasBridge.events(c.epoch, r);
      return { c, ev: x.ok ? x.events.map(e => ({ type: e.type, ctx: e.ctx, week: e.week, rev: e.rev, own: e.own, devId: e.devId, siteId: e.siteId, city: e.city, via: e.via, propId: e.propId })) : null, gap: x.ok ? null : (x.gap || x.code || 'x') }; }, [evRev, evEpoch]);
      if (g.ev) evAcc.push(...g.ev); else evGaps.push({ at: evRev, gap: g.gap }); evRev = g.c.rev; evEpoch = g.c.epoch; };
    await pull();
    for (const op of ops) {
      let r;
      if (op.op === 'tab' || op.op === 'cash' || op.op === 'devco' || op.op === 'conav') { r = await p.evaluate(o => window.__qa.both(o), op); if (op.op === 'devco') extra.EQ3 = r; }
      else if (op.own === '@co') { const o = Object.assign({}, op, { own: await p.evaluate(() => window.__qaCo) }); r = kind === 'ui' ? await p.evaluate(o => window.__qa.ui(o), o) : await mapOp(p, f, o); }
      else r = kind === 'ui' ? await p.evaluate(o => window.__qa.ui(o), op) : await mapOp(p, f, op);
      trace.push({ op: op.op + (op.site ? ':' + op.site : op.id ? ':' + op.id : op.prop ? ':' + op.prop : ''), r, hash: await p.evaluate(() => window.__qa.hash()) });
      await pull();
    }
    const end = await p.evaluate(() => ({ econ: window.__qa.econ(), parts: window.__qa.parts(), log: window.__atlasBridge.logStats() })); end.ev = evAcc; end.evGaps = evGaps;
    let mapEnd = null; if (f) mapEnd = await f.evaluate(() => ({ placed: window.__b5.view && window.__b5.view.ok ? window.__b5.view.alloc.placements.map(q => q.key + '@' + q.cand + ':' + q.state) : null, unplaced: window.__b5.view && window.__b5.view.ok ? window.__b5.view.alloc.unplaced.map(u => u.key + ':' + u.reason) : null, requests: window.__b5.requests.length, resyncs: window.__b5.resyncs, err: window.__b5.error }));
    if (kind === 'map') { const shot = path.join(OUT, `eq-${name}-map.png`); await p.screenshot({ path: shot }); }
    await g.ctx.close();
    return { trace, end, mapEnd, errs: g.errs, ms: Date.now() - t0 };
  }
  /* self-check: the UI path twice gives the same hashes (otherwise the comparison would be meaningless) */
  if (process.env.EQ) { for (const name of process.env.EQ.split(',')) await one(name); return runs; }
  const selfA = await runPath('EQ2', 'ui'), selfB = await runPath('EQ2', 'ui');
  const selfDiff = selfA.trace.map((x, i) => x.hash === (selfB.trace[i] || {}).hash).filter(x => !x).length, selfParts = Object.keys(selfA.end.parts).filter(k => selfA.end.parts[k] !== selfB.end.parts[k]);
  ok('B206a', '対照の前提：通常UI経路を2回（別コンテキスト）実行して状態ハッシュが全手順で一致（非決定的な項目がない）', selfDiff === 0 && !selfParts.length, { steps: selfA.trace.length, differingSteps: selfDiff, differingFields: selfParts, excluded: ['ui（画面の状態：タブ・選択・表示設定。経済ではない）'] });
  for (const name of ['EQ1', 'EQ2']) await one(name);
  T('B206-EQ3', '直接経営の開発会社を使った通常UIと地図の対照', '未確認', 'rev85 は操作のたびに recomputeCtrl で支配を計算し直すため、ハーネスで支配下にした会社は次の操作で元に戻る。自然な経路（株式取得・TOB）で直接経営の開発会社を作る長い手順は今回組めていない。会社を主体にした1回の要求（権限・資金の分離）は B106 で確認');
  return runs;
  async function one(name) {
    const u = await runPath(name, 'ui'), m = await runPath(name, 'map'); runs[name] = { u, m };
    const n = Math.max(u.trace.length, m.trace.length), bad = [];
    for (let i = 0; i < n; i++) { const a = u.trace[i], b = m.trace[i]; if (!a || !b || a.hash !== b.hash) bad.push({ i, op: (a || b).op, ui: a && { h: a.hash, ok: a.r && a.r.ok, e: a.r && a.r.error }, map: b && { h: b.hash, ok: b.r && b.r.ok, e: b.r && (b.r.code || b.r.error) } }); }
    const partsDiff = u.end && m.end ? Object.keys(u.end.parts).filter(k => u.end.parts[k] !== m.end.parts[k]) : ['(no end state)'];
    extra['equiv-' + name] = { steps: n, ms: { ui: u.ms, map: m.ms }, firstMismatch: bad.slice(0, 5), partsDiff, uiEcon: u.end && u.end.econ, mapEcon: m.end && m.end.econ, map: m.mapEnd, errors: { ui: u.errs.slice(0, 5), map: m.errs.slice(0, 5) },
      ops: u.trace.map((x, i) => [x.op, x.r ? (x.r.ok ? 'ok' : 'fail') : '', m.trace[i] && m.trace[i].r ? (m.trace[i].r.ok ? 'ok' : 'fail:' + (m.trace[i].r.code || m.trace[i].r.error)) : '']).filter(x => x[0] !== 'step' || x[1] !== 'ok' || x[2] !== 'ok') };
    T('B206-' + name, `通常UIと地図経路（別コンテキスト）で全手順の状態ハッシュ・経済RNG（S.rs）・会計・週が一致（${name}）`, u.end && m.end && !bad.length && !partsDiff.length && !u.errs.length && !m.errs.length ? '成功' : '失敗',
      { steps: n, mismatches: bad.length, partsDiff, week: [u.end && u.end.econ.week, m.end && m.end.econ.week], rs: [u.end && u.end.econ.rs, m.end && m.end.econ.rs], cash: [u.end && u.end.econ.cash, m.end && m.end.econ.cash], errors: u.errs.length + m.errs.length });
  }
}


/* ================= node: allocation rules (OD5-01/02/05), pure and deterministic ================= */
const stableJ = R.stable;
const SNAP = (week, sites, devp, props, cos) => ({ schema: R.SCHEMA, week, seed: 7, company: 'X', player: { cash: 100 }, unlock: { inv: true }, cos: cos || [], sites: sites || [], devp: devp || [], props: props || [] });
const SITE = (id, zone, area, far) => ({ id, city: 'tyo', k: 0, n: id + 'の用地', zone, area, far: far || 3, pxm2: 1 });
const PROJ = (id, site, st, own, x) => Object.assign({ id, own: own || 'P', st: st || 'land', site, land: 10, ready: 0, merged: 0 }, x || {});
const CAND = (id, parcels, area, district, x) => Object.assign({ id, parcels, area, frontage: 30, depth: Math.max(8, area / 30), district, zone: null, heightCap: 200, kind: parcels.length > 1 ? 'set' : 'single' }, x || {});
function seq(snaps, cands, table, confirmedByWeek) { let t = table || null, prev = null, out = null; const all = [];
  for (const sn of snaps) { out = R.run(sn, cands, t, { prevSnap: prev, confirmed: (confirmedByWeek && confirmedByWeek[sn.week]) || [] }); if (!out.ok) throw new Error(out.error); t = out.alloc.table; prev = sn; all.push(out); } return { out, all, table: t }; }
const usedTwice = out => { const seen = new Map(), dup = []; for (const p of out.alloc.placements) for (const q of p.parcels.concat(...(p.group || []).map(g => g.parcels))) { if (seen.has(q)) dup.push(q + ':' + seen.get(q) + '/' + p.key); seen.set(q, p.key); } for (const h of out.alloc.held) if (h.state !== 'release' && h.state !== 'merged') for (const q of h.parcels) { if (seen.has(q)) dup.push(q + ':' + seen.get(q) + '/' + h.key); seen.set(q, h.key); } return dup; };
function nodeTests() {
  const cands = JSON.parse(fs.readFileSync(CANDS, 'utf8')).candidates;
  extra.candidates = { total: cands.length, sets: cands.filter(c => c.parcels.length > 1).map(c => c.id), parcels: new Set(cands.flatMap(c => c.parcels)).size,
    hardShapeExcluded: cands.filter(c => Math.max(c.frontage, c.depth) / Math.max(1, Math.min(c.frontage, c.depth)) > R.MAX_ASPECT).map(c => c.id), noRoad: cands.filter(c => !(c.frontage > 0)).map(c => c.id) };
  /* the real simultaneous capacity: the largest set of candidates that share no parcel (exact search; 60 candidates, few overlaps) */
  { const usable = cands.filter(c => !extra.candidates.hardShapeExcluded.includes(c.id) && c.frontage > 0), byZone = {};
    let best = 0; const go = (i, used, n) => { if (n + (usable.length - i) <= best) return; if (i === usable.length) { best = Math.max(best, n); return; } const c = usable[i]; if (!c.parcels.some(q => used.has(q))) { c.parcels.forEach(q => used.add(q)); go(i + 1, used, n + 1); c.parcels.forEach(q => used.delete(q)); } go(i + 1, used, n); };
    go(0, new Set(), 0); for (const z of ['com', 'res', 'ind']) byZone[z] = usable.filter(c => R.DISTRICT_ZONE[c.district] && R.DISTRICT_ZONE[c.district][z] != null).length;
    extra.candidates.simultaneousMax = best; extra.candidates.usable = usable.length; extra.candidates.byZoneCompatible = byZone; }
  const real = JSON.parse(fs.readFileSync(path.join(ROOT, 'fixtures/rev85/real/t6-rivals-corporate.json'), 'utf8')).snapshots;
  /* A03 */
  { const a = seq(real, cands), b = seq(real, cands), sh = seq(real, cands.slice().reverse()), rv = seq(real.map(sn => Object.assign({}, sn, { sites: (sn.sites || []).slice().reverse(), devp: (sn.devp || []).slice().reverse() })), cands);
    const sig = o => stableJ(o.out.alloc.placements.map(p => [p.key, p.cand, p.state]));
    const last = real[real.length - 1], plus = Object.assign({}, last, { sites: (last.sites || []).concat([SITE('Ltyo99', 'res', 900)]) });
    const c = R.run(plus, cands, a.table, { prevSnap: last }), moved = a.out.alloc.placements.filter(p => { const q = c.alloc.placements.find(x => x.key === p.key); return !q || q.cand !== p.cand; }).map(p => p.key);
    ok('A03', '同じ入力・候補から同じ割当、候補順・経済の並び順を変えても同じ、新しい用地を足しても既存の配置は動かない', sig(a) === sig(b) && sig(a) === sig(sh) && sig(a) === sig(rv) && !moved.length && c.alloc.placements.length >= a.out.alloc.placements.length,
      { snapshots: real.length, placed: a.out.alloc.placements.length, sameTwice: sig(a) === sig(b), shuffledCands: sig(a) === sig(sh), reversedEcon: sig(a) === sig(rv), moved, newPlaced: c.alloc.placements.length - a.out.alloc.placements.length }); }
  /* A04 */
  { const pick = (site, cs) => { const o = R.run(SNAP(1, [site]), cs, null, {}); return o.alloc.placements[0] ? o.alloc.placements[0].cand : 'unplaced:' + (o.alloc.unplaced[0] || {}).reason; };
    const r1 = pick(SITE('L1', 'com', 1000), [CAND('a-maru', ['p1'], 2600, 'marunouchi'), CAND('b-shita', ['p2'], 1100, 'shitamachi')]);
    const r2 = pick(SITE('L1', 'com', 1000), [CAND('a-maru', ['p1'], 1900, 'marunouchi'), CAND('b-shita', ['p2'], 1000, 'shitamachi')]);
    const r3 = pick(SITE('L1', 'com', 1000), [CAND('a', ['p1'], 4500, 'marunouchi')]), r4 = pick(SITE('L1', 'com', 1000), [CAND('a', ['p1'], 3900, 'marunouchi')]);
    const r5 = pick(SITE('L1', 'ind', 1000), [CAND('a', ['p1'], 1000, 'marunouchi')]), r6 = pick(SITE('L1', 'com', 1000), [CAND('b', ['p2'], 1000, 'ginza'), CAND('a', ['p1'], 1000, 'ginza')]);
    const o7 = R.run(SNAP(1, [SITE('L1', 'res', 1000), SITE('L2', 'res', 1000), SITE('L3', 'res', 1000)]), [CAND('a', ['p1'], 1000, 'tama'), CAND('b', ['p2'], 1000, 'tama')], null, {});
    const r8 = pick(SITE('L1', 'com', 1000), [CAND('a', ['p1'], 1000, 'ginza', { frontage: 0 })]), r9 = pick(SITE('L1', 'com', 1000), [CAND('a', ['p1'], 1000, 'ginza', { frontage: 100, depth: 10 })]);
    ok('A04', '優先帯 1/2–2倍が地区順位より先・帯の中では地区順位・絶対範囲 1/4–4倍・用途不適合・候補不足・道路なし/形の制約・同点は候補ID順',
      r1 === 'b-shita' && r2 === 'a-maru' && r3 === 'unplaced:area-out-of-tolerance' && r4 === 'a' && r5 === 'unplaced:no-zone-candidate' && r6 === 'a' && o7.alloc.unplaced.length === 1 && o7.alloc.unplaced[0].reason === 'pool-exhausted' && r8 === 'unplaced:no-road-or-shape' && r9 === 'unplaced:no-road-or-shape',
      { bandOverRank: r1, rankInsideBand: r2, ratio45: r3, ratio39: r4, zone: r5, tieBreak: r6, shortage: o7.alloc.unplaced.map(u => u.reason), noRoad: r8, aspect10: r9, rule: '1 制約（用途・道路・形・予約）→ 2 優先帯 → 3 地区順位 → 4 |ln 面積比| → 5 容積・形・間口 → 6 候補ID' }); }
  /* A05 */
  { const cs = [CAND('set:p1+p2', ['p1', 'p2'], 2000, 'tama'), CAND('p1', ['p1'], 1000, 'tama'), CAND('p2', ['p2'], 1000, 'tama'), CAND('p3', ['p3'], 1000, 'tama')];
    const o1 = R.run(SNAP(1, [SITE('La', 'res', 2000), SITE('Lb', 'res', 1000), SITE('Lc', 'res', 1000)]), cs, null, {}), o2 = R.run(SNAP(1, [SITE('La', 'res', 1000), SITE('Lb', 'res', 2000), SITE('Lc', 'res', 1000)]), cs, null, {});
    const three = R.run(SNAP(1, [SITE('La', 'res', 3000)]), [CAND('set:p1+p2+p3', ['p1', 'p2', 'p3'], 3000, 'tama'), CAND('p1', ['p1'], 1000, 'tama')], null, {});
    const realOut = seq(real, cands).out;
    ok('A05', 'セット候補と単独候補が同じ区画を同時に使わない（物理区画で予約）・3区画以上のセットも扱える・実データでも二重使用なし', !usedTwice(o1).length && !usedTwice(o2).length && !usedTwice(realOut).length && three.alloc.placements[0] && three.alloc.placements[0].parcels.length === 3,
      { setFirst: o1.alloc.placements.map(p => p.key + '@' + p.cand).concat(o1.alloc.unplaced.map(u => u.key + ':' + u.reason)), singleFirst: o2.alloc.placements.map(p => p.key + '@' + p.cand).concat(o2.alloc.unplaced.map(u => u.key + ':' + u.reason)), threeParcelSet: three.alloc.placements.map(p => p.parcels.join('+')), realDuplicates: usedTwice(realOut), note: '道路・水面・施設との衝突なし（候補が更地の区画だけか）はブラウザ側 A05b で確認' }); }
  /* A06 merges: confirmed (B2) and inferred, transitive, a merged member that was never placed */
  { const sa = SITE('La', 'res', 1000), sb = SITE('Lb', 'res', 1000), sc = SITE('Lc', 'res', 1000), sd = SITE('Ld', 'res', 1000);
    const cs = [CAND('ca', ['pa'], 1000, 'tama'), CAND('cb', ['pb'], 1000, 'tama'), CAND('cc', ['pc'], 1000, 'tama')]; /* no candidate for Ld: it stays unplaced */
    const w1 = SNAP(1, [], [PROJ(1, sa), PROJ(2, sb), PROJ(3, sc), PROJ(4, sd)]);
    const w2 = SNAP(2, [], [PROJ(1, Object.assign({}, sa, { area: 2000 }), 'land', 'P', { merged: 1, land: 20 }), PROJ(3, sc), PROJ(4, sd)]); /* b -> a */
    const w3 = SNAP(3, [], [PROJ(3, Object.assign({}, sc, { area: 3000 }), 'land', 'P', { merged: 2, land: 30 }), PROJ(4, sd)]); /* a(+b) -> c */
    const w4 = SNAP(4, [], [PROJ(3, Object.assign({}, sc, { area: 4000 }), 'land', 'P', { merged: 3, land: 40 })]); /* unplaced d -> c */
    const conf = { 2: [{ key: 'site:Lb', what: 'merged', confidence: 'confirmed', into: 'site:La' }], 3: [{ key: 'site:La', what: 'merged', confidence: 'confirmed', into: 'site:Lc' }], 4: [{ key: 'site:Ld', what: 'merged', confidence: 'confirmed', into: 'site:Lc' }] };
    const { all } = seq([w1, w2, w3, w4], cs, null, conf), o3 = all[2], o4 = all[3], pc3 = o3.alloc.placements.find(p => p.key === 'site:Lc'), pc4 = o4.alloc.placements.find(p => p.key === 'site:Lc'), land4 = o4.land.sites.find(x => x.siteId === 'site:Lc');
    const grp = p => p && p.parcels.concat(...(p.group || []).map(g => g.parcels)).sort().join('+');
    ok('A06', '統合：確定イベントで統合先のグループに入る・再統合（統合済みの土地をさらに統合）も推移的にまとまる・未配置の土地の統合は区画を作らない・経済の面積はそのまま・区画の二重計上なし',
      grp(pc3) === 'pa+pb+pc' && grp(pc4) === 'pa+pb+pc' && land4 && land4.area === 4000 && !usedTwice(o4).length && o4.alloc.held.filter(h => h.state === 'merged').every(h => h.root === 'site:Lc'),
      { afterTwoMerges: grp(pc3), afterUnplacedMerge: grp(pc4), econArea: land4 && land4.area, roots: o4.alloc.held.map(h => h.key + '→' + h.root + ':' + h.state), unplacedBefore: all[0].alloc.unplaced.map(u => u.key + ':' + u.reason), note: '隣接/非隣接の描き分け（隣接は1区画、非隣接はグループ、道路・川をまたぐ多角形を作らない）は地図側 A06b' }); }
  /* A07 unknown vanish -> quarantine, never auto-released; reappearance restores the same parcels */
  { const sa = SITE('La', 'res', 1000), cs = [CAND('ca', ['pa'], 1000, 'tama')];
    const snaps = [SNAP(1, [], [PROJ(1, sa)])]; for (let w = 2; w <= 300; w++) snaps.push(SNAP(w, w === 300 ? [] : [SITE('Lz' + w, 'res', 1000)], [])); /* a new site competes for the parcel every week */
    const { all, table } = seq(snaps, cs), held = all[all.length - 1].alloc.held.find(h => h.key === 'site:La'), stolen = all.some(o => o.alloc.placements.some(p => p.key !== 'site:La' && p.parcels.includes('pa')));
    const back = R.run(SNAP(301, [], [PROJ(1, sa)]), cs, table, { prevSnap: snaps[snaps.length - 1] }), pb = back.alloc.placements.find(p => p.key === 'site:La');
    ok('A07', '理由不明の消失は隔離（理由・最終確認週・経済ID・区画を保持）・300週たっても自動で解放しない・再出現で同じ区画に戻る', held && held.state === 'quarantine' && held.quarantine && held.quarantine.lastConfirmedWeek === 1 && held.quarantine.econId === 'dev:1' && !stolen && pb && pb.cand === 'ca' && back.alloc.table.history.some(h => h.key === 'site:La' && h.cause === 'reappeared'),
      { held: held && { state: held.state, quarantine: held.quarantine }, competitorTookIt: stolen, reappeared: pb && pb.cand }); }
  /* A08 confirmed vs inferred: release only on a confirmed event that matches the state; a building is never demolished without a basis */
  { const cs = [CAND('c1', ['q1'], 1000, 'tama'), CAND('c2', ['q2'], 1000, 'tama'), CAND('c3', ['q3'], 1000, 'tama'), CAND('c4', ['q4'], 1000, 'tama'), CAND('c5', ['q5'], 1000, 'tama'), CAND('c6', ['q6'], 1000, 'tama')];
    const s = i => SITE('L' + i, 'res', 1000), w1 = SNAP(1, [], [PROJ(1, s(1), 'land'), PROJ(2, s(2), 'build', 'C9', { how: 'hold', cost: 10, spent: 2, done: 50, kind: 'resi', gfa: 2000 }), PROJ(3, s(3), 'land'), PROJ(4, s(4), 'land'), PROJ(5, s(5), 'build', 'P', { how: 'sell', cost: 10, spent: 9, done: 2, kind: 'resi', gfa: 2000 }), PROJ(6, s(6), 'build', 'C9', { how: 'hold', cost: 10, spent: 2, done: 50, kind: 'resi', gfa: 2000 })], [], [{ id: 'C9', n: 'X' }]);
    const w2 = SNAP(2, [], [], [], []); /* everything is gone and C9 no longer exists */
    const conf = { 2: [{ key: 'site:L1', what: 'fraud', confidence: 'confirmed' }, { key: 'site:L2', what: 'company-gone', confidence: 'confirmed', st: 'build' }, { key: 'site:L3', what: 'company-gone', confidence: 'confirmed', st: 'land' }, { key: 'site:L5', what: 'completed-sold', confidence: 'confirmed' }] };
    const { out } = seq([w1, w2], cs, null, conf), st = k => (out.alloc.held.find(h => h.key === k) || {}).state, q = k => ((out.alloc.held.find(h => h.key === k) || {}).quarantine || {}).reason;
    const sold = out.land.sites.find(x => x.siteId === 'site:L5'); const gone2 = out.land.sites.find(x => x.siteId === 'site:L2');
    ok('A08', '確定した詐欺・用地段階の会社消滅は解放、着工後の会社消滅は建物を壊さず隔離、竣工売却は建物を残す（所有者なし）、推定だけの消失は隔離',
      st('site:L1') === 'release' && st('site:L2') === 'quarantine' && q('site:L2') === 'company-gone-building-stands' && st('site:L3') === 'release' && st('site:L4') === 'quarantine' && st('site:L5') === 'retain' && sold && sold.phase === 'sold' && sold.owner === null && gone2 && gone2.phase === 'halt' && gone2.owner === null && gone2.standing === true && gone2.progress > 0 && st('site:L6') === 'quarantine' && /inferred/.test(q('site:L6') || ''),
      { states: ['L1', 'L2', 'L3', 'L4', 'L5', 'L6'].map(k => k + ':' + st('site:' + k) + (q('site:' + k) ? '(' + q('site:' + k) + ')' : '')), soldDrawn: sold && { phase: sold.phase, owner: sold.owner }, goneBuildingDrawn: gone2 && { phase: gone2.phase, owner: gone2.owner, progress: gone2.progress, cause: gone2.cause }, note: 'L4 は消えた理由がない（不明）、L6 は会社消滅を推定しただけ（確定イベントなし）' }); }
  /* A01 the original game is unchanged and the target is identified */
  { const repo = path.resolve(ROOT, '../../index.html'), att = process.env.REV85 || '';
    const r = { repoSha: sha(repo), attachedSha: att && fs.existsSync(att) ? sha(att) : null, bridgeManifest: fs.existsSync(GAME + '.manifest.json') ? JSON.parse(fs.readFileSync(GAME + '.manifest.json', 'utf8')) : null };
    let gitClean = null; try { gitClean = require('child_process').execSync('git status --porcelain -- ' + JSON.stringify(repo), { cwd: ROOT }).toString().trim() === ''; } catch (e) { gitClean = null; }
    ok('A01', '原本（リポジトリの rev85 index.html・添付 rev85）は変更なし、対象版を特定（作業版＝添付 rev85 31de292d…、参照版＝リポジトリ版 6d7cb406…）', r.repoSha.startsWith('6d7cb406') && (!att || (r.attachedSha || '').startsWith('31de292d')) && gitClean === true && r.bridgeManifest && r.bridgeManifest.gameSha256.startsWith('31de292d'),
      Object.assign(r, { gitClean, bridgeManifest: r.bridgeManifest && { gameSha256: r.bridgeManifest.gameSha256, outSha256: r.bridgeManifest.outSha256, mapSha256: r.bridgeManifest.mapSha256 } })); }
}


/* ================= accept: B1 (map -> game) and B2 (events) inside the map iframe ================= */
async function acceptTests(browser, runs) {
  const g = await openGame(browser), p = g.p;
  await p.evaluate(() => window.__qa.setup(12345, 500));
  const { f, r: r0 } = await openMap(p);
  const H = () => p.evaluate(() => window.__qa.hash()), E = () => p.evaluate(() => window.__qa.econ());
  const tapParcel = async siteKey => { const pid = await f.evaluate(k => { const x = CityMap.getSiteParcels().find(q => q.land && q.land.siteId === k); return x && x.parcelId; }, siteKey); if (!pid) return null; await f.evaluate(pid => CityMap.focus(pid), pid);
    /* Phase 7e: also wait (up to 20 s) until the map reports this parcel as selected with its panel open, before the usual 900 ms (7e-fast-1: the second
       tap of B101 bought nothing under load, so B101 and B104 failed, as in 7b-fast-2; the panel could still belong to the previous parcel). Same focus,
       same clicks, same assertions; a selection that never arrives continues as before. */
    await f.waitForFunction(pid => { const s = CityMap.selected, pn = document.getElementById('panel'); return !!s && s.parcelId === pid && !!pn && !pn.hidden; }, pid, { timeout: 20000 }).catch(() => null);
    await W(900); return pid; };
  /* Phase 6B: wait until the panel button is visible before the click (under parallel load the panel can still be opening after
     the focus; fast-1 timed out here once while the same step passed alone). Same button, same click, same assertions. */
  /* Phase 7b: no immediate "is the button there" exit before the wait either. Under load the panel can still show the PREVIOUS parcel
     900 ms after the focus (7b-fast-2: the second tap of B101 found Ltyo0's panel, already bought and without land.buy, so the
     purchase of Ltyo1 was skipped and B101/B104 failed; the same build passed in 7a-fast-1 and 7b-fast-1). Now the button is waited
     for (same 20 s limit); a button that never appears still returns false. Same button, same click, same assertions. */
  const openFnBtn = async fn => { const sel = '#panel [data-fn="' + fn + '"]'; const b = await f.waitForSelector(sel, { state: 'visible', timeout: 20000 }).catch(() => null); if (!b) return false; await b.click(); await W(350); return true; };
  const fsClose = async () => { await f.evaluate(() => { const c = document.getElementById('fs-close'); if (c && !document.getElementById('fs').hidden) c.click(); }); await W(200); };
  const settle = async () => { await f.evaluate(() => window.__b5.pending); await p.evaluate(() => window.__qa.cm()); };
  const shot = async n => { await p.screenshot({ path: path.join(OUT, n + '.png') }); };
  extra.mapInit = r0;
  /* A05b: every candidate parcel is a vacant lot on the map (no road / water / facility), with road frontage.
     Phase 5E.1 (Owner OD5E-02 / OD5E-03 / OD5E-06): the Tokyo baseline is tier 1 = 60, tier 2 = 25, tier 3 = 47, 132 in all. No unknown tier, no duplicate ID,
     no parcel shared by two candidates (none is allowed by the spec, so any overlap fails; the allocator's block() would refuse a double allocation anyway).
     The r02 exception (OD5E-03) is about its size only: it gets the same lot / frontage / overlap checks as every other candidate. */
  { const r = await f.evaluate(() => { const c = CityMap.getDevCandidates(), bad = [], types = {}, owner = new Map(), overlap = [];
      for (const x of c) for (const q of x.parcels) { if (owner.has(q) && owner.get(q) !== x.id) overlap.push(q + ':' + owner.get(q) + '/' + x.id); owner.set(q, x.id);
        const g = CityMap.getParcel(q); if (!g || g.retired || g.parcelId !== q) bad.push(q + ':not-a-lot'); else { if (/road|water|river|rail/i.test(g.type || '')) bad.push(q + ':' + g.type); if (g.facilityId) bad.push(q + ':facility'); if (g.landOwner || g.buildingOwner) bad.push(q + ':owned'); types[g.vacant ? 'vacant' : g.type] = (types[g.vacant ? 'vacant' : g.type] || 0) + 1; } }
      const ids = c.map(x => x.id), r02 = c.find(x => /(^|\.)r02$/.test(x.id));
      return { n: c.length, tier1: c.filter(x => !x.tier).length, tier2: c.filter(x => x.tier === 2).length, tier3: c.filter(x => x.tier === 3).length, unknownTier: c.filter(x => x.tier != null && ![2, 3].includes(x.tier)).map(x => x.id + ':' + x.tier),
        dupIds: ids.filter((x, i) => ids.indexOf(x) !== i), overlap, parcels: new Set(c.flatMap(x => x.parcels)).size, bad, types, noFront: c.filter(x => !(x.frontage > 0)).map(x => x.id), ids: ids.slice().sort(),
        r02: r02 ? { id: r02.id, area: r02.area, frontage: r02.frontage, depth: r02.depth, parcels: r02.parcels } : null }; });
    const fx = JSON.parse(fs.readFileSync(path.join(ROOT, 'fixtures/map/tokyo-candidates.json'), 'utf8')).candidates; r.sameIdsAsFixture = JSON.stringify(r.ids) === JSON.stringify(fx.map(x => x.id).sort()); delete r.ids;
    /* overlaps the spec allows (instruction §4: "仕様上許容される重複があれば根拠を明記"): the Phase 5 / 5C design offers ALTERNATIVE groupings of the same lots —
       tier 1 "set" (two lots as one) beside the single lots, tier 2 "chain" windows of 3–8 adjacent lots. Allowed only when both are in the same tier, both are in the
       Phase 5C/5D baseline (38c63a8, byte-identical, protected by OD5E-02) and one of them is a set/chain. Any other overlap (across tiers, with tier 3, new) fails. */
    let base = null; try { base = new Map(JSON.parse(require('child_process').execSync('git show 38c63a8:raider-game/prototypes/tokyo-city/fixtures/map/tokyo-candidates.json', { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })).candidates.map(c => [c.id, JSON.stringify(c)])); } catch (e) { base = null; }
    const byId = new Map(fx.map(c => [c.id, c])), alt = c => c && (c.kind === 'set' || c.kind === 'chain');
    r.overlapClass = r.overlap.map(o => { const [, pair] = o.split(/:(.+)/); const [a, b] = pair.split('/'), A = byId.get(a), B = byId.get(b);
      const ok = !!base && !!A && !!B && (A.tier || 1) === (B.tier || 1) && (A.tier || 1) !== 3 && base.get(a) === JSON.stringify(A) && base.get(b) === JSON.stringify(B) && (alt(A) || alt(B));
      return { overlap: o, allowed: ok, why: ok ? 'alternative grouping of the same lots (tier ' + (A.tier || 1) + ' ' + A.kind + '/' + B.kind + ', 5C/5D baseline)' : 'NOT ALLOWED' }; });
    r.overlapNotAllowed = r.overlapClass.filter(x => !x.allowed).map(x => x.overlap); r.overlapAllowed = r.overlapClass.length - r.overlapNotAllowed.length; r.baselineRead = !!base;
    /* double allocation never happens: (1) the real rev85 snapshots allocated with the 132 candidates, every snapshot; (2) two overlapping chains that both fit */
    const dbl = []; let snaps = 0; const FIX = path.join(ROOT, 'fixtures/rev85/real');
    for (const fn of fs.readdirSync(FIX).filter(f => /^t\d.*\.json$/.test(f))) { const j = JSON.parse(fs.readFileSync(path.join(FIX, fn), 'utf8')); let t = null;
      for (const snap of j.snapshots || [j]) { const o = R.run(snap, fx, t, {}); if (!o.ok) continue; t = o.alloc.table; snaps++; const u = new Map(); for (const q of o.alloc.placements) if (q.state !== 'release' && q.state !== 'merged') for (const x of q.parcels) { if (u.has(x)) dbl.push(fn + '@w' + snap.week + ':' + x + ' ' + u.get(x) + '/' + q.key); u.set(x, q.key); } } }
    const chA = fx.find(c => c.id === 'chain:tokyo.tama.p0434+tokyo.tama.p0435+tokyo.tama.p0436'), chB = fx.find(c => c.id === 'chain:tokyo.tama.p0435+tokyo.tama.p0436+tokyo.tama.p0437');
    let syn = null; if (chA && chB) { const site = (id, area) => ({ id, city: 'tyo', k: 0, n: id, zone: 'res', area, far: 4 }); const own = { role: 'player', id: 'P' };
      const sn = { schema: 'rev85ro/1', week: 10, seed: 1, cos: [], props: [], sites: [], devp: [{ id: 1, own: 'P', st: 'land', site: site('LsynA', chA.area), ready: 0 }, { id: 2, own: 'P', st: 'land', site: site('LsynB', chB.area), ready: 0 }] };
      const o = R.run(sn, [chA, chB], null, {}); const used = o.ok ? o.alloc.placements.flatMap(q => q.parcels) : null;
      syn = { ok: o.ok, error: o.error || null, placed: o.ok ? o.alloc.placements.map(q => q.key + '@' + q.cand) : null, unplaced: o.ok ? o.alloc.unplaced.map(u => u.key + ':' + u.reason) : null, parcelTwice: used ? used.filter((x, i) => used.indexOf(x) !== i) : null }; }
    r.doubleAllocation = { realSnapshots: snaps, duplicates: dbl, synthetic: syn };
    ok('A05b', '候補の区画はすべて地図上の敷地（道路・水面・線路ではない）で、施設・所有者のある建物ではなく、道路に面している。東京の基準 第1層 60・第2層 25・第3層 47・計 132（OD5E-02）、未知の層 0、候補 ID の重複 0。候補間の区画の重複は、仕様上の別案（第 1 層の set・第 2 層の chain が同じ敷地を別のまとまりで示すもの、同じ層・5C/5D 基準のまま）だけを根拠つきで認め、それ以外は 0。二重割当は 0（実データの全スナップショットと、重なる 2 つの連結が両方入る合成の場合）。地図の候補と固定の候補一覧の ID が同一。r02 は寸法だけの個別例外（OD5E-03）で、敷地・接道・重複の検査は他と同じ',
      r.n === 132 && r.n === r.tier1 + r.tier2 + r.tier3 && r.tier1 === 60 && r.tier2 === 25 && r.tier3 === 47 && !r.unknownTier.length && !r.dupIds.length && r.baselineRead && !r.overlapNotAllowed.length
        && r.doubleAllocation.realSnapshots > 0 && !r.doubleAllocation.duplicates.length && !!r.doubleAllocation.synthetic && r.doubleAllocation.synthetic.ok && r.doubleAllocation.synthetic.parcelTwice.length === 0 && r.doubleAllocation.synthetic.placed.length === 1 && r.doubleAllocation.synthetic.unplaced.some(u => /pool-exhausted/.test(u)) && r.sameIdsAsFixture && !r.bad.length && !r.noFront.length && !!r.r02, r); }
  /* B101: acquisition through real taps on the map, with and without the title survey */
  let b101;
  { const h0 = await H(); const pid0 = await tapParcel('site:Ltyo0'); const okFn = pid0 && await openFnBtn('land.buy'); await shot('b101-buy-screen');
    if (okFn) { await f.click('#fs [data-a="ldbuy"][data-v="dd"]'); await W(400); await settle(); }
    await fsClose(); const pid1 = await tapParcel('site:Ltyo1'); const okFn1 = !!pid1 && await openFnBtn('land.buy'); if (okFn1) { await f.click('#fs [data-a="ldbuy"][data-v=""]'); await W(400); await settle(); }
    const e = await E(), land0 = await f.evaluate(pid => (CityMap.getParcel(pid) || {}).land, pid0);
    b101 = { taps: [!!pid0, !!pid1], buyFn: [!!okFn, okFn1], devp: e.devp, mapPhase: land0 && land0.phase, owner: land0 && land0.owner, changed: h0 !== await H() };
    ok('B101', '地図のタップで用地取得（権利調査あり／なし）：本編の devbuy と同じ処理で取得され、地図は本編の状態から描き直される（通常UIとの状態一致は B206-EQ1）', e.devp.some(d => d[3] === 'Ltyo0' && d[2] === 'dd') && e.devp.some(d => d[3] === 'Ltyo1' && d[2] === 'land') && land0 && land0.phase === 'dd' && land0.owner === 'ent.player', b101);
    await fsClose(); }
  /* weeks pass from the map (B109 counts them) */
  const weekReq = () => f.evaluate(async () => { const G = window.__b5, x = window.__bridge.request({ kind: 'nextWeek', expectWeek: G.s.week }); await G.pending; return { ok: x.ok, code: x.code, dup: x.duplicate }; });
  { const w0 = (await E()).week; const a = await weekReq(); await p.evaluate(() => window.__qa.cm()); const w1 = (await E()).week; const dbl = await f.evaluate(async () => { const G = window.__b5, i = { kind: 'nextWeek', expectWeek: G.s.week }, x = window.__bridge.request(i), y = window.__bridge.request(i); await G.pending; return [x.ok, y.ok, y.duplicate]; });
    await p.evaluate(() => window.__qa.cm()); const w2 = (await E()).week;
    const stale = await f.evaluate(async () => { const G = window.__b5, x = window.__bridge.request({ kind: 'nextWeek', expectWeek: G.s.week - 1 }); await G.pending; return { ok: x.ok, code: x.code }; }); await p.evaluate(() => window.__qa.cm()); const w3 = (await E()).week;
    ok('B109', '地図の「1週進める」1回で本編の週が1回だけ進む（二重タップは1回、古い週の表示からの要求は拒否）', a.ok && w1 === w0 + 1 && dbl[0] && dbl[2] === true && w2 === w1 + 1 && !stale.ok && stale.code === 'week-mismatch' && w3 === w2, { w0, w1, w2, w3, doubleTap: dbl, stale });
    await weekReq(); await p.evaluate(() => window.__qa.cm()); }
  /* B102: plan / preview / cancel leave the economy unchanged */
  { const h0 = await H(), e0 = await E(); const pid = await tapParcel('site:Ltyo0'); const okFn = pid && await openFnBtn('land.plan');
    let prev = null; if (okFn) { await f.selectOption('#fs select[data-a="plf"]', '0.6'); await W(300); await f.selectOption('#fs select[data-a="plkind"]', { index: 1 }); await W(300); prev = await f.evaluate(() => ({ txt: document.querySelector('#fs .kv') && document.querySelector('#fs .kv').innerText.slice(0, 200), fit: !!document.querySelector('#fs .fit'), opts: [...document.querySelectorAll('#fs select[data-a="plf"] option')].map(o => o.value) })); await shot('b102-plan-preview'); await f.click('#fs [data-a="plcancel"]'); await W(300); }
    const h1 = await H(), e1 = await E();
    ok('B102', '計画・プレビュー・取消で本編の状態は変わらない（容積の選択肢は本編と同じ 90%既定・60・80・100%）', okFn && h0 === h1 && e0.rs === e1.rs && prev && prev.fit && prev.opts.join() === '0.9,0.6,0.8,1', { okFn, sameHash: h0 === h1, rs: [e0.rs, e1.rs], preview: prev }); await fsClose(); }
  /* B104: merge through the map (non-adjacent -> group); fee and cash match the game's devMerge */
  { const e0 = await E(); const pid = await tapParcel('site:Ltyo0'); const okFn = pid && await openFnBtn('land.merge'); await shot('b104-merge-screen');
    let r = null; if (okFn) { const b = await f.$('#fs [data-a="ldmerge"]'); if (b) { await b.click(); await W(400); await settle(); } }
    const e1 = await E(), ev = await p.evaluate(() => { const B = window.__atlasBridge, c = B.cursor(), g = B.events(c.epoch, 0); return g.ok ? g.events.filter(e => e.type === 'merged') : []; });
    const m = ev[ev.length - 1], fee = m && m.fee, dcash = e0.cash - e1.cash;
    const grp = await f.evaluate(() => { const ps = CityMap.getSiteParcels().filter(q => q.land && (q.land.siteId === 'site:Ltyo0' || q.land.phase === 'group')); return ps.map(q => ({ pid: q.parcelId, phase: q.land.phase, group: q.group || (CityMap.getParcel(q.parcelId) || {}).group || null })); });
    r = { merged: m && { devId: m.devId, absorbedId: m.absorbedId, fee, area: m.area }, cashDelta: +dcash.toFixed(6), devp: e1.devp, map: grp };
    ok('B104', '地図から統合：本編 devmerge の条件・手数料（土地代の1%）・資金の動きがそのまま、非隣接の用地は地図でグループ表示（1区画にしない）', okFn && m && Math.abs(dcash - fee) < 1e-9 && e1.devp.length === e0.devp.length - 1 && grp.some(x => x.phase === 'group'), r);
    await fsClose(); }
  /* B103 + B108: refusals change nothing (neither the game nor the map picture) */
  const landSig = () => f.evaluate(() => CE.Rev85RO.stable(window.__b5.view && window.__b5.view.land));
  { const h0 = await H(), l0 = await landSig();
    const rs = await f.evaluate(async () => { const B = window.__bridge, G = window.__b5, out = {};
      out.badId = B.request({ kind: 'devStart', devId: 999, devKind: 'resi', grade: 'std', f: 0.9, how: 'hold' }); await G.pending;
      out.badPlan = B.request({ kind: 'devStart', devId: 1, devKind: 'logi', grade: 'std', f: 0.9, how: 'hold' }); await G.pending; /* a use the zone does not allow */
      out.badF = B.request({ kind: 'devStart', devId: 1, devKind: 'resi', grade: 'std', f: 0.75, how: 'hold' }); await G.pending; /* the mock's old 75% is not a game choice */
      out.qa = B.request({ kind: 'qaFraud', devId: 1 }); await G.pending;
      return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, { ok: v.ok, code: v.code, error: v.error }])); });
    await p.evaluate(() => window.__qa.cm());
    const h1 = await H(), l1 = await landSig();
    ok('B103', '着工の拒否：存在しない案件・用途地域に合わない用途・本編にない容積・QA 操作は本編も地図も変えない（資金不足は B103b）', Object.values(rs).every(x => !x.ok) && h0 === h1, Object.assign({ sameHash: h0 === h1 }, rs));
    ok('B108', '失敗した要求の後、地図の絵（土地スナップショット）は本編と同じまま：地図だけが先に変わることはない', h0 === h1 && l0 === l1, { sameGame: h0 === h1, sameMap: l0 === l1, uiCompare: 'B206-EQ2 で、通常UIの失敗（資金不足の取得）と地図の失敗が同じ状態ハッシュ（act の後処理も同じ）' }); }
  /* B107: double tap, stale revision, stale target, a re-entrant request while the game is inside an action */
  { const e0 = await E();
    const r = await p.evaluate(() => { const B = window.__atlasBridge, out = {}; const site = window.__atlas.S.sites.find(s => s.city === 'tyo' && !window.__atlas.S.devp.some(d => d.site.id === s.id)) || window.__atlas.S.sites.find(s => !window.__atlas.S.devp.some(d => d.site.id === s.id));
      const c = B.cursor(); out.first = B.request({ reqId: 'dbl-1', expect: c, kind: 'devBuy', own: 'P', siteId: site.id, dd: false }); out.second = B.request({ reqId: 'dbl-1', expect: c, kind: 'devBuy', own: 'P', siteId: site.id, dd: false });
      out.staleRev = B.request({ reqId: 'stale-1', expect: c, kind: 'devBuy', own: 'P', siteId: site.id, dd: false });
      out.staleTarget = B.request({ reqId: 'gone-1', expect: B.cursor(), kind: 'devBuy', own: 'P', siteId: site.id, dd: false });
      /* re-entrancy: the game saves inside act's finally; a request made from there must be refused as busy */
      const st = Storage.prototype.setItem; let inner = null; Storage.prototype.setItem = function (k, v) { if (!inner) inner = B.request({ reqId: 'inner-1', expect: B.cursor(), kind: 'step', expectWeek: window.__atlas.S.week }); return st.call(this, k, v); };
      try { out.outer = B.request({ reqId: 'outer-1', expect: B.cursor(), kind: 'devBuy', own: 'P', siteId: 'nope', dd: false }); const s2 = window.__atlas.S.sites.find(s => !window.__atlas.S.devp.some(d => d.site.id === s.id)); if (s2) out.outer2 = B.request({ reqId: 'outer-2', expect: B.cursor(), kind: 'devBuy', own: 'P', siteId: s2.id, dd: false }); } finally { Storage.prototype.setItem = st; }
      out.inner = inner; const pick = x => x && { ok: x.ok, code: x.code, dup: !!x.duplicate };
      return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, pick(v)])); });
    await f.evaluate(() => window.__b5.refresh('test')); await p.evaluate(() => window.__qa.cm()); const e1 = await E();
    ok('B107', '二重タップ（同じ要求ID）は1回だけ実行、古い rev・消えた対象は拒否、本編の処理中に来た要求は busy で拒否（直列化）', r.first.ok && r.second.dup && r.second.ok && r.staleRev.code === 'stale-revision' && !r.staleTarget.ok && r.inner && r.inner.code === 'busy' && e1.devp.length === e0.devp.length + 1 + (r.outer2 && r.outer2.ok ? 1 : 0), Object.assign({ devp: [e0.devp.length, e1.devp.length] }, r)); }
  /* B106: who may act, and whose money moves */
  { const r = await p.evaluate(async () => { const A = window.__atlas, S = A.S, B = window.__atlasBridge, fr = document.getElementById('b5frame').contentWindow, out = {};
      const site = () => S.sites.find(s => !S.devp.some(d => d.site.id === s.id) && s.city !== 'tyo') || S.sites.find(s => !S.devp.some(d => d.site.id === s.id));
      out.U = B.request({ reqId: 'u-1', expect: B.cursor(), kind: 'devBuy', own: 'U', siteId: (site() || {}).id, dd: false });
      const rival = S.cos.find(c => c.ind === 'realty' && c.ctrl !== 'P'); out.rival = B.request({ reqId: 'rv-1', expect: B.cursor(), kind: 'devBuy', own: rival.id, siteId: (site() || {}).id, dd: false });
      const nondev = S.cos.find(c => c.ind !== 'realty'); out.nondev = B.request({ reqId: 'nd-1', expect: B.cursor(), kind: 'devBuy', own: nondev.id, siteId: (site() || {}).id, dd: false });
      /* HARNESS H5: an existing development company is put under direct control just for this request (rev85 recomputes control on the next action) */
      const co = rival; co.ctrl = 'P'; co.ops.mode = 'direct'; const s = S.sites.filter(x => !S.devp.some(d => d.site.id === x.id) && A.sitePrice(x) * 1.01 < co.cash).sort((a, b) => A.sitePrice(a) - A.sitePrice(b))[0];
      if (!s) return { skipped: 'no site the company can afford', coCash: co.cash };
      const pcH = S.player.cash; window.__qa.both({ op: 'tab', v: 'pres', hq: 'inv' }); const settleDelta = S.player.cash - pcH; /* the game's own post-processing after control changed (harness), before measuring */
      const pc0 = S.player.cash, cc0 = co.cash, px = A.sitePrice(s);
      out.company = B.request({ reqId: 'co-1', expect: B.cursor(), kind: 'devBuy', own: co.id, siteId: s.id, dd: false }); await fr.__b5.refresh('test');
      const pd = S.devp.find(d => d.site.id === s.id);
      const pick = x => ({ ok: x.ok, code: x.code, error: x.error });
      return { settleDelta, U: pick(out.U), rival: pick(out.rival), nondev: pick(out.nondev), company: pick(out.company), owner: pd && pd.own, coId: co.id, headOfficeCashDelta: S.player.cash - pc0, companyCashDelta: co.cash - cc0, price: px, actors: B.actors().map(a => a.id + (a.why ? '(×)' : '')) }; });
    ok('B106', '主体の権限と資金の分離：個人口座(U)・他社・開発会社でない会社は拒否、直接経営の開発会社は会社の資金で取得し本社の現金は動かない（会社の支配はハーネス H5）', !r.skipped && !r.U.ok && !r.rival.ok && !r.nondev.ok && r.company.ok && r.owner === r.coId && Math.abs(r.headOfficeCashDelta) < 1e-9 && r.companyCashDelta < 0, r); }
  /* B110: a render failure after a successful request never re-runs the game action */
  { const e0 = await E();
    const r = await f.evaluate(async () => { const G = window.__b5, M = window.CityMap, orig = M.resync; let threw = 0; M.resync = function () { if (!threw) { threw++; throw new Error('render failure (test)'); } return orig.apply(this, arguments); };
      const A = window.parent.__atlas, s = A.S.sites.find(x => x.city === 'tyo' && !A.S.devp.some(d => d.site.id === x.id)) || A.S.sites.find(x => !A.S.devp.some(d => d.site.id === x.id)); if (!s) { M.resync = orig; return { skipped: 'no free site' }; }
      const i = { kind: 'devBuy', siteId: s.id, dd: false }; let x, y, err = null; try { x = window.__bridge.request(i); await G.pending.catch(e => { err = String(e); }); } catch (e) { err = String(e); }
      y = window.__bridge.request(i); await G.pending.catch(() => {}); M.resync = orig; await G.refresh('after-test');
      return { first: x && { ok: x.ok, reqId: x.reqId }, again: y && { ok: y.ok, dup: y.duplicate, reqId: y.reqId }, renderErrors: G.renderErrors.length, threw, err, site: s.id, ran: G.requests.slice(-2).map(q => q.reqId + ':' + q.ok + (q.duplicate ? ':dup' : '')) }; });
    const e1 = await E();
    ok('B110', '成功の後に地図の描画が失敗しても、本編の操作は再実行されない（同じ要求は重複として返る・描画の失敗は記録して例外にしない）', r.first && r.first.ok && !r.err && r.renderErrors === 1 && r.threw === 1 && r.again && r.again.dup && e1.devp.length === e0.devp.length + 1, Object.assign({ devp: [e0.devp.length, e1.devp.length] }, r)); }
  /* B203: replenishment at render vs at the week; reading and redrawing consume no game RNG */
  /* weeks with the game screen NOT on the development page (保有 tab): rev85 then replenishes in the week itself */
  await p.evaluate(() => window.__qa.both({ op: 'tab', v: 'port' }));
  for (let i = 0; i < 30; i++) { await weekReq(); await p.evaluate(() => window.__qa.cm()); }
  await p.evaluate(() => window.__qa.both({ op: 'tab', v: 'pres', hq: 'inv' }));
  { const r = await p.evaluate(async () => { const A = window.__atlas, B = window.__atlasBridge, Q = window.__qa, fr = document.getElementById('b5frame').contentWindow, h0 = Q.hash(), rs0 = A.S.rs;
      let mr = 0; const M0 = Math.random; Math.random = function () { mr++; return M0.apply(this, arguments); };
      try { B.snapshot(); B.preview(1, 'resi', 'std', 0.9); B.actors(); B.events(B.cursor().epoch, 0); await fr.__b5.refresh('rng-test'); } finally { Math.random = M0; }
      const c = B.cursor(), g = B.events(c.epoch, 0), sl = g.ok ? g.events.filter(e => e.type === 'site-listed') : [];
      return { sameHash: Q.hash() === h0, sameRs: A.S.rs === rs0, mathRandomInParent: mr, listed: sl.reduce((m, e) => (m[e.ctx] = (m[e.ctx] || 0) + 1, m), {}) }; });
    ok('B203', '用地の補充は「画面描画（render）」と「週（step）」を区別して記録、読み取り・プレビュー・地図の描き直しは本編の乱数（S.rs）も状態も変えない', r.sameHash && r.sameRs && r.listed.render > 0 && r.listed.step > 0, Object.assign(r, { note: 'rev85 は開発画面（devBox）を描くたびに sitesEnsure を呼ぶ：初回は画面を開いたときに補充される（本編の既存挙動・変えていない）' })); }
  /* B202 + B205: event order, duplicates, reverse, gaps; full resync equals the incremental result */
  { const r = await f.evaluate(async () => { const G = window.__b5, H = G.host, c = H.cursor(), all = H.events(c.epoch, 0).events, out = {};
      out.n = all.length; out.revOk = all.every((e, i) => i === 0 || e.rev === all[i - 1].rev + 1); const byW = {}; for (const e of all) byW[e.week] = (byW[e.week] || 0) + 1; out.maxSameWeek = Math.max(...Object.values(byW));
      const sig = () => CE.Rev85RO.stable(G.view.alloc.placements.map(p => [p.key, p.cand, p.state]).concat(G.view.alloc.held.map(h => [h.key, h.state])));
      const s0 = sig(), log0 = G.log.length; await G.refresh('dup'); out.dupNoNewLog = G.log.length === log0 && sig() === s0;
      out.future = H.events(c.epoch, c.rev + 5); out.oldEpoch = H.events(c.epoch - 1, 0); out.ahead = H.events(c.epoch, c.rev);
      /* FIX-01: gaps are detected by the game-side coordinator (window.__atlasMap), which the map only reads. QA-only qaCursor makes it believe it last saw another cursor. */
      const AM = window.parent.__atlasMap, cc = AM.info().cursor;
      AM.qaCursor({ epoch: cc.epoch, rev: cc.rev + 50, gen: cc.gen }); const rr = await G.refresh('reverse'); out.reverseGap = rr.gap; out.reverseSame = sig() === s0;
      AM.qaCursor({ epoch: -1, rev: 0, gen: 0 }); const rg = await G.refresh('gap'); out.gap = rg.gap; out.resyncSame = sig() === s0; out.resyncs = G.resyncs.map(x => x.gap);
      out.verify = AM.verify(); out.coordGaps = AM.info().stats.gaps.slice(-3).map(x => x.gap);
      out.future = { ok: out.future.ok, n: out.future.events && out.future.events.length, gap: out.future.gap }; out.oldEpoch = { ok: out.oldEpoch.ok, gap: out.oldEpoch.gap }; out.ahead = { ok: out.ahead.ok, n: out.ahead.events && out.ahead.events.length };
      return out; });
    ok('B202', 'イベントの rev は欠番なく単調増加、同じ週に複数のイベント、再読込で重複しない、古い世代・先の rev は空または欠落として返る', r.revOk && r.maxSameWeek > 1 && r.dupNoNewLog && r.oldEpoch.ok === false && r.oldEpoch.gap === 'epoch' && r.ahead.n === 0, r);
    ok('B205', '欠落（世代違い）・逆行を検出したら B0 と同じ全体再同期を行い、差分で積み上げた結果と同じ配置になる', r.gap === 'epoch' && r.resyncSame && r.reverseGap === 'reverse' && r.reverseSame && r.verify.ok && r.verify.same, { gap: r.gap, reverse: r.reverseGap, sameAfterResync: r.resyncSame, resyncs: r.resyncs, verify: r.verify, coordGaps: r.coordGaps, where: 'ゲーム側コーディネータ（地図は読むだけ）', truncation: 'ログの上限（4,000件）を超えた場合の truncated は C01 の長期実行で確認' }); }
  /* C02: a site in a city without a map — the economy action is not lost, it is listed as unplaced */
  { const r = await p.evaluate(async () => { const A = window.__atlas, B = window.__atlasBridge, fr = document.getElementById('b5frame').contentWindow, s = A.S.sites.find(x => !window.__Rev85RO.GAME_TO_MAP[x.city] && !A.S.devp.some(d => d.site.id === x.id)); /* Phase 6A: a city that still has no map (New York has one now) */
      const x = B.request({ reqId: 'far-1', expect: B.cursor(), kind: 'devBuy', own: 'P', siteId: s.id, dd: true }); await fr.__b5.refresh('c02');
      const v = fr.__b5.view, u = v.alloc.unplaced.find(q => q.key === 'site:' + s.id), cities = B.snapshot().cities;
      return { site: s.id, city: s.city, ok: x.ok, inGame: A.S.devp.some(d => d.site.id === s.id), unplaced: u && u.reason, cities: cities.length, cityIds: cities.map(c => c.id), inboxLine: fr.__bridge.snapshot().inbox.slice(-1)[0] }; });
    ok('C02', '地図未制作の都市（26都市中14）でも経済操作は本編で成立し、地図では理由つきの未配置として一覧に残る', r.ok && r.inGame && r.unplaced === 'city-not-built' && r.cities === 26 && r.cityIds.filter(c => R.GAME_TO_MAP[c]).length === 12 && !R.GAME_TO_MAP[r.city], /* Phase 7d: tyo, nyc, hkg, lon, chi, bue, syd, osa, spk have a map */ Object.assign(r, { built: r.cityIds.filter(c => R.GAME_TO_MAP[c]), unbuilt: r.cityIds.filter(c => !R.GAME_TO_MAP[c]).length })); }
  await shot('accept-end');
  /* B103b: not enough money, naturally (a new game with 30 億 — also a new epoch: the map must resync, never mix games) */
  { const s0 = await p.evaluate(() => window.__qa.setup(12345, 30));
    const r = await f.evaluate(async () => { const G = window.__b5, B = window.__bridge, out = {}; const first = await G.refresh('after-load'); const gs = window.parent.__atlasMap.info().stats.gaps; out.loadGap = first.gap || (gs[gs.length - 1] || {}).gap; /* a new game object: the coordinator starts afresh ('first'), never reusing the previous game's table */
      out.buy = B.request({ kind: 'devBuy', siteId: 'Ltyo0', dd: false }); await G.pending; return { loadGap: out.loadGap, buy: { ok: out.buy.ok, code: out.buy.code }, week: G.s.week, placed: G.view.alloc.placements.map(q => q.key) }; });
    const e0 = await E(), h0 = await H();
    const st = await f.evaluate(async () => { const G = window.__b5, x = window.__bridge.request({ kind: 'devStart', devId: 1, devKind: 'resi', grade: 'std', f: 0.9, how: 'hold' }); await G.pending; return { ok: x.ok, code: x.code, error: x.error }; });
    await p.evaluate(() => window.__qa.cm()); const e1 = await E(), h1 = await H(), parts = await p.evaluate(() => window.__qa.parts());
    ok('B103b', '資金不足の着工は本編の文言で拒否され、案件・現金・乱数・週は変わらない（新しいゲームの読み込みでは地図が全体再同期）', (r.loadGap === 'epoch' || r.loadGap === 'first') && r.buy.ok && !st.ok && /資金/.test(st.error || '') && JSON.stringify(e0) === JSON.stringify(e1),
      { load: r, start: st, sameEcon: JSON.stringify(e0) === JSON.stringify(e1), sameHash: h0 === h1, note: h0 === h1 ? '' : '本編の act の後処理（帳簿の確認値など）が通常UIと同じく動く。通常UIとの一致は B206-EQ2 の失敗手順で確認' }); }
  /* B201 / B204 from the equivalence runs (map path): the confirmed event chain, natural rivals vs harness */
  if (runs && runs.EQ1 && runs.EQ2) {
    const ev1 = runs.EQ1.m.end.ev, ev2 = runs.EQ2.m.end.ev, chain = (ev, id) => [...new Set(ev.filter(e => e.devId === id && e.own === 'P' || (e.propId === 'D' + id)).map(e => e.type))];
    const c1 = chain(ev1, 1), c3 = chain(ev1, 3), c2 = chain(ev2, 1);
    ok('B201', '確定イベントの流れ：取得→権利調査完了→統合→着工→工事→竣工保有→売却（EQ1）、着工→資金不足で中断→再開（EQ2）、竣工時売却（EQ1 案件3）', !runs.EQ1.m.end.evGaps.length && !runs.EQ2.m.end.evGaps.length && ['acquired', 'dd-done', 'merged', 'started', 'progress', 'completed-hold', 'prop-sold'].every(t => c1.includes(t)) && ['halted', 'resumed'].every(t => c2.includes(t)) && (c3.includes('completed-sold') || c3.includes('fraud')),
      { eq1_project1: c1, eq1_project3: c3, eq2_project1: c2 });
    const rivals = ev1.filter(e => e.own && e.own !== 'P'), tyo = rivals.filter(e => e.city === 'tyo' || (e.siteId && /^Ltyo/.test(e.siteId)));
    const kinds = [...new Set(rivals.map(e => e.type))], gone = ev1.concat(ev2).filter(e => e.type === 'company-gone');
    T('B204', '複数案件・他社・統合・会社消滅：自然発生とハーネスを分けて記録', tyo.length ? '成功' : '未確認', { naturalRivalEvents: rivals.length, naturalRivalTokyo: tyo.length, rivalKinds: kinds, ownProjects: [...new Set(ev1.filter(e => e.own === 'P' && e.devId).map(e => e.devId))], merge: ev1.filter(e => e.type === 'merged').length, companyGoneNatural: gone.length, companyGoneNote: gone.length ? '' : '会社消滅は今回の実行では自然に起きていない（未確認）。消えたときの区画の扱いは A08（確定／推定・用地段階／着工後）で確認', harness: ['H1 新規ゲーム', 'H2 投資部', 'H3 ダイアログを閉じる', 'H4 同じ画面', 'H5 会社の支配（B106 のみ）', 'H6 画面にないボタンの挿入（EQ3・未使用）'] });
  } else { T('B201', '確定イベントの流れ', '未実施', 'equiv の結果がない'); T('B204', '複数案件・他社・統合・会社消滅', '未実施', 'equiv の結果がない'); }
  extra.acceptErrors = g.errs.slice(0, 10);
  ok('B1-ERR', '受け入れ試験中に本編・地図のページエラーなし', !g.errs.length, g.errs.slice(0, 5));
  await g.ctx.close();
}


/* ================= capacity: C01 (5 seeds x 52/156/520 weeks) and C03 (drawing load) ================= */
const PAR = require('./qa-par.js'), LAUNCH = () => require('playwright').chromium.launch(); /* Phase 5F: the launch of this suite (no extra flags) */
async function capacityTests(browser) {
  const SEEDS = (process.env.SEEDS || '12345,2468,777,31337,9001').split(',').map(Number), WEEKS = +(process.env.WEEKS || 520), CHK = [52, 156, 520].filter(w => w <= WEEKS);
  const all = {}; let perfDone = false;
  /* Phase 5F: the seeds are independent pages (tests/qa-par.js): QA_JOBS=1 = the Fix2 order on this browser; QA_JOBS=N = N at a time, each on its own browser process.
     C03 is still measured on the FIRST seed (in SEEDS order) that ended without an error: a seed waits for the earlier seeds before it decides. */
  await PAR.each(SEEDS, async (seed, _i, br, before) => {
    const g = await openGame(br), p = g.p; await p.evaluate(s => window.__qa.setup(s, 300), seed);
    await p.evaluate(() => window.__qa.both({ op: 'tab', v: 'port' })); /* the game screen is not on the development page: replenishment happens in the week */
    const { f } = await openMap(p); const rows = []; const t0 = Date.now();
    await f.evaluate(() => { window.__cap = { anchors: {}, changes: [], refreshMs: [], botLog: [] }; });
    for (let w = 0; w < WEEKS;) {
      const n = Math.min(52, WEEKS - w);
      const r = await f.evaluate(async n => { const G = window.__b5, B = window.__bridge, P = window.parent, C = window.__cap, A = P.__atlas;
        for (let i = 0; i < n; i++) {
          /* a simple head-office player (through the same map adapter): every 13 weeks buy the cheapest Tokyo site it can afford with the survey, start any surveyed land */
          if (G.s.week % 13 === 0) { const S = A.S, free = S.sites.filter(s => s.city === 'tyo').sort((a, b) => P.__atlas.sitePrice(a) - P.__atlas.sitePrice(b))[0];
            if (free && P.__atlas.sitePrice(free) * 1.3 < S.player.cash) { const x = B.request({ kind: 'devBuy', siteId: free.id, dd: true }); await G.pending; P.__qa.cm(); C.botLog.push('buy:' + free.id + ':' + x.ok); }
            for (const d of S.devp.filter(d => d.own === 'P' && d.st === 'land')) { const kind = d.site.zone === 'com' ? 'office' : d.site.zone === 'ind' ? 'logi' : 'resi'; const x = B.request({ kind: 'devStart', devId: d.id, devKind: kind, grade: 'std', f: 0.9, how: 'sell' }); await G.pending; P.__qa.cm(); C.botLog.push('start:' + d.id + ':' + x.ok); } }
          const t = performance.now(); const x = B.request({ kind: 'nextWeek', expectWeek: G.s.week }); await G.pending; C.refreshMs.push(performance.now() - t); P.__qa.cm();
          if (!x.ok) return { error: 'week ' + G.s.week + ': ' + (x.code || x.error) };
          const v = G.view; if (!v || !v.ok) return { error: 'view: ' + G.error };
          for (const q of v.alloc.placements) { const prev = C.anchors[q.key]; if (prev && prev !== q.cand) C.changes.push({ w: G.s.week, key: q.key, from: prev, to: q.cand }); C.anchors[q.key] = q.cand; }
          for (const [k, e] of Object.entries(v.alloc.table.entries)) if (e.state === 'release') delete C.anchors[k]; /* a released key may be placed afresh later */
        }
        return { week: G.s.week }; }, n);
      if (r.error) { rows.push({ error: r.error }); break; }
      w += n;
      if (CHK.includes(w)) rows.push(await f.evaluate(() => { const G = window.__b5, v = G.view, al = v.alloc, C = window.__cap, H = G.host, c = H.cursor(), ev = H.events(c.epoch, 0), st = H.logStats();
        const used = new Map(), dup = []; for (const q of al.placements) for (const x of q.parcels.concat(...(q.group || []).map(g => g.parcels))) { if (used.has(x)) dup.push(x); used.set(x, q.key); } for (const h of al.held) if (!['release', 'merged'].includes(h.state)) for (const x of h.parcels) { if (used.has(x)) dup.push(x); used.set(x, h.key); }
        const present = new Set(v.model.entities.map(e => e.siteKey || e.key)), leak = Object.entries(al.table.entries).filter(([k, e]) => ['reserve', 'occupy'].includes(e.state) && !present.has(k) && !e.conflict).map(([k]) => k);
        const tokyo = v.model.entities.filter(e => e.city === 'tyo'), reasons = {}; for (const u of al.unplaced) reasons[u.reason] = (reasons[u.reason] || 0) + 1;
        const states = {}; for (const e of Object.values(al.table.entries)) states[e.state] = (states[e.state] || 0) + 1;
        const ms = C.refreshMs.slice().sort((a, b) => a - b);
        return { week: G.s.week, tokyoEntities: tokyo.length, placed: al.placements.length, unplaced: al.unplaced.length, unplacedTokyo: al.unplaced.filter(u => u.reason !== 'city-not-built' && u.reason !== 'other-map-city').map(u => u.key + ':' + u.reason), reasons, conflicts: reasons['anchor-conflict'] || 0, duplicates: dup.length, assignmentChanges: C.changes.length, leaks: leak.length, states,
          tableEntries: Object.keys(al.table.entries).length, history: al.table.history.length, tableBytes: JSON.stringify(al.table).length, b2: st, b2Truncated: ev.ok ? false : ev.gap, sessionLog: G.log.length, resyncs: G.resyncs.map(x => x.gap), requests: G.requests.length, renderErrors: G.renderErrors.length,
          weekMs: { p50: +ms[Math.floor(ms.length / 2)].toFixed(1), p95: +ms[Math.floor(ms.length * 0.95)].toFixed(1) }, bot: C.botLog.slice(-6), usedParcels: used.size }; }));
    }
    all[seed] = { rows, ms: Date.now() - t0, errors: g.errs.slice(0, 5) };
    console.log('C01 seed', seed, JSON.stringify(rows[rows.length - 1]).slice(0, 600));
    await before();
    if (!perfDone && rows.length && !rows[rows.length - 1].error) { perfDone = true;
      /* C03: drawing load with this end state (many projects / buildings): overview, mid and a close view; headless Chromium (SwiftShader / CPU) — a reference only, NOT an iPhone measurement */
      const perf = await f.evaluate(async () => { const M = window.CityMap, C = window.__city, out = {}; const draw = () => { C.forceDirty && C.forceDirty(); C.render && C.render(); const i = C.renderer.info.render; return { tris: i.triangles, calls: i.calls }; };
        M.fit && M.fit(); await new Promise(r => setTimeout(r, 700)); out.overview = draw();
        const g = M.getSiteParcels().find(q => q.land && (q.land.phase === 'build' || q.land.phase === 'done')) || M.getSiteParcels()[0]; M.focus(g.parcelId); await new Promise(r => setTimeout(r, 1200)); out.close = draw();
        M.fit && M.fit(); await new Promise(r => setTimeout(r, 700)); if (C.camera && C.camera.zoom) { C.camera.zoom *= 2.2; C.camera.updateProjectionMatrix(); } await new Promise(r => setTimeout(r, 700)); out.mid = draw();
        const peak = { tris: Math.max(out.overview.tris, out.mid.tris, out.close.tris), calls: Math.max(out.overview.calls, out.mid.calls, out.close.calls) };
        const t = []; for (let i = 0; i < 20; i++) { const a = performance.now(); draw(); t.push(performance.now() - a); } t.sort((a, b) => a - b);
        out.building = M.getSiteParcels().filter(q => q.land && (q.land.phase === 'build' || q.land.phase === 'halt')).length; out.done = M.getSiteParcels().filter(q => q.land && (q.land.phase === 'done' || q.land.phase === 'sold')).length;
        out.peak = peak; out.frameMs = { p50: +t[10].toFixed(1), max: +t[19].toFixed(1) }; out.ua = navigator.userAgent; out.renderer = (() => { try { const gl = C.renderer.getContext(), d = gl.getExtension('WEBGL_debug_renderer_info'); return d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); } catch (e) { return '?'; } })();
        return out; });
      await p.screenshot({ path: path.join(OUT, 'c03-seed' + seed + '-w' + WEEKS + '.png') });
      extra.perf = perf;
      ok('C03', '工事・竣工が多い状態での描画量（全体・中間・近景）が予算内：三角形 30万（全体/中間）・50万（ピーク）・描画呼び出し150（ヘッドレス Chromium の参考値。iPhone の FPS ではない）', perf.overview.tris <= 300000 && perf.mid.tris <= 300000 && perf.peak.tris <= 500000 && perf.peak.calls <= 150, perf);
    }
    await g.ctx.close();
  }, browser, LAUNCH);
  extra.capacity = all;
  const last = Object.values(all).map(a => a.rows[a.rows.length - 1] || {}), allRows = Object.values(all).flatMap(a => a.rows);
  const bad = allRows.filter(r => r.error || r.duplicates || r.conflicts || r.assignmentChanges || r.leaks || r.renderErrors);
  ok('C01', `長期容量：${SEEDS.length} seed × ${CHK.join('/')}週、区画の二重使用・保存位置の衝突・既存配置の移動・予約のリーク・描画エラーがない（未配置は理由つき）`, !bad.length && last.length === SEEDS.length && last.every(r => r.week === WEEKS),
    { seeds: SEEDS, end: last.map(r => ({ week: r.week, tokyo: r.tokyoEntities, placed: r.placed, unplacedTokyo: r.unplacedTokyo && r.unplacedTokyo.length, reasons: r.reasons, states: r.states, history: r.history, tableBytes: r.tableBytes, b2: r.b2, truncated: r.b2Truncated, weekMs: r.weekMs })), problems: bad.slice(0, 5) });
  T('C04', '実機（iPhone / iPad）での確認', '未実施', '実機の計測結果を受け取っていないため。手順は docs/PHASE5B.md の「実機ベンチ手順」');
}


/* A02: the regression suites were run on THIS build (REG/BUILD.txt holds the build's sha256, written before the runs) */
function regressionCheck() {
  const REG = process.env.REG; const rd = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } };
  if (!REG) { T('A02', '最終同一ビルドでの qa3 / qa4 / qa5 回帰', '未実施', 'REG（回帰結果のフォルダ）が渡されていない'); return; }
  const rows = r => !r ? [] : Array.isArray(r) ? r : Array.isArray(r.results) ? r.results : Object.values(r).filter(x => x && typeof x === 'object' && ('result' in x || 'status' in x));
  const cnt = r => rows(r).reduce((m, x) => (m[x.result || x.status] = (m[x.result || x.status] || 0) + 1, m), {});
  const q3 = rd(path.join(REG, 'reg3', 'qa-report.json')), q4 = rd(path.join(REG, 'qa-report.json')), q5 = rd(path.join(REG, 'qa5', 'qa5-report.json'));
  const build = fs.existsSync(path.join(REG, 'BUILD.txt')) ? fs.readFileSync(path.join(REG, 'BUILD.txt'), 'utf8') : '', mapSha = sha(path.join(ROOT, 'dist/tokyo-city.html')), gameSha = sha(GAME);
  const c = { qa3: cnt(q3), qa4: cnt(q4), qa5: cnt(q5) }, total = x => Object.values(x).reduce((a, b) => a + b, 0), bad = x => Object.keys(x).filter(k => /失敗|fail|FAIL|エラー/.test(k)).reduce((a, k) => a + x[k], 0);
  const same = build.includes(mapSha) && build.includes(gameSha);
  ok('A02', '最終同一ビルド（地図 HTML と隔離コピーの sha256 が一致）で qa3 / qa4 / qa5 を再実行：件数 0 なし・失敗 0（未実施・未検証は件数を明示）', same && total(c.qa3) > 0 && total(c.qa4) > 0 && total(c.qa5) > 0 && !bad(c.qa3) && !bad(c.qa4) && !bad(c.qa5),
    { counts: c, sameBuild: same, mapSha: mapSha.slice(0, 16), gameSha: gameSha.slice(0, 16), buildTxt: build.trim().split('\n') });
}

module.exports = { PAGE_LIB, SCEN, openGame, openMap, mapOp, expand };
if (require.main === module) (async () => {
  const { chromium } = require('playwright'); const browser = await chromium.launch();
  try {
    /* Phase 5F: SECTION=browser = equiv + accept + capacity (the sections that do not read other suites' reports); node = the rest */
    const SEC = n => SECTION === 'all' || SECTION === n || (SECTION === 'browser' && n !== 'node');
    if (SEC('node')) nodeTests();
    if (SEC('node')) regressionCheck();
    /* QA_JOBS>1: the capacity seeds (own browsers) run beside equiv -> accept; an error on either side is still reported as RUN 失敗 */
    let capErr = null; const cap = PAR.JOBS > 1 && SEC('capacity') && SEC('equiv') ? capacityTests(browser).catch(e => { capErr = e || new Error('capacity'); }) : null;
    let runs = null; let seqErr = null;
    try { if (SEC('equiv')) { runs = await equivTests(browser); extra.runs = Object.keys(runs); }
      if (SEC('accept')) await acceptTests(browser, runs); } catch (e) { seqErr = e || new Error('equiv/accept'); }
    if (cap) await cap; if (seqErr) throw seqErr; if (capErr) throw capErr;
    if (!cap && SEC('capacity')) await capacityTests(browser);
  } catch (e) { T('RUN', 'テストの実行', '失敗', String(e && e.stack || e).slice(0, 1500)); }
  await browser.close();
  const cnt = results.reduce((m, r) => (m[r.status] = (m[r.status] || 0) + 1, m), {}); console.log('SUMMARY', JSON.stringify(cnt));
})();

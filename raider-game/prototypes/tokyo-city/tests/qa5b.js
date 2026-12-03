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
  const EXCL = ${JSON.stringify(['ui'])};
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
    for (const op of ops) {
      let r;
      if (op.op === 'tab' || op.op === 'cash' || op.op === 'devco' || op.op === 'conav') { r = await p.evaluate(o => window.__qa.both(o), op); if (op.op === 'devco') extra.EQ3 = r; }
      else if (op.own === '@co') { const o = Object.assign({}, op, { own: await p.evaluate(() => window.__qaCo) }); r = kind === 'ui' ? await p.evaluate(o => window.__qa.ui(o), o) : await mapOp(p, f, o); }
      else r = kind === 'ui' ? await p.evaluate(o => window.__qa.ui(o), op) : await mapOp(p, f, op);
      trace.push({ op: op.op + (op.site ? ':' + op.site : op.id ? ':' + op.id : op.prop ? ':' + op.prop : ''), r, hash: await p.evaluate(() => window.__qa.hash()) });
    }
    const end = await p.evaluate(() => ({ econ: window.__qa.econ(), parts: window.__qa.parts(), log: window.__atlasBridge.logStats(), ev: (() => { const c = window.__atlasBridge.cursor(), g = window.__atlasBridge.events(c.epoch, 0); return g.ok ? g.events.map(e => ({ type: e.type, ctx: e.ctx, week: e.week, rev: e.rev, own: e.own, devId: e.devId, siteId: e.siteId, city: e.city, via: e.via, propId: e.propId })) : g; })() }));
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
      st('site:L1') === 'release' && st('site:L2') === 'quarantine' && q('site:L2') === 'company-gone-building-stands' && st('site:L3') === 'release' && st('site:L4') === 'quarantine' && st('site:L5') === 'retain' && sold && sold.phase === 'sold' && sold.owner === null && !gone2 && st('site:L6') === 'quarantine' && /inferred/.test(q('site:L6') || ''),
      { states: ['L1', 'L2', 'L3', 'L4', 'L5', 'L6'].map(k => k + ':' + st('site:' + k) + (q('site:' + k) ? '(' + q('site:' + k) + ')' : '')), soldDrawn: sold && { phase: sold.phase, owner: sold.owner }, note: 'L4 は消えた理由がない（不明）、L6 は会社消滅を推定しただけ（確定イベントなし）' }); }
  /* A01 the original game is unchanged and the target is identified */
  { const repo = path.resolve(ROOT, '../../index.html'), att = process.env.REV85 || '';
    const r = { repoSha: sha(repo), attachedSha: att && fs.existsSync(att) ? sha(att) : null, bridgeManifest: fs.existsSync(GAME + '.manifest.json') ? JSON.parse(fs.readFileSync(GAME + '.manifest.json', 'utf8')) : null };
    let gitClean = null; try { gitClean = require('child_process').execSync('git status --porcelain -- ' + JSON.stringify(repo), { cwd: ROOT }).toString().trim() === ''; } catch (e) { gitClean = null; }
    ok('A01', '原本（リポジトリの rev85 index.html・添付 rev85）は変更なし、対象版を特定（作業版＝添付 rev85 31de292d…、参照版＝リポジトリ版 6d7cb406…）', r.repoSha.startsWith('6d7cb406') && (!att || (r.attachedSha || '').startsWith('31de292d')) && gitClean === true && r.bridgeManifest && r.bridgeManifest.gameSha256.startsWith('31de292d'),
      Object.assign(r, { gitClean, bridgeManifest: r.bridgeManifest && { gameSha256: r.bridgeManifest.gameSha256, outSha256: r.bridgeManifest.outSha256, mapSha256: r.bridgeManifest.mapSha256 } })); }
}

module.exports = { PAGE_LIB, SCEN, openGame, openMap, mapOp, expand };
if (require.main === module) (async () => {
  const { chromium } = require('playwright'); const browser = await chromium.launch();
  try {
    if (SECTION === 'all' || SECTION === 'node') nodeTests();
    if (SECTION === 'all' || SECTION === 'equiv') extra.runs = Object.keys(await equivTests(browser));
  } catch (e) { T('RUN', 'テストの実行', '失敗', String(e && e.stack || e).slice(0, 1500)); }
  await browser.close();
  const cnt = results.reduce((m, r) => (m[r.status] = (m[r.status] || 0) + 1, m), {}); console.log('SUMMARY', JSON.stringify(cnt));
})();

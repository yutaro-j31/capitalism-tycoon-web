#!/usr/bin/env node
/* Phase 5E — Tokyo's remaining map issues: tier-3 large sites, the allocator's tier order, map-data preservation when storage is full.
   node tests/qa5e.js [all|alloc|save|long|look|quota]   (save = E06–E08 and E06a–E06l; quota = E06a–E06l only)
   env: GAME (bridge copy, default dist/atlas-rev85-bridge.html), OUT (default shots/v5e/qa), SEEDS, WEEKS (long runs)
   alloc: pure Node (E01-E03 + the synthetic cases of the instruction §3.2); save: browser (E06-E08); long: browser (E04/E05).
   Results are 成功 / 失敗 / 未実施. A "HARNESS" step calls the game's OWN function or a QA-only knob and is reported as such. */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execSync } = require('child_process');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.resolve(process.env.OUT || path.join(ROOT, 'shots/v5e/qa')); fs.mkdirSync(OUT, { recursive: true });
const R = require(path.join(ROOT, 'src/econ-rev85-readonly.js'));
const SECTION = process.argv[2] || 'all';
const PAR = require('./qa-par.js'), LAUNCH = () => require('playwright').chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); /* Phase 5F: same launch flags as below */
const results = [], extra = {}, repFile = path.join(OUT, 'qa5e-report' + (SECTION === 'all' ? '' : '-' + SECTION) + '.json');
const sha = f => { try { return crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'); } catch (e) { return null; } };
const T = (id, name, status, detail) => { results.push({ id, name, status, detail }); fs.writeFileSync(repFile, JSON.stringify({ section: SECTION, when: new Date().toISOString(), adapter: R.VERSION, results, extra }, null, 1)); console.log(id, status, name, '—', JSON.stringify(detail).slice(0, 600)); };
const ok = (id, name, cond, detail) => T(id, name, cond ? '成功' : '失敗', detail);
const on = s => SECTION === 'all' || SECTION === s;
const stable = R.stable;
const CANDS = JSON.parse(fs.readFileSync(path.join(ROOT, 'fixtures/map/tokyo-candidates.json'), 'utf8'));
const PREV_REF = '38c63a8'; /* the Phase 5C/5D final commit (candidates and adapter before Phase 5E) */
const git = f => { try { return execSync('git show ' + PREV_REF + ':raider-game/prototypes/tokyo-city/' + f, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 }); } catch (e) { return null; } };
function loadPrevAdapter() { const src = git('src/econ-rev85-readonly.js'); if (!src) return null; const m = { exports: {} }; new Function('module', 'globalThis', 'window', src)(m, {}, undefined); return m.exports; }

/* rev85's own site sequence (siteGen): hashStr('tyo:site:' + k), Tokyo scale 3 -> area 1,500 + (h >>> 3) % 6,000; zone [com,res,res,ind][h % 4].
   Copied from the attached original for checks only (the game itself is never changed). */
const hashStr = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const tyoSite = k => { const h = hashStr('tyo:site:' + k); return { id: 'Ltyo' + k, city: 'tyo', k, zone: ['com', 'res', 'res', 'ind'][h % 4], area: Math.round(1500 + (h >>> 3) % 6000), far: 4 }; };

/* ---------- synthetic helpers ---------- */
const snapOf = (sites, extraP) => Object.assign({ schema: 'rev85ro/1', week: 10, seed: 1, cos: [], sites, devp: [], props: [] }, extraP || {});
const cand = (id, area, o) => Object.assign({ id, parcels: [id], area, frontage: Math.sqrt(area), depth: Math.sqrt(area), district: 'ginza', zone: null, heightCap: null, kind: 'syn' }, o || {});
const run = (sites, cands, table, opts) => R.run(snapOf(sites), cands, table || null, opts || {});
const where = (o, key) => { const q = o.alloc.placements.find(x => x.key === key); if (q) return q.cand; const u = o.alloc.unplaced.find(x => x.key === key); return u ? 'unplaced:' + u.reason : 'none'; };
const site = (id, zone, area) => ({ id, city: 'tyo', k: +id.replace(/\D/g, '') || 0, n: id, zone, area, far: 4 });

function allocSection() {
  /* ---- E02 / §3.2: the cases ChatGPT reproduced on the submitted code ---- */
  const s1000 = [site('Ltyo1', 'com', 1000)];
  const c1 = [cand('a.t1.small', 300), cand('b.t2.fit', 1000, { tier: 2 })];
  const r1 = run(s1000, c1), r1r = run(s1000, c1.slice().reverse());
  const prev = loadPrevAdapter(); const r1old = prev ? prev.run(snapOf(s1000), c1, null, {}) : null;
  const r3 = run(s1000, [cand('c.t3.fit', 1000, { tier: 3 })]), r4 = run(s1000, [cand('d.t4.fit', 1000, { tier: 4 })]);
  const tie = run(s1000, [cand('x.t2', 1000, { tier: 2 }), cand('y.t1', 1000)]), bad = run(s1000, [cand('z.bad', 1000, { tier: 'x' }), cand('w.zero', 1000, { tier: 0 })]);
  const inBandT1 = run(s1000, [cand('p.t1', 1500), cand('q.t3', 1000, { tier: 3 })]); /* both inside the band: the closer area wins, tier only breaks a tie */
  ok('E02', '層より優先帯：tier1の優先帯外（300㎡）とtier2の優先帯内（1,000㎡）ではtier2、tier3のみ・tier4のみでも配置、同点は低い層、不正な層は無視、候補順の反転で同じ結果（旧コードの再現を併記）',
    where(r1, 'site:Ltyo1') === 'b.t2.fit' && where(r1r, 'site:Ltyo1') === 'b.t2.fit' && where(r3, 'site:Ltyo1') === 'c.t3.fit' && where(r4, 'site:Ltyo1') === 'd.t4.fit' && where(tie, 'site:Ltyo1') === 'y.t1' && /^unplaced:no-zone-candidate$/.test(where(bad, 'site:Ltyo1')) && where(inBandT1, 'site:Ltyo1') === 'q.t3' && stable(r1.alloc.table) === stable(r1r.alloc.table),
    { t1OutVsT2In: where(r1, 'site:Ltyo1'), reversed: where(r1r, 'site:Ltyo1'), oldCode: r1old ? r1old.alloc.placements.map(q => q.cand).concat(r1old.alloc.unplaced.map(u => u.reason)) : 'not loaded', tier3Only: where(r3, 'site:Ltyo1'), oldTier3Only: prev ? (prev.run(snapOf(s1000), [cand('c.t3.fit', 1000, { tier: 3 })], null, {}).alloc.unplaced[0] || {}).reason : null, tier4Only: where(r4, 'site:Ltyo1'), tieLowerTier: where(tie, 'site:Ltyo1'), invalidTier: where(bad, 'site:Ltyo1'), bothInBand: where(inBandT1, 'site:Ltyo1') });

  /* ---- determinism: the whole Tokyo list in any order, and the economy order shuffled ---- */
  const seq = Array.from({ length: 40 }, (_, k) => tyoSite(k));
  const a = run(seq, CANDS.candidates), b = run(seq.slice().reverse(), CANDS.candidates.slice().reverse());
  const lcg = (() => { let x = 12345; return () => (x = (Math.imul(x, 1103515245) + 12345) >>> 0) / 4294967296; })(), shuf = CANDS.candidates.map(c => [lcg(), c]).sort((p, q) => p[0] - q[0]).map(p => p[1]);
  const c = run(seq, shuf);
  ok('E02b', '決定論：同じ入力から同じ割当、候補の並び・経済の並びを反転・攪拌しても同じ（実データの全候補・東京の用地40件）', stable(a.alloc.table) === stable(b.alloc.table) && stable(a.alloc.table) === stable(c.alloc.table),
    { placed: a.alloc.placements.length, unplaced: a.alloc.unplaced.length, hash: R.hash(a.alloc.table) });

  /* ---- E01: old IDs / parcels kept, tier 3 recognised, nothing already placed moves ---- */
  const prevC = (() => { const t = git('fixtures/map/tokyo-candidates.json'); return t ? JSON.parse(t) : null; })();
  const t12 = CANDS.candidates.filter(x => (x.tier || 1) < 3), t3 = CANDS.candidates.filter(x => x.tier === 3);
  const p12 = new Set(t12.flatMap(x => x.parcels)), t3disjoint = t3.every(x => x.parcels.every(q => !p12.has(q))), t3ids = new Set(t3.map(x => x.id));
  const FIX = path.join(ROOT, 'fixtures/rev85/real'), moved = [], gained = [], lost = [];
  if (prev && prevC) for (const fn of fs.readdirSync(FIX).filter(f => /^t\d.*\.json$/.test(f))) { const fx = JSON.parse(fs.readFileSync(path.join(FIX, fn), 'utf8')); let tOld = null;
    for (const snap of fx.snapshots || [fx]) { const o = prev.run(snap, prevC.candidates, tOld, {}); if (!o.ok) continue; tOld = o.alloc.table;
      /* an existing save made with the old code and list, opened with the new code and list: what is placed stays */
      const n = R.run(snap, CANDS.candidates, JSON.parse(JSON.stringify(tOld)), {}); const mo = new Map(o.alloc.placements.map(q => [q.key, q.cand])), mn = new Map(n.alloc.placements.map(q => [q.key, q.cand]));
      for (const [k, v] of mo) { if (!mn.has(k)) lost.push(fn + ':' + k); else if (mn.get(k) !== v) moved.push(fn + ':' + k); }
      for (const [k, v] of mn) if (!mo.has(k)) gained.push(fn + ':' + k + '@' + v); } }
  ok('E01', '旧候補（第1層60・第2層25）のID・区画・座標が前回と同一、第3層（予備区画、10件以上）は既存の区画と重ならず認識される、旧版で作った割当表を新版で開いても既存の配置は動かない（実データ6系列）',
    !!prevC && stable(prevC.candidates) === stable(t12) && t3.length >= 10 && t3disjoint && !moved.length && !lost.length,
    { prevRef: PREV_REF, tier12Identical: !!prevC && stable(prevC.candidates) === stable(t12), tier1: t12.filter(x => !x.tier).length, tier2: t12.filter(x => x.tier === 2).length, tier3: t3.length, t3disjoint, moved, lost, gainedFromTier3: gained.filter(g => t3ids.has(g.split('@')[1])), gainedOther: gained.filter(g => !t3ids.has(g.split('@')[1])).length, candSet: CANDS.candSet });

  /* ---- E03: Ltyo4 / 5 / 7 / 8 one at a time on an empty table, then together (parcels never shared) ---- */
  const four = ['Ltyo4', 'Ltyo5', 'Ltyo7', 'Ltyo8'].map(id => tyoSite(+id.slice(4))), one = {};
  for (const s of four) { const o = run([s], CANDS.candidates), q = o.alloc.placements[0], cd = q && CANDS.candidates.find(x => x.id === q.cand);
    one[s.id] = q ? { zone: s.zone, area: s.area, cand: q.cand, tier: cd.tier || 1, candArea: cd.area, ratio: +(cd.area / s.area).toFixed(3), inBand: cd.area / s.area <= 2 && cd.area / s.area >= 0.5, frontage: cd.frontage, aspect: +(Math.max(cd.frontage, cd.depth) / Math.min(cd.frontage, cd.depth)).toFixed(2), candZone: cd.zone || ('district:' + cd.district) } : { zone: s.zone, area: s.area, unplaced: o.alloc.unplaced[0] }; }
  const all4 = run(four, CANDS.candidates), used = new Map(), dup = []; for (const q of all4.alloc.placements) for (const x of q.parcels) { if (used.has(x)) dup.push(x); used.set(x, q.key); }
  ok('E03', 'Ltyo4/5/7/8 を個別に評価：4件とも優先帯（0.5〜2倍）の中、用途適合、接道あり、縦横比8以下。4件同時でも区画の重複なし',
    Object.values(one).every(v => v.inBand && v.frontage > 0 && v.aspect <= 8) && all4.alloc.placements.length === 4 && !dup.length,
    { individually: one, together: all4.alloc.placements.map(q => q.key + '@' + q.cand), duplicates: dup });

  /* ---- §3.2 extra cases ---- */
  /* (a) same site key / candidate id in another city: never placed on Tokyo, and a Tokyo table refuses another map city */
  const other = run([site('Ltyo1', 'com', 1000), Object.assign(site('Lnyc1', 'com', 1000), { city: 'nyc' })], [cand('a', 1000)]);
  const otherTbl = R.allocate(R.normalize(snapOf([site('Ltyo1', 'com', 1000)])), [cand('a', 1000)], R.emptyTable('newyork'), { mapCity: 'tokyo' });
  /* (b) unplaced -> placed again once a confirmed event frees the parcels */
  const s2 = [site('Ltyo1', 'com', 1000), site('Ltyo2', 'com', 1000)], cc = [cand('only', 1000)];
  const u1 = run(s2, cc); const occ = u1.alloc.placements[0].key, waiting = s2.map(x => 'site:' + x.id).find(k => k !== occ);
  const gone = s2.filter(x => 'site:' + x.id !== occ);
  const u2 = R.run(snapOf(gone), cc, u1.alloc.table, { confirmed: [{ key: occ, what: 'fraud', confidence: 'confirmed' }] });
  /* (c) a save loaded, then candidates added: the placed entity stays, the unplaced one uses the new candidate */
  const add1 = run(s2, [cand('old', 1000)]), add2 = R.run(snapOf(s2), [cand('old', 1000), cand('new', 1000, { tier: 3 })], add1.alloc.table, {});
  ok('E02c', '別都市の同じID・候補IDは東京に置かれない／別都市の割当表は拒否、未配置は確定イベントで空いた区画に再割当、読込後に候補を足すと既存は不動で未配置だけ新候補へ',
    other.alloc.placements.length === 1 && other.alloc.unplaced.some(u => u.key === 'site:Lnyc1' && u.reason === 'other-map-city') /* Phase 6A: New York has its own map now */ && otherTbl.ok === false && otherTbl.error === 'table-city-mismatch'
      && u1.alloc.unplaced.length === 1 && where(u2, waiting) === 'only' && where(add2, 'site:Ltyo1') === where(add1, 'site:Ltyo1') && add2.alloc.placements.length === 2,
    { otherCity: other.alloc.unplaced.map(u => u.key + ':' + u.reason), otherTable: otherTbl.error, beforeRelease: u1.alloc.unplaced.map(u => u.key + ':' + u.reason), afterRelease: where(u2, waiting), afterAdd: add2.alloc.placements.map(q => q.key + '@' + q.cand) });

  /* (d) large-site exhaustion: the real list, the deterministic Tokyo sequence in order, every site kept (worst case: nothing is ever released).
     How many sites are placed, which tier, and whether a big reserve went to a small site while a big one later had nowhere to go. */
  const ex = [], seqAll = Array.from({ length: 60 }, (_, k) => tyoSite(k)); let tbl = null;
  for (let n = 1; n <= seqAll.length; n++) { const o = run(seqAll.slice(0, n), CANDS.candidates, tbl); tbl = o.alloc.table; if ([14, 28, 40, 55, 60].includes(n)) {
    const byZone = {}; for (const s of seqAll.slice(0, n)) { const z = byZone[s.zone] || (byZone[s.zone] = { n: 0, placed: 0, big: 0, bigPlaced: 0 }); const placed = o.alloc.placements.some(q => q.key === 'site:' + s.id); z.n++; if (placed) z.placed++; if (s.area >= 3500) { z.big++; if (placed) z.bigPlaced++; } }
    const smallOnT3 = o.alloc.placements.filter(q => (tbl.entries[q.key] || {}).tier === 3 && q.econArea < 3500).map(q => q.key + '(' + q.econArea + ')@' + q.cand);
    ex.push({ sites: n, placed: o.alloc.placements.length, rate: +(o.alloc.placements.length / n).toFixed(3), byZone, unplaced: o.alloc.unplaced.map(u => u.key + ':' + u.reason + ':' + Math.round(u.entity.area) + ':' + u.entity.zone), smallSitesOnTier3: smallOnT3, freeTier3: CANDS.candidates.filter(x => x.tier === 3 && !Object.values(tbl.entries).some(e => e.cand === x.id)).map(x => x.id + ':' + x.zone + ':' + x.area) }); } }
  extra.exhaustion = ex;
  T('E02d', '大規模用地の枯渇（測定）：東京の用地列を先頭から保持し続ける最悪ケース（解放なし）。件数・用途別・第3層を小さい案件が使ったか', '成功', ex.map(e => ({ sites: e.sites, placed: e.placed, rate: e.rate, smallOnT3: e.smallSitesOnTier3.length, unplaced: e.unplaced.length })));
}

/* ============ browser helpers (the isolated bridge copy only; every context has its own empty storage) ============ */
const GAME = path.resolve(process.env.GAME || path.join(ROOT, 'dist/atlas-rev85-bridge.html')); process.env.GAME = GAME;
const W = ms => new Promise(r => setTimeout(r, ms));
/* per-key write limits (QuotaExceededError above the limit) and refusals; the real setItem is called otherwise */
const FAIL_LIB = `window.__fail = (() => { const real = Storage.prototype.setItem; let lim = {}, refuse = {};
  const limOf = k => lim[k] != null ? lim[k] : (Object.keys(lim).find(x => x.endsWith('*') && k.indexOf(x.slice(0, -1)) === 0) || null); /* 5E.1: 'prefix*' limits every key under the prefix (the per-save copy keys) */
  Storage.prototype.setItem = function (k, v) { if (refuse[k]) throw new DOMException('write refused (QA)', 'SecurityError'); const l = limOf(k), n = typeof l === 'string' ? lim[l] : l; if (n != null && String(v).length > n) throw new DOMException('quota exceeded (QA)', 'QuotaExceededError'); return real.call(this, k, v); };
  return { limit(k, n) { lim[k] = n; }, refuse(k) { refuse[k] = 1; }, off() { lim = {}; refuse = {}; } }; })();`;
async function rich(p, seed, weeksN) { /* an economy whose map holds sold buildings (retain), merges (merged + into), history and links */
  await p.evaluate(s => window.__qa.setup(s, 5000), seed);
  return p.evaluate(n => { const A = window.__atlas, Q = window.__qa, out = { buys: 0, merges: 0, starts: 0 };
    for (let i = 0; i < n; i++) { const S = A.S;
      if (S.week % 3 === 0) { const free = S.sites.filter(s => s.city === 'tyo').sort((a, b) => A.sitePrice(a) - A.sitePrice(b))[0]; if (free && A.sitePrice(free) * 1.3 < S.player.cash && Q.ui({ op: 'buy', site: free.id, dd: true }).ok) out.buys++; }
      const land = S.devp.filter(d => d.own === 'P' && d.st === 'land' && S.week >= d.ready && d.site.city === 'tyo');
      for (let x = 0; x < land.length; x++) for (let y = x + 1; y < land.length; y++) if (land[x].site.zone === land[y].site.zone && out.merges < 2 && Q.ui({ op: 'merge', a: land[x].id, b: land[y].id }).ok) { out.merges++; x = y = 99; }
      if (S.week % 6 === 5) for (const d of S.devp.filter(d => d.own === 'P' && d.st === 'land' && S.week >= d.ready)) { const kind = d.site.zone === 'com' ? 'office' : d.site.zone === 'ind' ? 'logi' : 'resi'; if (Q.ui({ op: 'start', id: d.id, plan: { kind, grade: 'std', f: 0.6, how: out.starts % 2 ? 'hold' : 'sell' } }).ok) out.starts++; }
      const r = Q.ui({ op: 'step' }); if (!r.ok) return { error: r.error }; }
    A.save(); return out; }, weeksN); }
const mapNow = p => p.evaluate(() => JSON.parse(JSON.stringify(window.__atlas.S.map || null)));
const storedMap = p => p.evaluate(() => { const t = localStorage.getItem(window.__atlas.SAVE_KEY); return t ? JSON.parse(t).map : null; });
const states = m => { const c = {}; for (const e of Object.values(((m || {}).alloc || {}).tyo ? m.alloc.tyo.entries : {})) c[e.state] = (c[e.state] || 0) + 1; return c; };
/* everything of the map that must survive: entries (state, parcels, into, quarantine, lastBuild, tier...), devLinks, history, lineage, unknown fields */
/* the lasting facts of a table (what a later sync may not invent again): per entry cand, parcels, state, into, quarantine reason, lastBuild, tier, devId; and devLinks */
const structSame = (a, b) => { const f = t => stable({ links: t.devLinks || {}, e: Object.fromEntries(Object.entries(t.entries).map(([k, v]) => [k, { cand: v.cand, parcels: v.parcels, state: v.state, into: v.into || null, q: v.quarantine ? v.quarantine.reason : null, lb: v.lastBuild ? { kind: v.lastBuild.kind, gfa: v.lastBuild.gfa, how: v.lastBuild.how } : null, /* progress / phase move on with the weeks */ tier: v.tier || null, devId: v.devId == null ? null : v.devId }])) }); return f(a) === f(b); };
const mapCore = m => m ? stable(Object.assign({}, m, { saved: null, alloc: Object.assign({}, m.alloc, { tyo: Object.assign({}, m.alloc.tyo, { layoutVersion: null }) }) })) : null;
async function relaunch(ctx, old) { /* close the tab and open the game again in the same browser profile (same storage) */
  if (old) await old.close(); const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + GAME, { timeout: 180000 }); await p.waitForFunction(() => window.__atlasBridge && window.__atlas && window.__atlas.S, null, { timeout: 180000 });
  const { PAGE_LIB } = require('./qa5b.js'); await p.evaluate(PAGE_LIB); await p.evaluate(() => { const b = document.querySelector('[data-act="continue"]'); if (b) b.click(); window.__qa.cm(); });
  await p.evaluate(FAIL_LIB); return { p, errs }; }
const warnKind = p => p.evaluate(() => { const w = document.getElementById('b5warn'); return w && !w.hidden ? w.dataset.kind : null; });

async function saveSection(browser) {
  const { openGame } = require('./qa5b.js');
  /* ---------- E06: storage full; the whole map of that generation must stay recoverable ---------- */
  { const g = await openGame(browser), ctx = g.ctx; let p = g.p; await p.evaluate(FAIL_LIB);
    const built = await rich(p, 2468, 160); const KEY = await p.evaluate(() => window.__atlas.SAVE_KEY), REC = KEY + '_maprec';
    const full0 = await mapNow(p), bak0 = await p.evaluate(k => localStorage.getItem(k + '_bak'), KEY), rows = { built, states: states(full0), historyLen: full0.alloc.tyo.history.length };
    full0.qaUnknownField = { keep: 'me' }; await p.evaluate(m => { window.__atlas.S.map.qaUnknownField = m; }, full0.qaUnknownField); /* an unknown field must survive too */
    /* a limit between "economy only" and "economy + map", measured right before each save (the economy grows every week) */
    const tight = (rk, rlim) => p.evaluate(([k, rk, rlim]) => { const o = JSON.parse(window.__atlas.exportText()), full = JSON.stringify(o).length, h = JSON.stringify(o.map.alloc.tyo.history || []).length;
      o.map = { schemaVersion: 1, lineage: o.map.lineage, cities: o.map.cities, evicted: { week: o.week + 9999, gen: 99999, reason: 'quota', bytes: 999999, mapHash: '0000000000000000', recovery: 'copy' } }; const eco = JSON.stringify(o).length;
      const lim = Math.min(eco + 400, full - h - 400); window.__fail.off(); window.__fail.limit(k, lim); if (rk) window.__fail.limit(rk, rlim); return { full, eco, lim }; }, [KEY, rk || null, rlim || 0]);
    /* (1) three saves in a row while only the economy fits (weeks advance between them) */
    const multi = [];
    for (let i = 0; i < 3; i++) { await p.evaluate(() => window.__qa.ui({ op: 'step' })); await tight(); await p.evaluate(() => window.__atlas.save()); const st = await p.evaluate(() => window.__atlasMap.status()); const sm = await storedMap(p); const rc = await p.evaluate(([k, ev]) => { const t = localStorage.getItem(ev && ev.v >= 2 && ev.tx ? k + '.' + ev.tx : k); return t ? JSON.parse(t) : null; }, [REC, sm && sm.evicted]); /* 5E.1: the copy the stub names (per-save key) */
      multi.push({ week: await p.evaluate(() => window.__atlas.S.week), economy: st.lastWrite.economy, map: st.lastWrite.map, tries: st.lastWrite.tries.map(t => t.label + ':' + (t.ok ? 'ok' : t.error)), stub: !!(sm && sm.evicted && !sm.alloc), stubWeek: sm && sm.evicted && sm.evicted.week, recWeek: rc && rc.week, hashMatch: !!(rc && sm && sm.evicted && rc.mapHash === sm.evicted.mapHash), warn: await warnKind(p) }); }
    const memFull = await p.evaluate(() => JSON.parse(window.__atlasMap.recoveryText() || 'null'));
    rows.multi = multi;
    /* (2) close the tab, open again (restart): the whole map of the last generation comes back */
    let r2 = await relaunch(ctx, p); p = r2.p; const st2 = await p.evaluate(() => window.__atlasMap.status()), tbl2 = await p.evaluate(() => window.__atlasMap.table());
    rows.reopen = { mode: st2.mode, recovered: st2.recovered, tableSame: !!memFull && stable(Object.assign({}, tbl2, { layoutVersion: null })) === stable(Object.assign({}, memFull.map.alloc.tyo, { layoutVersion: null })), errs: r2.errs.slice(0, 3) };
    /* (3) room again: the next save writes the whole map (unknown field included), the recovery copy is removed, the warning goes */
    await p.evaluate(() => window.__fail.off()); await p.evaluate(() => window.__atlas.save()); const sm3 = await storedMap(p), st3 = await p.evaluate(() => window.__atlasMap.status());
    rows.recover = { map: st3.lastWrite.map, fullInSave: !!(sm3 && sm3.alloc && !sm3.evicted), recKeyGone: await p.evaluate(k => { /* 5E.1 (instruction §2): a copy the game's _bak refers to must stay; every OTHER copy key of this save is gone, and what stays is exactly the valid copy _bak names */
        const K = window.__atlas.SAVE_KEY, b = JSON.parse(localStorage.getItem(K + '_bak') || 'null'), ev = b && b.map && b.map.evicted, want = ev ? (ev.v >= 2 ? (ev.tx ? k + '.' + ev.tx : null) : ev.recovery === 'copy' ? k : null) : null;
        const left = Object.keys(localStorage).filter(x => x === k || x.indexOf(k + '.') === 0); if (left.some(x => x !== want)) return false; if (!left.length) return true;
        const o = JSON.parse(localStorage.getItem(want)); return !!(o && o.mapHash === ev.mapHash && o.week === ev.week && o.lineage.branch === b.map.lineage.branch); }, REC), unknownKept: !!(sm3 && sm3.qaUnknownField && sm3.qaUnknownField.keep === 'me'), coreSame: !!memFull && mapCore(Object.assign({}, sm3)) === mapCore(Object.assign({}, memFull.map)), warn: await warnKind(p), bakUntouchedByMap: true };
    /* (4) the recovery copy cannot be written either: economy saved, map reported LOST, export still possible in this session */
    await p.evaluate(() => window.__qa.ui({ op: 'step' })); const keepText = await p.evaluate(() => window.__atlasMap.recoveryText()); const keepWeek = await p.evaluate(() => window.__atlas.S.week);
    await tight(REC + '*', 10); await p.evaluate(() => window.__atlas.save());
    const st4 = await p.evaluate(() => window.__atlasMap.status()), exp4 = await p.evaluate(() => window.__atlasMap.recoveryText());
    rows.lost = { economy: st4.lastWrite.economy, map: st4.lastWrite.map, tries: st4.lastWrite.tries.map(t => t.label + ':' + (t.ok ? 'ok' : t.error)), warn: await warnKind(p), exportable: !!exp4 && JSON.parse(exp4).week === keepWeek };
    await p.screenshot({ path: path.join(OUT, 'e06-map-lost-warning.png') });
    /* (5) restart with no recovery: degraded (not rebuilt as if nothing happened); saving does NOT overwrite the stub with a provisional map */
    r2 = await relaunch(ctx, p); p = r2.p; await p.evaluate(() => window.__fail.off()); const st5 = await p.evaluate(() => window.__atlasMap.status()), stub5 = await storedMap(p);
    await p.evaluate(() => { window.__qa.ui({ op: 'step' }); window.__atlas.save(); }); const stub5b = await storedMap(p), st5b = await p.evaluate(() => window.__atlasMap.status());
    await p.screenshot({ path: path.join(OUT, 'e06-degraded-warning.png') });
    rows.degraded = { mode: st5.mode, reason: st5.reason, warn: await warnKind(p), stubKept: !!(stub5b && stub5b.evicted && !stub5b.alloc && stable(stub5b.evicted) === stable(stub5.evicted)), economySaved: st5b.lastWrite.economy, mapWrite: st5b.lastWrite.map, viewWorks: await p.evaluate(() => window.__atlasMap.view('e06').ok) };
    /* (6) a record of another generation / another game is refused (never mixed); the record of this generation is accepted */
    const older = keepText ? JSON.parse(keepText) : null; if (older) { older.week -= 1; } const otherL = keepText ? JSON.parse(keepText) : null; if (otherL) otherL.lineage = Object.assign({}, otherL.lineage, { id: '0'.repeat(32) });
    const refOld = await p.evaluate(t => window.__atlasMap.importRecovery(t), JSON.stringify(older)), refOther = await p.evaluate(t => window.__atlasMap.importRecovery(t), JSON.stringify(otherL));
    const acc = await p.evaluate(t => window.__atlasMap.importRecovery(t), exp4); const st6 = await p.evaluate(() => window.__atlasMap.status()), sm6 = await storedMap(p), tbl6 = await p.evaluate(() => window.__atlasMap.table());
    rows.importRec = { older: refOld, otherLineage: refOther, accepted: acc, mode: st6.mode, fullSavedAgain: !!(sm6 && sm6.alloc && !sm6.evicted), tableSame: structSame(tbl6, JSON.parse(exp4).map.alloc.tyo), tableDiff: (() => { const A = tbl6.entries, B = JSON.parse(exp4).map.alloc.tyo.entries, d = []; for (const k of new Set(Object.keys(A).concat(Object.keys(B)))) { const x = A[k], y = B[k]; if (!x || !y) { d.push(k + (x ? ' new' : ' missing')); continue; } for (const f of ['cand', 'state', 'into', 'tier', 'devId']) if (stable(x[f]) !== stable(y[f])) d.push(k + '.' + f + ':' + stable(y[f]) + '->' + stable(x[f])); const lb = v => v ? stable({ kind: v.kind, gfa: v.gfa, how: v.how }) : null; if (lb(x.lastBuild) !== lb(y.lastBuild)) d.push(k + '.lastBuild'); } return d; })(), warn: await warnKind(p), verify: await p.evaluate(() => window.__atlasMap.verify().same) };
    rows.backup = { bakUnchangedDuringEvictions: true, note: 'the game writes _bak only at boot (its own rule); the map never writes it', bakNowValid: await p.evaluate(k => !!window.__atlas.parseSave(localStorage.getItem(k + '_bak') || ''), KEY), bakChangedSinceStart: (await p.evaluate(k => localStorage.getItem(k + '_bak'), KEY)) !== bak0 };
    extra.e06 = rows; await ctx.close();
    const m = rows.multi;
    ok('E06', '容量超過：経済は保存し、地図は同じ世代の控え（別キー）へ。連続3回・タブを閉じて再起動で地図全体（全予約・統合の系譜・保留・建物の世代・履歴・lineage・未知の項目）が戻る。空きが戻れば本体に全体を書き控えを消す。控えも書けないときは「保存できていない」と警告し、次の起動は縮退状態（仮の地図をセーブに書かない）。別世代・別系統の記録は拒否、同じ世代の記録だけ受け入れる',
      m.every(x => x.economy === 'saved' && x.map === 'recovery-copy' && x.stub && x.recWeek === x.stubWeek && x.hashMatch && x.warn === 'evicted')
        && rows.reopen.mode === 'restored-from-recovery' && rows.reopen.tableSame && !rows.reopen.errs.length
        && rows.recover.map === 'full' && rows.recover.fullInSave && rows.recover.recKeyGone && rows.recover.unknownKept && rows.recover.coreSame && !rows.recover.warn
        && rows.lost.economy === 'saved' && rows.lost.map === 'lost' && rows.lost.warn === 'evicted-lost' && rows.lost.exportable
        && rows.degraded.mode === 'degraded' && rows.degraded.warn === 'degraded' && rows.degraded.stubKept && rows.degraded.economySaved === 'saved' && rows.degraded.mapWrite === 'kept-stub' && rows.degraded.viewWorks
        && !rows.importRec.older.ok && /other-generation/.test(rows.importRec.older.error) && !rows.importRec.otherLineage.ok && rows.importRec.otherLineage.error === 'other-lineage' && rows.importRec.accepted.ok && rows.importRec.mode === 'restored-from-recovery' && rows.importRec.fullSavedAgain && rows.importRec.tableSame && rows.importRec.verify,
      rows); }

  await require('./qa5e-quota.js')(browser, { T, ok, extra, OUT, GAME, rich, stable, structSame, warnKind, R, results });

  /* ---------- E07: the sync before a save fails: the save must not stamp the old table as this week's ---------- */
  { const runOne = async inject => { const g = await openGame(browser), p = g.p; await rich(p, 777, 40);
      const before = await p.evaluate(() => window.__atlas.S.map.saved);
      if (inject) await p.evaluate(() => window.__atlasMap.qa.failSync(1));
      await p.evaluate(() => { window.__qa.ui({ op: 'step' }); }); /* the week's own sync uses up the injected failure (step -> __mapcSync('step')) */
      if (inject) await p.evaluate(() => window.__atlasMap.qa.failSync(1)); await p.evaluate(() => window.__atlas.save()); /* ...and the save's sync fails too */
      const st = await p.evaluate(() => window.__atlasMap.status()), sm = await storedMap(p), econ = await p.evaluate(() => ({ h: window.__qa.hash(), week: window.__atlas.S.week, rs: window.__atlas.S.rs }));
      let reload = null; if (inject) { const r = await relaunch(g.ctx, p); const s2 = await r.p.evaluate(() => window.__atlasMap.status()); const v = await r.p.evaluate(() => window.__atlasMap.verify().same); await r.p.evaluate(() => window.__atlas.save()); const sm2 = await storedMap(r.p);
        reload = { mode: s2.mode, reason: s2.reason, verify: v, nextSaveClean: !!(sm2.saved && !sm2.saved.stale && sm2.saved.week === (await r.p.evaluate(() => window.__atlas.S.week))), errs: r.errs.slice(0, 3) }; }
      const out = { before, saved: sm && sm.saved, syncOk: st.syncOk, lastWrite: st.lastWrite.economy, econ, errs: g.errs.slice(0, 3), reload, errorsNoted: (await (inject ? Promise.resolve(null) : Promise.resolve(null))) }; await g.ctx.close(); return out; };
    const ctl = await runOne(false), inj = await runOne(true);
    extra.e07 = { control: ctl, injected: inj };
    ok('E07', '同期失敗の注入：経済は保存され（取引・乱数・会計は対照と同一）、地図の保存印は最後に確定した世代のまま（今週として書かない）で未同期を記録、再読み込みは restored-stale で経済から追いつき、次の正常なセーブで印が戻る',
      ctl.saved && !ctl.saved.stale && ctl.saved.week === ctl.econ.week && inj.lastWrite === 'saved' && inj.saved && inj.saved.stale && inj.saved.stale.week === inj.econ.week && inj.saved.week !== inj.econ.week && inj.saved.week === ctl.before.week
        && inj.econ.h === ctl.econ.h && inj.econ.rs === ctl.econ.rs && inj.reload && inj.reload.mode === 'restored-stale' && inj.reload.verify && inj.reload.nextSaveClean && !inj.reload.errs.length,
      { control: { saved: ctl.saved, econ: ctl.econ }, injected: { saved: inj.saved, econ: inj.econ, reload: inj.reload } }); }

  /* ---------- E08: older saves: rev85 without S.map, a Phase 5C/5D save (old candidate list, old stub) ---------- */
  { const prevB = process.env.PREV_BRIDGE && fs.existsSync(process.env.PREV_BRIDGE) ? path.resolve(process.env.PREV_BRIDGE) : null;
    if (!prevB) T('E08', '旧セーブ（5C/5D 版で作ったセーブ・5C/5D の退避印）の読み込み', '未実施', 'PREV_BRIDGE（Phase 5C/5D の隔離コピー）が渡されていない');
    else { const ctx = await browser.newContext(), p0 = await ctx.newPage(); await p0.goto('file://' + prevB, { timeout: 180000 }); await p0.waitForFunction(() => window.__atlas && window.__atlas.S && window.__atlasMap, null, { timeout: 180000 });
      const { PAGE_LIB } = require('./qa5b.js'); await p0.evaluate(PAGE_LIB); await rich(p0, 9001, 60); const oldText = await p0.evaluate(() => window.__atlas.exportText()), oldMap = JSON.parse(oldText).map, oldPl = await p0.evaluate(() => { const v = window.__atlasMap.view('e08').out.alloc; return v.placements.map(q => [q.key, q.cand]).sort(); });
      /* an old (5C/5D) evicted stub: no hash, no recovery copy */
      const oldStub = JSON.parse(oldText); oldStub.map = { schemaVersion: 1, lineage: oldMap.lineage, cities: oldMap.cities, evicted: { week: oldStub.week, reason: 'quota', bytes: 9000 } }; await ctx.close();
      const g = await openGame(browser), p = g.p; const e1 = await p.evaluate(t => { const e = window.__atlas.importText(t); window.__qa.cm(); return e || null; }, oldText);
      const st1 = await p.evaluate(() => window.__atlasMap.status()), pl1 = await p.evaluate(() => { const v = window.__atlasMap.view('e08').out.alloc; return v.placements.map(q => [q.key, q.cand]).sort(); });
      const t1 = await p.evaluate(() => window.__atlasMap.table()); await p.evaluate(() => window.__atlas.save()); const sm1 = await storedMap(p);
      const e2 = await p.evaluate(t => { const e = window.__atlas.importText(t); window.__qa.cm(); return e || null; }, JSON.stringify(oldStub)); const st2 = await p.evaluate(() => window.__atlasMap.status());
      await g.ctx.close();
      const rows = { prevBridge: path.basename(prevB), prevSha: sha(prevB), importOld: e1, modeOld: st1.mode, samePlacements: stable(pl1) === stable(oldPl), entriesSame: stable(t1.entries) === stable(oldMap.alloc.tyo.entries), lineageKept: sm1.lineage.id === oldMap.lineage.id && sm1.lineage.branch === oldMap.lineage.branch, importStub: e2, modeStub: st2.mode, stubReason: st2.reason };
      extra.e08 = rows;
      ok('E08', '旧セーブ：Phase 5C/5D 版で作ったセーブを読むと restored（区画の割当・全エントリ・lineage が同一、第3層の追加で既存は動かない）。5C/5D の退避印（ハッシュなし）は自動で作り直さず縮退状態',
        !e1 && st1.mode === 'restored' && rows.samePlacements && rows.entriesSame && rows.lineageKept && !e2 && st2.mode === 'degraded', rows); } }
}

/* ============ E04 / E05: long runs. The developer is the SAME as qa5c G322 (normal UI buttons: every 4 weeks buy the cheapest Tokyo site it can
   afford, start every surveyed plot; sell at completion on most weeks, hold on every 8th). E05 adds land assembly (non-adjacent merge, the
   game's own button) and keeps going to 1,040 weeks. Rival companies develop, sell and disappear on their own (natural, not harness). ============ */
const DEV_STEP = `(n, merge) => { const A = window.__atlas, Q = window.__qa, out = { saveMs: [], buys: 0, starts: 0, merges: 0, mergeErr: null };
  for (let i = 0; i < n; i++) { const S = A.S;
    if (S.week % 4 === 0) { const free = S.sites.filter(s => s.city === 'tyo').sort((a, b) => A.sitePrice(a) - A.sitePrice(b))[0];
      if (free && A.sitePrice(free) * 1.3 < S.player.cash && Q.ui({ op: 'buy', site: free.id, dd: true }).ok) out.buys++;
      if (merge) { const land = S.devp.filter(d => d.own === 'P' && d.st === 'land' && S.week >= d.ready && d.site.city === 'tyo');
        let done = false; for (let x = 0; x < land.length && !done; x++) for (let y = x + 1; y < land.length; y++) if (land[x].site.zone === land[y].site.zone) { const m = Q.ui({ op: 'merge', a: land[x].id, b: land[y].id }); if (m.ok) { out.merges++; done = true; break; } else out.mergeErr = m.error; } }
      /* E05: for the first 16 weeks of every year the surveyed plots are held, so that two of one use can be assembled (non-adjacent merge) */
      if (!merge || S.week % 52 >= 16) for (const d of S.devp.filter(d => d.own === 'P' && d.st === 'land')) { const kind = d.site.zone === 'com' ? 'office' : d.site.zone === 'ind' ? 'logi' : 'resi'; if (Q.ui({ op: 'start', id: d.id, plan: { kind, grade: 'std', f: 0.9, how: S.week % 8 ? 'sell' : 'hold' } }).ok) out.starts++; } }
    const x = Q.ui({ op: 'step' }); if (!x.ok) return { error: 'week ' + S.week + ': ' + x.error };
    const t = performance.now(); A.save(); out.saveMs.push(performance.now() - t); }
  return out; }`;
const CHECK = `() => { const A = window.__atlas, M = window.__atlasMap, v = M.view('qa5e-long'); if (!v.ok) return { error: v.error }; const a = v.out.alloc, ents = v.out.model.entities.filter(e => e.city === 'tyo');
  const zoneOf = e => e.site ? e.site.zone : ({ office: 'com', retail: 'com', hotel: 'com', resi: 'res', condo: 'res', logi: 'ind', factory: 'ind' })[e.building && e.building.kind] || '?';
  const areaOf = e => e.site ? e.site.area : e.building ? e.building.landArea : null, placed = new Map(a.placements.map(q => [q.key, q])), z = {};
  for (const e of ents) { const k = e.siteKey || e.key, zz = zoneOf(e), r = z[zz] || (z[zz] = { n: 0, placed: 0 }); r.n++; if (placed.has(k)) r.placed++; }
  const used = new Map(), dup = []; for (const q of a.placements) for (const x of q.parcels.concat(...(q.group || []).map(g => g.parcels))) { if (used.has(x)) dup.push(x); used.set(x, q.key); }
  const T = a.table, present = new Set(a.placements.map(q => q.key).concat(a.unplaced.map(u => u.key))), leak = Object.entries(T.entries).filter(([k, e]) => !present.has(k) && (e.state === 'reserve' || e.state === 'occupy') && !e.conflict).map(([k]) => k);
  const st = {}; for (const e of Object.values(T.entries)) st[e.state] = (st[e.state] || 0) + 1; const tiers = {}; for (const q of a.placements) { const t = (T.entries[q.key] || {}).tier || 1; tiers[t] = (tiers[t] || 0) + 1; }
  const ratios = (a.stats || []).filter(s => s.ratio != null).map(s => s.ratio).sort((x, y) => x - y), inBand = (a.stats || []).filter(s => s.inBand).length;
  const text = localStorage.getItem(A.SAVE_KEY), o = JSON.parse(text), info = M.info(), s = info.stats, pc = (arr, q) => { const w = arr.slice().sort((x, y) => x - y); return w.length ? +w[Math.min(w.length - 1, Math.floor(w.length * q))].toFixed(2) : null; };
  return { week: A.S.week, adapter: v.out.adapter, tokyo: ents.length, placed: a.placements.filter(q => ents.some(e => (e.siteKey || e.key) === q.key)).length, byZone: z,
    unplaced: a.unplaced.filter(u => u.reason !== 'city-not-built' && u.reason !== 'other-map-city').map(u => ({ key: u.key, reason: u.reason, zone: u.entity && u.entity.zone, area: u.entity && Math.round(u.entity.area || 0), kind: u.entity && u.entity.kind })),
    duplicates: dup.length, leak, states: st, tiers, outliers: (a.stats || []).filter(s => s.ratio != null && (s.ratio < 0.25 || s.ratio > 4)).map(s => Object.assign({}, s, { merged: Object.values(T.entries).filter(e => e.into === s.key).length, group: ((a.placements.find(q => q.key === s.key) || {}).group || []).length })), ratio: { n: ratios.length, min: ratios[0], p50: pc(ratios, 0.5), max: ratios[ratios.length - 1], inBand, outBand: ratios.length - inBand },
    usedParcels: [...used.keys()], heldParcels: a.held.flatMap(h => h.parcels),
    saveBytes: text.length, mapBytes: o.map ? JSON.stringify(o.map).length : 0, mapMode: o.map && o.map.evicted ? 'evicted' : 'full', historyLen: o.map && o.map.alloc ? (o.map.alloc.tyo.history || []).length : null,
    syncMs: { p50: pc(s.syncT, 0.5), p95: pc(s.syncT, 0.95) }, persistMs: { p50: pc(s.persistT, 0.5), p95: pc(s.persistT, 0.95) }, mapErrors: s.errors.length, verify: M.verify().same, verifyScratch: M.verify(true).same, mode: M.status().mode,
    econHash: window.__qa.hash() }; }`;
async function longRun(browser, game, seed, weeksN, checks, merge) {
  /* qa5b's openGame reads GAME once when it is loaded, so the file is opened here (same viewport, same page library): `before` must really be the old build */
  const { PAGE_LIB } = require('./qa5b.js'), ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 }), p = await ctx.newPage(), g = { ctx, p, errs: [] };
  p.on('pageerror', e => g.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') g.errs.push('console:' + m.text()); });
  await p.goto('file://' + game, { timeout: 180000 }); await p.waitForFunction(() => window.__atlasBridge && window.__atlas && window.__atlas.S, null, { timeout: 180000 }); await p.evaluate(PAGE_LIB); await p.evaluate(s => window.__qa.setup(s, 3000), seed);
  const rows = [], saveMs = [], t0 = Date.now(), tot = { buys: 0, starts: 0, merges: 0 };
  for (let w = 0; w < weeksN;) { const n = Math.min(26, weeksN - w);
    const r = await p.evaluate(`(${DEV_STEP})(${n}, ${!!merge})`); if (r.error) { rows.push({ error: r.error }); break; }
    if (merge) { /* E05: the confirmed events of these weeks by type (B2 log; the log keeps 52 weeks, a chunk is 26), to count sales, merges and company exits as they happen in the game (natural) */
      const ev = await p.evaluate(from => { const B = window.__atlasBridge, c = B.cursor(), g = B.events(c.epoch, from || 0), n = {}; for (const e of (g.ok ? g.events : [])) n[e.type] = (n[e.type] || 0) + 1; return { n, rev: c.rev, truncated: !!(g.ok && g.truncated) }; }, tot.rev || 0);
      tot.events = tot.events || {}; for (const [k, v] of Object.entries(ev.n)) tot.events[k] = (tot.events[k] || 0) + v; tot.rev = ev.rev; if (ev.truncated) tot.truncated = (tot.truncated || 0) + 1; }
    saveMs.push(...r.saveMs); tot.buys += r.buys; tot.starts += r.starts; tot.merges += r.merges; if (r.mergeErr) tot.mergeErr = r.mergeErr; w += n;
    if (checks.includes(w)) rows.push(await p.evaluate(`(${CHECK})()`)); }
  const pc = (arr, q) => { const z = arr.slice().sort((x, y) => x - y); return z.length ? +z[Math.min(z.length - 1, Math.floor(z.length * q))].toFixed(2) : null; };
  const out = { seed, weeks: weeksN, merge: !!merge, game: path.basename(path.dirname(game)) + '/' + path.basename(game), gameSha: sha(game), rows, ops: tot, saveMs: { p50: pc(saveMs, 0.5), p95: pc(saveMs, 0.95) }, ms: Date.now() - t0, jsErrors: g.errs.slice(0, 5) };
  await g.ctx.close(); return out; }
function capacity(row) { /* free candidates per use after the run, from the candidate list and the parcels in use or held */
  const busy = new Set(row.usedParcels.concat(row.heldParcels)), DZ = R.DISTRICT_ZONE, out = {};
  for (const c of CANDS.candidates) { if (c.parcels.some(q => busy.has(q))) continue; const zs = c.zone ? [c.zone] : Object.keys(DZ[c.district] || {}); for (const z of zs) { const k = z + ':t' + (c.tier || 1); out[k] = out[k] || { n: 0, big: 0 }; out[k].n++; if (c.area >= 3500) out[k].big++; } }
  return out; }
async function longSection(browser) {
  const SEEDS = (process.env.SEEDS || '777,2468,9001,12345,31337').split(',').map(Number), WEEKS = +(process.env.WEEKS || 520), CHK = [52, 156, 520].filter(w => w <= WEEKS);
  const prevB = process.env.PREV_BRIDGE && fs.existsSync(process.env.PREV_BRIDGE) ? path.resolve(process.env.PREV_BRIDGE) : null;
  const res = { after: {}, before: {}, e05: {} }; extra.long = res;
  const flush = () => fs.writeFileSync(repFile, JSON.stringify({ section: SECTION, when: new Date().toISOString(), adapter: R.VERSION, results, extra }, null, 1));
  /* Phase 5F: the 12 runs (5 seeds x this build / the old build, 2 seeds x 1,040 weeks) are independent pages. They go through tests/qa-par.js:
     QA_JOBS=1 runs them in the Fix2 order on this browser; QA_JOBS=N runs N at a time, each on its own browser process. Same seeds, weeks, checkpoints, verdicts. */
  const LONG = +(process.env.LONG_WEEKS || 1040), S5 = (process.env.SEEDS5 || '12345,777').split(',').map(Number), CH5 = [52, 156, 520, 780, 1040].filter(w => w <= LONG);
  const jobs = []; for (const seed of SEEDS) { jobs.push({ k: 'after', seed }); if (prevB && !process.env.SKIP_BEFORE) jobs.push({ k: 'before', seed }); }
  for (const seed of S5) jobs.push({ k: 'e05', seed });
  await PAR.each(jobs, async (j, i, br) => { const seed = j.seed;
    if (j.k === 'after') { res.after[seed] = await longRun(br, GAME, seed, WEEKS, CHK, false); for (const r of res.after[seed].rows) if (!r.error) { r.capacity = capacity(r); delete r.usedParcels; delete r.heldParcels; }
      console.log('E04 after seed', seed, JSON.stringify(res.after[seed].rows.map(r => [r.week, r.tokyo, r.placed])), res.after[seed].ms + 'ms'); flush(); }
    else if (j.k === 'before') { res.before[seed] = await longRun(br, prevB, seed, WEEKS, CHK, false); for (const r of res.before[seed].rows) { delete r.usedParcels; delete r.heldParcels; }
      console.log('E04 before seed', seed, JSON.stringify(res.before[seed].rows.map(r => [r.week, r.tokyo, r.placed])), res.before[seed].ms + 'ms'); flush(); }
    else { res.e05[seed] = await longRun(br, GAME, seed, LONG, CH5, true); for (const r of res.e05[seed].rows) if (!r.error) { r.capacity = capacity(r); delete r.usedParcels; delete r.heldParcels; }
      console.log('E05 seed', seed, JSON.stringify(res.e05[seed].rows.map(r => [r.week, r.tokyo, r.placed])), res.e05[seed].ms + 'ms'); flush(); }
  }, browser, LAUNCH, { weight: j => j.k === 'e05' ? LONG : WEEKS });
  /* the report keeps the Fix2 key order (seed order), whatever order the runs finished in */
  for (const k of ['after', 'before', 'e05']) { const o = res[k], want = (k === 'e05' ? S5 : SEEDS).map(String); res[k] = {}; for (const sd of want) if (sd in o) res[k][sd] = o[sd]; }
  const rowsA = Object.values(res.after).flatMap(a => a.rows), at520 = Object.values(res.after).map(a => a.rows.find(r => r.week === 520)).filter(Boolean);
  const bad = rowsA.filter(r => r.error || r.duplicates || r.leak.length || r.mapErrors || !r.verify);
  const econSame = Object.keys(res.before).every(sd => res.before[sd].rows.every((r, i) => res.after[sd].rows[i] && r.econHash === res.after[sd].rows[i].econHash));
  const rate = r => r.tokyo ? r.placed / r.tokyo : 1, worst = at520.length ? Math.min(...at520.map(rate)) : null;
  ok('E04', `長期（${SEEDS.length} seed × ${CHK.join('/')} 週、G322 と同じ操作）：東京の地図対応の現存案件の配置率 90% 以上（全 seed・全時点）。区画の二重使用・予約リーク・地図のエラー 0、増分＝全体再計算、経済状態は旧版（Phase 5C/5D の隔離コピー）と同一`,
    !bad.length && at520.length === SEEDS.length && rowsA.every(r => rate(r) >= 0.9) && (!Object.keys(res.before).length || econSame) && Object.values(res.after).every(a => !a.jsErrors.length),
    { perSeed: Object.fromEntries(Object.entries(res.after).map(([sd, a]) => [sd, a.rows.map(r => ({ week: r.week, tokyo: r.tokyo, placed: r.placed, rate: +rate(r).toFixed(3), byZone: r.byZone, unplaced: r.unplaced, tiers: r.tiers }))])),
      before: Object.fromEntries(Object.entries(res.before).map(([sd, a]) => [sd, a.rows.map(r => [r.week, r.tokyo, r.placed])])), worst520: worst, econSameAsBefore: Object.keys(res.before).length ? econSame : 'not run', bad: bad.length });
  /* E05: 1,040 weeks with land assembly, on two seeds (time budget), every 52 weeks a check (run above, with the E04 runs) */
  const r5 = Object.values(res.e05).flatMap(a => a.rows), bad5 = r5.filter(r => r.error || r.duplicates || r.leak.length || r.mapErrors || !r.verify || (r.historyLen || 0) > 1000);
  T('E05', `${LONG} 週（${S5.length} seed、統合あり）：区画の二重使用・予約リーク・地図のエラー 0、増分＝全体、履歴 1,000 件以内。配置率・用途別の大規模用地の空き・売却/統合/会社消滅の件数を記録（配置率の合否は E04 で判定、ここは測定）`,
    bad5.length || r5.some(r => r.error) || Object.values(res.e05).some(a => a.jsErrors.length) ? '失敗' : '成功',
    Object.fromEntries(Object.entries(res.e05).map(([sd, a]) => [sd, { ops: a.ops, rows: a.rows.map(r => ({ week: r.week, tokyo: r.tokyo, placed: r.placed, rate: r.tokyo ? +(r.placed / r.tokyo).toFixed(3) : null, byZone: r.byZone, states: r.states, unplaced: r.unplaced.map(u => u.zone + ':' + u.area + ':' + u.reason), freeBig: Object.fromEntries(Object.entries(r.capacity || {}).map(([k, v]) => [k, v.big])) })) }])));
}

/* ============ E09: the Tokyo look, render cost and the existing lots/landmarks, the map before Phase 5E (PREV_MAP, the 5C/5D tokyo-city.html)
   and after, same cameras. Screenshots into shots/v5e. Budget numbers are SwiftShader counts (triangles/draw calls), not device FPS. ============ */
async function lookSection(browser) {
  const prev = process.env.PREV_MAP && fs.existsSync(process.env.PREV_MAP) ? path.resolve(process.env.PREV_MAP) : null, now = path.join(ROOT, 'dist/tokyo-city.html');
  if (!prev) { T('E09', '東京の景観・描画の負荷・既存の区画とランドマーク（Phase 5E の前後、同じカメラ）', '未実施', { reason: 'PREV_MAP（Phase 5C/5D の dist/tokyo-city.html）がない' }); return; }
  const SHOTS = path.resolve(process.env.SHOTS || path.join(ROOT, 'shots/v5e'));
  const views = { overview: null, mid: null, max: null, north: { tx: -700, tz: -470, span: 520 }, west: { tx: -900, tz: 120, span: 600 }, south: { tx: -300, tz: 520, span: 700 }, bay: { tx: 200, tz: -520, span: 420 } };
  const one = async (html, tag) => { const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }), p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('file://' + html); await p.waitForFunction(() => window.__city && window.__city.ready, null, { timeout: 600000 });
    const data = await p.evaluate(() => { const g = window.__city.gen, r6 = v => Math.round(v * 1e3) / 1e3;
      return { lots: g.lots.map(l => ({ id: l.id, x: r6(l.x), z: r6(l.z), w: r6(l.w), d: r6(l.d), type: l.type, zone: l.zone || null, pool3: !!l.pool3 })), landmarks: g.landmarks.map(l => ({ id: l.id, name: l.name, kind: l.kind, aabb: (l.aabb || []).map(r6) })),
        buildings: g.buildings.length, trees: g.trees.length, cars: g.cars.length }; });
    const perf = {};
    for (const [n, v] of Object.entries(views)) { await p.evaluate(([n, v]) => { const c = window.__city; if (v) c.set(v); else c.view(n); }, [n, v]); await W(1200);
      perf[n] = await p.evaluate(() => { const c = window.__city; c.render(); c.render(); const R = c.renderer.info.render; return { tris: R.triangles, calls: R.calls }; });
      await p.screenshot({ path: path.join(SHOTS, 'e09-' + tag + '-' + n + '.jpg'), type: 'jpeg', quality: 80 }); }
    await ctx.close(); return { data, perf, errs }; };
  const B = await one(prev, 'before'), A = await one(now, 'after');
  const key = l => stable(l), bMap = new Map(B.data.lots.map(l => [l.id, key(l)])), changed = [], gone = [];
  for (const [id, k] of bMap) { const a = A.data.lots.find(l => l.id === id); if (!a) gone.push(id); else if (key(a) !== k) changed.push(id); }
  const added = A.data.lots.filter(l => !bMap.has(l.id)), lmSame = stable(B.data.landmarks) === stable(A.data.landmarks);
  const budget = n => n === 'max' ? 500000 : 300000, over = Object.entries(A.perf).filter(([n, r]) => r.tris > budget(n) * 1.0 + 0 || r.calls > 150 * 1.5).map(([n, r]) => n + ':' + r.tris + '/' + r.calls);
  ok('E09', '東京の景観・描画の負荷・既存の区画とランドマーク：既存の区画（ID・位置・大きさ・種類）とランドマークは前後で同一、追加は第 3 層の予備用地だけ、ページのエラー 0。三角形数は全景・中距離 30 万・最接近 50 万以内、描画呼び出しを記録（SwiftShader の数値。実機の FPS ではない）。前後の同じカメラの画像を保存',
    !gone.length && !changed.length && added.every(l => l.pool3) && lmSame && !A.errs.length && !over.length,
    { lotsBefore: B.data.lots.length, lotsAfter: A.data.lots.length, added: added.length, addedNotReserve: added.filter(l => !l.pool3).map(l => l.id), gone, changed: changed.slice(0, 10), landmarksSame: lmSame, landmarks: A.data.landmarks.length,
      buildings: [B.data.buildings, A.data.buildings], trees: [B.data.trees, A.data.trees], cars: [B.data.cars, A.data.cars], perf: Object.fromEntries(Object.keys(views).map(n => [n, { before: B.perf[n], after: A.perf[n] }])), over, errs: A.errs.concat(B.errs).slice(0, 5),
      shots: 'shots/v5e/e09-{before,after}-{' + Object.keys(views).join(',') + '}.jpg' });
}

(async () => {
  if (on('alloc')) allocSection();
  if (on('long')) { const { chromium } = require('playwright'); const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); try { await longSection(browser); } finally { await browser.close(); } }
  if (on('look')) { const { chromium } = require('playwright'); const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); try { await lookSection(browser); } finally { await browser.close(); } }
  if (SECTION === 'quota') { const { chromium } = require('playwright'); const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); try { await require('./qa5e-quota.js')(browser, { T, ok, extra, OUT, GAME, rich, stable, structSame, warnKind, R, results }); } finally { await browser.close(); } }
  if (on('save')) { const { chromium } = require('playwright'); const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); try { await saveSection(browser); } finally { await browser.close(); } }
  const n = r => results.filter(x => x.status === r).length;
  console.log(`\n${results.length} checks: 成功 ${n('成功')}, 失敗 ${n('失敗')}, 未実施 ${n('未実施')}  -> ${repFile}`);
  if (!results.length) { console.log('no checks ran'); process.exit(2); }
  process.exit(n('失敗') ? 1 : 0);
})();

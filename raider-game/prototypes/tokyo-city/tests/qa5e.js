#!/usr/bin/env node
/* Phase 5E — Tokyo's remaining map issues: tier-3 large sites, the allocator's tier order, map-data preservation when storage is full.
   node tests/qa5e.js [all|alloc|save|long]
   env: GAME (bridge copy, default dist/atlas-rev85-bridge.html), OUT (default shots/v5e/qa), SEEDS, WEEKS (long runs)
   alloc: pure Node (E01-E03 + the synthetic cases of the instruction §3.2); save: browser (E06-E08); long: browser (E04/E05).
   Results are 成功 / 失敗 / 未実施. A "HARNESS" step calls the game's OWN function or a QA-only knob and is reported as such. */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execSync } = require('child_process');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.resolve(process.env.OUT || path.join(ROOT, 'shots/v5e/qa')); fs.mkdirSync(OUT, { recursive: true });
const R = require(path.join(ROOT, 'src/econ-rev85-readonly.js'));
const SECTION = process.argv[2] || 'all';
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
    other.alloc.placements.length === 1 && other.alloc.unplaced.some(u => u.key === 'site:Lnyc1' && u.reason === 'city-not-built') && otherTbl.ok === false && otherTbl.error === 'table-city-mismatch'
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

(async () => {
  if (on('alloc')) allocSection();
  const n = r => results.filter(x => x.status === r).length;
  console.log(`\n${results.length} checks: 成功 ${n('成功')}, 失敗 ${n('失敗')}, 未実施 ${n('未実施')}  -> ${repFile}`);
  if (!results.length) { console.log('no checks ran'); process.exit(2); }
  process.exit(n('失敗') ? 1 : 0);
})();

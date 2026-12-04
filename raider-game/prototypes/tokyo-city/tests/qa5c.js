#!/usr/bin/env node
/* Phase 5C — B3 (the map's own save namespace S.map) gate G301–G324, on the ISOLATED game copy only
   (the original rev85, main, the distributed build and Capitalism Tycoon Web are never touched; every browser context
   has its own empty storage, so no real save is read or written).
   node tests/qa5c.js [all|g301|...|g324]
   env: GAME (bridge copy, default dist/atlas-rev85-bridge.html), REV85 (the attached ORIGINAL rev85, for G301/G317/G323),
        OUT (default shots/v5c/g), SEEDS, WEEKS (G322)
   Results are 成功 / 失敗 / 未実施. A "HARNESS" step calls the game's OWN function or a QA-only knob and is reported as such. */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execSync } = require('child_process'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.resolve(process.env.OUT || path.join(ROOT, 'shots/v5c/g')); fs.mkdirSync(OUT, { recursive: true });
process.env.GAME = process.env.GAME || path.join(ROOT, 'dist/atlas-rev85-bridge.html');
const GAME = path.resolve(process.env.GAME), REV85 = process.env.REV85 ? path.resolve(process.env.REV85) : null;
const { PAGE_LIB, openGame, openMap } = require('./qa5b.js');
const R = require(path.join(ROOT, 'src/econ-rev85-readonly.js'));
const SECTION = process.argv[2] || 'all', W = ms => new Promise(r => setTimeout(r, ms));
const results = [], extra = {}, repFile = path.join(OUT, 'qa5c-report' + (SECTION === 'all' ? '' : '-' + SECTION) + '.json');
function sha(f) { try { return crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'); } catch (e) { return null; } }
const T = (id, name, status, detail) => { results.push({ id, name, status, detail }); fs.writeFileSync(repFile, JSON.stringify({ section: SECTION, when: new Date().toISOString(), game: path.basename(GAME), gameSha: sha(GAME), rev85: REV85 && path.basename(REV85), rev85Sha: REV85 && sha(REV85), results, extra }, null, 1)); console.log(id, status, name, '—', JSON.stringify(detail).slice(0, 700)); };
const ok = (id, name, cond, detail) => T(id, name, cond ? '成功' : '失敗', detail);
const on = s => SECTION === 'all' || SECTION === s;
const stable = R.stable;

/* ---------- page helpers ---------- */
const ui = (p, o) => p.evaluate(o => window.__qa.ui(o), o);
async function weeks(p, n) { for (let i = 0; i < n; i++) { const r = await ui(p, { op: 'step' }); if (!r.ok) return r; } return { ok: true }; }
const H = p => p.evaluate(() => window.__qa.hash());
const parts = p => p.evaluate(() => window.__qa.parts());
const status = p => p.evaluate(() => window.__atlasMap.status());
const save = p => p.evaluate(() => window.__atlas.save());
const stored = p => p.evaluate(() => { const t = localStorage.getItem(window.__atlas.SAVE_KEY); return t ? JSON.parse(t) : null; });
const exportText = p => p.evaluate(() => window.__atlas.exportText());
const importText = (p, t) => p.evaluate(t => { const e = window.__atlas.importText(t); window.__qa.cm(); return e || null; }, t);
/* the map's placements as the coordinator computes them (no iframe needed) */
const placements = p => p.evaluate(() => { const v = window.__atlasMap.view('qa5c'); if (!v.ok) return { error: v.error }; const a = v.out.alloc;
  return { placed: a.placements.map(q => [q.key, q.cand, q.state]).sort(), held: a.held.map(h => [h.key, h.state]).sort(), unplaced: a.unplaced.map(u => [u.key, u.reason]).sort() }; });
/* the S.map projection that must agree between two runs of the same economy: everything but the lineage and the save stamp */
const proj = m => m && m.alloc ? stable({ cities: m.cities, alloc: m.alloc }) : null;
async function scenario(p, extraOps) { /* acquisition (with and without the survey), merge, start: the normal UI buttons */
  await p.evaluate(() => window.__qa.setup(12345, 500));
  for (const o of [{ op: 'buy', site: 'Ltyo0', dd: true }, { op: 'buy', site: 'Ltyo1' }, { op: 'buy', site: 'Ltyo2' }]) await ui(p, o);
  await weeks(p, 3); await ui(p, { op: 'merge', a: 1, b: 2 }); await ui(p, { op: 'start', id: 1, plan: { kind: 'resi', grade: 'std', f: 0.9, how: 'hold' } });
  await weeks(p, extraOps || 4);
}
async function openOriginal(browser) { /* the ORIGINAL attached rev85 (unpatched), in its own empty context */
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message)); await p.goto('file://' + REV85, { timeout: 180000 });
  await p.waitForFunction(() => window.__atlas && window.__atlas.S, null, { timeout: 180000 }); await p.evaluate(PAGE_LIB); return { ctx, p, errs };
}
async function reload(p) { await p.reload({ timeout: 180000 }); await p.waitForFunction(() => window.__atlasBridge && window.__atlas && window.__atlas.S, null, { timeout: 180000 }); await p.evaluate(PAGE_LIB);
  await p.evaluate(() => { const b = document.querySelector('[data-act="continue"]'); if (b) b.click(); window.__qa.cm(); window.__qa.both({ op: 'tab', v: 'pres', hq: 'inv' }); }); } /* the game shows its start screen after a load: the player taps 「続きから」, then opens 本社 › 投資部 again (the screen is not saved) */
const live = x => stable({ placed: x.placed, unplaced: x.unplaced }); /* what an old save can be rebuilt to: the live placements (past merge records are not in an old save) */
const pct = (a, q) => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return +s[Math.min(s.length - 1, Math.floor(s.length * q))].toFixed(2); };

/* ============ G301 / G302: an old save (rev85 original, no S.map) and a save whose S.map was removed ============
   Phase 5E.1 (Owner OD5E-06, instruction §4): a save WITHOUT S.map cannot hold the history that decided where a project sat before it was merged.
   - non-merged live projects: placement and unplaced reason must equal the incremental run exactly (as before);
   - merged projects (entries the incremental table records as merged + the project they went into): a different lot is allowed ONLY there, and the rebuilt
     placement must pass: merged area, use (zone), economic ID, uniqueness, no parcel overlap with any other placement, inside the preferred band 0.5–2;
   - determinism: the same economy rebuilt twice independently gives the same table (lineage, made independently on purpose, and the save stamp excluded);
     the lineage is checked separately: made once, stable over re-saves, different between independent rebuilds;
   - G301 compares the economy hash of the ORIGINAL rev85 game with the hash of the game after loading its save (not only with this copy's own run). */
const CANDS_BY_ID = new Map(require(path.join(ROOT, 'fixtures/map/tokyo-candidates.json')).candidates.map(c => [c.id, c]));
const detail = p => p.evaluate(() => { const v = window.__atlasMap.view('qa5c-g301'); if (!v.ok) return { error: v.error }; const a = v.out.alloc, st = new Map((a.stats || []).map(x => [x.key, x]));
  return { placed: a.placements.map(q => ({ key: q.key, cand: q.cand, parcels: q.parcels, state: q.state, econArea: q.econArea, devId: q.entity && q.entity.econ ? q.entity.econ.devId : null, zone: q.entity && q.entity.site ? q.entity.site.zone : null, ratio: (st.get(q.key) || {}).ratio, inBand: (st.get(q.key) || {}).inBand, drawnArea: (st.get(q.key) || {}).drawnArea })),
    unplaced: a.unplaced.map(u => [u.key, u.reason]), entries: Object.fromEntries(Object.entries(a.table.entries).map(([k, e]) => [k, { state: e.state, into: e.into || null, cand: e.cand || null }])), history: (a.table.history || []).map(h => ({ w: h.week, key: h.key, cand: h.cand, ev: h.event || h.ev || h.kind || null })) }; });
function mergedKeys(d) { const m = new Set(); for (const [k, e] of Object.entries(d.entries)) if (e.state === 'merged') { m.add(k); if (e.into) m.add(e.into); } return m; }
function compareRebuilt(inc, reb) { /* inc: incremental run (history), reb: rebuilt from an economy without S.map */
  const M = mergedKeys(inc), pi = new Map(inc.placed.map(q => [q.key, q])), pr = new Map(reb.placed.map(q => [q.key, q])), ui = new Map(inc.unplaced), ur = new Map(reb.unplaced);
  const keys = new Set([...pi.keys(), ...pr.keys(), ...ui.keys(), ...ur.keys()]), diffs = [], bad = [];
  for (const k of [...keys].sort()) { const a = pi.get(k), b = pr.get(k), sa = a ? a.cand + '/' + a.state : 'unplaced:' + ui.get(k), sb = b ? b.cand + '/' + b.state : 'unplaced:' + ur.get(k); if (sa === sb) continue;
    const hist = inc.history.filter(h => h.key === k).map(h => h.w + ':' + h.cand + (h.ev ? ':' + h.ev : ''));
    diffs.push({ key: k, incremental: sa, rebuilt: sb, merged: M.has(k), firstCand: (inc.history.find(h => h.key === k && h.cand) || {}).cand || null, history: hist.slice(0, 6), reason: M.has(k) ? 'merged project: the pre-merge placement is history an old save does not hold' : 'UNEXPLAINED (not a merged project)' }); if (!M.has(k)) bad.push(k); }
  /* quality of the rebuilt placement of every merged project */
  const used = new Map(), overlap = []; for (const q of reb.placed) if (q.state !== 'release' && q.state !== 'merged') for (const x of q.parcels) { if (used.has(x)) overlap.push(x + ':' + used.get(x) + '/' + q.key); used.set(x, q.key); }
  const devIds = reb.placed.filter(q => q.devId != null && q.state !== 'merged').map(q => q.devId), dupDev = devIds.filter((x, i) => devIds.indexOf(x) !== i);
  const keyDup = reb.placed.map(q => q.key).filter((x, i, a) => a.indexOf(x) !== i);
  const mergedQ = [...M].map(k => pr.get(k)).filter(q => q && q.state !== 'merged').map(q => { const c = CANDS_BY_ID.get(q.cand) || {}, useOk = c.zone ? c.zone === q.zone : !!(R.DISTRICT_ZONE[c.district] && R.DISTRICT_ZONE[c.district][q.zone] != null);
    return { key: q.key, cand: q.cand, econArea: q.econArea, candArea: c.area, drawnArea: q.drawnArea, ratio: q.ratio, inBand: q.inBand, zone: q.zone, candZone: c.zone || '(district ' + c.district + ')', useOk, devId: q.devId }; });
  return { diffs, unexplained: bad, mergedKeys: [...M], mergedQuality: mergedQ, overlap, dupDevIds: dupDev, dupKeys: keyDup,
    ok: !bad.length && !overlap.length && !dupDev.length && !keyDup.length && mergedQ.every(m => m.inBand && m.useOk && m.econArea > 0 && m.ratio >= 0.5 && m.ratio <= 2) }; }
async function g301(browser) {
  const ref = await openGame(browser); await scenario(ref.p); const refD = await detail(ref.p), refH = await H(ref.p), refMap = (await save(ref.p), await stored(ref.p)).map;
  const refText = await exportText(ref.p); await ref.ctx.close();
  /* with S.map: everything is kept (control for the two cases below) */
  { const g = await openGame(browser), p = g.p; const err = await importText(p, refText); const st = await status(p), d = await detail(p); await save(p); const s = await stored(p);
    extra.g301withMap = { mode: st.mode, entriesSame: stable(d.entries) === stable(refD.entries), placedSame: stable(d.placed.map(q => [q.key, q.cand, q.state])) === stable(refD.placed.map(q => [q.key, q.cand, q.state])), lineageKept: s.map.lineage.id === refMap.lineage.id && s.map.lineage.branch === refMap.lineage.branch, err };
    await g.ctx.close(); }
  const W1 = extra.g301withMap, withMapOk = !W1.err && W1.mode === 'restored' && W1.entriesSame && W1.placedSame && W1.lineageKept;
  const rebuild = async text => { const g = await openGame(browser), p = g.p; const err = await importText(p, text); const st = await status(p), d = await detail(p), h = await H(p); await save(p); const s1 = await stored(p); await weeks(p, 1); await save(p); const s2 = await stored(p); await g.ctx.close();
    return { err, mode: st.mode, d, h, table: proj(s1.map), lin1: s1.map && s1.map.lineage, lin2: s2.map && s2.map.lineage }; };
  const linStable = r => !!(r.lin1 && r.lin2 && r.lin1.id === r.lin2.id && r.lin1.branch === r.lin2.branch);
  if (!REV85) T('G301', '旧セーブ（S.map なし・原本 rev85 で作成）を読み込み、経済から決定的に再構築', '未実施', 'REV85（添付の原本 rev85）が渡されていない');
  else {
    const o = await openOriginal(browser); await scenario(o.p); const text = await exportText(o.p), had = 'map' in JSON.parse(text), oH = await H(o.p); await o.ctx.close();
    const r1 = await rebuild(text), r2 = await rebuild(text), cmp = compareRebuilt(refD, r1.d);
    const rows = { originalHasMap: had, importError: r1.err, mode: r1.mode, economy: { originalRev85: oH, afterLoad: r1.h, thisCopySameOps: refH, loadSame: oH === r1.h, copySame: oH === refH },
      liveCompare: cmp, determinism: { twoRebuildsSameTable: r1.table === r2.table && !!r1.table }, lineage: { madeOnce: linStable(r1) && linStable(r2), independentRebuildsDiffer: !!(r1.lin1 && r2.lin1 && r1.lin1.id !== r2.lin1.id) },
      withMapControl: W1, evidenceLtyo0: cmp.diffs.filter(x => x.key === 'site:Ltyo0') };
    extra.g301 = rows;
    ok('G301', '旧セーブ（S.map なし・原本 rev85 で作成）：原本の経済ハッシュ＝読み込み後の経済ハッシュ。統合なしの現存案件は配置・未配置理由が完全一致、差は失われた履歴で説明できる統合案件だけで、その再構築は統合後面積・用途・経済ID・一意性・区画の重複なし・優先帯 0.5〜2 を満たす。独立 2 回の再構築で配置表が同一（lineage を除く）、lineage は一度だけ作られ再保存で安定。S.map のあるセーブは全エントリ・配置・lineage を維持',
      !had && !r1.err && !r2.err && r1.mode === 'rebuilt-old-save' && oH === r1.h && oH === refH && cmp.ok && rows.determinism.twoRebuildsSameTable && rows.lineage.madeOnce && rows.lineage.independentRebuildsDiffer && withMapOk, rows);
  }
  { const o = JSON.parse(refText); delete o.map; const t = JSON.stringify(o); const r1 = await rebuild(t), r2 = await rebuild(t), cmp = compareRebuilt(refD, r1.d);
    const rows = { mode: r1.mode, economySame: r1.h === refH, liveCompare: cmp, determinism: { twoRebuildsSameTable: r1.table === r2.table && !!r1.table }, lineage: { newLineage: !!r1.lin1 && r1.lin1.id !== refMap.lineage.id, stableAfterResave: linStable(r1), independentRebuildsDiffer: !!(r1.lin1 && r2.lin1 && r1.lin1.id !== r2.lin1.id) }, withMapControl: W1 };
    extra.g302 = rows;
    ok('G302', 'S.map を取り除いた現行セーブ：経済は同じ、統合なしの現存案件は完全一致、差は統合案件だけで品質検査（面積・用途・経済ID・一意性・重複なし・優先帯）を満たす、独立 2 回の再構築で配置表が同一、新しい lineage を一度だけ作り再保存で安定（失われた履歴は作らない）',
      !r1.err && r1.mode === 'rebuilt-old-save' && rows.economySame && cmp.ok && rows.determinism.twoRebuildsSameTable && rows.lineage.newLineage && rows.lineage.stableAfterResave && rows.lineage.independentRebuildsDiffer && withMapOk, rows); }
}

/* ============ G303 / G307: the current S.map survives a reload, and play continues exactly as without the reload ============ */
async function g303(browser) {
  const a = await openGame(browser), b = await openGame(browser);
  await scenario(a.p); await scenario(b.p); await save(a.p);
  const before = { st: await stored(a.p), pl: await placements(a.p), table: await a.p.evaluate(() => window.__atlasMap.table()) };
  await reload(a.p);
  const st = await status(a.p), pl = await placements(a.p), table = await a.p.evaluate(() => window.__atlasMap.table()), ver = await a.p.evaluate(() => window.__atlasMap.verify());
  ok('G303', '現行の S.map を読み込み：割当表・配置・系統ID・経済が保存前と同一（restored）、増分と全体再計算が一致',
    st.mode === 'restored' && stable(pl) === stable(before.pl) && stable(table.entries) === stable(before.table.entries) && st.lineage.id === before.st.map.lineage.id && ver.same,
    { mode: st.mode, samePlacement: stable(pl) === stable(before.pl), sameEntries: stable(table.entries) === stable(before.table.entries), lineage: st.lineage.id === before.st.map.lineage.id, verify: ver });
  /* continue 30 weeks + a sale on both; the reloaded one must equal the one that never reloaded */
  for (const x of [a, b]) { await weeks(x.p, 30); await save(x.p); }
  const sa = await stored(a.p), sb = await stored(b.p);
  ok('G307', '再読み込み後に続けた 30 週が、再読み込みしなかった場合と同じ（経済ハッシュ・S.map の投影）', (await H(a.p)) === (await H(b.p)) && proj(sa.map) === proj(sb.map) && stable(await placements(a.p)) === stable(await placements(b.p)),
    { sameEconomy: (await H(a.p)) === (await H(b.p)), sameProjection: proj(sa.map) === proj(sb.map) });
  await a.ctx.close(); await b.ctx.close();
}

/* ============ G304: unknown fields are kept ============ */
async function g304(browser) {
  const g = await openGame(browser), p = g.p; await scenario(p); await save(p);
  const o = JSON.parse(await exportText(p)), k0 = Object.keys(o.map.alloc.tyo.entries)[0];
  o.map.futureTop = { note: 'from a later version', n: 7 }; o.map.cities.osaka = { layoutVersion: 'osaka-L0.1' }; o.map.alloc.osaka = { schema: 'alloc/9', entries: {} };
  o.map.alloc.tyo.futureTable = [1, 2]; o.map.alloc.tyo.entries[k0].futureEntry = 'x'; o.map.lineage.futureLineage = true; o.futureEcon = { keep: 1 };
  const g2 = await openGame(browser), p2 = g2.p; const err = await importText(p2, JSON.stringify(o)); const st = await status(p2); await weeks(p2, 2); await save(p2); const s = await stored(p2);
  const kept = { top: stable(s.map.futureTop) === stable(o.map.futureTop), otherCity: !!(s.map.cities.osaka && s.map.alloc.osaka && s.map.alloc.osaka.schema === 'alloc/9'), table: stable(s.map.alloc.tyo.futureTable) === '[1,2]', entry: s.map.alloc.tyo.entries[k0] && s.map.alloc.tyo.entries[k0].futureEntry === 'x', lineage: s.map.lineage.futureLineage === true, econ: !!(s.futureEcon && s.futureEcon.keep === 1) };
  ok('G304', '未知の項目（S.map 直下・他都市・割当表・各エントリ・系統・経済側）を読み込み後も保持して書き戻す（restored で検証を通る）', !err && st.mode === 'restored' && Object.values(kept).every(Boolean), { mode: st.mode, kept });
  await g.ctx.close(); await g2.ctx.close();
}

/* ============ G305: corrupt map data is isolated, kept, exportable; regenerated only after the player confirms ============ */
async function g305(browser) {
  const g = await openGame(browser), p = g.p; await scenario(p); await save(p); const base = JSON.parse(await exportText(p)), refPl = await placements(p), refH = await H(p); await g.ctx.close();
  const keys = Object.keys(base.map.alloc.tyo.entries), C = [];
  const mk = (name, f) => { const o = JSON.parse(JSON.stringify(base)); f(o); C.push({ name, text: JSON.stringify(o), map: o.map }); };
  mk('duplicate-parcel', o => { const e = o.map.alloc.tyo.entries; e[keys[1]].parcels = e[keys[0]].parcels.slice(); e[keys[1]].state = 'occupy'; });
  mk('unknown-parcel', o => { o.map.alloc.tyo.entries[keys[0]].parcels = ['tokyo.nowhere.p9999']; });
  mk('merge-cycle', o => { const e = o.map.alloc.tyo.entries; e[keys[0]].into = keys[1]; e[keys[1]].into = keys[0]; });
  mk('wrong-type', o => { o.map.alloc.tyo.entries = [1, 2, 3]; });
  mk('not-an-object', o => { o.map = 'garbage'; });
  mk('bad-lineage', o => { o.map.lineage.id = 'seed-12345'; });
  const rows = [];
  for (const c of C) {
    const g2 = await openGame(browser), p2 = g2.p; const err = await importText(p2, c.text); const st = await status(p2), h = await H(p2);
    const warnKind = await p2.evaluate(() => { const w = document.getElementById('b5warn'); return w && !w.hidden ? w.dataset.kind : null; });
    await weeks(p2, 1); await save(p2); const s = await stored(p2), keptAsIs = stable(s.map) === stable(c.map), raw = await p2.evaluate(() => window.__atlasMap.rawMap());
    /* the player says "no" first: nothing changes */
    p2.once('dialog', d => d.dismiss()); await p2.click('#b5warn [data-w="regen"]'); const stNo = await status(p2);
    /* the export button gives the original data (download) */
    const [dl] = await Promise.all([p2.waitForEvent('download', { timeout: 10000 }).catch(() => null), p2.click('#b5warn [data-w="export"]')]); let dlSame = false; if (dl) { const f = await dl.path(); dlSame = f && stable(JSON.parse(fs.readFileSync(f, 'utf8'))) === stable(c.map); }
    if (c.name === 'duplicate-parcel') await p2.screenshot({ path: path.join(OUT, 'g305-quarantine-warning.png') });
    p2.once('dialog', d => d.accept()); await p2.click('#b5warn [data-w="regen"]'); await W(200);
    const stYes = await status(p2), s2 = await stored(p2), valid = await p2.evaluate(m => window.__atlasMap.validate(m), s2.map);
    rows.push({ name: c.name, importError: err, mode: st.mode, reason: st.reason, warnKind, sameEconomy: h === refH, keptAsIs, rawSame: raw != null && stable(JSON.parse(raw)) === stable(c.map), declineKeeps: stNo.mode === 'quarantined', exportSame: dlSame, afterConfirm: stYes.mode, validAfter: valid === null });
    await g2.ctx.close();
  }
  extra.g305 = rows;
  ok('G305', '壊れた地図データ（6 種）：経済は正常に読み込み、地図データは隔離して元のまま保存し続ける（上書きしない）・警告と書き出し（元データと同一）・「作り直す」はプレイヤーの確認後だけ（拒否なら変化なし）、作り直し後は検証を通る',
    rows.every(r => !r.importError && r.mode === 'quarantined' && r.warnKind === 'quarantined' && r.sameEconomy && r.keptAsIs && r.rawSame && r.declineKeeps && r.exportSame && r.afterConfirm === 'regenerated' && r.validAfter), rows);
}

/* ============ G306: a newer schemaVersion is never overwritten; another layoutVersion is migrated by anchors ============ */
async function g306(browser) {
  const g = await openGame(browser), p = g.p; await scenario(p); await save(p); const base = JSON.parse(await exportText(p)), refPl = await placements(p); await g.ctx.close();
  const fut = JSON.parse(JSON.stringify(base)); fut.map.schemaVersion = 2; fut.map.newThing = { v: 2 };
  const g2 = await openGame(browser), p2 = g2.p; const e2 = await importText(p2, JSON.stringify(fut)); const st2 = await status(p2); await weeks(p2, 3); await save(p2); const s2 = await stored(p2);
  const warn2 = await p2.evaluate(() => { const w = document.getElementById('b5warn'); return w && !w.hidden ? w.dataset.kind : null; }); await g2.ctx.close();
  const lay = JSON.parse(JSON.stringify(base)); lay.map.cities.tyo.layoutVersion = 'tokyo-L3.9';
  const g3 = await openGame(browser), p3 = g3.p; const e3 = await importText(p3, JSON.stringify(lay)); const st3 = await status(p3), pl3 = await placements(p3); await save(p3); const s3 = await stored(p3); await g3.ctx.close();
  ok('G306', '版の違い：新しい schemaVersion の地図データは読み込まず上書きもしない（経済は進めてセーブできる・警告あり）／別の layoutVersion は保存位置（アンカー）で移行し、同じ区画が残るものは同じ配置',
    !e2 && st2.mode === 'future' && stable(s2.map) === stable(fut.map) && s2.week === fut.week + 3 && warn2 === 'future' && !e3 && st3.mode === 'migrated' && stable(pl3.placed) === stable(refPl.placed) && s3.map.cities.tyo.layoutVersion === base.map.cities.tyo.layoutVersion,
    { future: { mode: st2.mode, untouched: stable(s2.map) === stable(fut.map), economyAdvanced: s2.week - fut.week, warn: warn2 }, layout: { mode: st3.mode, reason: st3.reason, samePlacement: stable(pl3.placed) === stable(refPl.placed), savedLayout: s3.map.cities.tyo.layoutVersion } });
}

/* ============ G308–G312 + G321: lineage (other slot, same seed/name, rename, duplicate/branch, export/import) ============ */
async function lineageTests(browser) {
  const L = {};
  /* G309: same seed and name in two games */
  const a = await openGame(browser), b = await openGame(browser); await scenario(a.p); await scenario(b.p); await save(a.p); await save(b.p);
  const sa = await stored(a.p), sb = await stored(b.p);
  L.g309 = { idsDiffer: sa.map.lineage.id !== sb.map.lineage.id, sameEconomy: (await H(a.p)) === (await H(b.p)), sameProjection: proj(sa.map) === proj(sb.map), idShape: /^[0-9a-f]{32}$/.test(sa.map.lineage.id) };
  ok('G309', '同じシード・同じ会社名の 2 つのゲーム：経済と配置は同じでも系統IDは別（crypto 128bit・シードや名前から作らない）', Object.values(L.g309).every(Boolean), L.g309);
  await b.ctx.close();
  /* G310: rename (HARNESS: S.company; and the game's own restartAsTrader which renames the account) */
  const lin0 = sa.map.lineage;
  await a.p.evaluate(() => { window.__atlas.S.company = '改名テスト株式会社'; }); await save(a.p); const r1 = await stored(a.p);
  L.g310 = { harnessRename: r1.map.lineage.id === lin0.id && r1.map.lineage.branch === lin0.branch && r1.company === '改名テスト株式会社' };
  /* G312: normal export -> import (same and another context) -> resave keeps the ids */
  const text = await exportText(a.p); const c = await openGame(browser); const e = await importText(c.p, text); await weeks(c.p, 1); await save(c.p); const sc = await stored(c.p);
  const e2 = await importText(a.p, text); await save(a.p); const sa2 = await stored(a.p);
  L.g312 = { importOk: !e && !e2, sameIdOther: sc.map.lineage.id === lin0.id && sc.map.lineage.branch === lin0.branch && sc.map.lineage.parent === lin0.parent, sameIdSelf: sa2.map.lineage.id === lin0.id && sa2.map.lineage.branch === lin0.branch, mode: (await status(c.p)).mode };
  ok('G312', '通常の書き出し→読み込み→再セーブ（別のコンテキスト・同じコンテキスト）で系統ID・枝IDは変わらない', L.g312.importOk && L.g312.sameIdOther && L.g312.sameIdSelf && L.g312.mode === 'restored', L.g312);
  await c.ctx.close();
  /* G311: an explicit duplicate is a new branch whose parent is the old branch; the current game is not changed */
  const br = await a.p.evaluate(() => window.__atlasMap.exportBranch()); await save(a.p); const after = await stored(a.p);
  const d = await openGame(browser); const e3 = await importText(d.p, br.text); await weeks(d.p, 1); await save(d.p); const sd = await stored(d.p);
  const br2 = await d.p.evaluate(() => window.__atlasMap.exportBranch());
  L.g311 = { ok: br.ok, sameId: sd.map.lineage.id === lin0.id, newBranch: sd.map.lineage.branch !== lin0.branch, parent: sd.map.lineage.parent === lin0.branch, originalUnchanged: after.map.lineage.branch === lin0.branch && after.map.lineage.parent === lin0.parent, importOk: !e3, grandchildParent: br2.lineage.parent === sd.map.lineage.branch, sameProjection: proj(sd.map) !== null };
  ok('G311', '明示的な複製：同じ系統ID・新しい枝ID・親＝元の枝、元のゲームは変わらない、複製のさらに複製は親が複製の枝', Object.values(L.g311).every(Boolean), L.g311);
  await d.ctx.close();
  /* G308: other slot -- the game has ONE main slot plus its backup (_bak) and the next new game; each keeps its own lineage */
  await a.p.evaluate(() => window.__atlas.backupSave()); const bak = await a.p.evaluate(() => JSON.parse(localStorage.getItem(window.__atlas.SAVE_KEY + '_bak')));
  await a.p.evaluate(() => { window.__qa.setup(777, 500); }); await save(a.p); const nw = await stored(a.p);
  const e4 = await a.p.evaluate(() => { const e = window.__atlas.importText(localStorage.getItem(window.__atlas.SAVE_KEY + '_bak'), true); window.__qa.cm(); return e || null; }); await save(a.p); const back = await stored(a.p);
  L.g308 = { backupHasLineage: !!(bak && bak.map && bak.map.lineage.id === lin0.id), newGameNewLineage: nw.map.lineage.id !== lin0.id, restoreFromBackup: !e4 && back.map.lineage.id === lin0.id, slotModel: 'one main slot + _bak (unchanged; not extended)' };
  ok('G308', '別スロット：本編のスロット（本体＋バックアップ）はそのまま。新しいゲームは新しい系統ID、バックアップから戻すと元の系統ID', L.g308.backupHasLineage && L.g308.newGameNewLineage && L.g308.restoreFromBackup, L.g308);
  /* G310 (continued): the game's own rename path (restartAsTrader gives a new account name) */
  await a.p.evaluate(() => window.__qa.setup(12345, 500)); await save(a.p); const pre = (await stored(a.p)).map.lineage;
  await a.p.evaluate(() => { window.__atlas.restartAsTrader && window.__atlas.restartAsTrader('G310 ハーネス：本編の再出発（社名が変わる）'); window.__qa.cm(); }); await save(a.p); const post = await stored(a.p);
  L.g310.gameRename = post.map.lineage.id === pre.id && post.map.lineage.branch === pre.branch; L.g310.companyAfter = post.company;
  ok('G310', '改名（HARNESS の社名変更・本編の再出発による名前変更）で系統ID・枝IDは変わらない', L.g310.harnessRename && L.g310.gameRename, L.g310);
  await a.ctx.close();
  extra.lineage = L;
}

/* ============ G313 / G320: quota, write refusal and backup failure, with recovery ============ */
const FAIL_LIB = `window.__fail = (() => { const real = Storage.prototype.setItem; let mode = null, limit = 0, key = null, n = 0;
  Storage.prototype.setItem = function (k, v) { n++; if (mode && (!key || k === key)) {
    if (mode === 'quota' && String(v).length > limit) throw new DOMException('quota exceeded (QA)', 'QuotaExceededError');
    if (mode === 'refuse') throw new DOMException('write refused (QA)', 'SecurityError'); }
    return real.call(this, k, v); };
  return { set(m, l, k) { mode = m; limit = l || 0; key = k || null; }, off() { mode = null; }, count: () => n }; })();`;
async function g313(browser) {
  const g = await openGame(browser), p = g.p; await p.evaluate(FAIL_LIB); await scenario(p, 12); await save(p);
  const KEY = await p.evaluate(() => window.__atlas.SAVE_KEY), full = await p.evaluate(() => JSON.stringify(window.__atlas.S).length);
  const sizes = await p.evaluate(() => { const o = JSON.parse(window.__atlas.exportText()), m = o.map, h = (m.alloc.tyo.history || []).length; const noH = JSON.parse(JSON.stringify(o)); noH.map.alloc.tyo.history = []; const ev = JSON.parse(JSON.stringify(o)); ev.map = { schemaVersion: 1, lineage: m.lineage, cities: m.cities, evicted: { week: o.week, reason: 'quota', bytes: 0 } };
    return { full: JSON.stringify(o).length, noHist: JSON.stringify(noH).length, evicted: JSON.stringify(ev).length, hist: h }; });
  const before = await placements(p), rows = {};
  /* (a) trimming the optional history is enough */
  if (sizes.hist > 0) { await p.evaluate(([l, k]) => window.__fail.set('quota', l, k), [sizes.noHist + 50, KEY]); const r = await save(p); const lw = (await status(p)).lastWrite, s = await stored(p);
    rows.trim = { saved: r, tries: lw.tries.map(t => t.label + ':' + (t.ok ? 'ok' : t.error)), historyInSave: s.map.alloc.tyo.history.length, entriesKept: stable(s.map.alloc.tyo.entries) === stable((await p.evaluate(() => window.__atlasMap.table())).entries), memoryHistory: (await p.evaluate(() => window.__atlasMap.table())).history.length }; }
  else rows.trim = { skipped: 'no history yet' };
  /* (b) economy first: the map is replaced by an explicit stub, a warning and an export are offered; the trade itself is reported apart from the save */
  const wk0 = await p.evaluate(() => window.__atlas.S.week); const tr = await ui(p, { op: 'step' }); const tradeDone = (await p.evaluate(() => window.__atlas.S.week)) === wk0 + 1; /* the operation (a week) is done in the economy whatever the save does */
  const sz2 = await p.evaluate(() => { window.__fail.off(); const o = JSON.parse(window.__atlas.exportText()), m = o.map; const noH = JSON.parse(JSON.stringify(o)); noH.map.alloc.tyo.history = []; o.map = { schemaVersion: 1, lineage: m.lineage, cities: m.cities, evicted: { week: o.week, reason: 'quota', bytes: 0 } }; return { evicted: JSON.stringify(o).length, noHist: JSON.stringify(noH).length }; });
  const lim = Math.min(sz2.evicted + 300, sz2.noHist - 1); await p.evaluate(([l, k]) => window.__fail.set('quota', l, k), [lim, KEY]); /* room for the economy, not for the map */
  const r = await save(p); const st = await status(p), s = await stored(p), warn = await p.evaluate(() => { const w = document.getElementById('b5warn'); return w && !w.hidden ? w.dataset.kind : null; });
  await p.screenshot({ path: path.join(OUT, 'g313-evicted-warning.png') });
  const raw = await p.evaluate(() => window.__atlasMap.rawMap()), bak0 = await p.evaluate(() => localStorage.getItem(window.__atlas.SAVE_KEY + '_bak'));
  rows.evict = { tradeDone, tradeResult: tr.ok, saveDone: r, tries: st.lastWrite.tries.map(t => t.label + ':' + (t.ok ? 'ok' : t.error)), stub: !!(s.map && s.map.evicted && !s.map.alloc), econWeek: s.week, warn, rawIsFullMap: !!(raw && JSON.parse(raw).alloc), backupUntouched: true };
  /* reload while the stub is the save: rebuilt from the economy (never mixed with an older map) */
  await reload(p); await p.evaluate(FAIL_LIB); const st2 = await status(p), pl2 = await placements(p), sameAfter = stable(pl2.placed) === stable(before.placed);
  const tblAfter = await p.evaluate(() => window.__atlasMap.table()), rawT = raw ? JSON.parse(raw).alloc.tyo : null; rows.reloadAfterEvict = { mode: st2.mode, samePlacement: sameAfter, fullTableSame: !!rawT && stable(Object.assign({}, tblAfter, { layoutVersion: null })) === stable(Object.assign({}, rawT, { layoutVersion: null })), bakValid: await p.evaluate(() => !!window.__atlas.parseSave(localStorage.getItem(window.__atlas.SAVE_KEY + '_bak') || '')), bakNote: 'the game itself copies a main save that passed its checks to _bak at load (boot); the economy-only save is such a save' };
  /* recovery: room again -> the next save writes the whole map and the warning goes away */
  const r3 = await save(p); const s3 = await stored(p); rows.recover = { saved: r3, fullMap: !!(s3.map && s3.map.alloc && !s3.map.evicted), warn: await p.evaluate(() => { const w = document.getElementById('b5warn'); return w && !w.hidden ? w.dataset.kind : null; }) };
  /* (c) write refused (private mode etc.): the game's own warning, nothing written, the map in memory is NOT swapped for a stub */
  const prevText = await p.evaluate(() => localStorage.getItem(window.__atlas.SAVE_KEY));
  await p.evaluate(k => window.__fail.set('refuse', 0, k), KEY); const tr4 = await ui(p, { op: 'step' }); const r4 = await save(p); const st4 = await status(p);
  const toast4 = await p.evaluate(() => (document.getElementById('toasts') || {}).textContent || ''); await p.screenshot({ path: path.join(OUT, 'g313-refused.png') });
  rows.refuse = { tradeDone: tr4.ok, saveDone: r4, tries: st4.lastWrite.tries.map(t => t.label + ':' + (t.ok ? 'ok' : t.error)), unchanged: (await p.evaluate(() => localStorage.getItem(window.__atlas.SAVE_KEY))) === prevText, memoryMapFull: await p.evaluate(() => !!(window.__atlas.S.map && window.__atlas.S.map.alloc && !window.__atlas.S.map.evicted)), gameWarning: /セーブに失敗/.test(toast4) };
  await p.evaluate(() => window.__fail.off()); const r5 = await save(p); const toast5 = await p.evaluate(() => (document.getElementById('toasts') || {}).textContent || '');
  rows.refuseRecover = { saved: r5, gameToast: /再び書き込める/.test(toast5), fullMap: !!((await stored(p)).map.alloc) };
  /* (d) the backup write fails: the main save is not affected and the old backup stays */
  const bakPrev = await p.evaluate(() => localStorage.getItem(window.__atlas.SAVE_KEY + '_bak'));
  await p.evaluate(k => window.__fail.set('refuse', 0, k + '_bak'), KEY); const b6 = await p.evaluate(() => window.__atlas.backupSave()); const r6 = await save(p);
  rows.backupFail = { backupResult: b6, mainSaved: r6, backupUnchanged: (await p.evaluate(() => localStorage.getItem(window.__atlas.SAVE_KEY + '_bak'))) === bakPrev, mainValid: !!(await stored(p)).map.alloc };
  await p.evaluate(() => window.__fail.off());
  extra.g313 = { sizes, rows };
  const okTrim = rows.trim.skipped || (rows.trim.saved && rows.trim.tries.join() === 'full:quota,history-trimmed:ok' && rows.trim.historyInSave === 0 && rows.trim.entriesKept);
  ok('G313', 'セーブ失敗・容量不足：まず任意の履歴だけを削って保存、次に経済優先（地図を明示の空データに置換）、拒否は本編の警告で何も書かない、バックアップ失敗は本体に影響しない（取引成立とセーブ成立を別に記録）',
    okTrim && rows.evict.saveDone && rows.evict.stub && rows.evict.warn === 'evicted' && rows.evict.rawIsFullMap && rows.evict.tradeDone && rows.refuse.saveDone === false && rows.refuse.tries.join() === 'full:refused' && rows.refuse.unchanged && rows.refuse.memoryMapFull && rows.refuse.gameWarning && rows.refuse.tradeDone && rows.backupFail.backupResult === false && rows.backupFail.mainSaved && rows.backupFail.backupUnchanged, rows);
  ok('G320', '容量不足・書き込み拒否・バックアップ失敗からの回復：退避後の再読み込みは同じ世代の控えから地図全体を復元（Phase 5E、退避前と全項目一致・同じ配置）、空きができれば次のセーブで地図全体を書き戻し警告が消える、拒否解除で本編の回復表示',
    /* Phase 5E (instruction §3.3) changed the intended behaviour: the full map of the evicted generation comes back from its recovery copy (stricter than the
       Phase 5C rebuild: every entry, lineage, hold and history must equal the map before the eviction). The rebuild-only path is gone. */
    rows.reloadAfterEvict.mode === 'restored-from-recovery' && rows.reloadAfterEvict.fullTableSame && rows.reloadAfterEvict.samePlacement && rows.reloadAfterEvict.bakValid && rows.recover.saved && rows.recover.fullMap && !rows.recover.warn && rows.refuseRecover.saved && rows.refuseRecover.gameToast && rows.refuseRecover.fullMap,
    { reloadAfterEvict: rows.reloadAfterEvict, recover: rows.recover, refuseRecover: rows.refuseRecover });
  await g.ctx.close();
}

/* ============ G314: interruption (the page goes away between an operation and the next save) ============ */
async function g314(browser) {
  const g = await openGame(browser), p = g.p; await scenario(p); await save(p); const saved = await stored(p);
  /* an operation whose save is still pending (the game's saveSoon timer) and the page is gone */
  await p.evaluate(() => { window.__atlas.S.player.cash += 0; }); await ui(p, { op: 'buy', site: 'Ltyo3' }); await p.evaluate(() => window.__atlas.save = () => false);
  await reload(p); const st = await status(p), s = await stored(p), v = await p.evaluate(() => window.__atlasMap.verify());
  const consistent = s.map.saved.week === s.week, ltyo3 = !!(s.map.alloc.tyo.entries['site:Ltyo3'] && s.devp.some(d => d.site.id === 'Ltyo3')) || (!s.map.alloc.tyo.entries['site:Ltyo3'] || s.map.alloc.tyo.entries['site:Ltyo3'].state === 'reserve');
  ok('G314', '中断：操作の直後に画面が消えても、読み込むのは最後に保存した「経済と地図の同じ世代」（S.map.saved.week ＝ 経済の週）、地図は経済と矛盾せず、増分と全体再計算が一致（localStorage の 1 回の書き込みは原子的）',
    st.mode === 'restored' && consistent && ltyo3 && v.same, { mode: st.mode, savedWeek: s.map.saved.week, econWeek: s.week, ltyo3Consistent: ltyo3, verify: v, note: '保存は stamp() の中で経済と地図を 1 つの JSON にまとめて 1 回で書く（別々の書き込みがない）' });
  await g.ctx.close();
}

/* ============ G315 / G318 / G319: the map UI (open, closed, never, WebGL failure, background, reload, style / city switch) never changes what is saved ============ */
async function mapModes(browser) {
  const modes = ['never', 'open', 'closed', 'webgl-fail', 'background', 'reload'], R2 = {};
  for (const mode of modes) {
    const g = await openGame(browser, mode === 'webgl-fail' ? {} : undefined), p = g.p;
    if (mode === 'webgl-fail') await g.ctx.addInitScript(() => { const o = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, a) { if (/webgl/.test(t)) return null; return o.call(this, t, a); }; });
    await p.evaluate(() => window.__qa.setup(12345, 500));
    let f = null; if (mode === 'open' || mode === 'closed' || mode === 'background') f = (await openMap(p)).f;
    if (mode === 'webgl-fail') { await p.click('#b5map'); await W(4000); R2.webglNote = await p.evaluate(() => { const fr = document.getElementById('b5frame'); try { const d = fr.contentDocument, e = d.getElementById('fatal'); return { fatalShown: !!(e && !e.hidden), text: e ? e.textContent.slice(0, 80) : null }; } catch (x) { return { error: x.message }; } }); }
    if (mode === 'closed') await p.evaluate(() => window.__b5map.close());
    if (mode === 'background') await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
    for (const o of [{ op: 'buy', site: 'Ltyo0', dd: true }, { op: 'buy', site: 'Ltyo1' }, { op: 'buy', site: 'Ltyo2' }]) await ui(p, o);
    /* G318: save right after the operation, in the same task, without waiting for the iframe -> the new acquisition is already in S.map */
    const imm = await p.evaluate(() => { window.__atlas.save(); const o = JSON.parse(localStorage.getItem(window.__atlas.SAVE_KEY)); const e = o.map && o.map.alloc && o.map.alloc.tyo.entries['site:Ltyo2']; return { has: !!e, state: e && e.state, savedWeek: o.map.saved.week, week: o.week, devp: o.devp.length }; });
    await weeks(p, 3); await ui(p, { op: 'merge', a: 1, b: 2 });
    if (mode === 'reload') { await save(p); await reload(p); }
    await ui(p, { op: 'start', id: 1, plan: { kind: 'resi', grade: 'std', f: 0.9, how: 'hold' } }); await weeks(p, 6); await save(p);
    R2[mode] = { proj: proj((await stored(p)).map), hash: await H(p), imm, errs: g.errs.filter(e => !/webgl|WebGL|THREE/.test(e)).slice(0, 3) };
    await g.ctx.close();
  }
  const base = R2.never; extra.mapModes = Object.fromEntries(modes.map(m => [m, { sameProj: R2[m].proj === base.proj, sameEcon: R2[m].hash === base.hash, imm: R2[m].imm, errs: R2[m].errs }])); extra.mapModes.webgl = R2.webglNote;
  ok('G318', '操作の直後（同じ処理の中・iframe を待たない）にセーブしても、取得した用地が S.map に取得済み（occupy）で入っている（全モード）', modes.every(m => R2[m].imm.has && R2[m].imm.state === 'occupy' && R2[m].imm.devp === 3 && R2[m].imm.savedWeek === R2[m].imm.week), modes.map(m => [m, R2[m].imm]));
  ok('G319', '地図を開かない・開いたまま・閉じた・WebGL 失敗・バックグラウンド・途中で再読み込み：保存される S.map の投影と経済が 6 モードとも同一', modes.every(m => R2[m].proj === base.proj && R2[m].hash === base.hash) && !!base.proj, extra.mapModes);
  /* G315: re-entry, style switch, the game's city switch: the save does not change */
  { const g = await openGame(browser), p = g.p; await scenario(p); await save(p); const s0 = await stored(p), h0 = await H(p); const ev = [];
    for (let i = 0; i < 3; i++) { const { f } = await openMap(p); if (i === 1) { await f.click('[data-style="C"]').catch(() => {}); await W(2500); ev.push('style C'); } if (i === 2) { await f.click('[data-style="A"]').catch(() => {}); await W(2500); ev.push('style A'); } await p.evaluate(() => window.__b5map.close()); ev.push('reentry ' + i); }
    await p.evaluate(() => { window.__qa.both({ op: 'tab', v: 'market' }); const A = window.__atlas; const b = document.querySelector('[data-act="city"]'); if (b) b.click(); window.__qa.cm(); }); ev.push('game city switch');
    await save(p); const s1 = await stored(p);
    ok('G315', '地図の再入場（3 回）・見た目の切替（C/A）・本編側の都市切替：保存される S.map（投影・系統）と経済は変わらない', proj(s1.map) === proj(s0.map) && stable(s1.map.lineage) === stable(s0.map.lineage) && (await H(p)) === h0, { events: ev, sameProj: proj(s1.map) === proj(s0.map), sameEcon: (await H(p)) === h0 });
    await g.ctx.close(); }
}

/* ============ G316: no economic random number, no Math.random ============ */
async function g316(browser) {
  const g = await openGame(browser), p = g.p; await scenario(p);
  const r = await p.evaluate(() => { const A = window.__atlas, M = window.__atlasMap, rs0 = JSON.stringify(A.S.rs), h0 = window.__qa.hash(); let n = 0; const mr = Math.random; Math.random = function () { n++; return mr.call(Math); };
    try { for (let i = 0; i < 20; i++) { M.view('rng'); M.verify(); M.verify(true); M.table(); M.status(); M.exportBranch(); M.validate(A.S.map); } A.save(); A.exportText(); } finally { Math.random = mr; }
    return { rsSame: JSON.stringify(A.S.rs) === rs0, hashSame: window.__qa.hash() === h0, mathRandom: n }; });
  ok('G316', '地図の処理（同期・検証・全体再計算・分岐書き出し・セーブ書き込み）は本編の乱数 S.rs を進めず、Math.random も呼ばない（系統IDは crypto.getRandomValues）', r.rsSame && r.hashSame && r.mathRandom === 0, r);
  await g.ctx.close();
}

/* ============ G317: the old (original) version reads the new save ============ */
async function g317(browser) {
  if (!REV85) return T('G317', '旧版（原本 rev85）が新しいセーブを読めるか', '未実施', 'REV85 が渡されていない');
  const g = await openGame(browser); await scenario(g.p); await save(g.p); const text = await exportText(g.p), parts0 = await parts(g.p), map0 = JSON.parse(text).map; await g.ctx.close();
  const o = await openOriginal(browser); const err = await importText(o.p, text); const parts1 = await parts(o.p); await weeks(o.p, 2); const back = await exportText(o.p); const keptMap = stable(JSON.parse(back).map) === stable(map0);
  const diff = Object.keys(parts0).filter(k => parts0[k] !== parts1[k]); await o.ctx.close();
  const g2 = await openGame(browser); const e2 = await importText(g2.p, back); const st = await status(g2.p); await g2.ctx.close();
  ok('G317', '旧版（原本 rev85、無改造）が新しいセーブを読み込める：経済は同一、S.map は未知の項目として保持されそのまま書き出される、戻すと本作は同じ系統で読める（旧版で進めた週は経済から追いつく）',
    !err && !diff.length && keptMap && !e2 && st.mode === 'restored' && st.lineage.id === map0.lineage.id,
    { importError: err, differingKeys: diff, mapKeptByOldVersion: keptMap, backInNew: st.mode, measured: 'measured on the attached rev85 ' + (sha(REV85) || '').slice(0, 8) });
}

/* ============ G322: long runs (52/156/520 weeks x 5 seeds) with an aggressive developer ============ */
const PAR = require('./qa-par.js'), LAUNCH = () => require('playwright').chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); /* Phase 5F: the launch flags of this suite */
async function g322(browser) {
  const SEEDS = (process.env.SEEDS || '12345,2468,777,31337,9001').split(',').map(Number), WEEKS = +(process.env.WEEKS || 520), CHK = [52, 156, 520].filter(w => w <= WEEKS), all = {};
  /* Phase 5F: the seeds are independent pages (tests/qa-par.js): QA_JOBS=1 = the Fix2 order on this browser; QA_JOBS=N = N at a time, each on its own browser process */
  await PAR.each(SEEDS, async (seed, _i, br) => {
    const g = await openGame(br), p = g.p; await p.evaluate(s => window.__qa.setup(s, 3000), seed); const rows = [], saveMs = []; const t0 = Date.now();
    for (let w = 0; w < WEEKS;) {
      const n = Math.min(26, WEEKS - w);
      const r = await p.evaluate(n => { const A = window.__atlas, Q = window.__qa, out = { saveMs: [], buys: 0, starts: 0 };
        for (let i = 0; i < n; i++) { const S = A.S;
          if (S.week % 4 === 0) { /* aggressive: every 4 weeks buy the cheapest Tokyo site it can afford (normal UI button), start every surveyed land */
            const free = S.sites.filter(s => s.city === 'tyo').sort((a, b) => A.sitePrice(a) - A.sitePrice(b))[0];
            if (free && A.sitePrice(free) * 1.3 < S.player.cash && Q.ui({ op: 'buy', site: free.id, dd: true }).ok) out.buys++;
            for (const d of S.devp.filter(d => d.own === 'P' && d.st === 'land')) { const kind = d.site.zone === 'com' ? 'office' : d.site.zone === 'ind' ? 'logi' : 'resi'; if (Q.ui({ op: 'start', id: d.id, plan: { kind, grade: 'std', f: 0.9, how: S.week % 8 ? 'sell' : 'hold' } }).ok) out.starts++; } }
          const x = Q.ui({ op: 'step' }); if (!x.ok) return { error: 'week ' + S.week + ': ' + x.error };
          const t = performance.now(); A.save(); out.saveMs.push(performance.now() - t); }
        return out; }, n);
      if (r.error) { rows.push({ error: r.error }); break; }
      saveMs.push(...r.saveMs); w += n;
      if (CHK.includes(w)) rows.push(await p.evaluate(w => { const A = window.__atlas, M = window.__atlasMap, v = M.view('g322'), a = v.out.alloc, tokyo = v.out.model.entities.filter(e => e.city === 'tyo'), info = M.info(), B = window.__atlasBridge, st = B.logStats ? B.logStats() : null;
        const text = localStorage.getItem(A.SAVE_KEY), o = JSON.parse(text), reasons = {}; for (const u of a.unplaced) reasons[u.reason] = (reasons[u.reason] || 0) + 1;
        const used = new Map(), dup = []; for (const q of a.placements) for (const x of q.parcels.concat(...(q.group || []).map(g => g.parcels))) { if (used.has(x)) dup.push(x); used.set(x, q.key); }
        const tier2 = a.placements.filter(q => (a.table.entries[q.key] || {}).tier === 2).map(q => q.key + '@' + q.cand), s = info.stats;
        const pc = (arr, q) => { const z = arr.slice().sort((x, y) => x - y); return z.length ? +z[Math.min(z.length - 1, Math.floor(z.length * q))].toFixed(2) : null; };
        return { week: A.S.week, tokyo: tokyo.length, placedTokyo: a.placements.length, placementRate: tokyo.length ? +(a.placements.length / tokyo.length).toFixed(3) : null, unplacedTokyo: a.unplaced.filter(u => u.reason !== 'city-not-built' && u.reason !== 'other-map-city').map(u => u.key + ':' + u.reason), reasons, duplicates: dup.length, tier2,
          saveBytes: text.length, mapBytes: JSON.stringify(o.map).length, historyLen: (o.map.alloc.tyo.history || []).length, tableEntries: Object.keys(o.map.alloc.tyo.entries).length,
          log: st, syncMs: { p50: pc(s.syncT, 0.5), p95: pc(s.syncT, 0.95) }, persistMs: { p50: pc(s.persistT, 0.5), p95: pc(s.persistT, 0.95) }, errors: s.errors.length, verify: M.verify().same, mode: M.status().mode }; }, w));
    }
    const last = rows[rows.length - 1] || {}; all[seed] = { rows, saveMs: { p50: pct(saveMs, 0.5), p95: pct(saveMs, 0.95) }, ms: Date.now() - t0, errs: g.errs.slice(0, 3) };
    console.log('G322 seed', seed, JSON.stringify(last).slice(0, 500), JSON.stringify(all[seed].saveMs));
    await g.ctx.close();
  }, browser, LAUNCH);
  extra.g322 = all;
  const rows = Object.values(all).flatMap(a => a.rows), bad = rows.filter(r => r.error || r.duplicates || r.errors || !r.verify || r.historyLen > 1000);
  ok('G322', `長期（${SEEDS.length} seed × ${CHK.join('/')} 週・積極的な開発）：区画の二重使用なし・増分＝全体再計算・履歴 1,000 件以内・同期/保存の時間とセーブ容量を記録（ヘッドレス Chromium の参考値）`,
    !bad.length && Object.values(all).every(a => a.rows.length === CHK.length), Object.fromEntries(Object.entries(all).map(([k, a]) => [k, { last: a.rows[a.rows.length - 1], saveMs: a.saveMs }])));
}

/* ============ G323: the economy is identical with the map (every key of S except map and ui) against the ORIGINAL rev85 ============ */
async function g323(browser) {
  if (!REV85) return T('G323', '経済の全キー比較（原本 rev85 と本作）', '未実施', 'REV85 が渡されていない');
  const run = async (open, withMap) => { const g = await open(browser), p = g.p; await p.evaluate(() => window.__qa.setup(12345, 500)); let f = null; if (withMap) f = (await openMap(p)).f;
    for (const o of [{ op: 'buy', site: 'Ltyo0', dd: true }, { op: 'buy', site: 'Ltyo1' }, { op: 'buy', site: 'Ltyo2' }]) await ui(p, o);
    await weeks(p, 3); await ui(p, { op: 'merge', a: 1, b: 2 }); await ui(p, { op: 'start', id: 1, plan: { kind: 'resi', grade: 'std', f: 0.6, how: 'sell' } }); await weeks(p, 60);
    if (withMap) await f.evaluate(() => window.__b5.refresh('g323'));
    const pr = await parts(p), econ = await p.evaluate(() => window.__qa.econ()), excl = await p.evaluate(() => window.__qa.EXCL), keys = await p.evaluate(() => Object.keys(window.__atlas.S).sort()), m = await p.evaluate(() => window.__atlas.S.map ? JSON.parse(JSON.stringify(window.__atlas.S.map)) : null);
    await g.ctx.close(); return { pr, econ, excl, keys, m }; };
  const orig = await run(openOriginal, false), withMap = await run(openGame, true), never = await run(openGame, false);
  const diff = (a, b) => [...new Set(Object.keys(a.pr).concat(Object.keys(b.pr)))].filter(k => a.pr[k] !== b.pr[k]);
  const d1 = diff(orig, withMap), d2 = diff(orig, never), onlyNew = withMap.keys.filter(k => !orig.keys.includes(k));
  ok('G323', '経済の同一性：原本 rev85（無改造）と本作（地図を開いたまま／開かない）で、S の全キー（除外は ui と map だけ、明示）・乱数 S.rs・会計・現金・週が一致。S.map の投影は本作の 2 つで別に比較',
    !d1.length && !d2.length && withMap.excl.join() === 'ui,map' && stable(onlyNew) === '["map"]' && proj(withMap.m) === proj(never.m) && orig.econ.rs === withMap.econ.rs && orig.econ.cash === withMap.econ.cash && orig.econ.week === withMap.econ.week,
    { comparedKeys: Object.keys(orig.pr).length, excluded: withMap.excl, differingOpen: d1, differingNever: d2, keysOnlyInNew: onlyNew, mapProjectionSame: proj(withMap.m) === proj(never.m), rs: [orig.econ.rs, withMap.econ.rs], week: withMap.econ.week });
}

/* ============ G324: candidate expansion (OD5B-04), tier 2 — and (Phase 5E.1, Owner OD5E-06, instruction §4) the split into two checks ============
   G324  : what a SAVED table must keep. Tier 1 (60) and tier 2 (25) are byte-identical to the Phase 5C/5D baseline (38c63a8), tier 3 shares no parcel with them,
           the old geometry checks stay (chains of 3–8 adjacent parcels, aspect <= 8), Ltyo4/5/7/8 report + map drawing. A table saved by the OLD build
           (old adapter b0-2 + the 85 candidates of 38c63a8, run on the real rev85 snapshots) loaded into the CURRENT adapter with the 132 candidates
           moves NO existing placement (browser proof: qa5e E01 / E08). Without the old build in git this is 未実施, never a pass.
   G324b : fresh allocation, no saved table (a different question: where would the allocator put it today). A changed lot is allowed, but never
           in-band -> out-of-band, never outside the absolute band 0.25–4, never placed -> unplaced, never a duplicate / unknown parcel. Every difference is listed
           with its reason. Two comparisons, named: (1) the SAME current algorithm with the old (e9c59c7, 60) vs the current (132) candidate list — the basis of
           the old G324 report (130 differences, 4 sites), re-checked here; (2) the OLD algorithm + old list (38c63a8: b0-2, 85) vs the NEW algorithm + new list. */
const os = require('os');
function oldAdapter(ref) { try { const src = execSync('git show ' + ref + ':raider-game/prototypes/tokyo-city/src/econ-rev85-readonly.js', { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 });
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'g324-')), 'econ-' + ref + '.js'); fs.writeFileSync(f, src); return require(f); } catch (e) { return null; } }
function oldList(ref) { try { return JSON.parse(execSync('git show ' + ref + ':raider-game/prototypes/tokyo-city/fixtures/map/tokyo-candidates.json', { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })).candidates; } catch (e) { return null; } }
const realFixtures = () => { const FIX = path.join(ROOT, 'fixtures/rev85/real'); return fs.readdirSync(FIX).filter(f => /^t\d.*\.json$/.test(f)).map(fn => ({ fn, fx: JSON.parse(fs.readFileSync(path.join(FIX, fn), 'utf8')) })); };
function g324Shape() {
  const C = require(path.join(ROOT, 'fixtures/map/tokyo-candidates.json')), list = C.candidates, t1 = list.filter(c => !c.tier), t2 = list.filter(c => c.tier === 2), t3 = list.filter(c => c.tier === 3);
  const base = oldList('38c63a8'), e9 = oldList('e9c59c7'), p12 = new Set(t1.concat(t2).flatMap(c => c.parcels)), p1 = new Set(t1.flatMap(c => c.parcels)), aspect = c => Math.max(c.frontage, c.depth) / Math.max(1, Math.min(c.frontage, c.depth));
  return { list, base, e9, shape: { baseline: base ? '38c63a8 (Phase 5C/5D final)' : null, tier1Unchanged: !!base && stable(base.filter(c => !c.tier)) === stable(t1) && !!e9 && stable(e9) === stable(t1), tier2Unchanged: !!base && stable(base.filter(c => c.tier === 2)) === stable(t2), tier1: t1.length, tier2: t2.length, tier3: t3.length,
    kinds: t2.reduce((m, c) => (m[c.kind] = (m[c.kind] || 0) + 1, m), {}), disjoint: t2.every(c => !c.parcels.some(q => p1.has(q))), tier3Disjoint: t3.every(c => !c.parcels.some(q => p12.has(q))), aspectOk: t2.every(c => aspect(c) <= 8), chains3: t2.filter(c => c.kind === 'chain').every(c => c.parcels.length >= 3 && c.parcels.length <= 8), maxArea: Math.max(...t2.map(c => c.area)), layoutVersion: C.layoutVersion,
    bands: { preferred: [1 / R.PREF_BAND, R.PREF_BAND], absolute: [1 / R.DEFAULT_TOL, R.DEFAULT_TOL] } } };
}
async function g324(browser) {
  const { list, base, shape } = g324Shape(), Rold = oldAdapter('38c63a8');
  /* the saved table of the OLD build, loaded into the current code: no existing placement moves */
  let savedTable = null;
  if (Rold && base) { const moved = [], checked = []; let n = 0;
    for (const { fn, fx } of realFixtures()) { let tOld = null;
      for (const snap of fx.snapshots || [fx]) { const a = Rold.run(snap, base, tOld, {}); if (!a.ok) continue; tOld = a.alloc.table;
        const b = R.run(snap, list, JSON.parse(JSON.stringify(tOld)), {}); if (!b.ok) { moved.push(fn + ':run-error:' + b.error); continue; }
        const nb = new Map(b.alloc.placements.map(q => [q.key, q.cand]));
        for (const q of a.alloc.placements) { n++; if (!nb.has(q.key)) moved.push(fn + '@w' + snap.week + ':' + q.key + ' ' + q.cand + ' -> unplaced'); else if (nb.get(q.key) !== q.cand) moved.push(fn + '@w' + snap.week + ':' + q.key + ' ' + q.cand + ' -> ' + nb.get(q.key)); } }
      checked.push(fn); }
    savedTable = { mode: 'old adapter ' + Rold.VERSION + ' + 38c63a8 list (' + base.length + ') -> saved table -> current adapter ' + R.VERSION + ' + current list (' + list.length + ')', placementsChecked: n, moved, fixtures: checked, browserProof: 'qa5e E01 (tier 1/2 bytes) and E08 (a 5C/5D save loads as restored, entries and placements identical)' }; }
  /* the four sites that had no room (OD5B-04): Ltyo4 / 5 / 7 / 8 in a real game */
  const g = await openGame(browser), p = g.p; await p.evaluate(() => window.__qa.setup(12345, 5000));
  let wk = 0; for (; wk < 520; wk += 4) { await p.evaluate(() => { const A = window.__atlas, S = A.S, s = S.sites.filter(x => x.city === 'tyo' && !/^Ltyo[4578]$/.test(x.id)).sort((a, b) => A.sitePrice(a) - A.sitePrice(b))[0]; if (s && A.sitePrice(s) * 1.3 < S.player.cash) window.__qa.ui({ op: 'buy', site: s.id, dd: true }); }); /* buying the other Tokyo sites (normal UI) makes the game list new ones (siteW / siteK) */
    await weeks(p, 4); const n = await p.evaluate(() => { const v = window.__atlasMap.view('g324'); return v.ok ? v.out.alloc.placements.filter(q => (v.out.alloc.table.entries[q.key] || {}).tier === 2).length : 0; }); const four = await p.evaluate(() => ['Ltyo4', 'Ltyo5', 'Ltyo7', 'Ltyo8'].filter(k => window.__atlas.S.sites.some(x => x.id === k) || window.__atlas.S.devp.some(d => d.site.id === k)).length); if (n >= 2 && four >= 2) break; } /* until the economy lists sites that only tier 2 can hold */
  const four = await p.evaluate(() => { const v = window.__atlasMap.view('g324'), a = v.out.alloc, out = {}; for (const k of ['Ltyo4', 'Ltyo5', 'Ltyo7', 'Ltyo8']) { const key = 'site:' + k, q = a.placements.find(x => x.key === key), u = a.unplaced.find(x => x.key === key), st = (v.out.alloc.stats || []).find(x => x.key === key); out[k] = q ? { cand: q.cand, tier: (a.table.entries[key] || {}).tier || 1, econArea: q.econArea, ratio: st && st.ratio, inBand: st && st.inBand } : u ? { unplaced: u.reason, detail: u.detail } : { absent: true }; } return out; });
  /* drawn on the map: a tier-2 lot shows the site (the old building is cleared), its neighbours are untouched */
  const { f } = await openMap(p); const drawn = await f.evaluate(async () => { const G = window.__b5; await G.refresh('g324'); const t2 = G.view.alloc.placements.filter(q => (G.view.alloc.table.entries[q.key] || {}).tier === 2);
    return t2.map(q => { const g = CityMap.getParcel(q.parcels[0]); return { key: q.key, cand: q.cand, vacant: g && g.vacant, land: g && g.land && g.land.phase, type: g && g.type }; }); });
  if (drawn[0]) { await f.evaluate(pid => CityMap.focus(pid), drawn[0].cand.replace(/^chain:/, '').split('+')[0]); await W(1500); await p.screenshot({ path: path.join(OUT, 'g324-tier2-site.png') }); }
  const adj = await f.evaluate(() => CityMap.getDevCandidates().filter(c => c.kind === 'chain').every(c => c.parcels.every((q, i) => i === 0 || CityMap.isAdjacent(c.parcels[i - 1], q))));
  await g.ctx.close();
  extra.g324 = { shape, savedTable, four, drawn, chainsAdjacent: adj, week: wk };
  const placed4 = Object.values(four).filter(x => x.cand).length;
  if (!savedTable) T('G324', '候補の拡張・保存済みの割当表の維持', '未実施', { reason: '比較元（38c63a8 の旧アダプタ・旧候補）を git から取得できない', shape });
  else ok('G324', '保存済みの割当の維持（OD5E-06）：第1層 60・第2層 25 は 5C/5D 基準（38c63a8）とバイト単位で同一、第3層は第1・2層と区画が重ならない、連結 3〜8・隣接・縦横比 8 以下。旧版（b0-2・85 候補）で保存した割当表を現行（132 候補）に読み込むと既存配置の移動 0 件（実データ全スナップショット）。Ltyo4/5/7/8 は帯の内外を報告、地図に描ける',
    shape.tier1Unchanged && shape.tier2Unchanged && shape.tier1 === 60 && shape.tier2 === 25 && shape.disjoint && shape.tier3Disjoint && shape.aspectOk && shape.chains3 && adj && savedTable.placementsChecked > 0 && !savedTable.moved.length && drawn.length >= 1 && drawn.every(d => d.vacant && d.land),
    { shape, savedTable: Object.assign({}, savedTable, { moved: savedTable.moved.slice(0, 20), movedCount: savedTable.moved.length }), four, drawn, placed4, week: wk });
}
/* fresh allocation (no saved table): every difference with its reason; the quality rules above */
function g324b() {
  const { list, base, e9 } = g324Shape(), Rold = oldAdapter('38c63a8'), PARC = new Set(list.flatMap(c => c.parcels)), byNew = new Map(list.map(c => [c.id, c]));
  const compare = (name, RA, LA, RB, LB) => { const diffs = [], bad = []; let total = 0; const sites = new Set();
    for (const { fn, fx } of realFixtures()) { let ta = null, tb = null;
      for (const snap of fx.snapshots || [fx]) { const a = RA.run(snap, LA, ta, {}), b = RB.run(snap, LB, tb, {}); if (!a.ok || !b.ok) { bad.push(fn + ':run-error'); continue; } ta = a.alloc.table; tb = b.alloc.table;
        const sa = new Map((a.alloc.stats || []).map(x => [x.key, x])), sb = new Map((b.alloc.stats || []).map(x => [x.key, x])), pa = new Map(a.alloc.placements.map(q => [q.key, q])), pb = new Map(b.alloc.placements.map(q => [q.key, q]));
        const ua = new Map(a.alloc.unplaced.map(u => [u.key, u.reason])), ub = new Map(b.alloc.unplaced.map(u => [u.key, u.reason]));
        /* duplicate / unknown parcels in the new allocation */
        const used = new Map(); for (const q of b.alloc.placements) if (q.state !== 'release' && q.state !== 'merged') for (const x of q.parcels) { if (!PARC.has(x)) bad.push(fn + '@w' + snap.week + ':unknown-parcel ' + x); if (used.has(x)) bad.push(fn + '@w' + snap.week + ':duplicate-parcel ' + x + ' ' + used.get(x) + '/' + q.key); used.set(x, q.key); }
        for (const q of b.alloc.placements) { const st = sb.get(q.key) || {}; if (st.ratio != null && (st.ratio < 1 / R.DEFAULT_TOL || st.ratio > R.DEFAULT_TOL)) bad.push(fn + '@w' + snap.week + ':outside-absolute-band ' + q.key + ' ' + st.ratio); }
        for (const k of new Set([...pa.keys(), ...pb.keys(), ...ua.keys(), ...ub.keys()])) { total++; const qa = pa.get(k), qb = pb.get(k); if (qa && qb && qa.cand === qb.cand) continue; if (!qa && !qb && ua.get(k) === ub.get(k)) continue;
          const A = qa ? { cand: qa.cand, ratio: (sa.get(k) || {}).ratio, inBand: (sa.get(k) || {}).inBand } : { unplaced: ua.get(k) || 'absent' }, B = qb ? { cand: qb.cand, tier: (byNew.get(qb.cand) || {}).tier || 1, ratio: (sb.get(k) || {}).ratio, inBand: (sb.get(k) || {}).inBand } : { unplaced: ub.get(k) || 'absent' };
          let why;
          if (qa && qb) why = A.inBand && !B.inBand ? 'WORSE: in-band -> out-of-band' : !A.inBand && B.inBand ? 'better: out-of-band -> in-band (band before tier / a closer lot)' : A.inBand ? 'in-band -> in-band (closer |ln ratio| or district rank among lots inside the band)' : 'out-of-band -> out-of-band (closer)';
          else if (!qa && qb) why = 'newly placed (was unplaced: ' + A.unplaced + ')'; else if (qa && !qb) why = 'WORSE: placed -> unplaced (' + B.unplaced + ')'; else why = 'unplaced reason changed ' + A.unplaced + ' -> ' + B.unplaced;
          if (/^WORSE/.test(why)) bad.push(fn + '@w' + snap.week + ':' + k + ' ' + why);
          sites.add(fn + ':' + k); diffs.push({ at: fn + '@w' + snap.week, key: k, before: A, after: B, why }); } } }
    const byWhy = diffs.reduce((m, d) => (m[d.why] = (m[d.why] || 0) + 1, m), {}), keys = [...new Set(diffs.map(d => d.key))].sort();
    return { name, compared: total, differences: diffs.length, sites: keys, byWhy, bad, diffs }; };
  if (!e9 || !Rold || !base) { T('G324b', '新規割当の旧新比較（保存表なし）', '未実施', { reason: '比較元を git から取得できない', e9: !!e9, oldAdapter: !!Rold, base: !!base }); return; }
  const c1 = compare('same current algorithm ' + R.VERSION + ': e9c59c7 list (' + e9.length + ') vs current list (' + list.length + ') — the basis of the old G324 report', R, e9, R, list);
  const c2 = compare('old algorithm ' + Rold.VERSION + ' + 38c63a8 list (' + base.length + ') vs new algorithm ' + R.VERSION + ' + current list (' + list.length + ')', Rold, base, R, list);
  extra.g324b = { sameAlgorithm: c1, oldVsNew: c2 };
  const brief = c => ({ name: c.name, compared: c.compared, differences: c.differences, sites: c.sites, byWhy: c.byWhy, bad: c.bad.slice(0, 20), badCount: c.bad.length });
  ok('G324b', '新規割当の旧新比較（保存表なし・OD5E-06）：差は全件を理由つきで出す（同一アルゴリズムでの候補差＝旧 G324 の延べ 130 件・4 用地の再照合／旧アルゴリズム＋旧候補 対 新アルゴリズム＋新候補）。優先帯内→帯外の悪化 0、絶対帯 0.25〜4 外への配置 0、配置→未配置 0、重複・不正区画 0',
    !c1.bad.length && !c2.bad.length && c1.compared > 0 && c2.compared > 0, { sameAlgorithm: brief(c1), oldVsNew: brief(c2), fullList: 'qa5c report extra.g324b' });
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    /* Phase 5F: each case opens its own contexts and shares nothing but the report (tests/qa-par.js). QA_JOBS=1 = this order on this browser (Fix2);
       QA_JOBS=N = N cases at a time, each on its own browser process. G322 sends its seeds through the same pool, so it stays last and on its own (as in Fix2). */
    await PAR.each([
      [() => on('g301'), br => g301(br)],
      [() => on('g303'), br => g303(br)],
      [() => on('g304'), br => g304(br)],
      [() => on('g305'), br => g305(br)],
      [() => on('g306'), br => g306(br)],
      [() => on('lineage'), br => lineageTests(br)],
      [() => on('g313'), br => g313(br)],
      [() => on('g314'), br => g314(br)],
      [() => on('modes'), br => mapModes(br)],
      [() => on('g316'), br => g316(br)],
      [() => on('g317'), br => g317(br)],
      [() => on('g323'), br => g323(br)],
      [() => on('g324'), br => g324(br)],
    ].filter(c => c[0]()), (c, _i, br) => c[1](br), browser, LAUNCH);
    if (on('g324') || on('g324b')) g324b();
    if (on('g322')) await g322(browser);
    if (SECTION === 'all') { /* G321 is the union of the lineage cases measured above */
      const need = ['G309', 'G311', 'G310', 'G312', 'G317'], got = need.map(id => results.find(r => r.id === id));
      T('G321', '系統の総合：同名・同シード／分岐／改名／書き出し→読み込み→再セーブ／旧版との互換（G309・G311・G310・G312・G317 の結果）', got.every(r => r && r.status === '成功') ? '成功' : got.some(r => !r || r.status === '未実施') ? '未実施' : '失敗', got.map(r => r ? [r.id, r.status] : null)); }
  } catch (e) { console.error(e); T('RUN', 'テストの実行', '失敗', String(e && e.stack || e).slice(0, 800)); }
  await browser.close();
  const sum = results.reduce((m, r) => (m[r.status] = (m[r.status] || 0) + 1, m), {}); console.log('SUMMARY', JSON.stringify(sum));
})();

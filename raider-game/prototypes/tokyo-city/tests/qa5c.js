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

/* ============ G301 / G302: an old save (rev85 original, no S.map) and a save whose S.map was removed ============ */
async function g301(browser) {
  if (!REV85) { T('G301', '旧セーブ（S.map なし・原本 rev85 で作成）を読み込み、経済から決定的に再構築', '未実施', 'REV85（添付の原本 rev85）が渡されていない'); }
  const ref = await openGame(browser); await scenario(ref.p); const refPl = await placements(ref.p), refH = await H(ref.p), refMap = (await save(ref.p), await stored(ref.p)).map;
  if (REV85) {
    const o = await openOriginal(browser); await scenario(o.p); const text = await exportText(o.p), had = 'map' in JSON.parse(text), oH = await H(o.p); await o.ctx.close();
    const g = await openGame(browser), p = g.p; const err = await importText(p, text); const st0 = await status(p); const pl = await placements(p);
    await save(p); const s1 = await stored(p); await weeks(p, 1); await save(p); const s2 = await stored(p);
    ok('G301', '旧セーブ（S.map なし・原本 rev85 で作成）を読み込むと経済はそのまま、地図は経済から決定的に再構築（同じ操作をした本作と現存の配置・未配置理由が同じ）、系統IDは一度だけ作られる',
      !had && !err && st0.mode === 'rebuilt-old-save' && live(pl) === live(refPl) && oH === refH && s1.map && s2.map && s1.map.lineage.id === s2.map.lineage.id && s1.map.lineage.branch === s2.map.lineage.branch,
      { originalHasMap: had, importError: err, mode: st0.mode, sameLivePlacement: live(pl) === live(refPl), sameEconomy: oH === refH, lineageStable: s1.map && s2.map && s1.map.lineage.id === s2.map.lineage.id, placed: pl.placed.length, liveRebuilt: JSON.parse(live(pl)), liveIncremental: JSON.parse(live(refPl)), heldOnlyInIncremental: refPl.held.filter(h => !pl.held.some(x => x[0] === h[0])), note: '統合済みなど過去の保留記録は旧セーブに無いため再構築されない（現存の配置・未配置は一致）' });
    await g.ctx.close();
  }
  { const o = JSON.parse(await exportText(ref.p)); delete o.map; const g = await openGame(browser), p = g.p; const err = await importText(p, JSON.stringify(o)); const st = await status(p), pl = await placements(p); await save(p); const s = await stored(p);
    ok('G302', 'S.map を取り除いた現行セーブ：経済は同じに読み込み、地図は経済から再構築（現存の配置・未配置理由が元と同じ）、新しい系統IDを一度だけ作る',
      !err && st.mode === 'rebuilt-old-save' && live(pl) === live(refPl) && (await H(p)) === refH && s.map && s.map.lineage.id !== refMap.lineage.id,
      { mode: st.mode, sameLivePlacement: live(pl) === live(refPl), newLineage: s.map && s.map.lineage.id !== refMap.lineage.id, heldOnlyInIncremental: refPl.held.filter(h => !pl.held.some(x => x[0] === h[0])) });
    await g.ctx.close(); }
  await ref.ctx.close();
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
async function g322(browser) {
  const SEEDS = (process.env.SEEDS || '12345,2468,777,31337,9001').split(',').map(Number), WEEKS = +(process.env.WEEKS || 520), CHK = [52, 156, 520].filter(w => w <= WEEKS), all = {};
  for (const seed of SEEDS) {
    const g = await openGame(browser), p = g.p; await p.evaluate(s => window.__qa.setup(s, 3000), seed); const rows = [], saveMs = []; const t0 = Date.now();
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
        return { week: A.S.week, tokyo: tokyo.length, placedTokyo: a.placements.length, placementRate: tokyo.length ? +(a.placements.length / tokyo.length).toFixed(3) : null, unplacedTokyo: a.unplaced.filter(u => u.reason !== 'city-not-built').map(u => u.key + ':' + u.reason), reasons, duplicates: dup.length, tier2,
          saveBytes: text.length, mapBytes: JSON.stringify(o.map).length, historyLen: (o.map.alloc.tyo.history || []).length, tableEntries: Object.keys(o.map.alloc.tyo.entries).length,
          log: st, syncMs: { p50: pc(s.syncT, 0.5), p95: pc(s.syncT, 0.95) }, persistMs: { p50: pc(s.persistT, 0.5), p95: pc(s.persistT, 0.95) }, errors: s.errors.length, verify: M.verify().same, mode: M.status().mode }; }, w));
    }
    const last = rows[rows.length - 1] || {}; all[seed] = { rows, saveMs: { p50: pct(saveMs, 0.5), p95: pct(saveMs, 0.95) }, ms: Date.now() - t0, errs: g.errs.slice(0, 3) };
    console.log('G322 seed', seed, JSON.stringify(last).slice(0, 500), JSON.stringify(all[seed].saveMs));
    await g.ctx.close();
  }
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

/* ============ G324: candidate expansion (OD5B-04), tier 2 ============ */
async function g324(browser) {
  const C = require(path.join(ROOT, 'fixtures/map/tokyo-candidates.json')), list = C.candidates, t1 = list.filter(c => !c.tier), t2 = list.filter(c => c.tier === 2);
  let prev = null; try { prev = JSON.parse(execSync('git show e9c59c7:raider-game/prototypes/tokyo-city/fixtures/map/tokyo-candidates.json', { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })); } catch (e) { prev = null; }
  const p1 = new Set(t1.flatMap(c => c.parcels)), aspect = c => Math.max(c.frontage, c.depth) / Math.max(1, Math.min(c.frontage, c.depth));
  const shape = { tier1Unchanged: !!prev && stable(prev.candidates) === stable(t1), tier2: t2.length, kinds: t2.reduce((m, c) => (m[c.kind] = (m[c.kind] || 0) + 1, m), {}), disjoint: t2.every(c => !c.parcels.some(q => p1.has(q))), aspectOk: t2.every(c => aspect(c) <= 8), chains3: t2.filter(c => c.kind === 'chain').every(c => c.parcels.length >= 3 && c.parcels.length <= 8), maxArea: Math.max(...t2.map(c => c.area)), layoutVersion: C.layoutVersion };
  /* the real rev85 snapshots: every placement made with the old list is identical with the new list (nothing moves); tier 2 only fills what was unplaced */
  const FIX = path.join(ROOT, 'fixtures/rev85/real'), moved = [], gained = [];
  for (const fn of fs.readdirSync(FIX).filter(f => /^t\d.*\.json$/.test(f))) { const fx = JSON.parse(fs.readFileSync(path.join(FIX, fn), 'utf8')); let tOld = null, tNew = null;
    for (const snap of fx.snapshots || [fx]) { const a = R.run(snap, prev ? prev.candidates : t1, tOld, {}), b = R.run(snap, list, tNew, {}); if (!a.ok || !b.ok) continue; tOld = a.alloc.table; tNew = b.alloc.table;
      const ma = new Map(a.alloc.placements.map(q => [q.key, q.cand])); for (const q of b.alloc.placements) { if (ma.has(q.key) && ma.get(q.key) !== q.cand) moved.push(fn + ':' + q.key); if (!ma.has(q.key)) gained.push(fn + ':' + q.key + '@' + q.cand); } } }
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
  extra.g324 = { shape, moved, gained, four, drawn, chainsAdjacent: adj, week: wk };
  const placed4 = Object.values(four).filter(x => x.cand).length;
  ok('G324', '候補の拡張（OD5B-04）：第1層 60 件は不変（ID・配置）、第2層（低利用の大区画・3〜8 区画の連結）は第1層と区画が重ならず縦横比 8 以下、実データの既存配置は 1 件も動かない、Ltyo4/5/7/8 のうち置けたものは帯の内外を報告、地図に描ける',
    shape.tier1Unchanged && shape.disjoint && shape.aspectOk && shape.chains3 && adj && !moved.length && drawn.length >= 1 && drawn.every(d => d.vacant && d.land), { shape, moved: moved.length, gained, four, drawn, placed4, week: wk });
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    if (on('g301')) await g301(browser);
    if (on('g303')) await g303(browser);
    if (on('g304')) await g304(browser);
    if (on('g305')) await g305(browser);
    if (on('g306')) await g306(browser);
    if (on('lineage')) await lineageTests(browser);
    if (on('g313')) await g313(browser);
    if (on('g314')) await g314(browser);
    if (on('modes')) await mapModes(browser);
    if (on('g316')) await g316(browser);
    if (on('g317')) await g317(browser);
    if (on('g323')) await g323(browser);
    if (on('g324')) await g324(browser);
    if (on('g322')) await g322(browser);
    if (SECTION === 'all') { /* G321 is the union of the lineage cases measured above */
      const need = ['G309', 'G311', 'G310', 'G312', 'G317'], got = need.map(id => results.find(r => r.id === id));
      T('G321', '系統の総合：同名・同シード／分岐／改名／書き出し→読み込み→再セーブ／旧版との互換（G309・G311・G310・G312・G317 の結果）', got.every(r => r && r.status === '成功') ? '成功' : got.some(r => !r || r.status === '未実施') ? '未実施' : '失敗', got.map(r => r ? [r.id, r.status] : null)); }
  } catch (e) { console.error(e); T('RUN', 'テストの実行', '失敗', String(e && e.stack || e).slice(0, 800)); }
  await browser.close();
  const sum = results.reduce((m, r) => (m[r.status] = (m[r.status] || 0) + 1, m), {}); console.log('SUMMARY', JSON.stringify(sum));
})();

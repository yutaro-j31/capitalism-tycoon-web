/* Phase 5E.1 — E06a–E06l: the last good saved generation (economy + the map copy it refers to) is never lost when a later save fails.
   Called from tests/qa5e.js (sections `save` and `quota`). Black-box: storage key lists, restore mode, economy fingerprint, map table, warning, lastWrite.
   The same checks run against the pre-fix build (GAME=<Phase 5E bridge>) to record the before-fix failures.

   Synthetic storage (QLIB, page side, wraps Storage.prototype for localStorage only):
   - rules: per key or key prefix, optionally only above a length (`max`) or only for a stub / a full body (`when`), fail with quota / SecurityError / Error,
     optionally a limited number of times (`n`).
   - cap: an ORIGIN-WIDE quota: the sum over every key of (key length + value length) after the write, with the old value of the key subtracted on replace.
     Units are JavaScript string length (UTF-16 code units). Real engines count bytes of their own encoding (Chromium/WebKit about 2 bytes per code unit
     for a 5 MiB-class limit); the save text is ASCII JSON except a few names, so code units are proportional to bytes here. Not a real-device measurement.
   - remFail: removeItem refused (SecurityError) for a key / prefix.
   - trace: a full dump of localStorage after every successful setItem / removeItem (each one is a write boundary where the page could be killed). */
const path = require('path');

const QLIB = `window.__q = (() => { const P = Storage.prototype, rSet = P.setItem, rRem = P.removeItem; let cap = null, rules = [], remFail = [], trace = null; const log = [];
  const used = s => { let n = 0; for (let i = 0; i < s.length; i++) { const k = s.key(i); n += k.length + (s.getItem(k) || '').length; } return n; };
  const mk = e => e === 'quota' ? new DOMException('quota exceeded (QA)', 'QuotaExceededError') : e === 'security' ? new DOMException('write refused (QA)', 'SecurityError') : new Error('disk I/O error (QA)');
  const isStub = v => { try { const m = JSON.parse(v).map; return !!(m && m.evicted && !m.alloc); } catch (e) { return false; } };
  const hit = (r, k, v) => (r.key === k || (r.prefix != null && k.indexOf(r.prefix) === 0)) && (r.max == null || v.length > r.max) && (!r.when || (r.when === 'stub') === isStub(v)) && (r.n == null || r.n > 0);
  const dump = () => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return o; };
  P.setItem = function (k, v) { v = String(v); if (this === localStorage) {
      for (const r of rules) if (hit(r, k, v)) { if (r.n != null) r.n--; log.push({ op: 'set', k, len: v.length, fail: r.error }); throw mk(r.error); }
      if (cap != null) { const old = this.getItem(k), need = used(this) - (old == null ? 0 : k.length + old.length) + k.length + v.length; if (need > cap) { log.push({ op: 'set', k, len: v.length, fail: 'quota(origin ' + need + '>' + cap + ')' }); throw mk('quota'); } } }
    const r = rSet.call(this, k, v); if (this === localStorage) { log.push({ op: 'set', k, len: v.length }); if (trace) trace.push({ after: 'set ' + k, s: dump() }); } return r; };
  P.removeItem = function (k) { if (this === localStorage) for (const r of remFail) if (r.key === k || (r.prefix != null && k.indexOf(r.prefix) === 0)) { log.push({ op: 'rem', k, fail: 'security' }); throw mk('security'); }
    const r = rRem.call(this, k); if (this === localStorage) { log.push({ op: 'rem', k }); if (trace) trace.push({ after: 'rem ' + k, s: dump() }); } return r; };
  const fnv = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16).padStart(8, '0'); };
  return { cap(n) { cap = n; }, rule(r) { rules.push(Object.assign({}, r)); }, remFail(r) { remFail.push(r); }, off() { cap = null; rules = []; remFail = []; }, used: () => used(localStorage),
    keys: () => Object.keys(dump()).sort().map(k => { const v = localStorage.getItem(k); return { k, len: v.length, h: fnv(v) }; }), traceOn() { trace = [{ after: 'start', s: dump() }]; }, traceOff() { const t = trace; trace = null; return t; },
    log: () => log.splice(0), dump, fnv }; })();`;

module.exports = async function quotaSection(browser, H) {
  const { T, ok, extra, OUT, GAME, rich, stable, structSame, warnKind } = H;
  const { PAGE_LIB } = require('./qa5b.js');
  const SAVE_FN = 'tests/qa5e-quota.js';
  /* ---- page helpers ---- */
  const open = async (game, storage) => { const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 }); const p = await ctx.newPage(), errs = [];
    p.on('pageerror', e => errs.push(e.message)); await p.goto('file://' + (game || GAME), { timeout: 180000 }); await p.waitForFunction(() => window.__atlas && window.__atlas.S && window.__atlasMap, null, { timeout: 180000 });
    if (storage) { await p.evaluate(s => { localStorage.clear(); for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }, storage); await p.close(); return relaunch({ ctx, errs }, null, game); }
    await p.evaluate(PAGE_LIB); await p.evaluate(QLIB); return { ctx, p, errs }; };
  async function relaunch(g, old, game) { if (old) await old.close(); const p = await g.ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('file://' + (game || GAME), { timeout: 180000 }); await p.waitForFunction(() => window.__atlas && window.__atlas.S && window.__atlasMap, null, { timeout: 180000 });
    await p.evaluate(PAGE_LIB); await p.evaluate(() => { const b = document.querySelector('[data-act="continue"]'); if (b) b.click(); window.__qa.cm(); }); await p.evaluate(QLIB); return { ctx: g.ctx, p, errs }; }
  const KEY = p => p.evaluate(() => window.__atlas.SAVE_KEY);
  /* economy fingerprint of the game in memory: week, finSig, rng state, full-state hash (qa harness) */
  const econ = p => p.evaluate(() => { const S = window.__atlas.S; return { week: S.week, chk: S.chk, rs: S.rs, h: window.__qa.hash() }; });
  const econSame = (a, b) => !!a && !!b && a.week === b.week && a.chk === b.chk && a.rs === b.rs;
  const fullMap = p => p.evaluate(() => JSON.parse(JSON.stringify(window.__atlas.S.map))); /* the whole map of the generation just saved (in memory S.map stays whole) */
  const tblOf = m => m && m.alloc && m.alloc.tyo ? stable(Object.assign({}, m.alloc.tyo, { layoutVersion: null, history: null })) : null;
  const tblNow = p => p.evaluate(() => window.__atlasMap.table()).then(t => t ? stable(Object.assign({}, t, { layoutVersion: null, history: null })) : null);
  const status = p => p.evaluate(() => { const s = window.__atlasMap.status(); return JSON.parse(JSON.stringify(s)); });
  const lw = s => s && s.lastWrite ? { economy: s.lastWrite.economy, map: s.lastWrite.map, trade: s.lastWrite.trade, previous: s.lastWrite.previous, tx: s.lastWrite.tx, cleanup: s.lastWrite.cleanup, tries: (s.lastWrite.tries || []).map(t => t.label + ':' + (t.ok ? 'ok' : t.error + (t.message && t.error === 'verify' ? '(' + t.message + ')' : ''))) } : null;
  const keys = p => p.evaluate(() => window.__q.keys());
  const recKeys = (ks, K) => ks.filter(x => x.k.indexOf(K + '_maprec') === 0).map(x => x.k.slice(K.length));
  const bodyOK = p => p.evaluate(() => { const t = localStorage.getItem(window.__atlas.SAVE_KEY); return !!t && !!window.__atlas.parseSave(t); }); /* the stored body passes the game's own checks (finSig = chk) */
  /* one week WITHOUT the game's own save: the UI's 「1週進める」 runs step(); save() synchronously, which would write an unrestricted save before the
     failure under test is armed. Every save in these checks is the explicit window.__atlas.save() (the same save() the button calls). */
  const stepN = (p, n) => p.evaluate(n => { const A = window.__atlas; for (let i = 0; i < n; i++) { if (typeof A.step !== 'function') return 'no __atlas.step'; A.step(); } window.__qa.cm(); return null; }, n || 1);
  /* a limit on the body between "economy only" and "economy + map" (as E06), measured right before the save */
  const tight = p => p.evaluate(() => { const K = window.__atlas.SAVE_KEY, o = JSON.parse(window.__atlas.exportText()), full = JSON.stringify(o).length, h = JSON.stringify(o.map.alloc.tyo.history || []).length;
    o.map = { schemaVersion: 1, lineage: o.map.lineage, cities: o.map.cities, evicted: { v: 2, tx: '0123456789abcdef', week: o.week + 9999, gen: 99999, reason: 'quota', bytes: 999999, mapHash: '0000000000000000', recovery: 'copy' } }; const eco = JSON.stringify(o).length;
    const lim = Math.min(eco + 400, full - h - 400); window.__q.rule({ key: K, max: lim, error: 'quota' }); return { full, eco, lim }; });
  const save = p => p.evaluate(() => { const r = window.__atlas.save(); return r; });
  const toast = p => p.evaluate(() => Array.from(document.querySelectorAll('#toasts .toast')).map(e => e.textContent).join(' | ').slice(0, 200));
  /* after a restart: which generation came back (economy and map separately) */
  /* map: the generation whose table came back; 'provisional' in the degraded state (a table rebuilt from the economy, never saved: which saved table it equals is
     recorded in provisionalEquals); 'ambiguous:…' when two generations have the same table (the check then fails instead of passing by accident) */
  const restoredAs = async (p, gens) => { if ((await status(p)).mode === 'none') await p.evaluate(() => window.__atlasMap.view('qa-restore'));
    const e = await econ(p), t = await tblNow(p), s = await status(p);
    const eg = Object.keys(gens).filter(n => econSame(gens[n].econ, e)), mg = t == null ? [] : Object.keys(gens).filter(n => gens[n].tbl === t);
    const name = a => a.length === 1 ? a[0] : a.length ? 'ambiguous:' + a.join('/') : 'other';
    const map = s.mode === 'degraded' ? 'provisional' : t == null ? 'none' : name(mg);
    return { econ: name(eg), map, provisionalEquals: s.mode === 'degraded' ? name(mg) : null, mode: s.mode, reason: s.reason, recovered: s.recovered, stale: s.stale || null, loadedStale: s.loadedStale || null, week: e.week, warn: await warnKind(p) }; };
  const genOf = async p => ({ econ: await econ(p), tbl: tblOf(await fullMap(p)) });

  /* ---- the common starting game: an economy whose map has retain / merged / history / links ---- */
  const g0 = await open(); await rich(g0.p, 2468, 120); const BASE = await g0.p.evaluate(() => window.__atlas.exportText()); await g0.ctx.close();
  const fromBase = async game => { const g = await open(game); const e = await g.p.evaluate(t => { const e = window.__atlas.importText(t); window.__qa.cm(); return e || null; }, BASE); if (e) throw new Error('import: ' + e); return g; };
  extra.e06x = { game: path.basename(GAME), units: 'UTF-16 code units (JS string length) of key + value; see the header of ' + SAVE_FN };
  const R = {};
  const run = async (id, fn) => { try { await fn(); } catch (e) { R[id] = Object.assign(R[id] || {}, { exception: String(e && e.stack || e).slice(0, 600) }); } extra.e06x[id] = R[id]; };

  /* E06a / E06b / E06c: A saved with its copy; B fails in different ways -> after a restart A comes back whole */
  const aThenB = async (id, failB) => { const g = await fromBase(); let p = g.p; const K = await KEY(p);
    await stepN(p, 1); const tA = await tight(p); await save(p); const A = await genOf(p), sA = await status(p), kA = await keys(p); await p.evaluate(() => window.__q.off());
    await stepN(p, 1); const rsBefore = (await econ(p)).rs; await p.evaluate(() => window.__q.log()); await failB(p, K); let threw = null; try { await save(p); } catch (e) { threw = String(e).slice(0, 120); }
    const sB = await status(p), kB = await keys(p), B = await genOf(p), qlog = await p.evaluate(() => window.__q.log()), tB = await toast(p), rsAfter = (await econ(p)).rs;
    const r2 = await relaunch(g, p); p = r2.p; const back = await restoredAs(p, { A, B }), kR = await keys(p);
    const row = { tight: tA, A: { write: lw(sA), recKeys: recKeys(kA, K) }, B: { write: lw(sB), recKeys: recKeys(kB, K), toast: tB, threw, rngUntouched: rsBefore === rsAfter, ops: qlog.filter(x => x.k.indexOf(K) === 0).map(x => x.op + ' ' + x.k.slice(K.length) + (x.fail ? ' FAIL ' + x.fail : '')) },
      restart: back, keysAfterRestart: recKeys(kR, K), bodyValid: await bodyOK(p), errs: r2.errs.slice(0, 3), keyList: { afterA: kA, afterB: kB, afterRestart: kR } };
    await g.ctx.close(); return row; };
  const aOK = r => r.A.write.map === 'recovery-copy' && r.B.write.economy === 'not-saved' && r.B.write.previous && r.B.write.previous.kept === true && r.B.write.previous.week === r.restart.week
    && r.restart.econ === 'A' && r.restart.map === 'A' && r.restart.mode === 'restored-from-recovery' && r.bodyValid && !r.errs.length && r.B.rngUntouched;

  await run('E06a', async () => { R.E06a = await aThenB('E06a', (p, K) => p.evaluate(K => window.__q.rule({ key: K, error: 'quota' }), K)); });
  ok('E06a', 'P0：A を控えつきで保存 → B の控えは書けたが B の本体が容量超過で失敗 → 再起動で A の経済と A の地図全体が戻る（A の控えは消えない。B の新しい控えだけ取り下げ）',
    !!R.E06a && !R.E06a.exception && aOK(R.E06a) && R.E06a.B.ops.some(x => /^set _maprec/.test(x) && !/FAIL/.test(x)), R.E06a);

  await run('E06b', async () => {
    R.E06b = { security: await aThenB('E06b', (p, K) => p.evaluate(K => { window.__q.rule({ key: K, when: 'stub', error: 'security' }); window.__q.rule({ key: K, error: 'quota' }); }, K)),
      error: await aThenB('E06b', (p, K) => p.evaluate(K => { window.__q.rule({ key: K, when: 'stub', error: 'error' }); window.__q.rule({ key: K, error: 'quota' }); }, K)),
      securityFirst: await aThenB('E06b', (p, K) => p.evaluate(K => window.__q.rule({ key: K, error: 'security' }), K)) }; });
  ok('E06b', 'P0：B の本体が SecurityError／その他のエラーで失敗しても A が戻る。最初の書き込みが SecurityError なら控えも書かず削除もしない（容量不足として扱わない）',
    !!R.E06b && !R.E06b.exception && aOK(R.E06b.security) && aOK(R.E06b.error) && aOK(R.E06b.securityFirst)
      && R.E06b.securityFirst.B.write.tries.length === 1 && !R.E06b.securityFirst.B.ops.some(x => /_maprec/.test(x)) && stable(R.E06b.securityFirst.keyList.afterA.filter(x => x.k.indexOf('_maprec') >= 0)) === stable(R.E06b.securityFirst.keyList.afterB.filter(x => x.k.indexOf('_maprec') >= 0)), R.E06b);

  await run('E06c', async () => { R.E06c = await aThenB('E06c', (p, K) => p.evaluate(K => { window.__q.rule({ prefix: K + '_maprec', error: 'quota' }); window.__q.rule({ key: K, error: 'quota' }); }, K)); });
  ok('E06c', 'B の控えも本体も失敗 → A が戻る。B は保存されていないと警告（ゲームの「セーブに失敗しました」、lastWrite は economy=not-saved・previous=kept）',
    !!R.E06c && !R.E06c.exception && aOK(R.E06c) && /セーブに失敗/.test(R.E06c.B.toast), R.E06c);

  /* E06d: B's copy fails, B economy-only succeeds -> B's economy, explicit degraded; A's copy is never taken as B's */
  await run('E06d', async () => { const g = await fromBase(); let p = g.p; const K = await KEY(p);
    await stepN(p, 1); await tight(p); await save(p); const A = await genOf(p); await p.evaluate(() => window.__q.off());
    await stepN(p, 1); await p.evaluate(K => window.__q.rule({ prefix: K + '_maprec', error: 'quota' }), K); await tight(p); await save(p); const sB = await status(p), B = await genOf(p), wB = await warnKind(p), exp = await p.evaluate(() => window.__atlasMap.recoveryText());
    const r2 = await relaunch(g, p); p = r2.p; const back = await restoredAs(p, { A, B });
    R.E06d = { B: { write: lw(sB), warn: wB, exportWeek: exp ? JSON.parse(exp).week : null }, restart: back, keys: recKeys(await keys(p), K), bodyValid: await bodyOK(p) }; await g.ctx.close(); });
  ok('E06d', 'B の控えだけ失敗・B の経済のみ保存は成功 → 再起動で B の経済を読み、地図は明示の縮退（A の控えを B の地図と取り違えない）。保存直後は「保存できていない」警告と書き出し',
    !!R.E06d && !R.E06d.exception && R.E06d.B.write.economy === 'saved' && R.E06d.B.write.map === 'lost' && R.E06d.B.warn === 'evicted-lost' && R.E06d.B.exportWeek === R.E06d.restart.week
      && R.E06d.restart.econ === 'B' && R.E06d.restart.mode === 'degraded' && R.E06d.restart.map === 'provisional' && R.E06d.restart.provisionalEquals !== 'A' && R.E06d.restart.warn === 'degraded' && R.E06d.bodyValid, R.E06d);

  /* E06e: A -> (restart: _bak = A) -> B -> C saved, D fails -> C comes back; the copies the body (C) and _bak (A) refer to stay, B's is cleaned */
  await run('E06e', async () => { const g = await fromBase(); let p = g.p; const K = await KEY(p); const gens = {}, txs = {};
    await stepN(p, 1); await tight(p); await save(p); gens.A = await genOf(p); txs.A = (await status(p)).lastWrite.tx; await p.evaluate(() => window.__q.off());
    let r = await relaunch(g, p); p = r.p; const bakA = await p.evaluate(() => { const t = localStorage.getItem(window.__atlas.SAVE_KEY + '_bak'); const m = t && JSON.parse(t).map; return m && m.evicted ? m.evicted : null; });
    for (const n of ['B', 'C']) { await stepN(p, 1); await tight(p); await save(p); gens[n] = await genOf(p); txs[n] = (await status(p)).lastWrite.tx; await p.evaluate(() => window.__q.off()); }
    const kC = await keys(p); await stepN(p, 1); await p.evaluate(K => window.__q.rule({ key: K, error: 'quota' }), K); let threw = null; try { await save(p); } catch (e) { threw = String(e).slice(0, 80); } const sD = await status(p), kD = await keys(p);
    r = await relaunch(g, p); p = r.p; const back = await restoredAs(p, gens);
    const has = (ks, tx) => !!tx && ks.some(x => x.k === K + '_maprec.' + tx);
    R.E06e = { txs, bakRefersTo: bakA, afterC: recKeys(kC, K), D: { write: lw(sD), threw }, afterD: recKeys(kD, K), restart: back, keep: { A_bak: has(kD, txs.A), C_body: has(kD, txs.C), B_cleaned: !has(kC, txs.B) }, bodyValid: await bodyOK(p), errs: r.errs.slice(0, 3) };
    await g.ctx.close(); });
  ok('E06e', 'A→B→C を保存、D の本体が失敗 → 再起動で C の経済と地図。本体（C）と _bak（A）が参照する控えは消さず、参照されない B の控えはコミット後に片付ける',
    !!R.E06e && !R.E06e.exception && R.E06e.D.write.economy === 'not-saved' && R.E06e.restart.econ === 'C' && R.E06e.restart.map === 'C' && R.E06e.restart.mode === 'restored-from-recovery'
      && R.E06e.keep.A_bak && R.E06e.keep.C_body && R.E06e.keep.B_cleaned && R.E06e.bakRefersTo && R.E06e.bakRefersTo.tx === R.E06e.txs.A && R.E06e.bodyValid && !R.E06e.errs.length, R.E06e);

  /* E06f: the page is killed at every write boundary (after each successful setItem / removeItem) of (1) an economy-first save and (2) the full save that follows */
  await run('E06f', async () => { const g = await fromBase(); const p = g.p; const K = await KEY(p); const gens = {};
    await stepN(p, 1); await tight(p); await save(p); gens.A = await genOf(p); await p.evaluate(() => window.__q.off());
    await stepN(p, 1); await tight(p); await p.evaluate(() => window.__q.traceOn()); await save(p); const t1 = await p.evaluate(() => window.__q.traceOff()); gens.B = await genOf(p); await p.evaluate(() => window.__q.off());
    await stepN(p, 1); await p.evaluate(() => window.__q.traceOn()); await save(p); const t2 = await p.evaluate(() => window.__q.traceOff()); gens.C = await genOf(p); await g.ctx.close();
    const cases = [];
    for (const [phase, tr, before, after] of [['B (economy-first)', t1, 'A', 'B'], ['C (full again)', t2, 'B', 'C']]) {
      let committed = false;
      for (const snap of tr) { if (snap.after === 'set ' + K) committed = true; /* the body is the commit point */
        const h = await open(null, snap.s); const back = await restoredAs(h.p, gens); await h.ctx.close();
        cases.push({ phase, killedAfter: snap.after.replace(K, 'BODY'), expect: committed ? after : before, econ: back.econ, map: back.map, mode: back.mode, mixed: back.econ !== back.map, errs: h.errs.slice(0, 2) }); } }
    R.E06f = { cases, boundaries: cases.length }; });
  ok('E06f', '書き込みの各境界（控えの前後・本体の前後・片付けの前後）で強制終了 → コミット前は旧世代、コミット後は新世代が経済・地図とも完全に戻り、世代の混在 0',
    !!R.E06f && !R.E06f.exception && R.E06f.cases.length >= 5 && R.E06f.cases.every(c => c.econ === c.expect && c.map === c.expect && !c.mixed && !c.errs.length), R.E06f);

  /* E06g: an origin-wide quota (all keys together) */
  await run('E06g', async () => { const out = {};
    { const g = await fromBase(); let p = g.p; const K = await KEY(p);
      /* g1: no room for this week's growth -> the history is trimmed, the rest saved in full */
      await stepN(p, 1); const c1 = await p.evaluate(() => { const K = window.__atlas.SAVE_KEY, u = window.__q.used(), cur = localStorage.getItem(K).length, next = window.__atlas.exportText().length, cap = u - cur + next - 1; window.__q.cap(cap); return { used: u, body: cur, next, cap }; }); await save(p); const s1 = await status(p), G1 = await genOf(p);
      await p.evaluate(() => window.__q.off());
      /* g2: not even the trimmed body fits and a second map copy does not fit beside it -> economy only, map reported NOT saved, export in memory */
      await stepN(p, 1); const c2 = await p.evaluate(() => { const K = window.__atlas.SAVE_KEY, u = window.__q.used(), cur = localStorage.getItem(K).length, o = JSON.parse(window.__atlas.exportText()), M = JSON.stringify(o.map).length, H = JSON.stringify(o.map.alloc.tyo.history || []).length;
        o.map = { schemaVersion: 1, lineage: o.map.lineage, cities: o.map.cities, evicted: { v: 2, tx: null, week: o.week, gen: 99999, reason: 'quota', bytes: 999999, mapHash: '0000000000000000', recovery: 'none' } }; const eco = JSON.stringify(o).length, cap = u - cur + eco + 300; window.__q.cap(cap); return { used: u, body: cur, eco, mapChars: M, historyChars: H, cap }; }); await save(p); const s2 = await status(p), G2 = await genOf(p), w2 = await warnKind(p), exp = await p.evaluate(() => window.__atlasMap.recoveryText());
      const k2 = await keys(p); const r2 = await relaunch(g, p); p = r2.p; const back2 = await restoredAs(p, { G1, G2 });
      /* g3: room again: the kept file is imported, the next save writes the whole map; no copies are left */
      const imp = await p.evaluate(t => window.__atlasMap.importRecovery(t), exp); await save(p); const s3 = await status(p), k3 = await keys(p);
      out.trim = Object.assign(c1, { write: lw(s1) }); out.lost = Object.assign(c2, { write: lw(s2), warn: w2, exportWeek: exp ? JSON.parse(exp).week : null, recKeys: recKeys(k2, K), restart: back2 });
      out.recover = { import: imp, write: lw(s3), recKeys: recKeys(k3, K), warn: await warnKind(p), bodyValid: await bodyOK(p) }; await g.ctx.close(); }
    { const g = await fromBase(); let p = g.p; const K = await KEY(p);
      /* g4: steady state at an origin-wide limit: A is economy-first with its copy; B has room for its growth but not for a second copy -> B economy only */
      await stepN(p, 1); await tight(p); await save(p); const A = await genOf(p); await p.evaluate(() => window.__q.off()); const kA = await keys(p);
      await stepN(p, 1); const m = await p.evaluate(() => { const u = window.__q.used(), M = JSON.stringify(window.__atlas.S.map).length; window.__q.cap(u + 3000); return { used: u, mapChars: M, cap: u + 3000 }; });
      await save(p); const sB = await status(p), B = await genOf(p), kB = await keys(p); const r = await relaunch(g, p); p = r.p; const back = await restoredAs(p, { A, B });
      out.steady = Object.assign(m, { afterA: recKeys(kA, K), write: lw(sB), afterB: recKeys(kB, K), restart: back }); await g.ctx.close(); }
    R.E06g = out; });
  ok('E06g', '生成元全体（全キー合計）の容量不足：履歴の削減 → 経済のみ＋地図は保存できていないと警告・書き出し → 再起動は B の経済で縮退（A の地図を混ぜない）→ 空きが戻れば読み込んだ記録から全体を保存し控えは残らない。控えは本体とは別に地図 1 つ分の空きが要る（定常状態の測定値を記録）',
    !!R.E06g && !R.E06g.exception && R.E06g.trim.write.economy === 'saved' && R.E06g.trim.write.map === 'full-history-trimmed'
      && R.E06g.lost.write.economy === 'saved' && R.E06g.lost.write.map === 'lost' && R.E06g.lost.warn === 'evicted-lost' && R.E06g.lost.restart.econ === 'G2' && R.E06g.lost.restart.mode === 'degraded' && R.E06g.lost.restart.map === 'provisional' && R.E06g.lost.restart.provisionalEquals !== 'G1'
      && R.E06g.recover.import.ok && R.E06g.recover.write.map === 'full' && !R.E06g.recover.recKeys.length && !R.E06g.recover.warn && R.E06g.recover.bodyValid
      && R.E06g.steady.write.economy === 'saved' && R.E06g.steady.write.map === 'lost' && R.E06g.steady.restart.econ === 'B' && R.E06g.steady.restart.mode === 'degraded' && R.E06g.steady.restart.map === 'provisional' && R.E06g.steady.restart.provisionalEquals !== 'A', R.E06g);

  /* E06h: older storage: the Phase 5E single copy (v1), a 5C/5D stub, a rev85 save without S.map, a Phase 5E full save */
  await run('E06h', async () => { const prev = process.env.PREV5E_BRIDGE; const out = {};
    if (!prev) { R.E06h = { notRun: 'PREV5E_BRIDGE (the Phase 5E bridge copy, sha 0589cedc…) not given' }; return; }
    let g = await fromBase(prev); let p = g.p; const K = await KEY(p);
    await stepN(p, 1); await tight(p); await save(p); const A = await genOf(p); const dumpV1 = await p.evaluate(() => window.__q.dump()); const v1Stub = JSON.parse(dumpV1[K]).map.evicted;
    await p.evaluate(() => window.__q.off()); await stepN(p, 1); await save(p); const F = await genOf(p), dumpFull = await p.evaluate(() => window.__q.dump()); await g.ctx.close();
    /* h1: v1 stub + v1 copy -> restored from the v1 copy; the v1 key stays while a save refers to it, and goes once nothing does */
    g = await open(null, dumpV1); p = g.p; const b1 = await restoredAs(p, { A }); const k1 = await keys(p); const v1Bytes = dumpV1[K + '_maprec'];
    await save(p); const s1 = await status(p), k1b = await keys(p); const bakIsV1 = await p.evaluate(K => { const m = JSON.parse(localStorage.getItem(K + '_bak')).map; return !!(m.evicted && !m.evicted.v); }, K);
    const r1 = await relaunch(g, p); p = r1.p; await stepN(p, 1); await save(p); const k1c = await keys(p); await g.ctx.close();
    out.v1 = { stub: v1Stub, restart: b1, v1KeyUntouchedAtBoot: k1.some(x => x.k === K + '_maprec' && x.len === v1Bytes.length), firstSave: lw(s1), keptWhileBakRefers: bakIsV1 && k1b.some(x => x.k === K + '_maprec'), goneWhenUnreferenced: !k1c.some(x => x.k === K + '_maprec') };
    /* h1b: the v1 copy is corrupt -> degraded; neither the body nor the copy is changed (also after a save in the degraded state) */
    const bad = Object.assign({}, dumpV1, { [K + '_maprec']: dumpV1[K + '_maprec'].slice(0, Math.floor(dumpV1[K + '_maprec'].length / 2)) }); g = await open(null, bad); p = g.p; const b2 = await restoredAs(p, { A });
    await stepN(p, 1); await save(p); const after2 = await p.evaluate(() => window.__q.dump()); await g.ctx.close();
    out.v1corrupt = { restart: b2, copyUnchanged: after2[K + '_maprec'] === bad[K + '_maprec'], stubUnchanged: stable(JSON.parse(after2[K]).map.evicted) === stable(v1Stub) };
    /* h2: a 5C/5D stub (no hash) / h3: rev85 without S.map / h4: a Phase 5E full save */
    const o = JSON.parse(dumpFull[K]); const st55 = JSON.parse(JSON.stringify(o)); st55.map = { schemaVersion: 1, lineage: o.map.lineage, cities: o.map.cities, evicted: { week: o.week, reason: 'quota', bytes: 9000 } };
    const noMap = JSON.parse(JSON.stringify(o)); delete noMap.map;
    for (const [n, body] of [['stub5cd', st55], ['rev85NoMap', noMap], ['full5e', o]]) { const d = Object.assign({}, dumpFull, { [K]: JSON.stringify(body) }); g = await open(null, d); p = g.p; const b = await restoredAs(p, { F }); out[n] = b; await g.ctx.close(); }
    R.E06h = out; });
  if (R.E06h && R.E06h.notRun) T('E06h', '旧データ（5E の単一控え v1 ほか）の読み込み', '未実施', R.E06h); else ok('E06h', '旧データ：5E の単一控え（v1）は v1 の控えから復元し、参照が残る間は消さず、参照がなくなってから片付ける。v1 の控えが壊れていれば縮退で本体・控えとも変えない。5C/5D の退避印は縮退、rev85（S.map なし）は経済から再構成、5E の全体保存は restored',
    !!R.E06h && !R.E06h.exception && !R.E06h.notRun && R.E06h.v1.restart.mode === 'restored-from-recovery' && R.E06h.v1.restart.econ === 'A' && R.E06h.v1.restart.map === 'A' && R.E06h.v1.v1KeyUntouchedAtBoot && R.E06h.v1.keptWhileBakRefers && R.E06h.v1.goneWhenUnreferenced
      && R.E06h.v1corrupt.restart.mode === 'degraded' && R.E06h.v1corrupt.restart.econ === 'A' && R.E06h.v1corrupt.copyUnchanged && R.E06h.v1corrupt.stubUnchanged
      && R.E06h.stub5cd.mode === 'degraded' && R.E06h.stub5cd.econ === 'F' && R.E06h.rev85NoMap.mode === 'rebuilt-old-save' && R.E06h.rev85NoMap.econ === 'F' && R.E06h.full5e.mode === 'restored' && R.E06h.full5e.econ === 'F' && R.E06h.full5e.map === 'F',
    R.E06h);

  /* E06i: a copy that is not exactly the one the stub names is refused (and left as it is) */
  await run('E06i', async () => { const g = await fromBase(); const p = g.p; const K = await KEY(p);
    await stepN(p, 1); await tight(p); await save(p); const B = await genOf(p); const d = await p.evaluate(() => window.__q.dump()); await g.ctx.close();
    const stub = JSON.parse(d[K]).map.evicted, ck = stub.tx ? K + '_maprec.' + stub.tx : K + '_maprec', rec = JSON.parse(d[ck]); const out = { stub: { v: stub.v, tx: stub.tx, week: stub.week } };
    const h = s => { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; };
    const variants = {
      sameWeekOtherSave: () => { const r = JSON.parse(JSON.stringify(rec)); const k0 = Object.keys(r.map.alloc.tyo.entries)[0]; delete r.map.alloc.tyo.entries[k0]; r.mapHash = null; return r; },
      otherLineage: () => Object.assign(JSON.parse(JSON.stringify(rec)), { lineage: Object.assign({}, rec.lineage, { id: '0'.repeat(32) }) }),
      otherBranch: () => Object.assign(JSON.parse(JSON.stringify(rec)), { lineage: Object.assign({}, rec.lineage, { branch: '1'.repeat(16) }) }),
      otherGen: () => Object.assign(JSON.parse(JSON.stringify(rec)), { gen: (rec.gen || 0) + 1 }),
      otherWeek: () => Object.assign(JSON.parse(JSON.stringify(rec)), { week: rec.week - 1 }),
      alteredMapSameHashField: () => { const r = JSON.parse(JSON.stringify(rec)); r.map.alloc.tyo.devLinks = Object.assign({}, r.map.alloc.tyo.devLinks, { qa: 'x' }); return r; },
      otherSlot: () => Object.assign(JSON.parse(JSON.stringify(rec)), { saveKey: K + 'X' }),
      otherTx: () => Object.assign(JSON.parse(JSON.stringify(rec)), { tx: 'ffffffffffffffff' }),
      corrupt: () => null };
    for (const [n, f] of Object.entries(variants)) { const r = f(); let text = r ? JSON.stringify(r) : d[ck].slice(0, 777);
      if (n === 'sameWeekOtherSave') { const o = JSON.parse(text); o.mapHash = window_hash(o.map); text = JSON.stringify(o); }
      const s = Object.assign({}, d, { [ck]: text }); const q = await open(null, s); const b = await restoredAs(q.p, { B }); const after = await q.p.evaluate(() => window.__q.dump()); await q.ctx.close();
      out[n] = { mode: b.mode, reason: b.reason, econ: b.econ, map: b.map, copyUnchanged: after[ck] === text, bodyUnchanged: after[K] === d[K] }; }
    R.E06i = out; });
  ok('E06i', '控えの照合：同じ週の別セーブ・別 lineage・別 branch・別世代・別の週・中身の改変・別スロット・別の tx・壊れた控えはすべて拒否（縮退、経済は B）。拒否した控えも本体も起動時に変えない',
    !!R.E06i && !R.E06i.exception && Object.entries(R.E06i).filter(([k]) => k !== 'stub').every(([k, v]) => v.mode === 'degraded' && v.econ === 'B' && v.map === 'provisional' && v.copyUnchanged && v.bodyUnchanged), R.E06i);

  /* E06j: keys that are not this save's copies are never touched: _bak, other slots, other lineages, unknown keys */
  await run('E06j', async () => { const g = await fromBase(); let p = g.p; const K = await KEY(p);
    const seeds = await p.evaluate(K => { const now = Date.now(), lin = JSON.parse(localStorage.getItem(K)).map.lineage;
      const other = { kind: 'atlas-map-recovery', v: 2, tx: 'fedcba9876543210', saveKey: K, at: now - 3600e3, lineage: { id: 'a'.repeat(32), branch: 'b'.repeat(16), parent: null }, week: 1, gen: 1, mapHash: 'x', map: {} };
      const s = { 'atlas_capital_save_v1': 'REAL-SAVE-NOT-OURS', 'atlas_capital_save_v1_bak': 'REAL-BAK', 'atlas_capital_save_v1_trial__phase5cd_bridge_copy_maprec.0123456789abcdef': 'OTHER-SLOT-COPY',
        [K + '_maprec.fedcba9876543210']: JSON.stringify(other), [K + '_maprec.zzz']: 'UNKNOWN-UNDER-PREFIX', [K + '_maprecX']: 'NEAR-MISS', [K + '_broken']: 'BROKEN-KEPT', unrelated_key: 'U' };
      for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); return { keys: Object.keys(s), lineage: lin.id }; }, K);
    const snap = () => p.evaluate(ks => Object.fromEntries(ks.map(k => [k, localStorage.getItem(k)])), seeds.keys); const bak0 = await p.evaluate(K => localStorage.getItem(K + '_bak'), K), s0 = await snap();
    const steps = [];
    for (const how of ['tight', 'tight', 'full', 'fail', 'tight', 'full']) { await stepN(p, 1); if (how === 'tight') await tight(p); if (how === 'fail') await p.evaluate(K => window.__q.rule({ key: K, error: 'quota' }), K);
      try { await save(p); } catch (e) { /* the failing case */ } const s = await status(p); steps.push({ how, economy: s.lastWrite.economy, map: s.lastWrite.map, cleanup: s.lastWrite.cleanup }); await p.evaluate(() => window.__q.off()); }
    const s1 = await snap(), bak1 = await p.evaluate(K => localStorage.getItem(K + '_bak'), K);
    R.E06j = { seeded: seeds.keys, steps, untouched: Object.fromEntries(seeds.keys.map(k => [k, s1[k] === s0[k]])), bakUnchangedByMap: bak1 === bak0 }; await g.ctx.close(); });
  ok('E06j', '他のキーを壊さない：_bak・別スロット（本物のセーブキー・体験版の控え）・別 lineage の控え・接頭辞が同じ未知のキー・無関係なキーは、控えの保存・失敗・片付けを通してバイト単位で同一',
    !!R.E06j && !R.E06j.exception && Object.values(R.E06j.untouched).every(Boolean) && R.E06j.bakUnchangedByMap && R.E06j.steps.length === 6, R.E06j);

  /* E06k: the sync before the save fails AND storage is full: the copy keeps the stale mark; after a restart it is reported as such */
  await run('E06k', async () => { const g = await fromBase(); let p = g.p;
    await p.evaluate(() => window.__atlasMap.qa.failSync(1)); await stepN(p, 1); await p.evaluate(() => window.__atlasMap.qa.failSync(1)); await tight(p); await save(p);
    const s = await status(p), A = await genOf(p), mem = await fullMap(p); const r = await relaunch(g, p); p = r.p; const back = await restoredAs(p, { A }); const v = await p.evaluate(() => window.__atlasMap.verify().same);
    await save(p); const after = await p.evaluate(() => JSON.parse(localStorage.getItem(window.__atlas.SAVE_KEY)).map.saved);
    R.E06k = { write: lw(s), savedInCopy: mem.saved, restart: back, verify: v, nextSave: after, econWeek: A.econ.week }; await g.ctx.close(); });
  ok('E06k', '同期失敗＋容量超過：控えの地図は最後に確定した世代の印と未同期（stale）の記録を持ち、再起動後も stale として報告。経済から追いつき、次の正常なセーブで印が戻る',
    !!R.E06k && !R.E06k.exception && R.E06k.write.map === 'recovery-copy' && R.E06k.savedInCopy.stale && R.E06k.savedInCopy.stale.week === R.E06k.econWeek && R.E06k.savedInCopy.week !== R.E06k.econWeek
      && R.E06k.restart.mode === 'restored-from-recovery' && R.E06k.restart.econ === 'A' && R.E06k.restart.recovered && R.E06k.restart.recovered.week === R.E06k.econWeek && R.E06k.restart.loadedStale && R.E06k.restart.loadedStale.week === R.E06k.econWeek && /not synced/.test(R.E06k.restart.reason || '')
      && R.E06k.verify && R.E06k.nextSave && !R.E06k.nextSave.stale, R.E06k);

  /* E06l: two tabs on the same storage, and refused deletes */
  await run('E06l', async () => { const g = await fromBase(); const p1 = g.p; const K = await KEY(p1); const out = {};
    await stepN(p1, 1); await tight(p1); await save(p1); const tx1 = (await status(p1)).lastWrite.tx; await p1.evaluate(() => window.__q.off());
    const t2 = await relaunch({ ctx: g.ctx }, null); const p2 = t2.p; /* the second tab opens the same save */
    await stepN(p2, 2); await tight(p2); await save(p2); const tx2 = (await status(p2)).lastWrite.tx; const G2 = await genOf(p2); await p2.evaluate(() => window.__q.off());
    const k2 = await keys(p2);
    await stepN(p1, 1); await tight(p1); await save(p1); const s1b = await status(p1); const tx1b = s1b.lastWrite.tx; const G1b = await genOf(p1); await p1.evaluate(() => window.__q.off());
    const k3 = await keys(p1);
    /* another tab's copy written just now (a save it is committing) must survive this tab's cleanup; an old orphan of this game is removed; another lineage's is kept */
    const crafted = await p1.evaluate(K => { const r = JSON.parse(localStorage.getItem(K + '_maprec.' + window.__atlasMap.status().lastWrite.tx)); const fresh = Object.assign({}, r, { tx: 'aaaaaaaaaaaaaaaa', at: Date.now() }), old = Object.assign({}, r, { tx: 'bbbbbbbbbbbbbbbb', at: Date.now() - 3600e3 });
      localStorage.setItem(K + '_maprec.aaaaaaaaaaaaaaaa', JSON.stringify(fresh)); localStorage.setItem(K + '_maprec.bbbbbbbbbbbbbbbb', JSON.stringify(old)); return true; }, K);
    await stepN(p1, 1); await save(p1); const s1c = await status(p1); const k4 = await keys(p1);
    /* deletes refused: the save still commits; the spare copies stay and are retried by the next commit */
    await stepN(p1, 1); await tight(p1); await save(p1); await p1.evaluate(() => window.__q.off()); const k5a = await keys(p1);
    await p1.evaluate(K => window.__q.remFail({ prefix: K + '_maprec' }), K); await stepN(p1, 1); await save(p1); const s1d = await status(p1); const k5 = await keys(p1); await p1.evaluate(() => window.__q.off());
    await stepN(p1, 1); await save(p1); const s1e = await status(p1); const k6 = await keys(p1); const G1e = await genOf(p1);
    await p2.close(); const r = await relaunch({ ctx: g.ctx }, p1); const back = await restoredAs(r.p, { G2, G1b, G1e });
    const has = (ks, tx) => ks.some(x => x.k === K + '_maprec.' + tx);
    out.twoTabs = { tx1, tx2, tx1b, afterTab2: recKeys(k2, K), afterTab1again: recKeys(k3, K), tab2CopyKeptWhileRecent: has(k3, tx2), tab1FirstCopyCleaned: !has(k3, tx1) || has(k2, tx1) && !has(k3, tx1) };
    out.crafted = { cleanup: s1c.lastWrite.cleanup, freshOtherTabKept: has(k4, 'aaaaaaaaaaaaaaaa'), oldOrphanRemoved: !has(k4, 'bbbbbbbbbbbbbbbb') };
    out.deleteRefused = { before: recKeys(k5a, K), write: lw(s1d), after: recKeys(k5, K), next: lw(s1e), afterNext: recKeys(k6, K) };
    out.restart = back; out.errs = t2.errs.concat(r.errs).slice(0, 3); R.E06l = out; await g.ctx.close(); });
  ok('E06l', '2 タブ：互いの控えを壊さない（相手のタブが直前に書いた控えは片付けない・自分の古い控えと古い孤児は片付ける）。最後にコミットした本体の世代が経済・地図とも戻る。削除が拒否されてもセーブは成立し、次のコミットで片付ける。経済の本体は最後に書いたタブが勝つ（単一書き手の前提、rev85 と同じ）',
    !!R.E06l && !R.E06l.exception && R.E06l.twoTabs.tab2CopyKeptWhileRecent && R.E06l.crafted.freshOtherTabKept && R.E06l.crafted.oldOrphanRemoved && R.E06l.crafted.cleanup
      && R.E06l.deleteRefused.write.economy === 'saved' && R.E06l.deleteRefused.write.cleanup && R.E06l.deleteRefused.write.cleanup.failed.length > 0 && R.E06l.deleteRefused.next.cleanup && R.E06l.deleteRefused.next.cleanup.removed.length > 0 && R.E06l.deleteRefused.afterNext.length < R.E06l.deleteRefused.after.length
      && R.E06l.restart.econ === 'G1e' && R.E06l.restart.map === 'G1e' && /^restored/.test(R.E06l.restart.mode) && !R.E06l.errs.length, R.E06l);

  /* helpers used above that must not depend on the page */
  function window_hash(m) { return H.R.hash(m); }
};

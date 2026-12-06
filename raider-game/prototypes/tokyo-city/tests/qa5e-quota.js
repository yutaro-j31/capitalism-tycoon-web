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
   - getRule: the read-back of a key written after the rule was armed returns nothing / another record / a truncated text, or is refused.
   - block: holds every write between two steps of a multi-step check (the game's own 2 s save retry must not land while rules are re-armed).
   - trace: a full dump of localStorage after every successful setItem / removeItem (each one is a write boundary where the page could be killed). */
const path = require('path');

const QLIB = `window.__q = (() => { const P = Storage.prototype, rSet = P.setItem, rRem = P.removeItem, rGet = P.getItem; let cap = null, rules = [], remFail = [], getRules = [], trace = null, blocked = false; const log = [];
  const used = s => { let n = 0; for (let i = 0; i < s.length; i++) { const k = s.key(i); n += k.length + (rGet.call(s, k) || '').length; } return n; };
  const mk = e => e === 'quota' ? new DOMException('quota exceeded (QA)', 'QuotaExceededError') : e === 'security' ? new DOMException('write refused (QA)', 'SecurityError') : e === 'security-quota-msg' ? new DOMException('storage quota is not accessible in this context (QA)', 'SecurityError') : new Error('disk I/O error (QA)');
  const isStub = v => { try { const m = JSON.parse(v).map; return !!(m && m.evicted && !m.alloc); } catch (e) { return false; } };
  /* what a body text is: a stub naming a copy / naming none, a full body whose history was trimmed, a full body (Fix2 injection points) */
  const cls = v => { try { const m = JSON.parse(v).map; if (m && m.evicted && !m.alloc) return m.evicted.tx ? 'stub-copy' : 'stub-nocopy'; const c = m && m.alloc && m.alloc.tyo; return c && Array.isArray(c.history) && !c.history.length ? 'trimmed' : 'full'; } catch (e) { return 'other'; } };
  const whenOK = (r, v) => !r.when || (r.when === 'stub' ? isStub(v) : r.when === 'full' ? !isStub(v) : cls(v) === r.when);
  const hit = (r, k, v) => (r.key === k || (r.prefix != null && k.indexOf(r.prefix) === 0)) && (r.max == null || v.length > r.max) && whenOK(r, v) && (r.n == null || r.n > 0);
  const dump = () => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = rGet.call(localStorage, k); } return o; };
  P.setItem = function (k, v) { v = String(v); if (this === localStorage) { if (blocked) throw mk('quota'); /* see block() */
      for (const r of rules) if (hit(r, k, v)) { if (r.n != null) r.n--; log.push({ op: 'set', k, len: v.length, fail: r.error }); throw mk(r.error); }
      if (cap != null) { const old = rGet.call(this, k), need = used(this) - (old == null ? 0 : k.length + old.length) + k.length + v.length; if (need > cap) { log.push({ op: 'set', k, len: v.length, fail: 'quota(origin ' + need + '>' + cap + ')' }); throw mk('quota'); } } }
    const r = rSet.call(this, k, v); if (this === localStorage) { for (const g of getRules) g.fresh[k] = 1; log.push({ op: 'set', k, len: v.length }); if (trace) trace.push({ after: 'set ' + k, s: dump() }); } return r; };
  P.removeItem = function (k) { if (this === localStorage) for (const r of remFail) if (r.key === k || (r.prefix != null && k.indexOf(r.prefix) === 0)) { log.push({ op: 'rem', k, fail: 'security' }); throw mk('security'); }
    const r = rRem.call(this, k); if (this === localStorage) { log.push({ op: 'rem', k }); if (trace) trace.push({ after: 'rem ' + k, s: dump() }); } return r; };
  /* read-back failures: only for a key written AFTER the rule was armed (the new copy of the save under test), never for copies that were already there */
  P.getItem = function (k) { if (this === localStorage) for (const g of getRules) if (k.indexOf(g.prefix) === 0 && g.fresh[k]) { log.push({ op: 'get', k, fail: g.mode }); if (g.mode === 'refuse') throw mk('security'); if (g.mode === 'missing') return null; const t = rGet.call(this, k);
      if (g.mode === 'corrupt') return t.slice(0, t.length >> 1); const o = JSON.parse(t); o.week += 1; return JSON.stringify(o); }
    return rGet.call(this, k); };
  const fnv = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16).padStart(8, '0'); };
  return { cap(n) { cap = n; }, rule(r) { rules.push(Object.assign({}, r)); }, remFail(r) { remFail.push(r); }, getRule(r) { getRules.push({ prefix: r.prefix, mode: r.mode, fresh: {} }); },
    /* block(true): every localStorage write fails (quota, not logged) until block(false). The game retries a failed save every 2 s; between two steps of a
       multi-step check the rules are being re-armed over several round trips, and a retry landing there would write a save the check did not make. */
    block(b) { blocked = !!b; }, off() { cap = null; rules = []; remFail = []; getRules = []; }, used: () => used(localStorage),
    keys: () => Object.keys(dump()).sort().map(k => { const v = rGet.call(localStorage, k); return { k, len: v.length, h: fnv(v) }; }), traceOn() { trace = [{ after: 'start', s: dump() }]; }, traceOff() { const t = trace; trace = null; return t; },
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
  /* Phase 7f: bWeeks = weeks between A's save and B's (default 1). The BUG-01 origin-cap window (capFor) is B's full body over A's stored stub minus the
     copy: A's stub carries map.cities, which grows with every map city (305 units with 10 cities, 171 with 12: below the 300-unit guard). The BUG-01
     scenarios save B two weeks after A, so B's economy body is larger by a week of history; the guard, the checks and the failure rules are unchanged. */
  const aThenB = async (id, failB, bWeeks) => { const g = await fromBase(); let p = g.p; const K = await KEY(p);
    await stepN(p, 1); const tA = await tight(p); await save(p); const A = await genOf(p), sA = await status(p), kA = await keys(p); await p.evaluate(() => window.__q.off());
    await stepN(p, bWeeks || 1); const rsBefore = (await econ(p)).rs; await p.evaluate(() => window.__q.log()); const setup = await failB(p, K); let threw = null, qlog = [], saved = null;
    const histBefore = await p.evaluate(() => { const m = window.__atlas.S.map; return m && m.alloc && m.alloc.tyo ? (m.alloc.tyo.history || []).length : null; });
    /* Phase 6A (F2-03 root cause): rev85 retries a failed save every 2 s (setInterval). The status is read in the SAME synchronous call as the save, so a retry
       can never replace the result under test (on a loaded machine the next round-trip came after the retry: shots/v5f/runs/fast-final-2, docs/PHASE6A.md §6) */
    let sB0 = null; try { [saved, qlog, sB0] = await p.evaluate(() => { const r = window.__atlas.save(); return [r, window.__q.log(), window.__atlasMap.status()]; }); } catch (e) { threw = String(e).slice(0, 120); }
    const sB = sB0 || await status(p), kB = await keys(p), B = await genOf(p), tB = await toast(p), rsAfter = (await econ(p)).rs;
    const xB = await p.evaluate(() => { const w = document.getElementById('b5warn'), S = window.__atlas.S, m = S.map, exp = window.__atlasMap.recoveryText(), e = exp ? JSON.parse(exp) : null, body = window.__q.dump()[window.__atlas.SAVE_KEY]; let sw = null; try { sw = JSON.parse(body).week; } catch (x) {}
      return { warn: w && !w.hidden ? w.dataset.kind : null, cause: w && !w.hidden ? w.dataset.cause || null : null, warnText: w && !w.hidden ? w.textContent.slice(0, 220) : null, memMapFull: !!(m && m.alloc && !m.evicted), histMem: m && m.alloc && m.alloc.tyo ? (m.alloc.tyo.history || []).length : null, week: S.week, storedWeek: sw,
        exportWeek: e ? e.week : null, exportIsMemoryMap: !!e && JSON.stringify(e.map) === JSON.stringify(m) }; }); xB.histBefore = histBefore;
    const r2 = await relaunch(g, p); p = r2.p; const back = await restoredAs(p, { A, B }), kR = await keys(p);
    const row = { tight: tA, bWeeks: bWeeks || 1, setup: setup || null, A: { write: lw(sA), recKeys: recKeys(kA, K) }, B: { saved, write: lw(sB), failure: sB.lastWrite.failure === undefined ? undefined : sB.lastWrite.failure, newCopy: sB.lastWrite.newCopy === undefined ? undefined : sB.lastWrite.newCopy, thrown: sB.lastWrite.error || null /* the error write() threw, as recorded by write() itself: rev85's save() catches it and shows its toast */, x: xB, recKeys: recKeys(kB, K), toast: tB, threw, rngUntouched: rsBefore === rsAfter, ops: qlog.filter(x => x.k.indexOf(K) === 0).map(x => x.op + ' ' + x.k.slice(K.length) + (x.fail ? ' FAIL ' + x.fail : '')) },
      restart: back, keysAfterRestart: recKeys(kR, K), bodyValid: await bodyOK(p), errs: r2.errs.slice(0, 3), keyList: { afterA: kA, afterB: kB, afterRestart: kR } };
    await g.ctx.close(); return row; };
  const aOK = r => r.A.write.map === 'recovery-copy' && r.B.write.economy === 'not-saved' && r.B.write.previous && r.B.write.previous.kept === true && r.B.write.previous.week === r.restart.week
    && r.restart.econ === 'A' && r.restart.map === 'A' && r.restart.mode === 'restored-from-recovery' && r.bodyValid && !r.errs.length && r.B.rngUntouched;

  /* ================= Phase 5E Fix2: F2-01 … F2-12 (instruction §4) =================
     Each check records { core, report }: `core` is black-box behaviour (what was written in which order, what a restart reads back); `report` is the
     Fix2 reporting surface (lastWrite.failure / newCopy, the not-saved strip, the thrown error name). The pre-fix build has no such fields, so on that
     build `report` is always false; the before/after comparison of BUG-01 / BUG-02 is `core` (F2-01, F2-04).
     Injection points (all on Storage.prototype of the page, localStorage only): setItem rules by key / prefix and by what the text is (full body, body with
     its history trimmed, stub naming a copy, stub naming no copy), an origin-wide cap, getItem rules on the copy prefix (read-back), removeItem refusal.
     Rules are NOT count-limited: the game retries a failed save every 2 s, and the retry must meet the same condition. */
  const f2 = async () => {
    const seq = r => r.B.write.tries.join(' > ');
    const bodySets = r => r.B.ops.filter(x => /^set $|^set  FAIL/.test(x)), copySets = r => r.B.ops.filter(x => /^set _maprec\./.test(x));
    const stubTried = r => r.B.write.tries.some(x => /^economy-only/.test(x));
    const recSame = r => stable(r.keyList.afterA.filter(x => x.k.indexOf('_maprec') >= 0)) === stable(r.keyList.afterB.filter(x => x.k.indexOf('_maprec') >= 0)); /* same keys, same bytes (hash) */
    const fl = (r, stage, kind) => !!r.B.failure && r.B.failure.stage === stage && r.B.failure.kind === kind;
    const NAME = { quota: 'QuotaExceededError', refused: 'SecurityError', verify: 'MapCopyVerifyError', error: 'Error' };
    const rep = (r, stage, kind) => fl(r, stage, kind) && !!r.B.thrown && r.B.thrown.name === NAME[kind] && r.B.x.warn === 'not-saved' && r.B.x.cause === kind && /セーブに失敗/.test(r.B.toast);
    const mem = r => r.B.x.memMapFull && r.B.x.histMem === r.B.x.histBefore && r.B.x.exportWeek === r.B.x.week && r.B.x.exportIsMemoryMap; /* memory keeps B's whole map; the manual export is B's */
    const chk = (id, title, core, report, d) => ok(id, title, !!core && !!report, Object.assign({ verdict: { core: !!core, report: !!report } }, d));
    /* an ORIGIN-WIDE cap (no per-key rule). room = free space before B's save. lo/hi are measured from B's own texts:
       'bug01': the new copy fits (room >= copy) but the stub naming it does not fit beside it (room < copy + d), d = stub(B) - body(A) in storage;
       'copyQuota': not even the copy fits (room < copy), the economy alone does (room >= d). The full and history-trimmed bodies do not fit in either. */
    const capFor = (p, how) => p.evaluate(how => { const K = window.__atlas.SAVE_KEY, o = JSON.parse(window.__atlas.exportText()), full = JSON.stringify(o).length, map = JSON.stringify(o.map).length, hist = JSON.stringify(o.map.alloc.tyo.history || []).length;
      const old = (localStorage.getItem(K) || '').length, used = window.__q.used();
      const ev = { v: 2, tx: '0123456789abcdef', week: o.week, gen: o.map.saved ? o.map.saved.gen : 0, reason: 'quota', bytes: map, mapHash: '0123456789abcdef', recovery: 'copy' };
      const stubMap = JSON.stringify({ schemaVersion: 1, lineage: o.map.lineage, cities: o.map.cities, evicted: ev }).length, stub = full - map + stubMap, copy = (K + '_maprec.0123456789abcdef').length + map + JSON.stringify({ kind: 'atlas-map-recovery', v: 2, tx: ev.tx, saveKey: K, at: Date.now(), lineage: o.map.lineage, week: o.week, gen: ev.gen, mapHash: ev.mapHash, map: 0 }).length;
      const d = stub - old, trimmed = full - hist - old; let lo, hi;
      if (how === 'bug01') { lo = copy; hi = Math.min(copy + d, trimmed); } else { lo = Math.max(d, 0); hi = Math.min(copy, trimmed); }
      const m = { how, units: 'UTF-16 code units, key + value over every key of the origin', used, bodyInStorage: old, fullB: full, mapB: map, historyB: hist, stubB: stub, copyB: copy, d, lo, hi };
      if (hi - lo < 300) { m.error = 'window too small'; return m; } m.room = Math.round((lo + hi) / 2); m.cap = used + m.room; window.__q.cap(m.cap); return m; }, how);
    const bodyFull = (p, K) => tight(p); /* per-key: a body above "economy + 400" is refused with quota, a stub fits (as E06) */
    const saveU = p => p.evaluate(() => { window.__q.block(false); return window.__atlas.save(); }); /* multi-step checks: writes are held (block) between steps, released in the same call as the save */
    const R2 = {}; extra.f2 = R2;
    const runF = async (id, fn) => { try { await fn(); } catch (e) { R2[id] = Object.assign(R2[id] || {}, { exception: String(e && e.stack || e).slice(0, 600) }); } };
    const bSaved = r => r.B.write.economy === 'saved' && r.B.write.map === 'lost' && r.B.x.warn === 'evicted-lost' && r.restart.econ === 'B' && r.restart.mode === 'degraded' && r.restart.map === 'provisional' && r.restart.provisionalEquals !== 'A' && r.restart.warn === 'degraded' && r.bodyValid && !r.errs.length && r.B.rngUntouched;

    /* F2-01 (BUG-01) */
    await runF('F2-01', async () => { R2['F2-01'] = await aThenB('F2-01', async p => capFor(p, 'bug01'), 2); });
    { const r = R2['F2-01']; chk('F2-01', 'BUG-01：origin 総量の上限で、B の控えは書けるが控えつきの本体は入らない → 控えを取り下げ、控えなしの経済のみを再試行して B の経済を保存（地図は「保存できていない」と明示、A の地図と取り違えない）',
      r && !r.exception && !r.setup.error && seq(r) === 'full:quota > history-trimmed:quota > recovery-copy:ok > economy-only:quota > new-copy-taken-back:ok > economy-only-no-copy:ok' && bSaved(r) && !r.keysAfterRestart.length && r.B.x.exportWeek === r.B.x.week,
      r && !r.exception && r.B.failure === null && !r.B.thrown && r.B.newCopy && r.B.newCopy.takenBack === true && r.B.newCopy.orphan === null, r); }

    /* F2-02 */
    await runF('F2-02', async () => { R2['F2-02'] = await aThenB('F2-02', async (p, K) => { await p.evaluate(K => window.__q.rule({ key: K, when: 'stub-nocopy', error: 'quota' }), K); return capFor(p, 'bug01'); }, 2); });
    { const r = R2['F2-02']; chk('F2-02', 'F2-01 と同じ条件で、控えを取り下げても B の本体が入らない → 再試行も容量不足で失敗、A の経済と地図全体が戻る、B は未保存、原因は容量不足',
      r && !r.exception && !r.setup.error && seq(r) === 'full:quota > history-trimmed:quota > recovery-copy:ok > economy-only:quota > new-copy-taken-back:ok > economy-only-no-copy:quota' && aOK(r) && recSame(r) && mem(r),
      r && !r.exception && rep(r, 'economy-only-no-copy', 'quota') && r.B.newCopy.takenBack === true, r); }

    /* F2-03 */
    await runF('F2-03', async () => { R2['F2-03'] = {
      capNoRoom: await aThenB('F2-03', async (p, K) => { await p.evaluate(K => window.__q.remFail({ prefix: K + '_maprec' }), K); return capFor(p, 'bug01'); }, 2),
      retryFits: await aThenB('F2-03', async (p, K) => { await p.evaluate(K => { window.__q.remFail({ prefix: K + '_maprec' }); window.__q.rule({ key: K, when: 'stub-copy', error: 'quota' }); }, K); return bodyFull(p, K); }) }; });
    { const r = R2['F2-03'], a = r && r.capNoRoom, b = r && r.retryFits, orphanOf = x => x.B.newCopy && x.B.newCopy.orphan;
      chk('F2-03', '控えつき本体が容量不足 → 新しい控えの削除にも失敗：削除の失敗は原因（容量不足）を上書きしない。再試行は控えを名指ししない本体だけ。(a) 空きが戻らず再試行も容量不足 → A が戻る (b) 再試行が入る → B の経済を保存。残った控えは孤立として別に記録し、どの世代の地図としても読まれない',
        r && !r.exception && !a.setup.error && seq(a) === 'full:quota > history-trimmed:quota > recovery-copy:ok > economy-only:quota > new-copy-taken-back:refused > economy-only-no-copy:quota' && aOK(a) && a.B.recKeys.length === a.A.recKeys.length + 1
          && seq(b) === 'full:quota > history-trimmed:quota > recovery-copy:ok > economy-only:quota > new-copy-taken-back:refused > economy-only-no-copy:ok' && bSaved(b),
        r && !r.exception && rep(a, 'economy-only-no-copy', 'quota') && a.B.newCopy.takenBack === false && a.B.newCopy.takeBackError.kind === 'refused' && !!orphanOf(a) && a.B.recKeys.some(k => orphanOf(a).endsWith(k))
          && b.B.failure === null && b.B.newCopy.takenBack === false && !!orphanOf(b) && b.B.write.cleanup && b.B.write.cleanup.failed.length > 0, r); }

    /* F2-04 (BUG-02) */
    await runF('F2-04', async () => { R2['F2-04'] = await aThenB('F2-04', async (p, K) => { await p.evaluate(K => window.__q.rule({ prefix: K + '_maprec', error: 'security' }), K); return bodyFull(p, K); }); });
    { const r = R2['F2-04']; chk('F2-04', 'BUG-02：経済のみの本体は書ける状態で、控えの書き込みが SecurityError → 経済のみの保存を試みず停止。A の経済と地図全体が戻る、B は未保存、原因は「拒否」',
      r && !r.exception && seq(r) === 'full:quota > history-trimmed:quota > recovery-copy:refused' && !stubTried(r) && bodySets(r).length === 2 && bodySets(r).every(x => /FAIL/.test(x)) && aOK(r) && recSame(r) && mem(r),
      r && !r.exception && rep(r, 'recovery-copy', 'refused') && r.B.newCopy.written === false, r); }

    /* F2-05 */
    await runF('F2-05', async () => { R2['F2-05'] = await aThenB('F2-05', async (p, K) => { await p.evaluate(K => window.__q.rule({ prefix: K + '_maprec', error: 'error' }), K); return bodyFull(p, K); }); });
    { const r = R2['F2-05']; chk('F2-05', '控えの書き込みがその他の I/O エラー → 停止、A を保持、原因は「エラー」（容量不足でも拒否でもない）',
      r && !r.exception && seq(r) === 'full:quota > history-trimmed:quota > recovery-copy:error' && !stubTried(r) && aOK(r) && recSame(r) && mem(r), r && !r.exception && rep(r, 'recovery-copy', 'error'), r); }

    /* F2-06 */
    await runF('F2-06', async () => { const o = {}; for (const mode of ['missing', 'differs', 'corrupt', 'refuse']) o[mode] = await aThenB('F2-06', async (p, K) => { await p.evaluate(([K, mode]) => window.__q.getRule({ prefix: K + '_maprec', mode }), [K, mode]); return bodyFull(p, K); }); R2['F2-06'] = o; });
    { const r = R2['F2-06'], want = { missing: 'read-back-missing', differs: 'read-back-differs', corrupt: 'read-back-differs', refuse: 'read-back-refused' }, each = f => r && !r.exception && Object.keys(want).every(m => r[m] && f(r[m], m));
      chk('F2-06', '控えは書けたが読み戻しで (1) 無い (2) 中身が違う (3) 壊れている (4) 読み取り拒否 → それぞれ検証失敗として停止（経済のみの保存を試みない）、確認できなかった新しい控えだけ片付け、A を保持',
        each((x, m) => seq(x) === 'full:quota > history-trimmed:quota > recovery-copy:verify(' + want[m] + ') > new-copy-taken-back:ok' && !stubTried(x) && copySets(x).length === 1 && aOK(x) && recSame(x) && mem(x)),
        each(x => rep(x, 'recovery-copy-verify', 'verify') && x.B.newCopy.written === true && x.B.newCopy.verified === false && x.B.newCopy.takenBack === true && x.B.newCopy.orphan === null), r); }

    /* F2-07 */
    await runF('F2-07', async () => { const mk = (err, rem) => aThenB('F2-07', async (p, K) => { await p.evaluate(([K, err, rem]) => { window.__q.rule({ key: K, when: 'stub', error: err }); if (rem) window.__q.remFail({ prefix: K + '_maprec' }); }, [K, err, rem]); return bodyFull(p, K); });
      R2['F2-07'] = { security: await mk('security'), error: await mk('error'), securityQuotaWords: await mk('security-quota-msg'), securityCleanupFails: await mk('security', true) }; });
    { const r = R2['F2-07'], K4 = { security: 'refused', error: 'error', securityQuotaWords: 'refused', securityCleanupFails: 'refused' }, each = f => r && !r.exception && Object.keys(K4).every(m => r[m] && f(r[m], m));
      chk('F2-07', '控えつきの本体が SecurityError／その他のエラー（メッセージに quota の語を含む SecurityError も）→ 再試行しない、A を保持。新しい控えの片付けが成功しても失敗しても原因は変わらない',
        each((x, m) => seq(x) === 'full:quota > history-trimmed:quota > recovery-copy:ok > economy-only:' + K4[m] + ' > new-copy-taken-back:' + (m === 'securityCleanupFails' ? 'refused' : 'ok') && aOK(x) && mem(x) && (m === 'securityCleanupFails' ? x.B.recKeys.length === x.A.recKeys.length + 1 : recSame(x))),
        each((x, m) => rep(x, 'economy-only', K4[m]) && x.B.newCopy.takenBack === (m !== 'securityCleanupFails') && (m === 'securityCleanupFails' ? !!x.B.newCopy.orphan && x.B.newCopy.takeBackError.kind === 'refused' : x.B.newCopy.orphan === null)), r); }

    /* F2-08 */
    await runF('F2-08', async () => { const atFull = err => aThenB('F2-08', (p, K) => p.evaluate(([K, err]) => { window.__q.rule({ key: K, error: err }); return { rule: 'body: ' + err }; }, [K, err]));
      const atTrim = err => aThenB('F2-08', async (p, K) => { await p.evaluate(([K, err]) => window.__q.rule({ key: K, when: 'trimmed', error: err }), [K, err]); return bodyFull(p, K); });
      R2['F2-08'] = { fullSecurity: await atFull('security'), fullError: await atFull('error'), fullSecurityQuotaWords: await atFull('security-quota-msg'), trimSecurity: await atTrim('security'), trimError: await atTrim('error') }; });
    { const r = R2['F2-08'], W = { fullSecurity: ['full', 'refused'], fullError: ['full', 'error'], fullSecurityQuotaWords: ['full', 'refused'], trimSecurity: ['history-trimmed', 'refused'], trimError: ['history-trimmed', 'error'] }, each = f => r && !r.exception && Object.keys(W).every(m => r[m] && f(r[m], W[m]));
      chk('F2-08', '完全保存／履歴を削った保存の段階で容量不足以外の失敗（拒否・その他・quota の語を含む拒否）→ 以降の段階へ進まない（控えも経済のみも書かない）、A を保持、履歴は記憶上に戻る',
        each((x, w) => seq(x) === (w[0] === 'full' ? 'full:' + w[1] : 'full:quota > history-trimmed:' + w[1]) && !copySets(x).length && !stubTried(x) && aOK(x) && recSame(x) && mem(x) && x.B.x.histBefore > 0),
        each((x, w) => rep(x, w[0], w[1]) && x.B.newCopy === null), r); }

    /* F2-09 */
    await runF('F2-09', async () => { R2['F2-09'] = { rule: await aThenB('F2-09', async (p, K) => { await p.evaluate(K => window.__q.rule({ prefix: K + '_maprec', error: 'quota' }), K); return bodyFull(p, K); }), originCap: await aThenB('F2-09', async p => capFor(p, 'copyQuota')) }; });
    { const r = R2['F2-09'], each = f => r && !r.exception && ['rule', 'originCap'].every(m => r[m] && f(r[m]));
      chk('F2-09', '控えの書き込みが本当の容量不足（控えのキーへの規則／origin 総量の上限）→ 従来どおり B の経済のみを保存、「地図は保存できていない」警告と書き出し、再起動は明示の縮退（A の控えを B の地図にしない）',
        each(x => !x.setup.error && seq(x) === 'full:quota > history-trimmed:quota > recovery-copy:quota > economy-only:ok' && bSaved(x) && x.B.x.exportWeek === x.B.x.week && x.B.x.exportIsMemoryMap),
        each(x => x.B.failure === null && x.B.newCopy && x.B.newCopy.written === false && x.B.newCopy.orphan === null), r); }

    /* F2-10: after the F2-01 / F2-04 failures, space / permission comes back */
    await runF('F2-10', async () => { const one = async (arm, bWeeks) => { const g = await fromBase(); let p = g.p; const K = await KEY(p); /* bWeeks: as aThenB (Phase 7f) */
        await stepN(p, 1); await tight(p); await save(p); const txA = (await status(p)).lastWrite.tx; await p.evaluate(() => window.__q.off());
        const bak = await p.evaluate(() => window.__atlas.backupSave()), bakText = await p.evaluate(K => localStorage.getItem(K + '_bak'), K); /* the game's own backup now refers to A's copy */
        await stepN(p, bWeeks || 1); const setup = await arm(p, K); await save(p); const s1 = await status(p), k1 = recKeys(await keys(p), K), w1 = await warnKind(p); await p.evaluate(() => window.__q.off());
        await stepN(p, 1); const sv = await save(p), s2 = await status(p), C = await genOf(p), k2 = recKeys(await keys(p), K), w2 = await warnKind(p), t2 = await p.evaluate(() => (document.getElementById('toasts') || {}).textContent || ''), bakSame = bakText === await p.evaluate(K => localStorage.getItem(K + '_bak'), K);
        const r2 = await relaunch(g, p); p = r2.p; const back = await restoredAs(p, { C }), k3 = recKeys(await keys(p), K);
        const bakAfter = await p.evaluate(K => { const t = localStorage.getItem(K + '_bak'); const o = t && window.__atlas.parseSave(t); return { present: !!t, valid: !!o }; }, K);
        await stepN(p, 1); const sv4 = await save(p), s4 = await status(p);
        const row = { setup, txA, backupWritten: bak, failed: { write: lw(s1), failure: s1.lastWrite.failure, warn: w1, recKeys: k1 }, next: { saved: sv, write: lw(s2), failure: s2.lastWrite.failure, warn: w2, toast: t2, recKeys: k2 }, restart: back, keysAfterRestart: k3, bakAfter,
          bakCopyKept: k1.indexOf('_maprec.' + txA) >= 0 && k2.indexOf('_maprec.' + txA) >= 0, bakUnchangedBySaves: bakSame, note: 'after the restart the game rewrites _bak from the new body (its own behaviour), so A\'s copy is then referred to by nothing and may be removed', afterRestartSave: { saved: sv4, write: lw(s4) }, errs: r2.errs.slice(0, 3) };
        await g.ctx.close(); return row; };
      R2['F2-10'] = { afterBug01: await one(async p => capFor(p, 'bug01'), 2), afterCopyRefused: await one(async (p, K) => { await p.evaluate(K => window.__q.rule({ prefix: K + '_maprec', error: 'security' }), K); return bodyFull(p, K); }) }; });
    { const r = R2['F2-10'], each = f => r && !r.exception && ['afterBug01', 'afterCopyRefused'].every(m => r[m] && f(r[m], m));
      chk('F2-10', 'F2-01／F2-04 の失敗のあと空き・権限が戻る → 次のセーブは地図全体を保存、再起動でその世代の経済と地図、片付けも成功。本編のバックアップが参照する控えは残す',
        each((x, m) => (m === 'afterBug01' ? x.failed.write.economy === 'saved' && x.failed.write.map === 'lost' : x.failed.write.economy === 'not-saved') && x.next.saved === true && x.next.write.economy === 'saved' && x.next.write.map === 'full' && !x.next.warn
          && x.restart.econ === 'C' && x.restart.map === 'C' && x.bakCopyKept && x.bakUnchangedBySaves && x.next.recKeys.length === 1 && x.bakAfter.valid && x.afterRestartSave.saved === true && x.afterRestartSave.write.map === 'full' && !x.errs.length),
        each((x, m) => x.next.failure === null && (m === 'afterBug01' ? x.failed.failure === null && x.failed.warn === 'evicted-lost' : x.failed.failure && x.failed.failure.kind === 'refused' && x.failed.warn === 'not-saved') && (m === 'afterBug01' || /再び書き込める/.test(x.next.toast))), r); }

    /* F2-11: what the page says right after a failure (from the rows above: nothing is re-run) */
    { const rows = { 'F2-02': R2['F2-02'], 'F2-03a': R2['F2-03'] && R2['F2-03'].capNoRoom, 'F2-04': R2['F2-04'], 'F2-05': R2['F2-05'], 'F2-06 missing': R2['F2-06'] && R2['F2-06'].missing, 'F2-07 cleanup fails': R2['F2-07'] && R2['F2-07'].securityCleanupFails, 'F2-08 trim': R2['F2-08'] && R2['F2-08'].trimSecurity };
      const d = Object.fromEntries(Object.entries(rows).map(([k, x]) => [k, !x || !x.B ? null : { memoryMapWhole: x.B.x.memMapFull, historyInMemory: [x.B.x.histBefore, x.B.x.histMem], manualExport: { week: x.B.x.exportWeek, memoryWeek: x.B.x.week, isMemoryMap: x.B.x.exportIsMemoryMap }, lastWrite: { economy: x.B.write.economy, map: x.B.write.map, trade: x.B.write.trade, previous: x.B.write.previous, failure: x.B.failure, newCopy: x.B.newCopy }, strip: { kind: x.B.x.warn, cause: x.B.x.cause, text: x.B.x.warnText }, thrown: x.B.thrown, storedWeek: x.B.x.storedWeek, restartWeek: x.restart.week, bWeeks: x.bWeeks || 1 }]));
      const all = f => Object.values(d).every(v => v && f(v));
      chk('F2-11', '失敗直後：記憶上の地図は B のまま全体を保持、手動の書き出しは B の地図、lastWrite は「取引は記憶上で成立・経済は未保存・地図は未書き込み・前回のセーブは保持（その週）」、保存されている世代（A）と表示が一致。原因の分類と片付けの結果は別の欄',
        all(v => v.memoryMapWhole && v.historyInMemory[0] === v.historyInMemory[1] && v.manualExport.week === v.manualExport.memoryWeek && v.manualExport.isMemoryMap && v.lastWrite.economy === 'not-saved' && v.lastWrite.map === 'not-written' && v.lastWrite.trade === 'applied-in-memory' && v.lastWrite.previous.kept === true && v.lastWrite.previous.week === v.storedWeek && v.storedWeek === v.restartWeek && v.storedWeek === v.manualExport.memoryWeek - v.bWeeks /* A's week: B is bWeeks after A (1, or 2 in the BUG-01 rows since Phase 7f) */),
        all(v => v.lastWrite.failure && v.thrown && v.thrown.name === NAME[v.lastWrite.failure.kind] && v.strip.kind === 'not-saved' && v.strip.cause === v.lastWrite.failure.kind && v.strip.text.indexOf('前回のセーブ（' + v.storedWeek + ' 週）') >= 0)
          && d['F2-03a'] && d['F2-03a'].lastWrite.failure.kind === 'quota' && d['F2-03a'].lastWrite.newCopy.takeBackError.kind === 'refused' && d['F2-07 cleanup fails'] && d['F2-07 cleanup fails'].lastWrite.failure.kind === 'refused' && d['F2-07 cleanup fails'].lastWrite.newCopy.takenBack === false, d); }

    /* F2-12: boundaries */
    await runF('F2-12', async () => { const out = {};
      /* (a) the very first save of a slot: nothing to keep, nothing written, no key appears */
      { const g = await fromBase(), p = g.p, K = await KEY(p); await stepN(p, 1);
        for (const [name, arm] of [['copyRefused', async () => { await p.evaluate(K => window.__q.rule({ prefix: K + '_maprec', error: 'security' }), K); await bodyFull(p, K); }], ['copyQuota', async () => { await p.evaluate(K => window.__q.rule({ prefix: K + '_maprec', error: 'quota' }), K); await bodyFull(p, K); }]]) {
          await p.evaluate(K => { for (const k of Object.keys(window.__q.dump())) if (k === K || k.indexOf(K + '_maprec') === 0) localStorage.removeItem(k); }, K); const k0 = (await keys(p)).map(x => x.k);
          await arm(); const sv = await saveU(p), s = await status(p), k1 = (await keys(p)).map(x => x.k); await p.evaluate(sv => { window.__q.block(!sv); window.__q.off(); }, sv);
          out['first-' + name] = { saved: sv, write: lw(s), failure: s.lastWrite.failure, keysBefore: k0.filter(k => k.indexOf(K) === 0).map(k => k.slice(K.length)), keysAfter: k1.filter(k => k.indexOf(K) === 0).map(k => k.slice(K.length)) }; }
        await g.ctx.close(); }
      /* (b) keys that are not this save's new copy stay byte-identical through every Fix2 path: the Phase 5E single copy (v1), A's v2 copy, a future-version copy,
         a corrupt copy, another lineage's copy, another slot, _bak, unknown keys */
      { const g = await fromBase(); let p = g.p; const K = await KEY(p); await stepN(p, 1); await tight(p); await save(p); const txA = (await status(p)).lastWrite.tx; await p.evaluate(() => window.__q.off());
        const seeds = await p.evaluate(([K, txA]) => { const now = Date.now(), body = JSON.parse(localStorage.getItem(K)), lin = body.map.lineage, a = JSON.parse(localStorage.getItem(K + '_maprec.' + txA));
          const s = { [K + '_maprec']: JSON.stringify({ kind: 'atlas-map-recovery', v: 1, lineage: lin, week: body.week - 1, mapHash: a.mapHash, map: a.map }),
            [K + '_maprec.ffffffffffffffff']: JSON.stringify(Object.assign({}, a, { v: 3, tx: 'ffffffffffffffff', at: now - 3600e3, futureField: { keep: true } })), [K + '_maprec.eeeeeeeeeeeeeeee']: '{"kind":"atlas-map-recovery","v":2,"tx":"eeee',
            [K + '_maprec.fedcba9876543210']: JSON.stringify(Object.assign({}, a, { tx: 'fedcba9876543210', at: now - 3600e3, lineage: { id: 'a'.repeat(32), branch: 'b'.repeat(16), parent: null } })),
            'atlas_capital_save_v1': 'REAL-SAVE-NOT-OURS', 'atlas_capital_save_v1_bak': 'REAL-BAK', 'atlas_capital_save_v1_trial__phase5cd_bridge_copy_maprec.0123456789abcdef': 'OTHER-SLOT-COPY', [K + '_maprec.zzz']: 'UNKNOWN-UNDER-PREFIX', [K + '_maprecX']: 'NEAR-MISS', unrelated_key: 'U' };
          for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); window.__atlas.backupSave(); return Object.keys(s).concat([K + '_bak', K + '_maprec.' + txA]); }, [K, txA]);
        const snap = () => p.evaluate(ks => { const d = window.__q.dump(); return Object.fromEntries(ks.map(k => [k, d[k] == null ? null : d[k]])); }, seeds), s0 = await snap(), steps = [];
        const arms = { copyRefused: async () => { await p.evaluate(K => window.__q.rule({ prefix: K + '_maprec.', error: 'security' }), K); await bodyFull(p, K); }, verifyFails: async () => { await p.evaluate(K => window.__q.getRule({ prefix: K + '_maprec.', mode: 'corrupt' }), K); await bodyFull(p, K); },
          stubRefused: async () => { await p.evaluate(K => window.__q.rule({ key: K, when: 'stub', error: 'security' }), K); await bodyFull(p, K); }, bug01: async () => { await capFor(p, 'bug01'); }, bug01NoRoom: async () => { await p.evaluate(K => window.__q.rule({ key: K, when: 'stub-nocopy', error: 'quota' }), K); await capFor(p, 'bug01'); }, full: async () => {} };
        for (const how of ['copyRefused', 'verifyFails', 'stubRefused', 'bug01NoRoom', 'bug01', 'full']) { await stepN(p, 1); await arms[how](); const sv = await saveU(p), s = await status(p); await p.evaluate(sv => { window.__q.block(!sv); window.__q.off(); }, sv);
          const s1 = await snap(); steps.push({ how, saved: sv, economy: s.lastWrite.economy, map: s.lastWrite.map, failure: s.lastWrite.failure, cleanup: s.lastWrite.cleanup, tries: lw(s).tries, changed: seeds.filter(k => s1[k] !== s0[k]).map(k => k.slice(K.length) || k) }); }
        const G = await genOf(p); const r2 = await relaunch(g, p); p = r2.p; const back = await restoredAs(p, { G }); const s2 = await snap();
        out.seeded = { keys: seeds.map(k => k.indexOf(K) === 0 ? k.slice(K.length) : k), steps, restart: back, changedAfterRestart: seeds.filter(k => s2[k] !== s0[k]).map(k => k.indexOf(K) === 0 ? k.slice(K.length) : k), errs: r2.errs.slice(0, 3) }; await g.ctx.close(); }
      R2['F2-12'] = out; });
    { const r = R2['F2-12'], S = r && r.seeded, by = h => S && S.steps.find(x => x.how === h);
      /* allowed to change: nothing while saves fail. After the commits (bug01 = economy-only without a copy; full), A's own copy is no longer named by the body but IS named by _bak, so it stays too.
         _bak itself is rewritten by the game at boot (its own behaviour), so it is excluded from the after-restart comparison only.
         The Phase 5E single copy (v1, `_maprec`) is removed after a COMMIT once neither the body nor _bak refers to it (5E.1 design, E06h): allowed after a successful save only. */
      chk('F2-12', '境界：初回セーブ（前回なし）で控えが拒否／容量不足、5E の単一の控え（v1）・既存の v2 の控え・未来版の控え・壊れた控え・別 lineage・別スロット・_bak・未知のキーは、Fix2 の全経路（拒否・検証失敗・本体拒否・再試行失敗・再試行成功・完全保存）を通してバイト単位で同一',
        r && !r.exception && r['first-copyRefused'].saved === false && r['first-copyRefused'].write.previous.kept === false && stable(r['first-copyRefused'].keysBefore) === stable(r['first-copyRefused'].keysAfter)
          && r['first-copyQuota'].saved === true && r['first-copyQuota'].write.map === 'lost' && r['first-copyQuota'].keysAfter.join() === ''
          && S.steps.length === 6 && S.steps.every(x => x.saved ? x.changed.every(k => k === '_maprec') : !x.changed.length) && ['copyRefused', 'verifyFails', 'stubRefused', 'bug01NoRoom'].every(h => by(h).saved === false && by(h).economy === 'not-saved') && by('bug01').saved === true && by('bug01').map === 'lost' && by('full').saved === true && by('full').map === 'full'
          && S.restart.econ === 'G' && S.restart.map === 'G' && !S.errs.length && S.changedAfterRestart.every(k => k === '_bak' || k === '_maprec'),
        r && !r.exception && r['first-copyRefused'].failure && r['first-copyRefused'].failure.kind === 'refused' && by('copyRefused').failure.kind === 'refused' && by('verifyFails').failure.kind === 'verify' && by('stubRefused').failure.kind === 'refused' && by('bug01NoRoom').failure.kind === 'quota' && by('bug01').failure === null, r); }
  };
  if (process.env.QA_ONLY === 'F2') { await f2(); return; } /* local iteration only: the delivered runs execute E06a-E06l and F2-01-F2-12 together */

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

  await f2();

  /* helpers used above that must not depend on the page */
  function window_hash(m) { return H.R.hash(m); }
};

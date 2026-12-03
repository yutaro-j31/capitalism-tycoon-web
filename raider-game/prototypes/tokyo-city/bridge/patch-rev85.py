#!/usr/bin/env python3
"""Phase 5B: builds the ISOLATED bridge copy of rev85 (never the original).

    python3 bridge/patch-rev85.py <rev85.html> [map.html] [out.html]

- <rev85.html>: the game to copy. Only the two known rev85 files are accepted (sha256 checked):
    31de292d…1683  atlas-capital-play-rev85(1).html  (the Owner's attachment: the target of Phase 5B)
    6d7cb406…9023  raider-game/index.html            (the repository copy; differs by one heading emoji)
- [map.html]: the built map (default dist/tokyo-city.html), embedded as a same-origin iframe overlay.
- [out.html]: default dist/atlas-rev85-bridge.html

Every change is an exact text replacement that must match ONCE (the script stops otherwise) and is listed in
PATCHES below with its reason. Nothing in the economy is rewritten: the hooks only append to an in-memory log
(not in S, not saved, no RNG), the bridge calls the existing act() handlers, and the save key is renamed so the
copy can never overwrite a real save. The original file is only read.
"""
import base64, hashlib, json, os, sys

KNOWN = {
    '31de292d8fc14c87784cbccd96ccf2077e9f3374189cf657714dccb8d77a1683': 'atlas-capital-play-rev85(1).html (attached rev85)',
    '6d7cb4064b664999f608248cbe9eeadcfc9618c777de5933865f3b8f42a39023': 'raider-game/index.html (repository rev85)',
}
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)

# ---------------------------------------------------------------------------------------------------------------
# B2 observation runtime: placed at the top of the game's IIFE. Holds the log in memory only.
B2 = r"""
/* ==== Phase 5B isolated bridge copy: B2 observation log (NOT in S, NOT saved, no RNG, never writes the economy) ==== */
const __b2 = (() => { let MAX = 10000; const WEEKS = 52, log = [], ctx = []; let rev = 0, epoch = 0, lastS = null, op = 0, gen = 0, toasts = null, dropped = 0, floor = 0; const drops = { age: 0, week: 0, op: 0, epoch: 0 };
  /* OD5B-07: the raw log is never saved. Only the current epoch, the last 52 game weeks, at most 10,000 events; dropped in whole weeks (or whole operations
     when a single week alone exceeds the cap), never half an operation. floor = the highest dropped rev of this epoch: asking from below it is a 'truncated' gap. */
  const live = () => { try { return ui.sim ? undefined : S; } catch (e) { return undefined; } }; /* undefined: a preview/trial copy is running (ui.sim) */
  const sync = () => { const s = live(); if (s === undefined) return false; if (s !== lastS) { lastS = s; epoch++; if (log.length) { drops.epoch += log.length; log.length = 0; } floor = rev; } return !!s; };
  function cut(n, why) { if (n <= 0) return; floor = Math.max(floor, log[n - 1].rev); dropped += n; drops[why] += n; log.splice(0, n); }
  function prune() { const w = lastS ? lastS.week : 0; let i = 0; while (i < log.length && log[i].week < w - WEEKS) i++; cut(i, 'age');
    while (log.length > MAX) { const w0 = log[0].week; let j = 0; while (j < log.length && log[j].week === w0) j++;
      if (j < log.length) cut(j, 'week'); else { const o = log[0].op; let k = 0; while (k < log.length && log[k].op === o) k++; cut(Math.max(1, k), 'op'); } } }
  return Object.freeze({
    hk(type, d) { try { if (!sync()) return; const e = Object.assign({ rev: ++rev, epoch, week: lastS.week, type, ctx: ctx.length ? ctx[ctx.length - 1] : 'other', op: ctx.length ? op : 0 }, d);
      log.push(e); if (log.length > MAX || (log[0].week < lastS.week - WEEKS)) prune(); } catch (e) { /* observing must never break the game */ } },
    within(c, fn) { if (!ctx.length) { op++; if (c === 'step' || c.startsWith('act:')) { sync(); gen++; } } ctx.push(c); try { return fn(); } finally { ctx.pop(); } },
    depth: () => ctx.length,
    cursor() { sync(); return { epoch, rev, gen }; }, /* gen: top-level actions and weeks since the game was loaded (any of them may change what a panel showed, even without a property event) */
    since(ep, r) { sync(); if (ep !== epoch) return { ok: false, gap: 'epoch', epoch, rev };
      if (r < floor) return { ok: false, gap: 'truncated', epoch, rev, oldest: floor + 1 };
      if (r > rev) return { ok: false, gap: 'reverse', epoch, rev }; /* a cursor from the future of this epoch */
      return { ok: true, epoch, rev, events: log.filter(e => e.rev > r).map(e => Object.assign({}, e)) }; },
    stats: () => ({ size: log.length, max: MAX, weeks: WEEKS, dropped, drops: Object.assign({}, drops), floor, epoch, rev, gen, oldestWeek: log.length ? log[0].week : null }),
    qaCap(n) { MAX = Math.max(1, n | 0); prune(); }, /* QA only (H02): exercise the cap without simulating years */
    toastOn() { toasts = []; }, toastOff() { const t = toasts || []; toasts = null; return t; },
    toast(msg, bad) { if (toasts) toasts.push({ msg: String(msg), bad: !!bad }); },
  }); })();
"""

# B1 bridge: placed right before boot() inside the IIFE, so it reaches act() and the game's read-only helpers.
B1 = r"""
const __MAPC_CANDS = __CANDIDATES_JSON__;
/* ==== Phase 5B isolated bridge copy: B1 — map intents go through the SAME act() handlers as the game's buttons ==== */
window.__atlasBridge = (() => {
  const VERSION = 'b1-1', done = new Map(); let busy = false;
  const el = ds => ({ dataset: Object.fromEntries(Object.entries(ds).map(([k, v]) => [k, String(v)])), disabled: false }); /* like the DOM: dataset values are strings */
  const devCos = () => S.cos.filter(c => opsType(c) === 'dev' && opsMine(c));
  function actorWhy(k) { /* who may act: the head office, or a development company you run directly (the same as the buttons the game shows) */
    if (k === 'P') return deptsOn().includes('inv') ? '' : '投資部がありません（本社の画面で投資部を置くと不動産開発が開きます）';
    if (typeof k !== 'string' || !k || k === 'U') return '個人の口座では開発できません';
    const c = coById(k); if (!c) return '対象の会社がありません'; if (opsType(c) !== 'dev') return 'この会社は開発会社ではありません';
    if (!(opsMine(c) && opsMode(c) === 'direct')) return '直接経営のときだけ操作できます'; return ''; }
  const findP = id => (S.devp || []).find(x => x.id === Number(id));
  const FS = [0.6, 0.8, 1, 0.9]; /* the plan buttons the game shows (0.9 is the untouched default) */
  const PLAN = {
    devBuy(r) { const why = actorWhy(r.own); if (why) return { error: why, code: 'actor' }; const s = (S.sites || []).find(x => x.id === r.siteId); if (!s) return { error: 'この用地は売り出されていません', code: 'site-gone' };
      const ds = { own: r.own, v: s.id }; if (r.dd === true) ds.dd = '1'; /* only a real true: the string 'false' must not turn the survey on */
      return { acts: [['devbuy', ds]], check: ev => ev.some(e => e.type === 'acquired' && e.siteId === s.id && e.ctx === 'act:devbuy') }; },
    devStart(r) { const p = findP(r.devId); if (!p) return { error: '対象の案件がありません', code: 'project-gone' }; const why = actorWhy(p.own); if (why) return { error: why, code: 'actor' };
      const pl = r.plan || {}, kinds = ZONE[p.site.zone].kinds; if (!kinds.includes(pl.kind)) return { error: 'この用途地域では選べない用途です', code: 'plan' };
      if (!['std', 'hi'].includes(pl.grade)) return { error: 'グレードが不正です', code: 'plan' }; if (!FS.includes(+pl.f)) return { error: '容積の使い方が不正です', code: 'plan' };
      const hows = pl.kind === 'condo' ? [] : pl.kind === 'hotel' ? ['sell', 'hold', 'lease'] : ['sell', 'hold']; if (hows.length && !hows.includes(pl.how)) return { error: '完成後の扱いが不正です', code: 'plan' };
      const acts = [['devplan', { id: p.id, f: 'kind', v: pl.kind }], ['devplan', { id: p.id, f: 'grade', v: pl.grade }]];
      if (hows.length) acts.push(['devplan', { id: p.id, f: 'how', v: pl.how }]); acts.push(['devplan', { id: p.id, f: 'f', v: +pl.f }]); /* FIX-02: always explicit. The game keeps ui.devPlan[id] from an earlier choice, so leaving 0.9 out started with the old 60/80/100% */
      acts.push(['devstart', { id: p.id }]); return { acts, planBefore: Object.assign({}, (ui.devPlan || {})[p.id] || null), planId: p.id, expect: (() => { const q = devPlan(p, pl.kind, pl.grade, +pl.f); return { gfa: q.gfa, cost: q.cost, weeks: q.weeks }; })(), check(ev) { const x = this.expect; return ev.some(e => e.type === 'started' && e.devId === p.id && e.kind === pl.kind && e.grade === pl.grade && Math.abs(e.gfa - x.gfa) < 1e-9 && Math.abs(e.cost - x.cost) < 1e-9 && e.done - e.w0 === x.weeks); } }; }, /* the preview (devPlan, the game's own function) must be what was started */
    devMerge(r) { const a = findP(r.devId), b = findP(r.otherId); if (!a || !b) return { error: '対象の用地がありません', code: 'project-gone' }; const why = actorWhy(a.own); if (why) return { error: why, code: 'actor' };
      return { acts: [['devmerge', { id: a.id, v: b.id }]], check: ev => ev.some(e => e.type === 'merged' && e.devId === a.id && e.absorbedId === b.id) }; },
    propSell(r) { const q = (S.props || []).find(x => x.id === r.propId); if (!q) return { error: '対象の物件がありません', code: 'prop-gone' };
      if (q.own !== 'P') return { error: '本社が持つ物件だけ売却できます（本編の売却ボタンと同じ）', code: 'actor' };
      return { acts: [['psell', { id: q.id }]], check: ev => ev.some(e => e.type === 'prop-sold' && e.propId === q.id) }; },
    step(r) { if (r.expectWeek !== S.week) return { error: `週がずれています（いま第${S.week}週）`, code: 'week-mismatch', retryable: true };
      const w0 = S.week; return { acts: [['step', {}]], check: () => S.week === w0 + 1 }; },
  };
  let doneEpoch = null; /* FIX-03: the request cache belongs to one game (epoch); a new game or a load empties it */
  const sigOf = r => JSON.stringify(Object.keys(r).sort().filter(k => k !== 'reqId').map(k => [k, r[k]]));
  function remember(id, res, sig, epoch) { done.set(id, { res, sig, epoch }); if (done.size > 500) done.delete(done.keys().next().value); return res; }
  function request(r) {
    if (!r || typeof r.reqId !== 'string' || !r.reqId) return { ok: false, error: 'bad-request', code: 'bad-request' };
    const cur0 = __b2.cursor(), sig = sigOf(r); if (doneEpoch !== cur0.epoch) { done.clear(); doneEpoch = cur0.epoch; }
    if (done.has(r.reqId)) { const d = done.get(r.reqId); /* a second tap with the same request is never run twice */
      if (d.epoch !== cur0.epoch) return { ok: false, reqId: r.reqId, error: '別のゲームの要求です', code: 'stale-epoch' };
      if (d.sig !== sig) return { ok: false, reqId: r.reqId, error: '同じ要求IDで中身の違う要求は受け付けません', code: 'reqid-conflict' };
      return Object.assign({}, d.res, { duplicate: true }); }
    if (busy || __b2.depth() > 0 || ui.sim) return { ok: false, reqId: r.reqId, error: '処理中です', code: 'busy', retryable: true };
    if (!S) return { ok: false, reqId: r.reqId, error: 'ゲームがありません', code: 'no-game' };
    const cur = __b2.cursor();
    if (r.expect && r.expect.epoch !== cur.epoch) return { ok: false, reqId: r.reqId, error: '別のゲーム（読み込み前）の画面からの要求です', code: 'stale-epoch', cursor: cur }; /* never answered from another game's cache, never run */
    if (!r.expect || r.expect.epoch !== cur.epoch || r.expect.rev !== cur.rev || r.expect.gen !== cur.gen) return { ok: false, reqId: r.reqId, error: '表示が古くなっています（最新の状態に更新してください）', code: 'stale-revision', retryable: true, cursor: cur };
    if (modalOpen()) return { ok: false, reqId: r.reqId, error: '本編の画面でダイアログが開いています', code: 'modal-open', retryable: true };
    const mk = PLAN[r.kind]; if (!mk) return { ok: false, reqId: r.reqId, error: 'この操作は接続していません', code: 'unknown-kind' };
    let plan; try { plan = mk(r); } catch (e) { plan = { error: 'bad-request', code: 'bad-request' }; }
    if (plan.error) { const res = { ok: false, reqId: r.reqId, kind: r.kind, error: plan.error, code: plan.code, events: [], cursor: cur, ran: false }; return plan.retryable ? res : remember(r.reqId, res, sig, cur.epoch); }
    busy = true; __b2.toastOn(); let thrown = null;
    try { for (const [a, ds] of plan.acts) act(a, el(ds)); } catch (e) { thrown = String(e && e.message || e); } finally { busy = false; }
    const toasts = __b2.toastOff(), got = __b2.since(cur.epoch, cur.rev), events = got.ok ? got.events : [];
    const ok = !!plan.check(events); /* FIX-03: decided by the confirmed events. An exception AFTER the economy committed is reported, never re-run */
    const planUi = plan.planId != null ? { before: plan.planBefore, after: Object.assign({}, (ui.devPlan || {})[plan.planId] || null), expected: plan.expect } : undefined;
    return remember(r.reqId, { ok, reqId: r.reqId, kind: r.kind, error: ok ? null : thrown || (toasts.filter(t => t.bad).map(t => t.msg).pop()) || '本編で変化がありませんでした', code: ok ? (thrown ? 'committed-with-exception' : null) : thrown ? 'exception' : 'refused',
      warning: ok && thrown ? '操作は成立しましたが、その後の表示更新で例外が出ました（再実行しません）: ' + thrown : null, toasts, events, cursor: __b2.cursor(), ran: true, acts: plan.acts.map(x => x[0]), plan: planUi }, sig, cur.epoch); }
  function snapshot() { /* read only: a deep copy of what the map needs. The secret fraud week is left out (the map learns of a fraud from the confirmed event) */
    const c = v => JSON.parse(JSON.stringify(v == null ? null : v));
    const devp = c(S.devp || []); for (const p of devp) delete p.fraud;
    const sub = { week: S.week, seed: S.seed, fmt: S.fmt, stage: S.stage, company: S.company, player: { cash: S.player.cash }, dept: { inv: { on: !!(S.dept && S.dept.inv && S.dept.inv.on) } },
      cos: S.cos.map(x => ({ id: x.id, n: x.n || x.name, ctrl: x.ctrl, city: x.city, ops: { type: opsType(x) } })), sites: c(S.sites || []), devp,
      props: c((S.props || []).filter(p => p && (p.dev || /^D\d+$/.test(String(p.id))))), siteW: c(S.siteW || {}), siteK: c(S.siteK || {}), devSeq: S.devSeq || 0 };
    const names = {}; for (const x of S.cos) names[x.id] = ownerName(x.id);
    return { sub, meta: { realty: has('realty'), freeCash: freeCash(), quotes: { sites: Object.fromEntries((S.sites || []).map(s => [s.id, sitePrice(s)])) }, names }, cursor: __b2.cursor(),
      cities: CITIES.map(x => ({ id: x.id, n: x.n })) }; }
  function preview(devId, kind, grade, f) { const p = findP(devId); if (!p) return { ok: false, error: '対象の案件がありません' }; if (p.st !== 'land') return { ok: false, error: p.st === 'dd' ? '権利調査中です' : '着工できる用地ではありません' };
    const why = devCan(p, kind); if (why) return { ok: false, error: why }; const q = devPlan(p, kind, grade, f); return { ok: true, gfa: q.gfa, cost: q.cost, weeks: q.weeks, value: q.value, start20: q.cost * .2, kind, kindName: DEVK[kind].n }; }
  function actors() { const L = [{ id: 'P', name: S.company + '（本社）', why: actorWhy('P') }]; for (const c of devCos()) L.push({ id: c.id, name: ownerName(c.id), why: actorWhy(c.id) }); return L; }
  return Object.freeze({ VERSION, request, snapshot, preview, actors, actorWhy, cursor: () => __b2.cursor(), events: (ep, r) => __b2.since(ep, r), logStats: () => __b2.stats(), qaLogCap: n => __b2.qaCap(n),
    info: () => ({ version: VERSION, isolatedCopy: true, saveKey: SAVE_KEY, week: S ? S.week : null, cursor: __b2.cursor() }), uiState: () => ({ tab: ui.tab, hqTab: ui.hqTab, modal: modalOpen() }) });
})();

/* ==== Phase 5C FIX-01 + B3: the map coordinator lives in the GAME page, not in the map iframe ====
   It digests B2's confirmed events at the game's own commit points (after each week, and in stamp() before every save/export),
   whether the map is open, closed, never opened, or its WebGL failed. The iframe only reads the projection (window.__atlasMap.view()).
   B3: the allocation table is written to S.map inside stamp() (after the economy settled, before the checksum and the JSON), so the
   economy and the map are always saved in the same generation. It never writes the economy, never draws an economic random number
   (the lineage id uses crypto.getRandomValues) and is skipped while the game runs a trial copy (ui.sim). */
const __mapc = (() => {
  const RO = window.__Rev85RO, CANDS = __MAPC_CANDS.candidates, LAYOUT = __MAPC_CANDS.layoutVersion, CITY = 'tyo', SCHEMA = 1;
  const MAX_BYTES = 2 * 1024 * 1024, HIST = 1000, PARCELS = new Set(CANDS.flatMap(c => c.parcels)), CAND_IDS = new Set(CANDS.map(c => c.id));
  const STATES = new Set(['reserve', 'occupy', 'retain', 'release', 'merged', 'quarantine', 'vanished']);
  const kindNames = Object.fromEntries(Object.entries(DEVK).map(([k, v]) => [k, v.n]));
  let rt = null; const stats = { runs: 0, ms: 0, maxMs: 0, gaps: [], errors: [], persists: 0, persistMs: 0, maxPersistMs: 0, bytes: 0 };
  const hex = n => { const a = new Uint8Array(n); crypto.getRandomValues(a); return Array.from(a, b => b.toString(16).padStart(2, '0')).join(''); }; /* never S.rs, never Math.random */
  const newLineage = (parent) => ({ id: parent ? parent.id : hex(16), branch: hex(8), parent: parent ? parent.branch : null, created: { week: S ? S.week : 0, at: new Date().toISOString() } });
  const clone = o => JSON.parse(JSON.stringify(o));
  /* ---- B3 warning strip (game page, outside the iframe): what happened to the map data and what the player can do. Never hidden by the map. ---- */
  function warn(kind) {
    const MSG = { evicted: '容量不足のため、地図データを外して経済データだけをセーブしました（経済・会計は保存済み）。地図は次のセーブで経済から作り直します。今の地図データは書き出して保管できます。',
      quarantined: '地図データが壊れているため読み込みを止め、元のデータはそのまま保管しています（経済は正常に読み込み済み）。書き出してから、経済から作り直せます。',
      future: 'このセーブの地図データは新しい版で作られています。上書きしないよう、地図データには書き込みません（経済は正常に読み込み済み）。' };
    let el = document.getElementById('b5warn'); if (!kind) { if (el) el.hidden = true; return; }
    if (!el) { el = document.createElement('div'); el.id = 'b5warn'; el.setAttribute('role', 'alert'); el.style.cssText = 'position:fixed;left:8px;right:8px;bottom:calc(8px + env(safe-area-inset-bottom));z-index:2147483000;background:#3a2a06;color:#ffe9b0;border:1px solid #f2b84b;border-radius:10px;padding:10px 12px;font:13px/1.5 system-ui,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.4)'; document.body.appendChild(el); }
    el.hidden = false; el.dataset.kind = kind;
    el.innerHTML = '<div>' + MSG[kind] + '</div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">' + '<button type="button" data-w="export" style="min-height:44px;padding:0 14px">地図データを書き出す</button>' + (kind === 'quarantined' || kind === 'future' ? '<button type="button" data-w="regen" style="min-height:44px;padding:0 14px">経済から作り直す…</button>' : '') + '<button type="button" data-w="close" style="min-height:44px;padding:0 14px">閉じる</button></div>';
    el.onclick = e => { const b = e.target.closest('[data-w]'); if (!b) return; const w = b.dataset.w;
      if (w === 'close') el.hidden = true;
      if (w === 'export') { const t = window.__atlasMap.rawMap() || JSON.stringify(S && S.map || null); try { const a = document.createElement('a'); a.href = window.URL.createObjectURL(new Blob([t], { type: 'application/json' })); a.download = 'map-data-week' + (S ? S.week : 0) + '.json'; document.body.appendChild(a); a.click(); a.remove(); } catch (x) { /* */ } stats.exports = (stats.exports || 0) + 1; }
      if (w === 'regen' && confirm('壊れた（または新しい版の）地図データを捨てて、経済から作り直します。先に書き出しましたか？')) { window.__atlasMap.regenerate(); el.hidden = true; } };
  }
  /* ---- B3 validation: the map namespace is checked on its own; the economy's checksum is untouched ---- */
  function validate(m) {
    if (!m || typeof m !== 'object' || Array.isArray(m)) return 'not-an-object';
    if (!Number.isInteger(m.schemaVersion) || m.schemaVersion < 1) return 'schema-version';
    if (m.schemaVersion > SCHEMA) return 'future-version';
    let bytes = 0; try { bytes = JSON.stringify(m).length; } catch (e) { return 'not-serializable'; } if (bytes > MAX_BYTES) return 'too-large';
    const L = m.lineage; if (!L || !/^[0-9a-f]{32}$/.test(L.id) || !/^[0-9a-f]{16}$/.test(L.branch) || !(L.parent == null || /^[0-9a-f]{16}$/.test(L.parent))) return 'lineage';
    const c = m.cities && m.cities[CITY]; if (!c || typeof c.layoutVersion !== 'string') return 'cities';
    if (m.evicted) { if (typeof m.evicted !== 'object' || m.alloc != null) return 'evicted-stub'; return null; } /* an economy-first save: the map was left out on purpose (rebuilt from the economy) */
    const T = m.alloc && m.alloc[CITY]; if (!T || typeof T !== 'object' || !T.entries || typeof T.entries !== 'object' || Array.isArray(T.entries)) return 'alloc';
    if (T.devLinks && typeof T.devLinks !== 'object') return 'devLinks'; if (T.history && !Array.isArray(T.history)) return 'history';
    const used = new Map();
    for (const [k, e] of Object.entries(T.entries)) {
      if (!/^(site|prop):[^\s]{1,64}$/.test(k)) return 'entry-key:' + k.slice(0, 40);
      if (!e || typeof e !== 'object' || !STATES.has(e.state)) return 'entry-state:' + k;
      if (!Array.isArray(e.parcels) || !e.parcels.length || e.parcels.length > 12 || e.parcels.some(p => typeof p !== 'string' || p.length > 64)) return 'entry-parcels:' + k;
      if (c.layoutVersion === LAYOUT && e.parcels.some(p => !PARCELS.has(p))) return 'unknown-parcel:' + k;
      if (e.cand != null && typeof e.cand !== 'string') return 'entry-cand:' + k;
      for (const f of ['last', 'devId']) if (e[f] != null && !Number.isFinite(e[f])) return 'entry-number:' + k + '.' + f;
      if (e.into != null && !T.entries[e.into]) return 'dangling-into:' + k;
      if (e.state !== 'release' && e.state !== 'merged' && !e.conflict) for (const p of e.parcels) { if (used.has(p)) return 'duplicate-parcel:' + p; used.set(p, k); }
    }
    for (const k of Object.keys(T.entries)) { const seen = new Set(); let x = k; while (x && T.entries[x] && T.entries[x].into) { if (seen.has(x)) return 'merge-cycle:' + k; seen.add(x); x = T.entries[x].into; } }
    return null; }
  /* ---- what a fresh game object brings: a saved map, an old save without one, or something we must not overwrite ---- */
  function fresh() {
    const m = S && S.map, base = { S, cursor: null, prev: null, table: null, view: null, lastReason: null, lineage: null, mode: 'new', reason: null, saved: null, evicted: null, raw: null };
    if (m === undefined) { base.lineage = newLineage(null); base.mode = S && S.week > 0 ? 'rebuilt-old-save' : 'new'; return base; } /* an old save (no S.map) is rebuilt deterministically from the economy; the lineage is made once */
    const bad = validate(m);
    if (bad === 'future-version') { base.mode = 'future'; base.reason = 'S.map schemaVersion ' + m.schemaVersion + ' (this copy knows ' + SCHEMA + ')'; base.raw = m; return base; }
    if (bad) { base.mode = 'quarantined'; base.reason = bad; base.raw = m; base.lineage = m && m.lineage && /^[0-9a-f]{32}$/.test(m.lineage.id || '') ? clone(m.lineage) : null; return base; }
    base.lineage = clone(m.lineage); base.evicted = m.evicted || null;
    if (m.cities[CITY].layoutVersion !== LAYOUT) { base.mode = 'migrated'; base.reason = 'layout ' + m.cities[CITY].layoutVersion + ' -> ' + LAYOUT; } else base.mode = m.evicted ? 'rebuilt-after-evict' : 'restored';
    base.table = m.evicted ? null : clone(m.alloc[CITY]); /* an evicted (economy-first) save carries no map: rebuilt from the economy, never mixed with an older map */
    if (base.table) base.table.layoutVersion = LAYOUT; /* anchors are kept; an anchor that is not on this layout becomes unplaced with its reason (RO: anchor-missing) */
    return base; }
  function sync(reason) {
    if (!S || ui.sim || !RO) return null;
    if (!rt || rt.S !== S) { rt = fresh(); warn(rt.mode === 'quarantined' || rt.mode === 'future' ? rt.mode : null); } /* another game object (new game / load / import): nothing from the previous one is reused */
    const t0 = performance.now(), snapAll = window.__atlasBridge.snapshot(), now = snapAll.cursor;
    const snap = RO.extract(snapAll.sub, Object.assign({ source: { kind: 'game-coordinator', reason } }, snapAll.meta));
    let gap = null, got = [];
    if (!rt.cursor) gap = rt.table ? 'load' : 'first'; else if (rt.cursor.epoch !== now.epoch) gap = 'epoch';
    else { const g = __b2.since(rt.cursor.epoch, rt.cursor.rev); if (g.ok) got = g.events; else gap = g.gap || 'unknown'; }
    if (!gap && rt.cursor && now.rev < rt.cursor.rev) gap = 'reverse';
    if (!gap && rt.cursor && now.rev === rt.cursor.rev && rt.view && rt.view.week === S.week && rt.view.gen === now.gen) return rt.view; /* nothing new */
    const out = RO.run(snap, CANDS, rt.table, { prevSnap: gap ? null : rt.prev, confirmed: RO.mapConfirmed(got), kindNames, layoutVersion: LAYOUT });
    const ms = performance.now() - t0; stats.runs++; stats.ms += ms; stats.maxMs = Math.max(stats.maxMs, ms);
    if (gap) { stats.gaps.push({ week: S.week, gap, reason }); if (stats.gaps.length > 50) stats.gaps.shift(); }
    if (!out.ok) { stats.errors.push({ week: S.week, reason, error: out.error }); if (stats.errors.length > 50) stats.errors.shift(); return null; }
    rt.table = out.alloc.table; if (rt.table.history && rt.table.history.length > HIST) rt.table.history.splice(0, rt.table.history.length - HIST); /* OD5B-07: optional history, newest 1,000 */
    rt.prev = snap; rt.cursor = now; rt.lastReason = reason;
    rt.view = { out, snapAll, week: S.week, gen: now.gen, cursor: now, gap, events: got.length, reason };
    return rt.view; }
  /* ---- B3: write S.map (inside stamp, after sync, before finSig) ---- */
  function persist() {
    if (!S || ui.sim || !rt || rt.S !== S) return false;
    if (rt.mode === 'future' || rt.mode === 'quarantined') return false; /* never overwrite what we cannot read: the original stays in the save until the player chooses */
    const t0 = performance.now(), T = rt.table ? rt.table : RO.emptyTable('tokyo', LAYOUT), keep = S.map && typeof S.map === 'object' ? S.map : {};
    const known = { schemaVersion: SCHEMA, lineage: rt.lineage, cities: Object.assign({}, keep.cities || {}, { [CITY]: { layoutVersion: LAYOUT, candHash: RO.hash(CANDS) } }),
      alloc: Object.assign({}, keep.alloc || {}, { [CITY]: Object.assign({}, T, { history: (T.history || []).slice(-HIST) }) }), saved: { week: S.week, gen: __b2.cursor().gen } };
    const m = Object.assign({}, keep, known); delete m.evicted; /* unknown fields are kept as they were */
    S.map = m; rt.evicted = null;
    const ms = performance.now() - t0; stats.persists++; stats.persistMs += ms; stats.maxPersistMs = Math.max(stats.maxPersistMs, ms); return true; }
  /* ---- B3: the write itself. Economy first: map history is trimmed, then the map is replaced by an explicit stub; the failure is never hidden ---- */
  let lastWrite = null;
  function write(key, obj) {
    const kind = e => !e ? null : (e.name === 'QuotaExceededError' || e.code === 22 || e.code === 1014 || /quota/i.test(e.message || '')) ? 'quota' : (e.name === 'SecurityError' || /denied|refus|disabled/i.test(e.message || '')) ? 'refused' : 'error';
    const tries = [], attempt = (label) => { const t = JSON.stringify(obj); try { localStorage.setItem(key, t); tries.push({ label, ok: true, bytes: t.length }); return true; } catch (e) { tries.push({ label, ok: false, bytes: t.length, error: kind(e), message: String(e && e.message || e).slice(0, 120) }); return false; } };
    let ok = attempt('full');
    if (!ok && obj.map && obj.map.alloc && obj.map.alloc[CITY] && (obj.map.alloc[CITY].history || []).length) { const h = obj.map.alloc[CITY].history; obj.map.alloc[CITY].history = []; ok = attempt('history-trimmed'); if (!ok) obj.map.alloc[CITY].history = h; }
    let evicted = null;
    if (!ok && obj.map && rt && rt.S === obj && rt.mode !== 'future' && rt.mode !== 'quarantined') { /* economy first: the map is replaced by an explicit stub; the full map stays in memory and can be exported */
      const full = obj.map; evicted = { week: obj.week, reason: tries[tries.length - 1].error, bytes: JSON.stringify(full).length };
      obj.map = { schemaVersion: SCHEMA, lineage: full.lineage, cities: full.cities, evicted, alloc: undefined };
      ok = attempt('economy-only'); rt.evicted = ok ? Object.assign({ full }, evicted) : null; if (!ok) obj.map = full; }
    if (ok && evicted) warn('evicted'); else if (ok && rt && rt.S === obj && rt.mode !== 'quarantined' && rt.mode !== 'future') { const el = document.getElementById('b5warn'); if (el && el.dataset.kind === 'evicted') warn(null); }
    lastWrite = { at: new Date().toISOString(), week: obj.week, ok, tries, evicted: !!(ok && evicted) };
    if (!ok) { const e = new Error('save failed: ' + tries.map(t => t.label + ':' + (t.ok ? 'ok' : t.error)).join(', ')); e.name = tries[tries.length - 1].error === 'quota' ? 'QuotaExceededError' : 'Error'; throw e; } /* the game's own warning shows; the map never reports success */
    return true; }
  /* read-only check: a full B0 recomputation (no previous snapshot, no events) from a COPY of the table gives the same placement as the incremental one */
  function verify() { const v = sync('verify'); if (!v) return { ok: false, error: 'no-view' };
    const t = rt.table ? clone(rt.table) : null, snap = RO.extract(v.snapAll.sub, Object.assign({ source: { kind: 'verify' } }, v.snapAll.meta));
    const full = RO.run(snap, CANDS, t, { prevSnap: null, confirmed: [], kindNames, layoutVersion: LAYOUT });
    const sig = o => RO.stable(o.alloc.placements.map(p => [p.key, p.cand, p.state]).concat(o.alloc.held.map(h => [h.key, h.state])).concat(o.alloc.unplaced.map(u => [u.key, u.reason])));
    return { ok: full.ok, same: full.ok && sig(full) === sig(v.out), placed: v.out.alloc.placements.length }; }
  const status = () => !rt || rt.S !== S ? { mode: 'none' } : { mode: rt.mode, reason: rt.reason, lineage: rt.lineage, evicted: rt.evicted ? { week: rt.evicted.week, reason: rt.evicted.reason, bytes: rt.evicted.bytes } : null, lastWrite };
  return { sync, verify, persist, write, status, validate, noteError: (reason, e) => { stats.errors.push({ reason, error: String(e && e.message || e) }); if (stats.errors.length > 50) stats.errors.shift(); },
    stats: () => Object.assign({}, stats, { avgMs: stats.runs ? stats.ms / stats.runs : 0, gaps: stats.gaps.slice(), errors: stats.errors.slice() }),
    table: () => rt && rt.S === S ? rt.table : null, cursor: () => rt && rt.S === S ? rt.cursor : null, layout: LAYOUT, candHash: RO.hash(CANDS),
    raw: () => rt && rt.S === S ? (rt.raw != null ? rt.raw : rt.evicted ? rt.evicted.full : null) : null,
    /* the player confirmed: the unreadable map data is replaced by one rebuilt from the economy (the original was offered for export first) */
    regenerate() { if (!rt || rt.S !== S || (rt.mode !== 'quarantined' && rt.mode !== 'future')) return { ok: false, error: 'nothing-to-regenerate' }; const old = rt.mode; rt.mode = 'regenerated'; rt.reason = 'from ' + old; rt.raw = null; rt.table = null; rt.cursor = null; if (!rt.lineage) rt.lineage = newLineage(null); sync('regenerate'); return { ok: true }; },
    /* an explicit copy as ANOTHER game: same lineage id, a new branch whose parent is this one. The current game is not changed. */
    exportBranch() { const o = JSON.parse(exportText()); if (!o.map || !o.map.lineage) return { ok: false, error: 'no-map' }; const L = o.map.lineage; o.map.lineage = newLineage(L); return { ok: true, text: JSON.stringify(o), lineage: o.map.lineage }; },
    qaCursor: c => { if (rt && rt.S === S) rt.cursor = Object.assign({}, c); } /* QA only (B205): pretend the coordinator last saw another cursor */ };
})();
function __mapcSync(reason) { try { return __mapc.sync(reason); } catch (e) { try { __mapc.noteError(reason, e); } catch (e2) { /* */ } return null; } } /* never breaks a save or a week */
function __mapcPersist() { try { return __mapc.persist(); } catch (e) { try { __mapc.noteError('persist', e); } catch (e2) { /* */ } return false; } } /* a map failure never blocks the economy's save */
window.__atlasMap = Object.freeze({
  /* the map's read-only projection: a deep copy, so the iframe can never change the coordinator's state */
  view(reason) { const v = __mapcSync(reason || 'map'); if (!v) return { ok: false, error: S ? 'map-sync-failed' : 'no-game' }; return { ok: true, out: JSON.parse(JSON.stringify(v.out)), snapAll: JSON.parse(JSON.stringify(v.snapAll)), cursor: v.cursor, gap: v.gap, events: v.events, reason: v.reason, status: __mapc.status() }; },
  info: () => ({ layoutVersion: __mapc.layout, candHash: __mapc.candHash, cursor: __mapc.cursor(), stats: __mapc.stats(), status: __mapc.status() }),
  table: () => { const t = __mapc.table(); return t ? JSON.parse(JSON.stringify(t)) : null; },
  verify: () => __mapc.verify(),
  validate: m => __mapc.validate(m),
  status: () => __mapc.status(),
  rawMap: () => { const r = __mapc.raw(); return r == null ? null : JSON.stringify(r); },
  regenerate: () => { const r = __mapc.regenerate(); if (r.ok) save(); return r; },
  exportBranch: () => __mapc.exportBranch(),
  qaCursor: c => __mapc.qaCursor(c),
});
"""

# the map overlay (outside the game's code): a button opens the map in a same-origin iframe; closing removes it
OVERLAY = r"""
<script>
/* ==== Phase 5B isolated bridge copy: map overlay (the map talks to window.__atlasBridge) ==== */
(() => { const tag = document.createElement('div'); tag.id = 'b5tag'; tag.textContent = '隔離コピー・Phase 5B 試作（本編の原本ではありません）';
  tag.style.cssText = 'position:fixed;left:8px;top:calc(env(safe-area-inset-top) + 4px);z-index:2147483000;background:#7a1f1f;color:#fff;font:600 11px system-ui;padding:3px 8px;border-radius:6px;pointer-events:none;opacity:.92';
  const btn = document.createElement('button'); btn.id = 'b5map'; btn.type = 'button'; btn.textContent = '🗺 地図で操作'; btn.setAttribute('aria-label', '東京の地図を開く（本編接続の試作）');
  btn.style.cssText = 'position:fixed;right:12px;bottom:calc(env(safe-area-inset-bottom) + 76px);z-index:2147483000;min-height:44px;padding:0 16px;border-radius:22px;border:0;background:#123c63;color:#fff;font:700 15px system-ui;box-shadow:0 4px 14px rgba(0,0,0,.35)';
  let ov = null, src = null;
  function open() { if (ov) return; if (!src) { const b = atob(document.getElementById('b5mapsrc').textContent.trim()); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); src = new TextDecoder().decode(u); }
    ov = document.createElement('div'); ov.id = 'b5ov'; ov.style.cssText = 'position:fixed;inset:0;z-index:2147483100;background:#0b1622';
    const f = document.createElement('iframe'); f.id = 'b5frame'; f.title = '東京の地図（本編接続の試作）'; f.style.cssText = 'border:0;width:100%;height:100%;display:block'; f.srcdoc = src;
    const x = document.createElement('button'); x.id = 'b5close'; x.type = 'button'; x.textContent = '本編の画面に戻る'; x.style.cssText = 'position:absolute;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom) + 8px);z-index:2;min-height:44px;padding:0 18px;border-radius:22px;border:0;background:#fff;color:#123c63;font:700 14px system-ui;box-shadow:0 2px 10px rgba(0,0,0,.3)';
    x.onclick = close; ov.append(f, x); document.body.appendChild(ov); btn.hidden = true; }
  function close() { if (!ov) return; const f = ov.querySelector('iframe'); try { f.src = 'about:blank'; } catch (e) { /* */ } ov.remove(); ov = null; btn.hidden = false; }
  btn.onclick = open; window.__b5map = { open, close, get frame() { return ov && ov.querySelector('iframe'); } };
  const go = () => { document.body.append(tag, btn); }; if (document.body) go(); else document.addEventListener('DOMContentLoaded', go); })();
</script>
"""

PATCHES = [
    ('save key: the copy never writes the real save (or its backup / counters, which derive from SAVE_KEY)',
     "const SAVE_KEY = DEMO_BUILD ? 'atlas_capital_demo_v1' : CS_HELD ? 'atlas_capital_save_v1_trial' : 'atlas_capital_save_v1';",
     "const SAVE_KEY = (DEMO_BUILD ? 'atlas_capital_demo_v1' : CS_HELD ? 'atlas_capital_save_v1_trial' : 'atlas_capital_save_v1') + '__phase5cd_bridge_copy';"),
    ('B2 runtime at the top of the game code', "'use strict';\n(() => {\n", "'use strict';\n(() => {\n" + B2),
    ('context: an action (every button goes through act)',
     "function act(a, el){ if (DEMO && demoBlocked(a, el))",
     "function act(a, el){ return __b2.within('act:' + a, () => act_(a, el)); }\nfunction act_(a, el){ if (DEMO && demoBlocked(a, el))"),
    ('context: the week',
     "function step(){\n  if (DEMO && (S.demoEnd",
     "function step(){ const r = __b2.within('step', step_); __mapcSync('step'); return r; }\nfunction step_(){\n  if (DEMO && (S.demoEnd"),
    ('context: replenishment while the development screen is drawn (rev85 calls sitesEnsure on render)',
     "function devBox(k, can){ sitesEnsure();", "function devBox(k, can){ __b2.within('render', sitesEnsure);"),
    ('context: the purge run when the game is saved', "function stamp(){ devPurge();", "function stamp(){ __b2.within('save', devPurge);"),
    ('the map coordinator digests confirmed events inside stamp(), before the checksum and the JSON (the map state and the economy are written in the same generation)',
     "S.chk = finSig(S); return S; } /* written into every save and export.", "__mapcSync('save'); __mapcPersist(); S.chk = finSig(S); return S; } /* written into every save and export."),
    ('B3: the save is written economy-first (map history trimmed, then the map replaced by an explicit stub); a failure still reaches the game\'s own warning',
     "try { localStorage.setItem(SAVE_KEY, JSON.stringify(stamp())); if (saveFailed)", "try { __mapc.write(SAVE_KEY, stamp()); if (saveFailed)"),
    ('toasts are copied for the bridge result (the message the player would read)',
     "function toast(msg, bad){ if (ui.sim) return;", "function toast(msg, bad){ if (ui.sim) return; __b2.toast(msg, bad);"),
    ('hook: a site is listed (replenishment)',
     "S.sites.push(siteGen(ct.id, k)); S.siteK[ct.id] = k + 1; }",
     "S.sites.push(siteGen(ct.id, k)); S.siteK[ct.id] = k + 1; __b2.hk('site-listed', { siteId: S.sites[S.sites.length - 1].id, city: ct.id, k }); }"),
    ('hook: acquired (the secret fraud week is NOT recorded)',
     "S.devp.push(p); news(`【用地取得】",
     "S.devp.push(p); __b2.hk('acquired', { devId: p.id, siteId: s.id, city: s.city, own: k, dd: !!dd, land: px, fee, ready: p.ready }); news(`【用地取得】"),
    ('hook: construction started',
     "news(`【着工】${ownerName(p.own)}",
     "__b2.hk('started', { devId: p.id, siteId: p.site.id, own: p.own, kind: p.kind, grade: p.grade, gfa: p.gfa, cost: p.cost, w0: p.w0, done: p.done, how: p.how }); news(`【着工】${ownerName(p.own)}"),
    ('hook: merged (both ids and the result)',
     "S.devp = S.devp.filter(x => x !== b); news(`【用地統合】",
     "S.devp = S.devp.filter(x => x !== b); __b2.hk('merged', { devId: a.id, absorbedId: b.id, siteId: a.site.id, absorbedSiteId: b.site.id, own: a.own, area, fee, merged: a.merged, land: a.land }); news(`【用地統合】"),
    ('hook: purge of a vanished company\'s projects (same filter, same result)',
     "function devPurge(){ if (S && S.devp && S.devp.length) S.devp = S.devp.filter(p => p.own === 'P' || coById(p.own)); }",
     "function devPurge(){ if (S && S.devp && S.devp.length) { const k0 = S.devp; S.devp = S.devp.filter(p => p.own === 'P' || coById(p.own)); if (S.devp.length !== k0.length) for (const p of k0) if (!S.devp.includes(p)) __b2.hk('company-gone', { devId: p.id, siteId: p.site.id, own: p.own, st: p.st, via: 'devPurge' }); } }"),
    ('hook: company gone (weekly loop)',
     "if (p.own !== 'P' && !coById(p.own)) { S.devp = S.devp.filter(x => x !== p); continue; }",
     "if (p.own !== 'P' && !coById(p.own)) { S.devp = S.devp.filter(x => x !== p); __b2.hk('company-gone', { devId: p.id, siteId: p.site.id, own: p.own, st: p.st, via: 'devStep' }); continue; }"),
    ('hook: land fraud found',
     "S.devp = S.devp.filter(x => x !== p); news(`【地面師詐欺】",
     "S.devp = S.devp.filter(x => x !== p); __b2.hk('fraud', { devId: p.id, siteId: p.site.id, own: p.own, lost, back }); news(`【地面師詐欺】"),
    ('hook: survey done',
     "if (p.st === 'dd' && S.week >= p.ready) p.st = 'land';",
     "if (p.st === 'dd' && S.week >= p.ready) { p.st = 'land'; __b2.hk('dd-done', { devId: p.id, siteId: p.site.id, own: p.own }); }"),
    ('hook: halted for lack of money (first week of a halt marked)',
     "p.done++; p.halt = (p.halt || 0) + 1; p.haltNeed = wk; p.haltW = S.week;",
     "const __h0 = p.haltNeed != null; p.done++; p.halt = (p.halt || 0) + 1; p.haltNeed = wk; p.haltW = S.week; __b2.hk('halted', { devId: p.id, siteId: p.site.id, own: p.own, need: wk, done: p.done, halt: p.halt, first: !__h0 });"),
    ('hook: a paid week (resumed when it follows a halt)',
     "p.haltNeed = null; devPayK(p.own, wk, true); p.spent += wk;",
     "const __r0 = p.haltNeed != null; p.haltNeed = null; devPayK(p.own, wk, true); p.spent += wk; if (__r0) __b2.hk('resumed', { devId: p.id, siteId: p.site.id, own: p.own }); __b2.hk('progress', { devId: p.id, siteId: p.site.id, own: p.own, paid: wk, spent: p.spent, cost: p.cost, done: p.done });"),
    ('hook: completed and held (D property)',
     "news(`【竣工】${p.site.n.replace('の用地', '')}",
     "__b2.hk('completed-hold', { devId: p.id, siteId: p.site.id, own: p.own, propId: np.id, value: V, basis }); news(`【竣工】${p.site.n.replace('の用地', '')}"),
    ('hook: completed and sold (no buyer exists in rev85)',
     "news(`【竣工・売却】",
     "__b2.hk('completed-sold', { devId: p.id, siteId: p.site.id, own: p.own, sale, basis }); news(`【竣工・売却】"),
    ('hook: a property sold (sellProp; any property, the map uses D ones)',
     "Object.assign(p, {own: null, mort: 0, cost: 0, rl: 0, reno: null, renoC: 0, everOwned: true});",
     "__b2.hk('prop-sold', { propId: p.id, own: k, gross, fee, net, why: why || null, forced: !!f }); Object.assign(p, {own: null, mort: 0, cost: 0, rl: 0, reno: null, renoC: 0, everOwned: true});"),
    ('hook: merger passes land and buildings to the acquirer',
     "for (const x of S.devp || []) if (x.own === B.id) x.own = A.id;",
     "for (const x of S.devp || []) if (x.own === B.id) { x.own = A.id; __b2.hk('owner-changed', { devId: x.id, siteId: x.site.id, from: B.id, to: A.id, cause: 'company-merger' }); }"),
    ('hook: merger passes held buildings',
     "for (const x of S.props || []) if (x.own === B.id) x.own = A.id;",
     "for (const x of S.props || []) if (x.own === B.id) { x.own = A.id; if (/^D\\d+$/.test(x.id)) __b2.hk('owner-changed', { propId: x.id, from: B.id, to: A.id, cause: 'company-merger' }); }"),
    ('hook: liquidation hands the head office\'s projects to the liquidator',
     "['開発中の不動産（清算人が引き取る）', () => { S.devp = (S.devp || []).filter(p => p.own !== 'P'); }],",
     "['開発中の不動産（清算人が引き取る）', () => { for (const p of S.devp || []) if (p.own === 'P') __b2.hk('liquidated', { devId: p.id, siteId: p.site.id, own: 'P', st: p.st }); S.devp = (S.devp || []).filter(p => p.own !== 'P'); }],"),
    ('hook: liquidation hands the head office\'s buildings over',
     "['不動産', () => { for (const pr of S.props || []) if (pr.own === 'P') { pr.own = null; pr.mort = 0; } }],",
     "['不動産', () => { for (const pr of S.props || []) if (pr.own === 'P') { if (/^D\\d+$/.test(pr.id)) __b2.hk('owner-cleared', { propId: pr.id, from: 'P', cause: 'liquidation' }); pr.own = null; pr.mort = 0; } }],"),
    ('hook: the end of the week',
     "  trClose();\n}\nfunction checkEnd(){", "  trClose(); __b2.hk('week-end', {});\n}\nfunction checkEnd(){"),
    ('B1 bridge before boot()', "\nboot();\n})();\n</script>", "\n" + B1 + "\nboot();\n})();\n</script>"),
]

def build(game, mapf, out, cands=None):
    raw = open(game, 'rb').read(); sha = hashlib.sha256(raw).hexdigest()
    if sha not in KNOWN: sys.exit('refusing: %s is not a known rev85 file (sha256 %s)' % (game, sha))
    s = raw.decode('utf-8'); applied = []
    cands = cands or os.path.join(ROOT, 'fixtures/map/tokyo-candidates.json'); cj = json.load(open(cands, encoding='utf-8'))
    assert cj.get('layoutVersion') and len(cj.get('candidates') or []) > 0, 'bad candidates file'
    ro = open(os.path.join(ROOT, 'src/econ-rev85-readonly.js'), encoding='utf-8').read()
    for why, old, new in PATCHES:
        new = new.replace('__CANDIDATES_JSON__', json.dumps({'layoutVersion': cj['layoutVersion'], 'candidates': cj['candidates']}, ensure_ascii=False, separators=(',', ':')))
        n = s.count(old)
        if n != 1: sys.exit('patch did not match exactly once (%d): %s' % (n, why))
        s = s.replace(old, new); applied.append(why)
    n = s.count('<script>\n\'use strict\';\n(() => {'); assert n == 1, 'game script start not found once'
    s = s.replace('<script>\n\'use strict\';\n(() => {', '<script>/* Phase 5C: the shared B0 module (src/econ-rev85-readonly.js) for the game-side map coordinator */\n' + ro + '\n</script>\n<script>\n\'use strict\';\n(() => {'); applied.append('shared B0 module before the game script')
    m = open(mapf, 'rb').read(); msha = hashlib.sha256(m).hexdigest()
    tail = '<script type="text/plain" id="b5mapsrc">' + base64.b64encode(m).decode() + '</script>\n' + OVERLAY
    assert s.count('</body>') >= 1; i = s.rfind('</body>'); s = s[:i] + tail + s[i:]
    head = '<!-- Phase 5B ISOLATED BRIDGE COPY of rev85 (%s, sha256 %s). Map: sha256 %s. Built by bridge/patch-rev85.py; %d patches. Not the original game. -->\n' % (KNOWN[sha], sha, msha, len(applied))
    s = head + s
    open(out, 'w', encoding='utf-8').write(s)
    man = {'game': KNOWN[sha], 'gameSha256': sha, 'candidates': os.path.relpath(cands, ROOT), 'candidatesLayout': cj['layoutVersion'], 'candidatesSha256': hashlib.sha256(open(cands, 'rb').read()).hexdigest(), 'map': os.path.relpath(mapf, ROOT), 'mapSha256': msha, 'out': os.path.relpath(out, ROOT), 'outSha256': hashlib.sha256(s.encode()).hexdigest(), 'bytes': len(s.encode()), 'patches': applied}
    json.dump(man, open(out + '.manifest.json', 'w'), ensure_ascii=False, indent=1)
    print(out, len(s.encode()), 'bytes;', len(applied), 'patches; game', sha[:8])

if __name__ == '__main__':
    a = sys.argv[1:]
    if not a: sys.exit(__doc__)
    build(a[0], a[1] if len(a) > 1 else os.path.join(ROOT, 'dist/tokyo-city.html'), a[2] if len(a) > 2 else os.path.join(ROOT, 'dist/atlas-rev85-bridge.html'), a[3] if len(a) > 3 else None)

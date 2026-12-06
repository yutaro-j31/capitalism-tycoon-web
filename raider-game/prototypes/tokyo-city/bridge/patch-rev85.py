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
    within(c, fn) { const top = !ctx.length && (c === 'step' || c.startsWith('act:')); if (!ctx.length) { op++; if (top) { sync(); gen++; } } ctx.push(c); try { return fn(); } finally { ctx.pop(); if (top && !ctx.length) try { if (window.__b5notify) window.__b5notify(); } catch (e) { /* observing must never break the game */ } } },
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
const __MAPC_EXTRA = __EXTRA_CITIES_JSON__; /* Phase 6A: the other map cities (New York): [{ city, mapCity, layoutVersion, candidates }] */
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
const __mapcQA = { failSync: 0 }; /* QA knobs (Phase 5E tests only); nothing in the game sets them */
const __mapc = (() => {
  const RO = window.__Rev85RO, CANDS = __MAPC_CANDS.candidates, LAYOUT = __MAPC_CANDS.layoutVersion, CITY = 'tyo', SCHEMA = 1;
  const MAX_BYTES = 2 * 1024 * 1024, HIST = 1000, PARCELS = new Set(CANDS.flatMap(c => c.parcels)), CAND_IDS = new Set(CANDS.map(c => c.id));
  const STATES = new Set(['reserve', 'occupy', 'retain', 'release', 'merged', 'quarantine', 'vanished']);
  /* Phase 6A: Tokyo stays the primary city (every check, mode and message of Phases 5B-5F is about it, unchanged). Each other map city
     (XC) gets its own table beside it in S.map (cities.<id>, alloc.<id>), computed from the same snapshot and the same confirmed events,
     at the same commit points, whether its map is open or not. A save without a table for it (every save before 6A) rebuilds that city
     from the economy, deterministically, like an old save without S.map. */
  const XC = (__MAPC_EXTRA || []).map(x => ({ city: x.city, mapCity: x.mapCity, cands: x.candidates, layout: x.layoutVersion, parcels: new Set(x.candidates.flatMap(c => c.parcels)), candHash: RO.hash(x.candidates) }));
  const XBY = Object.fromEntries(XC.map(x => [x.city, x]));
  const kindNames = Object.fromEntries(Object.entries(DEVK).map(([k, v]) => [k, v.n]));
  let rt = null; const stats = { city: {}, runs: 0, ms: 0, maxMs: 0, gaps: [], errors: [], persists: 0, persistMs: 0, maxPersistMs: 0, bytes: 0, syncT: [], persistT: [] }; /* syncT / persistT: the last 1,000 durations (ms), for p50 / p95 */
  const hex = n => { const a = new Uint8Array(n); crypto.getRandomValues(a); return Array.from(a, b => b.toString(16).padStart(2, '0')).join(''); }; /* never S.rs, never Math.random */
  const newLineage = (parent) => ({ id: parent ? parent.id : hex(16), branch: hex(8), parent: parent ? parent.branch : null, created: { week: S ? S.week : 0, at: new Date().toISOString() } });
  const clone = o => JSON.parse(JSON.stringify(o));
  /* ---- B3 warning strip (game page, outside the iframe): what happened to the map data and what the player can do. Never hidden by the map. ---- */
  function warn(kind, d) {
    const CAUSE = { quota: '保存場所の空きが足りません', refused: 'ブラウザが書き込みを拒否しました（プライベートブラウズや保存の設定をご確認ください）', verify: '地図の控えを書いたあと、正しく読み戻せませんでした', error: '書き込み中にエラーが起きました' };
    const MSG = { 'not-saved': d ? '今回のセーブはできませんでした（原因：' + (CAUSE[d.kind] || CAUSE.error) + '）。この画面での操作は反映されていますが、保存されているのは' + (d.none ? 'ありません（前回のセーブなし）' : d.week != null ? '前回のセーブ（' + d.week + ' 週）のままです' : '前回のセーブのままです') + '。もう一度セーブするまで、この画面を閉じないでください。念のため地図データを書き出して保管できます。' : '', evicted: '容量不足のため、地図データをセーブ本体から外して別の保存場所（同じ世代の地図の控え）に書き、経済データを優先してセーブしました（経済・会計は保存済み）。次に読み込むと控えから地図全体を戻します。念のため地図データを書き出して保管できます。',
      'evicted-lost': '容量不足のため、経済データだけをセーブしました（経済・会計は保存済み）。地図データ（区画の割り当て・統合の系譜・保留など）は保存できていません。この画面を閉じる前に「地図データを書き出す」で保管してください。空きができれば次のセーブで地図全体を書き戻します。',
      degraded: '前回のセーブで地図データを保存できなかったため、地図は縮退状態です（経済は正常に読み込み済み）。地図はいま経済から仮に組み立てたもので、セーブには書きません。保管した地図データを読み込むか、確認のうえ経済から作り直してください。',
      quarantined: '地図データが壊れているため読み込みを止め、元のデータはそのまま保管しています（経済は正常に読み込み済み）。書き出してから、経済から作り直せます。',
      future: 'このセーブの地図データは新しい版で作られています。上書きしないよう、地図データには書き込みません（経済は正常に読み込み済み）。' };
    let el = document.getElementById('b5warn'); if (!kind) { if (el) el.hidden = true; return; }
    if (!el) { el = document.createElement('div'); el.id = 'b5warn'; el.setAttribute('role', 'alert'); el.style.cssText = 'position:fixed;left:8px;right:8px;bottom:calc(8px + env(safe-area-inset-bottom));z-index:2147483000;background:#3a2a06;color:#ffe9b0;border:1px solid #f2b84b;border-radius:10px;padding:10px 12px;font:13px/1.5 system-ui,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.4)'; document.body.appendChild(el); }
    el.hidden = false; el.dataset.kind = kind; if (d && d.kind) el.dataset.cause = d.kind; else delete el.dataset.cause;
    el.innerHTML = '<div>' + MSG[kind] + '</div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">' + (kind === 'degraded' ? '' : '<button type="button" data-w="export" style="min-height:44px;padding:0 14px">地図データを書き出す</button>') + (kind === 'degraded' ? '<button type="button" data-w="import" style="min-height:44px;padding:0 14px">地図データを読み込む…</button>' : '') + (kind === 'quarantined' || kind === 'future' || kind === 'degraded' ? '<button type="button" data-w="regen" style="min-height:44px;padding:0 14px">経済から作り直す…</button>' : '') + '<button type="button" data-w="close" style="min-height:44px;padding:0 14px">閉じる</button></div>';
    el.onclick = e => { const b = e.target.closest('[data-w]'); if (!b) return; const w = b.dataset.w;
      if (w === 'close') el.hidden = true;
      if (w === 'import') { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/json,.json'; inp.onchange = () => { const f = inp.files && inp.files[0]; if (!f) return; f.text().then(t => { const r = window.__atlasMap.importRecovery(t); alert(r.ok ? '地図データを戻しました（' + r.week + ' 週の地図）。' : '読み込めません：' + r.error); }); }; inp.click(); }
      if (w === 'export') { const t = window.__atlasMap.recoveryText() || window.__atlasMap.rawMap() || JSON.stringify(S && S.map || null); try { const a = document.createElement('a'); a.href = window.URL.createObjectURL(new Blob([t], { type: 'application/json' })); a.download = 'map-data-week' + (S ? S.week : 0) + '.json'; document.body.appendChild(a); a.click(); a.remove(); } catch (x) { /* */ } stats.exports = (stats.exports || 0) + 1; }
      if (w === 'regen' && confirm(kind === 'degraded' ? '失われた地図データ（統合の系譜・保留・過去の割り当て）は戻らず、経済から作り直した地図をこれからの正本にします。保管した地図データがあれば先に読み込んでください。作り直しますか？' : '壊れた（または新しい版の）地図データを捨てて、経済から作り直します。先に書き出しましたか？')) { window.__atlasMap.regenerate(); el.hidden = true; } };
  }
  /* ---- B3 validation: the map namespace is checked on its own; the economy's checksum is untouched ---- */
  function validate(m) {
    if (!m || typeof m !== 'object' || Array.isArray(m)) return 'not-an-object';
    if (!Number.isInteger(m.schemaVersion) || m.schemaVersion < 1) return 'schema-version';
    if (m.schemaVersion > SCHEMA) return 'future-version';
    let bytes = 0; try { bytes = JSON.stringify(m).length; } catch (e) { return 'not-serializable'; } if (bytes > MAX_BYTES) return 'too-large';
    const L = m.lineage; if (!L || !/^[0-9a-f]{32}$/.test(L.id) || !/^[0-9a-f]{16}$/.test(L.branch) || !(L.parent == null || /^[0-9a-f]{16}$/.test(L.parent))) return 'lineage';
    const c = m.cities && m.cities[CITY]; if (!c || typeof c.layoutVersion !== 'string') return 'cities';
    if (m.evicted) { if (typeof m.evicted !== 'object' || m.alloc != null || (m.evicted.v >= 2 && !(m.evicted.tx == null || /^[0-9a-f]{16}$/.test(m.evicted.tx)))) return 'evicted-stub'; return null; } /* an economy-first save: the map was left out on purpose (rebuilt from the economy) */
    const bad = checkTable(m.alloc && m.alloc[CITY], c, LAYOUT, PARCELS); if (bad) return bad;
    /* Phase 6A: a table of another map city is checked by the same rules (its error names the city); a city it does not know is carried as it is */
    for (const x of XC) { const T = m.alloc && m.alloc[x.city], cx = m.cities && m.cities[x.city]; if (T === undefined && cx === undefined) continue;
      if (!cx || typeof cx.layoutVersion !== 'string') return x.city + ':cities'; const b = checkTable(T, cx, x.layout, x.parcels); if (b) return x.city + ':' + b; }
    return null; }
  function checkTable(T, c, LAYOUT, PARCELS) {
    if (!T || typeof T !== 'object' || !T.entries || typeof T.entries !== 'object' || Array.isArray(T.entries)) return 'alloc';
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
  /* Phase 6A: the other cities' tables from a valid map (a city missing from it starts empty and is rebuilt from the economy) */
  function xTables(m) { const o = {}; for (const x of XC) { const T = m && m.alloc && m.alloc[x.city]; o[x.city] = T ? Object.assign(clone(T), { layoutVersion: x.layout }) : null; } return o; }
  const xModes = m => Object.fromEntries(XC.map(x => [x.city, !(m && m.alloc && m.alloc[x.city]) ? (S && S.week > 0 ? 'rebuilt-city' : 'new') : m.cities[x.city].layoutVersion !== x.layout ? 'migrated' : 'restored']));
  /* ---- Phase 5E / 5E.1: the recovery copy of an economy-first save (same generation only) ----
     5E.1 (P0): every economy-first save writes its copy under its OWN key  SAVE_KEY + '_maprec.' + tx  (tx: 16 hex from crypto, never S.rs / Math.random).
     The save body is the commit point: copy -> read back + verify -> body. A copy that the body (or the game's _bak) refers to is never overwritten or removed;
     only copies nobody refers to are removed, and only after a successful commit. The Phase 5E single key  SAVE_KEY + '_maprec'  (record v1, stub without v/tx)
     is still read for the stubs that point to it and is left in place while any save refers to it. */
  const RECOVERY_SUFFIX = '_maprec', TX_SEP = '.', TX_RE = /^[0-9a-f]{16}$/, GRACE_MS = 60 * 1000; /* GRACE: a copy written by ANOTHER tab in the last minute may belong to a save that tab is committing right now */
  const recKey = (key, tx) => key + RECOVERY_SUFFIX + (tx ? TX_SEP + tx : '');
  const mineTx = new Set(); /* copies this page wrote (its own superseded copies may go at once; other tabs' copies only after GRACE) */
  /* storage: the copy read from storage must be exactly the one the stub names (tx, slot); a file the player kept is matched by generation only */
  function checkRecovery(o, stub, opt) {
    if (!o || o.kind !== 'atlas-map-recovery' || (o.v !== 1 && o.v !== 2) || !o.map) return { ok: false, error: 'not-a-recovery-record' };
    if (validate(o.map) || o.map.evicted) return { ok: false, error: 'recovery-map-invalid:' + (validate(o.map) || 'stub') };
    if (!stub.lineage || !o.lineage || o.lineage.id !== stub.lineage.id || o.lineage.branch !== stub.lineage.branch) return { ok: false, error: 'other-lineage' };
    const ev = stub.evicted || {};
    if (!ev.mapHash) return { ok: false, error: 'stub-without-hash (a save written before Phase 5E)' };
    if (opt && opt.storage && ev.v >= 2) { if (o.v !== 2 || o.tx !== ev.tx) return { ok: false, error: 'other-save (copy tx ' + o.tx + ', save tx ' + ev.tx + ')' }; if (o.saveKey !== opt.saveKey) return { ok: false, error: 'other-slot' }; }
    if (o.week !== ev.week || ('gen' in ev && RO.stable(o.gen) !== RO.stable(ev.gen)) || RO.hash(o.map) !== ev.mapHash || o.mapHash !== ev.mapHash) return { ok: false, error: 'other-generation (recovery week ' + o.week + ', save week ' + ev.week + ')' };
    return { ok: true, map: o.map, week: o.week }; }
  function readRecovery(stub) {
    const ev = stub.evicted || {};
    if (ev.v >= 2 && ev.recovery !== 'copy') return { ok: false, error: 'map-not-saved' };
    if (ev.v >= 2 && !TX_RE.test(ev.tx || '')) return { ok: false, error: 'stub-tx-invalid' };
    const k = ev.v >= 2 ? recKey(SAVE_KEY, ev.tx) : recKey(SAVE_KEY), from = ev.v >= 2 ? 'recovery-copy' : 'recovery-copy-v1';
    let t = null; try { t = localStorage.getItem(k); } catch (e) { return { ok: false, error: 'recovery-unreadable' }; }
    if (t == null) return { ok: false, error: ev.recovery === 'copy' ? 'recovery-copy-missing' : 'map-not-saved' };
    let o = null; try { o = JSON.parse(t); } catch (e) { return { ok: false, error: 'recovery-copy-corrupt' }; }
    return Object.assign(checkRecovery(o, stub, { storage: true, saveKey: SAVE_KEY }), { from, key: k }); }
  /* the tx a stored save refers to: { tx } (5E.1), { legacy: true } (5E single key), or {} */
  function refOf(m) { const ev = m && m.evicted; if (!ev || typeof ev !== 'object') return {}; if (ev.v >= 2) return TX_RE.test(ev.tx || '') ? { tx: ev.tx } : {}; return ev.recovery === 'copy' ? { legacy: true } : {}; }
  /* after a successful commit only: remove the copies of THIS game (same lineage id) that neither the body nor _bak refers to.
     Never: a copy that is referred to, a copy of another lineage, an unreadable / unknown key, another tab's copy younger than GRACE, another slot's keys. */
  function cleanup(key, body) {
    const out = { removed: [], kept: [], failed: [] }, pre = recKey(key), keys = [];
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k === pre || (k && k.indexOf(pre + TX_SEP) === 0)) keys.push(k); } } catch (e) { out.error = 'list:' + String(e && e.message || e).slice(0, 80); return out; }
    const own = refOf(body && body.map), cand = keys.filter(k => k === pre ? !own.legacy : k.slice(pre.length + 1) !== own.tx);
    for (const k of keys) if (cand.indexOf(k) < 0) out.kept.push({ key: k, why: 'body' });
    if (!cand.length) return out;
    let bak = {}; try { const t = localStorage.getItem(key + '_bak'); bak = t ? refOf((JSON.parse(t) || {}).map) : {}; } catch (e) { out.kept = out.kept.concat(cand.map(k => ({ key: k, why: 'bak-unreadable' }))); return out; } /* when we cannot tell what the backup needs, nothing is removed */
    const lin = body && body.map && body.map.lineage ? body.map.lineage.id : null;
    for (const k of cand) { const tx = k === pre ? null : k.slice(pre.length + 1);
      if (tx ? bak.tx === tx : bak.legacy) { out.kept.push({ key: k, why: 'bak' }); continue; }
      if (tx && !TX_RE.test(tx)) { out.kept.push({ key: k, why: 'unknown-key' }); continue; }
      let o = null; try { o = JSON.parse(localStorage.getItem(k)); } catch (e) { o = null; }
      if (!o || o.kind !== 'atlas-map-recovery') { out.kept.push({ key: k, why: 'unreadable' }); continue; }
      if (tx && o.v !== 2) { out.kept.push({ key: k, why: 'unknown-version' }); continue; } /* Fix2 (found by F2-12): a copy of a version this build does not write is not ours to judge, whatever its lineage */
      if (!lin || !o.lineage || o.lineage.id !== lin) { out.kept.push({ key: k, why: 'other-lineage' }); continue; }
      if (tx && !mineTx.has(tx) && !(Number.isFinite(o.at) && Date.now() - o.at > GRACE_MS)) { out.kept.push({ key: k, why: 'other-tab-recent' }); continue; }
      try { localStorage.removeItem(k); out.removed.push(k); if (tx) mineTx.delete(tx); } catch (e) { out.failed.push({ key: k, error: String(e && e.name || e).slice(0, 40) }); } } /* a failed delete only leaves a spare copy behind; the next commit tries again */
    return out; }
  /* ---- what a fresh game object brings: a saved map, an old save without one, or something we must not overwrite ---- */
  function fresh() {
    const m = S && S.map, base = { S, cursor: null, prev: null, table: null, view: null, lastReason: null, lineage: null, mode: 'new', reason: null, saved: null, evicted: null, raw: null, xt: xTables(null), xmode: xModes(null) };
    if (m === undefined) { base.lineage = newLineage(null); base.mode = S && S.week > 0 ? 'rebuilt-old-save' : 'new'; return base; } /* an old save (no S.map) is rebuilt deterministically from the economy; the lineage is made once */
    const bad = validate(m);
    if (bad === 'future-version') { base.mode = 'future'; base.reason = 'S.map schemaVersion ' + m.schemaVersion + ' (this copy knows ' + SCHEMA + ')'; base.raw = m; return base; }
    if (bad) { base.mode = 'quarantined'; base.reason = bad; base.raw = m; base.lineage = m && m.lineage && /^[0-9a-f]{32}$/.test(m.lineage.id || '') ? clone(m.lineage) : null; return base; }
    base.lineage = clone(m.lineage); base.evicted = m.evicted || null;
    if (m.evicted) { /* Phase 5E: an economy-first save. The full map of THAT save generation is taken from the recovery copy only when it proves to be the same
         generation (lineage id + branch, week, hash of the map); anything else is never mixed in: the map waits in an explicit degraded state */
      const rec = readRecovery(m), src = rec.ok ? rec.map : null;
      if (src) { base.mode = 'restored-from-recovery'; base.reason = 'map of week ' + rec.week + ' from ' + rec.from; base.recovered = { week: rec.week, from: rec.from };
        if (src.saved && src.saved.stale) { base.stale = clone(src.saved.stale); base.loadedStale = clone(src.saved.stale); base.reason += '; saved while the map was not synced (week ' + src.saved.stale.week + '); the table is the last confirmed one (week ' + src.saved.week + ')'; } /* 5E.1: the copy keeps the stale mark of its save */
        base.table = clone(src.alloc[CITY]); base.table.layoutVersion = LAYOUT; base.xt = xTables(src); base.xmode = xModes(src); base.carry = src; return base; }
      base.mode = 'degraded'; base.reason = rec.error; base.raw = null; base.table = null; return base; }
    if (m.cities[CITY].layoutVersion !== LAYOUT) { base.mode = 'migrated'; base.reason = 'layout ' + m.cities[CITY].layoutVersion + ' -> ' + LAYOUT; } else base.mode = m.saved && m.saved.stale ? 'restored-stale' : 'restored';
    if (m.saved && m.saved.stale) { base.stale = clone(m.saved.stale); base.loadedStale = clone(m.saved.stale); } /* stale: the stored generation is still unconfirmed; loadedStale: what the loaded save said (kept for the report) */
    if (m.saved && m.saved.stale) base.reason = 'saved while the map was not synced (week ' + m.saved.stale.week + '); the table is the last confirmed one (week ' + m.saved.week + ')';
    base.table = clone(m.alloc[CITY]); base.xt = xTables(m); base.xmode = xModes(m);
    if (base.table) base.table.layoutVersion = LAYOUT; /* anchors are kept; an anchor that is not on this layout becomes unplaced with its reason (RO: anchor-missing) */
    return base; }
  function sync(reason) {
    if (!S || ui.sim || !RO) return null;
    if (!rt || rt.S !== S) { rt = fresh(); warn(rt.mode === 'quarantined' || rt.mode === 'future' || rt.mode === 'degraded' ? rt.mode : null); }
    rt.syncOk = false; /* set again only when this sync finishes (Phase 5E: an exception or a failed run leaves it false, and persist() then marks the save stale) */ /* another game object (new game / load / import): nothing from the previous one is reused */
    const t0 = performance.now(), snapAll = window.__atlasBridge.snapshot(), now = snapAll.cursor;
    const snap = RO.extract(snapAll.sub, Object.assign({ source: { kind: 'game-coordinator', reason } }, snapAll.meta));
    let gap = null, got = [];
    if (!rt.cursor) gap = rt.table ? 'load' : 'first'; else if (rt.cursor.epoch !== now.epoch) gap = 'epoch';
    else { const g = __b2.since(rt.cursor.epoch, rt.cursor.rev); if (g.ok) got = g.events; else gap = g.gap || 'unknown'; }
    if (!gap && rt.cursor && now.rev < rt.cursor.rev) gap = 'reverse';
    if (!gap && rt.cursor && now.rev === rt.cursor.rev && rt.view && rt.view.week === S.week && rt.view.gen === now.gen) { rt.syncOk = true; return rt.view; } /* nothing new */
    const out = RO.run(snap, CANDS, rt.table, { prevSnap: gap ? null : rt.prev, confirmed: RO.mapConfirmed(got), kindNames, layoutVersion: LAYOUT });
    const ms = performance.now() - t0; stats.runs++; stats.ms += ms; stats.maxMs = Math.max(stats.maxMs, ms); stats.syncT.push(ms); if (stats.syncT.length > 1000) stats.syncT.shift();
    if (gap) { stats.gaps.push({ week: S.week, gap, reason }); if (stats.gaps.length > 50) stats.gaps.shift(); }
    if (!out.ok) { stats.errors.push({ week: S.week, reason, error: out.error }); if (stats.errors.length > 50) stats.errors.shift(); return null; }
    rt.table = out.alloc.table; if (rt.table.history && rt.table.history.length > HIST) rt.table.history.splice(0, rt.table.history.length - HIST); /* OD5B-07: optional history, newest 1,000 */
    /* Phase 6A: every other map city, from the same snapshot and events (a failure there is recorded and leaves that city's last table; Tokyo goes on) */
    const outs = {}, conf = RO.mapConfirmed(got);
    for (const x of XC) { const t1 = performance.now(), o = RO.run(snap, x.cands, rt.xt[x.city], { prevSnap: gap ? null : rt.prev, confirmed: conf, kindNames, layoutVersion: x.layout, mapCity: x.mapCity });
      const dt = performance.now() - t1; (stats.city[x.city] = stats.city[x.city] || { runs: 0, ms: 0, maxMs: 0, errors: 0 }); const sc = stats.city[x.city]; sc.runs++; sc.ms += dt; sc.maxMs = Math.max(sc.maxMs, dt);
      if (!o.ok) { sc.errors++; stats.errors.push({ week: S.week, reason, city: x.city, error: o.error }); if (stats.errors.length > 50) stats.errors.shift(); continue; }
      const T = o.alloc.table; if (T.history && T.history.length > HIST) T.history.splice(0, T.history.length - HIST); rt.xt[x.city] = T; outs[x.city] = o; }
    rt.prev = snap; rt.cursor = now; rt.lastReason = reason;
    rt.view = { out, outs, snapAll, week: S.week, gen: now.gen, cursor: now, gap, events: got.length, reason };
    if (__mapcQA.failSync) { __mapcQA.failSync--; throw new Error('sync failure injected (QA)'); } /* QA only (E07): fail AFTER the work, as a late exception would */
    rt.syncOk = true; rt.synced = { week: S.week, gen: now.gen }; return rt.view; }
  /* ---- B3: write S.map (inside stamp, after sync, before finSig) ---- */
  function persist() {
    if (!S || ui.sim || !rt || rt.S !== S) return false;
    if (rt.mode === 'future' || rt.mode === 'quarantined' || rt.mode === 'degraded') return false; /* never overwrite what we cannot read, and never save a provisional map as the real one: the save keeps what it had until the player chooses */
    const t0 = performance.now(), T = rt.table ? rt.table : RO.emptyTable('tokyo', LAYOUT), keep0 = rt.carry || (S.map && typeof S.map === 'object' ? S.map : {}), keep = Object.assign({}, keep0); delete keep.evicted;
    const xc = {}, xa = {}; for (const x of XC) { const t = rt.xt[x.city] || RO.emptyTable(x.mapCity, x.layout); xc[x.city] = { layoutVersion: x.layout, candHash: x.candHash }; xa[x.city] = Object.assign({}, t, { history: (t.history || []).slice(-HIST) }); } /* Phase 6A */
    const known = { schemaVersion: SCHEMA, lineage: rt.lineage, cities: Object.assign({}, keep.cities || {}, { [CITY]: { layoutVersion: LAYOUT, candHash: RO.hash(CANDS) } }, xc),
      alloc: Object.assign({}, keep.alloc || {}, { [CITY]: Object.assign({}, T, { history: (T.history || []).slice(-HIST) }) }, xa),
      /* Phase 5E: the stamp says which economy generation the table matches. When the sync before this save failed, the table is the last CONFIRMED
         one: its own week / generation is written, and the failure is recorded beside it (never stamped as if it were this week's map) */
      saved: rt.syncOk && rt.synced && rt.synced.week === S.week ? { week: S.week, gen: __b2.cursor().gen } : { week: rt.synced ? rt.synced.week : null, gen: rt.synced ? rt.synced.gen : null, stale: { week: S.week, gen: __b2.cursor().gen } } };
    const m = Object.assign({}, keep, known); delete m.evicted; /* unknown fields are kept as they were */
    S.map = m; rt.evicted = null; rt.carry = null; if (!m.saved.stale) rt.stale = null; /* 5E.1: the stale mark of the loaded save goes once a confirmed table is stamped */
    const ms = performance.now() - t0; stats.persists++; stats.persistMs += ms; stats.maxPersistMs = Math.max(stats.maxPersistMs, ms); stats.persistT.push(ms); if (stats.persistT.length > 1000) stats.persistT.shift(); return true; }
  /* ---- B3: the write itself. Economy first: map history is trimmed, then the map is replaced by an explicit stub; the failure is never hidden ----
     5E.1: the save body is the commit point. Order for an economy-first save: (1) the full map goes to a NEW copy key (never the key an existing save refers
     to), (2) it is read back and checked against the stub it will be named in, (3) only then the body is written. If (3) fails, the previous body and the copy
     it refers to are untouched, and only the new copy (which nothing refers to) is taken back. Copies nobody refers to are removed after a commit only. */
  let lastWrite = null;
  function write(key, obj) {
    /* ---- Fix2 (Phase 5E.2): how a failure is classified, and what decides the next stage ----
       (1) kind(): SecurityError is looked at FIRST, so a refusal whose message happens to contain "quota" is never taken for a full disk.
           The message-only quota test (old engines without a proper name/code) is the LAST resort and only for a generic error name.
       (2) `fail` is THE failure of this save: only a write of the save body, a write of the new copy, or the read-back check of that copy sets it.
           Taking the new copy back (dropNew) is post-processing: it is logged in `tries` and in `newCopy`, and is NEVER consulted to choose the next
           stage or the reported cause. (Fix1 read the last row of `tries`, so the take-back row hid the quota failure before it: BUG-01.)
       (3) Only fail.kind === 'quota' moves on to the next degraded stage. refused / error / verify stop at once: the previous save stays as it is
           (Fix1 went on to the no-copy stub whenever the copy had failed, whatever the reason: BUG-02). */
    const kind = e => { if (!e) return null; const n = String(e.name || ''), m = String(e.message || '');
      if (n === 'SecurityError' || e.code === 18) return 'refused';
      if (n === 'QuotaExceededError' || n === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014) return 'quota';
      if (/denied|refus|disabled|insecure|not allowed/i.test(m)) return 'refused';
      if ((n === '' || n === 'Error' || n === 'DOMException') && /quota/i.test(m)) return 'quota';
      return 'error'; };
    const errOf = e => ({ kind: kind(e), message: String(e && e.message || e).slice(0, 120) });
    const tries = []; let fail = null;
    const newCopy = { key: null, written: false, verified: false, takenBack: null, takeBackError: null };
    const attempt = (label) => { let n = 0; try { const t = JSON.stringify(obj); n = t.length; localStorage.setItem(key, t); tries.push({ label, ok: true, bytes: n }); fail = null; return true; }
      catch (e) { const f = errOf(e); tries.push({ label, ok: false, bytes: n, error: f.kind, message: f.message }); fail = { stage: label, kind: f.kind, message: f.message }; return false; } };
    /* only ever the copy THIS write made, which no save refers to. Its outcome goes to the log and to newCopy, never to `fail`. */
    const dropNew = rk => { try { localStorage.removeItem(rk); tries.push({ label: 'new-copy-taken-back', ok: true, key: rk }); newCopy.takenBack = true; }
      catch (e) { const f = errOf(e); tries.push({ label: 'new-copy-taken-back', ok: false, key: rk, error: f.kind, message: f.message }); newCopy.takenBack = false; newCopy.takeBackError = f; } };
    const full0 = obj.map; let ok = false, evicted = null, tx = null, histOwner = null, hist = null, evFull = null;
    try {
      ok = attempt('full');
      if (!ok && fail.kind === 'quota' && obj.map && obj.map.alloc && [CITY].concat(XC.map(x => x.city)).some(k => obj.map.alloc[k] && (obj.map.alloc[k].history || []).length)) { /* Phase 6A: every city's history, Tokyo's first */
        histOwner = [CITY].concat(XC.map(x => x.city)).map(k => obj.map.alloc[k]).filter(t => t && (t.history || []).length); hist = histOwner.map(t => t.history); for (const t of histOwner) t.history = []; ok = attempt('history-trimmed'); }
      if (!ok && fail.kind === 'quota' && obj.map && obj.map.alloc && rt && rt.S === obj && rt.mode !== 'future' && rt.mode !== 'quarantined' && rt.mode !== 'degraded') {
        if (histOwner) { histOwner.forEach((t, i) => { t.history = hist[i]; }); histOwner = null; } /* the copy holds the whole map, history included */
        const full = obj.map, mapHash = RO.hash(full), gen = full.saved ? full.saved.gen : null; evFull = full;
        tx = hex(8); const rk = recKey(key, tx); newCopy.key = rk;
        const ev = { v: 2, tx, week: obj.week, gen, reason: 'quota', bytes: JSON.stringify(full).length, mapHash, recovery: 'copy' };
        const rec = { kind: 'atlas-map-recovery', v: 2, tx, saveKey: key, at: Date.now(), lineage: full.lineage, week: obj.week, gen, mapHash, map: full };
        const c = { label: 'recovery-copy', key: rk }; let t = null, copyFail = null;
        try { t = JSON.stringify(rec); c.bytes = t.length; localStorage.setItem(rk, t); newCopy.written = true; mineTx.add(tx); }
        catch (e) { const f = errOf(e); c.ok = false; c.error = f.kind; c.message = f.message; copyFail = { stage: 'recovery-copy', kind: f.kind, message: f.message }; }
        if (newCopy.written) { let v = null, back = null, readErr = null; try { back = localStorage.getItem(rk); } catch (e) { readErr = e; }
          if (readErr) v = { ok: false, error: 'read-back-refused' }; else if (back !== t) v = { ok: false, error: back == null ? 'read-back-missing' : 'read-back-differs' };
          else { try { v = checkRecovery(JSON.parse(back), { lineage: full.lineage, evicted: ev }, { storage: true, saveKey: key }); } catch (e) { v = { ok: false, error: 'read-back-unparsable' }; } }
          c.ok = !!v.ok; newCopy.verified = c.ok; if (!v.ok) { c.error = 'verify'; c.message = v.error; copyFail = { stage: 'recovery-copy-verify', kind: 'verify', message: v.error }; } }
        tries.push(c); if (copyFail) fail = copyFail;
        if (!c.ok && newCopy.written) dropNew(rk);
        const stubWrite = (label, e) => { obj.map = { schemaVersion: SCHEMA, lineage: full.lineage, cities: full.cities, evicted: e, alloc: undefined }; try { return attempt(label); } finally { obj.map = full; } }; /* the stub lives only in the written text: S.map in memory stays whole */
        const noCopy = () => Object.assign({}, ev, { tx: null, recovery: 'none' });
        if (c.ok) { evicted = ev; ok = stubWrite('economy-only', ev);
          if (!ok) { dropNew(rk); /* nothing refers to it: the body was not written */
            /* the body did not fit BESIDE the copy: once the copy is taken back the economy alone may fit. Tried even when the take-back failed: the stub
               written here names no copy (tx null), so a left-over copy can never be read as this save's map; it is removed by a later clean-up. */
            if (fail.kind === 'quota') { evicted = noCopy(); ok = stubWrite('economy-only-no-copy', evicted); } } }
        else if (fail.kind === 'quota') { evicted = noCopy(); ok = stubWrite('economy-only', evicted); } /* the copy itself did not fit: economy first, the map is reported NOT saved */
        if (!ok) evicted = null;
        rt.evicted = ok ? Object.assign({ full }, evicted) : null; }
    } finally { obj.map = full0; if (!ok && histOwner) histOwner.forEach((t, i) => { t.history = hist[i]; }); } /* whatever happened (an exception included), memory keeps the whole map */
    const trimmed = ok && tries.some(t => t.ok && t.label === 'history-trimmed');
    const mapState = !ok ? 'not-written' : evicted ? (evicted.recovery === 'copy' ? 'recovery-copy' : 'lost') : obj.map && obj.map.alloc ? (trimmed ? 'full-history-trimmed' : 'full') : obj.map && obj.map.evicted ? 'kept-stub' : 'none';
    let previous = 'replaced';
    if (!ok) { previous = { kept: true }; try { const t = localStorage.getItem(key); if (t == null) previous = { kept: false, why: 'no-previous-save' }; else { const o = JSON.parse(t), m = o && o.map, r = refOf(m); previous = { kept: true, week: o && o.week, map: !m ? 'none' : m.evicted ? (r.tx || r.legacy ? 'stub+copy' : 'stub') : m.alloc ? 'full' : 'other', tx: r.tx || null }; } } catch (e) { previous = { kept: true, readable: false }; } }
    const elW = document.getElementById('b5warn'), shown = elW ? elW.dataset.kind || '' : '';
    if (ok && evicted) warn(evicted.recovery === 'copy' ? 'evicted' : 'evicted-lost');
    else if (ok && shown === 'not-saved') warn(null);
    else if (ok && rt && rt.S === obj && /^full/.test(mapState)) { if (/^evicted/.test(shown)) warn(null); }
    else if (!ok && rt && rt.S === obj && rt.mode !== 'future' && rt.mode !== 'quarantined' && rt.mode !== 'degraded') warn('not-saved', { kind: fail && fail.kind, week: previous && previous.kept ? previous.week : null, none: !!(previous && previous.kept === false) });
    const cleaned = ok ? cleanup(key, { map: evicted ? { lineage: obj.map && obj.map.lineage, evicted } : obj.map }) : null;
    /* trade: the game's action is applied in memory whatever happens here; economy: the save body; map: what of the map the body (or its copy) holds; previous: the save that stays in storage;
       failure: THE cause (stage + kind) when the save failed, null otherwise; newCopy: what became of the copy this write made (separate from the cause) */
    const orphan = newCopy.written && newCopy.takenBack === false && !(cleaned && cleaned.removed && cleaned.removed.indexOf(newCopy.key) >= 0) ? newCopy.key : null;
    let e = null;
    if (!ok) { e = new Error('save failed (' + fail.stage + ': ' + fail.kind + (fail.message ? ' / ' + fail.message : '') + '): ' + tries.map(t => t.label + ':' + (t.ok ? 'ok' : t.error)).join(', '));
      e.name = fail.kind === 'quota' ? 'QuotaExceededError' : fail.kind === 'refused' ? 'SecurityError' : fail.kind === 'verify' ? 'MapCopyVerifyError' : 'Error'; e.atlasFailure = fail; }
    lastWrite = { at: new Date().toISOString(), week: obj.week, ok, trade: 'applied-in-memory', economy: ok ? 'saved' : 'not-saved', map: mapState, previous, tx: ok && evicted ? evicted.tx : null, tries, evicted: !!(ok && evicted), cleanup: cleaned,
      failure: ok ? null : fail, error: e ? { name: e.name, message: e.message.slice(0, 240) } : null, newCopy: newCopy.key ? Object.assign({}, newCopy, { orphan }) : null };
    if (e) throw e; /* the game's own warning shows; the map never reports success. lastWrite.error is this very error (rev85's save() catches it) */
    return true; }
  /* read-only check: a full B0 recomputation (no previous snapshot, no events) from a COPY of the table gives the same placement as the incremental one */
  /* scratch: recompute from NO table at all (what an old save / an evicted map would rebuild) */
  function verify(scratch) { const v = sync('verify'); if (!v) return { ok: false, error: 'no-view' };
    const t = rt.table && !scratch ? clone(rt.table) : null, snap = RO.extract(v.snapAll.sub, Object.assign({ source: { kind: 'verify' } }, v.snapAll.meta));
    const full = RO.run(snap, CANDS, t, { prevSnap: null, confirmed: [], kindNames, layoutVersion: LAYOUT });
    const sig = o => RO.stable(o.alloc.placements.map(p => [p.key, p.cand, p.state]).concat(o.alloc.held.map(h => [h.key, h.state])).concat(o.alloc.unplaced.map(u => [u.key, u.reason])));
    const cities = {}; for (const x of XC) { const vo = v.outs && v.outs[x.city], tx = rt.xt[x.city] && !scratch ? clone(rt.xt[x.city]) : null;
      const fx = RO.run(snap, x.cands, tx, { prevSnap: null, confirmed: [], kindNames, layoutVersion: x.layout, mapCity: x.mapCity });
      cities[x.city] = { ok: fx.ok && !!vo, same: fx.ok && !!vo && sig(fx) === sig(vo), placed: vo ? vo.alloc.placements.length : 0 }; }
    const same = full.ok && sig(full) === sig(v.out); /* Tokyo (as before); allSame: every map city */
    return { ok: full.ok, same, placed: v.out.alloc.placements.length, cities, allSame: same && Object.values(cities).every(c => c.same) }; }
  const status = () => !rt || rt.S !== S ? { mode: 'none' } : { mode: rt.mode, reason: rt.reason, lineage: rt.lineage, evicted: rt.evicted ? { week: rt.evicted.week, reason: rt.evicted.reason, bytes: rt.evicted.bytes, recovery: rt.evicted.recovery } : null, recovered: rt.recovered || null, stale: rt.stale || null, loadedStale: rt.loadedStale || null, syncOk: !!rt.syncOk, synced: rt.synced || null, lastWrite, cities: Object.fromEntries(XC.map(x => [x.city, { mode: (rt.xmode || {})[x.city] || 'new', layoutVersion: x.layout }])) };
  return { sync, verify, persist, write, status, validate, noteError: (reason, e) => { stats.errors.push({ reason, error: String(e && e.message || e) }); if (stats.errors.length > 50) stats.errors.shift(); },
    stats: () => Object.assign({}, stats, { avgMs: stats.runs ? stats.ms / stats.runs : 0, gaps: stats.gaps.slice(), errors: stats.errors.slice(), syncT: stats.syncT.slice(), persistT: stats.persistT.slice() }),
    table: () => rt && rt.S === S ? rt.table : null, cursor: () => rt && rt.S === S ? rt.cursor : null, layout: LAYOUT, candHash: RO.hash(CANDS),
    tableOf: city => city === CITY || !city ? (rt && rt.S === S ? rt.table : null) : rt && rt.S === S && XBY[city] ? rt.xt[city] : null, cityInfo: city => city === CITY || !city ? { city: CITY, mapCity: 'tokyo', layoutVersion: LAYOUT, candHash: RO.hash(CANDS) } : XBY[city] ? { city, mapCity: XBY[city].mapCity, layoutVersion: XBY[city].layout, candHash: XBY[city].candHash } : null, cities: () => [CITY].concat(XC.map(x => x.city)),
    raw: () => rt && rt.S === S ? (rt.raw != null ? rt.raw : rt.evicted ? rt.evicted.full : null) : null,
    /* the player confirmed: the unreadable map data is replaced by one rebuilt from the economy (the original was offered for export first) */
    /* Phase 5E: the record the player keeps (same shape as the recovery copy); and taking one back, only into the generation it belongs to */
    recoveryText() { if (!rt || rt.S !== S || rt.mode === 'quarantined' || rt.mode === 'future') return null; /* data we cannot read is exported exactly as it is (rawMap), never re-wrapped */ const full = rt.evicted ? rt.evicted.full : rt.mode === 'degraded' ? null : S.map && S.map.alloc ? S.map : null; if (!full) return null;
      const week = rt.evicted ? rt.evicted.week : S.week; return JSON.stringify({ kind: 'atlas-map-recovery', v: 1, lineage: full.lineage, week, gen: full.saved ? full.saved.gen : null, mapHash: RO.hash(full), map: full }); },
    importRecovery(text) { if (!rt || rt.S !== S) return { ok: false, error: 'no-game' }; if (rt.mode !== 'degraded') return { ok: false, error: 'not-degraded' };
      let o = null; try { o = JSON.parse(text); } catch (e) { return { ok: false, error: 'not-json' }; }
      const c = checkRecovery(o, S.map || {}); if (!c.ok) return c;
      rt.mode = 'restored-from-recovery'; rt.reason = 'map of week ' + c.week + ' from an imported file'; rt.recovered = { week: c.week, from: 'file' }; rt.table = clone(c.map.alloc[CITY]); rt.table.layoutVersion = LAYOUT; rt.xt = xTables(c.map); rt.xmode = xModes(c.map); rt.carry = c.map; rt.cursor = null; rt.view = null; warn(null); sync('import-recovery'); return { ok: true, week: c.week }; },
    regenerate() { if (!rt || rt.S !== S || (rt.mode !== 'quarantined' && rt.mode !== 'future' && rt.mode !== 'degraded')) return { ok: false, error: 'nothing-to-regenerate' }; const old = rt.mode; rt.mode = 'regenerated'; rt.reason = 'from ' + old; rt.raw = null; rt.table = null; rt.xt = xTables(null); rt.cursor = null; if (!rt.lineage) rt.lineage = newLineage(null); sync('regenerate'); return { ok: true }; },
    /* an explicit copy as ANOTHER game: same lineage id, a new branch whose parent is this one. The current game is not changed. */
    exportBranch() { const o = JSON.parse(exportText()); if (!o.map || !o.map.lineage) return { ok: false, error: 'no-map' }; const L = o.map.lineage; o.map.lineage = newLineage(L); return { ok: true, text: JSON.stringify(o), lineage: o.map.lineage }; },
    qaCursor: c => { if (rt && rt.S === S) rt.cursor = Object.assign({}, c); } /* QA only (B205): pretend the coordinator last saw another cursor */ };
})();
function __mapcSync(reason) { try { return __mapc.sync(reason); } catch (e) { try { __mapc.noteError(reason, e); } catch (e2) { /* */ } return null; } } /* never breaks a save or a week */
function __mapcPersist() { try { return __mapc.persist(); } catch (e) { try { __mapc.noteError('persist', e); } catch (e2) { /* */ } return false; } } /* a map failure never blocks the economy's save */
window.__atlasMap = Object.freeze({
  /* the map's read-only projection: a deep copy, so the iframe can never change the coordinator's state */
  /* Phase 6A: view(reason, city) for another map city ('nyc'); without a city, Tokyo as before */
  view(reason, city) { const v = __mapcSync(reason || 'map'); if (!v) return { ok: false, error: S ? 'map-sync-failed' : 'no-game' }; const o = !city || city === 'tyo' ? v.out : v.outs && v.outs[city]; if (!o) return { ok: false, error: __mapc.cityInfo(city) ? 'city-sync-failed' : 'unknown-city' }; return { ok: true, city: city || 'tyo', out: JSON.parse(JSON.stringify(o)), snapAll: JSON.parse(JSON.stringify(v.snapAll)), cursor: v.cursor, gap: v.gap, events: v.events, reason: v.reason, status: __mapc.status() }; },
  info: city => { const c = __mapc.cityInfo(city); return { layoutVersion: c ? c.layoutVersion : null, candHash: c ? c.candHash : null, city: c ? c.city : null, cities: __mapc.cities(), cursor: __mapc.cursor(), stats: __mapc.stats(), status: __mapc.status() }; },
  table: city => { const t = __mapc.tableOf(city); return t ? JSON.parse(JSON.stringify(t)) : null; },
  verify: scratch => __mapc.verify(!!scratch),
  validate: m => __mapc.validate(m),
  status: () => { __mapcSync('status'); return __mapc.status(); }, /* the status of THIS game object (synced first) */
  rawMap: () => { const r = __mapc.raw(); return r == null ? null : JSON.stringify(r); },
  recoveryText: () => __mapc.recoveryText(), /* Phase 5E: the map record the player can keep (kind atlas-map-recovery) */
  importRecovery: t => { const r = __mapc.importRecovery(t); if (r.ok) save(); return r; },
  qa: Object.freeze({ failSync: n => { __mapcQA.failSync = n | 0; } }), /* QA only (E07): inject sync failures */
  regenerate: () => { const r = __mapc.regenerate(); if (r.ok) save(); return r; },
  exportBranch: () => __mapc.exportBranch(),
  qaCursor: c => __mapc.qaCursor(c),
});
/* ==== Phase 5D B4: the map opens the game's OWN screens. No screen is copied and no lock is bypassed:
   every step is the game's own act(<button>, <dataset>) -- exactly what a tap on that button runs (act -> act0 -> save -> render),
   and a screen counts as open only if the game itself shows its tab / sub-tab button (renderTabs, renderHQ, renderCompany). ==== */
const __b4 = (() => {
  const q = s => document.querySelector(s), tap = (a, ds) => act(a, { dataset: Object.assign({}, ds || {}), value: (ds || {}).v });
  const shown = sel => { try { renderAll(true); } catch (e) { /* */ } return !!q(sel); };
  const tabShown = v => { renderTabs(); return !!q('#tabs [data-act="tab"][data-v="' + v + '"]'); };
  const coId = x => x && x.company && coById(x.company) ? x.company : null;
  const NA = (reason, fallback) => ({ unavailable: reason, fallback });
  const CTN = { info: '概要', trade: '売買', raid: '買収・提案', ceo: '経営', ops: '事業' }; /* renderCompany's sub-tabs */
  /* the route table: map function -> the game's screen (docs/PHASE5D.md §2 has the code references) */
  function resolve(id, x) {
    const hq = v => preCo() ? NA('会社を創業していないため、本編に本社の画面がありません（本編の renderHQ は個人の画面を出します）', 'home.pres') : { label: '本社 › ' + ((HQ_TABS.find(t => t[0] === v) || [])[1] || v), steps: [['hqtab', { v }]], check: '[data-act="hqtab"][data-v="' + v + '"]' };
    const co = ctab => { const c = coId(x); if (!x || !x.company) return NA('この建物は地図の試作の施設で、本編の企業と対応していません', 'ex.list'); if (!c) return NA('本編にこの企業がありません（上場廃止・消滅など）', 'ex.list');
      return { label: '企業 ' + coById(c).name + ' › ' + (CTN[ctab] || ctab), steps: [['sel', { id: c }], ['ctab', { v: ctab }]], check: '[data-act="ctab"][data-v="' + ctab + '"]', lockFallback: ctab === 'info' ? null : 'co.detail', lockReason: ctab === 'ceo' ? '経営権がない（または「経営者」の段階前の）ため、本編に「経営」タブがありません' : ctab === 'ops' ? '本編に「事業」タブがありません' : ctab === 'raid' ? '本編のこの段階では買収タブがありません' : null }; };
    const tab = (v, label, why, fb) => tabShown(v) ? { label, steps: [['back', {}], ['tab', { v }]], check: '#tabs [data-act="tab"][data-v="' + v + '"]' } : NA(why || '本編のタブにありません', fb || 'ex.list');
    switch (id) {
      case 'hq.grp': return hq('grp'); case 'hq.acc': return hq('acc'); case 'hq.hr': return hq('hr'); case 'hq.board': return hq('board'); case 'hq.move': return hq('floor'); case 'hq.inv': return hq('inv');
      case 'hq.subs': case 'ex.port': case 're.list': return tab('port', '資産・企業群');
      case 're.detail': case 're.sell': case 're.buy': { const r = tab('port', '資産 › 不動産'); if (r.steps) r.focus = x && x.propId ? '[data-id="' + x.propId + '"]' : null; return r; }
      case 'ex.list': return tab('market', '市場（銘柄一覧）');
      case 'st.world': return { label: '市場（都市の一覧）', steps: [['back', {}], ['tab', { v: 'market' }], ['city', { v: '' }]], check: '#tabs [data-act="tab"][data-v="market"]' };
      case 'ex.trade': return co('trade'); case 'co.detail': case 'co.holders': return co('info'); case 'co.tob': return co('raid'); case 'co.manage': return co('ceo');
      case 'bank.loan': case 'bank.repay': return tab('bank', '銀行', '本編の銀行タブはまだ出ていません（個人の段階では「大株主」から。renderTabs と同じ条件）', 'home.pres');
      case 'pe.funds': case 'pe.deals': case 'pe.manage': case 'vc.deals': return tab('pe', '投資', '本編の投資タブは投資部門の机があるときだけです（peDesk）', preCo() ? 'home.pres' : 'hq.inv');
      case 'news.list': return tab('news', 'ニュース');
      case 'home.pres': return preCo() ? tab('pres', '個人') : hq('me');
      case 'land.game': { /* a development site: the game's development list (devBox) of whoever acts on it */
        const own = x && x.owner, cid = own && own !== 'P' && coById(own) ? own : null;
        const focus = x && x.devId != null ? '[data-act^="dev"][data-id="' + x.devId + '"]' : x && x.siteId ? '[data-act="devbuy"][data-v="' + x.siteId + '"]' : null;
        if (cid) { if (coById(cid).ctrl !== 'P') return { label: '企業 ' + coById(cid).name + ' › 情報', steps: [['sel', { id: cid }], ['ctab', { v: 'info' }]], check: '[data-act="ctab"][data-v="info"]', notice: '他社の案件です。本編では他社の開発画面は開けないため、その企業の詳細を開きました' };
          return { label: '企業 ' + coById(cid).name + ' › 事業（開発）', steps: [['sel', { id: cid }], ['ctab', { v: 'ops' }]], devCity: x && x.city && CITY[x.city] ? x.city : 'tyo', check: '#devCity', focus, lockFallback: 'co.detail', lockReason: '経営権がないため、本編に「事業」タブがありません' }; }
        if (preCo()) return NA('開発は会社の本社 › 投資部からです（会社を創業していません）', 'home.pres');
        if (!deptsOn().includes('inv')) return NA('投資部がありません（本社 › フロアで設置すると開発の画面が出ます）', 'hq.move');
        return { label: '本社 › 投資 › 不動産開発', steps: [['hqtab', { v: 'inv' }]], devCity: x && x.city && CITY[x.city] ? x.city : 'tyo', check: '#devCity', focus }; }
      case 'fac.ops': case 'store.ops': return NA('この施設は地図の試作だけのもので、本編に対応する画面がありません', 'hq.grp');
      default: if (/^short:/.test(id)) { const v = id.slice(6); return v === 'pres' && !preCo() ? hq(ui.hqTab || 'acc') : tab(v, ({ market: '市場', port: '資産', pres: '個人', bank: '銀行', pe: '投資', news: 'ニュース' })[v] || v, null, 'ex.list'); }
        return NA('対応表にない機能です', 'ex.list'); }
  }
  const log = [];
  function run(r) { for (const [a, ds] of r.steps) tap(a, ds);
    if (r.devCity) { const d = q('#devCity'); if (d && d.value !== r.devCity) { d.value = r.devCity; d.dispatchEvent(new Event('input', { bubbles: true })); } } /* the same select (data-act-input="devcity") the player uses */
    renderAll(true); return !r.check || !!q(r.check); }
  function go(id, x) {
    if (!S) return { ok: false, error: 'no-game' }; if (ui.sim) return { ok: false, error: 'sim' };
    if (modalOpen()) return { ok: false, code: 'modal-open', error: '本編のお知らせ（ダイアログ）を閉じてから開いてください' };
    let r = resolve(id, x), why = r.unavailable || null, used = id, opened = false;
    for (let n = 0; n < 3 && r; n++) {
      if (r.unavailable) { if (!r.fallback) break; used = r.fallback; r = resolve(r.fallback, x); continue; }
      opened = run(r); if (opened) { why = why || r.notice || null; break; }
      why = why || r.lockReason || '本編の画面にその項目がありません'; if (!r.lockFallback) break; used = r.lockFallback; r = resolve(r.lockFallback, x); }
    let focused = false; if (opened && r && (r.focus || (x && x.devId != null))) { const d = x && x.devId != null ? (S.devp || []).find(p => p.id === +x.devId) : null; /* a project row (devBox .deal) is found by the site's own name when it has no buttons yet */
      const el = (r.focus && q('#pbody ' + r.focus)) || (d ? [...document.querySelectorAll('#pbody .deal')].find(e => { const b = e.querySelector('.deal-h b'); return b && b.textContent === d.site.n; }) : null); if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('b4focus'); setTimeout(() => el.classList.remove('b4focus'), 2400); focused = true; } }
    const e = { id, used, label: r && r.label || null, opened, unavailable: why, focused, screen: { tab: ui.tab, hqTab: ui.hqTab, sel: ui.sel, ctab: ui.ctab, devCity: ui.devCity }, week: S.week };
    log.push(e); if (log.length > 200) log.shift();
    if (why) toast((opened ? '代わりに「' + (r.label || '') + '」を開きました：' : '開けませんでした：') + why, true);
    if (window.__b5map && window.__b5map.toGame) window.__b5map.toGame(e);
    return Object.assign({ ok: opened }, e); }
  /* where the player was in the game when the map opened (restored by 「本編の画面に戻る」) */
  let mark = null;
  /* the game scrolls <body> (html is the viewport height), so the position is body.scrollTop; the others are kept for other layouts */
  const markGame = () => { const se = document.scrollingElement; mark = { tab: ui.tab, hqTab: ui.hqTab, sel: ui.sel, ctab: ui.ctab, scroll: (q('#pbody') || {}).scrollTop || 0, body: document.body.scrollTop, doc: se ? se.scrollTop : 0, y: window.scrollY }; return mark; };
  const restoreGame = () => { if (!mark) return null; const p = q('#pbody'), se = document.scrollingElement; if (p) p.scrollTop = mark.scroll; document.body.scrollTop = mark.body; if (se) se.scrollTop = mark.doc; window.scrollTo(0, mark.y); return mark; };
  return { go, resolve: (id, x) => { const r = resolve(id, x); return r.unavailable ? { unavailable: r.unavailable, fallback: r.fallback } : { label: r.label, steps: r.steps, check: r.check }; }, log: () => log.slice(), markGame, restoreGame, modalOpen: () => modalOpen() };
})();
window.__atlasNav = Object.freeze({ go: (id, x) => __b4.go(id, x), resolve: (id, x) => __b4.resolve(id, x), log: () => __b4.log(), markGame: () => __b4.markGame(), restoreGame: () => __b4.restoreGame(), modalOpen: () => __b4.modalOpen() });
/* OD5B-03: a game dialog (the weekly report and the rest) is shown above the map, and the map is locked until it is closed */
{ const om = openModal, cm = closeModal;
  openModal = function () { const r = om.apply(this, arguments); try { window.__b5map && window.__b5map.modal(); } catch (e) { /* */ } return r; };
  closeModal = function () { const r = cm.apply(this, arguments); try { window.__b5map && window.__b5map.modal(); } catch (e) { /* */ } return r; }; }
"""

# the map overlay (outside the game's code): a button opens the map in a same-origin iframe; closing removes it
OVERLAY = r"""
<script>
/* ==== Phase 5C/5D isolated bridge copy: map overlay (the map talks to window.__atlasBridge / __atlasMap / __atlasNav) ====
   B4: going from the map to a game screen HIDES the map (the iframe, its camera and selection stay alive); 「🗺 地図に戻る」 shows it again.
   「本編の画面に戻る」 hides it too and puts the game's scroll back where it was. 「地図を閉じる」 releases it (WebGL, memory).
   OD5B-03: a game dialog is drawn above the map and the map is locked (inert) until the dialog is closed. */
(() => { const tag = document.createElement('div'); tag.id = 'b5tag'; tag.textContent = '隔離コピー・Phase 5E 試作（本編の原本ではありません）';
  tag.style.cssText = 'position:fixed;left:8px;top:calc(env(safe-area-inset-top) + 4px);z-index:2147483000;background:#7a1f1f;color:#fff;font:600 11px system-ui;padding:3px 8px;border-radius:6px;pointer-events:none;opacity:.92';
  const btn = document.createElement('button'); btn.id = 'b5map'; btn.type = 'button'; btn.textContent = '🗺 地図で操作'; btn.setAttribute('aria-label', '東京の地図を開く（本編接続の試作）');
  btn.style.cssText = 'position:fixed;right:12px;bottom:calc(env(safe-area-inset-bottom) + 76px);z-index:2147483000;min-height:44px;padding:0 16px;border-radius:22px;border:0;background:#123c63;color:#fff;font:700 15px system-ui;box-shadow:0 4px 14px rgba(0,0,0,.35)';
  const css = document.createElement('style'); css.textContent = '#b5ov[hidden]{display:none!important}#b5ov.locked iframe{filter:brightness(.55)}#b5lock{position:absolute;inset:0;z-index:3;display:none;align-items:flex-start;justify-content:center;padding-top:calc(env(safe-area-inset-top) + 72px)}#b5ov.locked #b5lock{display:flex}#b5lock span{background:#102030;color:#fff;font:600 13px system-ui;padding:8px 12px;border-radius:8px}'
    + '#b5ov{display:flex;flex-direction:column}#b5top{flex:0 0 auto;padding:env(safe-area-inset-top) env(safe-area-inset-right) 0 env(safe-area-inset-left);background:#0b1622}#b5top small{display:block;color:#f6c7c7;font:600 10px system-ui;padding:3px 10px 0}@media (max-height:500px){#b5top small{display:none}}#b5frame{flex:1 1 auto;min-height:0}#b5bot{flex:0 0 auto;display:flex;align-items:center;justify-content:center;gap:8px;padding:6px calc(8px + env(safe-area-inset-right)) calc(6px + env(safe-area-inset-bottom)) calc(8px + env(safe-area-inset-left));background:#0b1622}'
    + '#b5bar{display:flex;gap:6px;overflow-x:auto;padding:4px 8px 6px;scrollbar-width:none}#b5bar button,#b5bar label{flex:0 0 auto;min-height:44px;min-width:44px;padding:0 12px;border-radius:22px;border:0;background:rgba(18,60,99,.92);color:#fff;font:600 13px system-ui;display:flex;align-items:center;gap:4px}#b5bar label{background:rgba(40,40,40,.85)}'
    + '.b4focus{outline:3px solid #f2b84b!important;outline-offset:2px}';
  let ov = null, src = null, lastFrom = null;
  const SHORT = [['pres', '本社'], ['market', '市場'], ['port', '資産'], ['bank', '銀行'], ['pe', '投資'], ['news', 'ニュース']];
  const mainKey = () => (window.__atlas ? window.__atlas.SAVE_KEY : 'b5') + '_mapmain'; /* a screen preference of this copy only (not the economy, not S.map) */
  const isMain = () => { try { return localStorage.getItem(mainKey()) === '1'; } catch (e) { return false; } };
  /* Phase 6A: one map city at a time. The map is the same document; the embedding page names the city (window.CE_CITY) before its code runs.
     Switching city replaces the iframe (WebGL and memory of the old city are released); the coordinator keeps every city's table either way. */
  const CITY_MAP = { tyo: ['tokyo', '東京'], nyc: ['newyork', 'ニューヨーク'], hkg: ['hongkong', '香港'], lon: ['london', 'ロンドン'], chi: ['chicago', 'シカゴ'], bue: ['buenosaires', 'ブエノスアイレス'], syd: ['sydney', 'シドニー'], osa: ['osaka', '大阪'], spk: ['sapporo', '札幌'], fra: ['frankfurt', 'フランクフルト'], par: ['paris', 'パリ'], sel: ['seoul', 'ソウル'], sfo: ['sanfrancisco', 'サンフランシスコ'], dxb: ['dubai', 'ドバイ'] }; let city = 'tyo';
  const withCity = (html, c) => c === 'tyo' ? html : html.replace(/<head([^>]*)>/i, (m0) => m0 + '<script>window.CE_CITY = ' + JSON.stringify(CITY_MAP[c][0]) + ';<\/script>');
  function build() { if (!src) { const b = atob(document.getElementById('b5mapsrc').textContent.trim()); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); src = new TextDecoder().decode(u); }
    ov = document.createElement('div'); ov.id = 'b5ov'; ov.style.cssText = 'position:fixed;inset:0;z-index:2147483100;background:#0b1622'; ov.dataset.city = city;
    const f = document.createElement('iframe'); f.id = 'b5frame'; f.title = CITY_MAP[city][1] + 'の地図（本編接続の試作）'; f.style.cssText = 'border:0;width:100%;display:block'; /* between the two strips: the overlay never covers the map's own controls */ f.srcdoc = withCity(src, city);
    const bar = document.createElement('div'); bar.id = 'b5bar'; bar.setAttribute('aria-label', '本編の画面へのショートカット');
    bar.innerHTML = SHORT.map(([v, l]) => '<button type="button" data-short="' + v + '">' + l + '</button>').join('') + '<label><input type="checkbox" id="b5main"' + (isMain() ? ' checked' : '') + '> 地図をメイン画面に</label>';
    bar.addEventListener('click', e => { const b = e.target.closest('[data-short]'); if (b) window.__atlasNav.go('short:' + b.dataset.short, { from: 'shortcut' }); });
    bar.querySelector('#b5main').addEventListener('change', e => { try { localStorage.setItem(mainKey(), e.target.checked ? '1' : '0'); } catch (x) { /* */ } });
    const x = document.createElement('button'); x.id = 'b5close'; x.type = 'button'; x.textContent = '本編の画面に戻る'; x.style.cssText = 'min-height:44px;padding:0 18px;border-radius:22px;border:0;background:#f2b84b;color:#1b1b1b;font:700 14px system-ui;box-shadow:0 4px 14px rgba(0,0,0,.35)';
    x.onclick = () => toGame(null);
    const q = document.createElement('button'); q.id = 'b5quit'; q.type = 'button'; q.textContent = '地図を閉じる'; q.setAttribute('aria-label', '地図を閉じてメモリを解放する'); q.style.cssText = 'min-height:44px;padding:0 12px;border-radius:22px;border:0;background:rgba(40,40,40,.85);color:#fff;font:600 12px system-ui';
    q.onclick = close;
    const lock = document.createElement('div'); lock.id = 'b5lock'; lock.innerHTML = '<span>本編のお知らせを閉じるまで、地図は操作できません</span>';
    const top = document.createElement('div'); top.id = 'b5top'; top.innerHTML = '<small>隔離コピー・Phase 5E 試作（本編の原本ではありません）</small>'; top.appendChild(bar);
    const bot = document.createElement('div'); bot.id = 'b5bot'; bot.append(x, q);
    ov.append(top, f, bot, lock); document.body.appendChild(ov); }
  function open() { if (!window.__atlasNav) return; if (!ov) { window.__atlasNav.markGame(); build(); } else if (ov.hidden) { window.__atlasNav.markGame(); ov.hidden = false; window.__b5notify(); } btn.hidden = true; btn.textContent = '🗺 地図で操作'; modal(); }
  /* B4: to a game screen, the map stays alive (camera / selection / the open panel are kept) */
  function toGame(entry) { if (!ov) return; ov.hidden = true; lastFrom = entry; btn.hidden = false; btn.textContent = '🗺 地図に戻る'; btn.setAttribute('aria-label', '地図に戻る（カメラと選択はそのまま）'); if (!entry) window.__atlasNav.restoreGame(); }
  function close() { if (!ov) return; const f = ov.querySelector('iframe'); try { f.src = 'about:blank'; } catch (e) { /* */ } ov.remove(); ov = null; btn.hidden = false; btn.textContent = '🗺 地図で操作'; btn.setAttribute('aria-label', '東京の地図を開く（本編接続の試作）'); }
  /* OD5B-03: the dialog above the map, the map locked */
  function modal() { const m = document.getElementById('modal'), on = !!(m && !m.hidden); if (m) m.style.zIndex = on && ov && !ov.hidden ? '2147483300' : ''; if (!ov) return; ov.classList.toggle('locked', on); ov.querySelector('iframe').inert = on; ov.querySelector('#b5bar').inert = on; }
  /* every way the game shows or hides its dialog (openModal/closeModal, or code that sets #modal.hidden directly) re-evaluates the lock */
  { const m = document.getElementById('modal'); if (m) new MutationObserver(() => modal()).observe(m, { attributes: true, attributeFilter: ['hidden'] }); }
  /* 5D: a game action (a tab, a trade, a week) moves the B2 generation; while the map is showing, its panel is brought up to date
     right after the action, so the next map tap carries the current state (a request from an older screen is still refused) */
  let noted = false; window.__b5notify = () => { if (noted || !ov || ov.hidden) return; noted = true; queueMicrotask(() => { noted = false; try {
    const w = ov && ov.querySelector('iframe').contentWindow, se = w && w.__b5, cur = window.__atlasBridge.cursor(), mc = se && se.cursor;
    if (se && se.refresh && !(mc && mc.epoch === cur.epoch && mc.rev === cur.rev && mc.gen === cur.gen)) se.pending = se.refresh('game-change'); } catch (e) { /* the map is still loading */ } }); };
  /* Phase 6A: the map's world view asks for another city; the overlay is rebuilt on it (same place in the page, same strips) */
  function switchCity(c) { if (!CITY_MAP[c]) return { ok: false, error: 'unknown-city' }; if (c === city && ov) return { ok: true, same: true }; city = c; const was = !!ov && !ov.hidden;
    if (ov) { const f = ov.querySelector('iframe'); try { f.src = 'about:blank'; } catch (e) { /* */ } ov.remove(); ov = null; } if (was) { build(); btn.hidden = true; modal(); } return { ok: true, city }; }
  btn.onclick = open; window.__b5map = { open, close, toGame, modal, switchCity, get city() { return city; }, get frame() { return ov && ov.querySelector('iframe'); }, get visible() { return !!(ov && !ov.hidden); }, get alive() { return !!ov; }, get lastFrom() { return lastFrom; }, isMain };
  const go = () => { document.head.appendChild(css); document.body.append(tag, btn); if (isMain()) setTimeout(open, 0); /* the map as the main screen: opened after the game's own start */ };
  if (document.body) go(); else document.addEventListener('DOMContentLoaded', go); })();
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

EXTRA_CITIES = [('nyc', 'newyork'), ('hkg', 'hongkong'), ('lon', 'london'), ('chi', 'chicago'), ('bue', 'buenosaires'), ('syd', 'sydney'), ('osa', 'osaka'), ('spk', 'sapporo'), ('fra', 'frankfurt'), ('par', 'paris'), ('sel', 'seoul'), ('sfo', 'sanfrancisco'), ('dxb', 'dubai')]  # Phase 6A/6B/6C/7: rev85 city id -> map city id (registry; Tokyo is the primary city)

def build(game, mapf, out, cands=None):
    raw = open(game, 'rb').read(); sha = hashlib.sha256(raw).hexdigest()
    if sha not in KNOWN: sys.exit('refusing: %s is not a known rev85 file (sha256 %s)' % (game, sha))
    s = raw.decode('utf-8'); applied = []
    cands = cands or os.path.join(ROOT, 'fixtures/map/tokyo-candidates.json'); cj = json.load(open(cands, encoding='utf-8'))
    assert cj.get('layoutVersion') and len(cj.get('candidates') or []) > 0, 'bad candidates file'
    ro = open(os.path.join(ROOT, 'src/econ-rev85-readonly.js'), encoding='utf-8').read()
    extra = []  # Phase 6A: the other map cities (explicit list; the file name is the map city id)
    for gcity, mcity in EXTRA_CITIES:
        f = os.path.join(ROOT, 'fixtures/map/%s-candidates.json' % mcity); xj = json.load(open(f, encoding='utf-8'))
        assert xj.get('layoutVersion') and len(xj.get('candidates') or []) > 0, 'bad candidates file ' + f
        extra.append({'city': gcity, 'mapCity': mcity, 'layoutVersion': xj['layoutVersion'], 'candidates': xj['candidates'], '_file': f})
    for why, old, new in PATCHES:
        new = new.replace('__CANDIDATES_JSON__', json.dumps({'layoutVersion': cj['layoutVersion'], 'candidates': cj['candidates']}, ensure_ascii=False, separators=(',', ':')))
        new = new.replace('__EXTRA_CITIES_JSON__', json.dumps([{k: v for k, v in x.items() if k != '_file'} for x in extra], ensure_ascii=False, separators=(',', ':')))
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
    man = {'game': KNOWN[sha], 'gameSha256': sha, 'candidates': os.path.relpath(cands, ROOT), 'candidatesLayout': cj['layoutVersion'], 'candidatesSha256': hashlib.sha256(open(cands, 'rb').read()).hexdigest(), 'map': os.path.relpath(mapf, ROOT), 'mapSha256': msha, 'extraCities': [{'city': x['city'], 'mapCity': x['mapCity'], 'layout': x['layoutVersion'], 'candidates': os.path.relpath(x['_file'], ROOT), 'candidatesSha256': hashlib.sha256(open(x['_file'], 'rb').read()).hexdigest()} for x in extra], 'out': os.path.relpath(out, ROOT), 'outSha256': hashlib.sha256(s.encode()).hexdigest(), 'bytes': len(s.encode()), 'patches': applied}
    json.dump(man, open(out + '.manifest.json', 'w'), ensure_ascii=False, indent=1)
    print(out, len(s.encode()), 'bytes;', len(applied), 'patches; game', sha[:8])

if __name__ == '__main__':
    a = sys.argv[1:]
    if not a: sys.exit(__doc__)
    build(a[0], a[1] if len(a) > 1 else os.path.join(ROOT, 'dist/tokyo-city.html'), a[2] if len(a) > 2 else os.path.join(ROOT, 'dist/atlas-rev85-bridge.html'), a[3] if len(a) > 3 else None)

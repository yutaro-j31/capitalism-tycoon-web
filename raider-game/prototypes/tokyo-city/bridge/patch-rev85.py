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
const __b2 = (() => { const MAX = 4000, log = [], ctx = []; let rev = 0, epoch = 0, lastS = null, op = 0, toasts = null, dropped = 0;
  const live = () => { try { return ui.sim ? undefined : S; } catch (e) { return undefined; } }; /* undefined: a preview/trial copy is running (ui.sim) */
  const sync = () => { const s = live(); if (s === undefined) return false; if (s !== lastS) { lastS = s; epoch++; } return !!s; };
  return Object.freeze({
    hk(type, d) { try { if (!sync()) return; const e = Object.assign({ rev: ++rev, epoch, week: lastS.week, type, ctx: ctx.length ? ctx[ctx.length - 1] : 'other', op: ctx.length ? op : 0 }, d);
      log.push(e); if (log.length > MAX) { dropped += log.length - MAX; log.splice(0, log.length - MAX); } } catch (e) { /* observing must never break the game */ } },
    within(c, fn) { if (!ctx.length) op++; ctx.push(c); try { return fn(); } finally { ctx.pop(); } },
    depth: () => ctx.length,
    cursor() { sync(); return { epoch, rev }; },
    since(ep, r) { sync(); if (ep !== epoch) return { ok: false, gap: 'epoch', epoch, rev };
      const L = log.filter(e => e.epoch === epoch), first = L.length ? L[0].rev : rev + 1;
      if (r < first - 1 && L.length && (dropped > 0)) return { ok: false, gap: 'truncated', epoch, rev, oldest: first };
      return { ok: true, epoch, rev, events: L.filter(e => e.rev > r).map(e => Object.assign({}, e)) }; },
    stats: () => ({ size: log.length, max: MAX, dropped, epoch, rev }),
    toastOn() { toasts = []; }, toastOff() { const t = toasts || []; toasts = null; return t; },
    toast(msg, bad) { if (toasts) toasts.push({ msg: String(msg), bad: !!bad }); },
  }); })();
"""

# B1 bridge: placed right before boot() inside the IIFE, so it reaches act() and the game's read-only helpers.
B1 = r"""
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
      if (hows.length) acts.push(['devplan', { id: p.id, f: 'how', v: pl.how }]); if (+pl.f !== 0.9) acts.push(['devplan', { id: p.id, f: 'f', v: +pl.f }]);
      acts.push(['devstart', { id: p.id }]); return { acts, check: ev => ev.some(e => e.type === 'started' && e.devId === p.id) }; },
    devMerge(r) { const a = findP(r.devId), b = findP(r.otherId); if (!a || !b) return { error: '対象の用地がありません', code: 'project-gone' }; const why = actorWhy(a.own); if (why) return { error: why, code: 'actor' };
      return { acts: [['devmerge', { id: a.id, v: b.id }]], check: ev => ev.some(e => e.type === 'merged' && e.devId === a.id && e.absorbedId === b.id) }; },
    propSell(r) { const q = (S.props || []).find(x => x.id === r.propId); if (!q) return { error: '対象の物件がありません', code: 'prop-gone' };
      if (q.own !== 'P') return { error: '本社が持つ物件だけ売却できます（本編の売却ボタンと同じ）', code: 'actor' };
      return { acts: [['psell', { id: q.id }]], check: ev => ev.some(e => e.type === 'prop-sold' && e.propId === q.id) }; },
    step(r) { if (r.expectWeek !== S.week) return { error: `週がずれています（いま第${S.week}週）`, code: 'week-mismatch', retryable: true };
      const w0 = S.week; return { acts: [['step', {}]], check: () => S.week === w0 + 1 }; },
  };
  function remember(id, res) { done.set(id, res); if (done.size > 500) done.delete(done.keys().next().value); return res; }
  function request(r) {
    if (!r || typeof r.reqId !== 'string' || !r.reqId) return { ok: false, error: 'bad-request', code: 'bad-request' };
    if (done.has(r.reqId)) return Object.assign({}, done.get(r.reqId), { duplicate: true }); /* a second tap with the same request is never run twice */
    if (busy || __b2.depth() > 0 || ui.sim) return { ok: false, reqId: r.reqId, error: '処理中です', code: 'busy', retryable: true };
    if (!S) return { ok: false, reqId: r.reqId, error: 'ゲームがありません', code: 'no-game' };
    const cur = __b2.cursor();
    if (!r.expect || r.expect.epoch !== cur.epoch || r.expect.rev !== cur.rev) return { ok: false, reqId: r.reqId, error: '表示が古くなっています（最新の状態に更新してください）', code: 'stale-revision', retryable: true, cursor: cur };
    if (modalOpen()) return { ok: false, reqId: r.reqId, error: '本編の画面でダイアログが開いています', code: 'modal-open', retryable: true };
    const mk = PLAN[r.kind]; if (!mk) return { ok: false, reqId: r.reqId, error: 'この操作は接続していません', code: 'unknown-kind' };
    let plan; try { plan = mk(r); } catch (e) { plan = { error: 'bad-request', code: 'bad-request' }; }
    if (plan.error) { const res = { ok: false, reqId: r.reqId, kind: r.kind, error: plan.error, code: plan.code, events: [], cursor: cur, ran: false }; return plan.retryable ? res : remember(r.reqId, res); }
    busy = true; __b2.toastOn(); let thrown = null;
    try { for (const [a, ds] of plan.acts) act(a, el(ds)); } catch (e) { thrown = String(e && e.message || e); } finally { busy = false; }
    const toasts = __b2.toastOff(), got = __b2.since(cur.epoch, cur.rev), events = got.ok ? got.events : [];
    const ok = !thrown && !!plan.check(events);
    return remember(r.reqId, { ok, reqId: r.reqId, kind: r.kind, error: ok ? null : thrown || (toasts.filter(t => t.bad).map(t => t.msg).pop()) || '本編で変化がありませんでした', code: ok ? null : thrown ? 'exception' : 'refused',
      toasts, events, cursor: __b2.cursor(), ran: true, acts: plan.acts.map(x => x[0]) }); }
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
  return Object.freeze({ VERSION, request, snapshot, preview, actors, actorWhy, cursor: () => __b2.cursor(), events: (ep, r) => __b2.since(ep, r), logStats: () => __b2.stats(),
    info: () => ({ version: VERSION, isolatedCopy: true, saveKey: SAVE_KEY, week: S ? S.week : null, cursor: __b2.cursor() }), uiState: () => ({ tab: ui.tab, hqTab: ui.hqTab, modal: modalOpen() }) });
})();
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
     "const SAVE_KEY = (DEMO_BUILD ? 'atlas_capital_demo_v1' : CS_HELD ? 'atlas_capital_save_v1_trial' : 'atlas_capital_save_v1') + '__phase5b_bridge_copy';"),
    ('B2 runtime at the top of the game code', "'use strict';\n(() => {\n", "'use strict';\n(() => {\n" + B2),
    ('context: an action (every button goes through act)',
     "function act(a, el){ if (DEMO && demoBlocked(a, el))",
     "function act(a, el){ return __b2.within('act:' + a, () => act_(a, el)); }\nfunction act_(a, el){ if (DEMO && demoBlocked(a, el))"),
    ('context: the week',
     "function step(){\n  if (DEMO && (S.demoEnd",
     "function step(){ return __b2.within('step', step_); }\nfunction step_(){\n  if (DEMO && (S.demoEnd"),
    ('context: replenishment while the development screen is drawn (rev85 calls sitesEnsure on render)',
     "function devBox(k, can){ sitesEnsure();", "function devBox(k, can){ __b2.within('render', sitesEnsure);"),
    ('context: the purge run when the game is saved', "function stamp(){ devPurge();", "function stamp(){ __b2.within('save', devPurge);"),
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

def build(game, mapf, out):
    raw = open(game, 'rb').read(); sha = hashlib.sha256(raw).hexdigest()
    if sha not in KNOWN: sys.exit('refusing: %s is not a known rev85 file (sha256 %s)' % (game, sha))
    s = raw.decode('utf-8'); applied = []
    for why, old, new in PATCHES:
        n = s.count(old)
        if n != 1: sys.exit('patch did not match exactly once (%d): %s' % (n, why))
        s = s.replace(old, new); applied.append(why)
    m = open(mapf, 'rb').read(); msha = hashlib.sha256(m).hexdigest()
    tail = '<script type="text/plain" id="b5mapsrc">' + base64.b64encode(m).decode() + '</script>\n' + OVERLAY
    assert s.count('</body>') >= 1; i = s.rfind('</body>'); s = s[:i] + tail + s[i:]
    head = '<!-- Phase 5B ISOLATED BRIDGE COPY of rev85 (%s, sha256 %s). Map: sha256 %s. Built by bridge/patch-rev85.py; %d patches. Not the original game. -->\n' % (KNOWN[sha], sha, msha, len(applied))
    s = head + s
    open(out, 'w', encoding='utf-8').write(s)
    man = {'game': KNOWN[sha], 'gameSha256': sha, 'map': os.path.relpath(mapf, ROOT), 'mapSha256': msha, 'out': os.path.relpath(out, ROOT), 'outSha256': hashlib.sha256(s.encode()).hexdigest(), 'bytes': len(s.encode()), 'patches': applied}
    json.dump(man, open(out + '.manifest.json', 'w'), ensure_ascii=False, indent=1)
    print(out, len(s.encode()), 'bytes;', len(applied), 'patches; game', sha[:8])

if __name__ == '__main__':
    a = sys.argv[1:]
    if not a: sys.exit(__doc__)
    build(a[0], a[1] if len(a) > 1 else os.path.join(ROOT, 'dist/tokyo-city.html'), a[2] if len(a) > 2 else os.path.join(ROOT, 'dist/atlas-rev85-bridge.html'))

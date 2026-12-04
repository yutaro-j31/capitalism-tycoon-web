#!/usr/bin/env node
/* Phase 5D — B4 (the map opens the game's OWN screens) gate G401–G413, on the ISOLATED game copy only.
   node tests/qa5d.js [all|g401|...|g413]
   env: GAME (bridge copy, default dist/atlas-rev85-bridge.html), OUT (default shots/v5d)
   Every map step is a real tap inside the map iframe (facility -> panel button) or on the overlay; every "normal UI" step is a real
   tap on the game's own buttons. Viewports are headless Chromium emulation (合成), never an iPhone / iPad measurement (実機). */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.resolve(process.env.OUT || path.join(ROOT, 'shots/v5d')); fs.mkdirSync(OUT, { recursive: true });
process.env.GAME = process.env.GAME || path.join(ROOT, 'dist/atlas-rev85-bridge.html');
const GAME = path.resolve(process.env.GAME);
const { openGame, openMap, PAGE_LIB } = require('./qa5b.js');
const SECTION = process.argv[2] || 'all', W = ms => new Promise(r => setTimeout(r, ms));
const results = [], extra = {}, repFile = path.join(OUT, 'qa5d-report' + (SECTION === 'all' ? '' : '-' + SECTION) + '.json');
function sha(f) { try { return crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'); } catch (e) { return null; } }
const T = (id, name, status, detail) => { results.push({ id, name, status, detail }); fs.writeFileSync(repFile, JSON.stringify({ section: SECTION, when: new Date().toISOString(), game: path.basename(GAME), gameSha: sha(GAME), results, extra }, null, 1)); console.log(id, status, name, '—', JSON.stringify(detail).slice(0, 700)); };
const ok = (id, name, cond, detail) => T(id, name, cond ? '成功' : '失敗', detail);
const on = s => SECTION === 'all' || SECTION === s;

const H = p => p.evaluate(() => window.__qa.hash());
const ui = (p, o) => p.evaluate(o => window.__qa.ui(o), o);
const screen = p => p.evaluate(() => { const A = window.__atlas, u = A.ui || {}, pb = document.getElementById('pbody'), t = pb ? pb.textContent.replace(/\s+/g, ' ').replace(/\d{1,3}(,\d{3})*(\.\d+)?/g, '#') : '';
  let h = 0; for (let i = 0; i < t.length; i++) h = (Math.imul(h, 31) + t.charCodeAt(i)) | 0; return { tab: u.tab, hqTab: u.hqTab, sel: u.sel, ctab: u.ctab, devCity: u.devCity, textHash: h, textLen: t.length }; });
/* a real tap on a facility in the map, then on its panel button */
async function mapTap(p, f, fac, fn) {
  await f.evaluate(id => window.CityMap.focus(id), fac); await W(700);
  const b = await f.$('#panel [data-fn="' + fn + '"]'); if (!b) return { ok: false, error: 'no-button:' + fac + ':' + fn };
  /* Harness note: Playwright's synthetic pointer click hangs here (the handler finishes in ~100ms, but the handler hides the
     iframe and Playwright keeps waiting on that frame). So we check hit-testing on our own (the button's centre must hit the
     button and lie inside the viewport) and then run the button's real click handler in the frame. The game route is the
     same; only the delivery of the input event is synthetic. Real finger taps are in NOT-VERIFIED.txt. */
  const hit = await f.evaluate(fn => { const b = document.querySelector('#panel [data-fn="' + fn + '"]'), y0 = b.getBoundingClientRect().y;
    b.scrollIntoView({ block: 'nearest' }); /* what a user does on a short screen: scroll the facility sheet (#panel scrolls) */ const r = b.getBoundingClientRect(), scrolled = Math.round(y0 - r.y), x = r.x + r.width / 2, y = r.y + r.height / 2;
    const t = document.elementFromPoint(x, y); return { inView: x >= 0 && y >= 0 && x <= innerWidth && y <= innerHeight, hits: !!t && b.contains(t), w: r.width, h: r.height, scrolled }; }, fn);
  if (!hit.inView || !hit.hits) return { ok: false, error: 'not-tappable:' + fac + ':' + fn, hit };
  await f.evaluate(fn => document.querySelector('#panel [data-fn="' + fn + '"]').click(), fn); await W(400); const r = await f.evaluate(() => window.__nav.lastGame || null); return Object.assign({ ok: !!(r && r.ok) }, r || {}, { hit, mapVisible: await p.evaluate(() => window.__b5map.visible) }); }
async function backToMap(p) { if (await p.evaluate(() => window.__b5map.visible)) return false; /* the tap never left the map */ await p.click('#b5map', { timeout: 10000 }); await W(300); return p.evaluate(() => window.__b5map.visible); }
const cam = f => f.evaluate(async () => { const c = window.__city; for (let i = 0; i < 40 && c.tw; i++) await new Promise(r => setTimeout(r, 50)); const r = c.sel, pn = document.getElementById('panel');
  return JSON.stringify({ cam: Object.fromEntries(Object.entries(c.camS).map(([k, v]) => [k, Math.round(v * 1000) / 1000])), sel: r ? (r.fac ? r.fac.id : r.id) : null, panel: pn ? !pn.hidden && pn.className : null }); });
/* the normal-UI path: the game's own buttons */
async function normal(p, route) { return p.evaluate(r => { const Q = window.__qa, c = s => Q.click(s);
  for (const [a, ds] of r) { const sel = a === 'sel' ? '[data-act="sel"][data-id="' + ds.id + '"]' : '[data-act="' + a + '"][data-v="' + ds.v + '"]'; const x = c(sel); if (!x.ok) return x; } return { ok: true }; }, route); }

/* the route table under test: map facility / function -> what a player taps in the game for the same screen */
const ROUTES = [
  { fac: 'hq', fn: 'hq.grp', normal: [['tab', { v: 'pres' }], ['hqtab', { v: 'grp' }]], expect: { tab: 'pres', hqTab: 'grp' } },
  { fac: 'hq', fn: 'hq.acc', normal: [['tab', { v: 'pres' }], ['hqtab', { v: 'acc' }]], expect: { tab: 'pres', hqTab: 'acc' } },
  { fac: 'hq', fn: 'hq.hr', normal: [['tab', { v: 'pres' }], ['hqtab', { v: 'hr' }]], expect: { tab: 'pres', hqTab: 'hr' } },
  { fac: 'hq', fn: 'hq.board', normal: [['tab', { v: 'pres' }], ['hqtab', { v: 'board' }]], expect: { tab: 'pres', hqTab: 'board' } },
  { fac: 'hq', fn: 'hq.inv', normal: [['tab', { v: 'pres' }], ['hqtab', { v: 'inv' }]], expect: { tab: 'pres', hqTab: 'inv' } },
  { fac: 'hq', fn: 'hq.subs', normal: [['tab', { v: 'port' }]], expect: { tab: 'port' } },
  { fac: 'exchange', fn: 'ex.list', normal: [['tab', { v: 'market' }]], expect: { tab: 'market', sel: null } },
  { fac: 'exchange', fn: 'ex.port', normal: [['tab', { v: 'port' }]], expect: { tab: 'port' } },
  { fac: 'bank', fn: 'bank.loan', normal: [['tab', { v: 'bank' }]], expect: { tab: 'bank' } },
  { fac: 'pe', fn: 'pe.funds', normal: [['tab', { v: 'pe' }]], expect: { tab: 'pe' } },
  { fac: 'news', fn: 'news.list', normal: [['tab', { v: 'news' }]], expect: { tab: 'news' } },
  { fac: 'home', fn: 'home.pres', normal: [['tab', { v: 'pres' }], ['hqtab', { v: 'me' }]], expect: { tab: 'pres', hqTab: 'me' } },
];
async function setupCo(p, cash) { await p.evaluate(c => window.__qa.setup(12345, c), cash || 500); await p.evaluate(() => { const S = window.__atlas.S; S.stage = Math.max(S.stage || 1, 3); }); }

/* ============ G401 / G409 / G407: every route opens the game's real screen, the same one the normal taps open, with the same economy ============ */
async function g401(browser) {
  const rows = [];
  for (const r of ROUTES) {
    const a = await openGame(browser), b = await openGame(browser);
    for (const x of [a, b]) { await setupCo(x.p); await ui(x.p, { op: 'buy', site: 'Ltyo0', dd: true }); }
    const { f } = await openMap(a.p); const t = await mapTap(a.p, f, r.fac, r.fn), sa = await screen(a.p), ha = await H(a.p);
    const n = await normal(b.p, r.normal), sb = await screen(b.p), hb = await H(b.p);
    const exp = Object.entries(r.expect).every(([k, v]) => sa[k] === v);
    rows.push({ fn: r.fn, opened: t.ok, used: t.used, label: t.label, unavailable: t.unavailable, mapHidden: t.mapVisible === false, expect: exp, normalOk: n.ok, sameScreen: n.ok && sa.textHash === sb.textHash && sa.tab === sb.tab && sa.hqTab === sb.hqTab, sameEconomy: ha === hb, screen: sa });
    if (r.fn === 'hq.grp' || r.fn === 'bank.loan') await a.p.screenshot({ path: path.join(OUT, 'g401-' + r.fn.replace('.', '-') + '.png') });
    await a.ctx.close(); await b.ctx.close();
  }
  extra.g401 = rows;
  ok('G401', '地図の施設 → 本編の既存画面（本社 5 種・子会社・市場・資産・銀行・投資・ニュース・社長）：地図の実タップで本編の画面が開き、地図は隠れる（失敗は 0 件）', rows.every(r => r.opened && r.expect && r.mapHidden), rows.map(r => [r.fn, r.opened, r.label]));
  ok('G409', '地図から開いた画面は、本編のボタンを実際にタップして開いた画面と同じ（ui の状態・画面の文字の内容）', rows.every(r => r.sameScreen), rows.map(r => [r.fn, r.sameScreen]));
  ok('G407', '画面を開くことによる経済の変化（act の後処理・セーブ）が、通常 UI のタップと完全に同じ（経済ハッシュ一致）', rows.every(r => r.sameEconomy), rows.map(r => [r.fn, r.sameEconomy]));
}

/* ============ G402: locks are the game's own; the map shows the reason and opens a fallback ============ */
async function g402(browser) {
  const out = {};
  /* an individual (before founding): no head office, no bank yet */
  { const g = await openGame(browser), p = g.p; await p.evaluate(() => { window.__atlas.newGame(4242, 'normal', '', '', 'trader', false); window.__qa.cm(); });
    const r1 = await p.evaluate(() => window.__atlasNav.go('hq.acc', {}));
    const tabs = await p.evaluate(() => [...document.querySelectorAll('#tabs [data-act="tab"]')].map(b => b.dataset.v)); /* after a game render (the tab bar is redrawn by render) */
    const r2 = await p.evaluate(() => window.__atlasNav.go('bank.loan', {})), r3 = await p.evaluate(() => window.__atlasNav.go('land.game', { siteId: 'Ltyo0' })), r4 = await p.evaluate(() => window.__atlasNav.go('pe.funds', {}));
    out.individual = { tabs, hq: [r1.ok, r1.used, r1.unavailable], bank: [r2.ok, r2.used, r2.unavailable, tabs.includes('bank')], land: [r3.ok, r3.used, r3.unavailable], pe: [r4.ok, r4.used, r4.unavailable, tabs.includes('pe')] };
    await g.ctx.close(); }
  /* a company: another company's management tab without control; a mock facility with no rev85 company */
  { const g = await openGame(browser), p = g.p; await setupCo(p);
    const r5 = await p.evaluate(() => window.__atlasNav.go('co.manage', { company: 'C53' })), r6 = await p.evaluate(() => window.__atlasNav.go('co.detail', {})), r7 = await p.evaluate(() => window.__atlasNav.go('fac.ops', {}));
    const { f } = await openMap(p); const t = await mapTap(p, f, 'rival1', 'co.detail'); const toast = await p.evaluate(() => (document.getElementById('toasts') || {}).textContent || '');
    out.company = { manage: [r5.ok, r5.used, r5.unavailable], mockCo: [r6.ok, r6.used, r6.unavailable], factory: [r7.ok, r7.used, r7.unavailable], mapRival: [t.ok, t.used, t.unavailable], toastShown: /代わりに|開けません/.test(toast) };
    await p.screenshot({ path: path.join(OUT, 'g402-fallback-reason.png') }); await g.ctx.close(); }
  extra.g402 = out; const i = out.individual, c = out.company;
  ok('G402', '権限・ロック：本編のタブ表示条件そのもの（個人の段階の本社・銀行・投資、経営権のない会社の経営タブ、地図だけの架空施設）で開けないものは理由を出して代わりの画面へ。ロックを迂回して開いたものは 0 件',
    !!i.hq[2] && i.hq[1] === 'home.pres' && !i.tabs.includes('bank') && !!i.bank[2] && !!i.land[2] && !!i.pe[2] && !!c.manage[2] && c.manage[1] === 'co.detail' && !!c.mockCo[2] && !!c.factory[2] && !!c.mapRival[2] && c.toastShown, out);
}

/* ============ G403 / G412: back keeps the map's camera and selection and the game's scroll; 20+ round trips ============ */
async function g403(browser) {
  const g = await openGame(browser), p = g.p; await setupCo(p); await ui(p, { op: 'buy', site: 'Ltyo0', dd: true });
  const bodyY = () => p.evaluate(() => document.body.scrollTop); /* the game scrolls <body> (html = viewport height) */
  await p.evaluate(() => { window.__qa.both({ op: 'tab', v: 'market' }); document.body.scrollTop = 600; });
  const gameScroll = await bodyY(), s0 = await screen(p);
  const { f } = await openMap(p); await f.evaluate(() => window.CityMap.focus('exchange')); await W(900); const c0 = await cam(f);
  /* (a) map -> the game's screen -> 「地図に戻る」: the map is the same live iframe, camera and selection unchanged */
  await f.click('#panel [data-fn="ex.list"]'); await W(400); const t = await f.evaluate(() => window.__nav.lastGame || {}); const back = await backToMap(p); const c1 = await cam(f);
  /* (b) 「本編の画面に戻る」 with no destination: the game's screen and its scroll are where they were when the map was opened */
  await p.evaluate(() => { document.body.scrollTop = 0; }); /* the map covers the page; a stray scroll underneath must not leak */
  await p.click('#b5close'); await W(200); const s1 = await screen(p), sc1 = await bodyY();
  ok('G403', '戻る：地図から本編へ行って「地図に戻る」でカメラと選択がそのまま（iframe は生きたまま）、「本編の画面に戻る」で本編の画面とスクロール位置が地図を開いた時のまま', t.ok && back && c0 === c1 && gameScroll > 0 && sc1 === gameScroll && s1.tab === s0.tab,
    { opened: t.ok, mapBack: back, cameraSame: c0 === c1, camera: c0, gameScroll: [gameScroll, sc1], screen: [s0.tab, s1.tab] });
  await g.ctx.close();
  /* G412: 24 round trips over 8 routes. The SAME 24 screen opens are done with the game's own buttons on a second copy; the economy must match
     (the game's renderers lazily create a few records on first draw, e.g. player.ownHist on the HQ screen and econ.ic on the market screen,
     so "no change at all" is not the game's behaviour; the requirement is that the map adds nothing of its own). */
  const seq = [['hq', 'hq.grp'], ['exchange', 'ex.list'], ['bank', 'bank.loan'], ['news', 'news.list'], ['hq', 'hq.acc'], ['home', 'home.pres'], ['exchange', 'ex.port'], ['pe', 'pe.funds']];
  const a = await openGame(browser), bN = await openGame(browser); for (const x of [a, bN]) await setupCo(x.p);
  const fa = (await openMap(a.p)).f, ha0 = await H(a.p), hb0 = await H(bN.p), rt = [], byFn = Object.fromEntries(ROUTES.map(r => [r.fn, r.normal]));
  for (let i = 0; i < 24; i++) { const [fac, fn] = seq[i % seq.length]; const x = await mapTap(a.p, fa, fac, fn); const y = await backToMap(a.p); const n = await normal(bN.p, byFn[fn]); rt.push(!!(x.ok && y && n.ok)); }
  const frames = await a.p.evaluate(() => document.querySelectorAll('#b5frame').length), ovs = await a.p.evaluate(() => document.querySelectorAll('#b5ov').length), ha1 = await H(a.p), hb1 = await H(bN.p);
  extra.g412 = { trips: rt.length, ok: rt.filter(Boolean).length, frames, overlays: ovs, errors: a.errs, startSame: ha0 === hb0, endSame: ha1 === hb1, gameRenderInit: ha0 !== ha1 };
  ok('G412', '往復 24 回（8 経路 × 3）：すべて開いて戻れる、iframe とオーバーレイは常に 1 つ、エラーなし、経済は同じ 24 回を本編のボタンで開いた場合と一致（地図が足すものはない）', rt.every(Boolean) && frames === 1 && ovs === 1 && !a.errs.length && ha0 === hb0 && ha1 === hb1, extra.g412);
  await a.ctx.close(); await bN.ctx.close();
}

/* ============ G404 / G405: unplaced entities and cities without a map are still reachable in the game's own lists ============ */
async function g404(browser) {
  const g = await openGame(browser), p = g.p; await setupCo(p); const { f } = await openMap(p);
  /* the map's development list -> an unplaced site of another city -> 「本編で開く」 */
  const pid = await f.evaluate(() => (window.CityMap.getSiteParcels()[0] || {}).parcelId); await f.evaluate(id => window.CityMap.focus(id), pid); await W(700);
  await f.click('#panel [data-fn="land.dev"]'); await W(600);
  const key = await f.evaluate(() => { const b = document.querySelector('#fs [data-a="gameopen"]'); return b ? b.dataset.v : null; });
  let r = null; if (key) { await f.click('#fs [data-a="gameopen"][data-v="' + key + '"]'); await W(400); r = await f.evaluate(() => window.__nav.lastGame); }
  const st = await screen(p); await p.screenshot({ path: path.join(OUT, 'g404-unplaced-in-game.png') });
  ok('G404', '地図に置けないもの（他都市・候補なし）も、地図の一覧の「本編で開く」から本編の開発画面（その都市）で開け、行が強調される', !!(r && r.ok && r.focused && st.devCity && st.devCity !== 'tyo'), { key, route: r && { used: r.used, label: r.label, focused: r.focused }, devCity: st.devCity });
  /* G405: a city without a map: the station (都市間移動) opens the game's city list; the map's own world screen says 未制作 */
  await p.click('#b5map'); await W(300); const listKept = await f.evaluate(() => !!(window.__nav.fs && !document.getElementById('fs').hidden)); /* back on the map, the list the player came from is still open */
  await f.click('#fs-close'); await W(400); const t = await mapTap(p, f, 'station', 'st.world'); const st2 = await screen(p);
  await p.click('#b5map'); await W(300); const world = await f.evaluate(async () => { document.querySelector('#world') && document.querySelector('#world').click(); await new Promise(r => setTimeout(r, 500)); const c = document.querySelector('#worldmap [data-city]:not([data-city="tyo"])'); return c ? c.textContent.slice(0, 40) + ' | ' + (c.getAttribute('aria-label') || '') : null; });
  ok('G405', '地図のない都市：東京駅「都市間移動」は本編の市場（都市の一覧）を開く。地図側の世界地図では未制作の都市として表示（経済には触れない）', t.ok && st2.tab === 'market' && !!world, { listKeptOnReturn: listKept, route: [t.ok, t.label], screen: st2, worldCity: world });
  await g.ctx.close();
}

/* ============ G406 / G411: portrait, one hand, safe area; viewports (synthetic) ============ */
async function g411(browser) {
  const VPS = [['iPhone 390x844', 390, 844, true], ['iPhone SE 375x667', 375, 667, true], ['iPad 820x1180', 820, 1180, true], ['PC 1280x800', 1280, 800, false], ['landscape 844x390', 844, 390, true]], rows = [];
  for (const [name, w, h, touch] of VPS) {
    const g = await openGame(browser, { viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch && w < 900 }), p = g.p; await setupCo(p); const { f } = await openMap(p); await W(800);
    const m = await p.evaluate(() => { const vw = innerWidth, vh = innerHeight, els = [...document.querySelectorAll('#b5bar button, #b5bar label, #b5close, #b5quit')].map(e => { const r = e.getBoundingClientRect(); return { id: e.id || e.dataset.short || e.tagName, w: Math.round(r.width), h: Math.round(r.height), inX: r.left >= -1 && r.right <= vw + 1 || e.closest('#b5bar'), inY: r.top >= 0 && r.bottom <= vh }; });
      return { vw, vh, small: els.filter(e => e.h < 44 || e.w < 44).map(e => e.id), out: els.filter(e => !e.inX || !e.inY).map(e => e.id), hScroll: document.documentElement.scrollWidth > vw + 1, safeArea: [...document.styleSheets].some(sh => { try { return [...sh.cssRules].some(r => /#b5bot/.test(r.selectorText || '') && /safe-area-inset-bottom/.test(r.cssText)) && [...sh.cssRules].some(r => /#b5top/.test(r.selectorText || '') && /safe-area-inset-top/.test(r.cssText)); } catch (e) { return false; } }),
        /* the overlay's own strips never cover the map: the iframe lies strictly between them */ overlap: (() => { const fr = document.getElementById('b5frame').getBoundingClientRect(), t = document.getElementById('b5top').getBoundingClientRect(), bt = document.getElementById('b5bot').getBoundingClientRect(); return fr.top < t.bottom - 0.5 || fr.bottom > bt.top + 0.5; })(), frameH: Math.round(document.getElementById('b5frame').getBoundingClientRect().height) }; });
    await p.screenshot({ path: path.join(OUT, 'g411-' + name.split(' ')[0] + '-' + w + 'x' + h + '.png') });
    const t = await mapTap(p, f, 'hq', 'hq.acc'), back = await backToMap(p);
    rows.push(Object.assign({ name, kind: '合成（ヘッドレス Chromium のエミュレーション）', route: t.ok, routeErr: t.ok ? undefined : (t.error || t.code), hit: t.hit, back }, m)); await g.ctx.close();
  }
  extra.g411 = rows;
  ok('G406', '縦画面・片手・セーフエリア（合成）：390×844 と 375×667 で地図の操作ボタンはすべて 44px 以上・画面内（下端の 2 つは片手の届く下側の帯、上下の帯はセーフエリア env() 込み、帯は地図の操作部に重ならない）、横スクロールなし', rows.slice(0, 2).every(r => !r.small.length && !r.out.length && !r.hScroll && r.safeArea && !r.overlap), rows.slice(0, 2));
  ok('G411', '画面サイズ 5 種（iPhone 390×844・SE 375×667・iPad 820×1180・PC 1280×800・横向き 844×390、すべて合成。実機ではない）で、地図 → 本編 → 地図 が動き、ボタンは 44px 以上で画面内', rows.every(r => r.route && r.back && !r.small.length && !r.out.length && !r.hScroll && !r.overlap), rows);
}

/* ============ G408: a game dialog is shown above the map and the map is locked until it is closed ============ */
async function g408(browser) {
  const g = await openGame(browser), p = g.p; await setupCo(p); const { f } = await openMap(p);
  await f.evaluate(() => document.querySelector('#next') && document.querySelector('#next').click()); await W(700); /* the map's 「次の週」 = the game's step; the game decides whether its weekly report shows */
  let st = await p.evaluate(() => ({ modal: !document.getElementById('modal').hidden }));
  let how = 'weekly report (the game\'s own wantReport)';
  if (!st.modal) { await p.evaluate(() => { const b = document.createElement('button'); b.dataset.act = 'help'; document.body.appendChild(b); b.click(); b.remove(); }); how = 'help dialog (HARNESS: the game\'s own act("help"), because no weekly report was due)'; await W(300); }
  const s = await p.evaluate(() => { const m = document.getElementById('modal'), ov = document.getElementById('b5ov'), fr = document.getElementById('b5frame'), r = m.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + Math.min(r.height / 2, 60), top = document.elementFromPoint(x, y);
    return { modal: !m.hidden, modalOnTop: !!(top && m.contains(top)), z: [getComputedStyle(m).zIndex, getComputedStyle(ov).zIndex], locked: ov.classList.contains('locked'), inert: fr.inert }; });
  await p.screenshot({ path: path.join(OUT, 'g408-modal-over-map.png') });
  const refused = await f.evaluate(() => { const r = window.__bridge.request({ kind: 'nextWeek', expectWeek: window.__b5.s.week }); return r.ok ? 'accepted' : (r.code || r.error); });
  const nav = await p.evaluate(() => { const r = window.__atlasNav.go('ex.list', {}); return r.code || (r.ok ? 'opened' : 'x'); });
  await p.evaluate(() => { let n = 0; while (!document.getElementById('modal').hidden && n < 10) { window.__atlas.closeModal(); n++; } });
  const after = await p.evaluate(() => ({ locked: document.getElementById('b5ov').classList.contains('locked'), inert: document.getElementById('b5frame').inert, modal: !document.getElementById('modal').hidden }));
  ok('G408', 'ダイアログ（OD5B-03）：本編のダイアログは地図の上に出て最前面、その間は地図がロック（inert・暗転・案内文）、地図からの要求と画面移動は modal-open で断られ、閉じるとロック解除', s.modal && s.modalOnTop && s.locked && s.inert && refused === 'modal-open' && nav === 'modal-open' && !after.locked && !after.inert && !after.modal,
    { how, during: s, mapRequest: refused, navigation: nav, after });
  await g.ctx.close();
}

/* ============ G410: tabs and shortcuts; the map as the main screen ============ */
async function g410(browser) {
  const g = await openGame(browser), p = g.p; await setupCo(p); await openMap(p); const rows = [];
  for (const v of ['pres', 'market', 'port', 'bank', 'pe', 'news']) { await p.click('#b5bar [data-short="' + v + '"]'); await W(300); const s = await screen(p), r = await p.evaluate(() => window.__atlasNav.log().slice(-1)[0]); const shown = await p.evaluate(v => !!document.querySelector('#tabs [data-act="tab"][data-v="' + v + '"]'), v);
    rows.push({ v, tab: s.tab, opened: r.opened, unavailable: r.unavailable, gameShowsTab: shown, sameAsGameTab: s.tab === v || !!r.unavailable }); await p.click('#b5map'); await W(200); }
  /* the map as the main screen: a preference of this copy; after a reload the map opens by itself, unticked it does not */
  /* after a reload the game shows its own start dialog (「続きから」); the map stays locked behind it until the player continues (OD5B-03) */
  const reload = async () => { await p.reload(); await p.waitForFunction(() => window.__atlas && window.__atlas.S); await p.evaluate(PAGE_LIB); await W(1500);
    const locked = await p.evaluate(() => { const ov = document.getElementById('b5ov'); return !!(ov && !ov.hidden && ov.classList.contains('locked')); });
    const c = await p.$('[data-act="continue"]'); if (c) { await c.click(); await W(800); } return locked; };
  await p.check('#b5main'); const lockedOnStart = await reload(); const mainOn = await p.evaluate(() => !!window.__b5map.visible);
  if (!mainOn) await p.click('#b5map'); await W(300); await p.uncheck('#b5main'); await p.click('#b5close'); await W(200); await reload(); /* the setting lives on the map's top strip */ const mainOff = await p.evaluate(() => !!window.__b5map.visible);
  extra.g410 = { rows, mainOn, mainOff, lockedOnStart };
  ok('G410', 'ショートカット（本社・市場・資産・銀行・投資・ニュース）は本編のタブを開き、出ていないタブは理由つきで代わりの画面。「地図をメイン画面に」を入れると再読み込み後に地図が先に開き、外すと開かない',
    rows.every(r => r.sameAsGameTab && (r.opened || r.unavailable)) && rows.filter(r => r.gameShowsTab).every(r => r.tab === r.v) && mainOn && !mainOff, extra.g410);
  await g.ctx.close();
}

/* ============ G413: the development screen's sitesEnsure (OD5B-02 keeps it): through the map = through the normal taps ============ */
async function g413(browser) {
  /* the development screen (devBox) and the weekly devStep both call sitesEnsure. The render-time listing therefore shows when the screen is
     drawn before any week has run: a new game whose 本社 › 投資 has not been opened yet. The same new game is opened once through the map
     and once through the normal taps. */
  const run = async viaMap => { const g = await openGame(browser), p = g.p;
    await p.evaluate(() => { const A = window.__atlas, Q = window.__qa; A.newGame(12345, 'normal', 'テスト開発', '', 'std', true, { cash: 500 }); A.hqInit(); A.S.dept.inv.on = true; Q.cm(); Q.click('[data-act="tab"][data-v="market"]'); Q.cm(); });
    const before = await p.evaluate(() => ({ sites: (window.__atlas.S.sites || []).length, tyo: (window.__atlas.S.sites || []).filter(x => x.city === 'tyo').length, cur: window.__atlasBridge.cursor() }));
    let f = null; if (viaMap) { f = (await openMap(p)).f; await mapTap(p, f, 'hq', 'hq.inv'); } else await p.evaluate(() => { window.__qa.click('[data-act="tab"][data-v="pres"]'); window.__qa.click('[data-act="hqtab"][data-v="inv"]'); window.__qa.cm(); });
    const after = await p.evaluate(c => { const S = window.__atlas.S, g = window.__atlasBridge.events(c.epoch, c.rev); return { sites: S.sites.length, tyo: S.sites.filter(x => x.city === 'tyo').length, ids: S.sites.filter(x => x.city === 'tyo').map(x => x.id), rs: S.rs, listed: g.ok ? g.events.filter(e => e.type === 'site-listed').length : 'gap:' + g.gap }; }, before.cur);
    let drawn = null; if (f) { await backToMap(p); drawn = await f.evaluate(async () => { await window.__b5.refresh('g413'); return window.__b5.view.model.entities.filter(e => e.kind === 'listing' && e.city === 'tyo').map(e => e.id || e.key); }); }
    const h = await H(p); await g.ctx.close(); return { before: { sites: before.sites, tyo: before.tyo }, after, hash: h, drawn }; };
  const a = await run(true), b = await run(false);
  extra.g413 = { map: a, normal: b };
  ok('G413', 'sitesEnsure（OD5B-02 で維持）：週を進める前の新しいゲームで、地図から開発画面を開くと通常のタップと同じく本編が用地を一覧に出し（同じ用地・同じ乱数・同じ経済ハッシュ）、それが確定イベント site-listed として記録され、地図に戻ると東京の用地が描かれる',
    a.after.sites > a.before.sites && a.after.sites === b.after.sites && JSON.stringify(a.after.ids) === JSON.stringify(b.after.ids) && a.after.rs === b.after.rs && a.hash === b.hash && a.after.listed === a.after.sites - a.before.sites && Array.isArray(a.drawn) && a.drawn.length === a.after.tyo, extra.g413);
}

const PAR = require('./qa-par.js'), LAUNCH = () => chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); /* Phase 5F: the launch flags of this suite */
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    /* Phase 5F: each case opens its own contexts and shares nothing but the report (tests/qa-par.js). QA_JOBS=1 = this order on this browser (Fix2);
       QA_JOBS=N = N cases at a time, each on its own browser process. */
    await PAR.each([
      [() => on('g401'), br => g401(br)],
      [() => on('g402'), br => g402(br)],
      [() => on('g403'), br => g403(br)],
      [() => on('g404'), br => g404(br)],
      [() => on('g408'), br => g408(br)],
      [() => on('g410'), br => g410(br)],
      [() => on('g413'), br => g413(br)],
      [() => on('g411'), br => g411(br)],
    ].filter(c => c[0]()), (c, _i, br) => c[1](br), browser, LAUNCH);
  } catch (e) { console.error(e); T('RUN', 'テストの実行', '失敗', String(e && e.stack || e).slice(0, 800)); }
  await browser.close();
  const sum = results.reduce((m, r) => (m[r.status] = (m[r.status] || 0) + 1, m), {}); console.log('SUMMARY', JSON.stringify(sum));
})();

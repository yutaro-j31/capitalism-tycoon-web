#!/usr/bin/env node
/* Phase 5B screenshots from the real build (the isolated game copy + the map in its iframe).
   Every economic step goes through the map's own request path (the same one the map buttons use) or a real tap.
   node tests/shots5b.js   (GAME, OUT as in qa5b.js; default OUT shots/v5b/scenes) */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
process.env.OUT = process.env.OUT || path.join(ROOT, 'shots/v5b/scenes');
const OUT = path.resolve(process.env.OUT); fs.mkdirSync(OUT, { recursive: true });
const { openGame, openMap, mapOp } = require('./qa5b.js');
const W = ms => new Promise(r => setTimeout(r, ms)), log = [];

async function scene(browser, seed, cash) {
  const g = await openGame(browser, { deviceScaleFactor: 2 }), p = g.p;
  await p.evaluate(([s, c]) => window.__qa.setup(s, c), [seed, cash]);
  const { f } = await openMap(p);
  const pidOf = k => f.evaluate(k => { const x = CityMap.getSiteParcels().find(q => q.land && q.land.siteId === k); return x && x.parcelId; }, k);
  const focus = async pid => { if (!pid) return false; await f.evaluate(pid => CityMap.focus(pid), pid); await W(1200); return true; };
  const fsClose = async () => { await f.evaluate(() => { const c = document.getElementById('fs-close'); if (c && !document.getElementById('fs').hidden) c.click(); }); await W(250); };
  const shot = async (n, note) => { await W(300); await p.screenshot({ path: path.join(OUT, n + '.png') }); log.push({ shot: n + '.png', note, week: await p.evaluate(() => window.__atlas.S.week) }); console.log('shot', n, note); };
  const op = async o => { const r = await mapOp(p, f, o); if (!r.ok && o.op !== 'step') console.log('  refused', JSON.stringify(o), r.code, r.error); return r; };
  const steps = async n => { for (let i = 0; i < n; i++) await op({ op: 'step' }); };
  return { g, p, f, pidOf, focus, fsClose, shot, op, steps };
}

(async () => {
  const browser = await chromium.launch();
  /* A: the main life cycle on the head office (seed 12345, 500) */
  { const s = await scene(browser, 12345, 500);
    await s.focus(await s.pidOf('site:Ltyo0')); await s.shot('01-site-listed', '売り出し中の用地（本編の S.sites から配置）');
    await s.op({ op: 'buy', site: 'Ltyo0', dd: true }); await s.op({ op: 'buy', site: 'Ltyo1' });
    await s.focus(await s.pidOf('site:Ltyo0')); await s.shot('02-acquired', '地図から取得（権利調査あり）：本編の devbuy');
    await s.steps(3); await s.op({ op: 'merge', a: 1, b: 2 });
    await s.focus(await s.pidOf('site:Ltyo0')); await s.shot('03-merge-group', '非隣接の統合：本編の devmerge、地図はグループ表示');
    await s.op({ op: 'start', id: 1, plan: { kind: 'resi', grade: 'std', f: 0.9, how: 'hold' } }); await s.steps(12);
    await s.focus(await s.pidOf('site:Ltyo0')); await s.shot('04-construction', '工事中（本編の devStep の進捗）');
    await s.steps(150);
    await s.focus(await s.pidOf('site:Ltyo0')); await s.shot('05-completed', '竣工・保有（本編の D 物件）');
    const props = await s.p.evaluate(() => window.__atlas.S.props.filter(q => /^D\d+$/.test(q.id) && q.own === 'P').map(q => q.id));
    if (props[0]) { await s.op({ op: 'sell', prop: props[0] }); await s.focus(await s.pidOf('site:Ltyo0')); await s.shot('06-sold', '竣工物件の売却：本編の psell、建物は残り所有者なし'); }
    /* a rival's project in Tokyo (natural, by the game's AI) */
    const rival = await s.f.evaluate(() => { const x = CityMap.getSiteParcels().find(q => q.land && q.land.owner && q.land.owner !== 'ent.player' && /build|done|dd|land|halt/.test(q.land.phase)); return x && { pid: x.parcelId, phase: x.land.phase, owner: x.land.owner }; });
    if (rival) { await s.focus(rival.pid); await s.shot('07-rival', '他社の開発（自然発生）：' + rival.phase + ' ' + rival.owner); } else log.push({ shot: null, note: '07-rival：この時点で東京に他社の案件なし（撮影なし）' });
    /* the list with the unplaced entries (other cities) */
    const anyPid = await s.pidOf('site:Ltyo0') || await s.f.evaluate(() => (CityMap.getSiteParcels()[0] || {}).parcelId);
    await s.focus(anyPid); const b = await s.f.$('#panel [data-fn="land.dev"]');
    if (b) { await b.click(); await W(600); await s.f.evaluate(() => { const h = [...document.querySelectorAll('#fs .lbl, #fs h3, #fs p')].find(e => /unplaced/.test(e.textContent)); if (h) h.scrollIntoView(); }); await s.shot('08-unplaced', '開発案件の一覧：地図未制作の都市の用地は理由付きで unplaced'); await s.fsClose(); }
    await s.g.ctx.close(); }
  /* B: refused for lack of money, through a real tap (cash 30) */
  { const s = await scene(browser, 12345, 2);
    const pid = await s.pidOf('site:Ltyo0'); await s.focus(pid); const b = await s.f.$('#panel [data-fn="land.buy"]');
    if (b) { await b.click(); await W(500); const d = await s.f.$('#fs [data-a="ldbuy"][data-v="dd"]'); /* screenshot only: the 2x WebGL capture takes longer than the toast's 2.6 s, so its auto-hide is held off (text is the map's own) */ await s.f.evaluate(() => { const t = document.getElementById('toast'); new MutationObserver(() => { if (t.textContent && (t.hidden || !t.classList.contains('show'))) { t.hidden = false; t.classList.add('show'); } }).observe(t, { attributes: true }); }); if (d) { await d.click(); await W(250); } await s.p.screenshot({ path: path.join(OUT, '09-error-refused.png') }); log.push({ shot: '09-error-refused.png', note: '本編が断った操作（資金不足）：トーストに本編の理由。状態は変わらない（撮影のためトーストの自動消去だけを止めて撮影。文言は地図そのもの）', toast: await s.f.evaluate(() => document.getElementById('toast').textContent) }); if (0) await s.shot('09-error-refused', '本編が断った操作（資金不足）：地図は何も変えずに理由を表示'); }
    await s.g.ctx.close(); }
  /* C: a halt for lack of money (EQ2's start, cash 45) */
  { const s = await scene(browser, 12345, 45);
    await s.op({ op: 'buy', site: 'Ltyo0', dd: true }); await s.steps(3); await s.op({ op: 'start', id: 1, plan: { kind: 'resi', grade: 'std', f: 0.6, how: 'hold' } });
    let halted = false; for (let i = 0; i < 80 && !halted; i++) { await s.steps(1); halted = await s.p.evaluate(() => (window.__atlas.S.devp || []).some(d => d.st === 'halt' || d.halt)); }
    await s.focus(await s.pidOf('site:Ltyo0')); await s.shot('10-halted', halted ? '資金不足で工事中断（本編が自動判定）' : '中断せず（記録のみ）');
    await s.g.ctx.close(); }
  fs.writeFileSync(path.join(OUT, 'scenes.json'), JSON.stringify(log, null, 1));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });

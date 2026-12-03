/* Captures REAL rev85 development snapshots by running a COPY of the game headless.
   The original raider-game/index.html is only read and copied (its sha256 is checked before and after).
   All states come from the game's own functions (newGame, devBuy, devStart, devMerge, step, sellProp) on the copy.
   Where the harness itself edits the copy's state (to reach a case quickly), the edit is written into the
   snapshot's provenance as `harnessEdits` — those snapshots are "real-derived", not pure play.
   Usage: node tests/harness/capture-rev85.js [outDir]   (default fixtures/rev85/real) */
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), crypto = require('crypto'), os = require('os');
const ROOT = path.resolve(__dirname, '../..'), GAME = path.resolve(ROOT, '../../index.html'), OUT = path.resolve(process.argv[2] || path.join(ROOT, 'fixtures/rev85/real'));
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
(async () => {
  const before = sha(GAME), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rev85copy-')), COPY = path.join(tmp, 'rev85-copy.html'); fs.copyFileSync(GAME, COPY);
  const b = await chromium.launch(); const ctx = await b.newContext(); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + COPY); await p.waitForFunction(() => window.__atlas && window.__atlas.S, null, { timeout: 60000 });
  await p.addScriptTag({ path: path.join(ROOT, 'src/econ-rev85-readonly.js') });
  const meta = { game: 'raider-game/index.html', sha256: before, copy: true, capturedBy: 'tests/harness/capture-rev85.js', browser: b.version() };
  const res = await p.evaluate((meta) => {
    const A = window.__atlas, R = window.__Rev85RO, out = {};
    const fullHash = () => R.hash(JSON.stringify(A.S));
    const cap = (tl, label, edits) => { const S = A.S, names = {}; for (const c of S.cos) try { names[c.id] = A.ownerName(c.id); } catch (e) { /* */ }
      const quotes = { sites: Object.fromEntries((S.sites || []).map(s => [s.id, A.sitePrice(s)])) };
      const snap = R.extract(S, { realty: A.has('realty'), freeCash: A.freeCash(), quotes, names, source: Object.assign({}, meta, { kind: edits && edits.length ? 'real-derived' : 'real', timeline: tl.name, step: tl.snaps.length, label, harnessEdits: edits || [], fullStateHash: fullHash(), rs: S.rs }) });
      tl.snaps.push(snap); return snap; };
    const start = (name, seed, cash) => { A.newGame(seed, 'normal', 'テスト開発', '', 'std', true, { cash }); A.hqInit(); A.S.dept.inv.on = true; A.sitesEnsure(); const tl = { name, seed, cash, snaps: [], notes: [] }; out[name] = tl; return tl; };
    const SETUP = ['newGame(seed, normal, allUnlocked=true, opt.cash) — the new-game screen never passes opt.cash (tools/tests only)', 'S.dept.inv.on = true (stands for the player opening the investment department on the HQ screen)'];
    const step = n => { for (let i = 0; i < n; i++) A.step(); };
    const tyo = () => A.S.sites.filter(s => s.city === 'tyo');
    const kindsOf = z => ({ com: 'office', res: 'resi', ind: 'logi' })[z];
    /* T1: hold -> completion -> D prop -> psell (sellProp) ; replenishment and rival projects appear on the way */
    { const tl = start('t1-hold-psell', 12345, 500); tl.setup = SETUP; cap(tl, 'week0 listed');
      const s = tyo()[0]; tl.notes.push('devBuy P ' + s.id + ' dd -> ' + (A.devBuy('P', s.id, true) || 'ok')); cap(tl, 'acquired with due diligence (dd)');
      step(2); cap(tl, 'dd done -> land');
      const pr = A.S.devp.find(x => x.own === 'P'); tl.notes.push('devStart ' + kindsOf(pr.site.zone) + ' hold -> ' + (A.devStart(pr, kindsOf(pr.site.zone), 'std', .9, 'hold') || 'ok')); cap(tl, 'construction started (how=hold)');
      let guard = 0; while (A.S.devp.some(x => x.id === pr.id) && guard++ < 400) { step(1); const q = A.S.devp.find(x => x.id === pr.id); if (A.S.week % 13 === 0 || !q || (q && q.haltNeed != null)) cap(tl, q ? 'week ' + A.S.week + (q.haltNeed != null ? ' HALT' : '') : 'completed'); if (A.S.week === 27) cap(tl, 'after replenishment window (siteW+26)'); }
      const D = A.S.props.find(x => x.id === 'D' + pr.id); tl.notes.push('completed: ' + (D ? D.id + ' own=' + D.own : 'no D prop'));
      if (D) { const n = A.sellProp(D); tl.notes.push('sellProp(D) net=' + n); cap(tl, 'after sellProp (psell)'); }
    }
    /* T2: condo (how=sell) -> sold at completion: no S.props entry */
    { const tl = start('t2-condo-sell', 777, 500); tl.setup = SETUP; const s = tyo().find(x => x.zone !== 'ind') || tyo()[0];
      tl.notes.push('devBuy P ' + s.id + ' -> ' + (A.devBuy('P', s.id, false) || 'ok')); const pr = A.S.devp.find(x => x.own === 'P'); cap(tl, 'acquired without dd');
      const k = s.zone === 'ind' ? 'logi' : 'condo'; tl.notes.push('devStart ' + k + ' -> ' + (A.devStart(pr, k, 'std', .9, 'sell') || 'ok')); cap(tl, 'construction started (how=' + pr.how + ')');
      let guard = 0, last = null; while (A.S.devp.some(x => x.id === pr.id) && guard++ < 400) { last = JSON.parse(JSON.stringify(A.S.devp.find(x => x.id === pr.id))); step(1); }
      tl.notes.push('project gone at week ' + A.S.week + ' ; props D' + pr.id + ' exists=' + !!A.S.props.find(x => x.id === 'D' + pr.id) + ' ; last done=' + (last && last.done));
      cap(tl, 'after completion (sold)');
    }
    /* T3: insufficient-funds halt and resume */
    { let tl = start('t3-halt-resume', 4242, 500); const s0 = tyo()[0], px = A.sitePrice(s0); A.devBuy('P', s0.id, false); const pr0 = A.S.devp.find(x => x.own === 'P'); const q = A.devPlan(pr0, kindsOf(s0.zone), 'std', .9);
      const cash = +(px + q.cost * 0.2 + q.cost / q.weeks * 3).toFixed(2); tl = start('t3-halt-resume', 4242, cash); tl.setup = SETUP; tl.notes.push('cash chosen so that land + 20% start + ~3 weeks of work can be paid: ' + cash);
      const s = tyo().find(x => x.id === s0.id); tl.notes.push('devBuy -> ' + (A.devBuy('P', s.id, false) || 'ok')); const pr = A.S.devp.find(x => x.own === 'P');
      tl.notes.push('devStart -> ' + (A.devStart(pr, kindsOf(s.zone), 'std', .9, 'hold') || 'ok')); cap(tl, 'started');
      let guard = 0, halted = 0; while (guard++ < 60) { step(1); const x = A.S.devp.find(y => y.id === pr.id); if (!x) break; if (x.haltNeed != null) { halted++; cap(tl, 'halt week ' + A.S.week + ' (halt=' + x.halt + ')'); if (halted >= 3) break; } }
      const add = +(q.cost * 1.5).toFixed(2); A.S.player.cash += add; const edits = ['S.player.cash += ' + add + ' (stands for money arriving from outside the project, e.g. a loan)'];
      step(1); cap(tl, 'resumed (paid week after halt)', edits); step(4); cap(tl, 'running again 4 weeks later', edits);
    }
    /* T4: devMerge of two Tokyo sites of the same zone (rev85 has no adjacency rule) */
    { const tl = start('t4-merge', 9001, 900); tl.setup = SETUP; let pair = null; const L = tyo();
      for (let i = 0; i < L.length && !pair; i++) for (let j = i + 1; j < L.length && !pair; j++) if (L[i].zone === L[j].zone) pair = [L[i], L[j]];
      if (!pair) { tl.notes.push('no two Tokyo sites of one zone at week 0; buying one and waiting for replenishment'); A.devBuy('P', L[0].id, true); for (let w = 0; w < 80 && !pair; w++) { step(1); const M = tyo(), own = A.S.devp.find(x => x.own === 'P'); const m = own && M.find(x => x.zone === own.site.zone); if (m) pair = [own.site, m]; } }
      cap(tl, 'before');
      for (const s of pair) if (A.S.sites.find(x => x.id === s.id)) tl.notes.push('devBuy ' + s.id + ' -> ' + (A.devBuy('P', s.id, true) || 'ok'));
      cap(tl, 'both acquired (dd)'); step(2); cap(tl, 'both land');
      const a = A.S.devp.find(x => x.own === 'P' && x.site.id === pair[0].id), bb = A.S.devp.find(x => x.own === 'P' && x.site.id === pair[1].id);
      tl.notes.push('devMerge(' + a.id + ',' + bb.id + ') -> ' + (A.devMerge(a.id, bb.id) || 'ok')); cap(tl, 'after devMerge');
    }
    /* T5: land fraud (no dd). Search seeds whose deterministic fraud draw hits for a Tokyo site at week 0 */
    { const probe = start('t5-fraud', 1, 500); let found = null; const S0 = A.S; /* week 0: hrnd(seed + week + key) is what devBuy draws */
      for (let sd = 1; sd < 40000 && !found; sd++) { S0.seed = sd; for (const s of tyo()) { const risk = (s.risky ? .003 : .0002); if (A.hrnd('fraud:P:' + s.id) < risk) { found = { sd, id: s.id, risky: s.risky }; break; } } }
      const tl = start('t5-fraud', found ? found.sd : 1, 500); tl.setup = SETUP; tl.notes.push('seed search at week 0 (hrnd is seed+week+key; legal dept off): ' + JSON.stringify(found));
      if (found) { tl.notes.push('devBuy no dd -> ' + (A.devBuy('P', found.id, false) || 'ok')); const pr = A.S.devp.find(x => x.own === 'P'); cap(tl, 'acquired (fraud scheduled at week ' + (pr && pr.fraud) + ', hidden from the player)');
        let g = 0; while (A.S.devp.some(x => x.id === pr.id) && g++ < 20) { step(1); } cap(tl, 'after the fraud week (project gone)'); }
    }
    /* T6: rival projects over time; then a company disappears; then a controlled company (corporate) project */
    { const tl = start('t6-rivals-corporate', 2468, 500); tl.setup = SETUP; cap(tl, 'week0');
      for (let w = 0; w < 2; w++) { step(13); cap(tl, 'week ' + A.S.week); }
      tl.notes.push('developer companies in this game: ' + A.S.cos.filter(c => c.ops && c.ops.type === 'dev').length + ' (rev85 rival developers act by themselves only when they exist)');
      const jp = A.S.cos.filter(c => c.ctrl !== 'P' && ['tyo', 'osa', 'ngo', 'fuk', 'spk'].includes(c.city)).sort((a, b) => (b.cash || 0) - (a.cash || 0))[0];
      const rs = tyo()[0]; const e0 = ['harness called devBuy(' + jp.id + ', ' + rs.id + ', dd) and later devStart for this other company (rev85 itself does this only for developer companies every 13 weeks)'];
      tl.notes.push('rival devBuy ' + jp.id + ' ' + rs.id + ' -> ' + (A.devBuy(jp.id, rs.id, true) || 'ok')); cap(tl, 'other company acquired a Tokyo site', e0);
      step(2); const rv = A.S.devp.find(x => x.own === jp.id); if (rv) tl.notes.push('rival devStart -> ' + (A.devStart(rv, kindsOf(rv.site.zone), 'std', .9, 'hold') || 'ok')); step(1); cap(tl, 'other company building', e0);
      if (rv) { const c = A.S.cos.find(x => x.id === rv.own); A.S.cos = A.S.cos.filter(x => x !== c); const e = e0.concat(['S.cos: removed ' + rv.own + ' (stands for a company that vanished: merged, delisted or liquidated)']); step(1); cap(tl, 'after the owner company vanished', e); }
      step(26); /* control is recomputed by the game every week (recomputeCtrl), so the edit is made right before the capture, with no week in between */
      const co = A.S.cos.find(x => x.ctrl !== 'P' && !A.S.devp.some(y => y.own === x.id)); co.ctrl = 'P'; co.cash = (co.cash || 0) + 300; const e2 = ['S.cos[' + co.id + '].ctrl = "P" and cash += 300 right before this capture (stands for a company the player controls; the game would recompute control at the next week)'];
      const s = tyo()[0] || A.S.sites[0]; tl.notes.push('devBuy ' + co.id + ' ' + (s && s.id) + ' -> ' + (s ? (A.devBuy(co.id, s.id, true) || 'ok') : 'no site')); cap(tl, 'controlled company acquired a site', e2);
      if (s) { tl.notes.push('player devBuy another -> ' + ((tyo()[0] && A.devBuy('P', tyo()[0].id, true)) || 'ok/none')); cap(tl, 'player and controlled company both hold land', e2); }
    }
    return out;
  }, meta);
  fs.mkdirSync(OUT, { recursive: true });
  for (const [k, tl] of Object.entries(res)) fs.writeFileSync(path.join(OUT, k + '.json'), JSON.stringify({ provenance: { kind: 'real rev85 timeline', game: meta, seed: tl.seed, startCash: tl.cash, setup: tl.setup, notes: tl.notes, snapshots: tl.snaps.length }, snapshots: tl.snaps }, null, 1));
  await b.close(); const after = sha(GAME); fs.rmSync(tmp, { recursive: true, force: true });
  const summary = { gameShaBefore: before, gameShaAfter: after, unchanged: before === after, errors: errs.slice(0, 5), timelines: Object.fromEntries(Object.entries(res).map(([k, t]) => [k, { snaps: t.snaps.length, labels: t.snaps.map(s => s.source.label), notes: t.notes }])) };
  fs.writeFileSync(path.join(OUT, 'capture-summary.json'), JSON.stringify(summary, null, 1)); console.log(JSON.stringify(summary, null, 1));
})();

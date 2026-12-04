/* Phase 5A acceptance tests B0-01..26 (economy bridge B0: read-only adapter + deterministic allocation).
   Results are 成功 / 失敗 / 未実施 — a case that was not run is never counted as a success.
   Sections: node (pure adapter on the REAL rev85 fixtures), game (zero-diff on a COPY of the game),
             browser (read-only mode in the built map), all (default).
   env: URL (built map, default dist/tokyo-city.html), OUT (default shots/v5), SECTION, REG (dir with qa4/qa3 reports for B0-26) */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), os = require('os');
const ROOT = path.resolve(__dirname, '..'), R = require(path.join(ROOT, 'src/econ-rev85-readonly.js'));
const OUT = path.resolve(process.env.OUT || path.join(ROOT, 'shots/v5')), SECTION = process.env.SECTION || process.argv[2] || 'all';
const URL = process.env.URL || 'file://' + path.join(ROOT, 'dist/tokyo-city.html');
const FIX = path.join(ROOT, 'fixtures/rev85/real'), SYN = path.join(ROOT, 'fixtures/rev85/synthetic'), CANDS = path.join(ROOT, 'fixtures/map/tokyo-candidates.json');
const GAME = path.resolve(ROOT, '../../index.html');
fs.mkdirSync(OUT, { recursive: true });
const repFile = path.join(OUT, 'qa5-report' + (SECTION === 'all' ? '' : '-' + SECTION) + '.json');
const results = [], perf = {};
/* Phase 5F: the two fixtures this suite regenerates are read by other suites. The same bytes are not rewritten (a reader running at the same time never sees a
   half-written file); a real change is written through a temp file + rename, and tests/run-all.js reports that the fixtures changed during the run. */
const writeFixture = (f, text) => { try { if (fs.readFileSync(f, 'utf8') === text) return; } catch (e) { } const t = f + '.tmp-' + process.pid; fs.writeFileSync(t, text); fs.renameSync(t, f); };
const T = (id, name, status, detail) => { results.push({ id, name, status, detail }); fs.writeFileSync(repFile, JSON.stringify({ section: SECTION, when: new Date().toISOString(), results, perf }, null, 1)); console.log(`${id} ${status} ${name}${detail ? ' — ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 300) : ''}`); };
const ok = (id, name, cond, detail) => T(id, name, cond ? '成功' : '失敗', detail);
const tl = n => JSON.parse(fs.readFileSync(path.join(FIX, n + '.json'), 'utf8'));
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const deepFreeze = o => { if (o && typeof o === 'object') { Object.freeze(o); for (const k of Object.keys(o)) deepFreeze(o[k]); } return o; };
const KIND_N = { office: 'オフィスビル', resi: '賃貸マンション', condo: '分譲マンション', logi: '物流倉庫' };
function replay(snaps, cands, upto, table0, opts) { let table = table0 || null, prev = null, out = null; const all = [];
  for (let i = 0; i <= (upto == null ? snaps.length - 1 : upto); i++) { out = R.run(snaps[i], cands, table, Object.assign({ prevSnap: prev, kindNames: KIND_N }, opts || {})); if (!out.ok) return { out, all }; table = out.alloc.table; prev = snaps[i]; all.push(out); }
  return { out, all }; }
const placeOf = (out, key) => out.alloc.placements.find(p => p.key === key);

function nodeTests() {
  if (!fs.existsSync(CANDS)) { for (let i = 1; i <= 17; i++) T('B0-' + String(i).padStart(2, '0'), '(node)', '未実施', 'candidate list missing: run the browser section first'); return; }
  const cands = JSON.parse(fs.readFileSync(CANDS, 'utf8')).candidates;
  const t1 = tl('t1-hold-psell'), t2 = tl('t2-condo-sell'), t3 = tl('t3-halt-resume'), t4 = tl('t4-merge'), t5 = tl('t5-fraud'), t6 = tl('t6-rivals-corporate');
  const ALL = [t1, t2, t3, t4, t5, t6];
  /* B0-01 deterministic conversion, input unchanged */
  { let same = true, unchanged = true, frozenOk = true, n = 0; const t0 = Date.now();
    for (const t of ALL) for (const s of t.snapshots) { n++; const h0 = R.hash(s); const a = R.run(s, cands, null, { kindNames: KIND_N }), b = R.run(JSON.parse(JSON.stringify(s)), cands, null, { kindNames: KIND_N });
      if (R.stable(a.land) !== R.stable(b.land) || R.stable(a.alloc.table) !== R.stable(b.alloc.table)) same = false; if (R.hash(s) !== h0) unchanged = false;
      try { R.run(deepFreeze(JSON.parse(JSON.stringify(s))), cands, null, {}); } catch (e) { frozenOk = false; } }
    perf.adapterAllSnapshotsMs = Date.now() - t0; perf.snapshots = n;
    ok('B0-01', '同じ入力から同じ変換・入力ハッシュ不変（凍結した入力でも動く）', same && unchanged && frozenOk, { snapshots: n, same, unchanged, frozenOk }); }
  /* B0-02 multiple Tokyo sites */
  { const o = R.run(t1.snapshots[0], cands, null, {}); const tk = o.alloc.placements.filter(p => p.key.startsWith('site:Ltyo')); const ps = tk.flatMap(p => p.parcels);
    ok('B0-02', '東京の複数用地が別々の区画に置かれる', tk.length === 3 && new Set(ps).size === ps.length, tk.map(p => [p.key, p.cand, p.econArea])); }
  /* B0-03 other cities / seeds / same names */
  { const s = t1.snapshots[0], o = R.run(s, cands, null, {}); const other = o.alloc.unplaced.filter(u => u.entity && u.entity.city !== 'tyo' && u.reason === (R.GAME_TO_MAP[u.entity.city] ? 'other-map-city' : 'city-not-built')); /* Phase 6A: a city with its own map (nyc) is 'other-map-city', a city without one 'city-not-built' (each checked by its own reason) */
    const names = {}; for (const x of s.sites) (names[x.n] = names[x.n] || []).push(x.id); const dup = Object.entries(names).filter(([, v]) => v.length > 1);
    const o2 = R.run(t6.snapshots[0], cands, null, {}); const sameIds = t1.snapshots[0].sites.filter(x => x.city === 'tyo').map(x => x.id).join() === t6.snapshots[0].sites.filter(x => x.city === 'tyo').map(x => x.id).join();
    const samePlace = sameIds && ['site:Ltyo0', 'site:Ltyo1', 'site:Ltyo2'].every(k => (placeOf(o, k) || {}).cand === (placeOf(o2, k) || {}).cand);
    const nonTokyo = s.sites.filter(x => x.city !== 'tyo').length;
    ok('B0-03', '他都市は地図に置かず一覧に残す・シードが違っても同じ用地は同じ位置・同名の用地を ID で区別', other.length === nonTokyo && samePlace && o.model.entities.length === new Set(o.model.entities.map(e => e.key)).size,
      { otherCityUnplaced: other.length, nonTokyoSites: nonTokyo, seeds: [t1.provenance.seed, t6.provenance.seed], samePlace, duplicateNames: dup.slice(0, 3) }); }
  /* B0-04 replenishment keeps positions */
  { const { all } = replay(t1.snapshots, cands); let moved = []; const first = {};
    all.forEach((o, i) => { for (const p of o.alloc.placements) { if (first[p.key] && first[p.key] !== p.cand) moved.push([p.key, i]); first[p.key] = first[p.key] || p.cand; } });
    const i3 = t1.snapshots.findIndex(s => s.sites.some(x => x.id === 'Ltyo3')), o3 = all[i3], new3 = o3 && (placeOf(o3, 'site:Ltyo3') || o3.alloc.unplaced.find(u => u.key === 'site:Ltyo3'));
    ok('B0-04', '用地の補充（siteW/siteK）で既存の配置が動かない', i3 > 0 && moved.length === 0 && !!new3, { replenishedAt: i3 >= 0 ? t1.snapshots[i3].week : null, Ltyo3: new3 && (new3.cand || new3.reason), moved }); }
  /* B0-05 listing -> dd -> land -> build -> hold, same position */
  { const { all } = replay(t1.snapshots, cands); const seq = all.map(o => { const p = placeOf(o, 'site:Ltyo0'); return p ? p.cand + ':' + p.entity.phase : null; }).filter(Boolean);
    const cs = new Set(seq.map(x => x.split(':')[0])); const phases = [...new Set(seq.map(x => x.split(':')[1]))];
    ok('B0-05', '売り出し→権利調査→保有→建設→竣工保有で同じ物理位置', cs.size === 1 && ['none', 'dd', 'land', 'build', 'done'].every(p => phases.includes(p)), { cand: [...cs], phases }); }
  /* B0-06 build / halt as in the game */
  { const o = t3.snapshots.map(s => R.normalize(s)); const rows = t3.snapshots.map((s, i) => { const p = s.devp.find(x => x.own === 'P'), e = o[i].entities.find(x => x.kind === 'project'); return { w: s.week, haltNeed: p.haltNeed != null, halt: p.halt || 0, phase: e.phase, prog: +(e.progress.toFixed(4)), game: +((p.spent / p.cost).toFixed(4)), done: p.done }; });
    const good = rows.every(r => (r.phase === 'halt') === r.haltNeed && r.prog === r.game) && rows.filter(r => r.phase === 'halt').length >= 2;
    const doneShift = rows.filter(r => r.phase === 'halt').map(r => r.done); const shifts = doneShift.every((d, i) => i === 0 || d === doneShift[i - 1] + 1);
    ok('B0-06', '建設中・資金不足の中断を本編と同じ値で判定（haltNeed・spent/cost・竣工の後ろ倒し）', good && shifts, rows); }
  /* B0-07 resume: halt cleared although p.halt is cumulative */
  { const s = t3.snapshots.find(x => /resumed/.test(x.source.label)), p = s.devp.find(x => x.own === 'P'), e = R.normalize(s).entities.find(x => x.kind === 'project');
    ok('B0-07', '再開後は累計の p.halt が残っていても中断扱いにしない', p.halt > 0 && p.haltNeed == null && e.phase === 'build' && !e.halt.now && e.halt.weeksTotal === p.halt, { pHalt: p.halt, haltNeed: p.haltNeed, phase: e.phase }); }
  /* B0-08 completed hold -> D<devId> at the same place */
  { const { all } = replay(t1.snapshots, cands); const i = t1.snapshots.findIndex(s => s.props.some(q => q.id === 'D1')), o = all[i], p = o && placeOf(o, 'site:Ltyo0'), before = placeOf(all[i - 1], 'site:Ltyo0');
    ok('B0-08', '竣工・保有は D<devId> の物件として同じ区画に残る', !!p && p.entity.kind === 'building' && p.entity.econ.propId === 'D1' && before && p.cand === before.cand && o.alloc.table.devLinks[1] === 'site:Ltyo0', { cand: p && p.cand, propId: p && p.entity.econ.propId }); }
  /* B0-09 instant sale: no fake buyer, no prop */
  { const { all } = replay(t2.snapshots, cands); const last = all[all.length - 1], s = t2.snapshots[t2.snapshots.length - 1];
    const ev = last.events.find(e => e.key === 'site:Ltyo0'), site = last.land.sites.find(x => x.siteId === 'site:Ltyo0'), txt = JSON.stringify(last);
    ok('B0-09', '竣工時売却（how=sell）は S.props を作らず、買い手を作らない', !s.props.length && ev && ev.what === 'completed-sold' && ev.confidence === 'inferred' && site && site.phase === 'sold' && site.owner === null && site.buildingOwner === null && !/buyer"\s*:\s*"/.test(txt),
      { event: ev, drawn: site && { phase: site.phase, owner: site.owner, kind: site.kind } }); }
  /* B0-10 psell result: own:null, building stays, no demolish */
  { const { all } = replay(t1.snapshots, cands); const a = all[all.length - 2], b = all[all.length - 1], pa = placeOf(a, 'site:Ltyo0'), pb = placeOf(b, 'site:Ltyo0'), sb = b.land.sites.find(x => x.siteId === 'site:Ltyo0'), ev = b.events.find(e => e.what === 'sold-after-completion');
    ok('B0-10', '竣工後の売却（psell → sellProp）は own:null・同じ建物のまま（解体しない）', pa && pb && pa.cand === pb.cand && sb.phase === 'sold' && sb.buildingOwner === null && sb.buildKey === 'rev85:D1' && !!ev, { event: ev, buildKey: sb && sb.buildKey }); }
  /* B0-11 fraud / company gone / merge: confirmed vs inferred vs unknown */
  { const d5 = R.diff(t5.snapshots[0], t5.snapshots[1]).events, i6 = t6.snapshots.findIndex(s => /vanished/.test(s.source.label)), d6 = R.diff(t6.snapshots[i6 - 1], t6.snapshots[i6]).events, d4 = R.diff(t4.snapshots[2], t4.snapshots[3]).events, dA = R.diff(t1.snapshots[0], t1.snapshots[1]).events;
    const fraud = d5.find(e => e.what === 'fraud'), gone = d6.find(e => e.what === 'company-gone'), merged = d4.find(e => e.what === 'merged'), acq = dA.find(e => e.what === 'acquired');
    const jump = R.diff(t2.snapshots[0], t2.snapshots[2]).events.find(e => e.key === 'site:Ltyo0'); /* several weeks skipped but still inferable */
    const unk = R.diff(Object.assign({}, t3.snapshots[3], { devp: t3.snapshots[3].devp.map(p => Object.assign({}, p, { how: 'hold' })) }), Object.assign({}, t3.snapshots[3], { devp: [] })).events.find(e => e.devId === 1);
    ok('B0-11', '詐欺・会社消滅・統合を「推定」、取得を「確定」、説明できないものを「不明」と区別', fraud && fraud.confidence === 'inferred' && gone && gone.confidence === 'inferred' && merged && merged.confidence === 'inferred' && acq && acq.confidence === 'confirmed' && unk && unk.confidence === 'unknown',
      { fraud: fraud && fraud.what, gone: gone && gone.what, merged: merged && merged.what, acquired: acq && acq.confidence, skipped: jump && jump.what + '/' + jump.confidence, unexplained: unk && unk.what + '/' + unk.confidence }); }
  /* B0-13 allocation failure -> unplaced with a reason (node half; the browser half checks the list on screen) */
  { const o = R.run(t1.snapshots[6], cands, null, { tolerance: 1.05 }), o2 = R.run(t1.snapshots[6], [], null, {});
    const u = o.alloc.unplaced.filter(x => x.key.startsWith('site:Ltyo')), u2 = o2.alloc.unplaced.filter(x => x.key.startsWith('site:Ltyo'));
    ok('B0-13a', '割り当てに失敗した用地は理由つきで unplaced に入り、データを捨てない', u.length > 0 && u.every(x => x.reason && x.entity && x.entity.area) && u2.every(x => x.reason === 'no-zone-candidate') && o.model.entities.length === o2.model.entities.length,
      { strictTolerance: u.map(x => [x.key, x.reason]), noCandidates: u2.map(x => [x.key, x.reason]) }); }
  /* B0-14 old save / unknown fields */
  { const s0 = JSON.parse(JSON.stringify(t3.snapshots[2])); const old = JSON.parse(JSON.stringify(s0)); delete old.schema; delete old.siteW; delete old.siteK; delete old.devSeq; delete old.quotes; delete old.unlock; delete old.adapter; for (const p of old.devp) { delete p.haltNeed; delete p.haltW; delete p.merged; }
    old.futureField = { x: 1 }; old.devp[0].unknownFlag = true; const a = R.run(s0, cands, null, {}), b = R.run(old, cands, null, {}); const pa = a.alloc.placements.map(p => p.key + '@' + p.cand).join(), pb = b.ok && b.alloc.placements.map(p => p.key + '@' + p.cand).join();
    fs.mkdirSync(SYN, { recursive: true }); writeFixture(path.join(SYN, 'old-save-unknown-fields.json'), JSON.stringify({ provenance: { kind: 'SYNTHETIC', from: 't3-halt-resume #2 (real)', edits: 'removed schema/siteW/siteK/devSeq/quotes/unlock/adapter and devp haltNeed/haltW/merged; added futureField and devp[0].unknownFlag' }, snapshot: old }, null, 1));
    ok('B0-14', '古いセーブ（項目なし）・未知の項目があっても落ちず、配置は同じ', b.ok && pa === pb && b.model.unknownFields.includes('futureField'), { unknownFields: b.model && b.model.unknownFields, samePlacement: pa === pb, note: 'haltNeed が無い古い案件は中断なしとして扱う（rev85 も haltNeed==null で進行扱い）' }); }
  /* B0-15 anchor migration conflict isolated */
  { const a = R.run(t1.snapshots[0], cands, null, {}), T0 = a.alloc.table; const bad = JSON.parse(JSON.stringify(T0)); const k1 = 'site:Ltyo1', k2 = 'site:Ltyo2';
    bad.entries[k2].cand = bad.entries[k1].cand; bad.entries[k2].parcels = bad.entries[k1].parcels.slice(); bad.entries['site:Ltyo0'].cand = 'tokyo.nowhere.p9999'; bad.entries['site:Ltyo0'].parcels = ['tokyo.nowhere.p9999'];
    const b = R.run(t1.snapshots[0], cands, bad, {}); const u = b.alloc.unplaced.map(x => [x.key, x.reason]);
    const p1 = placeOf(b, k1); ok('B0-15', '保存位置の衝突・消失は unplaced に隔離し、他の配置を上書きしない', p1 && p1.cand === T0.entries[k1].cand && u.some(x => x[0] === k2 && x[1] === 'anchor-conflict') && u.some(x => x[0] === 'site:Ltyo0' && x[1] === 'anchor-missing') && b.alloc.table.entries[k2].cand === bad.entries[k2].cand, { unplaced: u }); }
  /* B0-17 player / controlled / other not confused */
  { const s = t6.snapshots[t6.snapshots.length - 1], m = R.normalize(s), o = R.run(s, cands, null, {}); const roles = Object.fromEntries(m.entities.filter(e => e.kind === 'project').map(e => [e.econ.devId + ':' + e.owner.id, e.owner.role]));
    const t1r = R.normalize(t1.snapshots[5]).entities.filter(e => e.kind === 'project' && e.owner.id !== 'P').map(e => e.owner.role);
    const ents = o.land.sites.filter(x => x.owner).map(x => x.owner);
    ok('B0-17', '本社（プレイヤー）・支配下の会社・他社を取り違えない', Object.values(roles).includes('player') && Object.values(roles).includes('controlled') && t1r.length > 0 && t1r.every(r => r === 'other') && ents.includes('ent.player') && ents.some(x => /^rev85\.co:/.test(x)), { roles, rivalRoles: t1r, mapOwners: ents }); }
  /* B0-20 corrupt / missing snapshot */
  { const bad = [null, undefined, 'x', 42, [], { week: -1 }, { week: 3, sites: 'no' }, { schema: 'rev99/1', week: 1 }]; const r = bad.map(b => { try { const o = R.run(b, cands, null, {}); return o.ok ? 'ok?' : o.error; } catch (e) { return 'THROW ' + e.message; } });
    ok('B0-20a', '壊れた・欠けたスナップショットは例外を出さずに拒否（地図には描かない）', r.every(x => x !== 'ok?' && !/^THROW/.test(x)), r); }
  /* B0-21 node half: same snapshot twice, reverse order */
  { const a = replay(t1.snapshots, cands, 10).out, b = replay(t1.snapshots, cands, 3).out, b2 = replay(t1.snapshots, cands, 3).out;
    ok('B0-21a', '同じ記録の再適用は同じ結果・逆順（古い記録）は最初から再生し直して一致', R.stable(b.land) === R.stable(b2.land) && R.stable(a.land) !== R.stable(b.land), { week10: a.model.week, week3: b.model.week }); }
  /* B0-24 adapter performance */
  { const big = t1.snapshots[t1.snapshots.length - 3]; const t0 = process.hrtime.bigint(); for (let i = 0; i < 50; i++) R.run(big, cands, null, {}); const ms = Number(process.hrtime.bigint() - t0) / 1e6 / 50;
    perf.adapterRunMs = +ms.toFixed(2); perf.snapshotBytes = JSON.stringify(big).length; perf.candidates = cands.length;
    T('B0-24a', 'アダプタの処理時間（Node、1 スナップショット）', '成功', { msPerRun: perf.adapterRunMs, bytes: perf.snapshotBytes, candidates: cands.length }); }
  /* area / GFA differences (reported, not tested against a threshold the Owner has not approved) */
  { const rows = []; for (const t of ALL) { const o = replay(t.snapshots, cands).out; for (const s of o.alloc.stats) rows.push(Object.assign({ timeline: t.provenance.notes ? t.snapshots[0].source.timeline : '' }, s)); }
    perf.areaDiff = rows; const rs = rows.map(r => r.ratio).filter(x => x); perf.areaRatio = { n: rs.length, min: Math.min(...rs), max: Math.max(...rs) }; }
}

async function gameTests() {
  /* B0-22 zero diff of economy / RNG / save on a COPY of the game, with the adapter running inside it */
  if (!fs.existsSync(CANDS)) { T('B0-22', '経済・乱数・セーブのゼロ差分', '未実施', 'candidate list missing'); return; }
  const { chromium } = require('playwright'); const before = sha(GAME), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rev85q5-')), COPY = path.join(tmp, 'copy.html'); fs.copyFileSync(GAME, COPY);
  const b = await chromium.launch(); const p = await (await b.newContext()).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + COPY); await p.waitForFunction(() => window.__atlas && window.__atlas.S, null, { timeout: 60000 }); await p.addScriptTag({ path: path.join(ROOT, 'src/econ-rev85-readonly.js') });
  const cands = JSON.parse(fs.readFileSync(CANDS, 'utf8')).candidates;
  const r = await p.evaluate(cands => { const A = window.__atlas, R = window.__Rev85RO; A.newGame(321, 'normal', 'ゼロ差分', '', 'std', true, { cash: 500 }); A.hqInit(); A.S.dept.inv.on = true; A.sitesEnsure();
    const s = A.S.sites.find(x => x.city === 'tyo'); A.devBuy('P', s.id, true); for (let i = 0; i < 3; i++) A.step(); A.save();
    const S0 = JSON.stringify(A.S), save0 = localStorage.getItem(A.SAVE_KEY), rs0 = A.S.rs; let calls = 0; const mr = Math.random; Math.random = function () { calls++; return mr.apply(this, arguments); };
    const snap = R.extract(A.S, { source: { kind: 'zero-diff' } }); const out = R.run(snap, cands, null, {}); const out2 = R.run(R.extract(A.S, {}), cands, null, {});
    Math.random = mr; return { sameState: JSON.stringify(A.S) === S0, sameSave: localStorage.getItem(A.SAVE_KEY) === save0, sameRs: A.S.rs === rs0, mathRandomCalls: calls, placed: out.alloc.placements.length, deterministic: R.stable(out.land) === R.stable(out2.land), week: A.S.week }; }, cands);
  await b.close(); const after = sha(GAME); fs.rmSync(tmp, { recursive: true, force: true });
  ok('B0-22', '本編コピーの中でアダプタを動かしても、経済状態・乱数状態・セーブ文字列が変わらない（Math.random 呼び出し 0）', r.sameState && r.sameSave && r.sameRs && r.mathRandomCalls === 0 && r.deterministic && before === after, Object.assign(r, { gameShaBefore: before.slice(0, 16), gameShaAfter: after.slice(0, 16), errors: errs.slice(0, 3) }));
}

async function browserTests() {
  const { chromium } = require('playwright');
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const open = async (hash, vp) => { const ctx = await b.newContext({ viewport: vp || { width: 1280, height: 800 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto(URL + hash); await p.waitForFunction(() => (window.__city && window.__city.ready && (window.__roReady || window.__mock)) || !document.getElementById('fatal').hidden, null, { timeout: 600000 });
    if (await p.evaluate(() => !!window.__roReady)) await p.evaluate(() => window.__roReady); return { ctx, p, errs }; };
  const shot = (p, n) => p.screenshot({ path: path.join(OUT, n + '.jpg'), type: 'jpeg', quality: 80 });
  const { ctx, p, errs } = await open('#qa&style=B&econ=rev85ro');
  /* candidates: dump once (the node tests use the same list) and check it is identical on a second call */
  const cl = await p.evaluate(() => { const a = CityMap.getDevCandidates(), b = CityMap.getDevCandidates(); return { a, same: JSON.stringify(a) === JSON.stringify(b), layout: CityMap.getCity().layoutVersion }; });
  fs.mkdirSync(path.dirname(CANDS), { recursive: true }); const prevC = fs.existsSync(CANDS) ? JSON.parse(fs.readFileSync(CANDS, 'utf8')) : null;
  writeFixture(CANDS, JSON.stringify(Object.assign({ provenance: 'CityMap.getDevCandidates() from the built map (layout ' + cl.layout + ')' }, prevC && prevC.layoutVersion === cl.layout ? Object.fromEntries(Object.entries(prevC).filter(([k]) => k !== 'candidates')) : {}, { layoutVersion: cl.layout, candidates: cl.a }), null, 1)); /* Phase 5E: the other fields of the file (provenance, candSet, candSetPrev) are kept as they were */
  T('CAND', '開発候補の一覧（検証用地＋駐車場・工事中＋隣接2区画）', cl.same && (!prevC || JSON.stringify(prevC.candidates.filter(c => !c.tier)) === JSON.stringify(cl.a.filter(c => !c.tier))) && cl.a.filter(c => c.tier === 2).every(c => !cl.a.some(t => !t.tier && t.parcels.some(q => c.parcels.includes(q)))) ? /* 5C OD5B-04: tier 1 unchanged, tier 2 never overlaps it */ '成功' : '失敗', { n: cl.a.length, kinds: cl.a.reduce((m, c) => (m[c.kind] = (m[c.kind] || 0) + 1, m), {}), sameAsSavedFile: prevC ? JSON.stringify(prevC.candidates) === JSON.stringify(cl.a) : 'first write' });
  await p.evaluate(() => CityMap.setCamera && CityMap.fit && CityMap.fit());
  await shot(p, 'B0-RO-overview');
  /* B0-19 badge / QA not leaking / storage isolation */
  const r19 = await p.evaluate(() => { const keys = Object.keys(localStorage); const pg = CityMap.getSiteParcels().find(g => g.land && g.land.phase === 'build') || CityMap.getSiteParcels().find(g => g.land); return { badge: document.getElementById('modebadge').textContent, ro: document.documentElement.classList.contains('ro'), next: document.getElementById('next').textContent.trim(), keys, pid: pg && pg.parcelId, mock: !!window.__mock }; });
  let panelFns = [];
  if (r19.pid) { await p.evaluate(pid => { CityMap.focus(pid); }, r19.pid); await p.waitForTimeout(900); panelFns = await p.evaluate(() => [...document.querySelectorAll('#panel .p-acts [data-fn]')].map(b => b.dataset.fn + (b.classList.contains('locked') ? ':locked' : ''))); await shot(p, 'B0-RO-panel'); }
  const mockSide = await open('#qa&style=B');
  const m19 = await mockSide.p.evaluate(() => ({ badge: document.getElementById('modebadge').textContent, ro: !!window.__ro, qa: Object.keys(CE.NAV.F).includes('land.qa') }));
  ok('B0-19', 'モックと読み取り専用の表示が区別され、QA ツールが読み取り専用に出ない・保存キーが分かれる', /読み取り専用/.test(r19.badge) && r19.ro && !r19.mock && /記録/.test(r19.next) && panelFns.length > 0 && !panelFns.some(f => f.startsWith('land.qa')) && /モック/.test(m19.badge) && !m19.ro && !r19.keys.some(k => k === 'cityproto-state-test' || k === 'cityproto-state'),
    { ro: r19, panelFns, mock: m19 });
  await mockSide.ctx.close();
  /* B0-18 direct intents are refused and change nothing */
  const r18 = await p.evaluate(() => { const before = JSON.stringify(CityMap.exportState ? CityMap.exportState() : null), land0 = JSON.stringify(CityMap.getSiteParcels().map(g => g.land)); const B = window.__bridge, kinds = ['devBuy', 'devStart', 'devMerge', 'devPlan', 'nextWeek', 'qaSplit', 'qaDemolish', 'qaSellBuilding', 'qaHalt', 'qaFraud', 'qaFF', 'buy', 'sell', 'loan'];
    const res = kinds.map(k => B.request({ kind: k, devId: 1, siteId: 'Ltyo0', parcelId: 'x' })); return { allRefused: res.every(r => !r.ok && !r.events.length && !r.applied.length), msg: res[0].error, sameLand: JSON.stringify(CityMap.getSiteParcels().map(g => g.land)) === land0, rejected: window.__ro.rejected.length, buttons: null }; });
  const btns = await p.evaluate(async () => { const g = CityMap.getSiteParcels().find(x => x.land && (x.land.phase === 'build' || x.land.phase === 'none')); if (!g) return null; CityMap.focus(g.parcelId); await new Promise(r => setTimeout(r, 700)); const b = document.querySelector('#panel [data-fn="land.progress"]') || document.querySelector('#panel [data-fn="land.info"]'); if (b) b.click(); await new Promise(r => setTimeout(r, 400));
    return { fs: document.getElementById('fs').hidden === false, ops: [...document.querySelectorAll('#fs [data-a]')].map(x => x.dataset.a), ro: !!document.querySelector('#fs .idtab') }; });
  ok('B0-18', '読み取り専用では経済への直接の要求をすべて拒否し、地図も経済も変わらない（操作ボタンも出さない）', r18.allRefused && r18.sameLand && r18.rejected >= 14 && btns && btns.fs && !btns.ops.some(a => /^(week|ldbuy|ldstart|ldmerge|qa)/.test(a)) && btns.ro, Object.assign(r18, { screen: btns }));
  await shot(p, 'B0-RO-function');
  /* B0-23 facility -> function -> back */
  const r23 = await p.evaluate(async () => { const back = document.getElementById('fs-back'); back.click(); await new Promise(r => setTimeout(r, 500)); const panelOpen = !document.getElementById('panel').hidden; const hq = document.querySelector('[data-fn]'); return { fsClosed: document.getElementById('fs').hidden || !document.getElementById('fs').classList.contains('open'), panelOpen }; });
  const r23b = await p.evaluate(() => { const g = window.__bridge.gate(CE.NAV.F['hq.grp']); const v = window.__bridge.gate(CE.NAV.F['land.info']); return { hqLocked: !g.ok, reason: g.reason, infoOpen: v.ok }; });
  ok('B0-23', '施設 → 機能画面 → 戻る（読み取り専用では操作系の機能はロックし理由を表示）', r23.fsClosed && r23.panelOpen && r23b.hqLocked && /読み取り専用/.test(r23b.reason) && r23b.infoOpen, Object.assign(r23, r23b));
  /* B0-13 browser half: unplaced visible in the existing development list */
  const r13 = await p.evaluate(async () => { const g = CityMap.getSiteParcels().find(x => x.land); CityMap.focus(g.parcelId); await new Promise(r => setTimeout(r, 600)); const b = document.querySelector('#panel [data-fn="land.dev"]'); if (b) b.click(); await new Promise(r => setTimeout(r, 400)); const t = document.querySelector('#fs .fs-body, #fs') .innerText; return { hasList: /地図に置けないもの/.test(t), n: (window.__ro.view.alloc.unplaced || []).length, sample: t.slice(t.indexOf('地図に置けない'), t.indexOf('地図に置けない') + 160) }; });
  await shot(p, 'B0-RO-unplaced-list');
  ok('B0-13b', 'unplaced は既存の「開発案件の一覧」から見られる', r13.hasList && r13.n > 0, r13);
  await p.evaluate(() => { document.getElementById('fs-close').click(); });
  /* B0-12 adjacent vs non-adjacent merge (t4): real timeline gives the non-adjacent group; a pre-seeded external table puts both sites on adjacent pool lots */
  const r12 = await p.evaluate(async () => { const G = window.__ro; await G.show('t4-merge', 3); const g = CityMap.getSiteParcels().filter(x => x.land && (x.land.phase === 'group' || x.group)); const nonAdj = { groups: g.length, parcels: g.map(x => x.parcelId) };
    const cands = G.candidates(); const DZ = CE.Rev85RO.DISTRICT_ZONE, set = cands.find(c => c.kind === 'set' && (c.zone === 'res' || (c.zone === null && DZ[c.district] && DZ[c.district].res != null))); if (!set) return { nonAdj, adj: 'no adjacent residential set in the candidates', sets: cands.filter(c => c.kind === 'set').map(c => c.id + ':' + c.district + ':' + c.zone) };
    const fx = window.CE_RO_FIXTURES['t4-merge'].snapshots; const R = CE.Rev85RO; const t0 = R.emptyTable('tokyo', CityMap.getCity().layoutVersion);
    t0.entries['site:Ltyo0'] = { cand: set.parcels[0], parcels: [set.parcels[0]], state: 'reserve', since: 0, last: 0 }; t0.entries['site:Ltyo1'] = { cand: set.parcels[1], parcels: [set.parcels[1]], state: 'reserve', since: 0, last: 0 };
    let table = t0, prev = null, out = null; for (let i = 0; i < fx.length; i++) { out = R.run(fx[i], cands, table, { prevSnap: prev }); table = out.alloc.table; prev = fx[i]; }
    await CityMap.resync(out.land); const a = CityMap.getParcel(set.parcels[0]); const live = CityMap.getSiteParcels().filter(x => x.origin && [].concat(x.origin).some(o => set.parcels.includes(o)));
    return { nonAdj, adjSet: set.id, retired: !!(a && a.retired), merged: live.map(x => ({ id: x.parcelId, origin: x.origin, phase: x.land && x.land.phase })) }; });
  await shot(p, 'B0-RO-merge');
  ok('B0-12', '統合：離れた用地はグループ表示、隣接する区画なら地図上で 1 区画にまとめる（本編の devMerge は隣接を条件にしない）', r12.nonAdj && r12.nonAdj.groups >= 1 && r12.retired && r12.merged && r12.merged.length === 1, r12);
  /* B0-21 browser: duplicate / reverse / resync */
  const r21 = await p.evaluate(async () => { const G = window.__ro; const pic = () => JSON.stringify(CityMap.getSiteParcels().map(g => [g.parcelId, g.land && g.land.phase, g.land && g.land.siteId]).sort()); await G.show('t1-hold-psell', 3); const a = pic(); await G.show('t1-hold-psell', 3); const a2 = pic(); await G.show('t1-hold-psell', 12); const c = pic(); await G.show('t1-hold-psell', 3); const a3 = pic(); return { dup: a === a2, reverse: a === a3, moved: a !== c }; });
  ok('B0-21b', '同じ記録の二重適用・古い記録への戻り・再同期で地図が一致', r21.dup && r21.reverse && r21.moved, r21);
  /* B0-20 browser: broken JSON does not crash and draws nothing wrong */
  const r20 = await p.evaluate(async () => { const G = window.__ro; const a = await G.loadJSON('{broken'); const n1 = CityMap.getSiteParcels().filter(g => g.land && g.land.siteId && /^site:|^prop:/.test(g.land.siteId)).length; const b = await G.loadJSON(JSON.stringify({ week: -3 })); return { a: a && a.error, b: b && b.error, drawnAfterError: n1, alive: !!window.CityMap }; });
  ok('B0-20b', '壊れた JSON を読み込んでも落ちず、誤った絵を出さない', r20.a && r20.b && r20.drawnAfterError === 0 && r20.alive, r20);
  /* B0-16 two save slots never cross (per-slot external tables) */
  const r16 = await p.evaluate(async () => { const G = window.__ro, F = window.CE_RO_FIXTURES; localStorage.removeItem('cityproto-ro-alloc' + CE.STORE);
    const A = F['t1-hold-psell'].snapshots[5], Bs = F['t6-rivals-corporate'].snapshots[7]; await G.loadJSON(JSON.stringify(A)); const tA = JSON.stringify(G.tableFor(A)); await G.loadJSON(JSON.stringify(Bs)); const tB = JSON.stringify(G.tableFor(Bs)); await G.loadJSON(JSON.stringify(A)); const tA2 = JSON.stringify(G.tableFor(A));
    const slots = Object.keys(JSON.parse(localStorage.getItem('cityproto-ro-alloc' + CE.STORE) || '{}')); return { slots, sameA: tA === tA2, differ: tA !== tB }; });
  ok('B0-16', '2 つのセーブ（シード・会社名が違う）の割り当て表が混ざらない', r16.slots.length === 2 && r16.sameA && r16.differ, r16);
  /* states on screen: halt / build / vacant / done at distance (P1) */
  const shots = [['t3-halt-resume', 2, 'B0-RO-halt'], ['t1-hold-psell', 8, 'B0-RO-build'], ['t1-hold-psell', 14, 'B0-RO-done'], ['t1-hold-psell', 15, 'B0-RO-psell'], ['t2-condo-sell', 2, 'B0-RO-sold-at-completion'], ['t6-rivals-corporate', 7, 'B0-RO-corporate']];
  const p1 = [];
  for (const [t, i, n] of shots) { const r = await p.evaluate(async ([t, i]) => { await window.__ro.show(t, i); const g = CityMap.getSiteParcels().filter(x => x.land && x.land.siteId === 'site:Ltyo0')[0] || CityMap.getSiteParcels().find(x => x.land && x.land.siteId); if (g) { CityMap.closePanelQuiet && CityMap.closePanelQuiet(); CityMap.focus(g.parcelId); } await new Promise(r => setTimeout(r, 900)); CityMap.closePanelQuiet && CityMap.closePanelQuiet(); CityMap.zoomBy && CityMap.zoomBy(0.45); await new Promise(r => setTimeout(r, 900));
      const chips = [...document.querySelectorAll('.mk.c-land:not(.hide) .bdg')].map(e => e.textContent); return { chips, phase: g && g.land.phase }; }, [t, i]); await shot(p, n); p1.push({ n, ...r }); }
  const want = { 'B0-RO-halt': /中断/, 'B0-RO-build': /建設中/, 'B0-RO-done': /完成/, 'B0-RO-psell': /売却済/ };
  ok('P1-01', '遠景でも 中断／建設中／完成／売却済 を文字で見分けられる（マーカーの状態チップ）', p1.every(x => !want[x.n] || x.chips.some(c => want[x.n].test(c))), p1);
  /* B0-24 browser: resync time and draw budget in read-only mode */
  const r24 = await p.evaluate(async () => { const G = window.__ro, t = []; for (let i = 0; i < 16; i++) { const t0 = performance.now(); await G.show('t1-hold-psell', i); t.push(performance.now() - t0); } CityMap.fit && CityMap.fit(); await new Promise(r => setTimeout(r, 600)); window.__city.forceDirty && window.__city.forceDirty(); window.__city.render && window.__city.render(); const info = window.__city.renderer.info.render; return { showMsMax: +Math.max(...t).toFixed(1), showMsAvg: +(t.reduce((a, b) => a + b, 0) / t.length).toFixed(1), tris: info.triangles, calls: info.calls }; });
  Object.assign(perf, { roShow: r24 }); T('B0-24b', '読み取り専用の切替時間と描画量（ヘッドレス・CPU 描画の参考値）', r24.tris <= 500000 && r24.calls <= 150 ? '成功' : '失敗', r24);
  ok('ERR', 'ページのエラーなし', errs.length === 0, errs.slice(0, 5));
  await ctx.close(); await b.close();
}

(async () => {
  if (SECTION === 'browser' || SECTION === 'all') await browserTests();
  if (SECTION === 'node' || SECTION === 'all') nodeTests();
  if (SECTION === 'game' || SECTION === 'all') await gameTests();
  if (SECTION === 'all' || SECTION === 'node') T('B0-25', '実機（iPhone / iPad）での確認', '未実施', '実機の性能 JSON を受け取っていないため。CPU 描画の値を実機 FPS とは扱わない');
  if (SECTION === 'all' || SECTION === 'node') { const REG = process.env.REG; const rd = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } };
    const q4 = REG && rd(path.join(REG, 'qa-report.json')), q3 = REG && rd(path.join(REG, 'reg3', 'qa-report.json'));
    if (!q4 || !q3) T('B0-26', 'qa4 / qa3 の回帰', '未実施', 'REG に qa4 と qa3 の結果がない');
    else { /* both reports are objects keyed by test id ({id: {result}}); an empty count must not pass */
      const rows = r => Array.isArray(r) ? r : Array.isArray(r.results) ? r.results : Object.values(r).filter(x => x && typeof x === 'object' && 'result' in x);
      const cnt = r => rows(r).reduce((m, x) => (m[x.result || x.status] = (m[x.result || x.status] || 0) + 1, m), {}); const c4 = cnt(q4), c3 = cnt(q3);
      const total = c => Object.values(c).reduce((a, b) => a + b, 0), bad = c => Object.keys(c).filter(k => /失敗|fail|FAIL|エラー/.test(k)).reduce((a, k) => a + c[k], 0);
      ok('B0-26', 'qa4 / qa3 の回帰（失敗 0）', total(c4) > 0 && total(c3) > 0 && !bad(c4) && !bad(c3), { qa4: c4, qa3: c3 }); } }
  const c = results.reduce((m, r) => (m[r.status] = (m[r.status] || 0) + 1, m), {}); console.log('SUMMARY', JSON.stringify(c)); fs.writeFileSync(repFile, JSON.stringify({ section: SECTION, when: new Date().toISOString(), summary: c, results, perf }, null, 1));
})().catch(e => { console.error('FATAL', e); process.exit(1); });

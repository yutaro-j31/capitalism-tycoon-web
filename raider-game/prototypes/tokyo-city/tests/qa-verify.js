#!/usr/bin/env node
/* Phase 5F — is this run a COMPLETE regression of the build that is on disk?   node tests/qa-verify.js <run dir> [--manifest file]
   It fails (exit 1) on: a step that did not run, crashed or exited non-zero; a missing or unreadable report; a report older than the run;
   a test id that is missing, unknown or reported twice; a status other than the one in the manifest (失敗, or a NEW 未実施/未確認);
   log lines and report rows that disagree; a BUILD.txt that does not match the files on disk or the comparison builds.
   The only non-passes it accepts are the entries of the manifest's `notPassedAllowed` (real devices, B204, B206-EQ3). */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..'), { stepsOf, readRun } = require('./qa-reports.js');
const sha = f => { try { return crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'); } catch (e) { return null; } };
function verify(run, opt) {
  opt = opt || {}; const problems = [], P = s => problems.push(s);
  const manifest = JSON.parse(fs.readFileSync(opt.manifest || path.join(ROOT, 'docs/QA-MANIFEST-5F.json'), 'utf8'));
  let meta = null; try { meta = JSON.parse(fs.readFileSync(path.join(run, 'run.json'), 'utf8')); } catch (e) { P('run.json is missing or unreadable (the run did not finish, or this is not a runner directory)'); }
  const only = opt.partial || null, wantSteps = stepsOf(run).filter(S => !only || only.includes(S.step)), suiteOf = {}; for (const S of wantSteps) suiteOf[S.step] = S.suite;
  if (meta) { if (!meta.complete) P('run.json says the run is not complete (interrupted)');
    for (const S of wantSteps) { const r = meta.steps && meta.steps[S.step]; if (!r) P(`step ${S.step} did not run`); else if (r.exit !== 0) P(`step ${S.step} exited with ${r.exit}${r.signal ? ' (' + r.signal + ')' : ''}`); }
    /* the build: what the run recorded before the suites ran == what is on disk now == what the manifest was made for */
    const now = { map: sha(path.join(ROOT, 'dist/tokyo-city.html')), bridge: sha(path.join(ROOT, 'dist/atlas-rev85-bridge.html')) };
    if (!opt.skipDisk) for (const k of ['map', 'bridge']) if (meta.build[k] !== now[k]) P(`build mismatch: ${k} in the run is ${String(meta.build[k]).slice(0, 12)}…, on disk ${String(now[k]).slice(0, 12)}…`);
    for (const [k, v] of Object.entries(manifest.build || {})) if (meta.build[k] !== v) P(`build mismatch: ${k} is ${String(meta.build[k]).slice(0, 12)}…, the manifest expects ${v.slice(0, 12)}…`);
    if (meta.fixtures && meta.fixtures.before !== meta.fixtures.after) P('the fixtures changed during the run');
    if (meta.protectedAfter) for (const k of ['index', 'map', 'bridge', 'rev85']) if (meta.protectedAfter[k] !== meta.build[k]) P(`a protected file changed during the run: ${k}`);
    const bt = fs.existsSync(path.join(run, 'BUILD.txt')) ? fs.readFileSync(path.join(run, 'BUILD.txt'), 'utf8') : ''; if (!bt.includes(meta.build.map) || !bt.includes(meta.build.bridge) || !bt.includes(meta.runId)) P('BUILD.txt does not belong to this run'); }
  const steps = readRun(run), started = meta ? Date.parse(meta.startedAt) : 0, seen = [], count = {};
  for (const S of wantSteps) { const st = steps[S.step];
    if (st.missing) { P(`report missing: ${S.report}`); continue; } if (st.broken) { P(`report unreadable: ${S.report} (${st.broken})`); continue; }
    if (meta && st.mtimeMs < started - 1000) P(`report older than the run (an old log?): ${S.report}`);
    if (meta && meta.steps[S.step]) { const rec = (meta.steps[S.step].reports || []).find(r => r.file === S.report); if (!rec || rec.sha256 !== sha(st.file)) P(`report changed after its step ended: ${S.report}`); }
    const ids = st.rows.map(r => r.id), dup = ids.filter((x, i) => ids.indexOf(x) !== i); if (dup.length) P(`${S.step}: test id reported twice in the report: ${[...new Set(dup)].join(', ')}`);
    /* log lines vs report rows */
    if (!st.log) P(`log missing: ${S.step}.log`);
    else if (S.kind === 'qa3') { if (st.log.length !== st.rows.length) P(`${S.step}: ${st.log.length} verdict lines in the log, ${st.rows.length} rows in the report`);
      const c = s => st.log.filter(l => l.status === s).length, d = s => st.rows.filter(r => r.status === s).length; for (const s of ['成功', '失敗', '未検証']) if (c(s) !== d(s)) P(`${S.step}: log has ${c(s)} × ${s}, report has ${d(s)}`); }
    else { const lid = st.log.map(l => l.id), ldup = lid.filter((x, i) => lid.indexOf(x) !== i); if (ldup.length) P(`${S.step}: test id printed twice in the log: ${[...new Set(ldup)].join(', ')}`);
      for (const l of st.log) { const r = st.rows.find(x => x.id === l.id); if (!r) P(`${S.step}: ${l.id} is in the log but not in the report`); else if (r.status !== l.status) P(`${S.step}: ${l.id} is ${l.status} in the log, ${r.status} in the report`); }
      for (const r of st.rows) if (!lid.includes(r.id)) P(`${S.step}: ${r.id} is in the report but not in the log`); }
    for (const r of st.rows) seen.push(r); }
  { const ks = seen.map(r => r.suite + ' ' + r.id), d2 = ks.filter((x, i) => ks.indexOf(x) !== i); if (d2.length) P('test reported by two steps: ' + [...new Set(d2)].join(', ')); }
  /* every manifest item exactly once, with the expected status; nothing else */
  const key = r => r.suite + '\u0001' + r.id, mstep = m => wantSteps.some(S => S.suite === m.suite), got = new Map(seen.map(r => [key(r), r]));
  for (const m of manifest.items) { if (only && !mstep(m)) continue; const r = got.get(key(m));
    if (!r) { P(`missing test: ${m.step} ${m.id}`); continue; }
    count[r.status] = (count[r.status] || 0) + 1;
    if (r.status !== m.status) P(`${m.step} ${m.id}: ${r.status}, the manifest expects ${m.status}` + (m.status === '成功' ? '' : ' (a known non-pass must stay what it is; it is not re-classified here)'));
    if (r.status !== '成功' && !(manifest.notPassedAllowed || []).some(a => (a.suite || a.step) === m.suite && a.id === m.id && a.status === r.status)) P(`${m.step} ${m.id}: ${r.status} is not on the allow-list`); }
  const known = new Set(manifest.items.map(key)); for (const r of seen) if (!known.has(key(r))) P(`unknown test (not in the manifest): ${r.step} ${r.id} ${r.status}`);
  const summary = { tests: seen.length, 成功: count['成功'] || 0, 失敗: count['失敗'] || 0, 未実施: count['未実施'] || 0, 未確認: (count['未確認'] || 0) + (count['未検証'] || 0) };
  const full = !only && summary.tests === manifest.items.length;
  return { ok: problems.length === 0 && full, partialOk: problems.length === 0, partial: !!only, summary, expected: manifest.totals, problems, run: path.relative(ROOT, run), checkedAt: new Date().toISOString() };
}
module.exports = { verify };
if (require.main === module) { const run = process.argv[2]; if (!run) { console.error('usage: node tests/qa-verify.js <run dir> [--skip-disk]'); process.exit(2); }
  const mi = process.argv.indexOf('--manifest'), v = verify(path.resolve(run), { manifest: mi > 0 ? process.argv[mi + 1] : null, skipDisk: process.argv.includes('--skip-disk') });
  console.log(JSON.stringify(v.summary), v.ok ? 'COMPLETE REGRESSION OK' : 'NOT OK'); for (const p of v.problems) console.log('  problem: ' + p); process.exit(v.ok ? 0 : 1); }

#!/usr/bin/env node
/* Phase 5F (F5-09) — does tests/qa-verify.js catch a broken run?   node tests/qa-verify-selftest.js <a complete, good run dir> [--out file]
   The good run is copied (reports, logs, run.json, BUILD.txt; not the images) into a temp directory, one fault is planted per case,
   and the verifier must (a) accept the untouched copy and (b) reject every faulty copy WITH a problem line that names the fault.
   The original run directory is never written to. */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const { verify } = require('./qa-verify.js'), { STEPS } = require('./qa-reports.js');
const good = path.resolve(process.argv[2] || ''), outFile = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : null;
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const copy = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-verify-')); const walk = rel => { for (const e of fs.readdirSync(path.join(good, rel), { withFileTypes: true })) { const r = path.join(rel, e.name);
      if (e.isDirectory()) { fs.mkdirSync(path.join(d, r), { recursive: true }); walk(r); } else if (/\.(json|log|txt|csv|tsv|jsonl)$/.test(e.name)) { fs.copyFileSync(path.join(good, r), path.join(d, r)); const s = fs.statSync(path.join(good, r)); fs.utimesSync(path.join(d, r), s.atime, s.mtime); } } }; walk(''); return d; };
const J = f => JSON.parse(fs.readFileSync(f, 'utf8')), W = (f, o) => fs.writeFileSync(f, JSON.stringify(o, null, 1));
/* after an edit that the step itself "made", the recorded report hash is refreshed so that ONLY the planted fault is left to find */
const rehash = (d, step) => { const m = J(path.join(d, 'run.json')); for (const r of m.steps[step].reports) r.sha256 = sha(path.join(d, r.file)); W(path.join(d, 'run.json'), m); };
const rep = (d, step) => path.join(d, STEPS.find(s => s.step === step).report);
const CASES = [
  ['report missing (suite crashed before writing)', /report missing/, d => fs.unlinkSync(rep(d, 'qa5d'))],
  ['report unreadable (truncated JSON)', /unreadable/, d => { fs.writeFileSync(rep(d, 'qa5h'), fs.readFileSync(rep(d, 'qa5h'), 'utf8').slice(0, 500)); rehash(d, 'qa5h'); }],
  ['a test failed (report and log say 失敗)', /E06a: 失敗/, d => { const f = rep(d, 'qa5e-save'), j = J(f); j.results.find(r => r.id === 'E06a').status = '失敗'; W(f, j); rehash(d, 'qa5e-save'); const l = path.join(d, 'qa5e-save.log'); fs.writeFileSync(l, fs.readFileSync(l, 'utf8').replace(/^E06a 成功 /m, 'E06a 失敗 ')); }],
  ['report edited to 成功 after the step ended (log still says 失敗)', /changed after its step ended|is 失敗 in the log/, d => { const l = path.join(d, 'qa5c.log'); fs.writeFileSync(l, fs.readFileSync(l, 'utf8').replace(/^G301 成功 /m, 'G301 失敗 ')); }],
  ['a test is missing from the report', /missing test: qa5b B101/, d => { const f = rep(d, 'qa5b'), j = J(f); j.results = j.results.filter(r => r.id !== 'B101'); W(f, j); rehash(d, 'qa5b'); const l = path.join(d, 'qa5b.log'); fs.writeFileSync(l, fs.readFileSync(l, 'utf8').split('\n').filter(x => !/^B101 /.test(x)).join('\n')); }],
  ['a test id reported twice', /reported twice|printed twice/, d => { const f = rep(d, 'qa5'), j = J(f); j.results.push(Object.assign({}, j.results[0])); W(f, j); rehash(d, 'qa5'); const l = path.join(d, 'qa5.log'), t = fs.readFileSync(l, 'utf8'), first = t.split('\n').find(x => /^\S+ 成功 /.test(x)); fs.writeFileSync(l, t + first + '\n'); }],
  ['qa4 (report keyed by id) printed a verdict twice', /printed twice/, d => { const l = path.join(d, 'qa4.log'), t = fs.readFileSync(l, 'utf8'); fs.writeFileSync(l, t + t.split('\n').find(x => /^PASS LAND-01 /.test(x)) + '\n'); }],
  ['an unknown test id appears', /unknown test/, d => { const f = rep(d, 'qa5d'), j = J(f); j.results.push({ id: 'G999', name: 'x', status: '成功', detail: {} }); W(f, j); rehash(d, 'qa5d'); fs.appendFileSync(path.join(d, 'qa5d.log'), 'G999 成功 x\n'); }],
  ['a passing test became 未実施 (a new not-run)', /G317: 未実施/, d => { const f = rep(d, 'qa5c'), j = J(f); j.results.find(r => r.id === 'G317').status = '未実施'; W(f, j); rehash(d, 'qa5c'); const l = path.join(d, 'qa5c.log'); fs.writeFileSync(l, fs.readFileSync(l, 'utf8').replace(/^G317 成功 /m, 'G317 未実施 ')); }],
  ['a known 未確認 was re-classified as 成功', /B204: 成功, the manifest expects 未確認/, d => { const f = rep(d, 'qa5b'), j = J(f); j.results.find(r => r.id === 'B204').status = '成功'; W(f, j); rehash(d, 'qa5b'); const l = path.join(d, 'qa5b.log'); fs.writeFileSync(l, fs.readFileSync(l, 'utf8').replace(/^B204 未確認 /m, 'B204 成功 ')); }],
  ['qa3 lost a row', /verdict lines in the log|missing test: qa3/, d => { const f = rep(d, 'qa3'), j = J(f), k = Object.keys(j).find(x => j[x].result === '成功'); delete j[k]; W(f, j); rehash(d, 'qa3'); }],
  ['a step exited non-zero', /step qa5h exited with 1/, d => { const m = J(path.join(d, 'run.json')); m.steps.qa5h.exit = 1; W(path.join(d, 'run.json'), m); }],
  ['a step did not run', /step qa3 did not run/, d => { const m = J(path.join(d, 'run.json')); delete m.steps.qa3; W(path.join(d, 'run.json'), m); }],
  ['the run was interrupted', /not complete/, d => { const m = J(path.join(d, 'run.json')); m.complete = false; W(path.join(d, 'run.json'), m); }],
  ['a report from an older run was left in place', /older than the run/, d => { const f = rep(d, 'qa5d'), t = new Date(Date.parse(J(path.join(d, 'run.json')).startedAt) - 3600e3); fs.utimesSync(f, t, t); }],
  ['the build under test is not the expected build', /build mismatch: bridge/, d => { const m = J(path.join(d, 'run.json')); m.build.bridge = '0'.repeat(64); W(path.join(d, 'run.json'), m); }],
  ['the comparison build is not the expected one', /build mismatch: prevBridge/, d => { const m = J(path.join(d, 'run.json')); m.build.prevBridge = 'f'.repeat(64); W(path.join(d, 'run.json'), m); }],
  ['BUILD.txt belongs to another run', /BUILD.txt does not belong/, d => fs.writeFileSync(path.join(d, 'BUILD.txt'), 'some other run\n')],
  ['run.json is missing', /run.json is missing/, d => fs.unlinkSync(path.join(d, 'run.json'))],
];
const rows = []; let bad = 0;
{ const d = copy(), v = verify(d, { skipDisk: true }); rows.push({ case: 'untouched copy of the good run', expect: 'accepted', ok: v.ok, summary: v.summary, problems: v.problems.slice(0, 5) }); if (!v.ok) bad++; fs.rmSync(d, { recursive: true, force: true }); }
for (const [name, re, plant] of CASES) { const d = copy(); let err = null; try { plant(d); } catch (e) { err = String(e.message); }
  const v = verify(d, { skipDisk: true }), named = v.problems.some(p => re.test(p)), ok = !err && !v.ok && named;
  rows.push({ case: name, expect: 'rejected, naming the fault', ok, rejected: !v.ok, named, plantError: err, problems: v.problems.slice(0, 4) }); if (!ok) bad++; fs.rmSync(d, { recursive: true, force: true }); }
for (const r of rows) console.log((r.ok ? 'OK   ' : 'BAD  ') + r.case + (r.ok ? '' : '  ' + JSON.stringify(r).slice(0, 400)));
console.log(`${rows.length - bad}/${rows.length} cases behave as required; original run untouched: ${good}`);
if (outFile) fs.writeFileSync(outFile, JSON.stringify({ goodRun: good, when: new Date().toISOString(), cases: rows }, null, 1));
process.exit(bad ? 1 : 0);

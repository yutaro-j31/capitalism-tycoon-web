/* Phase 5F — read the reports and logs of one regression run (the layout tests/run-all.js writes; shots/v5e2/reg has the same layout).
   One row per test: { suite, step, id, title, status, detail }. status is normalised to 成功 / 失敗 / 未実施 / 未確認 / 未検証 (the words the suites print). */
'use strict';
const fs = require('fs'), path = require('path');
const STEPS = [ /* step, suite, report (relative to the run directory), log, kind */
  ['qa5e-alloc', 'qa5e', 'qa5e/qa5e-report-alloc.json', 'results'], ['qa5e-look', 'qa5e', 'qa5e/qa5e-report-look.json', 'results'],
  ['qa5e-long', 'qa5e', 'qa5e/qa5e-report-long.json', 'results'], ['qa5e-save', 'qa5e', 'qa5e/qa5e-report-save.json', 'results'],
  ['qa5h', 'qa5h', 'qa5h/qa5h-report.json', 'results'], ['qa5c', 'qa5c', 'qa5c/qa5c-report.json', 'results'], ['qa5d', 'qa5d', 'qa5d/qa5d-report.json', 'results'],
  ['qa3', 'qa3', 'reg3/qa-report.json', 'qa3'], ['qa4', 'qa4', 'qa-report.json', 'qa4'],
  ['qa5', 'qa5', 'qa5/qa5-report.json', 'results'], ['qa5b', 'qa5b', 'qa5b/qa5b-report.json', 'results'],
  ['qa5b-browser', 'qa5b', 'qa5b/qa5b-report-browser.json', 'results'], ['qa5b-node', 'qa5b', 'qa5b/qa5b-report-node.json', 'results'], /* qa5b in two processes (tests/run-all.js ALT) */
  ['qa6a', 'qa6a', 'qa6a/qa6a-report-short.json', 'results'], ['qa6a-long', 'qa6a', 'qa6a/qa6a-report-long.json', 'results'], /* Phase 6A (N08 is its own step) */
  ['qa6b', 'qa6b', 'qa6b/qa6b-report-short.json', 'results'], ['qa6b-long', 'qa6b', 'qa6b/qa6b-report-long.json', 'results'], /* Phase 6B (P08 is its own step) */
  ['qa6c', 'qa6c', 'qa6c/qa6c-report-short.json', 'results'], ['qa6c-long', 'qa6c', 'qa6c/qa6c-report-long.json', 'results'], /* Phase 6C (Q08 is its own step) */
  ['qa7', 'qa7', 'qa7/qa7-report-short.json', 'results'], ['qa7-long', 'qa7', 'qa7/qa7-report-long.json', 'results'], /* Phase 7 (S08 is its own step) */
].map(([step, suite, report, kind]) => ({ step, suite, report, kind }));
const WORD = { PASS: '成功', FAIL: '失敗', NOTRUN: '未実施', UNVERIFIED: '未検証' };
function readStep(run, S) {
  const f = path.join(run, S.report); if (!fs.existsSync(f)) return { missing: true, file: f, rows: [] };
  let j; try { j = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return { broken: e.message, file: f, rows: [] }; }
  let rows;
  if (S.kind === 'results') rows = (j.results || []).map(r => ({ id: r.id, title: r.name, status: r.status, detail: r.detail }));
  else if (S.kind === 'qa4') rows = Object.values(j).map(r => ({ id: r.id, title: r.title, status: r.result, detail: r.actual, steps: r.steps, expected: r.expected, shots: r.shots }));
  else rows = Object.entries(j).filter(([k, r]) => r && r.result).map(([k, r]) => ({ id: k, title: k, status: r.result, detail: r.detail })); /* qa3 also stores data entries (no result): they are not tests */
  return { file: f, mtimeMs: fs.statSync(f).mtimeMs, rows: rows.map(r => Object.assign({ suite: S.suite, step: S.step }, r)), raw: j };
}
/* the verdict lines a suite printed: an independent count (a report keyed by id cannot show that an id was reported twice) */
function readLog(run, S, logName) {
  const f = path.join(run, (logName || S.step) + '.log'); if (!fs.existsSync(f)) return null; const out = [];
  for (const l of fs.readFileSync(f, 'utf8').split('\n')) { let m;
    if (S.kind === 'results') { if ((m = /^(\S+) (成功|失敗|未実施|未確認|未検証) /.exec(l))) out.push({ id: m[1], status: m[2] }); }
    else if (S.kind === 'qa4') { if ((m = /^(PASS|FAIL|NOTRUN) (\S+) /.exec(l))) out.push({ id: m[2], status: WORD[m[1]] }); }
    else if ((m = /^(PASS|FAIL|UNVERIFIED) (.*)$/.exec(l))) out.push({ line: m[2], status: WORD[m[1]] }); }
  return out;
}
/* the steps of a run: what run.json says its plan was; without run.json (shots/v5e2/reg) the Fix2 steps */
const ALT = ['qa5b-browser', 'qa5b-node'];
function stepsOf(run) { let lanes = null; try { lanes = JSON.parse(fs.readFileSync(path.join(run, 'run.json'), 'utf8')).lanes.flat(); } catch (e) { }
  return STEPS.filter(S => lanes ? lanes.includes(S.step) : !ALT.includes(S.step)); }
function readRun(run) { const steps = {}; for (const S of stepsOf(run)) steps[S.step] = Object.assign({ S }, readStep(run, S), { log: readLog(run, S) }); return steps; }
module.exports = { STEPS, stepsOf, readStep, readLog, readRun };

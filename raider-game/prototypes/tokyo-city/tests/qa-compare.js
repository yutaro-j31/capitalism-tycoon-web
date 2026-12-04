#!/usr/bin/env node
/* Phase 5F — compare everything two runs RECORDED, not just their pass counts.
   node tests/qa-compare.js <run A> <run B> [--volatile docs/QA-VOLATILE-5F.json] [--learn out.json] [--out file]
   Every report is flattened to (path -> value): the status and the whole detail of each test, and the suite's extra data (checkpoint rows,
   economy hashes, placements, storage operations ...). Array positions are kept (order matters); results are keyed by test id.
   A path that differs is either VOLATILE — it differs between two runs of the SAME untouched scripts on the same build, listed with a reason in
   the volatile file (wall-clock times, dates, random lineage ids, heap sizes) — or it is an UNEXPLAINED difference and the exit code is 1.
   --learn writes the generalised paths that differ (indices -> *): used once, on two runs of the Fix2 scripts, to derive the volatile list. */
'use strict';
const fs = require('fs'), path = require('path'), { STEPS, readStep } = require('./qa-reports.js');
const argv = process.argv.slice(2), opt = k => argv.includes('--' + k) ? argv[argv.indexOf('--' + k) + 1] : null;
const A = path.resolve(argv[0] || ''), B = path.resolve(argv[1] || ''), ROOT = path.resolve(__dirname, '..');
const volFile = opt('volatile') || path.join(ROOT, 'docs/QA-VOLATILE-5F.json'), VOL = fs.existsSync(volFile) ? JSON.parse(fs.readFileSync(volFile, 'utf8')).paths : [];
const volRe = VOL.map(v => ({ re: new RegExp('^' + v.path.split('*').map(s => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*') + (v.deep ? '(/.*)?' : '') + '$'), v }));
const flat = (o, p, out) => { if (o === null || typeof o !== 'object') { out.set(p, o === undefined ? '(undefined)' : o); return; } const ks = Array.isArray(o) ? o.map((_, i) => i) : Object.keys(o); if (!ks.length) out.set(p, Array.isArray(o) ? '[]' : '{}'); for (const k of ks) flat(o[k], p + '/' + k, out); };
/* a report as one tree: tests by id (not by position: the position is the order the cases finished in), the rest as written */
const tree = (S, st) => { const t = { tests: {} }; for (const r of st.rows) t.tests[r.id] = { status: r.status, title: r.title, detail: r.detail, steps: r.steps, expected: r.expected, shots: r.shots };
  if (S.kind === 'results') { for (const [k, v] of Object.entries(st.raw)) if (k !== 'results') t[k] = v; } else if (S.kind === 'qa3') { t.data = {}; for (const [k, v] of Object.entries(st.raw)) if (!v || !v.result) t.data[k] = v; } return t; };
const gen = p => p.split('/').map(s => /^\d+$/.test(s) ? '*' : s).join('/');
const diffs = [], learned = new Map(); let compared = 0, same = 0;
for (const S of STEPS) { const a = readStep(A, S), b = readStep(B, S);
  if (a.missing || b.missing || a.broken || b.broken) { diffs.push({ step: S.step, path: '(report)', a: a.missing ? 'missing' : a.broken || 'ok', b: b.missing ? 'missing' : b.broken || 'ok', volatile: false }); continue; }
  const fa = new Map(), fb = new Map(); flat(tree(S, a), '', fa); flat(tree(S, b), '', fb);
  for (const k of new Set([...fa.keys(), ...fb.keys()])) { compared++; const x = fa.has(k) ? fa.get(k) : '(absent)', y = fb.has(k) ? fb.get(k) : '(absent)'; if (x === y) { same++; continue; }
    const full = S.step + k, g = gen(full), hit = volRe.find(r => r.re.test(g)); const L = learned.get(g) || learned.set(g, { path: g, n: 0, example: [x, y] }).get(g); L.n++;
    diffs.push({ step: S.step, path: k, a: x, b: y, volatile: !!hit, why: hit ? hit.v.why : undefined }); } }
const un = diffs.filter(d => !d.volatile), vol = diffs.filter(d => d.volatile);
const short = v => { const s = typeof v === 'string' ? v : JSON.stringify(v); return s.length > 140 ? s.slice(0, 140) + '…' : s; };
console.log(`compared ${compared} recorded values in ${STEPS.length} reports: ${same} identical, ${vol.length} volatile (explained), ${un.length} UNEXPLAINED`);
const byPath = new Map(); for (const d of un) { const g = gen(d.step + d.path); (byPath.get(g) || byPath.set(g, []).get(g)).push(d); }
for (const [g, l] of [...byPath].slice(0, 60)) console.log(`  ${g}  ×${l.length}  A=${short(l[0].a)}  B=${short(l[0].b)}`);
if (opt('learn')) fs.writeFileSync(opt('learn'), JSON.stringify([...learned.values()].map(l => ({ path: l.path, n: l.n, a: short(l.example[0]), b: short(l.example[1]) })), null, 1));
if (opt('out')) fs.writeFileSync(opt('out'), JSON.stringify({ a: path.relative(ROOT, A), b: path.relative(ROOT, B), volatileFile: path.relative(ROOT, volFile), compared, identical: same, volatile: vol.length, unexplained: un.length,
  volatileByReason: vol.reduce((m, d) => (m[d.why] = (m[d.why] || 0) + 1, m), {}), unexplainedList: un.slice(0, 500).map(d => ({ step: d.step, path: d.path, a: short(d.a), b: short(d.b) })) }, null, 1));
process.exit(un.length ? 1 : 0);

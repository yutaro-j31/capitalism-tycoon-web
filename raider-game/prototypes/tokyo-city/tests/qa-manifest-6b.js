#!/usr/bin/env node
/* Phase 6B — build docs/QA-MANIFEST-6B.json BEFORE the 6B regression runs (the expectations are not learned from the run under test).
   = the Phase 6A manifest's 259 items with the SAME expected statuses and allow-list (nothing removed, nothing re-classified)
   + the Phase 6B tests P01-P13 of tests/qa6b.js, every one expected 成功 (P08 is its own runner step, qa6b-long)
   + the builds of this tree (dist/) and the comparison builds given in the environment (as the runner records them).
   node tests/qa-manifest-6b.js [--out file]
   env: REV85, PREV_BRIDGE, PREV_MAP, PREV5E_BRIDGE, PREV5F_BRIDGE, TOKYO_REF_MAP, PREV6A_BRIDGE, REF6A_MAP (the same files the regression will use) */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..'), h = s => crypto.createHash('sha256').update(s).digest('hex'), sha = f => { try { return h(fs.readFileSync(f)); } catch (e) { return null; } };
const args = process.argv.slice(2), out = args.includes('--out') ? args[args.indexOf('--out') + 1] : path.join(ROOT, 'docs/QA-MANIFEST-6B.json');
const base = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/QA-MANIFEST-6A.json'), 'utf8'));
const env = k => process.env[k] ? sha(process.env[k]) : null;
const build = { map: sha(path.join(ROOT, 'dist/tokyo-city.html')), bridge: sha(path.join(ROOT, 'dist/atlas-rev85-bridge.html')), prevBridge: env('PREV_BRIDGE'), prevMap: env('PREV_MAP'), prev5eBridge: env('PREV5E_BRIDGE'), prev5fBridge: env('PREV5F_BRIDGE'), tokyoRefMap: env('TOKYO_REF_MAP'), prev6aBridge: env('PREV6A_BRIDGE'), ref6aMap: env('REF6A_MAP'), rev85: env('REV85') };
for (const [k, v] of Object.entries(build)) if (!v) { console.error('missing build input: ' + k + ' (set the environment as for the regression)'); process.exit(2); }
/* the qa6b reporting calls: ok('Pxx', ...) / T('Pxx', ...) */
const src = fs.readFileSync(path.join(ROOT, 'tests/qa6b.js'), 'utf8'), N = [];
const re = /\b(ok|T)\('(P\d\d)',\s*(['`])((?:[^\\]|\\.)*?)\3/g; let m;
while ((m = re.exec(src))) { const id = m[2]; if (id === 'P99') continue;
  const line = src.slice(0, m.index).split('\n').length, text = src.slice(m.index, src.indexOf('\n', m.index));
  const prev = N.find(x => x.id === id); const a = { file: 'tests/qa6b.js', line, sha256: h(text), text: text.slice(0, 400) };
  if (prev) prev.assertion.push(a); else N.push({ suite: 'qa6b', step: id === 'P08' ? 'qa6b-long' : 'qa6b', id, title: m[4].replace(/\$\{[^}]*\}/g, '…'), status: '成功', assertion: [a] }); }
const want = ['P01', 'P02', 'P03', 'P04', 'P05', 'P06', 'P07', 'P08', 'P09', 'P10', 'P11', 'P12', 'P13'];
const ids = N.map(x => x.id).sort(); if (ids.join() !== want.join()) { console.error('qa6b ids found: ' + ids.join()); process.exit(3); }
const items = base.items.map(x => Object.assign({}, x)).concat(N.sort((a, b) => a.id.localeCompare(b.id)));
const totals = { tests: items.length }; for (const s of ['成功', '失敗', '未実施', '未確認']) totals[s] = items.filter(x => x.status === s || (s === '未確認' && x.status === '未検証')).length;
const bySuite = {}; for (const x of items) { const b = bySuite[x.suite] || (bySuite[x.suite] = { tests: 0 }); b.tests++; b[x.status] = (b[x.status] || 0) + 1; }
const man = { title: 'Phase 6B QA manifest (6A items + qa6b P01-P13)', generatedAt: new Date().toISOString(), generatedFrom: 'docs/QA-MANIFEST-6A.json + tests/qa6b.js (expectations written before the 6B regression)',
  base6A: { file: 'docs/QA-MANIFEST-6A.json', sha256: sha(path.join(ROOT, 'docs/QA-MANIFEST-6A.json')), items: base.items.length, totals: base.totals },
  build, totals, bySuite, notPassedAllowed: base.notPassedAllowed,
  parameters: Object.assign({}, base.parameters, { 'qa6b long (P08)': { seeds: [777, 2468, 9001, 12345, 31337], weeks: 520, checkpoints: [52, 156, 520], cities: ['tyo', 'nyc', 'hkg'], builds: ['GAME (this build)', 'PREV6A_BRIDGE (Phase 6A), same seeds: economy hash equal at every checkpoint'] }, 'qa6b P02': { builds: ['REF6A_MAP (the Phase 6A map): Tokyo and New York worlds equal record for record, candidates equal'] } }),
  changedIn6A: base.changedIn6A,
  changedIn6B: [
    { step: 'qa5b-browser', id: 'C02', why: 'Hong Kong has a map now: built cities 3 (tyo, nyc, hkg), the site is taken from a city still without a map; the title says 26 cities, 23 without a map' },
    { step: 'qa5b-browser', id: 'C01', why: 'record only (not judged): unplacedTokyo no longer counts the other map cities\' sites (other-map-city), as found in 6A (docs/PHASE6A.md §8)' },
    { step: 'qa5b-browser', id: 'B101 (harness)', why: 'openFnBtn waits for the panel button to be visible before the same click (fast-1 timed out once under parallel load; the step passed alone). No assertion changed; an invisible button still fails B101' },
    { step: 'qa5c', id: '(long-run records)', why: 'record only (not judged): the same unplacedTokyo correction' } ],
  notes: ['Statuses and the allow-list are the 6A ones (= 5F); no item removed or re-classified.', 'qa6a / qa6b numbers about rendering are SwiftShader values, not device values.'],
  items };
fs.writeFileSync(out, JSON.stringify(man, null, 1) + '\n'); console.log('wrote', path.relative(ROOT, out), JSON.stringify(totals));

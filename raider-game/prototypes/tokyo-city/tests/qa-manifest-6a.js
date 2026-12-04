#!/usr/bin/env node
/* Phase 6A — build docs/QA-MANIFEST-6A.json BEFORE the 6A regression runs (the expectations are not learned from the run under test).
   = the Phase 5F manifest's 247 items with the SAME expected statuses and allow-list (nothing removed, nothing re-classified)
   + the Phase 6A tests N01-N12 of tests/qa6a.js, every one expected 成功 (N08 is its own runner step, qa6a-long)
   + the builds of this tree (dist/) and the comparison builds given in the environment (as the runner records them).
   node tests/qa-manifest-6a.js [--out file]
   env: REV85, PREV_BRIDGE, PREV_MAP, PREV5E_BRIDGE, PREV5F_BRIDGE, TOKYO_REF_MAP (the same files the regression will use) */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..'), h = s => crypto.createHash('sha256').update(s).digest('hex'), sha = f => { try { return h(fs.readFileSync(f)); } catch (e) { return null; } };
const args = process.argv.slice(2), out = args.includes('--out') ? args[args.indexOf('--out') + 1] : path.join(ROOT, 'docs/QA-MANIFEST-6A.json');
const base = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/QA-MANIFEST-5F.json'), 'utf8'));
const env = k => process.env[k] ? sha(process.env[k]) : null;
const build = { map: sha(path.join(ROOT, 'dist/tokyo-city.html')), bridge: sha(path.join(ROOT, 'dist/atlas-rev85-bridge.html')), prevBridge: env('PREV_BRIDGE'), prevMap: env('PREV_MAP'), prev5eBridge: env('PREV5E_BRIDGE'), prev5fBridge: env('PREV5F_BRIDGE'), tokyoRefMap: env('TOKYO_REF_MAP'), rev85: env('REV85') };
for (const [k, v] of Object.entries(build)) if (!v) { console.error('missing build input: ' + k + ' (set the environment as for the regression)'); process.exit(2); }
/* the qa6a reporting calls: ok('Nxx', ...) / T('Nxx', ...) */
const src = fs.readFileSync(path.join(ROOT, 'tests/qa6a.js'), 'utf8'), N = [];
const re = /\b(ok|T)\('(N\d\d)',\s*(['`])((?:[^\\]|\\.)*?)\3/g; let m;
while ((m = re.exec(src))) { const id = m[2]; if (id === 'N99') continue;
  const line = src.slice(0, m.index).split('\n').length, text = src.slice(m.index, src.indexOf('\n', m.index));
  const prev = N.find(x => x.id === id); const a = { file: 'tests/qa6a.js', line, sha256: h(text), text: text.slice(0, 400) };
  if (prev) prev.assertion.push(a); else N.push({ suite: 'qa6a', step: id === 'N08' ? 'qa6a-long' : 'qa6a', id, title: m[4].replace(/\$\{[^}]*\}/g, '…'), status: '成功', assertion: [a] }); }
const want = ['N01', 'N02', 'N03', 'N04', 'N05', 'N06', 'N07', 'N08', 'N09', 'N10', 'N11', 'N12'];
const ids = N.map(x => x.id).sort(); if (ids.join() !== want.join()) { console.error('qa6a ids found: ' + ids.join()); process.exit(3); }
const items = base.items.map(x => Object.assign({}, x)).concat(N.sort((a, b) => a.id.localeCompare(b.id)));
const totals = { tests: items.length }; for (const s of ['成功', '失敗', '未実施', '未確認']) totals[s] = items.filter(x => x.status === s || (s === '未確認' && x.status === '未検証')).length;
const bySuite = {}; for (const x of items) { const b = bySuite[x.suite] || (bySuite[x.suite] = { tests: 0 }); b.tests++; b[x.status] = (b[x.status] || 0) + 1; }
const man = { title: 'Phase 6A QA manifest (5F items + qa6a N01-N12)', generatedAt: new Date().toISOString(), generatedFrom: 'docs/QA-MANIFEST-5F.json + tests/qa6a.js (expectations written before the 6A regression)',
  base5F: { file: 'docs/QA-MANIFEST-5F.json', sha256: sha(path.join(ROOT, 'docs/QA-MANIFEST-5F.json')), items: base.items.length, totals: base.totals },
  build, totals, bySuite, notPassedAllowed: base.notPassedAllowed,
  parameters: Object.assign({}, base.parameters, { 'qa6a long (N08)': { seeds: [777, 2468, 9001, 12345, 31337], weeks: 520, checkpoints: [52, 156, 520], cities: ['tyo', 'nyc'], builds: ['GAME (this build)', 'PREV5F_BRIDGE (Phase 5F), same seeds: economy hash equal at every checkpoint'] }, 'qa6a N02': { builds: ['TOKYO_REF_MAP (the Phase 5F map): Tokyo world equal record for record'] } }),
  changedIn6A: [
    { step: 'qa5', id: 'B0-03', why: 'NY now has a map: the other-city sites are checked per city (nyc: other-map-city, cities without a map: city-not-built); the count is still all non-Tokyo sites (docs/PHASE6A.md §6)' },
    { step: 'qa5b-browser', id: 'C02', why: 'uses a city without a map (NY has one now); built cities 2 (tyo, nyc)' },
    { step: 'qa5e-alloc', id: 'E02c', why: 'the NY site with the same id is not placed in Tokyo; reason other-map-city (was city-not-built)' },
    { step: 'qa5e-save', id: 'F2-03', why: 'the save and its status are read in one synchronous call (rev85 retries a failed save every 2 s; the separate read could see the retry). Same assertion (docs/PHASE6A.md §6)' } ],
  notes: ['Statuses and the allow-list are the 5F ones; no item removed or re-classified.', 'qa6a numbers about rendering are SwiftShader values, not device values.'],
  items };
fs.writeFileSync(out, JSON.stringify(man, null, 1) + '\n'); console.log('wrote', path.relative(ROOT, out), JSON.stringify(totals));

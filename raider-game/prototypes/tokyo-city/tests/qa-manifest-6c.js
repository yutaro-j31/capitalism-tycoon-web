#!/usr/bin/env node
/* Phase 6C — build docs/QA-MANIFEST-6C.json BEFORE the 6C regression runs (the expectations are not learned from the run under test).
   = the Phase 6B manifest's 272 items with the SAME expected statuses and allow-list (nothing removed, nothing re-classified)
   + the Phase 6C tests Q01-Q14 of tests/qa6c.js, every one expected 成功 (Q08 is its own runner step, qa6c-long)
   + the builds of this tree (dist/) and the comparison builds given in the environment (as the runner records them).
   node tests/qa-manifest-6c.js [--out file]
   env: REV85, PREV_BRIDGE, PREV_MAP, PREV5E_BRIDGE, PREV5F_BRIDGE, TOKYO_REF_MAP, PREV6A_BRIDGE, REF6A_MAP, PREV6B_BRIDGE, REF6B_MAP (the same files the regression will use) */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..'), h = s => crypto.createHash('sha256').update(s).digest('hex'), sha = f => { try { return h(fs.readFileSync(f)); } catch (e) { return null; } };
const args = process.argv.slice(2), out = args.includes('--out') ? args[args.indexOf('--out') + 1] : path.join(ROOT, 'docs/QA-MANIFEST-6C.json');
const base = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/QA-MANIFEST-6B.json'), 'utf8'));
const env = k => process.env[k] ? sha(process.env[k]) : null;
const build = { map: sha(path.join(ROOT, 'dist/tokyo-city.html')), bridge: sha(path.join(ROOT, 'dist/atlas-rev85-bridge.html')), prevBridge: env('PREV_BRIDGE'), prevMap: env('PREV_MAP'), prev5eBridge: env('PREV5E_BRIDGE'), prev5fBridge: env('PREV5F_BRIDGE'), tokyoRefMap: env('TOKYO_REF_MAP'), prev6aBridge: env('PREV6A_BRIDGE'), ref6aMap: env('REF6A_MAP'), prev6bBridge: env('PREV6B_BRIDGE'), ref6bMap: env('REF6B_MAP'), rev85: env('REV85') };
for (const [k, v] of Object.entries(build)) if (!v) { console.error('missing build input: ' + k + ' (set the environment as for the regression)'); process.exit(2); }
/* the qa6c reporting calls: ok('Qxx', ...) / T('Qxx', ...) */
const src = fs.readFileSync(path.join(ROOT, 'tests/qa6c.js'), 'utf8'), N = [];
const re = /\b(ok|T)\('(Q\d\d)',\s*(['`])((?:[^\\]|\\.)*?)\3/g; let m;
while ((m = re.exec(src))) { const id = m[2]; if (id === 'Q99') continue;
  const line = src.slice(0, m.index).split('\n').length, text = src.slice(m.index, src.indexOf('\n', m.index));
  const prev = N.find(x => x.id === id); const a = { file: 'tests/qa6c.js', line, sha256: h(text), text: text.slice(0, 400) };
  if (prev) prev.assertion.push(a); else N.push({ suite: 'qa6c', step: id === 'Q08' ? 'qa6c-long' : 'qa6c', id, title: m[4].replace(/\$\{[^}]*\}/g, '…'), status: '成功', assertion: [a] }); }
const want = ['Q01', 'Q02', 'Q03', 'Q04', 'Q05', 'Q06', 'Q07', 'Q08', 'Q09', 'Q10', 'Q11', 'Q12', 'Q13', 'Q14'];
const ids = N.map(x => x.id).sort(); if (ids.join() !== want.join()) { console.error('qa6c ids found: ' + ids.join()); process.exit(3); }
/* qa3's world-map item: the same assertion, the unbuilt city in its title is Paris now (changedIn6C) — re-pointed at the current line */
const q3 = fs.readFileSync(path.join(ROOT, 'tests/qa3.js'), 'utf8'), q3i = q3.indexOf('ok(`nav[${tag}] world map → (Paris not built'), q3t = q3.slice(q3i, q3.indexOf('\n', q3i)).replace(/;\s*$/, '');
const rename = x => { if (x.step !== 'qa3' || !/\(London not built: stays\)/.test(x.id)) return x;
  const r = Object.assign({}, x, { id: x.id.replace('(London not built', '(Paris not built'), title: x.title.replace('(London not built', '(Paris not built'), renamedFrom: x.id });
  r.assertion = [Object.assign({}, (x.assertion || [])[0], { file: 'tests/qa3.js', line: q3.slice(0, q3i).split('\n').length, sha256: h(q3t), text: q3t.slice(0, 400), before: (x.assertion || [])[0] ? x.assertion[0].text : null })]; return r; };
if (q3i < 0) { console.error('qa3 Paris item not found'); process.exit(4); }
const items = base.items.map(x => rename(Object.assign({}, x))).concat(N.sort((a, b) => a.id.localeCompare(b.id)));
const totals = { tests: items.length }; for (const s of ['成功', '失敗', '未実施', '未確認']) totals[s] = items.filter(x => x.status === s || (s === '未確認' && x.status === '未検証')).length;
const bySuite = {}; for (const x of items) { const b = bySuite[x.suite] || (bySuite[x.suite] = { tests: 0 }); b.tests++; b[x.status] = (b[x.status] || 0) + 1; }
const man = { title: 'Phase 6C QA manifest (6B items + qa6c Q01-Q14)', generatedAt: new Date().toISOString(), generatedFrom: 'docs/QA-MANIFEST-6B.json + tests/qa6c.js (expectations written before the 6C regression)',
  base6B: { file: 'docs/QA-MANIFEST-6B.json', sha256: sha(path.join(ROOT, 'docs/QA-MANIFEST-6B.json')), items: base.items.length, totals: base.totals },
  build, totals, bySuite, notPassedAllowed: base.notPassedAllowed,
  parameters: Object.assign({}, base.parameters, { 'qa6c long (Q08)': { seeds: [777, 2468, 9001, 12345, 31337], weeks: 520, checkpoints: [52, 156, 520], cities: ['tyo', 'nyc', 'hkg', 'lon'], builds: ['GAME (this build)', 'PREV6B_BRIDGE (Phase 6B), same seeds: economy hash equal at every checkpoint'] }, 'qa6c Q02': { builds: ['REF6B_MAP (the Phase 6B map): Tokyo, New York and Hong Kong worlds equal record for record, candidates equal'] } }),
  changedIn6A: base.changedIn6A, changedIn6B: base.changedIn6B,
  changedIn6C: [
    { step: 'qa5b-browser', id: 'C02', why: 'London has a map now: built cities 4 (tyo, nyc, hkg, lon), the site is still taken from a city without a map; the title says 26 cities, 22 without a map' },
    { step: 'qa3', id: 'nav[*] world map → (… not built: stays) → Tokyo', why: 'the unbuilt city clicked on the world map is Paris (London has a map now); the same assertion (the world map stays open)' },
    { step: 'qa6b', id: 'P04', why: 'status().cities: the three Phase 6B cities must be listed and every listed city must be a map city (London is listed too in 6C); the exact four-city list is qa6c Q04' },
    { step: 'qa6b', id: 'P10', why: 'world-map pins: Tokyo, New York and Hong Kong must be on and every pin on must be a map city (London is on in 6C); the exact four-pin list is qa6c Q10' },
    { step: 'qa6b', id: 'P11', why: 'the city without a map is Paris (London has a map now); the same assertions (explicit refusal)' } ],
  notes: ['Statuses and the allow-list are the 6B ones (= 6A = 5F); no item removed or re-classified.', 'qa6a / qa6b / qa6c numbers about rendering are SwiftShader values, not device values.'],
  items };
fs.writeFileSync(out, JSON.stringify(man, null, 1) + '\n'); console.log('wrote', path.relative(ROOT, out), JSON.stringify(totals));

#!/usr/bin/env node
/* Phase 7 — build docs/QA-MANIFEST-7<batch>.json BEFORE a Phase 7 batch's regression runs (the expectations are not learned from the run under test).
   = the previous manifest's items with the SAME expected statuses and allow-list (nothing removed, nothing re-classified; for the first batch
     the Phase 6C manifest, later the previous batch's with its qa7 items replaced by this batch's)
   + the tests S01-S14 of tests/qa7.js for this batch, every one expected 成功 (S08 is its own runner step, qa7-long)
   + the builds of this tree (dist/) and the comparison builds given in the environment (as the runner records them).
   node tests/qa-manifest-7.js --batch 7a --base docs/QA-MANIFEST-6C.json [--out file]
   env: REV85, PREV_BRIDGE, PREV_MAP, PREV5E_BRIDGE, PREV5F_BRIDGE, TOKYO_REF_MAP, PREV6A_BRIDGE, REF6A_MAP, PREV6B_BRIDGE, REF6B_MAP, PREV_BATCH_BRIDGE, REF_PREV_MAP (the same files the regression will use) */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..'), h = s => crypto.createHash('sha256').update(s).digest('hex'), sha = f => { try { return h(fs.readFileSync(f)); } catch (e) { return null; } };
const args = process.argv.slice(2), arg = k => args.includes(k) ? args[args.indexOf(k) + 1] : null, BATCH = arg('--batch'), BASE = arg('--base');
if (!BATCH || !BASE) { console.error('usage: --batch 7a --base docs/QA-MANIFEST-6C.json'); process.exit(2); }
const out = arg('--out') || path.join(ROOT, 'docs/QA-MANIFEST-' + BATCH.toUpperCase() + '.json');
const base = JSON.parse(fs.readFileSync(path.join(ROOT, BASE), 'utf8'));
const env = k => process.env[k] ? sha(process.env[k]) : null;
const build = { map: sha(path.join(ROOT, 'dist/tokyo-city.html')), bridge: sha(path.join(ROOT, 'dist/atlas-rev85-bridge.html')), prevBridge: env('PREV_BRIDGE'), prevMap: env('PREV_MAP'), prev5eBridge: env('PREV5E_BRIDGE'), prev5fBridge: env('PREV5F_BRIDGE'), tokyoRefMap: env('TOKYO_REF_MAP'), prev6aBridge: env('PREV6A_BRIDGE'), ref6aMap: env('REF6A_MAP'), prev6bBridge: env('PREV6B_BRIDGE'), ref6bMap: env('REF6B_MAP'), prevBatchBridge: env('PREV_BATCH_BRIDGE'), refPrevMap: env('REF_PREV_MAP'), rev85: env('REV85') };
for (const [k, v] of Object.entries(build)) if (!v) { console.error('missing build input: ' + k + ' (set the environment as for the regression)'); process.exit(2); }
/* the qa7 reporting calls: ok('Sxx', ...) / T('Sxx', ...) */
const src = fs.readFileSync(path.join(ROOT, 'tests/qa7.js'), 'utf8'), N = [];
/* the title may be a literal or a concatenation of literals and data (e.g. GC.length + ' 都市…'): take the expression up to the first comma
   outside a string; literals are kept, the rest is written … */
const re = /\b(ok|T)\('(S\d\d)',\s*((?:[^,'`\n]|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)*)/g; let m;
const titleOf = e => e.split(/('(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)/).map(x => /^['`]/.test(x) ? x.slice(1, -1) : (x.replace(/[\s+]/g, '') ? '…' : '')).join('').replace(/\$\{[^}]*\}/g, '…');
while ((m = re.exec(src))) { const id = m[2]; if (id === 'S99') continue;
  const line = src.slice(0, m.index).split('\n').length, text = src.slice(m.index, src.indexOf('\n', m.index));
  const prev = N.find(x => x.id === id); const a = { file: 'tests/qa7.js', line, sha256: h(text), text: text.slice(0, 400) };
  if (prev) prev.assertion.push(a); else N.push({ suite: 'qa7', step: id === 'S08' ? 'qa7-long' : 'qa7', id, title: titleOf(m[3]), status: '成功', assertion: [a] }); }
const want = ['S01', 'S02', 'S03', 'S04', 'S05', 'S06', 'S07', 'S08', 'S09', 'S10', 'S11', 'S12', 'S13', 'S14'];
const ids = N.map(x => x.id).sort(); if (ids.join() !== want.join()) { console.error('qa7 ids found: ' + ids.join()); process.exit(3); }
/* --probe-rename OLD:NEW (Phase 7f): the tests that probe "a city of rev85's table that has no map yet" move from OLD to NEW because OLD got a map.
   The assertions are the same; qa3's item id carries the city name, so it is renamed (renamedFrom kept), and the qa3 / qa6b P11 / qa6c Q11
   assertion records are re-pointed at the current lines (before: the old text). Statuses are unchanged. */
const PR = arg('--probe-rename'), [PO, PN] = PR ? PR.split(':') : [null, null];
const JA = { Paris: 'パリ', Lagos: 'ラゴス' };
const lineRec = (file, needle, old) => { const t = fs.readFileSync(path.join(ROOT, file), 'utf8'), i = t.indexOf(needle); if (i < 0) { console.error('probe item not found in ' + file + ': ' + needle); process.exit(4); }
  const s0 = t.lastIndexOf('\n', i) + 1, tx = t.slice(s0, t.indexOf('\n', i)).trim(); return { file, line: t.slice(0, s0).split('\n').length, sha256: h(tx), text: tx.slice(0, 400), before: old ? old.text : null }; };
const probe = x => { if (!PR) return x;
  if (x.step === 'qa3' && x.id.includes('(' + PO + ' not built: stays)')) { const r = Object.assign({}, x, { id: x.id.replace('(' + PO + ' not built', '(' + PN + ' not built'), title: x.title.replace('(' + PO + ' not built', '(' + PN + ' not built'), renamedFrom: x.id });
    r.assertion = [lineRec('tests/qa3.js', '(' + PN + ' not built: stays)', (x.assertion || [])[0])]; return r; }
  if ((x.suite === 'qa6b' && x.id === 'P11') || (x.suite === 'qa6c' && x.id === 'Q11')) { const f = 'tests/' + x.suite + '.js', r = Object.assign({}, x, { title: x.title.replace(new RegExp('(ロンドン|' + JA[PO] + ')はまだ地図がない'), JA[PN] + 'はまだ地図がない') /* P11's title still said London (6B wording) */ });
    r.assertion = [lineRec(f, "ok('" + x.id + "'", (x.assertion || [])[0])]; return r; }
  return x; };
const items = base.items.filter(x => x.suite !== 'qa7').map(x => probe(Object.assign({}, x))).concat(N.sort((a, b) => a.id.localeCompare(b.id)));
if (PR && !items.some(x => x.renamedFrom && x.step === 'qa3' && x.id.includes(PN))) { console.error('qa3 probe item (' + PO + ') not in the base manifest'); process.exit(4); }
const totals = { tests: items.length }; for (const s of ['成功', '失敗', '未実施', '未確認']) totals[s] = items.filter(x => x.status === s || (s === '未確認' && x.status === '未検証')).length;
const bySuite = {}; for (const x of items) { const b = bySuite[x.suite] || (bySuite[x.suite] = { tests: 0 }); b.tests++; b[x.status] = (b[x.status] || 0) + 1; }
const man = { title: 'Phase ' + BATCH + ' QA manifest (' + BASE + ' items + qa7 S01-S14)', generatedAt: new Date().toISOString(), generatedFrom: BASE + ' + tests/qa7.js (expectations written before the ' + BATCH + ' regression)', batch: BATCH,
  base: { file: BASE, sha256: sha(path.join(ROOT, BASE)), items: base.items.length, totals: base.totals },
  build, totals, bySuite, notPassedAllowed: base.notPassedAllowed,
  parameters: Object.assign({}, base.parameters, { 'qa7 long (S08)': { seeds: [777, 2468, 9001, 12345, 31337], weeks: 520, checkpoints: [52, 156, 520], cities: 'every map city (R.GAME_TO_MAP)', builds: ['GAME (this build)', 'PREV_BATCH_BRIDGE (the previous batch), same seeds: economy hash equal at every checkpoint'] }, 'qa7 S02': { builds: ['REF_PREV_MAP (the previous batch map): every earlier city equal record for record, candidates equal'] } }),
  changedIn6A: base.changedIn6A, changedIn6B: base.changedIn6B, changedIn6C: base.changedIn6C, changedIn7: (base.changedIn7 || []).concat(JSON.parse(arg('--changed') || '[]')),
  notes: ['Statuses and the allow-list are the previous manifest\'s; no item removed or re-classified (the previous batch\'s qa7 items are replaced by this batch\'s qa7, which covers every map city).', 'qa6a / qa6b / qa6c / qa7 numbers about rendering are SwiftShader values, not device values.'],
  items };
fs.writeFileSync(out, JSON.stringify(man, null, 1) + '\n'); console.log('wrote', path.relative(ROOT, out), JSON.stringify(totals));

#!/usr/bin/env node
/* Phase 5F — build docs/QA-MANIFEST-5F.json from a run of the UNTOUCHED Fix2 scripts (tests-fix2/).
   node tests/qa-manifest.js <baseline run dir> [--also <another run of the same scripts>] [--out file]
   For every test: suite, step, id, title, expected status, the assertion call as written in the Fix2 script (file, line, text, sha256),
   whether the same call is byte-identical in tests/ (the scripts after Phase 5F), the keys of the recorded detail (sub-observations),
   the evidence files, and the seeds / weeks / comparison builds the suite uses (read from the script defaults). */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..'), { STEPS, readRun } = require('./qa-reports.js');
const h = s => crypto.createHash('sha256').update(s).digest('hex'), sha = f => { try { return h(fs.readFileSync(f)); } catch (e) { return null; } };
const args = process.argv.slice(2), base = path.resolve(args[0] || ''), also = args.includes('--also') ? path.resolve(args[args.indexOf('--also') + 1]) : null, out = args.includes('--out') ? args[args.indexOf('--out') + 1] : path.join(ROOT, 'docs/QA-MANIFEST-5F.json');
const FILES = { qa3: ['qa3.js'], qa4: ['qa4.js'], qa5: ['qa5.js'], qa5b: ['qa5b.js'], qa5c: ['qa5c.js'], qa5d: ['qa5d.js'], qa5e: ['qa5e.js', 'qa5e-quota.js'], qa5h: ['qa5h.js'] };
/* the call that reports an id: from `ok('ID'` / `T('ID'` / `chk('ID'` to its closing parenthesis (strings and template literals skipped) */
function callAt(src, at) { let i = src.indexOf('(', at), depth = 0, q = null; for (; i < src.length; i++) { const c = src[i];
    if (q) { if (c === '\\') i++; else if (c === q) q = null; continue; }
    if (c === "'" || c === '"' || c === '`') { q = c; continue; } if (c === '(') depth++; else if (c === ')') { depth--; if (!depth) return src.slice(at, i + 1); } } return src.slice(at, at + 400); }
/* every reporting call of a file: its first argument is the id — a literal, or literal pieces joined with variables ('nav[' + tag + '] hq …', `H06-${w}`) */
const callsOf = {}; function allCalls(dir, f) { const k = dir + '/' + f; if (callsOf[k]) return callsOf[k]; let src; try { src = fs.readFileSync(path.join(dir, f), 'utf8'); } catch (e) { return (callsOf[k] = []); }
  const res = [], re = /\b(ok|T|chk)\(\s*(['"`])/g; let m; while ((m = re.exec(src))) { const text = callAt(src, m.index);
    /* first argument: up to the first comma at depth 1 */ let i = text.indexOf('(') + 1, d = 0, q = null, j = i; for (; j < text.length; j++) { const c = text[j]; if (q) { if (c === '\\') j++; else if (c === q) q = null; continue; } if (c === "'" || c === '"' || c === '`') { q = c; continue; } if (c === '(' || c === '[' || c === '{') d++; else if (c === ')' || c === ']' || c === '}') d--; else if (c === ',' && d === 0) break; }
    const arg = text.slice(i, j), lits = []; const lr = /'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g; let l; while ((l = lr.exec(arg))) { const v = l[1] !== undefined ? l[1] : l[2] !== undefined ? l[2] : l[3]; for (const piece of v.split(/\$\{[^}]*\}/)) if (piece) lits.push(piece); }
    res.push({ file: f, line: src.slice(0, m.index).split('\n').length, text, sha256: h(text), lits, exact: lits.length === 1 && /^\s*(['"`])[^'"`$]*\1\s*$/.test(arg) ? lits[0] : null }); }
  return (callsOf[k] = res); }
function findCalls(dir, files, id) { const all = files.flatMap(f => allCalls(dir, f)); const ex = all.filter(c => c.exact === id); if (ex.length) return ex;
  /* a built id: every literal piece appears in the id, in order; the call with the most literal text wins (ties: all of them) */
  const fit = c => { if (c.exact || !c.lits.length) return 0; let at = 0, n = 0; for (const p of c.lits) { const k = id.indexOf(p, at); if (k < 0) return 0; at = k + p.length; n += p.length; } return n; };
  const sc = all.map(c => [fit(c), c]).filter(x => x[0] >= 3); if (!sc.length) return []; const best = Math.max(...sc.map(x => x[0])); return sc.filter(x => x[0] === best).map(x => Object.assign({ built: true }, x[1])); }
const defaults = (dir, f) => { let src; try { src = fs.readFileSync(path.join(dir, f), 'utf8'); } catch (e) { return {}; } const o = {}; const re = /process\.env\.([A-Z0-9_]+) \|\| ['"]?([0-9,]+)['"]?/g; let m; while ((m = re.exec(src))) o[m[1]] = m[2]; return o; };
const steps = readRun(base), other = also ? readRun(also) : null, items = [], notes = [];
const FIX2 = path.join(ROOT, 'tests-fix2'), NOW = path.join(ROOT, 'tests');
for (const S of STEPS) { const st = steps[S.step]; if (st.missing || st.broken) { notes.push('report not readable: ' + S.report); continue; }
  for (const r of st.rows) { const a = findCalls(FIX2, FILES[S.suite], r.id), b = findCalls(NOW, FILES[S.suite], r.id);
    const o = other && other[S.step] && other[S.step].rows.find(x => x.id === r.id);
    items.push({ suite: S.suite, step: S.step, id: r.id, title: r.title, status: r.status, statusInOtherRun: other ? (o ? o.status : 'missing') : undefined,
      assertion: a.length ? a.map(c => ({ file: 'tests-fix2/' + c.file, line: c.line, idIsBuilt: c.built || undefined, sha256: c.sha256, text: c.text.length > 2400 ? c.text.slice(0, 2400) + ' …(truncated; sha256 is of the full call)' : c.text })) : null,
      assertionSameAfter5F: a.length ? a.length === b.length && a.every((c, i) => c.sha256 === b[i].sha256) : null,
      observed: r.detail && typeof r.detail === 'object' && !Array.isArray(r.detail) ? Object.keys(r.detail) : r.detail === undefined ? [] : [Array.isArray(r.detail) ? 'array(' + r.detail.length + ')' : typeof r.detail],
      steps: r.steps, expected: r.expected, evidence: [S.report, S.step + '.log'].concat(r.shots || []) }); } }
const nonPass = items.filter(i => i.status !== '成功');
const REASON = { 'PERF-02': '実機（iPhone / iPad）が使えない。数値は作らない', 'B0-25': '実機の性能 JSON を受け取っていない', 'C04': '実機の計測結果を受け取っていない',
  'B204': '東京での他社の開発・統合・会社消滅は自然発生では起きていない（ハーネスの確認と区別して未確認のまま）', 'B206-EQ3': '直接経営の開発会社を使った対照。rev85 が操作ごとに支配を計算し直すため、ハーネスで作った状態が保てない' };
const count = s => items.filter(i => i.status === s).length;
const manifest = { title: 'Capital Story / Atlas Capital — Tokyo prototype QA manifest (Phase 5F)', generatedAt: new Date().toISOString(), generatedFrom: path.relative(ROOT, base), crossCheckedWith: also ? path.relative(ROOT, also) : null,
  scripts: { baseline: 'tests-fix2/ (the Fix2 scripts, commit be54001, unchanged)', current: 'tests/', sha256: Object.fromEntries(Object.values(FILES).flat().map(f => [f, { fix2: sha(path.join(FIX2, f)), now: sha(path.join(NOW, f)) }])) },
  build: (() => { try { const m = JSON.parse(fs.readFileSync(path.join(base, 'run.json'), 'utf8')).build; return { map: m.map, bridge: m.bridge, prevBridge: m.prevBridge, prevMap: m.prevMap, prev5eBridge: m.prev5eBridge, rev85: m.rev85 }; } catch (e) { return {}; } })(),
  totals: { tests: items.length, 成功: count('成功'), 失敗: count('失敗'), 未実施: count('未実施'), 未確認: count('未確認') + count('未検証') },
  bySuite: Object.fromEntries([...new Set(items.map(i => i.suite))].map(s => [s, { tests: items.filter(i => i.suite === s).length, 成功: items.filter(i => i.suite === s && i.status === '成功').length }])),
  notPassedAllowed: nonPass.map(i => ({ step: i.step, id: i.id, status: i.status, reason: REASON[i.id] || (i.suite === 'qa3' ? '実機の FPS・発熱・メモリは実機でしか測れない（未検証のまま）' : 'see docs/NOT-VERIFIED.txt') })),
  parameters: { 'qa5e long (E04)': { seeds: defaults(FIX2, 'qa5e.js').SEEDS, weeks: defaults(FIX2, 'qa5e.js').WEEKS, checkpoints: [52, 156, 520], builds: ['GAME (this build)', 'PREV_BRIDGE (Phase 5C/5D), same seeds'] },
    'qa5e long (E05)': { seeds: defaults(FIX2, 'qa5e.js').SEEDS5, weeks: defaults(FIX2, 'qa5e.js').LONG_WEEKS, checkpoints: [52, 156, 520, 780, 1040] },
    'qa5b capacity (C01, C03)': { seeds: defaults(FIX2, 'qa5b.js').SEEDS, weeks: defaults(FIX2, 'qa5b.js').WEEKS, checkpoints: [52, 156, 520] },
    'qa5c G322': { seeds: defaults(FIX2, 'qa5c.js').SEEDS, weeks: defaults(FIX2, 'qa5c.js').WEEKS, checkpoints: [52, 156, 520] },
    comparisonBuilds: { PREV_BRIDGE: 'Phase 5C/5D isolated copy (E04 before, E08)', PREV_MAP: 'Phase 5C/5D map (E09)', PREV5E_BRIDGE: 'Phase 5E isolated copy (E06h)', REV85: 'the attached original rev85 (G317, A01, H07)', git: 'qa5c G324/G324b read the old adapter and candidates from commits 38c63a8 and e9c59c7' },
    note: 'Other seeds, weeks and operations are literals inside each assertion call (see `assertion.text`) and the scenario code it reads; they are not changed by Phase 5F (see `assertionSameAfter5F` and the diff tests-fix2 → tests).' },
  notes, items };
fs.writeFileSync(out, JSON.stringify(manifest, null, 1));
const noCall = items.filter(i => !i.assertion), changed = items.filter(i => i.assertionSameAfter5F === false), diffStatus = items.filter(i => i.statusInOtherRun !== undefined && i.statusInOtherRun !== i.status);
console.log(JSON.stringify(manifest.totals), 'bySuite', JSON.stringify(manifest.bySuite));
console.log('assertion call located:', items.length - noCall.length, '/', items.length, ' not located:', noCall.map(i => i.step + ':' + i.id.slice(0, 40)).slice(0, 80).join(' | '));
console.log('assertion text changed after 5F:', changed.map(i => i.step + ':' + i.id).join(', ') || 'none', ' status differs in the other run:', diffStatus.map(i => i.id).join(', ') || 'none');

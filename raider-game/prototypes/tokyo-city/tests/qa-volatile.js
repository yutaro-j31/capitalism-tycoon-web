#!/usr/bin/env node
/* Phase 5F — derive docs/QA-VOLATILE-5F.json: the recorded values that differ between two runs of the SAME untouched Fix2 scripts on the SAME build.
   node tests/qa-volatile.js <learn.json from qa-compare --learn> [more learn files]   (each path gets a reason; an unclassified path is listed as such and must be explained by hand) */
'use strict';
const fs = require('fs'), path = require('path');
const R = { tx: 'ランダムな取引 ID（保存のたびに乱数で採番）と、それを含むキー名・キー一覧のハッシュ・長さ・説明文', time: '実時間の計測値（ms・百分位・毎秒回数）。合否判定には使っていない記録値', heap: 'JS ヒープの大きさ（GC の時点で変わる）',
  tris: '1 フレームの三角形数・描画呼び出し数（時刻で変わる表示物の分だけ数十〜数百ゆれる。判定は上限値との比較）', req: '時刻から作る要求 ID', build: 'この run の BUILD.txt の文面（run ID・日時）',
  why: '保存コピー整理の理由（直近かどうかの時間しきい値で決まる表示。保持・削除の結果は別項目で比較）', hit: 'タップ判定の寸法・位置の実測（描画タイミングで数 px ゆれる）',
  render: '描画した枚数・その時点で GPU に載っているジオメトリ数（描画とアニメーションのタイミングで変わる。判定は開始時からの増加量の上限）' };
const cls = (p, a, b) => { const s = p.split('/'), last = s[s.length - 1], t = s[2] || '';
  if (/^(ms|p50|p95|max|maxMs|avgMs|seconds|rendersPerSec|msPerFrameSW|medianMs|p95Ms|showMsMax|showMsAvg|msPerRun)$/.test(last)) return 'time';
  if (/^qa5b\/extra\/.*\/(ui|map)$/.test(p) || /^qa3\/tests\/bench/.test(p)) return 'time';
  if (/^qa3\/(tests\/(resources|bench).*\/detail|data\/resources)\/.*(geo|geometries|renderedFrames)$/.test(p)) return 'render';
  if (last === 'heapMB') return 'heap'; if (last === 'tris' || last === 'calls') return 'tris'; if (/reqId/.test(p) || /^map:\w+:\d+/.test(String(a))) return 'req';
  if (/^qa5b\/tests\/A02\//.test(p)) return 'build'; if (last === 'why') return 'why'; if (/^qa4\/tests\/IX-01\//.test(p)) return 'hit';
  if (/^qa5e\/(tests\/(E06|F2-)|extra\/)/.test(p) && (/^(tx\w*|A|B|C|key|k|h|mapHash|killedAfter|reason|orphan|len|\*)$/.test(last))) return 'tx';
  return null; };
const seen = new Map(); for (const f of process.argv.slice(2)) for (const x of JSON.parse(fs.readFileSync(f, 'utf8'))) if (!seen.has(x.path)) seen.set(x.path, Object.assign({ from: path.basename(f) }, x));
const paths = [...seen.values()].map(x => { const c = cls(x.path, x.a, x.b); return { path: x.path, why: c ? R[c] : '未分類', class: c || 'UNCLASSIFIED', learnedFrom: x.from, example: [x.a, x.b] }; });
const un = paths.filter(p => p.class === 'UNCLASSIFIED'); for (const u of un) console.log('UNCLASSIFIED', u.path, u.example.join(' | '));
const by = paths.reduce((m, p) => (m[p.class] = (m[p.class] || 0) + 1, m), {}); console.log(paths.length + ' volatile paths', JSON.stringify(by));
fs.writeFileSync(path.resolve(__dirname, '../docs/QA-VOLATILE-5F.json'), JSON.stringify({ title: 'Phase 5F — recorded values that differ between two runs of the same Fix2 scripts on the same build (not judgements)',
  derivedFrom: process.argv.slice(2).map(f => path.basename(f)), rule: 'the first learn file is two runs of the untouched Fix2 scripts (serial); a path learned only from a later pair (serial vs fast) is listed with that source and must belong to one of the classes (random ids, wall-clock measurements, render timing): no judgement, assertion input or economy value may be here', classes: R, paths }, null, 1));
process.exit(un.length ? 1 : 0);

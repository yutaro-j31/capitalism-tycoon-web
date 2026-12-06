#!/usr/bin/env node
/* Phase 5F — full regression runner for the isolated Tokyo prototype.
   node tests/run-all.js --run <dir> [--plan serial|fast|<name>] [--tests <dir>] [--only a,b] [--no-verify] [--manifest docs/QA-MANIFEST-6B.json]
     --run    output directory of THIS run (must not exist, or be empty): logs, reports, images, run.json, timing.csv
     --plan   serial = one step at a time in the Fix2 order (the reference path, always kept)
              fast   = the lanes of tests/run-plan.js (only what docs/PHASE5F.md measured as safe); other plans of that file by name
     --tests  directory of the suite scripts (default tests/; tests-fix2/ = the untouched Fix2 scripts)
     --only   run a subset of steps. A subset is NEVER a full regression: the verdict says "partial".
   env: REV85, PREV_BRIDGE, PREV_MAP, PREV5E_BRIDGE, PREV5F_BRIDGE, TOKYO_REF_MAP, PREV6A_BRIDGE, REF6A_MAP, PREV6B_BRIDGE, REF6B_MAP, PREV_BATCH_BRIDGE, REF_PREV_MAP (comparison builds; see docs/HANDOFF-5F.md, docs/HANDOFF-6A.md, docs/HANDOFF-6B.md, docs/HANDOFF-6C.md). GAME defaults to dist/atlas-rev85-bridge.html.
   The runner never retries a step. Exit code 0 only for a complete, verified regression (tests/qa-verify.js).
   Timing uses the monotonic clock (process.hrtime); nothing here touches game time or the economy RNG. */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto'), { spawn, execSync } = require('child_process');
const ROOT = path.resolve(__dirname, '..');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true); };
const RUN = arg('run') && path.resolve(arg('run')), PLAN = arg('plan', 'serial'), TESTS = path.resolve(ROOT, arg('tests', 'tests'));
const ONLY = arg('only') ? String(arg('only')).split(',') : null;
if (!RUN) { console.error('usage: node tests/run-all.js --run <new dir> [--plan serial|fast] [--tests <dir>] [--only steps]'); process.exit(2); }
if (fs.existsSync(RUN) && fs.readdirSync(RUN).length) { console.error('run directory is not empty (a run never reuses old logs): ' + RUN); process.exit(2); }
fs.mkdirSync(RUN, { recursive: true });
const sha = f => { try { return crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'); } catch (e) { return null; } };
const sh = c => { try { return execSync(c, { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch (e) { return null; } };
const now = () => Number(process.hrtime.bigint()) / 1e9;

/* ---- steps: the Fix2 commands (docs/HANDOFF-5E.md §2), one entry per process ---- */
const D = s => path.join(RUN, s);
const GAME = path.resolve(process.env.GAME || path.join(ROOT, 'dist/atlas-rev85-bridge.html'));
const STEPS = {
  'qa5e-alloc': { cmd: ['qa5e.js', 'alloc'], env: { OUT: D('qa5e') }, reports: ['qa5e/qa5e-report-alloc.json'] },
  'qa5e-look': { cmd: ['qa5e.js', 'look'], env: { OUT: D('qa5e'), SHOTS: D('qa5e/look') }, reports: ['qa5e/qa5e-report-look.json'], render: true },
  'qa5e-long': { cmd: ['qa5e.js', 'long'], env: { OUT: D('qa5e') }, reports: ['qa5e/qa5e-report-long.json'] },
  'qa5e-save': { cmd: ['qa5e.js', 'save'], env: { OUT: D('qa5e') }, reports: ['qa5e/qa5e-report-save.json'] },
  'qa5h': { cmd: ['qa5h.js', 'all'], env: { OUT: D('qa5h') }, reports: ['qa5h/qa5h-report.json'] },
  'qa5c': { cmd: ['qa5c.js', 'all'], env: { OUT: D('qa5c') }, reports: ['qa5c/qa5c-report.json'] },
  'qa5d': { cmd: ['qa5d.js', 'all'], env: { OUT: D('qa5d') }, reports: ['qa5d/qa5d-report.json'] },
  'qa3': { cmd: ['qa3.js'], env: { OUT: D('reg3') + '/' }, reports: ['reg3/qa-report.json'], render: true },
  'qa4': { cmd: ['qa4.js', 'all'], env: { OUT: RUN + '/', REG3: D('reg3/qa-report.json') }, reports: ['qa-report.json'], after: ['qa3'], render: true },
  'qa5': { cmd: ['qa5.js', 'all'], env: { OUT: D('qa5') }, reports: ['qa5/qa5-report.json'], after: ['qa3', 'qa4'] },
  'qa5b': { cmd: ['qa5b.js', 'all'], env: { OUT: D('qa5b') }, reports: ['qa5b/qa5b-report.json'], after: ['qa3', 'qa4', 'qa5'] },
  /* the same suite in two processes (a plan uses either qa5b, or both of these): the browser sections do not read other suites' reports, so they need not wait for them */
  'qa5b-browser': { cmd: ['qa5b.js', 'browser'], env: { OUT: D('qa5b') }, reports: ['qa5b/qa5b-report-browser.json'] },
  'qa5b-node': { cmd: ['qa5b.js', 'node'], env: { OUT: D('qa5b') }, reports: ['qa5b/qa5b-report-node.json'], after: ['qa3', 'qa4', 'qa5'] },
  /* Phase 6A: the two map cities (New York beside Tokyo) */
  'qa6a': { cmd: ['qa6a.js', 'short'], env: { OUT: D('qa6a') }, reports: ['qa6a/qa6a-report-short.json'], render: true },
  /* N08: 5 seeds x 520 weeks in both cities; with PREV5F_BRIDGE (the Phase 5F bridge copy) the same steps there must give the same economy */
  'qa6a-long': { cmd: ['qa6a.js', 'long'], env: Object.assign({ OUT: D('qa6a') }, process.env.PREV5F_BRIDGE ? { N08_BEFORE: process.env.PREV5F_BRIDGE } : {}), reports: ['qa6a/qa6a-report-long.json'] },
  /* Phase 6B: three map cities (P01-P07, P09-P13); P08 = 5 seeds x 520 weeks in all three cities, with PREV6A_BRIDGE (the Phase 6A bridge copy) for the economy */
  'qa6b': { cmd: ['qa6b.js', 'short'], env: { OUT: D('qa6b') }, reports: ['qa6b/qa6b-report-short.json'], render: true },
  'qa6b-long': { cmd: ['qa6b.js', 'long'], env: Object.assign({ OUT: D('qa6b') }, process.env.PREV6A_BRIDGE ? { N08_BEFORE: process.env.PREV6A_BRIDGE } : {}), reports: ['qa6b/qa6b-report-long.json'] },
  /* Phase 6C: four map cities (Q01-Q07, Q09-Q14); Q08 = 5 seeds x 520 weeks in all four cities, with PREV6B_BRIDGE (the Phase 6B bridge copy) for the economy */
  'qa6c': { cmd: ['qa6c.js', 'short'], env: { OUT: D('qa6c') }, reports: ['qa6c/qa6c-report-short.json'], render: true },
  'qa6c-long': { cmd: ['qa6c.js', 'long'], env: Object.assign({ OUT: D('qa6c') }, process.env.PREV6B_BRIDGE ? { N08_BEFORE: process.env.PREV6B_BRIDGE } : {}), reports: ['qa6c/qa6c-report-long.json'] },
  /* Phase 7: every map city (S01-S07, S09-S14; the batch's new cities get the map/look/render checks); S08 = 5 seeds x 520 weeks in every map city, with PREV_BATCH_BRIDGE (the previous batch's bridge copy) for the economy */
  'qa7': { cmd: ['qa7.js', 'short'], env: { OUT: D('qa7') }, reports: ['qa7/qa7-report-short.json'], render: true },
  'qa7-long': { cmd: ['qa7.js', 'long'], env: Object.assign({ OUT: D('qa7') }, process.env.PREV_BATCH_BRIDGE ? { N08_BEFORE: process.env.PREV_BATCH_BRIDGE } : {}), reports: ['qa7/qa7-report-long.json'] },
};
const ALT = { qa5b: ['qa5b-browser', 'qa5b-node'] };
const ORDER = ['qa5e-alloc', 'qa5e-look', 'qa5e-long', 'qa5e-save', 'qa5h', 'qa5c', 'qa5d', 'qa3', 'qa4', 'qa5', 'qa5b', 'qa6a', 'qa6a-long', 'qa6b', 'qa6b-long', 'qa6c', 'qa6c-long', 'qa7', 'qa7-long'];
/* lanes run side by side, the steps of a lane one after another. Filled in from measurements (docs/PHASE5F.md §5). */
const PLANFILE = require('./run-plan.js'), PLANS = Object.assign({ serial: [ORDER] }, PLANFILE.plans);
if (!PLANS[PLAN]) { console.error('unknown plan ' + PLAN + ' (known: ' + Object.keys(PLANS).join(', ') + ')'); process.exit(2); }
/* [step, jobs, nice]: nice > 0 lowers the CPU priority of that step's processes (scheduling only), so the chain of dependencies keeps its pace.
   a lane entry is a step name, or [step, jobs]: jobs = QA_JOBS of that step (how many of its independent cases run at once; 1 = the Fix2 order) */
const JOBS = {}, NICE = {}; const lanes = PLANS[PLAN].map(l => l.map(e => { const [s, j, n] = Array.isArray(e) ? e : [e, 1]; JOBS[s] = j || 1; NICE[s] = n || 0; return s; }).filter(s => !ONLY || ONLY.includes(s))).filter(l => l.length);
{ const flat = lanes.flat(), miss = ONLY ? [] : ORDER.filter(s => !(flat.includes(s) !== !!(ALT[s] && ALT[s].every(a => flat.includes(a))))), dup = flat.filter((s, i) => flat.indexOf(s) !== i); if (miss.length || dup.length) { console.error('plan ' + PLAN + ' is not a full regression: missing ' + miss + ' twice ' + dup); process.exit(2); } }
for (const s of lanes.flat()) if (!STEPS[s]) { console.error('unknown step ' + s); process.exit(2); }

/* ---- the build under test, written BEFORE any suite runs (qa5b A02 and qa5 B0-26 read it) ---- */
const build = { map: sha(path.join(ROOT, 'dist/tokyo-city.html')), bridge: sha(GAME), patch: sha(path.join(ROOT, 'bridge/patch-rev85.py')), candidates: sha(path.join(ROOT, 'fixtures/map/tokyo-candidates.json')),
  index: sha(path.join(ROOT, '../../index.html')), rev85: process.env.REV85 ? sha(process.env.REV85) : null,
  prevBridge: process.env.PREV_BRIDGE ? sha(process.env.PREV_BRIDGE) : null, prevMap: process.env.PREV_MAP ? sha(process.env.PREV_MAP) : null, prev5eBridge: process.env.PREV5E_BRIDGE ? sha(process.env.PREV5E_BRIDGE) : null, prev5fBridge: process.env.PREV5F_BRIDGE ? sha(process.env.PREV5F_BRIDGE) : null,
  candidatesNy: sha(path.join(ROOT, 'fixtures/map/newyork-candidates.json')), tokyoRefMap: process.env.TOKYO_REF_MAP ? sha(process.env.TOKYO_REF_MAP) : null,
  candidatesHk: sha(path.join(ROOT, 'fixtures/map/hongkong-candidates.json')), prev6aBridge: process.env.PREV6A_BRIDGE ? sha(process.env.PREV6A_BRIDGE) : null, ref6aMap: process.env.REF6A_MAP ? sha(process.env.REF6A_MAP) : null,
  candidatesLdn: sha(path.join(ROOT, 'fixtures/map/london-candidates.json')), prev6bBridge: process.env.PREV6B_BRIDGE ? sha(process.env.PREV6B_BRIDGE) : null, ref6bMap: process.env.REF6B_MAP ? sha(process.env.REF6B_MAP) : null,
  candidatesChi: sha(path.join(ROOT, 'fixtures/map/chicago-candidates.json')), candidatesBue: sha(path.join(ROOT, 'fixtures/map/buenosaires-candidates.json')), candidatesSyd: sha(path.join(ROOT, 'fixtures/map/sydney-candidates.json')), candidatesOsa: sha(path.join(ROOT, 'fixtures/map/osaka-candidates.json')), candidatesSpk: sha(path.join(ROOT, 'fixtures/map/sapporo-candidates.json')), candidatesFra: sha(path.join(ROOT, 'fixtures/map/frankfurt-candidates.json')), candidatesPar: sha(path.join(ROOT, 'fixtures/map/paris-candidates.json')), candidatesSel: sha(path.join(ROOT, 'fixtures/map/seoul-candidates.json')), candidatesSfo: sha(path.join(ROOT, 'fixtures/map/sanfrancisco-candidates.json')), candidatesDxb: sha(path.join(ROOT, 'fixtures/map/dubai-candidates.json')), prevBatchBridge: process.env.PREV_BATCH_BRIDGE ? sha(process.env.PREV_BATCH_BRIDGE) : null, refPrevMap: process.env.REF_PREV_MAP ? sha(process.env.REF_PREV_MAP) : null };
const testFiles = fs.readdirSync(TESTS).filter(f => /\.js$/.test(f)).sort(); const testsSha = {}; for (const f of testFiles) testsSha[f] = sha(path.join(TESTS, f));
/* every fixture file, before and after: a run must not change them (qa5 regenerates two of them; the bytes must come out the same) */
const fixtureTree = () => { const o = {}; const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((x, y) => x.name < y.name ? -1 : 1)) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else o[path.relative(ROOT, f)] = sha(f); } }; walk(path.join(ROOT, 'fixtures')); return crypto.createHash('sha256').update(JSON.stringify(o)).digest('hex'); };
const fixturesBefore = fixtureTree();
const runId = crypto.randomBytes(6).toString('hex');
fs.writeFileSync(D('BUILD.txt'), ['Phase 5F run ' + runId + ' (' + new Date().toISOString() + '), commit ' + (sh('git rev-parse HEAD') || 'n/a'),
  build.map + '  dist/tokyo-city.html', build.bridge + '  ' + path.relative(ROOT, GAME), build.patch + '  bridge/patch-rev85.py', build.candidates + '  fixtures/map/tokyo-candidates.json', build.index + '  ../../index.html',
  (build.rev85 || 'not given') + '  REV85', 'comparison builds:', (build.prevBridge || 'not given') + '  PREV_BRIDGE', (build.prevMap || 'not given') + '  PREV_MAP', (build.prev5eBridge || 'not given') + '  PREV5E_BRIDGE', (build.prev5fBridge || 'not given') + '  PREV5F_BRIDGE (Phase 5F bridge, qa6a N08)', (build.tokyoRefMap || 'not given') + '  TOKYO_REF_MAP (Phase 5F map, qa6a N02)', (build.prev6aBridge || 'not given') + '  PREV6A_BRIDGE (Phase 6A bridge, qa6b P08)', (build.ref6aMap || 'not given') + '  REF6A_MAP (Phase 6A map, qa6b P02)', (build.prev6bBridge || 'not given') + '  PREV6B_BRIDGE (Phase 6B bridge, qa6c Q08)', (build.ref6bMap || 'not given') + '  REF6B_MAP (Phase 6B map, qa6c Q02)', (build.prevBatchBridge || 'not given') + '  PREV_BATCH_BRIDGE (previous Phase 7 batch / 6C bridge, qa7 S08)', (build.refPrevMap || 'not given') + '  REF_PREV_MAP (previous batch / 6C map, qa7 S02)', build.candidatesLdn + '  fixtures/map/london-candidates.json', build.candidatesHk + '  fixtures/map/hongkong-candidates.json', (build.candidatesNy || 'missing') + '  fixtures/map/newyork-candidates.json', ''].join('\n'));
const envInfo = { node: process.version, platform: os.platform() + ' ' + os.release(), cpus: os.cpus().length, cpuModel: (os.cpus()[0] || {}).model, memMB: Math.round(os.totalmem() / 1048576),
  python: sh('python3 -V'), playwright: (() => { try { return require('playwright/package.json').version; } catch (e) { return null; } })(),
  chromium: (() => { try { return path.basename(path.dirname(path.dirname(require('playwright').chromium.executablePath()))); } catch (e) { return null; } })() };

/* ---- sampling: whole-machine CPU from /proc/stat, RSS of each step's process tree from ps (every 2 s) ---- */
const cpuTicks = () => { try { const a = fs.readFileSync('/proc/stat', 'utf8').split('\n')[0].trim().split(/\s+/).slice(1).map(Number); return { busy: a[0] + a[1] + a[2] + a[5] + a[6], idle: a[3] + a[4] }; } catch (e) { return null; } };
const HZ = 100, running = new Map();
const sample = () => { let out; try { out = execSync('ps -eo pid=,ppid=,rss=,cputime=', { stdio: ['ignore', 'pipe', 'ignore'] }).toString(); } catch (e) { return; }
  const kids = new Map(), rss = new Map(), cpu = new Map(); for (const l of out.split('\n')) { const m = l.trim().split(/\s+/); if (m.length < 4) continue; const [pid, ppid, r, t] = m; (kids.get(ppid) || kids.set(ppid, []).get(ppid)).push(pid); rss.set(pid, +r);
    const tt = t.split(/[-:]/).map(Number); cpu.set(pid, tt.length === 4 ? tt[0] * 86400 + tt[1] * 3600 + tt[2] * 60 + tt[3] : tt[0] * 3600 + tt[1] * 60 + tt[2]); }
  for (const [name, st] of running) { let sum = 0, c = 0, n = 0; const q = [String(st.pid)]; while (q.length) { const p = q.pop(); sum += rss.get(p) || 0; c += cpu.get(p) || 0; n++; for (const k of kids.get(p) || []) q.push(k); } st.peakRssKB = Math.max(st.peakRssKB || 0, sum); st.peakProcs = Math.max(st.peakProcs || 0, n); st.cpuSeen = Math.max(st.cpuSeen || 0, c); } };
const sampler = setInterval(sample, 2000);

const results = {}; const t00 = now(), c00 = cpuTicks();
const runStep = name => new Promise(res => {
  const S = STEPS[name], log = fs.createWriteStream(D(name + '.log'));
  const env = Object.assign({}, process.env, { GAME, REG: RUN, QA_RUN_ID: runId, QA_STEP: name, QA_JOBS: String(JOBS[name] || 1) }, S.env);
  const t0 = now(), c0 = cpuTicks(), startedAt = new Date().toISOString();
  const argv = [process.execPath, path.join(TESTS, S.cmd[0]), ...S.cmd.slice(1)]; if (NICE[name]) argv.unshift('nice', '-n', String(NICE[name]));
  const ch = spawn(argv[0], argv.slice(1), { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
  const st = { pid: ch.pid }; running.set(name, st); ch.stdout.pipe(log); ch.stderr.pipe(log);
  /* when each output line arrived (monotonic, seconds from the step's start): per-test timing without touching the suite */
  const marks = fs.createWriteStream(D('lines-' + name + '.tsv')); let buf = '';
  ch.stdout.on('data', d => { buf += d.toString('utf8'); let i; while ((i = buf.indexOf('\n')) >= 0) { marks.write((now() - t0).toFixed(3) + '\t' + buf.slice(0, i).slice(0, 160).replace(/\t/g, ' ') + '\n'); buf = buf.slice(i + 1); } });
  console.log(`[${(t0 - t00).toFixed(0).padStart(5)}s] start ${name}`);
  ch.on('close', (code, signal) => { running.delete(name); const t1 = now(), c1 = cpuTicks();
    try { process.kill(-ch.pid, 'SIGKILL'); } catch (e) { /* no orphans: the step's process group is gone */ }
    results[name] = { step: name, cmd: S.cmd.join(' '), jobs: JOBS[name] || 1, nice: NICE[name] || 0, exit: code, signal, startedAt, startS: +(t0 - t00).toFixed(1), seconds: +(t1 - t0).toFixed(1),
      machineCpuS: c0 && c1 ? +((c1.busy - c0.busy) / HZ).toFixed(1) : null, treeCpuS: st.cpuSeen || null, peakRssMB: st.peakRssKB ? Math.round(st.peakRssKB / 1024) : null, peakProcs: st.peakProcs || null,
      reports: S.reports.map(r => ({ file: r, exists: fs.existsSync(D(r)), sha256: sha(D(r)) })) };
    console.log(`[${(t1 - t00).toFixed(0).padStart(5)}s] done  ${name} exit ${code}${signal ? ' ' + signal : ''} ${(t1 - t0).toFixed(0)}s`);
    writeRun(false); res(code === 0); });
});
const writeRun = complete => { const t1 = now(), c1 = cpuTicks();
  fs.writeFileSync(D('run.json'), JSON.stringify({ runId, plan: PLAN, lanes, partial: !!ONLY, complete, tests: path.relative(ROOT, TESTS), testsSha, build, env: envInfo, commit: sh('git rev-parse HEAD'), dirty: (sh('git status --porcelain -- tests src bridge build.py fixtures') || '').split('\n').filter(Boolean).length,
    fixtures: { before: fixturesBefore, after: fixtureTree() }, protectedAfter: { index: sha(path.join(ROOT, '../../index.html')), map: sha(path.join(ROOT, 'dist/tokyo-city.html')), bridge: sha(GAME), rev85: process.env.REV85 ? sha(process.env.REV85) : null },
    startedAt: startIso, wallSeconds: +(t1 - t00).toFixed(1), machineCpuS: c00 && c1 ? +((c1.busy - c00.busy) / HZ).toFixed(1) : null, steps: results }, null, 1));
  fs.writeFileSync(D('timing.csv'), 'step,jobs,exit,start_s,seconds,machine_cpu_s,tree_cpu_s,peak_rss_mb,peak_procs\n' + Object.values(results).map(r => [r.step, r.jobs, r.exit, r.startS, r.seconds, r.machineCpuS, r.treeCpuS, r.peakRssMB, r.peakProcs].join(',')).join('\n') + '\n'); };
const startIso = new Date().toISOString();
const stop = sig => { for (const st of running.values()) { try { process.kill(-st.pid, 'SIGKILL'); } catch (e) { } } writeRun(false); console.error('interrupted (' + sig + '): the run is INCOMPLETE'); process.exit(130); };
process.on('SIGINT', () => stop('SIGINT')); process.on('SIGTERM', () => stop('SIGTERM'));

(async () => {
  console.log(`run ${runId} plan=${PLAN} tests=${path.relative(ROOT, TESTS)} lanes=${JSON.stringify(lanes)}`);
  const inPlan = new Set(lanes.flat()); const done = new Map(); /* step -> promise; "after" waits for its dependencies inside this run, never for an old log */
  const fin = {}, ended = {}; for (const s of inPlan) ended[s] = new Promise(r => { fin[s] = r; }); /* a dependency in another lane is waited for, never started early */
  const start = name => { if (!done.has(name)) done.set(name, (async () => { for (const d of STEPS[name].after || []) if (inPlan.has(d)) await ended[d]; const ok = await runStep(name); fin[name](); return ok; })()); return done.get(name); };
  await Promise.all(lanes.map(async lane => { for (const s of lane) await start(s); }));
  clearInterval(sampler); writeRun(true);
  let verdict = { ok: false, note: 'verification skipped' };
  if (!arg('no-verify')) { try { verdict = require('./qa-verify.js').verify(RUN, { partial: ONLY, manifest: arg('manifest') || null }); } catch (e) { verdict = { ok: false, note: 'verifier crashed: ' + e.message }; } fs.writeFileSync(D('verdict.json'), JSON.stringify(verdict, null, 1)); }
  const wall = now() - t00; console.log(`wall ${wall.toFixed(0)}s (${(wall / 60).toFixed(1)} min)  verdict: ${verdict.ok ? 'COMPLETE REGRESSION OK' : 'NOT OK'} ${verdict.summary ? JSON.stringify(verdict.summary) : verdict.note || ''}`);
  for (const p of verdict.problems || []) console.log('  problem: ' + p);
  process.exit(verdict.ok && !ONLY ? 0 : ONLY && verdict.partialOk ? 3 : 1);
})();

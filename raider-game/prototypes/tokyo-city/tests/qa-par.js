/* Phase 5F — run independent browser cases side by side, without changing what each case does.
   QA_JOBS=1 (default): one case after another on the caller's browser, in the given order — exactly the Fix2 behaviour.
   QA_JOBS=N: up to N cases at a time, EACH ON ITS OWN BROWSER PROCESS (own profile, storage, GPU process), closed when the case ends.
   Nothing is shared between cases; results come back in item order, so the verdict code after the loop is the same code.
   A case that throws does not hide: after every case has settled the first error is rethrown (the suite reports it as RUN 失敗). */
'use strict';
const JOBS = Math.max(1, Math.floor(+process.env.QA_JOBS || 1));
/* fn(item, index, browser, before): before() resolves when every EARLIER item has settled (for "the first seed that ended well does X"). */
async function each(items, fn, browser, launch, opts) {
  const n = items.length, out = new Array(n), settled = [], release = [];
  for (let i = 0; i < n; i++) settled.push(new Promise(r => release.push(r)));
  const before = i => () => Promise.all(settled.slice(0, i));
  if (JOBS === 1 || n < 2 || !launch) { for (let i = 0; i < n; i++) { try { out[i] = await fn(items[i], i, browser, before(i)); } finally { release[i](); } } return out; }
  /* start order: the caller may ask for the long cases first (better packing); the order of the RESULTS never changes */
  const order = items.map((_, i) => i); if (opts && opts.weight) order.sort((a, b) => opts.weight(items[b]) - opts.weight(items[a]) || a - b);
  let next = 0, firstErr = null;
  const worker = async () => { for (;;) { const k = next++; if (k >= n) return; const i = order[k]; let b = null;
    try { b = await launch(); out[i] = await fn(items[i], i, b, before(i)); } catch (e) { if (!firstErr) firstErr = e; } finally { release[i](); if (b) await b.close().catch(() => { }); } } };
  await Promise.all(Array.from({ length: Math.min(JOBS, n) }, worker));
  if (firstErr) throw firstErr; return out;
}
module.exports = { JOBS, each };

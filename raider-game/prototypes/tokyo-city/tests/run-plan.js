/* Phase 5F — the plans of tests/run-all.js. A plan is a list of lanes; lanes run side by side, the steps of a lane one after another.
   An entry is a step name or [step, jobs]; jobs is the QA_JOBS of that step (tests/qa-par.js). `serial` (built in) is the Fix2 order, one step at a time, jobs 1.
   The numbers come from measurements on a 4-vCPU machine (docs/PHASE5F.md); on a machine with fewer cores use `serial`. */
'use strict';
module.exports = { plans: {
  /* fast-trial-1 (shots/v5f/runs/fast-trial-1, kept as the record of a FAILED plan): 3 lanes plus jobs 2-5 inside steps = 6-8 browsers on 4 vCPU,
     load average 13-14, every case 2-2.5x slower, and two timing-sensitive checks failed: qa5b B109 (the map treats two taps within 600 ms of
     wall-clock as one; a week step that takes > 600 ms under load makes the second tap a new request) and qa5e-save (page.screenshot 30 s timeout).
     Rule from it: at most ~4 browser processes at once, one per lane; the only step with jobs > 1 is qa4 (its PERF-01 section alone is ~27 min). */
  fast: [
    ['qa3', ['qa4', 2], 'qa5', 'qa5b-node', 'qa6b', 'qa6c-long', 'qa7-long'],             /* the dependency chain, ~2,500 s + qa6b (Phase 6B) + qa6c-long (Phase 6C, Q08) */
    ['qa5e-alloc', 'qa5e-look', 'qa5e-long', 'qa5e-save', 'qa5h', 'qa5c', 'qa6b-long'], /* ~3,000 s in 6A + qa6b-long (Phase 6B, P08) */
    ['qa5b-browser', 'qa5d', 'qa6a', 'qa6a-long', 'qa6c', 'qa7'],                    /* ~1,800 s + qa6a + qa6a-long (Phase 6A, N08) + qa6c (Phase 6C) */
  ],
} };

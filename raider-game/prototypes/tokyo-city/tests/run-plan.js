/* Phase 5F — the plans of tests/run-all.js. A plan is a list of lanes; lanes run side by side, the steps of a lane one after another.
   An entry is a step name or [step, jobs]; jobs is the QA_JOBS of that step (tests/qa-par.js). `serial` (built in) is the Fix2 order, one step at a time, jobs 1.
   The numbers come from measurements on a 4-vCPU machine (docs/PHASE5F.md); on a machine with fewer cores use `serial`. */
'use strict';
module.exports = { plans: {
  fast: [
    ['qa3', ['qa4', 5], 'qa5', 'qa5b-node'], /* the chain of dependencies; PERF-01 of qa4 (one page, ~27 min) sets the floor */
    ['qa5e-alloc', 'qa5e-look', ['qa5e-long', 2], 'qa5e-save', ['qa5c', 2]],
    [['qa5b-browser', 2], ['qa5h', 2], ['qa5d', 2]],
  ],
} };

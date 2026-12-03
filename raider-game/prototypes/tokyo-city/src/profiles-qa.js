/* =====================================================================
   Phase 4 QA profiles (engine checks only — NOT city production).
   Each is the Tokyo layout with ONE engine feature swapped in over the
   west (多摩) area, so the common generator is exercised by data alone:
     qa-ny   right-hand traffic + rotated grid + a diagonal avenue
     qa-hk   steep slope + terraced (stepped) lots with retaining walls,
             river crossings (bridges) kept
     qa-ldn  irregular road graph with T-junctions and curves
   Buildings/landmarks remain Japanese assets: these are not NY/HK/London.
   ===================================================================== */
'use strict';
(() => {
  const T = CE.PROFILES.tokyo, clone = o => JSON.parse(JSON.stringify(o));
  const base = (id, name, gameCityId, seed) => {
    const p = clone(T); Object.assign(p, { id, name, gameCityId, seed, layoutVersion: id + '-Q4.0', qa: true });
    p.curves = p.curves.filter(c => !/多摩/.test(c.name)); /* the west area is replaced by the feature under test */
    return p;
  };
  /* NY-like: right-hand traffic, a 29° rotated grid (avenues + streets) and a diagonal cutting it */
  const ny = base('qa-ny', 'QA: NY風（右側通行・回転グリッド）', 'nyc', 1626);
  ny.style = { regional: 'japan', drive: 'right' }; ny.terrain = null;
  ny.rotGrid = [{ name: 'QAグリッド', cx: -720, cz: 40, rot: 0.506, len: [440, 300], step: [42, 90], cls: ['general', 'local'] }];
  ny.curves.push({ name: 'QA斜め大通り', cls: 'general', pts: [[-850, -120], [-760, -20], [-680, 80], [-600, 190]] });
  /* HK-like: a steep hillside rising from the bay inland, beside a terraced slope (stepped lots) */
  const hk = base('qa-hk', 'QA: HK風（急斜面・段地）', 'hkg', 1841);
  /* both rise westward (away from the core); the slope starts at the terrace's top (base) and their feather bands
     overlap exactly, so the sum is continuous: a terraced lower hillside, then a steep slope off the west edge of view */
  hk.terrain = { rect: [-1020, -150, -410, 330], step: 8, features: [
    { type: 'terrace', name: 'QA段地', h: 30, step: 6, dir: [-1, 0], rect: [-560, -150, -420, 330], feather: [50, 120] },
    { type: 'slope', name: 'QA急斜面', base: 30, h: 110, dir: [-1, 0], rect: [-1010, -150, -510, 330], feather: [50, 120] },
  ] };
  /* London-like: an irregular road graph — T-junctions, a crossroads, curved links */
  const ldn = base('qa-ldn', 'QA: London風（不規則道路）', 'lon', 1666);
  ldn.terrain = null;
  ldn.roadGraph = {
    nodes: [[-850, -100], [-760, -60], [-700, -110], [-640, -40], [-780, 40], [-690, 60], [-610, 90], [-830, 150], [-740, 170], [-660, 220], [-600, 250], [-720, -150]],
    edges: [[0, 1, 'general', [[-805, -88]]], [1, 3, 'general', [[-720, -60], [-680, -45]]], [2, 1, 'local'], [11, 2, 'local'], [1, 4, 'local', [[-775, -10]]],
      [4, 5, 'general', [[-735, 55]]], [5, 6, 'general', [[-650, 70]]], [3, 6, 'local', [[-625, 20]]], [5, 3, 'local'], [4, 7, 'local', [[-815, 95]]],
      [7, 8, 'local', [[-785, 165]]], [8, 5, 'local', [[-710, 120]]], [8, 9, 'general', [[-700, 200]]], [9, 10, 'general']],
    names: ['QA Kings Rd', 'QA High St', 'QA Mews', 'QA Lane', 'QA Row', 'QA Strand', 'QA Strand E', 'QA Walk', 'QA Cut', 'QA Gardens', 'QA Close', 'QA Yard', 'QA Hill', 'QA End'],
  };
  /* landmark models are reused from Tokyo (QA only; a real city gets its own regional assets) */
  for (const p of [ny, hk, ldn]) { CE.PROFILES[p.id] = p; if (CE.CITY_ASSETS && CE.CITY_ASSETS.tokyo) CE.CITY_ASSETS[p.id] = CE.CITY_ASSETS.tokyo; }
})();

/* =====================================================================
   City profile schema (version 2) and validator — common to all cities.
   v2 (Phase 4): gameCityId (explicit link to rev85 CITIES), style.drive
   used by the generator and the traffic, vacantSites, roadGraph (an
   irregular road network), terrain 'slope' / 'terrace' features.
   A v1 profile is migrated (CE.migrateProfile) before it is validated.
   A city is data: this file says what the data must contain, fills in
   defaults, and reports problems before any geometry is generated.
   See docs/PROFILE-SCHEMA.md for the field-by-field description.
   ===================================================================== */
'use strict';
CE.PROFILE_SCHEMA_VERSION = 2;
/* the map's cityId <-> rev85 CITIES id. Explicit (never guessed from the name). QA test areas point at the city they imitate */
CE.CITY_ID_MAP = { tokyo: 'tyo', newyork: 'nyc', hongkong: 'hkg', london: 'lon', chicago: 'chi', buenosaires: 'bue', sydney: 'syd', osaka: 'osa', sapporo: 'spk', frankfurt: 'fra', paris: 'par', seoul: 'sel', sanfrancisco: 'sfo', dubai: 'dxb', 'qa-ny': 'nyc', 'qa-hk': 'hkg', 'qa-ldn': 'lon' };
CE.PROFILE_SCHEMA = {
  required: ['id', 'name', 'seed', 'layoutVersion', 'plan', 'view', 'coast', 'river', 'roads', 'districts', 'facilities', 'entities'],
  defaults: { schema: 2, gameCityId: null, vacantSites: [], roadGraph: null, rotGrid: [], curves: [], islands: [], canals: [], parks: [], plazas: [], decks: [], rails: [], ports: [], landmarks: [], terrain: null, expressway: null, bridge: null, shotengai: null, palace: null, core: null,
    style: { regional: 'japan', drive: 'left' } },
  district: { required: ['id', 'name', 'area', 'mix', 'lot', 'height'], defaults: { setback: { front: [0, 0], side: [0, 0], rear: [0, 0] }, yard: 'none', roads: {}, green: { street: 'street', density: 1 }, blend: 30, res: false, utility: false } },
  roadClasses: ['arterial', 'general', 'local', 'alley'],
  yards: ['none', 'plaza', 'garden', 'parking'],
  zones: ['com', 'res', 'ind'], drives: ['left', 'right'], terrainTypes: ['band', 'hills', 'slope', 'terrace'],
  trees: ['street', 'ginkgo', 'zelkova', 'willow', 'cherry', 'palm', 'park', 'pine', 'conifer'],
};
CE.validateProfile = function (p) {
  const E = [], W = [], S = CE.PROFILE_SCHEMA, num = v => typeof v === 'number' && isFinite(v), rect4 = r => Array.isArray(r) && r.length === 4 && r.every(num) && r[0] < r[2] && r[1] < r[3];
  if (!p || typeof p !== 'object') return { ok: false, errors: ['profile がありません'], warnings: [] };
  for (const k of S.required) if (p[k] == null) E.push(`必須項目 ${k} がありません`);
  if (p.schema != null && p.schema > CE.PROFILE_SCHEMA_VERSION) E.push(`schema ${p.schema} はこのエンジン（${CE.PROFILE_SCHEMA_VERSION}）より新しい`);
  for (const k of ['plan', 'view']) if (p[k] && !(num(p[k].x0) && num(p[k].x1) && num(p[k].z0) && num(p[k].z1) && p[k].x0 < p[k].x1 && p[k].z0 < p[k].z1)) E.push(`${k} の範囲が不正`);
  if (p.view && p.plan && (p.view.x0 < p.plan.x0 || p.view.x1 > p.plan.x1 || p.view.z0 < p.plan.z0 || p.view.z1 > p.plan.z1)) W.push('view が plan の外に出ています（外縁だけが見える）');
  for (const r of p.roads || []) { if (!S.roadClasses.includes(r.cls)) E.push(`道路 ${r.name || ''} の cls ${r.cls} は不明`); if ((r.v == null) === (r.h == null)) E.push('道路は v か h のどちらか一方'); }
  for (const c of p.curves || []) if (!c.pts && !c.fn) E.push(`曲線道路 ${c.name} に pts / fn がない`);
  const ids = new Set(), core = (p.districts || []).filter(d => d.core);
  for (const d of p.districts || []) {
    for (const k of S.district.required) if (d[k] == null) E.push(`地区 ${d.id || '?'} に ${k} がない`);
    if (ids.has(d.id)) E.push(`地区ID ${d.id} が重複`); ids.add(d.id);
    if (d.area && !rect4(d.area)) E.push(`地区 ${d.id} の area が不正`);
    if (d.parent && !(p.districts || []).some(q => q.id === d.parent)) E.push(`地区 ${d.id} の parent ${d.parent} がない`);
    if (d.lot && !(d.lot[0] > 3 && d.lot[1] >= d.lot[0])) E.push(`地区 ${d.id} の lot が不正`);
    if (d.yard && !S.yards.includes(d.yard)) E.push(`地区 ${d.id} の yard ${d.yard} は不明`);
    if (d.mix) for (const t of Object.keys(d.mix)) if (CE.ASSETS && CE.ASSETS.types && !CE.ASSETS.types[t]) E.push(`地区 ${d.id} の建物 ${t} のアセットがない`);
    if (d.green && d.green.street && !S.trees.includes(d.green.street)) W.push(`地区 ${d.id} の街路樹 ${d.green.street} は描画側に専用の形がない（汎用の樹木になる）`);
    if (d.height && d.height.cap != null && d.height.cap < 10) W.push(`地区 ${d.id} の高さ上限が低すぎます`);
  }
  if (!core.length) W.push('core: true の地区がありません（地区別の比較・API の地区一覧が空になる）');
  const ents = new Set((p.entities || []).map(e => e.id));
  for (const f of p.facilities || []) { if (!f.id || !f.cat) E.push('施設に id / cat がない'); if (f.entity && !ents.has(f.entity)) E.push(`施設 ${f.id} の entity ${f.entity} がない`); if (!f.landmark && !(f.at && f.type)) E.push(`施設 ${f.id} に at / type がない`); if (f.landmark && !(p.landmarks || []).some(l => l.id === f.landmark)) E.push(`施設 ${f.id} のランドマーク ${f.landmark} がない`); }
  for (const l of p.landmarks || []) { if (!rect4(l.rect)) E.push(`ランドマーク ${l.id} の rect が不正`); if (CE.CITY_ASSETS && !(CE.CITY_ASSETS[p.id] || {})[l.fn]) W.push(`ランドマーク ${l.id} のモデル ${l.fn} がない（描かれない）`); }
  if (p.terrain) { if (!rect4(p.terrain.rect)) E.push('terrain.rect が不正'); for (const f of p.terrain.features || []) { if (!S.terrainTypes.includes(f.type)) E.push(`地形 ${f.name} の type ${f.type} は不明`);
    const h = f.h != null ? f.h : f.amp; if (h != null && !(num(h) && h >= 0 && h <= 160)) E.push(`地形 ${f.name} の高さ ${h} は範囲外（0〜160 m）`);
    if (f.type === 'slope' && !(num(f.h) && Array.isArray(f.dir) && f.dir.length === 2 && rect4(f.rect))) E.push(`急斜面 ${f.name} には h・dir・rect が必要`);
    if (f.type === 'terrace' && !(num(f.step) && f.step > 0 && rect4(f.rect))) E.push(`段地 ${f.name} には step・rect が必要`); } }
  /* v2 */
  if ((p.schema || 1) >= 2) {
    if (!p.gameCityId) W.push('gameCityId がありません（本編 rev85 の都市と対応付けられない）'); else if (CE.MOCK_CITIES && !CE.MOCK_CITIES.some(c => c.id === p.gameCityId)) E.push(`gameCityId ${p.gameCityId} は本編の都市一覧にない`);
    if (p.gameCityId && CE.CITY_ID_MAP[p.id] && CE.CITY_ID_MAP[p.id] !== p.gameCityId) E.push(`cityId ${p.id} と gameCityId ${p.gameCityId} の対応が CE.CITY_ID_MAP と違う`);
  }
  if (p.style && p.style.drive && !S.drives.includes(p.style.drive)) E.push(`style.drive ${p.style.drive} は left / right のどちらか`);
  const vids = new Set();
  for (const v of p.vacantSites || []) { if (!v.id || vids.has(v.id)) E.push(`更地 ${v.id || '?'} の id が無いか重複`); vids.add(v.id); if (!S.zones.includes(v.zone)) E.push(`更地 ${v.id} の zone ${v.zone} は com / res / ind のどれか`);
    if (!(Array.isArray(v.at) && v.at.length === 2 && v.at.every(num))) E.push(`更地 ${v.id} の at が不正`); else if (p.plan && (v.at[0] < p.plan.x0 || v.at[0] > p.plan.x1 || v.at[1] < p.plan.z0 || v.at[1] > p.plan.z1)) E.push(`更地 ${v.id} が plan の外`);
    if (v.district && !ids.has(v.district)) E.push(`更地 ${v.id} の地区 ${v.district} がない`); if (v.minArea != null && v.maxArea != null && !(v.minArea < v.maxArea)) E.push(`更地 ${v.id} の面積範囲が不正`); }
  if ((p.vacantSites || []).length && (p.vacantSites.length < 1 || p.vacantSites.length > 12)) W.push('更地の数は検証用に 4〜8 件程度を推奨');
  for (const gq of p.rotGrid || []) { const ok2 = a => Array.isArray(a) && a.length === 2 && a.every(num); if (!(num(gq.cx) && num(gq.cz) && num(gq.rot) && ok2(gq.len) && ok2(gq.step) && gq.step.every(v => v >= 12) && Array.isArray(gq.cls) && gq.cls.every(c => S.roadClasses.includes(c)))) E.push(`回転グリッド ${gq.name || ''} には cx・cz・rot・len[2]・step[2](≥12m)・cls[2] が必要`); }
  if (p.roadGraph) { const g = p.roadGraph, nn = (g.nodes || []).length; if (!nn || !Array.isArray(g.edges)) E.push('roadGraph には nodes と edges が必要'); for (const e of g.edges || []) { if (!(e[0] >= 0 && e[0] < nn && e[1] >= 0 && e[1] < nn && e[0] !== e[1])) E.push(`roadGraph の辺 ${JSON.stringify(e)} が不正`); if (e[2] && !S.roadClasses.includes(e[2])) E.push(`roadGraph の辺の cls ${e[2]} は不明`); } }
  return { ok: E.length === 0, errors: E, warnings: W };
};
/* v1 -> v2: nothing is reinterpreted; missing v2 fields get explicit values and the change is listed */
CE.migrateProfile = function (p) {
  const from = p && p.schema || 1; if (!p || from >= CE.PROFILE_SCHEMA_VERSION) return { profile: p, from, to: from, changes: [] };
  const out = Object.assign({}, p), changes = [];
  if (!out.gameCityId && CE.CITY_ID_MAP[out.id]) { out.gameCityId = CE.CITY_ID_MAP[out.id]; changes.push(`gameCityId = ${out.gameCityId}（CE.CITY_ID_MAP）`); }
  if (!out.style) { out.style = { regional: 'japan', drive: 'left' }; changes.push('style = 日本・左側通行（v1 の既定値）'); }
  if (!out.vacantSites) { out.vacantSites = []; changes.push('vacantSites = []（検証用の更地なし）'); }
  out.schema = 2; return { profile: out, from, to: 2, changes };
};
CE.withDefaults = function (p) { const S = CE.PROFILE_SCHEMA, out = Object.assign({}, S.defaults, p); out.districts = (p.districts || []).map(d => Object.assign({}, S.district.defaults, d)); return out; };

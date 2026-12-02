/* =====================================================================
   City profile schema (version 1) and validator — common to all cities.
   A city is data: this file says what the data must contain, fills in
   defaults, and reports problems before any geometry is generated.
   See docs/PROFILE-SCHEMA.md for the field-by-field description.
   ===================================================================== */
'use strict';
CE.PROFILE_SCHEMA_VERSION = 1;
CE.PROFILE_SCHEMA = {
  required: ['id', 'name', 'seed', 'layoutVersion', 'plan', 'view', 'coast', 'river', 'roads', 'districts', 'facilities', 'entities'],
  defaults: { schema: 1, curves: [], islands: [], canals: [], parks: [], plazas: [], decks: [], rails: [], ports: [], landmarks: [], terrain: null, expressway: null, bridge: null, shotengai: null, palace: null, core: null,
    style: { regional: 'japan', drive: 'left' } },
  district: { required: ['id', 'name', 'area', 'mix', 'lot', 'height'], defaults: { setback: { front: [0, 0], side: [0, 0], rear: [0, 0] }, yard: 'none', roads: {}, green: { street: 'street', density: 1 }, blend: 30, res: false, utility: false } },
  roadClasses: ['arterial', 'general', 'local', 'alley'],
  yards: ['none', 'plaza', 'garden', 'parking'],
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
  if (p.terrain) { if (!rect4(p.terrain.rect)) E.push('terrain.rect が不正'); for (const f of p.terrain.features || []) if (!['band', 'hills'].includes(f.type)) E.push(`地形 ${f.name} の type ${f.type} は不明`); }
  return { ok: E.length === 0, errors: E, warnings: W };
};
CE.withDefaults = function (p) { const S = CE.PROFILE_SCHEMA, out = Object.assign({}, S.defaults, p); out.districts = (p.districts || []).map(d => Object.assign({}, S.district.defaults, d)); return out; };

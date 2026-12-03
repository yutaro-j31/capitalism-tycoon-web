/* =====================================================================
   City state for the economy link (city-agnostic, no rendering).
   The renderer is never the source of truth: the game owns this state
   (or its own equivalent) and the map only draws it. IDs:
     cityId      'tokyo'
     districtId  'tokyo:marunouchi'   (the generator's district id, prefixed)
     parcelId    'tokyo.marunouchi.p0042'  land; stable for a layoutVersion
     buildingId  'B:<parcelId>:<gen>'  the physical building; gen++ on rebuild
     facilityId  'hq', 'bank', 'store:0001' ...  a game function, can move
     entityId    'ent.player', 'ent.rival.shinjuku' ...  owners / operators
     modelId     '<type>@<style>:<seed>:f<floors>'  what is drawn (changes with
                 style, rebuild or renovation; never used as an identity)
   Everything here is plain JSON so it survives a style switch, a WebGL
   context loss, a reload, or a new layout version (via migrate()).
   ===================================================================== */
'use strict';
CE.CityState = class {
  constructor(profile) {
    this.v = 2; this.cityId = profile.id; this.layoutVersion = profile.layoutVersion;
    this.parcels = {};    /* parcelId -> { owner, type, floors, gen, status, vacancy, store, anchor:{x,z}, land:{phase, rev, ...} } */
    this.facilities = {}; /* facilityId -> { parcelId, def?, anchor } (only facilities that moved or were created) */
    this.entities = {}; for (const e of profile.entities || []) this.entities[e.id] = Object.assign({}, e);
    this.history = [];    /* retired buildings and every change, newest last (bounded) */
    this.applied = {};    /* eventIds already applied (an event delivered twice is applied once) */
    this.seq = 0;
    /* v2 (Phase 4): the map diff for land. Plain data the economy can rebuild with resync(). */
    this.topo = [];       /* split / merge log, replayed in order at generation: { op, pid|pids, ids|id, anchors, n } */
    this.links = {};      /* economy id -> parcelId: 'site:<siteId>', 'dev:<devId>', 'prop:<propId>' */
    this.groups = {};     /* non-adjacent land assembled by the economy: groupId -> { parcels:[...], primary } */
    this.builds = {};     /* buildKey (devId:startWeek) -> generation, so a replayed event never makes a new building */
    this.gens = {};       /* parcelId -> highest generation ever used (never reused) */
    this.tseq = 0;        /* parcel IDs made by split / merge: <city>.<district>.t<n> */
  }
  parcel(pid) { return this.parcels[pid] || null; }
  /* the sign an owner shows on its buildings: a group company shows its parent's (グループの統一ロゴ) */
  logoOf(id) { let e = id && this.entities[id], n = 0; while (e && e.parent && this.entities[e.parent] && n++ < 8) e = this.entities[e.parent]; return e && e.logo ? { color: e.logo, mark: e.mark || '', id: e.id } : null; }
  patchParcel(pid, o, anchor) { const p = this.parcels[pid] || (this.parcels[pid] = {}); Object.assign(p, o); if (anchor) p.anchor = anchor; return p; }
  note(kind, data) { this.history.push(Object.assign({ n: ++this.seq, kind }, data)); if (this.history.length > 500) this.history.shift(); }
  toJSON() { return { v: this.v, cityId: this.cityId, layoutVersion: this.layoutVersion, parcels: this.parcels, facilities: this.facilities, entities: this.entities, history: this.history, seq: this.seq, applied: this.applied, topo: this.topo, links: this.links, groups: this.groups, builds: this.builds, gens: this.gens, tseq: this.tseq, unplaced: this.unplaced || [] }; }
  /* a v1 save (Phase 2.5 / 3: no land diff) loads as v2 with an empty land diff: the default map is drawn */
  static from(json, profile) { const s = new CE.CityState(profile); if (!json || json.cityId !== profile.id) return s; const base = s.entities, fresh = { topo: [], links: {}, groups: {}, builds: {}, gens: {}, tseq: 0 }; Object.assign(s, JSON.parse(JSON.stringify(json))); for (const k in base) s.entities[k] = Object.assign({}, base[k], s.entities[k]); s.applied = s.applied || {}; for (const k in fresh) if (s[k] == null) s[k] = fresh[k]; if ((json.v || 1) < 2) { s.note('stateMigrated', { from: json.v || 1, to: 2 }); s.v = 2; } return s; }
};
/* explicit migration when the layout version changes (new generator, re-plotted districts, parcel split/merge):
   every override carries the anchor point of its parcel, so it moves to whichever new parcel now contains
   that point (or the nearest one within 25 m). Nothing is silently dropped: unplaced items are returned. */
CE.migrateState = function (state, city, profile) {
  if (state.layoutVersion === profile.layoutVersion) return { moved: 0, unplaced: [] };
  const inPoly = (poly, x, z) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
  const find = a => { if (!a) return null; let best = city.lots.find(l => inPoly(l.poly, a.x, a.z)); if (best) return best; let bd = 25; for (const l of city.lots) { const d = Math.hypot(l.cx - a.x, l.cz - a.z); if (d < bd) { bd = d; best = l; } } return best; };
  const parcels = {}, unplaced = []; let moved = 0;
  for (const [pid, p] of Object.entries(state.parcels)) { const l = find(p.anchor); if (!l) { unplaced.push({ parcelId: pid, data: p }); continue; } if (l.id !== pid) moved++; parcels[l.id] = Object.assign(parcels[l.id] || {}, p, { anchor: { x: l.cx, z: l.cz }, migratedFrom: pid }); }
  for (const f of Object.values(state.facilities)) { const l = find(f.anchor); if (l) { f.parcelId = l.id; f.anchor = { x: l.cx, z: l.cz }; } else unplaced.push({ facility: f }); }
  state.parcels = parcels; if (unplaced.length) state.unplaced = (state.unplaced || []).concat(unplaced.map(u => Object.assign({ from: state.layoutVersion }, u))); /* kept (not drawn, not assigned to a wrong parcel) so a later layout or the economy can resolve them */
  state.note('migrate', { from: state.layoutVersion, to: profile.layoutVersion, moved, unplaced: unplaced.length }); state.layoutVersion = profile.layoutVersion;
  return { moved, unplaced };
};
/* dummy scenario used by the prototype's "demo events" button and by the tests */
CE.demoEvents = [
  { label: '店舗を新規出店', run: M => { const p = M.getParcels({ districtId: 'tokyo:ginza', type: 'commercial' })[3]; return p && M.openStore(p.parcelId, { brand: 'キャピタリア・カフェ', color: '#1f7a5a', entityId: 'ent.player' }); } },
  { label: '本社を移転', run: M => { const p = M.getParcels({ districtId: 'tokyo:shinjuku', type: 'tower' }).find(q => !q.facilityId); return p && M.moveFacility('hq', p.parcelId); } },
  { label: 'ビルを取得', run: M => { const p = M.getParcels({ districtId: 'tokyo:nihonbashi', type: 'office' })[5]; return p && M.transferProperty(p.parcelId, 'ent.player'); } },
  { label: '建て替え（建設中→完成）', run: M => { const p = M.getParcels({ districtId: 'tokyo:marunouchi', type: 'office' })[0] || M.getParcels({ districtId: 'tokyo:marunouchi' })[2]; return p && M.setConstruction(p.parcelId, true, { type: 'tower', floors: 38 }); } },
  { label: '空きテナント', run: M => { const p = M.getParcels({ districtId: 'tokyo:shibuya', type: 'office' })[1]; return p && M.setVacancy(p.parcelId, 0.4); } },
  { label: 'ライバルが取得', run: M => { const p = M.getParcels({ districtId: 'tokyo:ginza', type: 'dept' })[0]; return p && M.transferProperty(p.parcelId, 'ent.rival.shinjuku'); } },
];

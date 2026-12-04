/* =====================================================================
   B0 read-only session (?econ=rev85ro)
   Stands where the mock economy stands for the navigation layer, but
   holds a rev85 SNAPSHOT instead of a game: every intent is refused,
   QA tools are hidden, and "next" moves to the next RECORDED snapshot
   (it never advances the game's week). The placement of each economy
   entity comes from CE.Rev85RO (pure, deterministic) and an external
   allocation table kept per save slot in this map's own storage key.
   ===================================================================== */
'use strict';
(function () {
  const R = () => CE.Rev85RO;
  /* Phase 6A: a map city with a rev85 city id allocates for itself; any other profile (the QA engine profiles) keeps Tokyo's tables as before */
  const mapCityOf = () => { const id = window.CityMap && window.CityMap.getCity ? window.CityMap.getCity().cityId : 'tokyo'; return R().MAP_TO_GAME[id] ? id : 'tokyo'; };
  const RO_MSG = '読み取り専用：本編 rev85 のスナップショットを表示しています。操作は本編の画面で行います（地図からの操作は B1 以降・Owner の承認待ち）';
  const ALLOC_KEY = () => 'cityproto-ro-alloc' + CE.STORE;
  const slotOf = snap => snap ? 'rev85:' + snap.seed + ':' + (snap.company || '') : 'none';
  const loadTables = () => { try { return JSON.parse(localStorage.getItem(ALLOC_KEY()) || '{}') || {}; } catch (e) { return {}; } };
  const saveTables = t => { try { localStorage.setItem(ALLOC_KEY(), JSON.stringify(t)); } catch (e) { /* storage blocked */ } };

  CE.RoSession = function (M, fixtures) {
    const kindNames = Object.fromEntries(Object.entries((CE.DEV_RULES || {}).DEVK || {}).map(([k, v]) => [k, v.n]));
    const tls = Object.assign({}, fixtures || {});
    const self = {
      ro: true, rejected: [], view: null, error: null, timeline: null, index: 0, origin: null,
      s: { week: 0, cash: 0, devp: [], sites: [], companies: [], founded: true, stage: 1, invDept: false, props: [] },
      timelines: () => Object.keys(tls).map(k => ({ id: k, label: (tls[k].provenance && tls[k].provenance.kind) || 'snapshot', n: (tls[k].snapshots || []).length })),
      candidates: () => M.getDevCandidates(),
      /* ---- the bridge contract (same shape as the mock's) ---- */
      gate: f => ({ ok: !!(f && f.roView), reason: RO_MSG }),
      request(intent) { self.rejected.push({ kind: intent && intent.kind, week: self.s.week }); return { ok: false, error: RO_MSG, events: [] }; },
      snapshot() { const v = self.view, w = self.s.week, y = 2025 + Math.floor(w / 52);
        return { ro: true, date: `本編 第${w}週（${y}年）`, week: w, cash: self.s.cash, nw: null, stage: self.s.stage, stageName: '本編 rev85・読み取り専用', founded: true, debt: 0, limit: 0, holdings: [], props: [], loans: [],
          inbox: v && v.ok ? roInbox(v) : [],
          news: v && v.ok ? v.events.slice(0, 10).map(e => ({ w, t: `${EV[e.what] || e.what}（${CONF[e.confidence]}）${e.key}` })) : [] }; },
      landSnapshot: () => self.view && self.view.ok ? self.view.land : { landRev: 0, sites: [] },
      devInit() { /* the read-only session never seeds sites: they come from the game snapshot */ },
      sitePrice: site => site && site.quote != null ? site.quote : null,
      siteByParcel: pid => self.s.sites.find(x => x.parcels.includes(pid)) || null,
      devByParcel: pid => self.s.devp.find(x => x.site.parcels.includes(pid)) || null,
      /* ---- read-only views ---- */
      show(tlId, idx) { const tl = tls[tlId]; if (!tl || !Array.isArray(tl.snapshots) || !tl.snapshots.length) return fail('timeline-missing:' + tlId);
        idx = Math.max(0, Math.min(tl.snapshots.length - 1, idx | 0)); self.timeline = tlId; self.index = idx; self.origin = 'fixture';
        /* replay from the first snapshot of the timeline: the same states always give the same table and placement */
        let table = null, prev = null, out = null; const cands = self.candidates();
        for (let i = 0; i <= idx; i++) { const snap = tl.snapshots[i]; out = R().run(snap, cands, table, { prevSnap: prev, kindNames, layoutVersion: M.getCity().layoutVersion, mapCity: mapCityOf() }); if (!out.ok) return fail(out.error, snap); table = out.alloc.table; prev = snap; }
        return apply(out, tl.snapshots[idx]); },
      next() { return self.timeline ? self.show(self.timeline, self.index + 1) : fail('no-timeline'); },
      prev() { return self.timeline ? self.show(self.timeline, self.index - 1) : fail('no-timeline'); },
      /* a pasted / loaded snapshot (JSON). Its slot's saved table is used, so positions persist across loads of the same save */
      loadJSON(text) { let snap; try { snap = typeof text === 'string' ? JSON.parse(text) : text; } catch (e) { return fail('json-parse'); }
        if (snap && Array.isArray(snap.snapshots)) { tls['loaded'] = snap; return self.show('loaded', snap.snapshots.length - 1); }
        if (snap && snap.player && snap.cos && !snap.schema) snap = R().extract(snap, { source: { kind: 'pasted full save state' } }); /* a raw game state: read the same fields */
        const tables = loadTables(), slot = slotOf(snap), cands = self.candidates();
        const out = R().run(snap, cands, tables[slot] || null, { kindNames, layoutVersion: M.getCity().layoutVersion, mapCity: mapCityOf() }); if (!out.ok) return fail(out.error, snap);
        tables[slot] = out.alloc.table; saveTables(tables); self.timeline = null; self.origin = 'loaded'; return apply(out, snap); },
      tableFor: snap => loadTables()[slotOf(snap)] || null,
      exportTable: () => self.view && self.view.ok ? JSON.stringify(self.view.alloc.table) : null,
    };
    function fail(error, snap) { self.error = error; self.view = { ok: false, error }; /* the map shows nothing rather than a wrong picture; the caller gets the answer only once the map is cleared */ return Promise.resolve(M.resync({ landRev: 0, sites: [] })).then(() => ({ ok: false, error, week: snap && snap.week })); }
    function apply(out, snap) {
      self.error = null; self.view = out; const m = out.model, P = new Map(out.alloc.placements.map(p => [p.key, p]));
      const parcelsOf = key => (P.get(key) || { parcels: [] }).parcels.concat(...((P.get(key) || {}).group || []).map(g => g.parcels));
      self.s.week = m.week; self.s.cash = (m.player.cash || 0) * 1e8; self.s.stage = m.stage || 1; self.s.invDept = !!m.unlock.inv;
      self.s.sites = m.entities.filter(e => e.kind === 'listing').map(e => Object.assign({}, e.site, { parcels: parcelsOf(e.key), quote: e.quote, key: e.key }));
      self.s.devp = m.entities.filter(e => e.kind === 'project').map(e => ({ id: e.econ.devId, own: e.owner.id, ownerRole: e.owner.role, ownerName: e.owner.name, st: e.phase === 'halt' ? 'build' : e.phase, phase: e.phase, site: Object.assign({}, e.site, { parcels: parcelsOf(e.key) }), kind: e.plan && e.plan.kind, spent: e.spent, cost: e.plan ? e.plan.cost : 0, done: e.schedule ? e.schedule.done : null, halt: e.halt, key: e.key, merged: e.merged, land: e.land }));
      self.s.props = m.entities.filter(e => e.kind === 'building').map(e => ({ id: e.econ.propId, own: e.owner.id, ownerRole: e.owner.role, name: e.building.name, kind: e.building.kind, key: out.alloc.placements.find(p => p.entity === e) ? out.alloc.placements.find(p => p.entity === e).key : e.key, parcels: parcelsOf((out.alloc.placements.find(p => p.entity === e) || {}).key) }));
      const ents = [{ id: 'ent.player', name: (snap.company || '自社') + '（本社・本編）', rel: 'self' }].concat((snap.cos || []).map(c => ({ id: R().ownerEntity({ id: c.id, role: c.ctrl === 'P' ? 'controlled' : 'other' }), name: c.name || c.id, rel: c.ctrl === 'P' ? 'self.sub' : 'rival' })));
      M.setRoEntities(ents);
      const r = M.resync(out.land);
      return Promise.resolve(r).then(x => ({ ok: true, week: m.week, placed: out.alloc.placements.length, unplaced: out.alloc.unplaced.length, rejected: (x && x.rejected) || [], inputHash: m.inputHash }));
    }
    self._apply = apply; self._fail = fail; /* shared with the B1/B2 bridge session (econ-bridge-session.js) */
    return self;
  };
  function roInbox(v) { const u = v.alloc.unplaced, other = u.filter(x => x.reason === 'city-not-built' || x.reason === 'other-map-city'), here = u.filter(x => !other.includes(x));
    return here.map(x => ({ t: `地図に置けない：${x.entity && x.entity.name || x.key}（${REASON[x.reason] || x.reason}）`, parcelHint: '' })).concat(other.length ? [{ t: `地図未制作の都市の用地・案件 ${other.length} 件（開発案件の一覧で確認できます）`, parcelHint: '' }] : []); }
  const REASON = { 'city-not-built': '地図未制作の都市', 'other-map-city': '別の都市の地図', 'no-zone-candidate': '用途地域に合う候補なし', 'pool-exhausted': '候補が埋まっている', 'area-out-of-tolerance': '面積の差が許容外', 'anchor-conflict': '保存位置が重なる', 'anchor-missing': '保存位置が地図にない', 'no-site-data': '用地の記録なし', 'no-road-or-shape': '道路に面した・形の合う候補なし' };
  const EV = { acquired: '用地取得', 'listing-gone': '売り出しが消えた', 'completed-hold': '竣工・保有', 'completed-sold': '竣工・売却（買い手の記録なし）', 'completed-sold-or-other': '竣工前に消えた', merged: '用地統合', fraud: '地面師詐欺', 'company-gone': '所有会社の消滅', gone: '消えた（理由不明）', 'prop-gone': '物件の記録が消えた', 'sold-after-completion': '竣工後の売却（sellProp）', 'owner-changed': '所有者の変更', 'site-changed': '用地が変わった', liquidated: '清算', 'company-gone-build': '所有会社の消滅（建物は残る）' };
  const CONF = { confirmed: '確定', inferred: '推定', unknown: '不明' };
  CE.RO_TEXT = { RO_MSG, REASON, EV, CONF, inbox: roInbox };
})();

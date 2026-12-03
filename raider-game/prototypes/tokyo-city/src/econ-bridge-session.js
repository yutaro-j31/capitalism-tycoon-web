/* =====================================================================
   Phase 5B bridge session (B1 + B2, isolated copy only)
   The map runs inside an isolated COPY of rev85 and talks to it through
   window.parent.__atlasBridge:
   - B1: every map intent becomes ONE host.request({reqId, expect, kind…});
     the host replays the same buttons the game shows (act handlers, with
     their permission checks and finally blocks). The map never calls
     devBuy/devStart/... itself.
   - B2: after each request (or week) the map reads the host's confirmed
     events since its cursor; a gap (load / new game / truncated log) means
     a full B0 resync from a fresh snapshot.
   - The placement table lives only in the parent page's memory
     (window.parent.__b5mem): no new field is written into the game save
     before B3 is approved.
   ===================================================================== */
'use strict';
(function () {
  const R = () => CE.Rev85RO;
  const slotOf = snap => snap ? 'rev85:' + snap.seed + ':' + (snap.company || '') : 'none'; /* not a permanent id: see docs (B3 lineage) */
  const memOf = () => { try { const w = window.parent && window.parent !== window ? window.parent : window; return w.__b5mem || (w.__b5mem = { tables: {}, prev: {}, cursors: {} }); } catch (e) { return (window.__b5mem = window.__b5mem || { tables: {}, prev: {}, cursors: {} }); } };
  const KIND_TO_REQ = { devBuy: 1, devStart: 1, devMerge: 1, propSell: 1, nextWeek: 1 };
  const MSG = {
    'modal-open': '本編でダイアログ（週報など）が開いています。「本編の画面に戻る」で閉じてから、もう一度操作してください（本編の画面を飛ばす操作はしません）',
    'stale-revision': '表示が古くなっていました。最新の状態に更新したので、内容を確かめてもう一度操作してください',
    busy: '本編が処理中です。少し待ってからもう一度操作してください',
    'week-mismatch': '週がずれていました。最新の状態に更新しました',
  };
  /* B2 hook -> adapter event (confidence 'confirmed'); only events that decide what parcels do are mapped */
  function mapConfirmed(evs) {
    const out = [];
    for (const e of evs || []) {
      const k = e.siteId != null ? 'site:' + e.siteId : null;
      if (e.type === 'fraud' && k) out.push({ key: k, what: 'fraud', confidence: 'confirmed', devId: e.devId, rev: e.rev, basis: 'B2 hook fraud' });
      else if ((e.type === 'company-gone' || e.type === 'liquidated') && k) out.push({ key: k, what: e.type, confidence: 'confirmed', devId: e.devId, st: e.st, rev: e.rev, basis: 'B2 hook ' + e.type + (e.via ? ' via ' + e.via : '') });
      else if (e.type === 'merged' && e.absorbedSiteId != null) out.push({ key: 'site:' + e.absorbedSiteId, what: 'merged', confidence: 'confirmed', devId: e.absorbedId, into: 'site:' + e.siteId, intoDevId: e.devId, rev: e.rev, basis: 'B2 hook merged' });
      else if (e.type === 'completed-sold' && k) out.push({ key: k, what: 'completed-sold', confidence: 'confirmed', devId: e.devId, rev: e.rev, basis: 'B2 hook completed-sold' });
    }
    return out;
  }

  CE.BridgeSession = function (M, host) {
    const base = CE.RoSession(M, {}), kindNames = Object.fromEntries(Object.entries((CE.DEV_RULES || {}).DEVK || {}).map(([k, v]) => [k, v.n]));
    let seq = 0, last = null; const nonce = Date.now().toString(36); /* request ids: UI-only, never part of the simulation */
    const self = Object.assign(base, {
      ro: false, bridge: true, host, actor: 'P', cursor: null, log: [], resyncs: [], requests: [], renderErrors: [], origin: 'bridge',
      onRefresh: null,
      info: () => host ? host.info() : null,
      actors: () => { try { return host.actors(); } catch (e) { return []; } },
      gate(f) {
        if (!host) return { ok: false, reason: '本編（隔離コピー）に接続していません' };
        if (!f) return { ok: false, reason: '未定義の機能' };
        if (f.st === 'qa') return { ok: false, reason: '試作/QA ツールは本編接続では使えません（本編にない機能）' };
        if (f.roView) return { ok: true };
        if (f.inv || f.bridgeOk) { const a = self.actors(); return a.some(x => !x.why) ? { ok: true } : { ok: false, reason: (a[0] && a[0].why) || '本社に投資部門を置くと使えます' }; }
        return { ok: false, reason: '本編接続（試作）では、この機能は本編の画面で操作します' };
      },
      snapshot() { const v = self.view, w = self.s.week, y = 2025 + Math.floor(w / 52);
        return { ro: false, bridge: true, date: `本編 第${w}週（${y}年）`, week: w, cash: self.s.cash, nw: null, stage: self.s.stage, stageName: '本編 rev85・隔離コピーに接続', founded: true, debt: 0, limit: 0, holdings: [], props: [], loans: [],
          inbox: v && v.ok ? CE.RO_TEXT.inbox(v) : [], news: self.log.slice(-10).reverse().map(e => ({ w: e.week, t: `${CE.RO_TEXT.EV[e.type] || e.type}（確定・本編）${e.siteId ? ' site:' + e.siteId : e.propId ? ' ' + e.propId : ''}` })) }; },
      /* B2: read confirmed events since our cursor and redraw from a fresh snapshot. A gap -> full B0 resync (no inferred releases). */
      refresh(reason) {
        if (!host) return base._fail('no-host');
        let snapAll; try { snapAll = host.snapshot(); } catch (e) { return base._fail('host-snapshot: ' + e.message); }
        const snap = R().extract(snapAll.sub, Object.assign({ source: { kind: 'bridge', reason } }, snapAll.meta)), slot = slotOf(snap), mem = memOf();
        const cur = self.cursor, now = snapAll.cursor; let conf = [], gap = null, got = [];
        if (!cur) gap = 'first'; else if (cur.epoch !== now.epoch) gap = 'epoch';
        else { const g = host.events(cur.epoch, cur.rev); if (g.ok) { got = g.events; conf = mapConfirmed(got); } else gap = g.gap || 'unknown'; }
        if (cur && !gap && now.rev < cur.rev) gap = 'reverse'; /* a cursor never goes back: if it did, start over */
        for (const e of got) { self.log.push(e); } if (self.log.length > 400) self.log.splice(0, self.log.length - 400);
        const prev = gap ? null : mem.prev[slot] || null;
        if (gap) self.resyncs.push({ week: snap.week, gap, reason, at: now });
        let out; try { out = R().run(snap, self.candidates(), mem.tables[slot] || null, { prevSnap: prev, confirmed: conf, kindNames, layoutVersion: M.getCity().layoutVersion }); } catch (e) { return base._fail('adapter: ' + e.message, snap); }
        if (!out.ok) return base._fail(out.error, snap);
        mem.tables[slot] = out.alloc.table; mem.prev[slot] = snap; mem.cursors[slot] = now; self.cursor = now; self.slot = slot;
        let p; try { p = base._apply(out, snap); } catch (e) { self.renderErrors.push({ at: now, reason, error: String(e && e.message || e) }); return Promise.resolve({ ok: false, error: 'render: ' + (e && e.message || e), gap, cursor: now }); } /* a drawing failure is reported, never thrown back into the request */
        p = Promise.resolve(p).then(r => Object.assign(r, { gap, confirmed: conf.length, events: got.length, cursor: now }), e => { self.renderErrors.push({ at: now, reason, error: String(e && e.message || e) }); return { ok: false, error: 'render: ' + (e && e.message || e), gap, cursor: now }; });
        return p.then(r => { try { if (self.onRefresh) self.onRefresh(r); } catch (e) { /* a render error never re-runs the request */ } return r; });
      },
      /* B1: one map intent -> one host request. A failed request changes nothing on the map except a redraw from the game. */
      request(intent) {
        if (!intent || !intent.kind) return { ok: false, error: 'bad-intent', events: [] };
        if (intent.kind === 'devPlan') { const q = host ? host.preview(intent.devId, intent.devKind, intent.grade, intent.f) : { ok: false, error: '未接続' }; return q.ok ? { ok: true, plan: q, events: [] } : { ok: false, error: q.error, events: [] }; } /* pure preview: nothing changes */
        if (!KIND_TO_REQ[intent.kind]) return { ok: false, error: 'この操作は本編接続（試作）では地図から行えません', events: [] };
        if (!host) return { ok: false, error: '本編（隔離コピー）に接続していません', events: [] };
        const sig = JSON.stringify(intent), t = Date.now(); /* nextWeek carries the shown week, so two deliberate weeks differ; a double tap on the same screen does not */
        const reqId = last && last.sig === sig && t - last.t < 600 ? last.reqId : 'map:' + nonce + ':' + (++seq); /* a double tap reuses the id: the host answers it from its cache */
        last = { sig, t, reqId };
        const r = { reqId, expect: self.cursor ? { epoch: self.cursor.epoch, rev: self.cursor.rev } : null };
        if (intent.kind === 'devBuy') Object.assign(r, { kind: 'devBuy', own: intent.own || self.actor, siteId: intent.siteId, dd: intent.dd === true });
        else if (intent.kind === 'devStart') Object.assign(r, { kind: 'devStart', devId: intent.devId, plan: { kind: intent.devKind, grade: intent.grade, f: intent.f, how: intent.how } });
        else if (intent.kind === 'devMerge') Object.assign(r, { kind: 'devMerge', devId: intent.devId, otherId: intent.otherId });
        else if (intent.kind === 'propSell') Object.assign(r, { kind: 'propSell', propId: intent.propId });
        else if (intent.kind === 'nextWeek') Object.assign(r, { kind: 'step', expectWeek: intent.expectWeek != null ? intent.expectWeek : self.s.week }); /* the week the player SAW: a tap on a stale button cannot advance twice */
        let res; try { res = host.request(r); } catch (e) { res = { ok: false, error: 'host: ' + e.message, code: 'exception' }; }
        self.requests.push({ reqId, kind: r.kind, ok: !!res.ok, code: res.code || null, duplicate: !!res.duplicate, week: self.s.week }); if (self.requests.length > 200) self.requests.shift();
        try { self.pending = self.refresh('after:' + r.kind + (res.ok ? '' : ':' + (res.code || 'fail'))); } catch (e) { self.renderErrors.push({ reason: 'refresh', error: String(e && e.message || e) }); self.pending = Promise.resolve({ ok: false, error: 'render' }); } /* redraw from the game either way: the map never moves on its own */
        return { ok: !!res.ok, error: res.ok ? null : (MSG[res.code] || res.error || '本編で変化がありませんでした'), code: res.code || null, duplicate: !!res.duplicate, reqId, events: [], hostEvents: res.events || [], applied: [] };
      },
    });
    return self;
  };
  CE.BRIDGE_TEXT = { MSG, mapConfirmed };
})();

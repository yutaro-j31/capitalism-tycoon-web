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
   - Phase 5C (FIX-01): the placement is computed by a coordinator in the
     GAME page (window.parent.__atlasMap) at the game's own commit points,
     so it keeps up while the map is closed; this map only draws it.
   ===================================================================== */
'use strict';
(function () {
  const R = () => CE.Rev85RO;
  const KIND_TO_REQ = { devBuy: 1, devStart: 1, devMerge: 1, propSell: 1, nextWeek: 1 };
  const MSG = {
    'modal-open': '本編でダイアログ（週報など）が開いています。「本編の画面に戻る」で閉じてから、もう一度操作してください（本編の画面を飛ばす操作はしません）',
    'stale-revision': '表示が古くなっていました。最新の状態に更新したので、内容を確かめてもう一度操作してください',
    busy: '本編が処理中です。少し待ってからもう一度操作してください',
    'week-mismatch': '週がずれていました。最新の状態に更新しました',
    'stale-epoch': '別のゲーム（読み込み前）の操作でした。何もしていません',
    'reqid-conflict': '同じ操作番号で内容の違う要求が来たため、受け付けませんでした',
  };
  const mapConfirmed = evs => R().mapConfirmed(evs); /* moved to the shared module (the game-side coordinator uses the same rules) */

  CE.BridgeSession = function (M, host) {
    const base = CE.RoSession(M, {}), kindNames = Object.fromEntries(Object.entries((CE.DEV_RULES || {}).DEVK || {}).map(([k, v]) => [k, v.n]));
    let seq = 0, last = null; const nonce = Date.now().toString(36); /* request ids: UI-only, never part of the simulation */
    const self = Object.assign(base, {
      ro: false, bridge: true, host, actor: 'P', cursor: null, log: [], resyncs: [], requests: [], renderErrors: [], origin: 'bridge',
      onRefresh: null,
      coord: () => { try { const w = window.parent && window.parent !== window ? window.parent : window; return w.__atlasMap || null; } catch (e) { return null; } },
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
        /* FIX-01 (Phase 5C): the allocation is computed by the coordinator in the GAME page (window.__atlasMap), at the game's own
           commit points, whether or not this map is open. The map only reads that projection and draws it. */
        if (!host) return base._fail('no-host');
        const coord = self.coord(); if (!coord) return base._fail('no-coordinator');
        const gc = R().MAP_TO_GAME[M.getCity().cityId], cq = gc && gc !== 'tyo' ? gc : undefined; /* Phase 6A: this map's rev85 city (Tokyo: no argument, as before) */
        let v; try { v = coord.view('map:' + reason, cq); } catch (e) { return base._fail('coordinator: ' + e.message); }
        if (!v || !v.ok) return base._fail((v && v.error) || 'coordinator');
        const info = coord.info(cq), cands = self.candidates(), ch = R().hash(cands), lay = M.getCity().layoutVersion;
        if (info.layoutVersion !== lay || info.candHash !== ch) return base._fail('layout-mismatch: the game copy was built for ' + info.layoutVersion + ' (' + info.candHash + '), this map is ' + lay + ' (' + ch + ')');
        const snap = R().extract(v.snapAll.sub, Object.assign({ source: { kind: 'bridge', reason } }, v.snapAll.meta)), now = v.cursor;
        const cur = self.cursor; let got = [];
        if (cur && cur.epoch === now.epoch) { const g = host.events(cur.epoch, cur.rev); if (g.ok) got = g.events; } /* for the map's own news list only; the placement never depends on it */
        for (const e of got) { self.log.push(e); } if (self.log.length > 400) self.log.splice(0, self.log.length - 400);
        const moved = !cur || cur.epoch !== now.epoch || cur.rev !== now.rev || cur.gen !== now.gen;
        if (v.gap && moved) self.resyncs.push({ week: snap.week, gap: v.gap, reason, at: now }); /* the coordinator's resync, recorded once */
        self.cursor = now; self.slot = 'coordinator';
        let p; try { p = base._apply(v.out, snap); } catch (e) { self.renderErrors.push({ at: now, reason, error: String(e && e.message || e) }); return Promise.resolve({ ok: false, error: 'render: ' + (e && e.message || e), gap: v.gap, cursor: now }); } /* a drawing failure is reported, never thrown back into the request */
        p = Promise.resolve(p).then(r => Object.assign(r, { gap: v.gap, events: got.length, cursor: now }), e => { self.renderErrors.push({ at: now, reason, error: String(e && e.message || e) }); return { ok: false, error: 'render: ' + (e && e.message || e), gap: v.gap, cursor: now }; });
        return p.then(r => { try { if (self.onRefresh) self.onRefresh(r); } catch (e) { /* a render error never re-runs the request */ } return r; });
      },
      /* B1: one map intent -> one host request. A failed request changes nothing on the map except a redraw from the game. */
      request(intent) {
        if (!intent || !intent.kind) return { ok: false, error: 'bad-intent', events: [] };
        if (intent.kind === 'devPlan') { const q = host ? host.preview(intent.devId, intent.devKind, intent.grade, intent.f) : { ok: false, error: '未接続' }; return q.ok ? { ok: true, plan: q, events: [] } : { ok: false, error: q.error, events: [] }; } /* pure preview: nothing changes */
        if (!KIND_TO_REQ[intent.kind]) return { ok: false, error: 'この操作は本編接続（試作）では地図から行えません', events: [] };
        if (!host) return { ok: false, error: '本編（隔離コピー）に接続していません', events: [] };
        const sig = JSON.stringify(intent), t = Date.now(); /* nextWeek carries the shown week, so two deliberate weeks differ; a double tap on the same screen does not */
        const again = last && last.sig === sig && t - last.t < 600; /* a double tap / a retry after a render failure resends the SAME request (same id, same expected state): the host answers it from its cache */
        const reqId = again ? last.reqId : 'map:' + nonce + ':' + (++seq);
        const r = again ? JSON.parse(JSON.stringify(last.r)) : { reqId, expect: self.cursor ? { epoch: self.cursor.epoch, rev: self.cursor.rev, gen: self.cursor.gen } : null };
        last = { sig, t, reqId, r: again ? last.r : null };
        if (intent.kind === 'devBuy') Object.assign(r, { kind: 'devBuy', own: intent.own || self.actor, siteId: intent.siteId, dd: intent.dd === true });
        else if (intent.kind === 'devStart') Object.assign(r, { kind: 'devStart', devId: intent.devId, plan: { kind: intent.devKind, grade: intent.grade, f: intent.f, how: intent.how } });
        else if (intent.kind === 'devMerge') Object.assign(r, { kind: 'devMerge', devId: intent.devId, otherId: intent.otherId });
        else if (intent.kind === 'propSell') Object.assign(r, { kind: 'propSell', propId: intent.propId });
        else if (intent.kind === 'nextWeek') Object.assign(r, { kind: 'step', expectWeek: intent.expectWeek != null ? intent.expectWeek : self.s.week }); /* the week the player SAW: a tap on a stale button cannot advance twice */
        if (!last.r) last.r = JSON.parse(JSON.stringify(r));
        let res; try { res = host.request(r); } catch (e) { res = { ok: false, error: 'host: ' + e.message, code: 'exception' }; }
        self.requests.push({ reqId, kind: r.kind, ok: !!res.ok, code: res.code || null, duplicate: !!res.duplicate, week: self.s.week }); if (self.requests.length > 200) self.requests.shift();
        try { self.pending = self.refresh('after:' + r.kind + (res.ok ? '' : ':' + (res.code || 'fail'))); } catch (e) { self.renderErrors.push({ reason: 'refresh', error: String(e && e.message || e) }); self.pending = Promise.resolve({ ok: false, error: 'render' }); } /* redraw from the game either way: the map never moves on its own */
        return { ok: !!res.ok, warning: res.warning || null, plan: res.plan, error: res.ok ? null : (MSG[res.code] || res.error || '本編で変化がありませんでした'), code: res.code || null, duplicate: !!res.duplicate, reqId, events: [], hostEvents: res.events || [], applied: [] };
      },
    });
    return self;
  };
  CE.BRIDGE_TEXT = { MSG, mapConfirmed };
})();

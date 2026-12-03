/* =====================================================================
   MOCK development economy (Phase 4) — mirrors rev85's land development
   rules so the map can show the whole "vacant land -> building" life cycle.
   NOT the game's engine. Every rule below is re-typed from rev85
   (index.html: ZONE, DEVK, devCan, siteGen, sitePrice, devBuy, devPlan,
   devStart, devMerge, devStep) and every figure is labelled 試作 on screen.
   Units: like rev85, money inside this file is in 億円 (pxR rounds to
   0.01億 = 100万円); the mock's cash (yen) is touched only through pay().
   Rules that rev85 does NOT have (demolition, split, an arbitrary sale of a
   finished building, a forced halt) are QA-only: their intents start with
   'qa' and every screen that offers them says 「試作/QA」.
   The map never calls anything here directly: it sends intents through
   the adapter and draws the events. Land events are STATE events: each
   carries the whole state of one site and a revision number (rev) that
   only grows, so a late or repeated event can never roll the map back.
   ===================================================================== */
'use strict';
(function () {
  /* ---- rev85 tables (text and numbers copied; the hash is the mock's own) ---- */
  const ZONE = { com: { n: '商業地', kinds: ['office', 'retail', 'condo', 'hotel', 'tower', 'mixed', 'lab', 'medical', 'arena', 'parking'], far: [6, 10] }, res: { n: '住宅地', kinds: ['resi', 'condo', 'apt', 'house', 'care', 'parking'], far: [2, 4] }, ind: { n: '工業地', kinds: ['logi', 'factory', 'dc', 'solar', 'parking'], far: [1.5, 2.5] } };
  const DEVK = { office: { n: 'オフィスビル', cm2: .0055 }, retail: { n: '商業施設', cm2: .0045 }, logi: { n: '物流倉庫', cm2: .0025 }, resi: { n: '賃貸マンション', cm2: .0042 }, apt: { n: '一棟アパート', cm2: .0032 }, condo: { n: '分譲マンション', cm2: .0048 },
    hotel: { n: 'ホテル', cm2: .006, vm: 1.03, risk: .1, wk: 1.1 }, tower: { n: 'タワーマンション', cm2: .0058, vm: 1.06, risk: .06, wk: 1.3, minFar: 6, presale: true }, mixed: { n: '複合施設（都市再開発）', cm2: .0058, vm: 1.05, risk: .08, wk: 1.4, minArea: 5000 },
    house: { n: '戸建て住宅', cm2: .0035, vm: 1.02, risk: .03, wk: .5, farCap: .8 }, factory: { n: '工場', cm2: .003, vm: 1, risk: .05, wk: .8 }, lab: { n: '研究開発施設', cm2: .0065, vm: 1.02, risk: .06, wk: 1 },
    dc: { n: 'データセンター', cm2: .011, vm: 1.06, risk: .09, wk: 1.1, power: true }, parking: { n: '駐車場', cm2: .0006, vm: 1, risk: .02, wk: .25, farCap: 1 }, medical: { n: '医療施設', cm2: .0068, vm: 1.01, risk: .03, wk: 1.1 },
    care: { n: '高齢者住宅', cm2: .0045, vm: 1.01, risk: .04, wk: .9 }, solar: { n: '太陽光発電所', cm2: .0012, vm: 1.01, risk: .06, wk: .4, farCap: 1 }, arena: { n: 'アリーナ・スタジアム', cm2: .0085, vm: .97, risk: .14, wk: 1.3, minArea: 6000 } };
  const LANDPX_JP = { tyo: [2699100, 466400, 400000] }; /* rev85: 東京都の公示平均（円/㎡）com / res / ind */
  CE.DEV_RULES = { ZONE, DEVK, LANDPX_JP }; /* read-only, for the screens */
  const pxR = v => Math.round(v * 100) / 100, clamp = CE.clamp, H = s => CE.hash(s) >>> 0;
  const landYen = (ct, zone) => (LANDPX_JP[ct] || LANDPX_JP.tyo)[zone === 'com' ? 0 : zone === 'ind' ? 2 : 1];
  const grp = n => Math.round(n).toLocaleString();
  const fm = v => CE.yen(v * 1e8);
  const gauss = s => { const a = (H(s + ':a') % 10000 + 0.5) / 10000, b = (H(s + ':b') % 10000 + 0.5) / 10000; return Math.sqrt(-2 * Math.log(a)) * Math.cos(2 * Math.PI * b); }; /* rev85 hgauss stand-in */

  const P = CE.MockGame.prototype;
  /* the economy's own view of the sites. In the mock the sites stand on the map's verification parcels: the map tells
     where they are (parcelId, district, area, zoning) once; from then on the economy owns them (price, owner, state). */
  P.devInit = function (parcels) {
    const s = this.s; if (s.sites) return;
    s.sites = []; s.devp = []; s.devSeq = 0; s.landRev = 0; s.relist = []; s.devGame = { infl: 2, gdp: 2.5, rate: 2, mult: 1.18 }; s.devLog = [];
    for (const q of parcels || []) s.sites.push(this.siteGen(q));
  };
  P.siteGen = function (q) { /* rev85 siteGen with the map's parcel instead of a random area; zone is the parcel's zoning */
    const ct = q.city || 'tyo', cn = (CE.MOCK_CITIES || []).find(c => c.id === ct), h = H((ct === 'tyo' ? 'tyo' : ct) + ':site:' + q.parcelId), zone = q.zone || 'com', Z = ZONE[zone], risky = q.risky != null ? !!q.risky : (h >>> 13) % 100 < 12;
    /* the site id carries the game city AND the map city (parcelId's first part), so two maps never share a site id */
    const mapCity = q.parcelId.split('.')[0], tail = q.parcelId.split('.').slice(1).join('_');
    return { id: 'L' + ct + (mapCity === 'tokyo' ? '' : '_' + mapCity.replace(/[^a-z0-9]/g, '')) + tail, city: ct, n: `${cn ? cn.n : ct}${q.districtName || ''}の用地`, zone, area: Math.round(q.area), far: +(Z.far[0] + ((h >>> 9) % 10) / 10 * (Z.far[1] - Z.far[0])).toFixed(1),
      pxm2: +(landYen(ct, zone) / 1e8 * (risky ? .8 : 1) * (.85 + ((h >>> 17) % 30) / 100)).toFixed(6), risky, parcels: [q.parcelId], part: null };
  };
  P.sitePrice = function (st) { const g = this.s.devGame; return pxR(st.area * st.pxm2 * (1 + .04 * (g.gdp - 2.5))); };
  P.devCash = function () { return this.s.cash / 1e8; };
  P.pay = function (oku) { this.s.cash -= oku * 1e8; };
  P.devCan = function (p, kind) { const D = DEVK[kind], st = p && p.site; if (!D || !st) return '建てられません'; if (!ZONE[st.zone].kinds.includes(kind)) return `${ZONE[st.zone].n}には建てられません`;
    if (D.minArea && st.area < D.minArea) return `${D.n}には${grp(D.minArea)}m²以上の用地が必要です（いま${grp(st.area)}m²。隣の用地と統合できます）`; if (D.minFar && st.far < D.minFar) return `${D.n}には容積率${Math.round(D.minFar * 100)}%以上が必要です`;
    return ''; }; /* rev85 also checks power for a data centre: Tokyo is a large city, so it always passes */
  P.devPlan = function (p, kind, grade, f) { const st = p.site, D = DEVK[kind] || {}, g = this.s.devGame, gfa = Math.round(st.area * (D.farCap != null ? Math.min(st.far, D.farCap) : st.far) * clamp(f == null ? 1 : f, .5, 1)), unit = DEVK[kind].cm2 * (grade === 'hi' ? 1.35 : 1) * (1 + Math.max(0, g.infl - 2) * .02), cost = pxR(gfa * unit), weeks = Math.max(8, Math.round(clamp(52 + gfa / 1000 * 6, 52, 156) * (D.wk || 1)));
    const value = pxR(this.devVal(p.land, cost, g.mult, weeks, D) * (grade === 'hi' ? 1.05 : 1)); return { gfa, cost, weeks, value, start20: pxR(cost * .2) }; };
  P.devVal = (land, cost, m, weeks, D) => D && D.wk ? (land * (1 + (m - 1) * Math.min(1, weeks / 104)) + cost * m) * (D.vm || 1) : (land + cost) * m;
  /* one site's whole state as the map needs it (a STATE event, not a delta) */
  P.landObj = function (st, p) {
    const phase = !p ? 'none' : p.st === 'build' ? (p.haltNeed != null || p.qaHalt ? 'halt' : 'build') : p.st;
    const o = { siteId: st.id, devId: p ? p.id : null, parcels: st.parcels.slice(), part: st.part, zone: st.zone, area: st.area, far: st.far, phase, listed: !p && st.listed !== false, priceMock: !p ? this.sitePrice(st) : null,
      owner: p ? 'ent.player' : null, ready: p ? p.ready : null, risky: !!st.risky };
    if (p && (p.st === 'build' || p.st === 'done' || p.st === 'sold')) Object.assign(o, { kind: p.kind, kindName: DEVK[p.kind].n, grade: p.grade, gfa: p.gfa, cost: p.cost, spent: pxR(p.spent), progress: p.st === 'build' ? Math.min(0.999, p.spent / Math.max(1e-9, p.cost)) : 1, w0: p.w0, doneWeek: p.done, weeks: p.wks, how: p.how, halt: p.halt || 0, haltNeed: p.haltNeed, qaHalt: !!p.qaHalt, buildKey: p.id + ':' + p.w0 });
    if (p && p.st === 'done') Object.assign(o, { propId: 'D' + p.id, value: p.value, buildingOwner: 'ent.player' });
    if (p && p.st === 'sold') Object.assign(o, { buildingOwner: 'ent.buyer', owner: 'ent.buyer', sale: p.sale });
    if (p && p.merged) o.merged = p.merged;
    if (p && p.demolished) o.demolished = p.demolished;
    return o;
  };
  P.landState = function (st, p, extra) { return this.ev('landState', Object.assign(this.landObj(st, p), { rev: ++this.s.landRev }, extra || {})); };
  const findP = (s, id) => (s.devp || []).find(x => x.id === id);
  P.landSnapshot = function () { /* resync: the whole land picture in one go (the map replaces what it shows with this) */
    const s = this.s; if (!s.sites) return { landRev: 0, sites: [] }; const out = [];
    for (const st of s.sites) out.push(Object.assign(this.landObj(st, null), { rev: s.landRev }));
    for (const p of s.devp) out.push(Object.assign(this.landObj(p.site, p), { rev: s.landRev }));
    for (const r of s.relist) out.push(Object.assign(this.landObj(Object.assign({}, r.site, { listed: false }), null), { rev: s.landRev }));
    return { landRev: s.landRev, week: s.week, sites: out };
  };

  const prevRequest = P.request;
  P.request = function (I) {
    const s = this.s; I = I || {};
    if (!/^(dev|qa)/.test(I.kind || '')) return prevRequest.call(this, I);
    if (!s.sites) this.devInit([]);
    const st = I.siteId ? s.sites.find(x => x.id === I.siteId) : null, p = I.devId != null ? findP(s, I.devId) : null;
    switch (I.kind) {
      case 'devBuy': { /* rev85 devBuy(k='P', siteId, dd) */
        if (!st) return this.fail('用地がありません（売り出し中ではありません）');
        if (!(s.invDept && s.stage >= 2)) return this.fail('投資部と不動産の機能が必要です（本社に投資部門を置き、「大株主」の段階で不動産が解放されます）');
        const px = this.sitePrice(st), fee = I.dd ? pxR(px * .005) : 0; if (this.devCash() < px + fee - 1e-9) return this.fail(`資金が足りません（${fm(px + fee)}）`);
        const risk = (st.risky ? .003 : .0002) * (I.dd ? .1 : 1) * (1 - .5 * 0), fraud = (H('fraud:P:' + st.id) % 1e6) / 1e6 < risk;
        this.pay(px); if (fee) this.pay(fee);
        s.sites = s.sites.filter(x => x !== st);
        const np = { id: ++s.devSeq, own: 'P', site: st, land: px, spent: 0, st: I.dd ? 'dd' : 'land', w: s.week, ready: s.week + (I.dd ? 2 : 0), fraud: fraud ? s.week + 4 + H(st.id + ':fr') % 9 : null };
        s.devp.push(np); s.devLog.push({ w: s.week, t: `用地取得 ${st.n} ${fm(px)}${I.dd ? `（権利調査 ${fm(fee)}）` : ''}` });
        return { ok: true, events: [this.landState(st, np, { cause: 'devBuy', amount: px + fee })] };
      }
      case 'devPlan': { /* preview only: nothing changes (rev85 devPlan is a pure function) */
        if (!p) return this.fail('用地がありません'); const why = this.devCan(p, I.devKind); if (why) return this.fail(why);
        return { ok: true, events: [], plan: Object.assign(this.devPlan(p, I.devKind, I.grade, I.f), { kind: I.devKind, kindName: DEVK[I.devKind].n }) };
      }
      case 'devStart': { /* rev85 devStart(p, kind, grade, f, how) */
        if (p && p.st === 'dd') return this.fail('権利調査中です'); if (!p || p.st !== 'land') return this.fail('着工できる用地ではありません'); if (s.week < p.ready) return this.fail('権利調査中です');
        { const why = this.devCan(p, I.devKind); if (why) return this.fail(why); }
        const q = this.devPlan(p, I.devKind, I.grade, I.f); if (this.devCash() < q.cost * .2) return this.fail(`着工には資金が要ります（建築費の20% ${fm(q.cost * .2)}）`);
        Object.assign(p, { st: 'build', kind: I.devKind, grade: I.grade === 'hi' ? 'hi' : 'std', gfa: q.gfa, cost: q.cost, w0: s.week, done: s.week + q.weeks, wks: q.weeks, how: I.devKind === 'condo' ? 'sell' : (I.how === 'hold' || I.how === 'lease' ? 'hold' : 'sell'), pre: 0, halt: 0, haltNeed: null });
        s.devLog.push({ w: s.week, t: `着工 ${p.site.n} ${DEVK[p.kind].n} 延床${grp(q.gfa)}m² 建築費${fm(q.cost)}` });
        return { ok: true, events: [this.landState(p.site, p, { cause: 'devStart' })] };
      }
      case 'devMerge': { /* rev85 devMerge(aId, bId): no adjacency rule in the game; the map decides how to draw it */
        const a = findP(s, I.devId), b = findP(s, I.otherId);
        if (!a || !b || a === b) return this.fail('用地がありません'); if (a.own !== b.own) return this.fail('同じ所有者の用地だけ統合できます'); if (a.st !== 'land' || b.st !== 'land' || s.week < a.ready || s.week < b.ready) return this.fail('未着工の用地（権利調査済み）だけ統合できます');
        if (a.fraud != null || b.fraud != null) return this.fail('権利関係が確定していない用地は統合できません'); if (a.site.city !== b.site.city || a.site.zone !== b.site.zone) return this.fail('同じ都市・同じ用途地域の用地だけ統合できます');
        const fee = pxR((a.land + b.land) * .01); if (this.devCash() < fee - 1e-9) return this.fail(`統合の費用${fm(fee)}が払えません`);
        this.pay(fee); const area = a.site.area + b.site.area, far = +((a.site.far * a.site.area + b.site.far * b.site.area) / area).toFixed(1);
        a.site = Object.assign({}, a.site, { area, far, n: `${a.site.n.replace('の用地', '')}・${b.site.n.replace('東京', '').replace('の用地', '')}の用地`, parcels: a.site.parcels.concat(b.site.parcels), part: null }); a.land += b.land; a.spent += b.spent; a.merged = (a.merged || 0) + 1 + (b.merged || 0);
        s.devp = s.devp.filter(x => x !== b); s.devLog.push({ w: s.week, t: `用地統合 ${grp(area)}m² 費用${fm(fee)}` });
        return { ok: true, events: [this.ev('landMerged', { devId: a.id, otherId: b.id, siteId: a.site.id, otherSiteId: b.site.id, parcels: a.site.parcels.slice() }), this.landState(a.site, a, { cause: 'devMerge', retiredSite: b.site.id })] };
      }
      /* ---- QA-only (rev85 has none of these): labelled 試作/QA on every screen ---- */
      case 'qaSplit': { /* split owned, surveyed, unbuilt land into two halves (the map must have said the halves are valid) */
        if (!p || p.st !== 'land' || s.week < p.ready) return this.fail('未着工の保有地（権利調査済み）だけ分筆できます（QA）'); if (p.fraud != null) return this.fail('権利関係が確定していない用地は分筆できません（QA）');
        if (p.site.parcels.length !== 1) return this.fail('統合した用地は分筆できません（QA）'); if (p.site.area / 2 < 150) return this.fail('分筆後の面積が最低規模（150m²）を下回ります（QA）'); if (!I.mapOk) return this.fail('地図上で分筆できない区画です（接道・最低幅8m）（QA）');
        const half = Math.floor(p.site.area / 2), np = { id: ++s.devSeq, own: 'P', site: Object.assign({}, p.site, { id: p.site.id + '-2', area: p.site.area - half, part: 2, n: p.site.n.replace('の用地', '（2）の用地') }), land: pxR(p.land / 2), spent: 0, st: 'land', w: s.week, ready: s.week, fraud: null };
        p.site = Object.assign({}, p.site, { area: half, part: 1, n: p.site.n.replace('の用地', '（1）の用地') }); p.land = pxR(p.land - np.land); s.devp.push(np);
        return { ok: true, events: [this.ev('landSplit', { devId: p.id, newDevId: np.id, parcel: p.site.parcels[0], qa: true }), this.landState(p.site, p, { cause: 'qaSplit' }), this.landState(np.site, np, { cause: 'qaSplit' })] };
      }
      case 'qaDemolish': { /* a held building comes down: the land goes back to vacant owned land (QA). Cost 2% of the book */
        if (!p || p.st !== 'done') return this.fail('保有中の竣工建物だけ解体できます（QA）'); const cost = pxR(p.value * .02); if (this.devCash() < cost) return this.fail(`解体費${fm(cost)}が足りません（QA）`);
        this.pay(cost); delete s.props['D' + p.id]; Object.assign(p, { st: 'land', ready: s.week, kind: null, gfa: null, cost: null, spent: 0, value: null, how: null, demolished: (p.demolished || 0) + 1 });
        return { ok: true, events: [this.landState(p.site, p, { cause: 'qaDemolish' })] };
      }
      case 'qaHalt': { if (!p || p.st !== 'build') return this.fail('工事中の案件だけ止められます（QA）'); p.qaHalt = !p.qaHalt; return { ok: true, events: [this.landState(p.site, p, { cause: 'qaHalt' })] }; }
      case 'qaSellBuilding': { /* sale of a held, finished building at its book value less 3% (rev85 sells only at completion) */
        if (!p || p.st !== 'done') return this.fail('保有中の竣工建物だけ売却できます（QA）'); const sale = pxR(p.value * .97); s.cash += sale * 1e8; delete s.props['D' + p.id]; Object.assign(p, { st: 'sold', sale });
        return { ok: true, events: [this.landState(p.site, p, { cause: 'qaSellBuilding', amount: sale })] };
      }
      case 'qaFastForward': { /* the same weekly rules, several weeks at once (never a shortcut to completion) */
        const n = clamp(Math.floor(I.weeks || 1), 1, 260), events = []; for (let i = 0; i < n; i++) events.push(...this.advance().events); return { ok: true, events, qa: true };
      }
      case 'qaFraud': { if (!p || p.st === 'done' || p.st === 'sold') return this.fail('対象の用地がありません（QA）'); p.fraud = s.week + 1; return { ok: true, events: [] }; }
      default: return this.fail('未対応の操作です（試作）');
    }
  };
  /* rev85 devStep(), run from the week */
  P.devStep = function () {
    const s = this.s, events = []; if (!s.sites) return events;
    for (const r of s.relist.slice()) if (s.week >= r.week) { /* land lost to a fraud is offered again after half a year (rev85: a sold site is replaced after 26 weeks) */
      s.relist = s.relist.filter(x => x !== r); const st = Object.assign({}, r.site, { listed: true }); delete st.listed; s.sites.push(st); events.push(this.landState(st, null, { cause: 'relisted' })); }
    for (const p of s.devp.slice()) {
      if (p.fraud != null && s.week >= p.fraud) { const back = pxR((p.land + p.spent) * (H(p.site.id + ':rc') % 21) / 100), lost = p.land + p.spent - back; s.cash += back * 1e8;
        s.devp = s.devp.filter(x => x !== p); const st = Object.assign({}, p.site, { listed: false }); s.relist.push({ site: Object.assign({}, p.site), week: s.week + 26 }); s.devLog.push({ w: s.week, t: `地面師詐欺 ${p.site.n} 損失${fm(lost)}（回収${fm(back)}）` });
        events.push(this.landState(st, null, { cause: 'fraud', lost, back, gone: true })); continue; }
      if (p.st === 'dd' && s.week >= p.ready) { p.st = 'land'; events.push(this.landState(p.site, p, { cause: 'ddDone' })); continue; }
      if (p.st !== 'build') continue;
      const wk = Math.max(0, p.cost - p.spent) / Math.max(1, p.done - s.week + 1);
      if (p.qaHalt || (wk > 0 && this.devCash() < wk - 1e-9)) { const first = p.haltNeed == null; p.done++; p.halt = (p.halt || 0) + 1; p.haltNeed = wk; p.haltW = s.week; events.push(this.landState(p.site, p, { cause: first ? 'halt' : 'haltWeek' })); continue; }
      const resumed = p.haltNeed != null; p.haltNeed = null; this.pay(wk); p.spent += wk;
      if (p.kind === 'condo' || (DEVK[p.kind] || {}).presale) p.pre = Math.min(1, p.pre + .025 * clamp(s.devGame.mult - .6, .2, 1.5));
      if (s.week < p.done) { events.push(this.landState(p.site, p, { cause: resumed ? 'resume' : 'progress' })); continue; }
      const D = DEVK[p.kind] || {}, V = this.devVal(p.land, p.cost, s.devGame.mult, p.wks, D) * (p.grade === 'hi' ? 1.05 : 1) * (D.risk ? clamp(1 + D.risk * gauss('dv:' + p.id + ':' + p.w0), .55, 1.5) : 1), basis = p.land + p.spent, sale = pxR(p.kind === 'condo' || D.presale ? V * (p.pre + (1 - p.pre) * .9) : V * .97);
      if (p.how === 'hold') { p.st = 'done'; p.value = pxR(V); s.props['D' + p.id] = { parcelId: p.site.parcels[0], value: V * 1e8, rent: V * 1e8 * 0.045 / 52, name: p.site.n.replace('の用地', '') + DEVK[p.kind].n, dev: true, devId: p.id }; s.devLog.push({ w: s.week, t: `竣工・保有 ${p.site.n} 評価${fm(V)} 原価${fm(basis)}` }); }
      else { p.st = 'sold'; p.sale = sale; s.cash += sale * 1e8; s.devLog.push({ w: s.week, t: `竣工・売却 ${p.site.n} ${fm(sale)}（損益${fm(sale - basis)}）` }); }
      events.push(this.landState(p.site, p, { cause: 'completed', basis: pxR(basis) }));
    }
    return events;
  };
  const prevAdvance = P.advance;
  P.advance = function () { /* the dev step runs inside the same week, before the week event */
    const r = prevAdvance.call(this), wkEv = r.events.pop(), dev = this.devStep(); r.events.push(...dev, wkEv); return r; };
  const prevSnap = P.snapshot;
  P.snapshot = function () { const o = prevSnap.call(this), s = this.s; o.devp = (s.devp || []).map(p => ({ id: p.id, st: p.st, site: p.site.id, parcels: p.site.parcels, kind: p.kind, area: p.site.area })); o.sites = (s.sites || []).map(x => ({ id: x.id, parcels: x.parcels, zone: x.zone, area: x.area, price: this.sitePrice(x) })); o.invDept = s.invDept; return o; };
  /* helpers for screens (read-only) */
  P.siteByParcel = function (pid) { const s = this.s; if (!s.sites) return null; return s.sites.find(x => x.parcels.includes(pid)) || null; };
  P.devByParcel = function (pid) { const s = this.s; if (!s.devp) return null; return s.devp.find(p => p.site.parcels.includes(pid)) || null; };
  CE.DEV_FMT = { fm, grp, pxR };
})();

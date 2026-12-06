/* =====================================================================
   MOCK economy for the map prototype — NOT the game's economy engine.
   It stands in for rev85 only so the map can be driven end to end:
   the map sends INTENTS, this mock validates them (unlock stage, cash,
   limits) and returns EVENTS; the map draws the events. In the real
   integration rev85's own handlers do this job and the map only ever
   receives events and snapshots. Every figure here is invented and is
   labelled 「試作データ」 on screen. Its RNG is its own (never the game's).
   Names of screens, tabs and unlock conditions mirror rev85 (see
   docs/NAV-MAP.md), they are not imported from it.
   ===================================================================== */
'use strict';
CE.MOCK_CITIES = [ /* the 26 cities of rev85's CITIES table (id, name, lon, lat) — read-only copy for the world map */
  ['nyc', 'ニューヨーク', -74, 40.7], ['tor', 'トロント', -79.4, 43.7], ['chi', 'シカゴ', -87.6, 41.9], ['sfo', 'サンフランシスコ', -122.4, 37.8],
  ['mex', 'メキシコシティ', -99.1, 19.4], ['sao', 'サンパウロ', -46.6, -23.5], ['bue', 'ブエノスアイレス', -58.4, -34.6],
  ['lon', 'ロンドン', -0.1, 51.5], ['par', 'パリ', 2.35, 48.85], ['fra', 'フランクフルト', 8.7, 50.1], ['zur', 'チューリッヒ', 8.5, 47.4], ['sto', 'ストックホルム', 18.1, 59.3],
  ['dxb', 'ドバイ', 55.3, 25.2], ['los', 'ラゴス', 3.4, 6.5], ['jnb', 'ヨハネスブルグ', 28, -26.2], ['bom', 'ムンバイ', 72.9, 19.1],
  ['sin', 'シンガポール', 103.8, 1.35], ['hkg', '香港', 114.2, 22.3], ['sha', '上海', 121.5, 31.2], ['sel', 'ソウル', 127, 37.6], ['syd', 'シドニー', 151.2, -33.9],
  ['tyo', '東京', 139.7, 35.7], ['osa', '大阪', 135.5, 34.7], ['ngo', '名古屋', 136.9, 35.2], ['fuk', '福岡', 130.4, 33.6], ['spk', '札幌', 141.35, 43.06],
].map(([id, n, lon, lat]) => ({ id, n, lon, lat, built: id === 'tyo' || id === 'nyc' || id === 'hkg' || id === 'lon' || id === 'chi' || id === 'bue' || id === 'syd' || id === 'osa' || id === 'spk' || id === 'fra' || id === 'par' || id === 'sel' || id === 'sfo' || id === 'dxb' })); /* Phase 6A: Tokyo and New York have a map; Phase 6B: Hong Kong; Phase 6C: London; Phase 7: Chicago, Buenos Aires, Sydney, Osaka, Sapporo, Frankfurt, Paris, Seoul, San Francisco, Dubai */

/* rev85 STAGES (names and conditions copied as text, used for lock messages) */
CE.MOCK_STAGES = [null,
  { n: '個人投資家', cond: '最初から' },
  { n: '大株主', cond: '初めて5%以上を保有、または純資産80億円' },
  { n: '経営者', cond: '初めて経営権を取得、または純資産150億円' },
  { n: '財閥', cond: '3社を支配、または純資産400億円' },
];

CE.MockGame = class {
  constructor(seed) {
    this.R = CE.rng((seed || 2027) ^ 0x2545f491);
    const R = this.R;
    this.s = {
      week: 1, year: 2027, month: 1, stage: 3, founded: true, cash: 150e8, loans: [], holdings: {}, props: {}, invDept: false,
      companies: [
        { id: 'c1', name: '新宿ホールディングス', tk: '8001', ind: '不動産', entity: 'ent.rival.shinjuku', price: 2150, shares: 4.0e6, own: 0, logo: '#c0392b', mark: '新' },
        { id: 'c2', name: '大手町重工', tk: '7011', ind: '鉄鋼', entity: 'ent.rival.otemachi', price: 3480, shares: 3.1e8, own: 0, logo: '#2c3e50', mark: '大' },
        { id: 'c3', name: 'キャピタリア中央銀行', tk: '8306', ind: '銀行', entity: 'ent.bank.capitalia', price: 1290, shares: 9.8e8, own: 0, logo: '#1f5fa8', mark: '銀' },
        { id: 'c4', name: '丸の内キャピタル証券', tk: '8604', ind: '銀行', entity: 'ent.ib.marunouchi', price: 890, shares: 6.0e8, own: 0, logo: '#6c3fa0', mark: '証' },
        { id: 'c5', name: '京橋エステート', tk: '8830', ind: '不動産', entity: 'ent.re.kyobashi', price: 1760, shares: 2.2e8, own: 0, logo: '#1e8c6b', mark: '京' },
        { id: 'c6', name: 'キャピタリア経済新聞', tk: '9404', ind: '通信', entity: 'ent.media', price: 640, shares: 1.1e8, own: 0, logo: '#8a6d1f', mark: '経' },
      ],
      news: [{ w: 1, t: '日経平均が前週比 +1.2%', cat: '市場' }, { w: 1, t: '大手町重工が決算を発表（増収減益）', cat: '企業', fac: 'rival2' }, { w: 1, t: 'キャピタリア中央銀行が融資枠を拡大', cat: '金融', fac: 'bank' }],
      inbox: [{ id: 'i1', t: '融資枠の見直し期限まであと2週', fac: 'bank' }, { id: 'i2', t: '日本橋の中層ビルに売却の打診があります', parcelHint: 'nihonbashi' }, { id: 'i3', t: '新宿ホールディングスの株価が急落しました', fac: 'rival1' }],
      builds: [], seq: 0, log: [],
    };
    for (const c of this.s.companies) c.hist = [c.price];
    this.entities = {}; for (const c of this.s.companies) this.entities[c.entity] = { logo: c.logo, mark: c.mark, company: c.id };
    this.entities['ent.player'] = { logo: '#c9a227', mark: 'キ', company: null };
    void R;
  }
  /* rev85 gates, mirrored: has(feature) by stage, preCo (no company yet), bank for an individual from stage 2, peDesk */
  gate(fn) {
    const s = this.s, FEAT = { tob: 2, short: 2, realty: 2, neg: 2, ceo: 3, found: 3, pe: 3, expand: 3, lbo: 4, divest: 4, holdipo: 4 };
    if (fn.needCo && !s.founded) return { ok: false, reason: '会社を創業すると使えます（本編：個人投資家の段階では本社がありません）' };
    if (fn.feat && (FEAT[fn.feat] || 1) > s.stage) { const st = CE.MOCK_STAGES[FEAT[fn.feat]]; return { ok: false, reason: `「${st.n}」の段階で解放（条件：${st.cond}）` }; }
    if (fn.bank && !s.founded && s.stage < 2) return { ok: false, reason: '個人の段階では「大株主」になると銀行ローンが使えます' };
    if (fn.peDesk && !(s.invDept || s.stage >= 4)) return { ok: false, reason: '本社に投資部門を置く、またはPE案件に入札すると使えます（本編の peDesk 条件）' };
    if (fn.inv && !(s.invDept && s.stage >= 2)) return { ok: false, reason: s.invDept ? '「大株主」の段階で不動産の機能が解放されます' : '本社に投資部門を置くと使えます（本編 devBuy の条件：deptOn("inv") と has("realty")）' };
    return { ok: true };
  }
  price(c) { return c.price; }
  holdVal() { return this.s.companies.reduce((a, c) => a + c.own * c.price, 0); }
  propVal() { return Object.values(this.s.props).reduce((a, p) => a + p.value, 0); }
  debt() { return this.s.loans.reduce((a, l) => a + l.left, 0); }
  /* rev85 devValue('P'): land and work in progress at cost (rev85 removes finished projects from S.devp; the mock keeps them for the map, so done/sold are excluded here) */
  devBook() { return (this.s.devp || []).filter(p => p.own === 'P' && !['done', 'sold', 'gone'].includes(p.st)).reduce((a, p) => a + ((p.land || 0) + (p.spent || 0)) * 1e8, 0); }
  nw() { return this.s.cash + this.holdVal() + this.propVal() + this.devBook() - this.debt(); }
  limit() { return Math.max(0, this.nw() * 0.25); }
  snapshot() { const s = this.s; return { mock: true, date: `${s.year}年${s.month}月 第${((s.week - 1) % 4) + 1}週`, week: s.week, cash: s.cash, nw: this.nw(), stage: s.stage, stageName: CE.MOCK_STAGES[s.stage].n, founded: s.founded, debt: this.debt(), limit: this.limit(), holdings: s.companies.filter(c => c.own > 0).map(c => ({ id: c.id, name: c.name, n: c.own, value: c.own * c.price })), props: Object.values(s.props), loans: s.loans.slice(), news: s.news.slice(-12).reverse(), inbox: s.inbox.slice() }; }
  ev(type, data) { return Object.assign({ eventId: 'mock-' + (++this.s.seq), week: this.s.week }, data, { type }); } /* the event type always wins over a data field */
  fail(error) { return { ok: false, error, events: [] }; }
  /* ---------- intents ---------- */
  request(intent) {
    const s = this.s, I = intent || {};
    switch (I.kind) {
      case 'buyStock': case 'sellStock': {
        const c = s.companies.find(q => q.id === I.companyId); if (!c) return this.fail('銘柄が見つかりません'); const n = Math.floor(I.shares || 0); if (n <= 0) return this.fail('株数を指定してください');
        const amt = n * c.price;
        if (I.kind === 'buyStock') { if (amt > s.cash) return this.fail(`現金が足りません（必要 ${CE.yen(amt)}・現金 ${CE.yen(s.cash)}）`); s.cash -= amt; c.own += n; }
        else { if (n > c.own) return this.fail('保有株数を超えています'); s.cash += amt; c.own -= n; }
        const events = [this.ev('trade', { companyId: c.id, side: I.kind === 'buyStock' ? 'buy' : 'sell', shares: n, amount: amt })];
        if (c.own / c.shares > 0.5 && !c.ctrl) { c.ctrl = true; events.push(this.ev('companyAcquired', { companyId: c.id, entityId: c.entity, parent: 'ent.player', name: c.name })); }
        if (c.own / c.shares <= 0.5 && c.ctrl) { c.ctrl = false; events.push(this.ev('companyReleased', { companyId: c.id, entityId: c.entity })); }
        if (I.kind === 'buyStock' && s.stage < 2 && c.own / c.shares >= 0.05) { s.stage = 2; events.push(this.ev('stageUp', { stage: 2 })); }
        return { ok: true, events };
      }
      case 'tob': {
        const g = this.gate({ feat: 'tob' }); if (!g.ok) return this.fail(g.reason);
        const c = s.companies.find(q => q.id === I.companyId); if (!c) return this.fail('銘柄が見つかりません'); if (c.ctrl) return this.fail('すでに支配しています');
        const need = Math.ceil(c.shares * 0.51 - c.own), amt = need * c.price * 1.25;
        if (amt > s.cash) return this.fail(`TOBの資金が足りません（必要 ${CE.yen(amt)}・プレミアム25%込み）`);
        s.cash -= amt; c.own += need; c.ctrl = true;
        return { ok: true, events: [this.ev('trade', { companyId: c.id, side: 'tob', shares: need, amount: amt }), this.ev('companyAcquired', { companyId: c.id, entityId: c.entity, parent: 'ent.player', name: c.name })] };
      }
      case 'borrow': {
        const g = this.gate({ bank: true }); if (!g.ok) return this.fail(g.reason);
        const room = this.limit() - this.debt(); if (I.amount > room) return this.fail(`融資枠を超えます（残り ${CE.yen(Math.max(0, room))}）`);
        s.cash += I.amount; s.loans.push({ id: 'L' + (++s.seq), amount: I.amount, left: I.amount, rate: 2.1, weeks: 52 });
        return { ok: true, events: [this.ev('loan', { amount: I.amount })] };
      }
      case 'repay': {
        const l = s.loans.find(q => q.id === I.loanId); if (!l) return this.fail('借入が見つかりません'); if (l.left > s.cash) return this.fail('現金が足りません');
        s.cash -= l.left; s.loans = s.loans.filter(q => q !== l); return { ok: true, events: [this.ev('repaid', { loanId: l.id })] };
      }
      case 'buyProperty': {
        const small = I.value < 3e8; if (!small) { const g = this.gate({ feat: 'realty' }); if (!g.ok) return this.fail(g.reason + '（小さな物件は今でも買えます）'); }
        if (s.props[I.parcelId]) return this.fail('すでに保有しています'); if (I.value > s.cash) return this.fail(`現金が足りません（必要 ${CE.yen(I.value)}）`);
        s.cash -= I.value; s.props[I.parcelId] = { parcelId: I.parcelId, value: I.value, rent: I.value * 0.045 / 52, name: I.name };
        return { ok: true, events: [this.ev('ownerChanged', { parcelId: I.parcelId, to: 'ent.player', from: I.from || null, reason: 'purchase', amount: I.value })] };
      }
      case 'sellProperty': {
        const p = s.props[I.parcelId]; if (!p) return this.fail('この物件は保有していません'); s.cash += p.value * 0.97; delete s.props[I.parcelId];
        return { ok: true, events: [this.ev('ownerChanged', { parcelId: I.parcelId, to: I.buyer || null, from: 'ent.player', reason: 'sale', amount: p.value * 0.97 })] };
      }
      case 'openStore': {
        const g = this.gate({ feat: 'ceo', needCo: true }); if (!g.ok) return this.fail(g.reason); const cost = 0.6e8; if (cost > s.cash) return this.fail('出店資金が足りません');
        s.cash -= cost; return { ok: true, events: [this.ev('storeOpened', { parcelId: I.parcelId, brand: I.brand || 'キャピタリア・カフェ', color: '#1f7a5a', entityId: 'ent.player' })] };
      }
      case 'closeStore': return { ok: true, events: [this.ev('storeClosed', { facilityId: I.facilityId })] };
      case 'moveHQ': { const g = this.gate({ needCo: true }); if (!g.ok) return this.fail(g.reason); const cost = 2e8; if (cost > s.cash) return this.fail('移転費用が足りません'); s.cash -= cost; return { ok: true, events: [this.ev('hqMoved', { parcelId: I.parcelId })] }; }
      case 'redevelop': {
        const g = this.gate({ feat: 'ceo', needCo: true }); if (!g.ok) return this.fail(g.reason); if (!s.props[I.parcelId]) return this.fail('自社の物件だけ建て替えられます');
        const cost = 9e8; if (cost > s.cash) return this.fail(`建て替え資金が足りません（必要 ${CE.yen(cost)}）`); s.cash -= cost; s.builds.push({ parcelId: I.parcelId, done: s.week + 2, type: I.type || 'tower', floors: I.floors || 32 });
        return { ok: true, events: [this.ev('constructionStarted', { parcelId: I.parcelId, building: I.type || 'tower', floors: I.floors || 32, doneWeek: s.week + 2 })] };
      }
      case 'setInvDept': { const g = this.gate({ feat: 'pe' }); if (!g.ok) return this.fail(g.reason); s.invDept = true; return { ok: true, events: [this.ev('deptOpened', { dept: 'inv' })] }; }
      case 'nextWeek': return this.advance();
      default: return this.fail('未対応の操作です（試作）');
    }
  }
  /* ---------- the week (simulated in the prototype only) ---------- */
  advance() {
    const s = this.s, R = this.R, events = [];
    s.week++; if ((s.week - 1) % 4 === 0) { s.month++; if (s.month > 12) { s.month = 1; s.year++; } }
    for (const c of s.companies) { c.price = Math.max(50, Math.round(c.price * (1 + (R() - 0.48) * 0.06))); c.hist.push(c.price); if (c.hist.length > 52) c.hist.shift(); }
    for (const l of s.loans) { const pay = Math.min(l.left, l.amount / l.weeks + l.left * l.rate / 100 / 52); s.cash -= pay; l.left = Math.max(0, l.left - l.amount / l.weeks); }
    s.loans = s.loans.filter(l => l.left > 1);
    for (const p of Object.values(s.props)) s.cash += p.rent;
    for (const b of s.builds.filter(q => q.done <= s.week)) events.push(this.ev('constructionCompleted', { parcelId: b.parcelId, building: b.type, floors: b.floors }));
    s.builds = s.builds.filter(q => q.done > s.week);
    const mover = s.companies[Math.floor(R() * s.companies.length)], ch = mover.hist.length > 1 ? mover.price / mover.hist[mover.hist.length - 2] - 1 : 0;
    s.news.push({ w: s.week, t: `${mover.name} の株価が${ch >= 0 ? '上昇' : '下落'}（${(ch * 100).toFixed(1)}%）`, cat: '市場' });
    if (s.week % 3 === 0) s.inbox.push({ id: 'i' + s.week, t: '空室のテナント募集に応募がありました（試作）', parcelHint: 'shibuya' });
    events.push(this.ev('week', { week: s.week }));
    return { ok: true, events };
  }
};
CE.yen = v => { const a = Math.abs(v), sg = v < 0 ? '−' : ''; return a >= 1e8 ? sg + (a / 1e8).toFixed(a >= 1e10 ? 0 : 1) + '億円' : a >= 1e4 ? sg + Math.round(a / 1e4).toLocaleString() + '万円' : sg + Math.round(a) + '円'; };

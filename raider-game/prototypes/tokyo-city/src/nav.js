/* =====================================================================
   Map-Driven Navigation (prototype)
   World map -> city -> building / facility -> function screen -> result
   on the map -> back. Facilities map onto rev85's screens (docs/NAV-MAP.md).
   The map never changes money itself: every action is an INTENT sent
   through the bridge (CE.EconAdapter) to the economy — here the mock in
   econ-mock.js, later rev85 — and only the returned EVENTS change the map.
   Every lock is checked in one place (gate) on the way in, and again by
   the economy when the intent arrives, so navigation cannot bypass it.
   ===================================================================== */
'use strict';
CE.EconAdapter = function (game) { /* the bridge: snapshot out, intents in, events back. A failed request changes nothing. */
  return {
    snapshot: () => game.snapshot(),
    gate: fn => game.gate(fn),
    request(intent) { const r = game.request(intent), x = { code: r.code || null, duplicate: !!r.duplicate, reqId: r.reqId || null }; /* the bridge session's request id / duplicate flag pass through */ if (!r.ok) return Object.assign({ ok: false, error: r.error, events: [], applied: [] }, x); const applied = window.CityMap.applyEvents(r.events); try { window.dispatchEvent(new CustomEvent('econ-changed')); } catch (e) { /* old browsers */ } return Object.assign({ ok: true, events: r.events, applied }, x); },
    replay(events) { return window.CityMap.applyEvents(events); }, /* for tests: deliver the same events again */
  };
};
(function () {
  const $ = s => document.querySelector(s), esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const ready = () => new Promise(r => { const f = () => (window.__city && window.__city.ready && window.CityMap && window.CityMap.hooks) ? r() : setTimeout(f, 120); f(); });
  const isTest = /[?&#]navtest/.test(location.href);
  let G = null, B = null, M = null; /* mock game, bridge, map API */
  const fav = new Set(); try { (JSON.parse(localStorage.getItem('cityproto-fav' + CE.STORE) || '[]')).forEach(x => fav.add(x)); } catch (e) { /* storage */ }
  const saveFav = () => { try { localStorage.setItem('cityproto-fav' + CE.STORE, JSON.stringify([...fav])); } catch (e) { /* storage */ } };
  const nav = { screen: 'city', fs: null, worldCam: null, log: [] }; window.__nav = nav;

  /* ---------- the function registry: facility -> rev85 screens ---------- */
  const STATUS = { bridge: '本編接続（試作・隔離コピー）', mock: '試作（モック接続）', none: '未接続（入口のみ）', map: '地図の機能', qa: '試作/QA（本編にない）' };
  const F = {
    'hq.grp': { label: '経営（グループ）', ref: '本社タブ＞グループ（renderHQ, HQ_TABS: grp）', needCo: true, st: 'mock' },
    'hq.acc': { label: '財務（経理）', ref: '本社タブ＞経理（HQ_TABS: acc）', needCo: true, st: 'mock' },
    'hq.hr': { label: '人事', ref: '本社タブ＞人事（HQ_TABS: hr）', needCo: true, st: 'mock' },
    'hq.board': { label: '組織（CXO・取締役）', ref: '本社タブ＞CXO・取締役（HQ_TABS: board）', needCo: true, st: 'mock' },
    'hq.subs': { label: '子会社', ref: '企業群タブ（renderPort, 財閥の段階）', needCo: true, st: 'mock' },
    'hq.move': { label: '本社を移転', ref: '本社オフィス（cityOffice / hqhere）', needCo: true, st: 'mock' },
    'ex.list': { label: '銘柄一覧', ref: '市場タブ（renderMarket）', st: 'mock' },
    'ex.trade': { label: '株式取引', ref: '企業詳細の売買（renderCompany）', st: 'mock' },
    'ex.port': { label: '保有資産', ref: '資産／保有タブ（renderPort）', st: 'mock' },
    'bank.loan': { label: '融資・借入', ref: '銀行タブ＞ビジネスローン（bankHTML: borrow / loantake）', bank: true, st: 'mock' },
    'bank.repay': { label: '返済', ref: '銀行タブ（loanoff / repay）', bank: true, st: 'mock' },
    'co.detail': { label: '企業詳細', ref: '企業詳細（renderCompany）', st: 'mock' },
    'co.holders': { label: '株主', ref: '企業詳細＞主要株主（ownmap）', st: 'mock' },
    'co.tob': { label: '買収（TOB）', ref: '企業詳細＞公開買付け（tender / tob）', feat: 'tob', st: 'mock' },
    'co.manage': { label: '経営', ref: '経営タブ（配当・価格・広告・増資）', feat: 'ceo', needCtrl: true, st: 'none' },
    're.detail': { label: '物件詳細', ref: '資産タブ＞不動産（realtySection / propRow）', st: 'mock' },
    're.buy': { label: '取得', ref: '不動産の購入（pbuy）', st: 'mock' },
    're.sell': { label: '売却', ref: '不動産の売却（psell）', st: 'mock' },
    're.dev': { label: '開発・建て替え', ref: '開発（devplan / devstart）', feat: 'ceo', needCo: true, st: 'mock' },
    're.list': { label: '物件一覧', ref: '不動産投資（realtySection）', st: 'mock' },
    'pe.funds': { label: 'ファンド', ref: '投資タブ（renderPE: ファンド）', peDesk: true, st: 'none' },
    'pe.deals': { label: '投資案件', ref: '投資タブ（pesearch / pebid）', peDesk: true, st: 'none' },
    'pe.manage': { label: '投資先管理', ref: '投資タブ（peco / peexit）', peDesk: true, st: 'none' },
    'vc.deals': { label: 'スタートアップ投資', ref: 'VC（vcopen / vcbuy）', peDesk: true, st: 'none' },
    'news.list': { label: 'ニュース', ref: 'ニュースタブ（renderNews）', st: 'mock' },
    'st.world': { label: '都市間移動', ref: '世界地図（ATLAS / city）', st: 'map' },
    'home.pres': { label: '個人資産', ref: '個人タブ（renderPres）', st: 'mock' },
    'fac.ops': { label: '生産・設備投資', ref: '事業運営（ops / opsmode）', feat: 'ceo', st: 'none' },
    'store.ops': { label: '店舗の運営', ref: '事業運営（ops）', st: 'mock' },
    /* Phase 4: land and development (rev85: 本社＞投資部＞不動産開発 devBox). PE/VC are reached through the HQ investment department first */
    'hq.inv': { label: '投資部門', ref: '本社タブ＞投資部（deptOn("inv")・peDesk・devBox）', needCo: true, st: 'mock' },
    'land.info': { roView: true, label: '用地の情報', ref: '不動産開発＞用地一覧（devBox: S.sites / S.devp）', st: 'mock' },
    'land.buy': { label: '用地を取得', ref: '不動産開発＞取得（devbuy: devBuy(k, siteId, dd)）', inv: true, st: 'mock' },
    'land.plan': { label: '計画・プレビュー', ref: '不動産開発＞計画（devPlan）', inv: true, st: 'mock' },
    'land.start': { label: '着工', ref: '不動産開発＞着工（devstart: devStart）', inv: true, st: 'mock' },
    'land.progress': { roView: true, label: '工事の進捗', ref: '不動産開発＞進行中の案件（devBox / devStep）', inv: true, st: 'mock' },
    'land.merge': { label: '用地の統合', ref: '不動産開発＞用地統合（devmerge: devMerge(aId, bId)）', inv: true, st: 'mock' },
    'land.dev': { roView: true, label: '開発案件の一覧', ref: '本社＞投資部＞不動産開発（devBox）', inv: true, st: 'mock' },
    'land.sell': { label: '建物を売却', ref: '本編の物件一覧＞売却（psell: 本社が持つ竣工物件だけ）', inv: true, st: 'bridge' },
    'land.game': { label: '本編の開発画面で開く', ref: '本社 › 投資 › 不動産開発（devBox）／支配下の会社は 事業タブ（ctab ops）', st: 'bridge' }, /* 5D B4: bridge only */
    'land.qa': { label: '試作/QA ツール', ref: '本編にない機能（分筆・解体・任意売却・中断・早送り・詐欺の発生）', st: 'qa' },
  };
  const BY_CAT = { own: ['hq.grp', 'hq.inv', 'hq.acc', 'hq.hr', 'hq.board', 'hq.subs', 'hq.move'], exchange: ['ex.list', 'ex.trade', 'ex.port'], bank: ['bank.loan', 'bank.repay', 'co.detail'], ib: ['co.detail', 'co.holders', 'co.tob'], rival: ['co.detail', 'co.holders', 'co.tob', 'co.manage'],
    re: ['re.list', 'co.detail', 'co.tob'], pe: ['pe.funds', 'pe.deals', 'pe.manage'], vc: ['vc.deals', 'pe.funds'], news: ['news.list', 'co.detail'], station: ['st.world'], home: ['home.pres'], factory: ['fac.ops'], store: ['store.ops'] };
  const gate = (id, ctx) => { const f = F[id]; if (!f) return { ok: false, reason: '未定義の機能' }; const g = B.gate(f); if (!g.ok) return g; if (f.needCtrl) { const c = ctx && ctx.company; if (!c || !c.ctrl) return { ok: false, reason: '経営権（50%超）を取得すると使えます' }; }
    if (/^land\./.test(id) && ctx && ctx.rec) { const why = landWhy(id, ctx.rec); if (why) return { ok: false, reason: why }; } return { ok: true }; };
  /* the land state decides which development screens can act (the economy checks the same again) */
  const landOf = rec => rec && rec.parcelId ? (window.CityMap.getParcel(rec.parcelId) || {}).land || { phase: 'none', listed: true } : null;
  const landWhy = (id, rec) => { const ld = landOf(rec); if (!ld) return ''; const ph = ld.phase, wk = G.s.week;
    if (id === 'land.buy') return ph !== 'none' ? 'この用地はすでに取得されています' : ld.listed === false ? '売り出しはありません（地面師詐欺のあと半年で再び売り出されます）' : '';
    if (id === 'land.plan' || id === 'land.start') return ph === 'dd' ? `権利調査中です（第${ld.ready}週に完了。いま第${wk}週）` : ph === 'build' || ph === 'halt' ? 'すでに着工しています（二重着工はできません）' : ph !== 'land' ? '保有している未着工の用地だけ計画できます' : '';
    if (id === 'land.progress') return ph === 'build' || ph === 'halt' || ph === 'dd' ? '' : '工事中の案件はありません';
    if (id === 'land.merge') return ph !== 'land' ? '未着工の保有地（権利調査済み）だけ統合できます' : '';
    return ''; };
  /* which company (mock) stands behind a building */
  const companyOf = rec => { if (!rec) return null; const e = rec.owner || (rec.fac && rec.fac.entity); return G.s.companies.find(c => c.entity === e) || null; };
  const LAND_FNS = { none: ['land.info', 'land.buy'], dd: ['land.info', 'land.progress', 'land.plan', 'land.qa'], land: ['land.plan', 'land.info', 'land.merge', 'land.qa'], build: ['land.progress', 'land.info', 'land.qa'], halt: ['land.progress', 'land.info', 'bank.loan', 'land.qa'], done: ['land.info', 'land.qa'], sold: ['land.info'], group: ['land.info'] };
  const fnsFor = rec => { if (rec.lot && rec.lot.vacant) { const ld = landOf(rec); const ids = (LAND_FNS[ld.phase] || ['land.info']).slice(); if (CE.BRIDGE && ld.phase === 'done' && ld.propId && (G.s.props || []).some(q => q.id === ld.propId && q.own === 'P')) ids.push('land.sell'); if (CE.BRIDGE) ids.push('land.game'); return CE.ECON ? ids.filter(i => i !== 'land.qa').concat(ids.includes('land.dev') ? [] : ['land.dev']) : ids; } const f = rec.fac; let ids = f ? (BY_CAT[f.cat] || []).slice() : []; if (!f || !BY_CAT[f.cat]) { ids = ['re.detail', 're.buy', 're.sell', 're.dev']; if (companyOf(rec)) ids.unshift('co.detail', 'co.tob'); }
    if (f && f.cat === 'own') { /* HQ building can also be developed */ } return [...new Set(ids)]; };

  /* 5D B4: what the game needs to find the screen (rev85 ids only; a mock facility has none) */
  const gameCtx = rec => { const ent = rec && (rec.owner || (rec.fac && rec.fac.entity)), m = /^rev85\.co:(.+)$/.exec(ent || ''), ld = rec && rec.lot && rec.lot.vacant ? landOf(rec) : null, lo = ld && ld.owner;
    return { company: m ? m[1] : null, siteId: ld && ld.siteId ? String(ld.siteId).replace(/^site:/, '') : null, devId: ld && ld.devId != null ? ld.devId : null, propId: ld ? ld.propId || null : null, owner: !lo ? null : lo === 'ent.player' ? 'P' : (/^rev85\.co:(.+)$/.exec(lo) || [])[1] || null, parcelId: rec && rec.parcelId || null }; };
  /* ---------- panel actions (the facility sheet on the map) ---------- */
  function panelHook(rec, acts, panel) {
    acts.innerHTML = '';
    const ids = fnsFor(rec), ctx = { rec, company: companyOf(rec) };
    const host = CE.BRIDGE && window.parent && window.parent !== window ? window.parent.__atlasNav : null;
    ids.forEach((id, i) => { const toGame = host && (!/^land\./.test(id) || id === 'land.game'); /* 5D: the game decides open/locked when the button is pressed; the map's prototype gate must not show a 🔒 the game would not */
      let g = toGame ? { ok: true } : gate(id, ctx), alt = null; if (toGame) try { const r = host.resolve(id, gameCtx(rec)); if (r && r.unavailable) alt = r.unavailable; } catch (e) { /* the game decides on press */ }
      const f = F[id], b = document.createElement('button'); b.type = 'button'; b.className = 'btn' + (i === 0 && g.ok ? ' primary' : '') + (g.ok ? '' : ' locked'); b.dataset.fn = id;
      b.innerHTML = (g.ok ? '' : '<span class="lk" aria-hidden="true">🔒</span>') + esc(f.label) + (f.st === 'none' && !toGame ? '<small>未接続</small>' : '') + (alt ? '<small>本編の代わりの画面</small>' : '');
      b.setAttribute('aria-label', f.label + (g.ok ? '' : '（ロック中：' + g.reason + '）') + (alt ? '（' + alt + '。本編の代わりの画面を開きます）' : ''));
      b.addEventListener('click', () => openFn(rec, id)); acts.appendChild(b); });
    const key = rec.parcelId || rec.id, star = document.createElement('button'); star.type = 'button'; star.className = 'btn fav' + (fav.has(key) ? ' on' : ''); star.textContent = fav.has(key) ? '★ お気に入り' : '☆ お気に入り';
    star.addEventListener('click', () => { if (fav.has(key)) fav.delete(key); else fav.add(key); saveFav(); star.classList.toggle('on', fav.has(key)); star.textContent = fav.has(key) ? '★ お気に入り' : '☆ お気に入り'; }); acts.appendChild(star);
    let note = panel.querySelector('.p-mock'); if (!note) { note = document.createElement('p'); note.className = 'p-mock'; panel.appendChild(note); } note.textContent = CE.BRIDGE ? '本編 rev85 の隔離コピーの値です。操作は本編と同じボタン処理（act）を通ります（試作・正式統合ではありません）' : CE.RO ? '本編 rev85 のスナップショット（読み取り専用）の値です。操作は本編の画面で行います' : '数値は試作データです（本編のデータではありません）';
  }

  /* ---------- function screen ---------- */
  function openFn(rec, id, tab) {
    if (CE.BRIDGE && (!/^land\./.test(id) || id === 'land.game')) { /* 5D B4: the game's OWN screen (the game decides what is open or locked, and says why) */
      const host = window.parent && window.parent !== window ? window.parent.__atlasNav : null;
      if (host) { const r = host.go(id, gameCtx(rec)); nav.log.push('game:' + id + ':' + (r.ok ? r.used : (r.code || 'x'))); nav.lastGame = r; if (!r.ok && r.code === 'modal-open') toast(r.error); return r; } }
    const g = gate(id, { rec, company: companyOf(rec) });
    if (id === 'st.world' && g.ok) { showWorld(); return; }
    const box = $('#fs'); nav.fs = { rec, id, tab: tab || 0, locked: !g.ok, reason: g.reason }; nav.screen = 'fs'; nav.log.push('fn:' + id + (g.ok ? '' : ':locked'));
    box.hidden = false; requestAnimationFrame(() => box.classList.add('open')); $('#app').classList.add('fs-open');
    M.frameSelection(innerWidth < 760 ? 'bottom' : 'side');
    renderFn();
  }
  function closeFn(toMap) {
    const box = $('#fs'); box.classList.remove('open'); $('#app').classList.remove('fs-open'); setTimeout(() => { if (!box.classList.contains('open')) box.hidden = true; }, 200);
    const rec = nav.fs && nav.fs.rec; nav.fs = null; nav.screen = 'city';
    if (toMap) M.closePanel(); else if (rec) M.focus(rec.parcelId || rec.id);
  }
  const yen = v => CE.yen(v);
  function renderFn() {
    const st = nav.fs; if (!st) return; const f = F[st.id], rec = st.rec, co = companyOf(rec), S = B.snapshot(), box = $('#fs');
    box.querySelector('.fs-title').textContent = f.label;
    box.querySelector('.fs-sub').textContent = (rec.fac ? (rec.fac.sub || rec.fac.name) : rec.name) + '・' + (rec.district || '');
    const fst = CE.BRIDGE && f.st === 'mock' && /^land\./.test(st.id) ? 'bridge' : f.st; box.querySelector('.fs-status').textContent = STATUS[fst]; box.querySelector('.fs-status').className = 'fs-status st-' + fst;
    box.querySelector('.fs-ref').textContent = '本編の対応画面：' + f.ref;
    let h = '';
    if (st.locked) h = `<div class="lockbox"><b>🔒 ロック中</b><p>${esc(st.reason)}</p><p class="note">解放条件は本編 rev85 の STAGES / 機能ごとの条件を写したものです。ここから操作しても、経済側で同じ条件を確認するため迂回できません。</p></div>`;
    else switch (st.id) {
      case 'hq.grp': h = `<div class="kv"><div><span>現金</span><b>${yen(S.cash)}</b></div><div><span>純資産</span><b>${yen(S.nw)}</b></div><div><span>段階</span><b>${esc(S.stageName)}</b></div><div><span>借入</span><b>${yen(S.debt)}</b></div></div><p class="lbl">グループ会社</p>${G.s.companies.filter(c => c.ctrl).map(c => `<div class="orow"><span>${esc(c.name)}</span><span>${(c.own / c.shares * 100).toFixed(1)}%</span></div>`).join('') || '<p class="note">まだ支配している会社はありません。証券取引所で株を買う、または企業の本社ビルから TOB を仕掛けると増えます。</p>'}`; break;
      case 'hq.acc': h = `<p class="lbl">損益（今期・試作）</p><div class="kv"><div><span>家賃収入</span><b>${yen(S.props.reduce((a, p) => a + p.rent * 52, 0))}／年</b></div><div><span>支払利息</span><b>${yen(S.loans.reduce((a, l) => a + l.left * l.rate / 100, 0))}／年</b></div></div><p class="note">本編では経理タブ（損益計算書・貸借対照表・グラフ）に接続します。</p>`; break;
      case 'hq.hr': h = `<p class="note">本編の人事タブ（採用・給与・研修・後継者）に接続します。試作では人員データを持ちません。</p>`; break;
      case 'hq.board': h = `<p class="note">本編の CXO・取締役タブ（組織図・委任）に接続します。</p>`; break;
      case 'hq.subs': h = G.s.companies.filter(c => c.ctrl).map(c => `<div class="orow"><span>${esc(c.name)}</span><button class="btn sm" data-a="goco" data-v="${c.id}">地図で見る</button></div>`).join('') || '<p class="note">子会社はまだありません。</p>'; break;
      case 'hq.move': h = `<p>移転先のビルを地図でタップしてください。費用 ${yen(2e8)}（試作）。</p><button class="btn primary" data-a="pickhq">地図で移転先を選ぶ</button>`; break;
      case 'ex.list': h = G.s.companies.map(c => `<button class="row" data-a="trade" data-v="${c.id}"><span>${esc(c.name)} <small>${c.tk}・${c.ind}</small></span><b>${c.price.toLocaleString()}円</b></button>`).join(''); break;
      case 'ex.trade': { const c = st.company ? G.s.companies.find(q => q.id === st.company) : co || G.s.companies[0]; st.company = c.id;
        h = `<div class="chips">${G.s.companies.map(q => `<button class="chip ${q.id === c.id ? 'on' : ''}" data-a="trade" data-v="${q.id}">${esc(q.name)}</button>`).join('')}</div>
          <div class="kv"><div><span>株価</span><b>${c.price.toLocaleString()}円</b></div><div><span>保有</span><b>${c.own.toLocaleString()}株（${(c.own / c.shares * 100).toFixed(2)}%）</b></div><div><span>現金</span><b>${yen(S.cash)}</b></div></div>
          <div class="btnrow">${[1e5, 1e6].map(n => `<button class="btn" data-a="buy" data-v="${n}">${(n / 1e4).toLocaleString()}万株 買う（${yen(n * c.price)}）</button>`).join('')}${c.own > 0 ? `<button class="btn" data-a="sell" data-v="${Math.min(c.own, 1e6)}">${Math.min(c.own, 1e6).toLocaleString()}株 売る</button>` : ''}</div>`; break; }
      case 'ex.port': h = (S.holdings.map(x => `<div class="orow"><span>${esc(x.name)}</span><span>${x.n.toLocaleString()}株・${yen(x.value)}</span></div>`).join('') || '<p class="note">株の保有はありません。</p>') + `<p class="lbl">不動産</p>` + (S.props.map(p => `<div class="orow"><span>${esc(p.name)}</span><span>${yen(p.value)}<button class="btn sm" data-a="gopid" data-v="${p.parcelId}">地図</button></span></div>`).join('') || '<p class="note">物件の保有はありません。</p>'); break;
      case 'bank.loan': h = `<div class="kv"><div><span>融資枠（試作）</span><b>${yen(S.limit)}</b></div><div><span>借入残高</span><b>${yen(S.debt)}</b></div></div><div class="btnrow">${[5e8, 20e8, 200e8].map(a => `<button class="btn" data-a="borrow" data-v="${a}">${yen(a)} 借りる</button>`).join('')}</div><p class="note">200億円は枠を超えるため、失敗時の動作（何も変わらない）を確認できます。</p>`; break;
      case 'bank.repay': h = S.loans.map(l => `<div class="orow"><span>${yen(l.amount)}・年${l.rate}%<br><small>残高 ${yen(l.left)}</small></span><button class="btn sm" data-a="repay" data-v="${l.id}">完済</button></div>`).join('') || '<p class="note">借入はありません。</p>'; break;
      case 'co.detail': case 'co.holders': { const c = co; if (!c) { h = '<p class="note">この建物の所有会社は試作データにありません。</p>'; break; }
        h = `<h4>${esc(c.name)} <small>${c.tk}・${c.ind}</small> ${c.ctrl ? '<span class="tag own">支配</span>' : ''}</h4><div class="kv"><div><span>株価</span><b>${c.price.toLocaleString()}円</b></div><div><span>時価総額</span><b>${yen(c.price * c.shares)}</b></div><div><span>あなたの保有</span><b>${(c.own / c.shares * 100).toFixed(2)}%</b></div></div>`;
        if (st.id === 'co.holders') h += `<p class="lbl">主要株主（試作）</p><div class="orow"><span>あなた</span><span>${(c.own / c.shares * 100).toFixed(2)}%</span></div><div class="orow"><span>市場（浮動株）</span><span>${(100 - c.own / c.shares * 100).toFixed(2)}%</span></div>`;
        h += `<div class="btnrow"><button class="btn" data-a="trade" data-v="${c.id}">株を売買する</button>${gate('co.tob').ok && !c.ctrl ? `<button class="btn" data-a="tobgo">TOB の画面へ</button>` : ''}</div>`; break; }
      case 'co.tob': { const c = co; if (!c) { h = '<p class="note">対象の会社がありません。</p>'; break; } const need = Math.max(0, Math.ceil(c.shares * 0.51 - c.own)) * c.price * 1.25;
        h = c.ctrl ? `<p>${esc(c.name)} はすでにあなたのグループです。屋上の看板がグループの色に変わっています。</p>` : `<p>${esc(c.name)} に公開買付け（TOB）を行い、51%を取得します。必要資金 ${yen(need)}（プレミアム25%・試作）。</p><button class="btn primary" data-a="tob" data-v="${c.id}">TOB を実行</button><p class="note">成功するとこの会社の建物の看板がグループのロゴに変わります。資金が足りなければ何も変わりません。</p>`; break; }
      case 're.detail': case 're.buy': case 're.sell': case 're.list': { const val = estValue(rec), mine = rec.owner === 'ent.player';
        h = `<div class="kv"><div><span>建物</span><b>${esc(CE.TYPE_NAMES[rec.type || rec.kind] || rec.kind || '')}</b></div><div><span>評価額（試作）</span><b>${yen(val)}</b></div><div><span>所有</span><b>${esc(mine ? 'あなたの会社' : ownerName(rec.owner))}</b></div><div><span>ID</span><b><small>${esc(rec.parcelId || '')}</small></b></div></div>
          <div class="btnrow">${mine ? `<button class="btn" data-a="psell">売却する（手取り ${yen(val * 0.97)}）</button>` : `<button class="btn primary" data-a="pbuy" data-v="${val}">取得する（${yen(val)}）</button>`}</div>`;
        if (st.id === 're.list') h += `<p class="lbl">保有物件</p>` + (S.props.map(p => `<div class="orow"><span>${esc(p.name)}</span><button class="btn sm" data-a="gopid" data-v="${p.parcelId}">地図で見る</button></div>`).join('') || '<p class="note">なし</p>'); break; }
      case 're.dev': { const mine = rec.owner === 'ent.player'; h = mine ? `<p>このビルを超高層オフィスに建て替えます（費用 ${yen(9e8)}・2週・試作）。</p><button class="btn primary" data-a="redev">建て替える</button><p class="note">「次の週」を2回押すと完成します。</p>` : '<p class="note">自社の物件だけ建て替えられます。先に「取得」してください。</p>'; break; }
      case 'pe.funds': case 'pe.deals': case 'pe.manage': case 'vc.deals': h = `<p>本編の投資タブ（PE・VC・ファンド）に接続する入口です。試作では画面を持ちません。</p><button class="btn" data-a="invdept">本社に投資部門を置く（試作）</button>`; break;
      case 'news.list': h = S.news.map(n => `<div class="orow"><span><small>第${n.w}週・${esc(n.cat)}</small><br>${esc(n.t)}</span>${n.fac ? `<button class="btn sm" data-a="gofac" data-v="${n.fac}">地図</button>` : ''}</div>`).join(''); break;
      case 'home.pres': h = `<div class="kv"><div><span>純資産（会社を含む・試作）</span><b>${yen(S.nw)}</b></div></div><p class="note">本編の個人タブ（個人の資産・税・生活）に接続します。個人と会社のお金は分けて扱います。</p>`; break;
      case 'store.ops': { const sf = rec.fac; h = `<p>${esc(sf ? sf.sub : '')}</p>${sf && sf.cat === 'store' ? `<button class="btn" data-a="closestore" data-v="${sf.id}">閉店する</button>` : ''}`; break; }
      case 'hq.inv': h = invScreen(S); break;
      case 'land.dev': h = devList(); break;
      case 'land.info': case 'land.buy': case 'land.plan': case 'land.start': case 'land.progress': case 'land.merge': case 'land.qa': h = landScreen(st, rec); break;
      default: h = '<p class="note">未接続の機能です。本編の画面に接続する予定の入口だけを置いています。</p>';
    }
    box.querySelector('.fs-body').innerHTML = h + `<p class="mocknote">${CE.BRIDGE ? '本編 rev85 の隔離コピーのデータ（原本・本番のセーブではありません）' : CE.RO ? '本編 rev85 のスナップショット（読み取り専用）' : '試作データ（本編のデータではありません）'}</p>`;
  }
  /* ---------- Phase 4 land screens (numbers come from the mock economy; the map only shows them) ---------- */
  const ZN = { com: '商業地', res: '住宅地', ind: '工業地' }, FM = CE.DEV_FMT, oku = v => FM.fm(v);
  const PH = () => window.CityMap.landStages();
  function invScreen(S) {
    const on = G.s.invDept, pe = gate('pe.funds');
    return `<p>本社の投資部門。本編では「本社タブ＞投資部」で、PE・VC・不動産開発の入口がここにまとまっています（PE・VC の建物から入っても同じ条件で確認します）。</p>
      <div class="kv"><div><span>投資部門</span><b>${on ? '設置済み' : '未設置'}</b></div><div><span>段階</span><b>${esc(S.stageName)}</b></div></div>
      ${on ? '' : `<button class="btn primary" data-a="invdept">本社に投資部門を置く（試作）</button>`}
      <div class="btnrow"><button class="btn" data-a="gofn" data-v="land.dev">${gate('land.dev').ok ? '' : '🔒 '}不動産開発（用地・案件）</button><button class="btn" data-a="gofn" data-v="pe.funds">${pe.ok ? '' : '🔒 '}PE ファンド</button><button class="btn" data-a="gofn" data-v="vc.deals">${gate('vc.deals').ok ? '' : '🔒 '}VC 投資</button></div>`;
  }
  function devList() {
    const sites = (G.s.sites || []), devs = (G.s.devp || []), P = PH();
    const row = (pid, txt, sub) => `<div class="orow"><span>${txt}<br><small>${sub}</small></span>${pid ? `<button class="btn sm" data-a="gopid" data-v="${esc(pid)}">地図</button>` : '<small>地図に位置なし</small>'}</div>`;
    if (CE.ECON) return roList(row);
    return `<p class="lbl">売り出し中の用地（試作）</p>${sites.map(x => row(x.parcels[0], `${esc(x.n)}・${ZN[x.zone]}・${FM.grp(x.area)}m²`, `${oku(G.sitePrice(x))}・容積率${Math.round(x.far * 100)}%${x.risky ? '・相場より安い（権利関係に注意）' : ''}`)).join('') || '<p class="note">売り出し中の用地はありません。</p>'}
      <p class="lbl">保有・開発中</p>${devs.map(d => { const g = window.CityMap.getParcel(d.site.parcels[0]) || {}, ld = g.land || {}; return row(d.site.parcels[0], `${esc(d.site.n)}・${P[ld.phase] || d.st}`, `${d.kind ? esc(CE.DEV_RULES.DEVK[d.kind].n) + '・' : ''}${FM.grp(d.site.area)}m²${d.st === 'build' ? `・${Math.round(d.spent / d.cost * 100)}%・竣工予定 第${d.done}週` : ''}`); }).join('') || '<p class="note">まだありません。</p>'}`;
  }
  const planOf = st => st.plan || (st.plan = { kind: null, grade: 'std', f: 1, how: 'hold' });
  /* ---------- read-only (B0) views ---------- */
  const ROLE = { player: '自社（本社）', controlled: '支配下の会社', other: '他社', none: '—', missing: '所有者の記録なし' };
  const ownerTxt = o => (ROLE[o.role] || o.role) + (o.role === 'other' || o.role === 'controlled' ? '：' + esc(o.name || o.id) : '');
  function roList(row) {
    const v = G.view; if (!v || !v.ok) return `<p class="roerr">スナップショットを表示できません（${esc(G.error || '未読み込み')}）。間違った絵を出さないよう、地図には何も描いていません。</p>`;
    const P = PH(), T = CE.RO_TEXT, al = v.alloc, cand = new Map(G.candidates().map(c => [c.id, c]));
    const line = e => { const p = al.placements.find(q => q.entity === e), name = e.site ? e.site.n : e.building.name, area = e.site ? e.site.area : e.building.landArea, c = p && cand.get(p.cand);
      return row(p && p.parcels[0], `${esc(name)}・${esc(P[e.phase] || e.phase)}`, `${ownerTxt(e.owner)}・${ZN[e.site ? e.site.zone : ''] || ''} 経済 ${FM.grp(area || 0)}m²${c ? `／地図 ${FM.grp(c.area)}m²（${(c.area / Math.max(1, area)).toFixed(2)}倍）` : ''}${e.kind === 'project' && e.plan ? `・${Math.round(e.progress * 100)}%・竣工予定 第${e.schedule.done}週` : ''}${e.halt && e.halt.now ? '・<b>工事中断</b>' : ''}`); };
    const sec = (t, list) => `<p class="lbl">${t}（${list.length}）</p>` + (list.join('') || '<p class="note">ありません。</p>');
    const ents = v.model.entities;
    return `<div class="rolist">${sec('売り出し中の用地（本編）', ents.filter(e => e.kind === 'listing').map(line))}${sec('取得済み・開発中（本編 S.devp）', ents.filter(e => e.kind === 'project').map(line))}${sec('竣工した建物（本編 S.props の D 物件）', ents.filter(e => e.kind === 'building').map(line))}
      ${sec('地図に置けないもの（unplaced：データは消さずに保持）', al.unplaced.map(u => row(null, `${esc((u.entity && u.entity.name) || u.key)}・${esc(T.REASON[u.reason] || u.reason)}`, `${esc(u.key)}・${esc(u.detail || '')}${u.entity ? '・' + esc(ROLE[u.entity.owner] || '') : ''}${CE.BRIDGE ? ` <button type="button" class="btn sm" data-a="gameopen" data-v="${esc(u.key)}">本編で開く</button>` : ''}`)))}
      ${sec('記録から消えたもの（理由と地図の扱い）', al.held.map(h => row(h.state === 'release' ? null : h.parcels[0], `${esc(h.key)}・${esc({ retain: '建物は残す（所有者不明）', merged: '統合先のグループ', vanished: '理由不明：区画は保留', quarantine: '隔離：区画は保留（確定イベントまで解放しない）', release: '区画を解放（確定イベント）' }[h.state] || h.state)}${h.quarantine ? '・' + esc(h.quarantine.reason) + '・最終確認 第' + esc(h.quarantine.lastConfirmedWeek) + '週・' + esc(h.quarantine.econId) : ''}`, h.cause ? `${esc(T.EV[h.cause.what] || h.cause.what)}（${esc(T.CONF[h.cause.confidence] || h.cause.confidence)}）` : '')))}</div>`;
  }
  function roInfo(rec, g, ld) {
    const v = G.view; if (!v || !v.ok) return '';
    const p = v.alloc.placements.find(q => q.parcels.includes(rec.parcelId) || (g.origin && [].concat(g.origin).some(o => q.parcels.includes(o)))); if (!p) return '<p class="note">この区画には本編の用地は割り当てられていません。</p>';
    const e = p.entity, c = G.candidates().find(x => x.id === p.cand) || {}, area = e.site ? e.site.area : e.building.landArea, src = (G.timeline && window.CE_RO_FIXTURES[G.timeline] && window.CE_RO_FIXTURES[G.timeline].snapshots[G.index].source) || {};
    const rows = [['経済キー', p.key], ['siteId', e.econ.siteId || '—（竣工後の物件）'], ['devId', e.econ.devId != null ? e.econ.devId : '—'], ['propId', e.econ.propId || (e.econ.devId != null ? 'D' + e.econ.devId + '（竣工・保有時）' : '—')], ['候補 / parcelId', p.cand + ' / ' + p.parcels.join(' + ')], ['buildingId', g.buildingId || '—'],
      ['所有', ownerTxt(e.owner)], ['面積', `経済 ${FM.grp(area || 0)}m²（変えない）／地図 ${FM.grp(c.area || 0)}m²・${(c.area / Math.max(1, area)).toFixed(2)}倍`]];
    if (e.kind === 'project') rows.push(['本編の状態', `st=${e.phase === 'halt' ? 'build（中断中）' : e.phase}`], ['工事中断', e.halt.now ? `中断中（今週の支払い ${e.halt.need != null ? e.halt.need.toFixed(2) + '億' : '—'}・第${e.halt.lastWeek}週から）` : e.halt.weeksTotal ? `いまは進行中（過去の中断 ${e.halt.weeksTotal}週：累計で、現在の判定には使わない）` : 'なし']);
    if (e.plan) rows.push(['延床', `経済 ${FM.grp(e.plan.gfa || 0)}m²（地図は高さ上限で階数を調整することがある）`], ['工期', `第${e.schedule.w0}週着工・第${e.schedule.done}週竣工予定（${e.schedule.weeks}週）`]);
    rows.push(['記録', `${esc(src.kind || G.origin || '')}・${esc(src.timeline || '')} #${src.step != null ? src.step : ''}「${esc(src.label || '')}」`]);
    return `<p class="lbl">本編 rev85 との対応（読み取り専用）</p><table class="idtab">${rows.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${typeof b === 'string' && /<b>|：/.test(b) ? b : esc(b)}</td></tr>`).join('')}</table>`;
  }
  function landScreen(st, rec) {
    const g = window.CityMap.getParcel(rec.parcelId) || {}, ld = g.land || { phase: 'none', listed: true }, P = PH(), dev = G.devByParcel ? (ld.devId != null ? (G.s.devp || []).find(d => d.id === ld.devId) : G.devByParcel(rec.parcelId)) : null, site = G.siteByParcel ? G.siteByParcel(rec.parcelId) : null;
    const head = `<div class="kv"><div><span>状態</span><b>${esc(P[ld.phase] || ld.phase)}${ld.stage ? '（' + { found: '整地・基礎', frame: '躯体', finish: '仕上げ' }[ld.stage] + '）' : ''}</b></div><div><span>用途地域</span><b>${ZN[ld.zone || g.zone] || '—'}</b></div><div><span>面積</span><b>${FM.grp(ld.area || g.area)} m²</b></div><div><span>容積率</span><b>${ld.far ? Math.round(ld.far * 100) + '%' : site ? Math.round(site.far * 100) + '%' : '—'}</b></div></div>`;
    let h = head;
    switch (st.id) {
      case 'land.info': {
        h += `<div class="kv"><div><span>都市</span><b>${esc(M.getCity().name)}（本編 ${esc(g.gameCityId || '')}）</b></div><div><span>地区</span><b>${esc(rec.district || '')}</b></div><div><span>土地の所有</span><b>${esc(g.landOwner ? ownerName(g.landOwner) : '—')}</b></div><div><span>建物の所有</span><b>${esc(g.buildingOwner ? ownerName(g.buildingOwner) : '—（建物なし）')}</b></div>
          <div><span>売買</span><b>${ld.phase === 'none' ? (site ? `売り出し中 ${oku(G.sitePrice(site))}${CE.ECON ? '（本編の価格）' : '（試作）'}` : '売り出しなし') : ld.phase === 'sold' ? '売却済み' : '保有中'}</b></div><div><span>建てられる用途</span><b>${(CE.DEV_RULES.ZONE[ld.zone || g.zone] || { kinds: [] }).kinds.map(k => CE.DEV_RULES.DEVK[k].n).join('・')}</b></div></div>
          <p class="lbl">ID と経済側の対応</p><p class="ids"><small>parcelId ${esc(g.parcelId)}<br>buildingId ${esc(g.buildingId || 'null（建物なし）')}<br>${(g.links || []).map(esc).join('<br>') || (site ? 'site:' + esc(site.id) + '（売り出し中）' : '')}${g.origin ? '<br>元の区画 ' + esc([].concat(g.origin).join(' + ')) : ''}${g.group ? '<br>グループ ' + esc(g.group.parcels.join(' + ')) : ''}</small></p>`;
        if (ld.phase === 'group') h += `<p class="note">この区画は、離れた用地と経済上は統合されています（本編の devMerge は隣接を条件にしません）。地図は離れた土地を1区画にせず、グループとして表示し、建物は主区画 ${esc(g.group && g.group.primary || '')} に描きます。</p>`;
        break; }
      case 'land.buy': {
        if (!site) { h += '<p class="note">この用地は売り出されていません。</p>'; break; } const px = G.sitePrice(site), fee = FM.pxR(px * .005);
        h += `<div class="kv"><div><span>${CE.ECON ? '価格（本編 sitePrice）' : '価格（試作）'}</span><b>${oku(px)}</b></div><div><span>1m²あたり</span><b>${CE.yen(site.pxm2 * 1e8)}</b></div><div><span>現金</span><b>${CE.yen(G.s.cash)}</b></div></div>
          ${CE.BRIDGE ? actorChips() : ''}<div class="btnrow"><button class="btn primary" data-a="ldbuy" data-v="dd">権利調査つきで取得（+${oku(fee)}・2週）</button><button class="btn" data-a="ldbuy" data-v="">すぐ取得（${oku(px)}）</button></div>
          <p class="note">本編 devBuy と同じ条件：投資部門と不動産の機能、資金（価格＋調査費）。権利調査をしないと、まれに地面師詐欺（なりすましの売主）に遭います。${site.risky ? '<b>この用地は相場より安く、詐欺の可能性が高めです。</b>' : ''}</p>`; break; }
      case 'land.plan': case 'land.start': {
        const pl = planOf(st), kinds = (CE.DEV_RULES.ZONE[ld.zone] || { kinds: [] }).kinds; if (!pl.kind || !kinds.includes(pl.kind)) pl.kind = kinds[0];
        const r = G.request({ kind: 'devPlan', devId: ld.devId, devKind: pl.kind, grade: pl.grade, f: pl.f }), q = r.ok ? r.plan : null;
        const fit = q ? window.CityMap.previewPlan(rec.parcelId, { kind: pl.kind, gfa: q.gfa }) : (window.CityMap.clearPreview(), null);
        h += `<p class="lbl">計画（何も変わりません。「キャンセル」で元に戻ります）</p>
          <p><select data-a="plkind" aria-label="用途">${kinds.map(k => `<option value="${k}"${k === pl.kind ? ' selected' : ''}>${esc(CE.DEV_RULES.DEVK[k].n)}</option>`).join('')}</select>
          <select data-a="plgrade" aria-label="グレード"><option value="std"${pl.grade === 'std' ? ' selected' : ''}>標準</option><option value="hi"${pl.grade === 'hi' ? ' selected' : ''}>高級（建築費+35%）</option></select>
          <select data-a="plf" aria-label="容積の使い方">${(CE.BRIDGE ? [.9, .6, .8, 1] : [1, .75, .5]).map(f => `<option value="${f}"${pl.f === f ? ' selected' : ''}>容積の${Math.round(f * 100)}%を使う${CE.BRIDGE && f === .9 ? '（本編の既定）' : ''}</option>`).join('')}</select>
          <select data-a="plhow" aria-label="完成後">${pl.kind === 'condo' ? '<option value="sell" selected>完成時に売却（分譲）</option>' : `<option value="hold"${pl.how === 'hold' ? ' selected' : ''}>完成後に保有・賃貸</option><option value="sell"${pl.how === 'sell' ? ' selected' : ''}>完成時に売却</option>`}</select></p>`;
        if (!q) h += `<div class="lockbox"><b>計画できません</b><p>${esc(r.error)}</p></div>`;
        else h += `<div class="kv"><div><span>延床面積</span><b>${FM.grp(q.gfa)} m²</b></div><div><span>建築費</span><b>${oku(q.cost)}</b></div><div><span>工期</span><b>${q.weeks}週</b></div><div><span>着工に必要</span><b>${oku(q.start20)}（建築費の20%）</b></div><div><span>完成時の評価（見込み）</span><b>${oku(q.value)}</b></div></div>
          ${fit ? `<div class="fit ${fit.ok ? 'ok' : 'adj'}">${fit.ok ? '✓ 敷地に収まります' : '△ 地図の表示を調整'}：${esc(CE.TYPE_NAMES[fit.type] || fit.type)}・${fit.floors}階・高さ約${fit.h} m（建築面積 ${FM.grp(fit.footprint)} m²）${fit.capped ? `<br>地区の高さ上限 ${fit.heightCap} m のため、延床 ${FM.grp(q.gfa)} m² は ${fit.rawFloors}階相当ですが ${fit.floors}階で描きます（経済の延床は変わりません）` : ''}${fit.typeAdjusted ? `<br>敷地の形に合わせて ${esc(CE.TYPE_NAMES[fit.wantType] || fit.wantType)} ではなく ${esc(CE.TYPE_NAMES[fit.type] || fit.type)} で描きます` : ''}</div>` : ''}
          <p class="note">階数は自由に選べません：延床面積（＝面積×容積率×使い方）を敷地の建築面積で割って決まります（本編 devPlan と同じ式）。</p>
          <div class="btnrow"><button class="btn primary" data-a="ldstart">この計画で着工</button><button class="btn" data-a="plcancel">キャンセル（プレビューを消す）</button></div>`;
        break; }
      case 'land.progress': {
        if (ld.phase === 'dd') { h += `<p>権利調査中です。第${ld.ready}週に完了します（いま第${G.s.week}週）。</p><button class="btn" data-a="week">1週進める</button>`; break; }
        const pct = Math.round((ld.progress || 0) * 100), halted = ld.phase === 'halt';
        h += `<div class="kv"><div><span>計画</span><b>${esc(ld.kindName || '')}・延床 ${FM.grp(ld.gfa || 0)} m²</b></div><div><span>進捗</span><b>${pct}%（${{ found: '整地・基礎', frame: '躯体', finish: '仕上げ' }[ld.stage] || ''}）</b></div><div><span>支払い済み</span><b>${oku(ld.spent || 0)} ／ ${oku(ld.cost || 0)}</b></div><div><span>竣工予定</span><b>第${ld.doneWeek}週</b></div><div><span>完成後</span><b>${ld.how === 'hold' ? '保有・賃貸' : '売却'}</b></div></div>
          <div class="bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>
          ${halted ? `<div class="lockbox"><b>⛔ 工事中断</b><p>${ld.qaHalt ? 'QA ツールで止めています。' : `資金が足りず、今週の支払いができませんでした（中断 ${ld.halt}週）。資金が戻ると次の週から再開し、竣工は中断した週数だけ遅れます（本編 devStep と同じ）。`}</p></div>` : ''}
          <div class="btnrow"><button class="btn" data-a="week">1週進める</button>${halted && !ld.qaHalt ? '<button class="btn" data-a="gofn" data-v="bank.loan">銀行で借りる</button>' : ''}</div>
          <p class="note">工事は経済の週でだけ進みます（地図の時間や操作では進みません）。</p>`; break; }
      case 'land.merge': {
        const me = (G.s.devp || []).find(d => d.id === ld.devId), others = (G.s.devp || []).filter(d => me && d !== me && d.st === 'land' && d.site.zone === me.site.zone);
        h += `<p>同じ所有者・同じ用途地域の、未着工の用地（権利調査済み）を1つにまとめます。費用は土地代の1%（本編 devMerge）。大型の用途（複合施設 5,000m²以上など）が建てられるようになります。</p>` + (others.map(d => { const op = d.site.parcels[0], adj = window.CityMap.isAdjacent(rec.parcelId, (window.CityMap.getParcel(op) || {}).parcelId || op);
          return `<div class="orow"><span>${esc(d.site.n)}・${FM.grp(d.site.area)}m²<br><small>${adj ? '隣接：地図上で1区画にまとまります' : '非隣接：地図では離れたままグループとして表示します'}・費用 ${oku(FM.pxR((me.land + d.land) * .01))}</small></span><button class="btn sm" data-a="ldmerge" data-v="${d.id}">統合</button></div>`; }).join('') || '<p class="note">統合できる用地がありません（同じ用途地域の保有地が必要です）。</p>'); break; }
      case 'land.sell': {
        const q = (G.s.props || []).find(x => x.id === ld.propId);
        h += q ? `<p>本社が持つ竣工物件 ${esc(q.name || q.id)}（${esc(q.id)}）を売却します。本編の物件一覧の「売却」と同じ処理です（建物は残り、所有者が外れます）。</p><div class="btnrow"><button class="btn primary" data-a="ldsell" data-v="${esc(q.id)}">売却する</button></div>` : '<p class="note">売却できる物件がありません。</p>'; break; }
      case 'land.qa': {
        const cs = window.CityMap.canSplit(rec.parcelId);
        h += `<div class="qa"><b>試作/QA — 本編 rev85 にない機能です（検証用）</b>
          <div class="btnrow">${ld.phase === 'land' ? `<button class="btn" data-a="qasplit"${cs.ok ? '' : ' disabled'}>分筆（2区画に分ける）${cs.ok ? '' : '：' + ({ 'below-minimum': '最低幅8m・150m²を下回る', 'not-vacant': '更地ではない' }[cs.error] || cs.error)}</button>` : ''}
          ${ld.phase === 'done' ? '<button class="btn" data-a="qademolish">解体して更地に戻す</button><button class="btn" data-a="qasell">建物を売却（評価の97%）</button>' : ''}
          ${ld.phase === 'build' || ld.phase === 'halt' ? `<button class="btn" data-a="qahalt">${ld.qaHalt ? '工事を再開（QA）' : '工事を止める（QA）'}</button>` : ''}
          ${ld.phase === 'dd' || ld.phase === 'land' || ld.phase === 'build' ? '<button class="btn" data-a="qafraud">地面師詐欺を発生させる</button>' : ''}</div>
          <p class="lbl">早送り（同じルールで複数週を進める。完成を強制するものではありません）</p><div class="btnrow">${[4, 13, 52].map(n => `<button class="btn" data-a="qaff" data-v="${n}">${n}週進める</button>`).join('')}</div></div>`; break; }
    }
    if (CE.RO) { h = h.replace(/<button[^>]*data-a="(week|ldbuy|ldstart|ldmerge|plcancel|gofn|qa[a-z]*)"[^>]*>[\s\S]*?<\/button>/g, ''); if (st.id === 'land.info' || st.id === 'land.progress') h += roInfo(rec, g, ld); }
    if (CE.BRIDGE) { h = h.replace(/<button[^>]*data-a="(gofn|qa[a-z]*)"[^>]*>[\s\S]*?<\/button>/g, ''); if (st.id === 'land.info' || st.id === 'land.progress') h += roInfo(rec, g, ld); }
    if (st.id !== 'land.plan' && st.id !== 'land.start') window.CityMap.clearPreview();
    return h;
  }
  /* bridge: who acts (the head office or a development company you run directly; the game decides again) */
  function actorChips() { const L = G.actors(); return `<p class="lbl">取得する会社</p><div class="actors">${L.map(a => `<button class="chip ${G.actor === a.id ? 'on' : ''}" data-a="ldactor" data-v="${esc(a.id)}"${a.why ? ` aria-disabled="true" title="${esc(a.why)}"` : ''}>${esc(a.name)}${a.why ? '（' + esc(a.why) + '）' : ''}</button>`).join('')}</div>`; }
  const ownerName = e => (e && window.CityMap.getEntity(e) && window.CityMap.getEntity(e).name) || '不明（他社）';
  const estValue = rec => Math.round(((rec.h || 10) * Math.max(80, (rec.aabb[3] - rec.aabb[0]) * (rec.aabb[5] - rec.aabb[2])) * 0.22e6 * ({ ginza: 2.2, marunouchi: 2.4, nihonbashi: 1.8, shinjuku: 1.9, shibuya: 1.7, tama: 0.45, bay: 0.8 }[rec.districtId] || 1)) / 1e6) * 1e6;
  function toast(msg, bad) { const t = $('#toast'); t.textContent = msg; t.hidden = false; t.classList.toggle('bad', !!bad); t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => { t.classList.remove('show'); setTimeout(() => { t.hidden = true; }, 250); }, 2600); }
  function run(intent, okMsg) { const r = B.request(intent); nav.log.push((r.ok ? 'ok:' : 'fail:') + intent.kind); if (!r.ok) toast('できませんでした：' + r.error, true); else toast(okMsg || '完了しました'); hud(); if (nav.fs) { const pid = nav.fs.rec.parcelId; if (pid) { const n = recNow(pid); if (n) { nav.fs.rec = n; } } renderFn(); } return r; }
  /* the record for a parcel now: after a split / merge the parcel ID retires and its successor is shown */
  const recNow = pid => { const gen = window.__city.gen; let n = gen.recByParcel(pid); if (n && gen.lots.some(l => l.id === pid)) return n; const g = window.CityMap.getParcel(pid); if (g && g.retired && g.successors.length) { n = gen.recByParcel(g.successors[0]); if (n) window.CityMap.focus(n.parcelId); } return n; };
  function act(a, v) {
    if (a === 'gameopen' && CE.BRIDGE) { /* 5D B4 (G404/G405): an entity the map cannot place (another city, no room) is still reachable in the game's own list */
      const e = G.view && G.view.model && G.view.model.entities.find(x => x.key === v), host = window.parent && window.parent !== window ? window.parent.__atlasNav : null; if (!e || !host) return;
      const o = e.owner || {}, r = host.go('land.game', { siteId: e.econ.siteId || null, devId: e.econ.devId != null ? e.econ.devId : null, propId: e.econ.propId || null, city: e.city, owner: o.role === 'player' ? 'P' : o.id || null });
      nav.log.push('game:unplaced:' + v + ':' + (r.ok ? r.used : r.code || 'x')); nav.lastGame = r; if (!r.ok && r.code === 'modal-open') toast(r.error); return; }
    const st = nav.fs, rec = st && st.rec, co = companyOf(rec);
    switch (a) {
      case 'trade': st.id = 'ex.trade'; st.company = v; renderFn(); break;
      case 'buy': run({ kind: 'buyStock', companyId: st.company, shares: +v }, '買い注文が約定しました（試作）'); break;
      case 'sell': run({ kind: 'sellStock', companyId: st.company, shares: +v }, '売却しました（試作）'); break;
      case 'tobgo': st.id = 'co.tob'; st.locked = !gate('co.tob').ok; renderFn(); break;
      case 'tob': run({ kind: 'tob', companyId: v }, 'TOB が成立しました。看板がグループのロゴに変わります'); break;
      case 'borrow': run({ kind: 'borrow', amount: +v }, '借り入れました'); break;
      case 'repay': run({ kind: 'repay', loanId: v }, '完済しました'); break;
      case 'pbuy': run({ kind: 'buyProperty', parcelId: rec.parcelId, value: +v, name: rec.name + '（' + rec.district + '）', from: rec.owner || null }, '取得しました。地図の所有表示が変わります'); break;
      case 'psell': run({ kind: 'sellProperty', parcelId: rec.parcelId, buyer: null }, '売却しました'); break;
      case 'redev': run({ kind: 'redevelop', parcelId: rec.parcelId, type: 'tower', floors: 34 }, '建設を始めました（2週後に完成）'); break;
      case 'invdept': run({ kind: 'setInvDept' }, '投資部門を置きました（試作）'); if (nav.fs) { nav.fs.locked = !gate(nav.fs.id).ok; renderFn(); } break;
      case 'closestore': run({ kind: 'closeStore', facilityId: v }, '閉店しました'); break;
      case 'pickhq': closeFn(false); toast('移転先のビルをタップしてください（キャンセルは Esc か「×」）'); M.pickMode(r => { M.pickMode(null); if (!r.parcelId) { toast('ビルを選んでください', true); return; } const res = run({ kind: 'moveHQ', parcelId: r.parcelId }, '本社を移転しました'); if (res.ok) M.focus('hq'); }); break;
      case 'goco': { const c = G.s.companies.find(q => q.id === v), b = c && window.CityMap.getParcels({ owner: c.entity })[0]; closeFn(true); if (b) setTimeout(() => M.focus(b.parcelId), 50); else if (c) setTimeout(() => M.focus(facOfEntity(c.entity)), 50); break; }
      case 'gopid': closeFn(true); setTimeout(() => M.focus(v), 50); break;
      case 'gofac': closeFn(true); setTimeout(() => M.focus(v), 50); break;
      case 'gofn': { const g2 = gate(v, { rec }); st.id = v; st.locked = !g2.ok; st.reason = g2.reason; renderFn(); break; }
      case 'week': M.hooks.onWeek(); break;
      case 'ldbuy': { const site = G.siteByParcel(rec.parcelId); if (!site) { toast('売り出されていません', true); break; } run({ kind: 'devBuy', siteId: site.id, dd: v === 'dd' }, v === 'dd' ? '取得しました。権利調査が2週かかります' : '用地を取得しました'); break; }
      case 'ldactor': G.actor = v; renderFn(); break;
      case 'ldsell': run({ kind: 'propSell', propId: v }, '売却しました（本編の psell）'); break;
      case 'plcancel': M.clearPreview(); st.id = 'land.info'; renderFn(); toast('計画を取り消しました（何も変わっていません）'); break;
      case 'ldstart': { const pl = planOf(st), ld = landOf(rec); const r = run({ kind: 'devStart', devId: ld.devId, devKind: pl.kind, grade: pl.grade, f: pl.f, how: pl.how }, '着工しました。工事は経済の週で進みます'); if (r.ok) { M.clearPreview(); st.id = 'land.progress'; renderFn(); } break; }
      case 'ldmerge': { const ld = landOf(rec); run({ kind: 'devMerge', devId: ld.devId, otherId: +v }, '用地を統合しました'); break; }
      case 'qasplit': { const ld = landOf(rec), cs = M.canSplit(rec.parcelId); run({ kind: 'qaSplit', devId: ld.devId, mapOk: cs.ok }, '分筆しました（QA）'); break; }
      case 'qademolish': run({ kind: 'qaDemolish', devId: landOf(rec).devId }, '解体しました。更地に戻ります（QA）'); break;
      case 'qasell': run({ kind: 'qaSellBuilding', devId: landOf(rec).devId }, '建物を売却しました（QA）'); break;
      case 'qahalt': run({ kind: 'qaHalt', devId: landOf(rec).devId }, '工事の状態を切り替えました（QA）'); break;
      case 'qafraud': G.request({ kind: 'qaFraud', devId: landOf(rec).devId }); toast('次の週に詐欺が発覚します（QA）'); break;
      case 'qaff': run({ kind: 'qaFastForward', weeks: +v }, `${v}週進めました（QA・同じルール）`); break;
    }
    void co;
  }
  const facOfEntity = e => { const f = window.CityMap.findFacilities({ entityId: e })[0]; return f ? f.facilityId : null; };

  /* ---------- HUD from the snapshot ---------- */
  function hud() { const S = B.snapshot(); M.setHud({ date: S.date, cash: CE.yen(S.cash), nw: S.nw == null ? '—（本編で表示）' : CE.yen(S.nw) }); const n = S.inbox.length, bell = $('#bell'); bell.querySelector('i').textContent = n; bell.setAttribute('aria-label', `通知 ${n}件`); const sb = $('#stagechip'); if (sb) sb.textContent = S.stageName; }

  /* ---------- notifications, search, favourites ---------- */
  function sheet(id, html) { document.querySelectorAll('.sheet').forEach(s => { s.hidden = true; }); const s = $(id); s.querySelector('.sbody').innerHTML = html; s.hidden = false; }
  function bell() { const S = B.snapshot(); sheet('#notes', S.inbox.map(it => `<div class="orow"><span>${esc(it.t)}</span><button class="btn sm" data-go="${it.fac ? 'fac:' + it.fac : 'dist:' + (it.parcelHint || '')}">地図で見る</button></div>`).join('') + `<p class="lbl">ニュース</p>` + S.news.slice(0, 5).map(n => `<div class="orow"><span><small>第${n.w}週</small> ${esc(n.t)}</span>${n.fac ? `<button class="btn sm" data-go="fac:${n.fac}">地図</button>` : ''}</div>`).join('')); }
  function searchSheet() { sheet('#search', ''); const inp = $('#search input'); inp.value = ''; renderSearch(''); setTimeout(() => inp.focus(), 50); }
  function renderSearch(q) {
    const out = [], qq = q.trim();
    const favs = [...fav].map(k => { const b = window.CityMap.getBuilding(k); return b ? `<button class="row" data-go="pid:${b.parcelId}"><span>★ ${esc(b.facilityId ? facName(b.facilityId) : CE.TYPE_NAMES[b.type] || b.type)}</span><small>${esc(dname(b.districtId))}</small></button>` : ''; }).join('');
    if (!qq && favs) out.push(`<p class="lbl">お気に入り</p>${favs}`);
    const facs = window.CityMap.findFacilities().filter(f => !qq || (f.name + f.sub).includes(qq));
    out.push(`<p class="lbl">施設</p>` + facs.map(f => `<button class="row" data-go="fac:${f.facilityId}"><span>${esc(f.name)}<small> ${esc(f.sub || '')}</small></span><small>${esc(dname(f.districtId))}</small></button>`).join(''));
    const cos = G.s.companies.filter(c => !qq || c.name.includes(qq) || c.tk.includes(qq));
    if (cos.length) out.push(`<p class="lbl">企業</p>` + cos.map(c => `<button class="row" data-go="co:${c.id}"><span>${esc(c.name)}</span><small>${c.tk}</small></button>`).join(''));
    const fns = Object.entries(F).filter(([, f]) => qq && f.label.includes(qq));
    if (fns.length) out.push(`<p class="lbl">機能</p>` + fns.map(([id, f]) => { const g = gate(id); return `<button class="row" data-go="fn:${id}"><span>${g.ok ? '' : '🔒 '}${esc(f.label)}</span><small>${STATUS[f.st]}</small></button>`; }).join(''));
    const P = PH(), lands = window.CityMap.getSiteParcels().filter(g => !qq || '更地用地開発工事'.includes(qq) || (P[(g.land || { phase: 'none' }).phase] || '').includes(qq) || g.parcelId.includes(qq) || dname(g.districtId).includes(qq));
    if (lands.length) out.push(`<p class="lbl">更地・開発用地</p>` + lands.map(g => { const ph = (g.land || { phase: 'none' }).phase; return `<button class="row" data-go="pid:${g.parcelId}"><span>${esc(g.vacant ? '更地' : (g.land && g.land.kindName) || '開発用地')}<small> ${esc(P[ph] || ph)}・${FM.grp(g.area)}m²</small></span><small>${esc(dname(g.districtId))}</small></button>`; }).join(''));
    const ds = window.CityMap.getCity().districts.filter(d => d.core && (!qq || d.name.includes(qq)));
    if (ds.length) out.push(`<p class="lbl">地区</p>` + ds.map(d => `<button class="row" data-go="dist:${d.districtId.split(':')[1]}"><span>${esc(d.name)}</span><small>${esc(d.role)}</small></button>`).join(''));
    $('#search .sbody').innerHTML = out.join('');
  }
  const dname = id => { const d = id && window.CityMap.getCity().districts.find(q => q.districtId === id); return d ? d.name : ''; };
  const facName = id => { const f = window.CityMap.findFacilities().find(q => q.facilityId === id); return f ? f.name : id; };
  const DCAM = { marunouchi: [-90, -20, 300], nihonbashi: [120, -90, 280], ginza: [120, 85, 230], shibuya: [-290, 230, 300], shinjuku: [-330, -40, 380], bay: [480, -20, 420], tama: [-650, 150, 420],
    /* Phase 6A: New York's districts (ids do not overlap Tokyo's) */
    midtown: [-80, -20, 320], downtown: [-60, 370, 260], village: [-120, 200, 280], uws: [-280, -300, 320], ues: [60, -300, 320], waterfront: [430, 150, 300], brooklyn: [700, 300, 420], lic: [600, -350, 400],
    /* Phase 6B: Hong Kong's districts */
    central: [-260, 170, 300], admiralty: [-40, 170, 260], wanchai: [200, 190, 300], causewaybay: [500, 200, 300], midlevels: [0, 330, 420],
    tst: [80, -170, 320], mongkok: [80, -400, 320], estates: [150, -680, 380], kowloonbay: [600, -400, 380], westkowloon: [-380, -420, 380],
    /* Phase 6C: London's districts */
    canarywharf: [720, 120, 320], city: [130, -130, 300], westend: [-170, -130, 300], mayfair: [-450, -130, 300], bloomsbury: [-90, -430, 320],
    eastend: [500, -300, 360], docklands: [560, 140, 380], southbank: [-100, 200, 340], eastind: [880, -400, 380], westres: [-760, -100, 400], northres: [0, -700, 420], southres: [0, 420, 420],
    /* Phase 7: Chicago's districts */
    loop: [40, 20, 320], rivernorth: [-60, -480, 320], streeterville: [600, -480, 320], goldcoast: [300, -950, 380], westloop: [-650, 20, 340],
    southloop: [200, 600, 360], northwest: [-450, -600, 360], westside: [-1300, 20, 400], southind: [-1000, 650, 400], bungalownorth: [-200, -1500, 420], bungalowwest: [-880, -560, 360], bungalowsouth: [-200, 1300, 420],
    /* Phase 7: Buenos Aires' districts */
    puertomadero: [600, -150, 360], microcentro: [270, -170, 320], recoleta: [40, -650, 380], monserrat: [-170, -170, 340], santelmo: [250, 230, 340],
    laboca: [410, 530, 340], barracas: [-400, 600, 400], balvanera: [-650, 0, 400], palermo: [0, -1100, 420], westba: [-650, -650, 400], avellaneda: [0, 1100, 420],
    /* Phase 7: Sydney's districts */
    therocks: [-50, -235, 240], sydcbd: [40, -60, 320], northsydney: [80, -540, 340], pyrmont: [-370, -50, 360], paddington: [560, 330, 380],
    eastsub: [640, -60, 380], sydsouth: [-300, 500, 400], innerwest: [-800, -50, 400], northshore: [-300, -700, 420],
    /* Phase 7: Osaka's districts */
    nakanoshima: [100, -160, 300], umeda: [20, -440, 340], semba: [100, 80, 320], minami: [60, 450, 340], tenma: [600, -450, 380],
    uemachi: [700, 200, 400], bayside: [-650, 300, 420], fukushima: [-600, -450, 380], abeno: [100, 800, 420], kitaku: [0, -900, 420],
    /* Phase 7: Sapporo's districts */
    sapekimae: [-60, -580, 320], sapodori: [-380, -250, 360], saptanuki: [-260, 100, 320], susukino: [-240, 360, 320], saphigashi: [420, -200, 420],
    maruyama: [-900, 0, 420], sapnaebo: [600, -950, 420], sapkita: [-200, -950, 420], nakajima: [-200, 700, 420],
    /* Phase 7: Frankfurt's districts */
    fraaltstadt: [80, -30, 300], frabanken: [-450, -200, 360], frainnen: [280, -250, 360], frawestend: [-700, -650, 420], framesse: [-900, -150, 420],
    fraosthafen: [860, -60, 380], fraaltsachs: [350, 300, 320], franordend: [300, -700, 420], fraostend: [700, -60, 340], frasachsen: [-200, 450, 420],
    /* Phase 7: Paris's districts */
    pardefense: [-800, -160, 380], paropera: [-150, -280, 360], parmarais: [520, -200, 340], parlatin: [150, 300, 360], parseptieme: [-520, 380, 360],
    parseizieme: [-600, -200, 340], parplaine: [500, -900, 420], parnord: [0, -700, 420], parest: [900, -100, 380], parsud: [0, 700, 420],
    /* Phase 7: Seoul's districts */
    seljongno: [-60, -440, 360], selbukchon: [90, -700, 320], selmyeong: [-20, -230, 340], selyongsan: [-200, 0, 360], selyeouido: [-680, 440, 380],
    selgangnam: [620, 450, 400], selguro: [-1200, 600, 420], selmapo: [-800, -300, 420], selgangbuk: [600, -600, 420], selsouth: [0, 700, 420],
    /* Phase 7: San Francisco's districts */
    sffidi: [620, -360, 360], sfsoma: [600, 200, 400], sfchinatown: [200, -360, 300], sfunionsq: [-50, -360, 320], sfcivic: [50, 20, 360],
    sfnorthbeach: [400, -700, 360], sfwestadd: [-550, 0, 420], sfmission: [50, 420, 380], sfdogpatch: [700, 800, 420], sfmarina: [-500, -700, 420], sfsunset: [-1200, 0, 420], sfsouth: [-550, 800, 420],
    /* Phase 7: Dubai's districts */
    dxbfahidi: [-100, -460, 320], dxbszr: [-300, 160, 400], dxbdowntown: [100, 300, 400], dxbbizbay: [600, 160, 420], dxbburdubai: [500, -460, 380],
    dxbdeira: [0, -760, 380], dxbsatwa: [-650, -460, 380], dxbjumeirah: [-750, 300, 420], dxbalquoz: [300, 800, 420] };
  function go(target) {
    document.querySelectorAll('.sheet').forEach(s => { s.hidden = true; }); const [k, v] = target.split(/:(.*)/s);
    if (nav.screen === 'world') hideWorld(true);
    if (k === 'fac' || k === 'pid') { if (nav.fs) closeFn(true); setTimeout(() => M.focus(v), 30); }
    else if (k === 'co') { const c = G.s.companies.find(q => q.id === v), f = c && facOfEntity(c.entity); if (f) setTimeout(() => { M.focus(f); setTimeout(() => { const r = window.__city.sel; if (r) openFn(r, 'co.detail'); }, 700); }, 30); }
    else if (k === 'fn') { const cat = Object.keys(BY_CAT).find(c => BY_CAT[c].includes(v)), fac = { own: 'hq', exchange: 'exchange', bank: 'bank', ib: 'ib', rival: 'rival1', re: 're', pe: 'pe', vc: 'vc', news: 'news', station: 'station', home: 'home', factory: 'factory' }[cat];
      if (fac) setTimeout(() => { M.focus(fac); setTimeout(() => { const r = window.__city.sel; if (r) openFn(r, v); }, 700); }, 30); } /* through openFn: the same gate */
    else if (k === 'dist' && DCAM[v]) { const [tx, tz, span] = DCAM[v]; M.closePanelQuiet(); M.setCamera({ tx, tz, span, yaw: Math.PI / 4, pitch: Math.atan(1 / Math.SQRT2) }, 700); }
  }

  /* ---------- world map ---------- */
  const W = 1000, Hh = 500, proj = (lon, lat) => [(lon + 180) / 360 * W, (90 - lat) / 180 * Hh];
  const LAND = [ /* rough continents (hand-simplified, original artwork) */
    [[-168, 66], [-140, 70], [-95, 72], [-62, 66], [-55, 50], [-70, 43], [-81, 31], [-97, 26], [-105, 20], [-87, 15], [-78, 8], [-95, 16], [-117, 32], [-124, 41], [-124, 48], [-135, 58], [-152, 60]],
    [[-78, 8], [-62, 10], [-50, 0], [-35, -7], [-40, -22], [-53, -34], [-65, -42], [-70, -54], [-74, -45], [-71, -20], [-81, -5], [-79, 2]],
    [[-10, 36], [-9, 43], [-2, 48], [-5, 58], [5, 61], [10, 64], [25, 71], [40, 67], [60, 70], [90, 76], [130, 72], [160, 70], [178, 66], [160, 59], [142, 52], [135, 43], [127, 38], [121, 31], [120, 22], [108, 21], [105, 10], [100, 14], [98, 8], [92, 22], [80, 15], [77, 8], [72, 20], [66, 25], [57, 25], [52, 13], [43, 12], [35, 28], [32, 31], [26, 37], [12, 44], [3, 43]],
    [[-17, 21], [-5, 35], [10, 37], [20, 32], [32, 31], [43, 12], [51, 11], [40, -15], [33, -26], [20, -35], [12, -18], [9, 3], [-8, 5], [-17, 14]],
    [[114, -22], [122, -18], [131, -12], [142, -11], [146, -19], [153, -26], [150, -37], [141, -38], [131, -31], [115, -34]],
    [[130, 31], [132, 34], [135, 35], [140, 36], [141, 40], [141, 45], [144, 43], [140, 38], [139, 35], [135, 33]],
    [[-5, 50], [1, 51], [-2, 56], [-6, 58], [-5, 54]],
  ];
  function buildWorld() {
    /* Phase 6C: the cities with a map are drawn last, on top. In Europe the pins crowd (London, Paris, Frankfurt, Zurich): drawn in table order,
       Zurich's label lay over London's dot and took the tap (found by qa6c Q10 on the iPhone viewport). The order of the table is not changed. */
    const pins = CE.MOCK_CITIES.slice().sort((a, b) => (a.built ? 1 : 0) - (b.built ? 1 : 0)).map(c => { const [x, y] = proj(c.lon, c.lat); return `<g class="pin ${c.built ? 'on' : 'off'}" data-city="${c.id}" transform="translate(${x.toFixed(1)},${y.toFixed(1)})" role="button" tabindex="0" aria-label="${c.n}${c.built ? '（入る）' : '（未制作）'}"><circle r="${c.built ? 9 : 5}"/><text x="0" y="${c.built ? -15 : -9}">${c.n}</text></g>`; }).join('');
    const land = LAND.map(p => `<path d="M${p.map(([lo, la]) => proj(lo, la).map(v => v.toFixed(1)).join(',')).join('L')}Z"/>`).join('');
    let grid = ''; for (let lo = -150; lo <= 180; lo += 30) { const [x] = proj(lo, 0); grid += `<line x1="${x}" y1="0" x2="${x}" y2="${Hh}"/>`; } for (let la = -60; la <= 60; la += 30) { const [, y] = proj(0, la); grid += `<line x1="0" y1="${y}" x2="${W}" y2="${y}"/>`; }
    $('#worldmap .wsvg').innerHTML = `<svg viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="xMidYMid meet"><g class="grid">${grid}</g><g class="land">${land}</g>${pins}</svg>`;
  }
  function showWorld() { if (nav.fs) closeFn(true); else M.closePanelQuiet(); nav.worldCam = M.camera(); nav.screen = 'world'; nav.log.push('world'); const w = $('#worldmap'); w.hidden = false; requestAnimationFrame(() => w.classList.add('open')); }
  function hideWorld(quiet) { const w = $('#worldmap'); w.classList.remove('open'); setTimeout(() => { if (!w.classList.contains('open')) w.hidden = true; }, 300); nav.screen = 'city'; nav.log.push('city'); if (!quiet && nav.worldCam) M.setCamera(nav.worldCam); }
  /* Phase 6A: entering another built city. Inside the game copy the overlay rebuilds the map on that city (the coordinator keeps both tables);
     the stand-alone prototype reloads itself with ?city=. Entering the city on screen only closes the world view, as before. */
  const GAME_CITY = { tokyo: 'tyo', newyork: 'nyc', hongkong: 'hkg', london: 'lon', chicago: 'chi', buenosaires: 'bue', sydney: 'syd', osaka: 'osa', sapporo: 'spk', frankfurt: 'fra', paris: 'par', seoul: 'sel', sanfrancisco: 'sfo', dubai: 'dxb' }, MAP_CITY = { tyo: 'tokyo', nyc: 'newyork', hkg: 'hongkong', lon: 'london', chi: 'chicago', bue: 'buenosaires', syd: 'sydney', osa: 'osaka', spk: 'sapporo', fra: 'frankfurt', par: 'paris', sel: 'seoul', sfo: 'sanfrancisco', dxb: 'dubai' };
  const hereCity = () => GAME_CITY[M.getCity().cityId] || 'tyo';
  function enterCity(id) { const c = CE.MOCK_CITIES.find(q => q.id === id); if (!c || !c.built) { toast(`${c ? c.n : id}はまだ制作していません（26都市の量産は Owner の承認後）`); return; }
    if (id === hereCity()) { hideWorld(false); return; }
    nav.log.push('city:' + id); let host = null; try { host = window.parent !== window && window.parent.__b5map ? window.parent.__b5map : null; } catch (e) { host = null; }
    if (host && host.switchCity) { const r = host.switchCity(id); if (!r || !r.ok) toast(`${c.n}の地図を開けませんでした`); return; }
    try { const u = new URL(location.href); u.searchParams.set('city', MAP_CITY[id]); location.href = u.toString(); } catch (e) { toast(`${c.n}の地図を開けませんでした`); } }

  /* ---------- read-only session controls ---------- */
  const RO_DEFAULT = ['t1-hold-psell', 5];
  function roStatus(r) { const el = $('#ro-status'); if (!el) return; const v = G.view; el.innerHTML = !v || !v.ok ? `<span class="roerr">表示できません：${esc(G.error)}</span>` : `${esc(G.timeline || '読み込んだ JSON')} ${G.timeline ? `#${G.index + 1}/${(window.CE_RO_FIXTURES[G.timeline] || { snapshots: [] }).snapshots.length}` : ''}・本編 第${v.model.week}週・地図に配置 ${v.alloc.placements.length}・置けない ${v.alloc.unplaced.length}・入力ハッシュ ${v.model.inputHash}`; }
  function roShow(p) { return Promise.resolve(p).then(r => { hud(); roStatus(r); const sel = $('#ro-tl'); if (sel && G.timeline) sel.value = G.timeline; if (nav.fs) renderFn(); return r; }); }
  function roStep(d) { const r = d > 0 ? G.next() : G.prev(); toast('本編の週は進めません：記録済みスナップショットの' + (d > 0 ? '次' : '前') + 'を表示'); return roShow(r); }
  function roInit() {
    const sel = $('#ro-tl'); if (sel) { sel.innerHTML = G.timelines().map(t => `<option value="${esc(t.id)}">${esc(t.id)}（${t.n}件・${esc(t.label)}）</option>`).join(''); sel.addEventListener('change', () => roShow(G.show(sel.value, 0))); }
    const on = (id, f) => { const el = $(id); if (el) el.addEventListener('click', f); };
    on('#ro-prev', () => roStep(-1)); on('#ro-next', () => roStep(1));
    on('#ro-load', () => roShow(G.loadJSON($('#ro-json').value)).then(r => toast(r && r.ok ? '貼り付けたスナップショットを表示しました' : '読み込めません：' + (r && r.error))));
    on('#ro-export', () => { const t = G.exportTable(); if (t) { $('#ro-json').value = t; toast('割り当て表を下の欄に書き出しました（本編のセーブには入りません）'); } });
    on('#ro-close', () => { location.replace(location.href.split('#')[0].replace(/[?&]econ=rev85ro/, '') + '#'); location.reload(); });
    const nx = $('#next'); if (nx) nx.firstChild.textContent = '次の記録';
    const fx = window.CE_RO_FIXTURES || {}, first = fx[RO_DEFAULT[0]] ? RO_DEFAULT : [Object.keys(fx)[0], 0];
    let r0; try { r0 = first[0] ? G.show(first[0], first[1]) : { ok: false, error: 'no-fixtures' }; } catch (e) { G.error = 'adapter: ' + e.message; G.view = { ok: false, error: G.error }; r0 = { ok: false, error: G.error }; }
    window.__roReady = roShow(r0).catch(e => ({ ok: false, error: String(e) }));
  }

  function bridgeInit() { /* the first picture comes from the game copy; every later one after a request or a week */
    G.onRefresh = () => { hud(); if (nav.fs) { const pid = nav.fs.rec.parcelId; if (pid) { const n = recNow(pid); if (n) nav.fs.rec = n; } renderFn(); } };
    window.__b5Ready = Promise.resolve(G.refresh('init')).catch(e => ({ ok: false, error: String(e) }));
  }

  /* ---------- wiring ---------- */
  ready().then(() => {
    M = window.CityMap;
    if (CE.BRIDGE) { G = CE.BridgeSession(M, CE.bridgeHost()); B = CE.EconAdapter(G); window.__b5 = G; window.__bridge = B; document.documentElement.classList.add('bridge'); }
    else if (CE.RO) { G = CE.RoSession(M, window.CE_RO_FIXTURES || {}); B = CE.EconAdapter(G); window.__ro = G; window.__bridge = B; document.documentElement.classList.add('ro'); }
    else { G = new CE.MockGame(2027); B = CE.EconAdapter(G); window.__mock = G; window.__bridge = B; }
    const badge = $('#modebadge'); if (badge) { badge.className = 'modebadge ' + (CE.BRIDGE ? 'm-bridge' : CE.RO ? 'm-ro' : 'm-mock'); badge.textContent = CE.BRIDGE ? '本編接続（試作・隔離コピー）' : CE.RO ? '本編 rev85・読み取り専用' : '試作（モック）'; }
    M.hooks.panel = panelHook; M.hooks.onWeek = CE.BRIDGE ? () => run({ kind: 'nextWeek', expectWeek: G.s.week }, '本編の週を1週進めました（本編の「次の週」と同じ処理）') : CE.RO ? () => roStep(1) : () => { const r = B.request({ kind: 'nextWeek' }); const done = r.events.filter(e => e.type === 'constructionCompleted').length; toast(`1週進めました（試作の模擬操作）${done ? `・建物が ${done} 棟完成` : ''}`); hud(); if (nav.fs) renderFn(); };
    M.hooks.bell = bell; M.hooks.world = showWorld; M.hooks.afterRefresh = () => { if (nav.fs && nav.fs.rec.parcelId) { const n = window.__city.gen.recByParcel(nav.fs.rec.parcelId); if (n) nav.fs.rec = n; } };
    /* the mock economy's sites stand on the map's verification parcels (told once; the economy owns them from then on) */
    if (CE.BRIDGE) bridgeInit(); else if (CE.RO) roInit(); else G.devInit(M.getSiteParcels().map(q => ({ parcelId: q.parcelId, city: (CE.PROFILES[M.cityId()] || {}).gameCityId || 'tyo', area: q.area, zone: q.zone, districtName: (dname(q.districtId) || '').split('・')[0] })));
    if (!CE.ECON) M.resync(G.landSnapshot());
    buildWorld(); hud(); window.addEventListener('econ-changed', () => hud()); /* any accepted intent (UI, bench, tests) refreshes the HUD */
    $('#fs').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && b.tagName !== 'SELECT') act(b.dataset.a, b.dataset.v); });
    $('#fs').addEventListener('change', e => { const sEl = e.target.closest('select[data-a]'); if (!sEl || !nav.fs) return; const pl = planOf(nav.fs), v = sEl.value; if (sEl.dataset.a === 'plkind') pl.kind = v; else if (sEl.dataset.a === 'plgrade') pl.grade = v; else if (sEl.dataset.a === 'plf') pl.f = +v; else if (sEl.dataset.a === 'plhow') pl.how = v; renderFn(); });
    $('#fs-back').addEventListener('click', () => closeFn(false)); $('#fs-close').addEventListener('click', () => closeFn(true));
    document.body.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) go(b.dataset.go); });
    $('#searchbtn').addEventListener('click', searchSheet); $('#search input').addEventListener('input', e => renderSearch(e.target.value));
    $('#worldmap').addEventListener('click', e => { const p = e.target.closest('[data-city]'); if (p) enterCity(p.dataset.city); });
    $('#worldmap').addEventListener('keydown', e => { const p = e.target.closest('[data-city]'); if (p && (e.key === 'Enter' || e.key === ' ')) enterCity(p.dataset.city); });
    $('#world-back').addEventListener('click', () => enterCity(hereCity()));
    document.querySelector('.city').addEventListener('click', showWorld);
    window.addEventListener('keydown', e => { if (e.key === 'Escape') { if (M.hooks.pickMode) { M.pickMode(null); toast('移転先の選択をやめました'); } else if (nav.fs) closeFn(false); else if (nav.screen === 'world') enterCity('tyo'); } });
    document.querySelectorAll('[data-stage]').forEach(b => b.addEventListener('click', () => { const v = b.dataset.stage; G.s.founded = v !== '0'; G.s.stage = Math.max(1, +v); hud(); document.querySelectorAll('[data-stage]').forEach(x => x.setAttribute('aria-pressed', x === b)); toast(`試作の段階：${G.s.founded ? CE.MOCK_STAGES[G.s.stage].n : '創業前（個人投資家）'}`); }));
    const ro = $('#ro-open'); if (ro) ro.addEventListener('click', () => { location.replace(location.href.split('#')[0].replace(/[?&]econ=rev85ro/, '') + '#econ=rev85ro'); location.reload(); });
    if (isTest) window.__navReady = true;
  });
  CE.NAV = { F, BY_CAT, STATUS };
})();

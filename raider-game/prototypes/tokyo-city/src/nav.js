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
    request(intent) { const r = game.request(intent); if (!r.ok) return { ok: false, error: r.error, events: [], applied: [] }; const applied = window.CityMap.applyEvents(r.events); return { ok: true, events: r.events, applied }; },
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
  const STATUS = { mock: '試作（モック接続）', none: '未接続（入口のみ）', map: '地図の機能' };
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
  };
  const BY_CAT = { own: ['hq.grp', 'hq.acc', 'hq.hr', 'hq.board', 'hq.subs', 'hq.move'], exchange: ['ex.list', 'ex.trade', 'ex.port'], bank: ['bank.loan', 'bank.repay', 'co.detail'], ib: ['co.detail', 'co.holders', 'co.tob'], rival: ['co.detail', 'co.holders', 'co.tob', 'co.manage'],
    re: ['re.list', 'co.detail', 'co.tob'], pe: ['pe.funds', 'pe.deals', 'pe.manage'], vc: ['vc.deals', 'pe.funds'], news: ['news.list', 'co.detail'], station: ['st.world'], home: ['home.pres'], factory: ['fac.ops'], store: ['store.ops'] };
  const gate = (id, ctx) => { const f = F[id]; if (!f) return { ok: false, reason: '未定義の機能' }; const g = B.gate(f); if (!g.ok) return g; if (f.needCtrl) { const c = ctx && ctx.company; if (!c || !c.ctrl) return { ok: false, reason: '経営権（50%超）を取得すると使えます' }; } return { ok: true }; };
  /* which company (mock) stands behind a building */
  const companyOf = rec => { if (!rec) return null; const e = rec.owner || (rec.fac && rec.fac.entity); return G.s.companies.find(c => c.entity === e) || null; };
  const fnsFor = rec => { const f = rec.fac; let ids = f ? (BY_CAT[f.cat] || []).slice() : []; if (!f || !BY_CAT[f.cat]) { ids = ['re.detail', 're.buy', 're.sell', 're.dev']; if (companyOf(rec)) ids.unshift('co.detail', 'co.tob'); }
    if (f && f.cat === 'own') { /* HQ building can also be developed */ } return [...new Set(ids)]; };

  /* ---------- panel actions (the facility sheet on the map) ---------- */
  function panelHook(rec, acts, panel) {
    acts.innerHTML = '';
    const ids = fnsFor(rec), ctx = { rec, company: companyOf(rec) };
    ids.forEach((id, i) => { const g = gate(id, ctx), f = F[id], b = document.createElement('button'); b.type = 'button'; b.className = 'btn' + (i === 0 && g.ok ? ' primary' : '') + (g.ok ? '' : ' locked'); b.dataset.fn = id;
      b.innerHTML = (g.ok ? '' : '<span class="lk" aria-hidden="true">🔒</span>') + esc(f.label) + (f.st === 'none' ? '<small>未接続</small>' : '');
      b.setAttribute('aria-label', f.label + (g.ok ? '' : '（ロック中：' + g.reason + '）'));
      b.addEventListener('click', () => openFn(rec, id)); acts.appendChild(b); });
    const key = rec.parcelId || rec.id, star = document.createElement('button'); star.type = 'button'; star.className = 'btn fav' + (fav.has(key) ? ' on' : ''); star.textContent = fav.has(key) ? '★ お気に入り' : '☆ お気に入り';
    star.addEventListener('click', () => { if (fav.has(key)) fav.delete(key); else fav.add(key); saveFav(); star.classList.toggle('on', fav.has(key)); star.textContent = fav.has(key) ? '★ お気に入り' : '☆ お気に入り'; }); acts.appendChild(star);
    let note = panel.querySelector('.p-mock'); if (!note) { note = document.createElement('p'); note.className = 'p-mock'; panel.appendChild(note); } note.textContent = '数値は試作データです（本編のデータではありません）';
  }

  /* ---------- function screen ---------- */
  function openFn(rec, id, tab) {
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
    box.querySelector('.fs-status').textContent = STATUS[f.st]; box.querySelector('.fs-status').className = 'fs-status st-' + f.st;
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
      default: h = '<p class="note">未接続の機能です。本編の画面に接続する予定の入口だけを置いています。</p>';
    }
    box.querySelector('.fs-body').innerHTML = h + `<p class="mocknote">試作データ（本編のデータではありません）</p>`;
  }
  const ownerName = e => (e && window.CityMap.getEntity(e) && window.CityMap.getEntity(e).name) || '不明（他社）';
  const estValue = rec => Math.round(((rec.h || 10) * Math.max(80, (rec.aabb[3] - rec.aabb[0]) * (rec.aabb[5] - rec.aabb[2])) * 0.22e6 * ({ ginza: 2.2, marunouchi: 2.4, nihonbashi: 1.8, shinjuku: 1.9, shibuya: 1.7, tama: 0.45, bay: 0.8 }[rec.districtId] || 1)) / 1e6) * 1e6;
  function toast(msg, bad) { const t = $('#toast'); t.textContent = msg; t.hidden = false; t.classList.toggle('bad', !!bad); t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => { t.classList.remove('show'); setTimeout(() => { t.hidden = true; }, 250); }, 2600); }
  function run(intent, okMsg) { const r = B.request(intent); nav.log.push((r.ok ? 'ok:' : 'fail:') + intent.kind); if (!r.ok) toast('できませんでした：' + r.error, true); else toast(okMsg || '完了しました'); hud(); if (nav.fs) { const pid = nav.fs.rec.parcelId; if (pid) { const n = window.__city.gen.recByParcel(pid); if (n) { nav.fs.rec = n; } } renderFn(); } return r; }
  function act(a, v) {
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
    }
    void co;
  }
  const facOfEntity = e => { const f = window.CityMap.findFacilities({ entityId: e })[0]; return f ? f.facilityId : null; };

  /* ---------- HUD from the snapshot ---------- */
  function hud() { const S = B.snapshot(); M.setHud({ date: S.date, cash: CE.yen(S.cash), nw: CE.yen(S.nw) }); const n = S.inbox.length, bell = $('#bell'); bell.querySelector('i').textContent = n; bell.setAttribute('aria-label', `通知 ${n}件`); const sb = $('#stagechip'); if (sb) sb.textContent = S.stageName; }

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
    const ds = window.CityMap.getCity().districts.filter(d => d.core && (!qq || d.name.includes(qq)));
    if (ds.length) out.push(`<p class="lbl">地区</p>` + ds.map(d => `<button class="row" data-go="dist:${d.districtId.split(':')[1]}"><span>${esc(d.name)}</span><small>${esc(d.role)}</small></button>`).join(''));
    $('#search .sbody').innerHTML = out.join('');
  }
  const dname = id => { const d = id && window.CityMap.getCity().districts.find(q => q.districtId === id); return d ? d.name : ''; };
  const facName = id => { const f = window.CityMap.findFacilities().find(q => q.facilityId === id); return f ? f.name : id; };
  const DCAM = { marunouchi: [-90, -20, 300], nihonbashi: [120, -90, 280], ginza: [120, 85, 230], shibuya: [-290, 230, 300], shinjuku: [-330, -40, 380], bay: [480, -20, 420], tama: [-650, 150, 420] };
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
    const pins = CE.MOCK_CITIES.map(c => { const [x, y] = proj(c.lon, c.lat); return `<g class="pin ${c.built ? 'on' : 'off'}" data-city="${c.id}" transform="translate(${x.toFixed(1)},${y.toFixed(1)})" role="button" tabindex="0" aria-label="${c.n}${c.built ? '（入る）' : '（未制作）'}"><circle r="${c.built ? 9 : 5}"/><text x="0" y="${c.built ? -15 : -9}">${c.n}</text></g>`; }).join('');
    const land = LAND.map(p => `<path d="M${p.map(([lo, la]) => proj(lo, la).map(v => v.toFixed(1)).join(',')).join('L')}Z"/>`).join('');
    let grid = ''; for (let lo = -150; lo <= 180; lo += 30) { const [x] = proj(lo, 0); grid += `<line x1="${x}" y1="0" x2="${x}" y2="${Hh}"/>`; } for (let la = -60; la <= 60; la += 30) { const [, y] = proj(0, la); grid += `<line x1="0" y1="${y}" x2="${W}" y2="${y}"/>`; }
    $('#worldmap .wsvg').innerHTML = `<svg viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="xMidYMid meet"><g class="grid">${grid}</g><g class="land">${land}</g>${pins}</svg>`;
  }
  function showWorld() { if (nav.fs) closeFn(true); else M.closePanelQuiet(); nav.worldCam = M.camera(); nav.screen = 'world'; nav.log.push('world'); const w = $('#worldmap'); w.hidden = false; requestAnimationFrame(() => w.classList.add('open')); }
  function hideWorld(quiet) { const w = $('#worldmap'); w.classList.remove('open'); setTimeout(() => { if (!w.classList.contains('open')) w.hidden = true; }, 300); nav.screen = 'city'; nav.log.push('city'); if (!quiet && nav.worldCam) M.setCamera(nav.worldCam); }
  function enterCity(id) { const c = CE.MOCK_CITIES.find(q => q.id === id); if (!c || !c.built) { toast(`${c ? c.n : id}はまだ制作していません（26都市の量産は Owner の承認後）`); return; } hideWorld(false); }

  /* ---------- wiring ---------- */
  ready().then(() => {
    M = window.CityMap; G = new CE.MockGame(2027); B = CE.EconAdapter(G); window.__mock = G; window.__bridge = B;
    M.hooks.panel = panelHook; M.hooks.onWeek = () => { const r = B.request({ kind: 'nextWeek' }); const done = r.events.filter(e => e.type === 'constructionCompleted').length; toast(`1週進めました（試作の模擬操作）${done ? `・建物が ${done} 棟完成` : ''}`); hud(); if (nav.fs) renderFn(); };
    M.hooks.bell = bell; M.hooks.world = showWorld; M.hooks.afterRefresh = () => { if (nav.fs && nav.fs.rec.parcelId) { const n = window.__city.gen.recByParcel(nav.fs.rec.parcelId); if (n) nav.fs.rec = n; } };
    buildWorld(); hud();
    $('#fs').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) act(b.dataset.a, b.dataset.v); });
    $('#fs-back').addEventListener('click', () => closeFn(false)); $('#fs-close').addEventListener('click', () => closeFn(true));
    document.body.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) go(b.dataset.go); });
    $('#searchbtn').addEventListener('click', searchSheet); $('#search input').addEventListener('input', e => renderSearch(e.target.value));
    $('#worldmap').addEventListener('click', e => { const p = e.target.closest('[data-city]'); if (p) enterCity(p.dataset.city); });
    $('#worldmap').addEventListener('keydown', e => { const p = e.target.closest('[data-city]'); if (p && (e.key === 'Enter' || e.key === ' ')) enterCity(p.dataset.city); });
    $('#world-back').addEventListener('click', () => enterCity('tyo'));
    document.querySelector('.city').addEventListener('click', showWorld);
    window.addEventListener('keydown', e => { if (e.key === 'Escape') { if (M.hooks.pickMode) { M.pickMode(null); toast('移転先の選択をやめました'); } else if (nav.fs) closeFn(false); else if (nav.screen === 'world') enterCity('tyo'); } });
    document.querySelectorAll('[data-stage]').forEach(b => b.addEventListener('click', () => { const v = b.dataset.stage; G.s.founded = v !== '0'; G.s.stage = Math.max(1, +v); hud(); document.querySelectorAll('[data-stage]').forEach(x => x.setAttribute('aria-pressed', x === b)); toast(`試作の段階：${G.s.founded ? CE.MOCK_STAGES[G.s.stage].n : '創業前（個人投資家）'}`); }));
    if (isTest) window.__navReady = true;
  });
  CE.NAV = { F, BY_CAT, STATUS };
})();

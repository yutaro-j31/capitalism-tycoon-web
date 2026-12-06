#!/usr/bin/env node
/* Phase 7 — the remaining rev85 cities, added in small batches (docs/PHASE7.md). node tests/qa7.js [all|short|map|look|game|ui|long]
   The same design as qa6c (docs/PHASE6C.md §6) for ANY batch: the map cities are read from the registry (R.GAME_TO_MAP), the cities
   added by the current batch and what each must look like are data (NEW below). Every map city is checked in the shared parts
   (allocation, save/restore, the save of the previous batch, the economy against rev85, long runs, switching, hidden-city sync);
   the batch's new cities get the map, look and render checks (the earlier cities keep theirs in qa6a/qa6b/qa6c).
   env: GAME (bridge copy, default dist/atlas-rev85-bridge.html), MAP (default dist/tokyo-city.html), OUT (default shots/v7/p),
        REV85 (attached rev85, for S07), REF_PREV_MAP (the previous batch's map build, for S02: the earlier cities' generated worlds must
        not change), N08_BEFORE (the previous batch's bridge copy, for S08: the economy must not change)
   HARNESS steps as in qa6c (never counted as natural behaviour). Every purchase is the game's own button. */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.resolve(process.env.OUT || path.join(ROOT, 'shots/v7/p')); fs.mkdirSync(OUT, { recursive: true });
process.env.GAME = process.env.GAME || path.join(ROOT, 'dist/atlas-rev85-bridge.html');
const GAME = path.resolve(process.env.GAME), MAP = path.resolve(process.env.MAP || path.join(ROOT, 'dist/tokyo-city.html')), REV85 = process.env.REV85 || null, REF = process.env.REF_PREV_MAP || null;
const { PAGE_LIB, openGame, openMap } = require('./qa5b.js'), R = require('../src/econ-rev85-readonly.js');
const SECTION = process.argv[2] || 'all', on = s => SECTION === 'all' || SECTION === s || (SECTION === 'short' && s !== 'long');
const results = [], extra = {}, repFile = path.join(OUT, 'qa7-report' + (SECTION === 'all' ? '' : '-' + SECTION) + '.json');
const sha = f => { try { return crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'); } catch (e) { return null; } };
const T = (id, name, status, detail) => { results.push({ id, name, status, detail }); fs.writeFileSync(repFile, JSON.stringify({ section: SECTION, when: new Date().toISOString(), game: path.basename(GAME), gameSha: sha(GAME), mapSha: sha(MAP), results, extra }, null, 1)); console.log(id, status, name, '—', JSON.stringify(detail).slice(0, 700)); };
const ok = (id, name, cond, detail) => T(id, name, cond ? '成功' : '失敗', detail);
const stable = R.stable, H = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
const LAUNCH = { args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info'] };
/* rev85's 26 cities (CITIES table order, as in src/econ-mock.js) */
const REV85_CITIES = ['nyc', 'tor', 'chi', 'sfo', 'mex', 'sao', 'bue', 'lon', 'par', 'fra', 'zur', 'sto', 'dxb', 'los', 'jnb', 'bom', 'sin', 'hkg', 'sha', 'sel', 'syd', 'tyo', 'osa', 'ngo', 'fuk', 'spk'];
/* every map city: Tokyo first (the primary city), then the registry's order */
const CITIES = [['tyo', 'tokyo']].concat(Object.entries(R.GAME_TO_MAP).filter(([g]) => g !== 'tyo')), GC = CITIES.map(c => c[0]), MAPID = Object.fromEntries(CITIES);
/* a city of rev85's table that still has no map (S11) */
const UNMAPPED = REV85_CITIES.find(c => !R.GAME_TO_MAP[c]);
/* the cities added by the current batch: their kit's types, tier-3 sites, traffic side, layout, the views for the look shots and their look as data
   (L = { byDist: {district name: {type: n}}, tall: {district name: m}, river }; d(n) = byDist[n] || {}; docs/PHASE7.md §2 for each city's sources) */
/* every Phase 7 city (cumulative: a later batch keeps the earlier batches' map, look and render checks) */
const SYD_SITES = ['Lsyd0', 'Lsyd2']; /* rev85: Lsyd0 res, Lsyd1 res, Lsyd2 com (one res + the com, like Chicago) */
const OSA_SITES = ['Losa0', 'Losa2']; /* rev85: Losa0 res, Losa1 res, Losa2 ind (one res + the ind) */
const SPK_SITES = ['Lspk0', 'Lspk1']; /* rev85 has two sites in Sapporo, both res (like Buenos Aires) */
const FRA_SITES = ['Lfra0', 'Lfra1', 'Lfra2']; /* rev85: Lfra0 ind, Lfra1 com, Lfra2 res (all three zones) */
const PAR_SITES = ['Lpar0', 'Lpar1', 'Lpar2']; /* rev85: Lpar0 ind, Lpar1 com, Lpar2 res (all three zones) */
const SEL_SITES = ['Lsel0', 'Lsel2']; /* rev85: Lsel0 res, Lsel1 res, Lsel2 com (one res + the com, like Sydney) */
const SFO_SITES = ['Lsfo0', 'Lsfo1', 'Lsfo2']; /* rev85: Lsfo0 com, Lsfo1 ind, Lsfo2 res (all three zones) */
const DXB_SITES = ['Ldxb0', 'Ldxb1', 'Ldxb2']; /* rev85: Ldxb0 com, Ldxb1 ind, Ldxb2 res (all three zones) */
const P7 = {
  chi: { map: 'chicago', name: 'シカゴ', layout: 'chicago-L1.0', sites: ['Lchi0', 'Lchi2'] /* rev85: com, res */, types: ['greystone', 'bungalow'], tier3: 46, drive: 'right',
    shots: { loop: { tx: 40, tz: 20, span: 420 }, rivernorth: { tx: 0, tz: -420, span: 480 }, lakefront: { tx: 600, tz: 0, span: 700, yaw: 3.3, pitch: 0.35 } },
    look: L => { const d = n => L.byDist[n] || {}, sum = (ns, k) => ns.reduce((s, n) => s + (d(n)[k] || 0), 0), top = ns => { const t = {}; for (const n of ns) for (const [k, v] of Object.entries(d(n))) t[k] = (t[k] || 0) + v; return Object.entries(t).sort((a, b) => b[1] - a[1]); };
      const IN = ['ウィッカー・パーク／ローガン・スクエア', 'ウエスト・サイド', 'ゴールド・コースト／リンカーン・パーク'], BELT = ['西のバンガロー・ベルト', '北のバンガロー・ベルト', '南のバンガロー・ベルト'];
      const gs = sum(IN, 'greystone'), bg = sum(BELT, 'bungalow'), inTop = top(IN)[0] || [], beltTop = top(BELT)[0] || [];
      const loopT = (d('ループ').tower || 0) + (d('ループ').curved || 0) + (d('ループ').twin || 0), tallLoop = L.tall['ループ'] || 0, tallRes = Math.max(...IN.slice(0, 2).concat(BELT).map(n => L.tall[n] || 0)); /* the Gold Coast's lakefront has high-rises of its own: left out */
      const coreRes = sum(['ループ'], 'bungalow') + sum(['ループ'], 'greystone'), jp = Object.values(L.byDist).reduce((s, x) => s + (x.konbini || 0) + (x.zakkyo || 0), 0);
      return { pass: gs >= 80 && inTop[0] === 'greystone' && bg >= 40 && beltTop[0] === 'bungalow' && loopT >= 8 && tallLoop > 2 * tallRes && coreRes <= 2 && jp === 0 && !!L.river,
        title: 'シカゴらしさ：内側の住宅地で一番多い型はグレーストーン（80 以上）、バンガロー・ベルトで一番多い型はバンガロー（40 以上）、ループは超高層の集まり（ゴールド・コースト以外の住宅地のどの建物の 2 倍より高い）、ループに戸建て・二世帯住宅は境の混ざりだけ（2 棟以下）、日本の雑居ビル・コンビニなし、川あり',
        data: { greystone: gs, innerTop: inTop, bungalow: bg, beltTop, loopTowers: loopT, tallest: { loop: tallLoop, residential: tallRes }, coreHouses: coreRes, japaneseTypes: jp, river: L.river } }; } },
  bue: { map: 'buenosaires', name: 'ブエノスアイレス', layout: 'buenosaires-L1.0', sites: ['Lbue0', 'Lbue1'] /* rev85 has two sites in Buenos Aires, both res */, types: ['casachorizo', 'beauxarts'], tier3: 46, drive: 'right',
    shots: { microcentro: { tx: 260, tz: -150, span: 420 }, recoleta: { tx: 0, tz: -650, span: 480 }, santelmo: { tx: 250, tz: 230, span: 420, yaw: 3.3, pitch: 0.35 } },
    look: L => { const d = n => L.byDist[n] || {}, sum = (ns, k) => ns.reduce((s, n) => s + (d(n)[k] || 0), 0);
      const cc = sum(['サン・テルモ', 'ラ・ボカ', '西部の住宅地', 'パレルモ', 'バルバネラ・アルマグロ'], 'casachorizo'), ba = sum(['レコレタ', 'モンセラート・議会', 'ミクロセントロ'], 'beauxarts');
      const towers = n => (d(n).tower || 0) + (d(n).curved || 0) + (d(n).twin || 0), pmT = towers('プエルト・マデロ'), tallPM = L.tall['プエルト・マデロ'] || 0, tallST = L.tall['サン・テルモ'] || 0;
      const coreCC = sum(['ミクロセントロ', 'プエルト・マデロ'], 'casachorizo'), coreN = ['ミクロセントロ', 'プエルト・マデロ'].reduce((s, n) => s + Object.values(d(n)).reduce((a, b) => a + b, 0), 0);
      const jp = Object.values(L.byDist).reduce((s, x) => s + (x.konbini || 0) + (x.zakkyo || 0), 0);
      return { pass: cc >= 150 && ba >= 60 && pmT >= 3 && tallPM > 3 * tallST && coreCC < Math.max(1, coreN * 0.02) && jp === 0 && !!L.river,
        title: 'ブエノスアイレスらしさ：カサ・チョリソは南と西の住宅地に、古典様式の集合住宅はレコレタ・モンセラート・ミクロセントロに、プエルト・マデロは超高層の集まり（サン・テルモの 3 倍より高い）、中心にカサ・チョリソは境の混ざりだけ（2% 未満）、日本の雑居ビル・コンビニなし、川（リアチュエロ）あり',
        data: { casachorizo: cc, beauxarts: ba, maderoTowers: pmT, tallest: { madero: tallPM, santelmo: tallST }, coreCasas: coreCC, coreBuildings: coreN, japaneseTypes: jp, river: L.river } }; } },
  syd: { map: 'sydney', name: 'シドニー', layout: 'sydney-L1.0', sites: SYD_SITES, types: ['filigree'], tier3: 46, drive: 'left',
    shots: { cbd: { tx: 40, tz: -100, span: 420 }, harbour: { tx: 40, tz: -330, span: 700, yaw: 3.3, pitch: 0.35 }, paddington: { tx: 560, tz: 330, span: 420 } },
    look: L => { const d = n => L.byDist[n] || {}, sum = (ns, k) => ns.reduce((s, n) => s + (d(n)[k] || 0), 0), top = ns => { const t = {}; for (const n of ns) for (const [k, v] of Object.entries(d(n))) t[k] = (t[k] || 0) + v; return Object.entries(t).sort((a, b) => b[1] - a[1]); };
      const TER = ['パディントン・サリー・ヒルズ', '東部の住宅地（ウーララ）'], fi = sum(TER, 'filigree'), terTop = top(TER)[0] || [];
      const towers = n => (d(n).tower || 0) + (d(n).slimtower || 0) + (d(n).curved || 0), cbdT = towers('CBD（中心業務地区）'), nsT = towers('ノース・シドニー');
      const tallCBD = L.tall['CBD（中心業務地区）'] || 0, tallTer = Math.max(...TER.map(n => L.tall[n] || 0)), nsHouses = (d('ノース・ショア').house || 0), nsTop = (top(['ノース・ショア'])[0] || [])[0];
      const jp = Object.values(L.byDist).reduce((s, x) => s + (x.konbini || 0) + (x.zakkyo || 0), 0);
      return { pass: fi >= 150 && terTop[0] === 'filigree' && cbdT >= 8 && nsT >= 2 && tallCBD > 4 * tallTer && nsTop === 'house' && jp === 0 && !!L.river,
        title: 'シドニーらしさ：パディントン・サリー・ヒルズと東部の住宅地で一番多い型はフィリグリー様式のテラスハウス（150 以上）、CBD は超高層の集まり（8 以上、テラスハウスの地区のどの建物の 4 倍より高い）、橋の北のノース・シドニーにも高層（2 以上）、ノース・ショアで一番多い型は戸建て、日本の雑居ビル・コンビニなし、港（ポート・ジャクソン）あり（左側通行は S01）',
        data: { filigree: fi, terraceTop: terTop, cbdTowers: cbdT, northSydneyTowers: nsT, tallest: { cbd: tallCBD, terraces: tallTer }, northShoreTop: nsTop, northShoreHouses: nsHouses, japaneseTypes: jp, river: L.river } }; } },
  osa: { map: 'osaka', name: '大阪', layout: 'osaka-L1.0', sites: OSA_SITES, types: ['zakkyo', 'konbini'] /* the shared Japanese kit (no kit of its own) */, tier3: 46, drive: 'left',
    shots: { umeda: { tx: 20, tz: -440, span: 420 }, castle: { tx: 700, tz: -60, span: 420, yaw: 3.3, pitch: 0.35 }, minami: { tx: 60, tz: 450, span: 420 } },
    look: L => { const d = n => L.byDist[n] || {}, sum = (ns, k) => ns.reduce((s, n) => s + (d(n)[k] || 0), 0), top = ns => { const t = {}; for (const n of ns) for (const [k, v] of Object.entries(d(n))) t[k] = (t[k] || 0) + v; return Object.entries(t).sort((a, b) => b[1] - a[1]); };
      const UM = '梅田（キタ）', MI = 'ミナミ（心斎橋・難波）', SE = '船場・淀屋橋・本町', RES = ['天満・天神橋', '上町台地・天王寺', '北の住宅地（十三・淀川の南）'];
      const umT = (d(UM).tower || 0) + (d(UM).twin || 0) + (d(UM).curved || 0), tallUm = L.tall[UM] || 0, tallLow = Math.max(...RES.slice(0, 2).concat([MI]).map(n => L.tall[n] || 0));
      const miShops = sum([MI], 'commercial') + sum([MI], 'restaurant') + sum([MI], 'zakkyo'), miTop = (top([MI])[0] || [])[0], seTop = (top([SE])[0] || [])[0];
      const resTop = RES.map(n => (top([n])[0] || [])[0]), jp = Object.values(L.byDist).reduce((s, x) => s + (x.konbini || 0) + (x.zakkyo || 0), 0), castle = (L.landmarks || []).includes('osakaCastle');
      return { pass: umT >= 15 && tallUm > 3 * tallLow && miShops >= 200 && miTop === 'commercial' && seTop === 'office' && resTop.every(k => k === 'house' || k === 'apartment') && jp >= 30 && castle && !!L.river,
        title: '大阪らしさ：梅田は超高層の集まり（15 以上、天満・上町・ミナミのどの建物の 3 倍より高い）、ミナミで一番多い型は商店（商店・飲食店・雑居ビルで 200 以上）、船場で一番多い型はオフィス、天満・上町・北の住宅地で一番多い型は戸建てか集合住宅、日本の雑居ビル・コンビニあり（30 以上）、大阪城あり、川（堂島川・大川）あり（左側通行は S01）',
        data: { umedaTowers: umT, tallest: { umeda: tallUm, low: tallLow }, minamiShops: miShops, minamiTop: miTop, sembaTop: seTop, residentialTop: resTop, japaneseTypes: jp, castle, river: L.river } }; } },
  spk: { map: 'sapporo', name: '札幌', layout: 'sapporo-L1.0', sites: SPK_SITES, types: ['zakkyo', 'konbini'] /* the shared Japanese kit (no kit of its own) */, tier3: 46, drive: 'left',
    shots: { odori: { tx: -380, tz: 0, span: 420 }, station: { tx: -60, tz: -580, span: 420 }, susukino: { tx: -240, tz: 360, span: 420, yaw: 3.3, pitch: 0.35 } },
    look: L => { const d = n => L.byDist[n] || {}, sum = (ns, k) => ns.reduce((s, n) => s + (d(n)[k] || 0), 0), top = ns => { const t = {}; for (const n of ns) for (const [k, v] of Object.entries(d(n))) t[k] = (t[k] || 0) + v; return Object.entries(t).sort((a, b) => b[1] - a[1]); };
      const EK = '札幌駅前', OD = '大通・駅前通', SHOP = ['狸小路・南 1〜3 条', 'すすきの'], RES = ['円山・西の住宅地', '中島公園・南の住宅地'];
      const ekT = (d(EK).tower || 0) + (d(EK).twin || 0) + (d(EK).curved || 0), tallEk = L.tall[EK] || 0, tallLow = Math.max(...RES.concat(SHOP).map(n => L.tall[n] || 0));
      const odTop = (top([OD])[0] || [])[0], shops = sum(SHOP, 'commercial') + sum(SHOP, 'restaurant') + sum(SHOP, 'zakkyo'), shopTop = (top(SHOP)[0] || [])[0];
      const resTop = RES.map(n => (top([n])[0] || [])[0]), jp = Object.values(L.byDist).reduce((s, x) => s + (x.konbini || 0) + (x.zakkyo || 0), 0), lm = L.landmarks || [];
      const tv = lm.includes('sapporoTvTower'), clock = lm.includes('sapporoClockTower');
      return { pass: ekT >= 5 && tallEk > 2 * tallLow && odTop === 'office' && shops >= 250 && shopTop === 'commercial' && resTop.every(k => k === 'house' || k === 'apartment') && jp >= 30 && tv && clock && !!L.river,
        title: '札幌らしさ：駅前は超高層の集まり（5 以上、商店街・住宅地のどの建物の 2 倍より高い）、大通・駅前通で一番多い型はオフィス、狸小路とすすきので一番多い型は商店（商店・飲食店・雑居ビルで 250 以上）、円山と中島の住宅地で一番多い型は戸建てか集合住宅、日本の雑居ビル・コンビニあり（30 以上）、テレビ塔と時計台あり、川（豊平川）あり（左側通行は S01）',
        data: { stationTowers: ekT, tallest: { station: tallEk, low: tallLow }, odoriTop: odTop, shops, shopTop, residentialTop: resTop, japaneseTypes: jp, tvTower: tv, clockTower: clock, river: L.river } }; } },
  fra: { map: 'frankfurt', name: 'フランクフルト', layout: 'frankfurt-L1.0', sites: FRA_SITES, types: ['fachwerk', 'gruenderzeit'], tier3: 46, drive: 'right',
    shots: { banken: { tx: -420, tz: -200, span: 420 }, altstadt: { tx: 120, tz: -20, span: 420, yaw: 3.3, pitch: 0.35 }, sachsenhausen: { tx: 300, tz: 320, span: 420 } },
    look: L => { const d = n => L.byDist[n] || {}, sum = (ns, k) => ns.reduce((s, n) => s + (d(n)[k] || 0), 0), top = ns => { const t = {}; for (const n of ns) for (const [k, v] of Object.entries(d(n))) t[k] = (t[k] || 0) + v; return Object.entries(t).sort((a, b) => b[1] - a[1]); };
      const BK = '銀行街（バンケンフィアテル）', OLD = ['旧市街（レーマーベルク）', 'アルト・ザクセンハウゼン'], GZ = ['ノルトエント・ボルンハイム', 'ザクセンハウゼン（南岸）'];
      const bkT = (d(BK).tower || 0) + (d(BK).slimtower || 0) + (d(BK).curved || 0) + (d(BK).twin || 0), tallBk = L.tall[BK] || 0, tallLow = Math.max(...OLD.concat(['ノルトエント・ボルンハイム']).map(n => L.tall[n] || 0));
      const gz = sum(GZ, 'gruenderzeit'), gzTop = GZ.map(n => (top([n])[0] || [])[0]), fw = sum(OLD, 'fachwerk'), coreFw = sum([BK], 'fachwerk'), bkN = Object.values(d(BK)).reduce((a, b) => a + b, 0);
      const jp = Object.values(L.byDist).reduce((s, x) => s + (x.konbini || 0) + (x.zakkyo || 0), 0), lm = L.landmarks || [], roemer = lm.includes('roemer'), dom = lm.includes('kaiserdom');
      return { pass: bkT >= 8 && tallBk > 3 * tallLow && gz >= 300 && gzTop.every(k => k === 'gruenderzeit') && fw >= 30 && coreFw < Math.max(1, bkN * 0.05) && jp === 0 && roemer && dom && !!L.river,
        title: 'フランクフルトらしさ：銀行街は超高層の集まり（8 以上、旧市街・アルト・ザクセンハウゼン・ノルトエントのどの建物の 3 倍より高い）、ノルトエントとザクセンハウゼンで一番多い型はグリュンダーツァイトの集合住宅（300 以上）、旧市街とアルト・ザクセンハウゼンに木骨組みの町家（30 以上、銀行街には境の混ざりだけ 5% 未満）、日本の雑居ビル・コンビニなし、レーマーと大聖堂あり、川（マイン川）あり（右側通行は S01）',
        data: { bankTowers: bkT, tallest: { banken: tallBk, low: tallLow }, gruenderzeit: gz, gruenderzeitTop: gzTop, fachwerk: fw, bankFachwerk: coreFw, bankBuildings: bkN, japaneseTypes: jp, roemer, kaiserdom: dom, river: L.river } }; } },
  par: { map: 'paris', name: 'パリ', layout: 'paris-L1.0', sites: PAR_SITES, types: ['haussmann', 'parisold'], tier3: 46, drive: 'right',
    shots: { defense: { tx: -780, tz: -160, span: 420 }, opera: { tx: -100, tz: -220, span: 420, yaw: 3.3, pitch: 0.35 }, eiffel: { tx: -560, tz: 330, span: 420 } },
    look: L => { const d = n => L.byDist[n] || {}, sum = (ns, k) => ns.reduce((s, n) => s + (d(n)[k] || 0), 0), top = ns => { const t = {}; for (const n of ns) for (const [k, v] of Object.entries(d(n))) t[k] = (t[k] || 0) + v; return Object.entries(t).sort((a, b) => b[1] - a[1]); };
      const DF = 'ラ・デファンス', CORE = ['オペラ・ルーヴル', 'マレ', 'カルチェ・ラタン・サン・ジェルマン'], HS = ['オペラ・ルーヴル', 'カルチェ・ラタン・サン・ジェルマン', '7 区（エッフェル塔・アンヴァリッド）', '北の住宅地（9 区・10 区・18 区）'], OLD = ['マレ', 'カルチェ・ラタン・サン・ジェルマン'];
      const dfT = (d(DF).tower || 0) + (d(DF).slimtower || 0) + (d(DF).curved || 0) + (d(DF).twin || 0), tallDf = L.tall[DF] || 0, tallCore = Math.max(...CORE.map(n => L.tall[n] || 0));
      const hs = sum(HS, 'haussmann'), hsTop = HS.map(n => (top([n])[0] || [])[0]), old = sum(OLD, 'parisold'), dfHs = sum([DF], 'haussmann'), dfN = Object.values(d(DF)).reduce((a, b) => a + b, 0);
      const jp = Object.values(L.byDist).reduce((s, x) => s + (x.konbini || 0) + (x.zakkyo || 0), 0), lm = L.landmarks || [], eiffel = lm.includes('eiffelTower'), nd = lm.includes('notreDame');
      return { pass: dfT >= 8 && tallDf > 3 * tallCore && hs >= 600 && hsTop.every(k => k === 'haussmann') && old >= 30 && dfHs < Math.max(1, dfN * 0.05) && jp === 0 && eiffel && nd && !!L.river,
        title: 'パリらしさ：ラ・デファンスは超高層の集まり（8 以上、オペラ・マレ・カルチェ・ラタンのどの建物の 3 倍より高い）、オペラ・カルチェ・ラタン・7 区・北の住宅地で一番多い型はオスマン様式の集合住宅（合わせて 600 以上）、マレとカルチェ・ラタンに古い町家（30 以上）、ラ・デファンスにオスマン様式は境の混ざりだけ（5% 未満）、日本の雑居ビル・コンビニなし、エッフェル塔とノートルダムあり、川（セーヌ川）あり（右側通行は S01）',
        data: { defenseTowers: dfT, tallest: { defense: tallDf, core: tallCore }, haussmann: hs, haussmannTop: hsTop, parisold: old, defenseHaussmann: dfHs, defenseBuildings: dfN, japaneseTypes: jp, eiffelTower: eiffel, notreDame: nd, river: L.river } }; } },
  sel: { map: 'seoul', name: 'ソウル', layout: 'seoul-L1.0', sites: SEL_SITES, types: ['hanok', 'kapt'], tier3: 46, drive: 'right',
    shots: { yeouido: { tx: -640, tz: 440, span: 420 }, bukchon: { tx: 80, tz: -680, span: 420, yaw: 3.3, pitch: 0.35 }, gangnam: { tx: 560, tz: 440, span: 420 } },
    look: L => { const d = n => L.byDist[n] || {}, sum = (ns, k) => ns.reduce((s, n) => s + (d(n)[k] || 0), 0), top = ns => { const t = {}; for (const n of ns) for (const [k, v] of Object.entries(d(n))) t[k] = (t[k] || 0) + v; return Object.entries(t).sort((a, b) => b[1] - a[1]); };
      const TW = ['汝矣島', '江南'], BK = '北村・城北', RES = ['麻浦・西大門', '江北の住宅地', '龍山・南山のふもと', '南の住宅地（銅雀・瑞草）'];
      const twT = TW.reduce((s, n) => s + (d(n).tower || 0) + (d(n).slimtower || 0) + (d(n).curved || 0) + (d(n).twin || 0), 0), tallTw = Math.max(...TW.map(n => L.tall[n] || 0)), tallBk = L.tall[BK] || 0;
      const hanok = sum([BK], 'hanok'), bkTop = (top([BK])[0] || [])[0], kapt = sum(RES, 'kapt'), twHanok = sum(TW, 'hanok'), twN = TW.reduce((s, n) => s + Object.values(d(n)).reduce((a, b) => a + b, 0), 0);
      const jp = Object.values(L.byDist).reduce((s, x) => s + (x.konbini || 0) + (x.zakkyo || 0), 0), lm = L.landmarks || [], namsan = lm.includes('namsanTower'), gate = lm.includes('gwanghwamun');
      return { pass: twT >= 15 && tallTw > 3 * tallBk && hanok >= 150 && bkTop === 'hanok' && kapt >= 100 && twHanok < Math.max(1, twN * 0.05) && jp === 0 && namsan && gate && !!L.river,
        title: 'ソウルらしさ：汝矣島と江南は超高層の集まり（合わせて 15 以上、北村のどの建物の 3 倍より高い）、北村で一番多い型は韓屋（150 以上）、麻浦・江北・龍山・南の住宅地に団地の高層アパート（100 以上）、汝矣島と江南に韓屋は境の混ざりだけ（5% 未満）、日本の雑居ビル・コンビニなし、Nソウルタワーと光化門あり、川（漢江）あり（右側通行は S01）',
        data: { towers: twT, tallest: { towers: tallTw, bukchon: tallBk }, hanok, bukchonTop: bkTop, kapt, towerHanok: twHanok, towerBuildings: twN, japaneseTypes: jp, namsanTower: namsan, gwanghwamun: gate, river: L.river } }; } },
  sfo: { map: 'sanfrancisco', name: 'サンフランシスコ', layout: 'sanfrancisco-L1.0', sites: SFO_SITES, types: ['sfvictorian', 'stucco'], tier3: 46, drive: 'right',
    shots: { fidi: { tx: 620, tz: -320, span: 420 }, westadd: { tx: -450, tz: -100, span: 420, yaw: 3.3, pitch: 0.35 }, mission: { tx: 50, tz: 420, span: 420 } },
    look: L => { const d = n => L.byDist[n] || {}, sum = (ns, k) => ns.reduce((s, n) => s + (d(n)[k] || 0), 0), top = ns => { const t = {}; for (const n of ns) for (const [k, v] of Object.entries(d(n))) t[k] = (t[k] || 0) + v; return Object.entries(t).sort((a, b) => b[1] - a[1]); };
      const FD = 'フィナンシャル・ディストリクト', WA = 'ウェスタン・アディション・ヘイト', CT = 'チャイナタウン', SM = 'サウス・オブ・マーケット', SU = '西の住宅地（サンセット・リッチモンド）';
      const fdT = (d(FD).tower || 0) + (d(FD).slimtower || 0) + (d(FD).curved || 0) + (d(FD).twin || 0), tallFd = L.tall[FD] || 0, tallWa = L.tall[WA] || 0;
      const vic = sum([WA], 'sfvictorian'), waTop = (top([WA])[0] || [])[0], tl = sum([CT], 'tonglau'), ctTop = (top([CT])[0] || [])[0], ci = sum([SM], 'castiron'), st = sum([SU], 'stucco'), suTop = (top([SU])[0] || [])[0];
      const fdRow = sum([FD], 'sfvictorian') + sum([FD], 'stucco'), fdN = Object.values(d(FD)).reduce((a, b) => a + b, 0);
      const jp = Object.values(L.byDist).reduce((s, x) => s + (x.konbini || 0) + (x.zakkyo || 0), 0), lm = L.landmarks || [], pyr = lm.includes('transamerica'), ferry = lm.includes('ferryBuilding');
      return { pass: fdT >= 10 && tallFd > 4 * tallWa && vic >= 300 && waTop === 'sfvictorian' && tl >= 40 && ctTop === 'tonglau' && ci >= 60 && st >= 150 && suTop === 'stucco' && fdRow < Math.max(1, fdN * 0.05) && jp === 0 && pyr && ferry,
        title: 'サンフランシスコらしさ：フィナンシャル・ディストリクトは超高層の集まり（10 以上、ウェスタン・アディションのどの建物の 4 倍より高い）、ウェスタン・アディションで一番多い型はヴィクトリアン様式の木造連棟住宅（300 以上）、チャイナタウンで一番多い型は店舗併用住宅（40 以上）、サウス・オブ・マーケットに倉庫を改装したロフト（60 以上）、西の住宅地で一番多い型は漆喰の連棟住宅（150 以上）、フィナンシャル・ディストリクトに連棟住宅は境の混ざりだけ（5% 未満）、日本の雑居ビル・コンビニなし、トランスアメリカ・ピラミッドとフェリー・ビルディングあり（川は計画の外：都心に川がないため。右側通行は S01）',
        data: { fidiTowers: fdT, tallest: { fidi: tallFd, westernAddition: tallWa }, victorian: vic, westernAdditionTop: waTop, tonglau: tl, chinatownTop: ctTop, castiron: ci, stucco: st, sunsetTop: suTop, fidiRowHouses: fdRow, fidiBuildings: fdN, japaneseTypes: jp, transamerica: pyr, ferryBuilding: ferry } }; } },
  dxb: { map: 'dubai', name: 'ドバイ', layout: 'dubai-L1.0', sites: DXB_SITES, types: ['windtower', 'gulfvilla'], tier3: 46, drive: 'right',
    shots: { szr: { tx: -300, tz: 60, span: 420 }, fahidi: { tx: -100, tz: -460, span: 420, yaw: 3.3, pitch: 0.35 }, downtown: { tx: 100, tz: 380, span: 420 } },
    look: L => { const d = n => L.byDist[n] || {}, sum = (ns, k) => ns.reduce((s, n) => s + (d(n)[k] || 0), 0), top = ns => { const t = {}; for (const n of ns) for (const [k, v] of Object.entries(d(n))) t[k] = (t[k] || 0) + v; return Object.entries(t).sort((a, b) => b[1] - a[1]); };
      const TW = ['シェイク・ザーイド・ロード', 'ダウンタウン・ドバイ', 'ビジネス・ベイ'], FA = 'アル・ファヒディ（バスタキヤ）', JU = 'ジュメイラ';
      const twT = TW.reduce((s, n) => s + (d(n).tower || 0) + (d(n).slimtower || 0) + (d(n).curved || 0) + (d(n).twin || 0), 0), tallTw = Math.max(...TW.map(n => L.tall[n] || 0)), tallFa = L.tall[FA] || 0;
      const wt = sum([FA], 'windtower'), faTop = (top([FA])[0] || [])[0], gv = sum([JU], 'gulfvilla'), juTop = (top([JU])[0] || [])[0], twLow = sum(TW, 'windtower') + sum(TW, 'gulfvilla'), twN = TW.reduce((s, n) => s + Object.values(d(n)).reduce((a, b) => a + b, 0), 0);
      const jp = Object.values(L.byDist).reduce((s, x) => s + (x.konbini || 0) + (x.zakkyo || 0), 0), lm = L.landmarks || [], burj = lm.includes('burjKhalifa'), emi = lm.includes('emiratesTowers');
      return { pass: twT >= 30 && tallTw > 4 * tallFa && wt >= 50 && faTop === 'windtower' && gv >= 150 && juTop === 'gulfvilla' && twLow < Math.max(1, twN * 0.05) && jp === 0 && burj && emi && !!L.river,
        title: 'ドバイらしさ：シェイク・ザーイド・ロード・ダウンタウン・ビジネス・ベイは超高層の集まり（合わせて 30 以上、アル・ファヒディのどの建物の 4 倍より高い）、アル・ファヒディで一番多い型は風の塔のある中庭の家（50 以上）、ジュメイラで一番多い型は塀に囲まれた戸建ての邸宅（150 以上）、超高層の地区に低い家は境の混ざりだけ（5% 未満）、日本の雑居ビル・コンビニなし、ブルジュ・ハリファとエミレーツ・タワーズあり、川（ドバイ・クリーク）あり（右側通行は S01）',
        data: { towers: twT, tallest: { towers: tallTw, fahidi: tallFa }, windtower: wt, fahidiTop: faTop, gulfvilla: gv, jumeirahTop: juTop, towerLowHouses: twLow, towerBuildings: twN, japaneseTypes: jp, burjKhalifa: burj, emiratesTowers: emi, river: L.river } }; } },
};
/* the cities this batch adds (batch-specific checks: S02's "earlier cities", the purchases of S04, S06, S09, S10) */
const BATCH = ['sfo', 'dxb'], NEW = Object.fromEntries(BATCH.map(c => [c, P7[c]])), NC = BATCH, PC = Object.keys(P7);
/* ---------- the map alone ---------- */
async function mapPage(browser, file, city) {
  const ctx = await browser.newContext({ viewport: { width: 800, height: 600 }, deviceScaleFactor: 1 }), p = await ctx.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message)); await p.goto('file://' + file + (city ? '?city=' + city : ''), { timeout: 180000 });
  await p.waitForFunction(() => window.__cityReady || document.querySelector('#fatal:not([hidden])'), null, { timeout: 240000 }); return { ctx, p, errs };
}
/* the generated world as data (records only; the generation time is left out) — the same reduction as qa6a / qa6b */
const worldOf = p => p.evaluate(() => { const g = window.__city.gen, r = x => typeof x === 'number' ? Math.round(x * 1000) / 1000 : x;
  const strip = o => { const q = {}; for (const k in o) { const v = o[k]; if (v == null || typeof v === 'function' || (typeof v === 'object' && !Array.isArray(v))) continue; if (Array.isArray(v)) { try { q[k] = JSON.stringify(v).slice(0, 200); } catch (e) { q[k] = 'circ' + v.length; } } else q[k] = r(v); } return q; };
  const out = {}; for (const k of ['buildings', 'landmarks', 'trees', 'cars', 'lamps', 'signals', 'lanes', 'busStops']) if (Array.isArray(g[k])) out[k] = g[k].map(strip);
  const st = Object.assign({}, g.stats); delete st.ms; out.stats = st;
  /* the city's look, as data: buildings by district and type, their heights, the river */
  const look = { byDist: {}, tall: {}, river: null }; for (const b of g.buildings || []) { const d = look.byDist[b.district] || (look.byDist[b.district] = {}); d[b.kind] = (d[b.kind] || 0) + 1;
    const h = b.h || 0; if (h > (look.tall[b.district] || 0)) look.tall[b.district] = Math.round(h); }
  const pf = typeof CE !== "undefined" && CE.PROFILES[CityMap.getCity().cityId], rv = pf && pf.river; if (rv) look.river = { pts: (rv.pts || []).length, w: rv.w };
  look.landmarks = (g.landmarks || []).filter(l => l.kind === 'landmark').map(l => l.id); /* the city's own landmarks (Osaka's castle, 7c) */
  return { world: out, look, check: window.__city.profileCheck, reserveErrors: g.reserveErrors, layout: CityMap.getCity().layoutVersion, cityId: CityMap.getCity().cityId, drive: g.drive, cands: CityMap.getDevCandidates() }; });
const digest = w => Object.fromEntries(Object.entries(w).map(([k, v]) => [k, H(JSON.stringify(v)) + (Array.isArray(v) ? ' n=' + v.length : '')]));

/* S14: a regional kit adds types under NEW names only (as qa6c Q14), and a district id is used by one city only: the map's district
   camera table (src/nav.js DCAM) is one table for every city. Static check over the sources. */
function kitNames() {
  const files = fs.readdirSync(path.join(ROOT, 'src')).filter(f => /^assets-.*\.js$/.test(f)), defs = {}, extras = {};
  for (const f of files) { const s = fs.readFileSync(path.join(ROOT, 'src', f), 'utf8');
    const names = new Set([...s.matchAll(/\bT\.([a-z0-9_]+)\s*=(?!=)/g)].map(m => m[1]));
    for (const n of names) (defs[n] = defs[n] || []).push(f);
    const te = s.match(/Object\.assign\(CE\.TYPE_EXTRA,\s*\{([\s\S]*?)\n\s*\}\);/); if (te) for (const m of te[1].matchAll(/^\s*([a-z0-9_]+):\s*\{/gm)) (extras[m[1]] = extras[m[1]] || []).push(f); }
  const dfiles = fs.readdirSync(path.join(ROOT, 'src')).filter(f => /^districts-.*\.js$/.test(f)), dist = {};
  for (const f of dfiles) for (const m of fs.readFileSync(path.join(ROOT, 'src', f), 'utf8').matchAll(/\{ id: '([a-z0-9-]+)'/g)) (dist[m[1]] = dist[m[1]] || []).push(f);
  const nav = fs.readFileSync(path.join(ROOT, 'src/nav.js'), 'utf8'), dcam = (nav.match(/const DCAM = \{([\s\S]*?)\};/) || [, ''])[1], camKeys = [...dcam.matchAll(/([a-z0-9]+): \[/g)].map(m => m[1]);
  return { files, twice: Object.entries(defs).filter(([, v]) => v.length > 1), extraTwice: Object.entries(extras).filter(([, v]) => v.length > 1), extraUndefined: Object.keys(extras).filter(n => !defs[n]), n: Object.keys(defs).length,
    districtTwice: Object.entries(dist).filter(([, v]) => v.length > 1), camTwice: camKeys.filter((k, i) => camKeys.indexOf(k) !== i), districts: Object.keys(dist).length, cams: camKeys.length };
}

async function mapTests(browser) {
  const rows = {}, looks = {}, fxRows = {};
  for (const c of PC) { const N = P7[c];
    const a = await mapPage(browser, MAP, N.map), wa = await worldOf(a.p); await a.ctx.close();
    const b = await mapPage(browser, MAP, N.map), wb = await worldOf(b.p); await b.ctx.close();
    const da = digest(wa.world), db = digest(wb.world), types = {}; for (const x of wa.world.buildings) types[x.kind] = (types[x.kind] || 0) + 1;
    extra[c + 'World'] = { digest: da, types, look: wa.look };
    rows[c] = { pass: wa.check.ok && wa.reserveErrors.length === 0 && wa.cityId === N.map && wa.layout === N.layout && wa.cands.filter(q => q.tier === 3).length === N.tier3 && stable(da) === stable(db) && !a.errs.length && !b.errs.length && N.types.every(t => types[t] > 0) && wa.drive === N.drive,
      check: wa.check.errors, warnings: wa.check.warnings, reserveErrors: wa.reserveErrors, tier3: wa.cands.filter(q => q.tier === 3).length, same: stable(da) === stable(db), buildings: wa.world.buildings.length, kit: Object.fromEntries(N.types.map(t => [t, types[t] || 0])), drive: wa.drive, errs: a.errs.concat(b.errs) };
    const fx = JSON.parse(fs.readFileSync(path.join(ROOT, 'fixtures/map/' + N.map + '-candidates.json'), 'utf8')), ids = fx.candidates.map(q => q.id);
    fxRows[c] = { pass: fx.layoutVersion === wa.layout && stable(fx.candidates) === stable(wa.cands) && new Set(ids).size === ids.length, layout: [fx.layoutVersion, wa.layout], count: [fx.candidates.length, wa.cands.length], byTier: [1, 2, 3].map(t => fx.candidates.filter(q => (q.tier || 1) === t).length) };
    looks[c] = N.look(wa.look); }
  ok('S01', 'Phase 7 の都市の地図（' + PC.map(c => P7[c].name).join('・') + '）：プロファイル検査・予備区画（tier 3）がすべて置ける・2 回の生成が同一（決定的）・その都市の素材が実際に建つ・通行の側', PC.every(c => rows[c].pass), rows);
  ok('S03', 'Phase 7 の都市の候補地の固定ファイル＝地図が出す候補（版・内容とも同一、ID 重複なし）', PC.every(c => fxRows[c].pass), fxRows);
  ok('S13', 'Phase 7 の都市らしさ（データで確認、正確な街区配置は主張しない：docs/PHASE7.md §2）：' + PC.map(c => looks[c].title).join(' ／ '), PC.every(c => looks[c].pass), Object.fromEntries(PC.map(c => [c, looks[c].data])));
  const kn = kitNames();
  ok('S14', '地域素材の型名は新しい名前だけ（共通・他都市の型を上書きしない、TYPE_EXTRA も重複なし・定義あり）、地区 ID は全都市で重複なし（地区のカメラの表も）', !kn.twice.length && !kn.extraTwice.length && !kn.extraUndefined.length && kn.n > 30 && !kn.districtTwice.length && !kn.camTwice.length, kn);
  /* S02: the earlier cities' generated worlds are the previous batch's, record for record (the new cities were added as data) */
  const OLD = CITIES.filter(([g]) => !NEW[g]).map(c => c[1]);
  if (!REF) T('S02', '既存の都市（' + OLD.length + '）の生成結果が前の段階と同一（全記録・候補）', '未検証', { why: 'REF_PREV_MAP not set' });
  else { const rr = {}, diffAll = [];
    for (const city of OLD) { const t = await mapPage(browser, MAP, city === 'tokyo' ? null : city), wt = await worldOf(t.p); await t.ctx.close(); const r = await mapPage(browser, REF, city === 'tokyo' ? null : city), wr = await worldOf(r.p); await r.ctx.close();
      const dt = digest(wt.world), dr = digest(wr.world), diff = Object.keys(dr).filter(k => dt[k] !== dr[k]);
      rr[city] = { diff, layout: [wt.layout, wr.layout], cands: [wt.cands.length, wr.cands.length], candsSame: stable(wt.cands) === stable(wr.cands), errs: t.errs.slice(0, 3), digest: dt };
      if (diff.length || wt.layout !== wr.layout || !rr[city].candsSame || t.errs.length || wt.cityId !== city) diffAll.push(city); }
    ok('S02', '既存の都市（' + OLD.length + '）の生成結果が前の段階と同一（全記録・候補）', !diffAll.length, { ref: path.basename(REF), refSha: sha(REF), cities: OLD, rows: rr, differ: diffAll }); }
}

/* ---------- S12: the new cities on the three screens (the same measurements and budgets as qa6a N12 / qa6b P12 / qa6c Q12) ----------
   SwiftShader (software GL in this container): triangles / draw calls / load seconds are this machine's numbers, NOT device FPS or device memory. */
const VPS = { iphone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }, ipad: { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }, desktop: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 } };
async function lookTests(browser) {
  const rows = {}, bad = [];
  for (const city of PC.map(c => P7[c].map)) for (const [vp, opt] of Object.entries(VPS)) {
    const ctx = await browser.newContext(opt), p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    const t0 = Date.now(); await p.goto('file://' + MAP + (city === 'tokyo' ? '' : '?city=' + city), { timeout: 180000 });
    await p.waitForFunction(() => window.__cityReady || document.querySelector('#fatal:not([hidden])'), null, { timeout: 240000 }); const loadMs = Date.now() - t0;
    const o = { loadMs, city: await p.evaluate(() => CityMap.getCity().cityId), fatal: await p.evaluate(() => !!document.querySelector('#fatal:not([hidden])')), perf: {} };
    for (const n of ['overview', 'mid', 'max']) { await p.evaluate(n => window.__city.view(n), n); await p.waitForTimeout(900);
      o.perf[n] = await p.evaluate(() => { const c = window.__city; c.render(); c.render(); const R = c.renderer.info.render; return { tris: R.triangles, calls: R.calls }; });
      if (vp !== 'desktop' || n !== 'overview') await p.screenshot({ path: path.join(OUT, `s12-${city}-${vp}-${n}.jpg`), type: 'jpeg', quality: 78 }); }
    const nc = PC.find(c => P7[c].map === city);
    if (vp === 'desktop') for (const [n, v] of Object.entries(P7[nc].shots)) {
      await p.evaluate(v => window.__city.set(v), v); await p.waitForTimeout(900); await p.evaluate(() => window.__city.render()); await p.screenshot({ path: path.join(OUT, `s13-${city}-${n}.jpg`), type: 'jpeg', quality: 80 }); }
    await p.evaluate(() => window.__city.view('overview')); await p.waitForTimeout(600);
    o.mem = await p.evaluate(() => { const i = window.__city.renderer.info; return { geometries: i.memory.geometries, textures: i.memory.textures, programs: (i.programs || []).length, heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null, dom: document.getElementsByTagName('*').length }; });
    if (opt.hasTouch) { /* drag / pinch / tap a building, with Pointer Events as qa4 IX-01 does */
      const cv = await p.evaluate(() => { const r = document.querySelector('canvas').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      const ptr = (type, id, x, y) => p.evaluate(([type, id, x, y]) => document.querySelector('canvas').dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, pointerType: 'touch', isPrimary: id === 1, bubbles: true, cancelable: true, buttons: type === 'pointerup' ? 0 : 1 })), [type, id, x, y]);
      const cam = () => p.evaluate(() => JSON.parse(JSON.stringify(CityMap.camera())));
      const c0 = await cam(); await ptr('pointerdown', 1, cv.x, cv.y); for (let i = 1; i <= 6; i++) await ptr('pointermove', 1, cv.x + i * 20, cv.y + i * 6); await ptr('pointerup', 1, cv.x + 120, cv.y + 36); await p.waitForTimeout(250); const c1 = await cam(); o.drag = c1.tx !== c0.tx || c1.tz !== c0.tz;
      await ptr('pointerdown', 1, cv.x - 40, cv.y); await ptr('pointerdown', 2, cv.x + 40, cv.y); for (let i = 1; i <= 5; i++) { await ptr('pointermove', 1, cv.x - 40 - i * 15, cv.y); await ptr('pointermove', 2, cv.x + 40 + i * 15, cv.y); } await ptr('pointerup', 1, cv.x - 115, cv.y); await ptr('pointerup', 2, cv.x + 115, cv.y); await p.waitForTimeout(250); const c2 = await cam(); o.pinch = c2.span < c1.span;
      await p.evaluate(() => window.__city.view('mid')); await p.waitForTimeout(900);
      const hit = await p.evaluate(() => { const c = window.__city; c.render(); const W = innerWidth, Hh = innerHeight; for (let gy = 0.35; gy <= 0.65; gy += 0.05) for (let gx = 0.3; gx <= 0.7; gx += 0.05) { const x = Math.round(W * gx), y = Math.round(Hh * gy), el = document.elementFromPoint(x, y); if (!el || el.tagName !== 'CANVAS') continue; const id = c.pickAt(x, y); if (id) return { x, y, id }; } return null; });
      if (hit) { await p.touchscreen.tap(hit.x, hit.y); await p.waitForTimeout(700); }
      o.tap = hit && await p.evaluate(id => { const s = CityMap.selected; return { want: id, got: s && (s.id || s.parcelId || s.facilityId) || null, open: !!s, panel: !!document.querySelector('#panel:not([hidden])') }; }, hit.id);
      await p.screenshot({ path: path.join(OUT, `s12-${city}-${vp}-tap.jpg`), type: 'jpeg', quality: 78 });
      await p.keyboard.press('Escape'); await p.waitForTimeout(300); o.closed = await p.evaluate(() => !CityMap.selected); }
    const lodTarget = await p.evaluate(() => window.__city.LM.target);
    o.errs = errs.slice(0, 3); await ctx.close(); rows[city + '/' + vp] = o;
    o.lodCeiling = lodTarget + 8000;
    const budget = n => n === 'max' ? 500000 : opt.hasTouch ? o.lodCeiling : 300000, over = Object.entries(o.perf).filter(([n, r]) => r.tris > budget(n) || r.calls > 225).map(([n, r]) => n + ':' + r.tris + '/' + r.calls);
    const fail = [o.fatal && 'fatal', o.city !== city && 'city', over.length && 'budget ' + over, errs.length && 'errors', opt.hasTouch && !o.drag && 'drag', opt.hasTouch && !o.pinch && 'pinch', opt.hasTouch && !(o.tap && o.tap.open) && 'tap', opt.hasTouch && !o.closed && 'close'].filter(Boolean);
    if (fail.length) bad.push(city + '/' + vp + ': ' + fail.join(', ')); }
  ok('S12', 'Phase 7 の都市（' + PC.map(c => P7[c].name).join('・') + '）の比較（iPhone 390×844・iPad 820×1180・デスクトップ）：ロード・全景/中距離/最接近の三角形と描画呼び出し（デスクトップは E09 と同じ 30 万・50 万、タッチの画面は地図自身の LOD の上限〔LM.target＋8,000〕・最接近 50 万、描画呼び出し 225 以内）・メモリ・タッチのドラッグ／ピンチ／建物のタップで選択／閉じる、ページのエラー 0。数値は SwiftShader（実機の FPS・メモリではない）',
    !bad.length, { bad, rows, shots: 's12-{city}-{iphone,ipad,desktop}-{overview,mid,max,tap}.jpg, s13-{city}-{view}.jpg', note: 'SwiftShader software rendering in a container; not device numbers' });
}

/* ---------- the game copy ---------- */
const ui = (p, o) => p.evaluate(o => window.__qa.ui(o), o);
const setCity = (p, c) => p.evaluate(c => { const d = document.querySelector('#devCity'); if (!d) return { ok: false, error: 'no #devCity' }; d.value = c; d.dispatchEvent(new Event('input', { bubbles: true })); d.dispatchEvent(new Event('change', { bubbles: true })); window.__qa.cm(); return { ok: window.__atlas.ui.devCity === c, harness: true }; }, c);
const KIND = { com: 'office', res: 'resi', ind: 'logi' };
const buyIn = async (p, city, site) => { const c = await setCity(p, city); if (!c.ok) return c; return ui(p, { op: 'buy', site }); };
async function steps(p, n) { for (let i = 0; i < n; i++) { const r = await ui(p, { op: 'step' }); if (!r.ok) return r; } return { ok: true }; }
const views = p => p.evaluate(GC => { const s = v => v.ok ? { placed: v.out.alloc.placements.map(q => [q.key, q.cand, q.state]).sort(), held: v.out.alloc.held.map(h => [h.key, h.state]).sort(), unplaced: v.out.alloc.unplaced.map(u => [u.key, u.reason]).sort() } : { error: v.error };
  const o = { tyo0: s(window.__atlasMap.view('qa7')) }; for (const c of GC) o[c] = s(window.__atlasMap.view('qa7', c)); return o; }, GC);
const stored = p => p.evaluate(() => JSON.parse(localStorage.getItem(window.__atlas.SAVE_KEY)));
async function reload(p) { await p.reload({ timeout: 180000 }); await p.waitForFunction(() => window.__atlasBridge && window.__atlas && window.__atlas.S, null, { timeout: 180000 }); await p.evaluate(PAGE_LIB);
  await p.evaluate(() => { const b = document.querySelector('[data-act="continue"]'); if (b) b.click(); window.__qa.cm(); window.__qa.both({ op: 'tab', v: 'pres', hq: 'inv' }); }); }
/* the scenario of S04-S07: two sites in each new city and one in every other map city, bought with the game's buttons, a few weeks,
   then a start in every map city but Tokyo (Tokyo keeps a bought plot, as in qa6c) */
const OTHERS = GC.filter(c => !NEW[c]), STARTS = NC.concat(OTHERS.filter(c => c !== 'tyo'));
async function scenario(p) {
  await p.evaluate(() => window.__qa.setup(24680, 6000)); const log = [];
  for (const c of NC) for (const sid of NEW[c].sites) log.push([sid, await buyIn(p, c, sid)]);
  for (const c of OTHERS.filter(c => c !== 'tyo').concat(['tyo'])) log.push([c + '0', await buyIn(p, c, 'L' + c + '0')]);
  log.push(['weeks', await steps(p, 3)]);
  for (const c of STARTS) { const dev = await p.evaluate(c => (window.__atlas.S.devp || []).filter(d => d.site.city === c && d.st === 'land').map(d => [d.id, d.site.zone])[0], c);
    if (dev) { await setCity(p, c); log.push(['start-' + c, await ui(p, { op: 'start', id: dev[0], plan: { kind: KIND[dev[1]], grade: 'std', f: 0.9, how: 'hold' } })]); } }
  log.push(['weeks2', await steps(p, 4)]); return { log };
}

async function gameTests(browser) {
  const g = await openGame(browser), p = g.p; const sc = await scenario(p);
  const econ = await p.evaluate(() => ({ devp: window.__atlas.S.devp.map(d => [d.id, d.site.id, d.site.city, d.st]), hash: window.__qa.hash() }));
  const v = await views(p), ver = await p.evaluate(() => [window.__atlasMap.verify(), window.__atlasMap.verify(true)]), st0 = await p.evaluate(() => window.__atlasMap.status());
  const keysOf = c => econ.devp.filter(d => d[2] === c).map(d => 'site:' + d[1]);
  /* a candidate id names its parcels: 'tokyo.x.p1', or 'chain:a+b+c' / 'set:a+b' for joined parcels — every parcel must be the city's own */
  const inCity = (cand, c) => cand.replace(/^[a-z]+:/, '').split('+').every(x => x.startsWith(MAPID[c] + '.'));
  /* every city's sites sit on its own parcels; the other map cities' tables list them as 'other-map-city' */
  const own = GC.every(c => keysOf(c).every(k => v[c].placed.some(q => q[0] === k && inCity(q[1], c)))) && GC.every(c => v[c].placed.every(q => inCity(q[1], c)));
  const others = GC.every(c => GC.filter(o => o !== c).every(o => keysOf(o).every(k => v[c].unplaced.some(u => u[0] === k && u[1] === 'other-map-city'))));
  const ids = GC.every(c => R.GAME_TO_MAP[c] === MAPID[c] && R.MAP_TO_GAME[MAPID[c]] === c) && Object.keys(st0.cities || {}).sort().join() === GC.filter(c => c !== 'tyo').sort().join(); /* status().cities lists the cities besides Tokyo (the primary city) */
  ok('S04', GC.length + ' 都市の割り当て：各都市の用地はその都市の区画に、ほかの都市の表では「別の地図都市」。増分＝全再計算（全都市、表あり）。都市 ID の表は明示（' + GC.join('/') + '）',
    sc.log.every(([, r]) => r.ok) && NC.every(c => keysOf(c).length >= 2) && OTHERS.every(c => keysOf(c).length >= 1) && own && others && ids && stable(v.tyo0) === stable(v.tyo) && ver[0].ok && ver[0].same && ver[0].allSame && !g.errs.length,
    { log: sc.log.map(([k, r]) => [k, r.ok, r.error || null]), devp: econ.devp, newPlaced: Object.fromEntries(NC.map(c => [c, v[c].placed])), own, others, ids, cities: Object.keys(st0.cities || {}), verify: ver, errs: g.errs.slice(0, 5), note: 'verify(true)（表なしの再計算）は E04 と同じく記録のみ' });
  /* S05: save and load (every city's table) */
  await p.evaluate(() => window.__atlas.save()); const s1 = await stored(p), t1 = await p.evaluate(GC => GC.map(c => window.__atlasMap.table(c)), GC);
  await reload(p); const st2 = await p.evaluate(() => window.__atlasMap.status()), t2 = await p.evaluate(GC => GC.map(c => window.__atlasMap.table(c)), GC), v2 = await views(p);
  const strip = t => t && Object.assign({}, t, { history: undefined });
  ok('S05', 'セーブ／読み込み：S.map に全都市（' + GC.length + '）の表、読み込み後は全都市とも復元（表・配置が同一）、新しい都市の版が記録される', s1.map && GC.every(c => s1.map.alloc[c]) && NC.every(c => s1.map.cities[c] && s1.map.cities[c].layoutVersion === NEW[c].layout) && st2.mode === 'restored' && GC.filter(c => c !== 'tyo').every(c => st2.cities[c] && st2.cities[c].mode === 'restored')
    && GC.every((c, i) => stable(strip(t1[i])) === stable(strip(t2[i])) && stable(v[c]) === stable(v2[c])),
    { cities: s1.map && s1.map.cities, mode: st2.mode, modes: Object.fromEntries(GC.map(c => [c, st2.cities[c] && st2.cities[c].mode])), bytes: JSON.stringify(s1.map).length, newEntries: Object.fromEntries(NC.map(c => [c, Object.keys((s1.map.alloc[c] || {}).entries || {}).length])) });
  /* S06: a save of the previous batch (S.map without the new cities): each new city is rebuilt from the economy; the other tables are untouched */
  await p.evaluate(NC => { const k = window.__atlas.SAVE_KEY, o = JSON.parse(localStorage.getItem(k)); for (const c of NC) { delete o.map.alloc[c]; delete o.map.cities[c]; } localStorage.setItem(k, JSON.stringify(o)); }, NC);
  await reload(p); const st3 = await p.evaluate(() => window.__atlasMap.status()), v3 = await views(p), t3 = await p.evaluate(GC => GC.map(c => window.__atlasMap.table(c)), GC);
  await p.evaluate(() => window.__atlas.save()); const s3 = await stored(p);
  ok('S06', '前の段階のセーブ（新しい都市の表なし）：新しい都市は経済から作り直し（配置は同一）、ほかの都市の表は変わらない、次のセーブで新しい都市の表が書かれる', st3.mode === 'restored' && NC.every(c => st3.cities[c].mode === 'rebuilt-city' && stable(v3[c].placed) === stable(v[c].placed) && stable(v3[c].unplaced) === stable(v[c].unplaced) && !!(s3.map.alloc[c] && s3.map.cities[c]))
    && OTHERS.filter(c => c !== 'tyo').every(c => st3.cities[c].mode === 'restored') && GC.every((c, i) => NEW[c] || stable(strip(t3[i])) === stable(strip(t1[i]))),
    { mode: st3.mode, modes: Object.fromEntries(GC.map(c => [c, st3.cities[c] && st3.cities[c].mode])), placed: Object.fromEntries(NC.map(c => [c, v3[c].placed])), savedAgain: NC.every(c => !!s3.map.alloc[c]) });
  /* S09: a broken table of the (first) new city: the map data is quarantined (named by city), the economy loads, nothing is overwritten */
  const bc = NC[0], bad = await p.evaluate(bc => { const k = window.__atlas.SAVE_KEY, o = JSON.parse(localStorage.getItem(k)), e = o.map.alloc[bc].entries, ks = Object.keys(e).filter(x => e[x].state !== 'release' && e[x].state !== 'merged');
    if (ks.length < 2) return { error: 'not enough entries' }; e[ks[1]].parcels = e[ks[0]].parcels.slice(); const why = window.__atlasMap.validate(o.map); localStorage.setItem(k, JSON.stringify(o)); return { why, week: o.week, raw: JSON.stringify(o.map) }; }, bc);
  await reload(p); const st4 = await p.evaluate(() => window.__atlasMap.status()), wk = await p.evaluate(() => window.__atlas.S.week);
  await p.evaluate(() => window.__atlas.save()); const s4 = await stored(p);
  ok('S09', NEW[bc].name + 'の表が壊れたセーブ：検査が都市名つきで拒否（' + bc + ':…）、地図データは隔離・上書きしない、経済は読み込み済み', new RegExp('^' + bc + ':duplicate-parcel:').test(bad.why || '') && st4.mode === 'quarantined' && wk === bad.week && JSON.stringify(s4.map) === bad.raw,
    { why: bad.why, mode: st4.mode, reason: st4.reason, week: wk, kept: JSON.stringify(s4.map) === bad.raw });
  extra.s04 = { econHash: econ.hash };
  await g.ctx.close();
  /* S07: the economy is the original's: the same scenario on the attached rev85 (no map, no patch) gives the same economy (funds and accounting included in the hash) */
  if (!REV85) T('S07', '経済は原本 rev85 と同一（全都市の用地取得と着工を含む同じ操作）', '未検証', { why: 'REV85 not set' });
  else { const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }), q = await ctx.newPage(), errs = []; q.on('pageerror', e => errs.push(e.message));
    await q.goto('file://' + REV85, { timeout: 180000 }); await q.waitForFunction(() => window.__atlas && window.__atlas.S, null, { timeout: 180000 }); await q.evaluate(PAGE_LIB);
    const so = await scenario(q), ho = await q.evaluate(() => window.__qa.hash()), cash = await q.evaluate(() => [window.__atlas.S.player.cash, (window.__atlas.S.ledger || []).length]); await ctx.close();
    ok('S07', '経済は原本 rev85 と同一（全都市の用地取得と着工を含む同じ操作）', ho === econ.hash && so.log.every(([, r]) => r.ok) && !errs.length, { original: ho, copy: econ.hash, originalCash: cash, errs: errs.slice(0, 3) }); }
}

/* ---------- S08: long runs in every map city (Tokyo's E04 design: 5 seeds x 52/156/520 weeks) ----------
   The developer of qa6a N08 (the game's own buttons: every 4 weeks buy the cheapest site it can afford, start every surveyed plot; sell at completion on
   most weeks, hold on every 8th), done in EVERY map city: the dev screen's city selector (#devCity, a UI field outside the economy hash) is switched
   to the city first, as a player does. The same steps on the previous batch's bridge copy (N08_BEFORE, without the new cities' maps) must give the same economy at every checkpoint. */
const DEV3 = `(n, GC) => { const A = window.__atlas, Q = window.__qa, out = { saveMs: [], buys: {}, starts: {} }; for (const c of GC) { out.buys[c] = 0; out.starts[c] = 0; }
  const city = c => { const d = document.querySelector('#devCity'); if (!d) return false; d.value = c; d.dispatchEvent(new Event('input', { bubbles: true })); d.dispatchEvent(new Event('change', { bubbles: true })); Q.cm(); return A.ui.devCity === c; };
  for (let i = 0; i < n; i++) { const S = A.S;
    if (S.week % 4 === 0) for (const c of GC) { if (!city(c)) return { error: 'no #devCity' };
      const free = S.sites.filter(s => s.city === c).sort((a, b) => A.sitePrice(a) - A.sitePrice(b))[0];
      if (free && A.sitePrice(free) * 1.3 < S.player.cash && Q.ui({ op: 'buy', site: free.id, dd: true }).ok) out.buys[c]++;
      for (const d of S.devp.filter(d => d.own === 'P' && d.st === 'land' && d.site.city === c)) { const kind = d.site.zone === 'com' ? 'office' : d.site.zone === 'ind' ? 'logi' : 'resi'; if (Q.ui({ op: 'start', id: d.id, plan: { kind, grade: 'std', f: 0.9, how: S.week % 8 ? 'sell' : 'hold' } }).ok) out.starts[c]++; } }
    const x = Q.ui({ op: 'step' }); if (!x.ok) return { error: 'week ' + S.week + ': ' + x.error };
    const t = performance.now(); A.save(); out.saveMs.push(performance.now() - t); }
  return out; }`;
const CHECK3 = `(CITIES) => { const A = window.__atlas, M = window.__atlasMap, Q = window.__qa; if (!M) return { week: A.S.week, error: 'no __atlasMap' };
  const zoneOf = e => e.site ? e.site.zone : ({ office: 'com', retail: 'com', hotel: 'com', resi: 'res', condo: 'res', logi: 'ind', factory: 'ind' })[e.building && e.building.kind] || '?';
  const text = localStorage.getItem(A.SAVE_KEY), o = JSON.parse(text), out = { week: A.S.week, econHash: Q.hash(), saveBytes: text.length, mapBytes: o.map ? JSON.stringify(o.map).length : 0, mapMode: o.map && o.map.evicted ? 'evicted' : 'full', city: {} };
  for (const [c, mc] of CITIES) { const v = M.view('qa7-long', c); if (!v.ok) return { error: c + ':' + v.error };
    const a = v.out.alloc, ents = v.out.model.entities.filter(e => e.city === c), placed = new Map(a.placements.map(q => [q.key, q])), z = {};
    for (const e of ents) { const k = e.siteKey || e.key, zz = zoneOf(e), r = z[zz] || (z[zz] = { n: 0, placed: 0 }); r.n++; if (placed.has(k)) r.placed++; }
    const used = new Map(), dup = []; for (const q of a.placements) for (const x of q.parcels.concat(...(q.group || []).map(g => g.parcels))) { if (used.has(x)) dup.push(x); used.set(x, q.key); }
    const T = a.table, present = new Set(a.placements.map(q => q.key).concat(a.unplaced.map(u => u.key))), leak = Object.entries(T.entries).filter(([k, e]) => !present.has(k) && (e.state === 'reserve' || e.state === 'occupy') && !e.conflict).map(([k]) => k);
    const tiers = {}; for (const q of a.placements) { const t = (T.entries[q.key] || {}).tier || 1; tiers[t] = (tiers[t] || 0) + 1; }
    const pre = mc + '.', wrong = a.placements.filter(q => q.parcels.concat(...(q.group || []).map(g => g.parcels)).some(x => !x.startsWith(pre))).map(q => q.key);
    out.city[c] = { n: ents.length, placed: a.placements.filter(q => ents.some(e => (e.siteKey || e.key) === q.key)).length, byZone: z, tiers, duplicates: dup.length, leak, wrongCity: wrong,
      unplaced: a.unplaced.filter(u => u.reason !== 'city-not-built' && u.reason !== 'other-map-city').map(u => ({ key: u.key, reason: u.reason, zone: u.entity && u.entity.zone, area: u.entity && Math.round(u.entity.area || 0) })),
      historyLen: o.map && o.map.alloc && o.map.alloc[c] ? (o.map.alloc[c].history || []).length : null }; }
  const ver = M.verify(), verS = M.verify(true), s = M.info().stats, st = M.status();
  Object.assign(out, { allSame: ver.allSame, allSameScratch: verS.allSame, mapErrors: s.errors.length, mode: st.mode, modes: Object.fromEntries(CITIES.map(([c]) => [c, (st.cities || {})[c] && st.cities[c].mode])) });
  return out; }`;
async function longOne(browser, game, seed, W, CHK, econOnly) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 }), p = await ctx.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('console:' + m.text()); });
  await p.goto('file://' + game, { timeout: 180000 }); await p.waitForFunction(() => window.__atlas && window.__atlas.S, null, { timeout: 180000 }); await p.evaluate(PAGE_LIB); await p.evaluate(s => window.__qa.setup(s, 3000), seed);
  const rows = [], saveMs = [], ops = { buys: {}, starts: {} }, t0 = Date.now(); for (const c of GC) { ops.buys[c] = 0; ops.starts[c] = 0; }
  for (let w = 0; w < W;) { const n = Math.min(26, W - w); const r = await p.evaluate(`(${DEV3})(${n}, ${JSON.stringify(GC)})`); if (r.error) { rows.push({ week: w, error: r.error }); break; }
    saveMs.push(...r.saveMs); for (const c of GC) { ops.buys[c] += r.buys[c]; ops.starts[c] += r.starts[c]; } w += n;
    if (CHK.includes(w)) rows.push(econOnly ? await p.evaluate(() => ({ week: window.__atlas.S.week, econHash: window.__qa.hash() })) : await p.evaluate(`(${CHECK3})(${JSON.stringify(CITIES)})`)); }
  const z = saveMs.slice().sort((a, b) => a - b), pc = q => z.length ? +z[Math.min(z.length - 1, Math.floor(z.length * q))].toFixed(2) : null;
  await ctx.close(); return { seed, weeks: W, gameSha: sha(game), rows, ops, saveMs: { p50: pc(0.5), p95: pc(0.95) }, sec: Math.round((Date.now() - t0) / 1000), jsErrors: errs.slice(0, 5) };
}
async function longTest(browser) {
  const PAR = require('./qa-par.js'), W = +(process.env.N08_WEEKS || 520), SEEDS = (process.env.N08_SEEDS || '777,2468,9001,12345,31337').split(',').map(Number), CHK = [52, 156, 520].filter(w => w < W).concat([W]);
  const BEFORE = process.env.N08_BEFORE ? path.resolve(process.env.N08_BEFORE) : null, jobs = [];
  for (const seed of SEEDS) { jobs.push({ k: 'after', seed }); if (BEFORE) jobs.push({ k: 'before', seed }); }
  const res = { after: {}, before: {} };
  await PAR.each(jobs, async (j, i, br) => { const game = j.k === 'after' ? GAME : BEFORE; res[j.k][j.seed] = await longOne(br, game, j.seed, W, CHK, j.k === 'before');
    console.log('S08', j.k, j.seed, JSON.stringify(res[j.k][j.seed].rows.map(r => r.city ? [r.week].concat(GC.map(c => r.city[c].placed + '/' + r.city[c].n)) : [r.week, r.error || r.econHash])), res[j.k][j.seed].sec + 's'); }, browser, () => chromium.launch(LAUNCH), { weight: j => j.k === 'after' ? 1 : 0 });
  const rows = SEEDS.flatMap(sd => (res.after[sd] || { rows: [{ error: 'not run' }] }).rows), rate = c => c.n ? c.placed / c.n : 1;
  /* the same contract as Tokyo's E04 and qa6a N08: the incremental table == a full recomputation from a copy of the table (verify(), all cities);
     a recomputation from NO table (verify(true)) is recorded, not judged */
  const bad = rows.filter(r => r.error || !r.city || r.mapErrors || !r.allSame || GC.some(c => r.city[c].duplicates || r.city[c].leak.length || r.city[c].wrongCity.length || (r.city[c].historyLen || 0) > 1000));
  const full = SEEDS.every(sd => res.after[sd] && res.after[sd].rows.filter(r => !r.error).map(r => r.week).join() === CHK.join());
  const act = SEEDS.every(sd => res.after[sd] && GC.every(c => res.after[sd].ops.buys[c] > 0 && res.after[sd].ops.starts[c] > 0));
  const econSame = !BEFORE ? 'not run' : SEEDS.every(sd => res.before[sd] && res.before[sd].rows.length === res.after[sd].rows.length && res.before[sd].rows.every((r, i) => r.econHash === res.after[sd].rows[i].econHash));
  const worst = c => Math.min(...rows.filter(r => r.city).map(r => rate(r.city[c])));
  const maxSave = Math.max(0, ...rows.filter(r => r.city).map(r => r.saveBytes)), evicted = rows.filter(r => r.city && r.mapMode !== 'full').length;
  ok('S08', `長期（${SEEDS.length} seed × ${CHK.join('/')} 週、E04 と同じ操作を全 ${GC.length} 都市で）：各都市の地図対応の現存案件の配置率 90% 以上（全 seed・全時点）。区画の二重使用・予約リーク・別都市の区画・地図のエラー 0、増分＝表の写しからの全再計算（全都市）、履歴 1,000 件以内、セーブは地図ごと保存（退避なし）、経済は前の段階の隔離コピーと同一`,
    !bad.length && full && act && evicted === 0 && rows.every(r => r.city && GC.every(c => rate(r.city[c]) >= 0.9)) && (econSame === 'not run' || econSame === true) && SEEDS.every(sd => res.after[sd] && !res.after[sd].jsErrors.length),
    { worst: Object.fromEntries(GC.map(c => [c, +worst(c).toFixed(3)])), econSameAsBefore: econSame, bad: bad.length, maxSaveBytes: maxSave, evicted, scratchSame: rows.filter(r => r.city).map(r => r.allSameScratch).reduce((a, x) => (a[x] = (a[x] || 0) + 1, a), {}),
      badRows: bad.slice(0, 10).map(r => r.error ? { error: r.error } : { week: r.week, allSame: r.allSame, mapErrors: r.mapErrors, mode: r.mode, modes: r.modes, why: Object.fromEntries(GC.map(c => [c, { duplicates: r.city[c].duplicates, leak: r.city[c].leak.slice(0, 5), wrongCity: r.city[c].wrongCity.slice(0, 5), hist: r.city[c].historyLen }])) }),
      perSeed: Object.fromEntries(SEEDS.map(sd => [sd, res.after[sd] && { ops: res.after[sd].ops, sec: res.after[sd].sec, saveMs: res.after[sd].saveMs, jsErrors: res.after[sd].jsErrors,
        rows: res.after[sd].rows.map(r => r.city ? Object.assign({ week: r.week, saveBytes: r.saveBytes, mapBytes: r.mapBytes, mapMode: r.mapMode }, Object.fromEntries(GC.map(c => [c, { n: r.city[c].n, placed: r.city[c].placed, byZone: r.city[c].byZone, tiers: r.city[c].tiers, unplaced: r.city[c].unplaced, hist: r.city[c].historyLen }]))) : r) }])),
      before: BEFORE ? Object.fromEntries(SEEDS.map(sd => [sd, res.before[sd] && res.before[sd].rows.map(r => [r.week, r.econHash])])) : null });
}

/* ---------- S10 / S11: switching between every map city; the hidden cities keep in sync ---------- */
const frameCity = (p, id) => p.waitForFunction(id => { const fr = document.getElementById('b5frame'); try { return fr && fr.contentWindow.__b5Ready && fr.contentWindow.CityMap.getCity().cityId === id; } catch (e) { return false; } }, id, { timeout: 240000 });
async function enterVia(p, f, gc, mc) { await f.click('.city'); await f.waitForSelector(`#worldmap [data-city="${gc}"]`, { state: 'visible', timeout: 30000 }); await f.click(`#worldmap [data-city="${gc}"] circle`); await frameCity(p, mc); return (await p.$('#b5frame')).contentFrame(); }
async function uiTests(browser) {
  const X = NC[0], XM = NEW[X].map, g = await openGame(browser), p = g.p; await p.evaluate(() => window.__qa.setup(24680, 6000)); await buyIn(p, X, 'L' + X + '0'); await steps(p, 1); await p.evaluate(() => window.__qa.cm());
  const { f } = await openMap(p); const c0 = await f.evaluate(() => CityMap.getCity().cityId);
  await f.click('.city'); await f.waitForSelector(`#worldmap [data-city="${X}"]`, { state: 'visible', timeout: 30000 });
  const pins = await f.evaluate(() => [...document.querySelectorAll('#worldmap .pin.on')].map(e => e.dataset.city).sort()); await p.screenshot({ path: path.join(OUT, 's10-world.png') });
  await f.click(`#worldmap [data-city="${X}"] circle`); await frameCity(p, XM);
  const fx = await (await p.$('#b5frame')).contentFrame(); await p.waitForTimeout(1200); await p.screenshot({ path: path.join(OUT, 's10-' + XM + '.png') });
  const x0 = await fx.evaluate(async () => ({ city: CityMap.getCity().cityId, ready: await window.__b5Ready, title: window.frameElement && window.frameElement.title })), coX = await p.evaluate(X => window.__atlasMap.view('qa7', X).out.alloc.placements.length, X);
  /* hidden-city sync: while the new city is on screen, buy in every other map city with the game's buttons and play a week; then enter each:
     its map shows the coordinator's placements, the new site included (the hidden cities' tables kept up to date) */
  const stateOf = (c, k) => p.evaluate(([c, k]) => { const q = window.__atlasMap.view('qa7', c).out.alloc.placements.find(x => x.key === k); return q ? q.state : null; }, [c, k]);
  const HID = GC.filter(c => c !== X), before = {}, bought = {}, after = {}, co = {}, seen = {};
  for (const c of HID) before[c] = await stateOf(c, 'site:L' + c + '0'); /* an unbought site can already hold a reservation; buying it makes it 'occupy' */
  for (const c of HID) bought[c] = (await buyIn(p, c, 'L' + c + '0')).ok;
  await steps(p, 1); await p.evaluate(() => window.__qa.cm());
  for (const c of HID) { after[c] = await stateOf(c, 'site:L' + c + '0'); co[c] = await p.evaluate(c => { const v = window.__atlasMap.view('qa7', c).out.alloc; return { n: v.placements.length, keys: v.placements.map(q => q.key) }; }, c); }
  const verMid = await p.evaluate(() => window.__atlasMap.verify());
  let fr = fx; for (const c of HID.filter(c => c !== 'tyo')) { fr = await enterVia(p, fr, c, MAPID[c]); await p.waitForTimeout(800);
    seen[c] = await fr.evaluate(async k => { const r = await window.__b5Ready, q = window.__b5.view.alloc.placements.find(x => x.key === k); return { city: CityMap.getCity().cityId, ready: r, site: q ? q.state : null }; }, 'site:L' + c + '0'); }
  await p.screenshot({ path: path.join(OUT, 's10-last.png') });
  fr = await enterVia(p, fr, X, XM); const x2 = await fr.evaluate(async k => { const r = await window.__b5Ready, q = window.__b5.view.alloc.placements.find(x => x.key === k); return { city: CityMap.getCity().cityId, ready: r, site: q ? q.state : null }; }, 'site:L' + X + '0'), coX2 = await p.evaluate(X => window.__atlasMap.view('qa7', X).out.alloc.placements.length, X);
  const ft = await enterVia(p, fr, 'tyo', 'tokyo'); const ty = await ft.evaluate(async () => ({ city: CityMap.getCity().cityId, ready: await window.__b5Ready })), coT = await p.evaluate(() => window.__atlasMap.view('qa7', 'tyo').out.alloc.placements.length);
  const back = await p.evaluate(() => ({ city: window.__b5map.city, frames: document.querySelectorAll('#b5frame').length }));
  const hidOk = HID.every(c => bought[c] && after[c] === 'occupy' && co[c].keys.includes('site:L' + c + '0')) && HID.filter(c => c !== 'tyo').every(c => seen[c] && seen[c].city === MAPID[c] && seen[c].ready.ok && seen[c].ready.placed === co[c].n && seen[c].site === 'occupy');
  ok('S10', '地図の都市切替（全 ' + GC.length + ' 都市）：世界地図の入れる都市は地図のある都市ちょうど（' + GC.join('/') + '）、東京→' + NEW[X].name + '→ほかの全都市→' + NEW[X].name + '→東京（iframe は常に 1 つ）。' + NEW[X].name + 'を表示中にほかの全都市で取得して週を進めると、表示していない都市の表も更新され、各都市に入ると新しい用地を含む本編の割り当てが出る',
    c0 === 'tokyo' && stable(pins) === stable(GC.slice().sort()) && x0.city === XM && x0.ready.ok && x0.ready.placed === coX && new RegExp(NEW[X].name).test(x0.title || '') && hidOk && verMid.ok && verMid.allSame
      && x2.city === XM && x2.ready.ok && x2.ready.placed === coX2 && x2.site === 'occupy' && ty.city === 'tokyo' && ty.ready.ok && ty.ready.placed === coT && back.city === 'tyo' && back.frames === 1 && !g.errs.length,
    { start: c0, pins, first: { city: x0.city, placed: x0.ready.placed, coordinator: coX, title: x0.title }, hidden: { before, bought, after, verify: verMid }, seen, again: { placed: x2.ready.placed, coordinator: coX2, site: x2.site }, tokyo: { placed: ty.ready.placed, coordinator: coT }, back, errs: g.errs.slice(0, 5) });
  const unk = await p.evaluate(u => [window.__b5map.switchCity('xxx'), window.__atlasMap.view('qa7', 'xxx'), window.__atlasMap.view('qa7', u), window.__b5map.switchCity(u)], UNMAPPED);
  ok('S11', '知らない都市・地図のない都市（' + UNMAPPED + '）は開かない（切替・投影とも明示的に拒否）', !!UNMAPPED && !unk[0].ok && unk[0].error === 'unknown-city' && !unk[1].ok && unk[1].error === 'unknown-city' && !unk[2].ok && !unk[3].ok, { unmapped: UNMAPPED, unk });
  await g.ctx.close();
}

(async () => {
  const browser = await chromium.launch(LAUNCH);
  try { if (on('map')) await mapTests(browser); if (on('look')) await lookTests(browser); if (on('game')) await gameTests(browser); if (on('ui')) await uiTests(browser); if (on('long')) await longTest(browser); }
  catch (e) { T('S99', '試験の実行', '失敗', { error: String(e && e.stack || e).slice(0, 600) }); }
  await browser.close();
  const bad = results.filter(r => r.status === '失敗').length; console.log('qa7', results.length, 'tests,', bad, 'failed'); process.exit(bad ? 1 : 0);
})();

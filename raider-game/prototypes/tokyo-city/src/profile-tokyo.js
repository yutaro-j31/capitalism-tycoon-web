/* =====================================================================
   City generation profile: TOKYO (city level)
   Data only. Districts live in districts-tokyo.js, landmarks and regional
   buildings in assets-tokyo.js. A new city (New York, London, ...) is a new
   profile + districts file, plus regional assets only if it needs them.
   Coordinates in metres: +x east, +z south. The plan is a compressed,
   re-composed Tokyo: districts keep their character and relative position.
   ===================================================================== */
'use strict';
CE.PROFILES = CE.PROFILES || {};
CE.PROFILES.tokyo = {
  id: 'tokyo', name: '東京', seed: 1868, layoutVersion: 'tokyo-L4.0', schema: 2,
  gameCityId: 'tyo', /* rev85 CITIES id (explicit mapping: the map's cityId 'tokyo' <-> the game's 'tyo') */
  style: { regional: 'japan', drive: 'left' },
  /* Phase 4 verification sites (更地): real lots chosen near these points are left empty for the land life cycle.
     zone = rev85 ZONE key. pair = the lot is cut into two adjacent halves (split / merge checks). Not for sale in the
     real game: the mock economy lists them (prices are 試作). */
  vacantSites: [
    { id: 'qa-fin', at: [-96, -30], district: 'marunouchi', zone: 'com', minArea: 700, maxArea: 4200 },
    { id: 'qa-com', at: [140, 110], district: 'ginza', zone: 'com', minArea: 350, maxArea: 2600 },
    { id: 'qa-kanda', at: [-300, -320], district: 'shitamachi', zone: 'com', minArea: 200, maxArea: 1200 },
    { id: 'qa-res', at: [-640, 60], district: 'tama', zone: 'res', minArea: 250, maxArea: 1600 },
    { id: 'qa-pair', at: [-600, 260], district: 'tama', zone: 'res', minArea: 500, maxArea: 2600, pair: true },
    { id: 'qa-bay', at: [540, -40], district: 'bay', zone: 'ind', minArea: 1200, maxArea: 9000 },
  ],
  /* Phase 5E OD5CD-01, tier 3: reserve sites (予備区画) for large rev85 sites. Each is a whole block of the outskirts street grid
     just outside the detailed plan (cell = [column, row] of that grid; half = one side of a block cut along its street).
     zone fixes the use like a verification site; look is what stands there until the economy uses it. Data only:
     the generator checks every site against water, arterials, rails, parks and the plan, and drops one that fails. */
  reserveSites: [
    /* industrial (ind): the bay strip north of the plan (half blocks: the other half is crossed by 海岸通り) and the Tama industrial parks */
    { id: 'r01', cell: [17, 8], half: 'e', front: 'S', zone: 'ind', look: 'yard', name: '湾岸北・物流予備地' },
    { id: 'r02', cell: [17, 9], half: 'e', front: 'S', zone: 'ind', look: 'yard', name: '湾岸北・倉庫予備地' },
    { id: 'r03', cell: [6, 9], front: 'S', zone: 'ind', look: 'yard', name: '多摩北・工業団地 A' },
    { id: 'r04', cell: [5, 9], front: 'S', zone: 'ind', look: 'yard', name: '多摩北・工業団地 B' },
    { id: 'r05', cell: [9, 9], front: 'S', zone: 'ind', look: 'yard', name: '多摩北・物流団地' },
    { id: 'r06', cell: [6, 8], front: 'S', zone: 'ind', look: 'yard', name: '多摩北・工業団地 C' },
    { id: 'r07', cell: [5, 8], front: 'S', zone: 'ind', look: 'yard', name: '多摩北・工業団地 D' },
    /* commercial (com): half blocks south of 芝・港区 and north of 神田, and roadside retail blocks in south Tama */
    { id: 'r08', cell: [15, 19], half: 'e', front: 'S', zone: 'com', look: 'parking', name: '芝浦・再開発予備地 A' },
    { id: 'r09', cell: [15, 20], half: 'e', front: 'N', zone: 'com', look: 'parking', name: '芝浦・再開発予備地 B' },
    { id: 'r10', cell: [15, 8], half: 'e', front: 'S', zone: 'com', look: 'parking', name: '神田北・再開発予備地' },
    { id: 'r11', cell: [9, 19], front: 'S', zone: 'com', look: 'parking', name: '多摩南・商業予備地 A' },
    { id: 'r12', cell: [9, 20], front: 'N', zone: 'com', look: 'parking', name: '多摩南・商業予備地 B' },
    /* residential (res): Tama west and south */
    { id: 'r13', cell: [4, 10], front: 'E', zone: 'res', look: 'construction', name: '多摩西・住宅予備地 A' },
    { id: 'r14', cell: [4, 14], front: 'E', zone: 'res', look: 'construction', name: '多摩西・住宅予備地 B' },
    { id: 'r15', cell: [4, 15], front: 'E', zone: 'res', look: 'construction', name: '多摩西・団地予備地' },
    { id: 'r16', cell: [4, 18], front: 'E', zone: 'res', look: 'construction', name: '多摩西・住宅予備地 C' },
    { id: 'r17', cell: [4, 19], front: 'E', zone: 'res', look: 'construction', name: '多摩西・住宅予備地 D' },
    { id: 'r18', cell: [5, 19], front: 'S', zone: 'res', look: 'construction', name: '多摩南・住宅予備地 A' },
    { id: 'r19', cell: [6, 19], front: 'S', zone: 'res', look: 'construction', name: '多摩南・住宅予備地 B' },
    { id: 'r20', cell: [4, 9], front: 'S', zone: 'res', look: 'construction', name: '多摩北・住宅予備地' },
    /* second ring (added after the worst-case exhaustion check of tests/qa5e.js E02d: 20 sites run out near the 40th Tokyo site) */
    { id: 'r21', cell: [3, 8], front: 'S', zone: 'ind', look: 'yard', name: '多摩北・工業団地 E' },
    { id: 'r22', cell: [4, 8], front: 'S', zone: 'ind', look: 'yard', name: '多摩北・工業団地 F' },
    { id: 'r23', cell: [9, 8], front: 'S', zone: 'ind', look: 'yard', name: '多摩北・物流団地 B' },
    { id: 'r24', cell: [3, 9], front: 'S', zone: 'com', look: 'parking', name: '多摩北・商業予備地' },
    { id: 'r25', cell: [6, 20], front: 'N', zone: 'com', look: 'parking', name: '多摩南・商業予備地 C' },
    { id: 'r26', cell: [3, 10], front: 'E', zone: 'res', look: 'construction', name: '多摩西・住宅予備地 E' },
    { id: 'r27', cell: [3, 14], front: 'E', zone: 'res', look: 'construction', name: '多摩西・住宅予備地 F' },
    { id: 'r28', cell: [3, 15], front: 'E', zone: 'res', look: 'construction', name: '多摩西・住宅予備地 G' },
    { id: 'r29', cell: [3, 18], front: 'E', zone: 'res', look: 'construction', name: '多摩西・住宅予備地 H' },
    { id: 'r30', cell: [3, 19], front: 'E', zone: 'res', look: 'construction', name: '多摩西・住宅予備地 I' },
    { id: 'r31', cell: [3, 20], front: 'E', zone: 'res', look: 'construction', name: '多摩西・住宅予備地 J' },
    { id: 'r32', cell: [4, 20], front: 'N', zone: 'res', look: 'construction', name: '多摩南・住宅予備地 C' },
    { id: 'r33', cell: [5, 20], half: 'w', front: 'N', zone: 'res', look: 'construction', name: '多摩南・住宅予備地 D（西）' },
    { id: 'r34', cell: [5, 20], half: 'e', front: 'N', zone: 'res', look: 'construction', name: '多摩南・住宅予備地 D（東）' },
    { id: 'r35', cell: [9, 21], front: 'N', zone: 'com', look: 'parking', name: '多摩南・商業予備地 D' },
    /* Phase 5E, second step (measured need: at 780-1,040 weeks the sold buildings that stay on the map (retain) hold the first 35; E05). One ring further out in Tama */
    { id: 'r36', cell: [2, 8], front: 'E', zone: 'ind', look: 'yard', name: '多摩北西・工業団地 G' },
    { id: 'r37', cell: [2, 10], front: 'E', zone: 'ind', look: 'yard', name: '多摩北西・工業団地 H' },
    { id: 'r38', cell: [2, 14], front: 'E', zone: 'res', look: 'construction', name: '多摩西・住宅予備地 K' },
    { id: 'r39', cell: [2, 15], front: 'E', zone: 'res', look: 'construction', name: '多摩西・住宅予備地 L' },
    { id: 'r40', cell: [2, 18], front: 'E', zone: 'res', look: 'construction', name: '多摩西・住宅予備地 M' },
    { id: 'r41', cell: [2, 19], front: 'E', zone: 'res', look: 'construction', name: '多摩西・住宅予備地 N' },
    { id: 'r42', cell: [2, 20], front: 'E', zone: 'res', look: 'construction', name: '多摩西・住宅予備地 O' },
    { id: 'r43', cell: [2, 21], front: 'E', zone: 'res', look: 'construction', name: '多摩南西・住宅予備地 P' },
    { id: 'r44', cell: [3, 21], front: 'N', zone: 'res', look: 'construction', name: '多摩南・住宅予備地 E' },
    { id: 'r45', cell: [4, 21], front: 'N', zone: 'res', look: 'construction', name: '多摩南・住宅予備地 F' },
    { id: 'r46', cell: [5, 21], front: 'N', zone: 'com', look: 'parking', name: '多摩南・商業予備地 E' },
    { id: 'r47', cell: [6, 21], front: 'N', zone: 'com', look: 'parking', name: '多摩南・商業予備地 F' },
  ],
  view: { x0: -800, x1: 600, z0: -330, z1: 330 }, /* camera limits */
  core: { x0: -560, x1: 600, z0: -290, z1: 340 }, /* what the portrait overview frames: the seven core districts */
  plan: { x0: -860, x1: 650, z0: -370, z1: 370 }, /* detailed area (raster) */
  /* Tokyo Bay coastline: [z, x] points, water lies east of it */
  coast: [[-2000, 335], [-370, 334], [-300, 326], [-230, 318], [-190, 314], [-130, 306], [-60, 300], [20, 293], [90, 286], [150, 276], [200, 268], [260, 262], [330, 256], [2000, 250]],
  /* Nihonbashi / Kanda / (in the west) Tama river: [x, z] centre line, width w */
  river: { pts: [[-2000, -176], [-760, -170], [-600, -178], [-440, -174], [-330, -181], [-200, -178], [-60, -183], [60, -179], [170, -185], [260, -190], [340, -196], [900, -200]], w: 30, promenade: 7 },
  /* reclaimed islands in the bay; the channel between them is the 運河 (canal) */
  islands: [
    { id: 'toyosu', name: '豊洲・有明', x0: 434, x1: 640, z0: -150, z1: 96 },
    { id: 'odaiba', name: 'お台場', x0: 434, x1: 640, z0: 122, z1: 340 },
  ],
  /* inland canals (芝浦の運河): water strips cut from the coast into the bay district */
  canals: [{ name: '芝浦運河', x0: 240, z0: 120, x1: 400, z1: 134 }],
  /* terrain: Shibuya sits in a valley (the station on the floor, Dogenzaka climbing west),
     Tama is rolling hill country. Height is 0 at the rect border so flat ground meets it. */
  terrain: {
    rect: [-1320, -146, -116, 720], step: 8, fineFrom: -480, grassX: [-470, -560],
    features: [
      { type: 'band', name: '道玄坂・松濤〜多摩の台地', h: 20, x: [-1310, -1220, -365, -214], z: [60, 215, 640, 715] },
      { type: 'band', name: '宮益坂・青山の尾根', h: 8, x: [-178, -150, -138, -121], z: [80, 160, 360, 420] },
      { type: 'hills', name: '多摩丘陵', base: 3, amp: 12, x: [-1310, -1200, -560, -480], z: [-140, -80, 620, 712], waves: [[46, 64, 1.3, 1], [31, 40, 0.4, 0.55], [83, 120, 2.1, 0.6]] },
    ],
  },
  /* roads: v = runs north-south at x, h = runs east-west at z; class sets the cross-section.
     Only the arterial skeleton is listed here: local roads and alleys are grown per district. */
  roads: [
    { v: -700, a: -2000, b: 2000, cls: 'general', name: '多摩ニュータウン通り' },
    { v: -560, a: -2000, b: 2000, cls: 'arterial', name: '環八通り' },
    { v: -380, a: -2000, b: 2000, cls: 'general', name: '山手通り' },
    { v: -300, a: -100, b: 2000, cls: 'local' },
    { v: -240, a: -2000, b: 2000, cls: 'arterial', name: '明治通り' },
    { v: -110, a: -2000, b: 2000, cls: 'arterial', name: '日比谷通り' },
    { v: -45, a: -140, b: 160, cls: 'local', name: '丸の内仲通り', boulevard: true, pedestrian: true },
    { v: 60, a: -2000, b: 2000, cls: 'general', name: '昭和通り' },
    { v: 110, a: -140, b: 130, cls: 'local' },
    { v: 160, a: -2000, b: 2000, cls: 'arterial', name: '中央通り' },
    { v: 225, a: -2000, b: 2000, cls: 'general', name: '海岸通り' },
    { h: -300, a: -2000, b: 250, cls: 'local' },
    { h: -235, a: -2000, b: 'coast', cls: 'general', name: '靖国通り' },
    { h: -140, a: -2000, b: 'coast', cls: 'general', name: '首都高沿い' },
    { h: -60, a: -2000, b: 'coast', cls: 'arterial', name: '永代通り' },
    { h: -20, a: 24, b: 225, cls: 'local' },
    { h: 40, a: -2000, b: 'coast', cls: 'arterial', name: '甲州街道・晴海通り' },
    { h: 100, a: 24, b: 225, cls: 'local' },
    { h: 100, a: -470, b: -240, cls: 'local' },
    { h: 160, a: -2000, b: 'coast', cls: 'arterial', name: '桜田通り' },
    { h: 225, a: -2000, b: -110, cls: 'arterial', name: '玉川通り', scramble: -240 },
    { h: 225, a: 60, b: 'coast', cls: 'general' },
    { h: 290, a: -2000, b: -110, cls: 'local' },
    { h: 290, a: 60, b: 225, cls: 'local' },
    /* the islands */
    { v: 520, a: -140, b: 318, cls: 'general', name: '湾岸の島の中央通り' },
    { h: 200, a: 450, b: 620, cls: 'local' },
    { h: -40, a: 225, b: 620, cls: 'general', name: '晴海大橋・豊洲大通り' },
  ],
  /* roads that do not follow the grid: diagonals and gentle curves (polylines [x, z]) */
  curves: [
    { name: '外堀通り（斜め）', cls: 'general', pts: [[60, -128], [118, -78], [170, -32], [225, 12]] },
    { name: '道玄坂', cls: 'general', pts: [[-240, 225], [-300, 252], [-370, 290], [-440, 322]] },
    { name: '下町の曲がり道', cls: 'local', fn: { x0: -440, x1: 160, z: -268, amp: 8, len: 70 } },
    { name: '芝浦の曲がり道', cls: 'local', pts: [[60, 192], [100, 196], [140, 210], [180, 232], [225, 248]] },
    { name: '多摩の尾根道', cls: 'general', fn: { x0: -840, x1: -580, z: 120, amp: 26, len: 52 } },
    { name: '多摩の坂道', cls: 'local', pts: [[-700, -30], [-670, 10], [-655, 60], [-630, 95], [-600, 150], [-580, 190]] },
  ],
  /* a covered-feel shopping street (商店街): shop-houses, banner lamps, bunting */
  shotengai: { h: -300, x0: -380, x1: -120, name: '神田商店街', district: 'shitamachi' },
  /* Imperial Palace outer garden: moat, stone wall, black pines */
  palace: { park: '皇居外苑', moat: 9 },
  /* ports: ship-to-shore container cranes on a wharf, booms over the water (dir: +1 = water to the east) */
  ports: [
    { edge: 'coast', z0: -150, z1: -60, n: 3, dir: 1 },
    { edge: 'island', island: 'toyosu', z0: -140, z1: -60, n: 3, dir: -1 },
  ],
  /* elevated railways (viaducts): x centre, deck height, livery */
  rails: [
    { id: 'A', x: 16, w: 16, deck: 9, band: 'trainBand', stations: [{ name: '東京駅', z0: -64, z1: 36, wide: true }] },
    { id: 'B', x: -195, w: 15, deck: 9, band: 'trainBand2', stations: [{ name: '新宿駅', z0: -128, z1: -78 }, { name: '渋谷駅', z0: 178, z1: 208 }] },
  ],
  /* Metropolitan Expressway: over the river, then along the waterfront, onto Rainbow Bridge */
  expressway: { y: 12, w: 15, route: [[-2000, 'river'], [246, 'river'], [246, 210], [262, 225]] },
  bridge: { xa: 268, xb: 432, z: 225, deck: 26, t1: 302, t2: 398, H: 92, fn: 'rainbowBridge', id: 'rainbow', name: 'レインボーブリッジ', lodFeature: 3.4 },
  parks: [
    { name: '皇居外苑', rect: [-185, -43, -127, 23], fountain: [-150, 0], pines: true },
    { name: '芝公園', rect: [-93, 177, 8, 345], trees: 1.2 },
    { name: 'お台場海浜公園', rect: [440, 250, 600, 334], beach: true },
    { name: '隅田公園', rect: [238, -292, 300, -248] },
    { name: '多摩の緑地', rect: [-820, 200, -730, 300], trees: 1.6 },
    { name: '新宿中央公園', rect: [-462, -72, -394, 28], trees: 1.5, pond: [-428, -10, 9] },
    { name: '多摩川の河川敷', rect: [-860, -150, -470, -132], trees: 0.25, lawn: true },
  ],
  plazas: [{ name: '丸の内駅前広場', rect: [-39, -43, -30, 23] }],
  /* elevated pedestrian decks (渋谷の立体交通): polylines at deck height y, width w */
  decks: [
    { name: '渋谷駅西口デッキ', y: 6.5, w: 5, pts: [[-266, 192], [-212, 192]] },
    { name: '渋谷駅南デッキ', y: 6.5, w: 5, pts: [[-230, 196], [-230, 250]] },
    { name: '宮益坂デッキ', y: 6.5, w: 4, pts: [[-178, 214], [-120, 214]] },
  ],
  /* Tokyo landmarks: built from CE.TOKYO_ASSETS; rect = reserved footprint; front = street side */
  landmarks: [
    { id: 'tokyoTower', name: '東京タワー', fn: 'tokyoTower', at: [-42, 252], rect: [-82, 212, -2, 292], lodFeature: 2.4 },
    { id: 'skytree', name: '東京スカイツリー', fn: 'skytree', at: [195, -270], rect: [178, -292, 213, -248], lodFeature: 3 },
    { id: 'tokyoStation', name: '東京駅', fn: 'tokyoStation', at: [-13, -10], rect: [-30, -42, 6, 22], front: 'W', lodFeature: 2.8 },
    { id: 'tocho', name: '東京都庁', fn: 'tocho', at: [-338, -10], rect: [-368, -41, -307, 21], front: 'S', lodFeature: 3.4 },
  ],
  /* economic actors shown on the map (dummy data for the prototype; the game owns the real ones) */
  entities: [
    { id: 'ent.player', name: 'あなたの会社', rel: 'self', logo: '#c9a227', mark: 'キ' },
    { id: 'ent.player.person', name: 'あなた（個人）', rel: 'self-person' },
    { id: 'ent.rival.shinjuku', name: '新宿ホールディングス', rel: 'rival', logo: '#c0392b', mark: '新' },
    { id: 'ent.rival.otemachi', name: '大手町重工', rel: 'rival', logo: '#2c3e50', mark: '大' },
    { id: 'ent.bank.capitalia', name: 'キャピタリア中央銀行', rel: 'partner', logo: '#1f5fa8', mark: '銀' },
    { id: 'ent.exchange', name: 'キャピタリア証券取引所', rel: 'market' },
    { id: 'ent.ib.marunouchi', name: '丸の内キャピタル証券', rel: 'partner', logo: '#6c3fa0', mark: '証' },
    { id: 'ent.pe.toranomon', name: '虎ノ門パートナーズ', rel: 'partner' },
    { id: 'ent.vc.shibuya', name: '渋谷ベンチャーズ', rel: 'partner' },
    { id: 'ent.re.kyobashi', name: '京橋エステート', rel: 'partner', logo: '#1e8c6b', mark: '京' },
    { id: 'ent.media', name: 'キャピタリア経済新聞', rel: 'media', logo: '#8a6d1f', mark: '経' },
  ],
  /* the game's buildings: placed on the nearest suitable lot to `at` (default placement only;
     the game's own state decides where a facility is once it has moved) */
  facilities: [
    { id: 'hq', name: '自社本社', sub: 'キャピタリア・ホールディングス', cat: 'own', type: 'hq', at: [-75, -100], min: [40, 40], entity: 'ent.player', fn: ['企業経営', '財務', '人事'] },
    { id: 'bank', name: '銀行', sub: 'キャピタリア中央銀行 本店', cat: 'bank', type: 'bank', at: [70, -105], min: [26, 26], entity: 'ent.bank.capitalia', fn: ['融資', '借入金の管理'] },
    { id: 'exchange', name: '証券取引所', sub: 'キャピタリア証券取引所', cat: 'exchange', type: 'exchange', at: [130, -110], min: [30, 30], entity: 'ent.exchange', fn: ['株式売買', '信用取引', '空売り'] },
    { id: 'ib', name: '投資銀行', sub: '丸の内キャピタル証券', cat: 'ib', type: 'tower', at: [-75, 0], min: [34, 34], entity: 'ent.ib.marunouchi', fn: ['M&A', 'IPO', '資金調達'] },
    { id: 'pe', name: 'PEファンド', sub: '虎ノ門パートナーズ', cat: 'pe', type: 'office', at: [-150, 200], min: [20, 20], entity: 'ent.pe.toranomon', fn: ['LBO', '企業再生'] },
    { id: 'vc', name: 'VCファンド', sub: '渋谷ベンチャーズ', cat: 'vc', type: 'office', at: [-270, 170], min: [16, 16], entity: 'ent.vc.shibuya', fn: ['スタートアップ投資'] },
    { id: 're', name: '不動産会社', sub: '京橋エステート', cat: 're', type: 'office', at: [110, 70], min: [16, 16], entity: 'ent.re.kyobashi', fn: ['不動産投資', '物件管理'] },
    { id: 'rival1', name: '他社本社', sub: '新宿ホールディングス', cat: 'rival', type: 'tower', at: [-330, 80], min: [34, 34], entity: 'ent.rival.shinjuku', fn: ['企業情報', '買収'] },
    { id: 'rival2', name: '他社本社', sub: '大手町重工', cat: 'rival', type: 'hq', at: [-40, 110], min: [38, 38], entity: 'ent.rival.otemachi', fn: ['企業情報', '買収'] },
    { id: 'factory', name: '工場', sub: '豊洲工場', cat: 'factory', type: 'factory', at: [560, -100], min: [36, 32], entity: 'ent.player', fn: ['生産', '設備投資'] },
    { id: 'home', name: '自宅', sub: 'あなたの自宅', cat: 'home', type: 'house', at: [-640, 240], min: [12, 14], entity: 'ent.player.person', fn: ['個人資産'] },
    { id: 'station', name: '空港・駅', sub: '東京駅', cat: 'station', landmark: 'tokyoStation', entity: null, fn: ['都市間移動', '出張'] },
    { id: 'news', name: '新聞社', sub: 'キャピタリア経済新聞', cat: 'news', type: 'public', at: [-70, -160], min: [32, 30], entity: 'ent.media', fn: ['経済ニュース'] },
  ],
};

/* =====================================================================
   City generation profile: LONDON (Phase 6C, isolated prototype)
   Data only. Districts live in districts-london.js, the regional kit in assets-uk.js.
   A compressed, re-composed central London (docs/PHASE6C.md §2-3; no exact layout is claimed):
   - the Thames runs west to east across the map (the generator's cross "river"); it bends north past Westminster, runs
     along the south edge of the City, then loops south round the Isle of Dogs before widening towards the estuary (east);
   - the City (the old square mile) keeps an irregular medieval street pattern (an irregular road graph) with a cluster of
     office towers; the West End, Mayfair and Bloomsbury are Georgian streets and squares; Victorian terraces fill the
     inner suburbs; Canary Wharf is a tower cluster on the former docks of the Isle of Dogs; industry lies further east.
   Distances between districts are compressed (like Tokyo, New York and Hong Kong); lots are not.
   Coordinates in metres: +x east, +z south. Traffic keeps left.
   ===================================================================== */
'use strict';
CE.PROFILES = CE.PROFILES || {};
CE.PROFILES.london = {
  id: 'london', name: 'ロンドン', seed: 1851, layoutVersion: 'london-L1.0', schema: 2,
  gameCityId: 'lon', /* rev85 CITIES id (explicit mapping, never guessed) */
  style: { regional: 'uk', drive: 'left' },
  vacantSites: [],
  /* tier 3 (Phase 5E mechanism): whole outskirts blocks for rev85's large London sites. Cells were enumerated with the generator's
     own check (dry land, no through road / rail, outside the plan): industry east along the river, commercial and residential
     north and south of the drawn plan (docs/PHASE6C.md §3). Same split as Hong Kong: 14 ind, 12 com, 20 res. */
  reserveSites: [
    { id: 'r01', cell: [22, 0], front: 'S', zone: 'ind', look: 'yard', name: '東ロンドン・物流予備地 A' },
    { id: 'r02', cell: [22, 1], front: 'S', zone: 'ind', look: 'yard', name: '東ロンドン・物流予備地 B' },
    { id: 'r03', cell: [22, 2], front: 'S', zone: 'ind', look: 'yard', name: '東ロンドン・物流予備地 C' },
    { id: 'r04', cell: [22, 3], front: 'S', zone: 'ind', look: 'yard', name: '東ロンドン・物流予備地 D' },
    { id: 'r05', cell: [11, 4], front: 'S', zone: 'ind', look: 'yard', name: '北ロンドン・物流予備地' },
    { id: 'r06', cell: [22, 5], front: 'S', zone: 'ind', look: 'yard', name: '東ロンドン・物流予備地 F' },
    { id: 'r07', cell: [22, 6], front: 'S', zone: 'ind', look: 'yard', name: '東ロンドン・物流予備地 G' },
    { id: 'r08', cell: [23, 0], front: 'S', zone: 'ind', look: 'yard', name: '東ロンドン・物流予備地 H' },
    { id: 'r09', cell: [23, 1], front: 'S', zone: 'ind', look: 'yard', name: '東ロンドン・物流予備地 I' },
    { id: 'r10', cell: [23, 2], front: 'S', zone: 'ind', look: 'yard', name: '東ロンドン・物流予備地 J' },
    { id: 'r11', cell: [23, 3], front: 'S', zone: 'ind', look: 'yard', name: '東ロンドン・物流予備地 K' },
    { id: 'r12', cell: [23, 4], front: 'S', zone: 'ind', look: 'yard', name: '東ロンドン・物流予備地 L' },
    { id: 'r13', cell: [23, 5], front: 'S', zone: 'ind', look: 'yard', name: '東ロンドン・物流予備地 M' },
    { id: 'r14', cell: [23, 6], front: 'S', zone: 'ind', look: 'yard', name: '東ロンドン・物流予備地 N' },
    { id: 'r15', cell: [10, 6], front: 'S', zone: 'com', look: 'parking', name: '北ロンドン・商業予備地 A' },
    { id: 'r16', cell: [11, 6], front: 'S', zone: 'com', look: 'parking', name: '北ロンドン・商業予備地 B' },
    { id: 'r17', cell: [12, 6], front: 'S', zone: 'com', look: 'parking', name: '北ロンドン・商業予備地 C' },
    { id: 'r18', cell: [13, 6], front: 'S', zone: 'com', look: 'parking', name: '北ロンドン・商業予備地 D' },
    { id: 'r19', cell: [14, 6], front: 'S', zone: 'com', look: 'parking', name: '北ロンドン・商業予備地 E' },
    { id: 'r20', cell: [15, 6], front: 'S', zone: 'com', look: 'parking', name: '北ロンドン・商業予備地 F' },
    { id: 'r21', cell: [16, 6], front: 'S', zone: 'com', look: 'parking', name: '北ロンドン・商業予備地 G' },
    { id: 'r22', cell: [20, 6], front: 'S', zone: 'com', look: 'parking', name: '北ロンドン・商業予備地 H' },
    { id: 'r23', cell: [20, 5], front: 'S', zone: 'com', look: 'parking', name: '北ロンドン・商業予備地 I' },
    { id: 'r24', cell: [20, 4], front: 'S', zone: 'com', look: 'parking', name: '北ロンドン・商業予備地 J' },
    { id: 'r25', cell: [16, 5], front: 'S', zone: 'com', look: 'parking', name: '北ロンドン・商業予備地 K' },
    { id: 'r26', cell: [15, 5], front: 'S', zone: 'com', look: 'parking', name: '北ロンドン・商業予備地 L' },
    { id: 'r27', cell: [8, 21], front: 'S', zone: 'res', look: 'construction', name: 'ロンドン・住宅予備地 A' },
    { id: 'r28', cell: [9, 21], front: 'S', zone: 'res', look: 'construction', name: 'ロンドン・住宅予備地 B' },
    { id: 'r29', cell: [10, 21], front: 'S', zone: 'res', look: 'construction', name: 'ロンドン・住宅予備地 C' },
    { id: 'r30', cell: [11, 21], front: 'S', zone: 'res', look: 'construction', name: 'ロンドン・住宅予備地 D' },
    { id: 'r31', cell: [12, 21], front: 'S', zone: 'res', look: 'construction', name: 'ロンドン・住宅予備地 E' },
    { id: 'r32', cell: [13, 21], front: 'S', zone: 'res', look: 'construction', name: 'ロンドン・住宅予備地 F' },
    { id: 'r33', cell: [14, 21], front: 'S', zone: 'res', look: 'construction', name: 'ロンドン・住宅予備地 G' },
    { id: 'r34', cell: [15, 21], front: 'S', zone: 'res', look: 'construction', name: 'ロンドン・住宅予備地 H' },
    { id: 'r35', cell: [16, 21], front: 'S', zone: 'res', look: 'construction', name: 'ロンドン・住宅予備地 I' },
    { id: 'r36', cell: [17, 21], front: 'S', zone: 'res', look: 'construction', name: 'ロンドン・住宅予備地 J' },
    { id: 'r37', cell: [18, 21], front: 'S', zone: 'res', look: 'construction', name: 'ロンドン・住宅予備地 K' },
    { id: 'r38', cell: [19, 21], front: 'S', zone: 'res', look: 'construction', name: 'ロンドン・住宅予備地 L' },
    { id: 'r39', cell: [10, 4], front: 'S', zone: 'res', look: 'construction', name: 'ロンドン・住宅予備地 M' },
    { id: 'r40', cell: [21, 21], front: 'S', zone: 'res', look: 'construction', name: 'ロンドン・住宅予備地 N' },
    { id: 'r41', cell: [22, 21], front: 'S', zone: 'res', look: 'construction', name: 'ロンドン・住宅予備地 O' },
    { id: 'r42', cell: [23, 21], front: 'S', zone: 'res', look: 'construction', name: 'ロンドン・住宅予備地 P' },
    { id: 'r43', cell: [24, 21], front: 'S', zone: 'res', look: 'construction', name: 'ロンドン・住宅予備地 Q' },
    { id: 'r44', cell: [9, 6], front: 'S', zone: 'res', look: 'construction', name: 'ロンドン・住宅予備地 R' },
    { id: 'r45', cell: [9, 5], front: 'S', zone: 'res', look: 'construction', name: 'ロンドン・住宅予備地 S' },
    { id: 'r46', cell: [10, 5], front: 'S', zone: 'res', look: 'construction', name: 'ロンドン・住宅予備地 T' },
  ],
  view: { x0: -720, x1: 920, z0: -560, z1: 480 },
  /* the fixed test cameras (window.__city.view('mid' / 'max')) look at the City */
  benchViews: { mid: { tx: 110, tz: -120, span: 260 }, max: { tx: 130, tz: -120, span: 60 } },
  core: { x0: -700, x1: 900, z0: -560, z1: 460 },
  plan: { x0: -900, x1: 1000, z0: -720, z1: 560 },
  /* the estuary: [z, x], water lies EAST of it. It meets the Thames east of the Isle of Dogs and stays off the map elsewhere. */
  coast: [[-2000, 1700], [-400, 1700], [-150, 1300], [50, 1000], [170, 900], [300, 960], [500, 1300], [700, 1700], [2000, 1700]],
  /* the Thames: [x, z] centre line. Westminster's bend, the City's river front, the loop round the Isle of Dogs. */
  river: { pts: [[-2000, 160], [-800, 170], [-560, 200], [-420, 180], [-330, 110], [-220, 70], [-60, 64], [100, 70], [260, 66], [400, 84], [520, 140], [600, 230], [680, 290], [780, 300], [860, 240], [920, 170], [1200, 150], [2000, 150]], w: 70, promenade: 8 },
  islands: [],
  canals: [],
  terrain: null,
  /* arterial skeleton (north bank, then south bank). Bridges where a road crosses the river. */
  roads: [
    { h: -200, a: -1400, b: -40, cls: 'arterial', name: 'オックスフォード・ストリート〜ホルボーン' },
    { h: -100, a: -860, b: -300, cls: 'general', name: 'ピカデリー' },
    { h: -420, a: -1400, b: 900, cls: 'general', name: 'ユーストン・ロード〜シティ・ロード' },
    { h: -620, a: -1400, b: 1400, cls: 'general', name: '北の環状道路' },
    { h: 20, a: 440, b: 860, cls: 'general', name: 'ライムハウスの通り' },
    { v: -560, a: -1400, b: 60, cls: 'general', name: 'パーク・レーン' },
    { v: -300, a: -560, b: -110, cls: 'general', name: 'リージェント・ストリート' },
    { v: -40, a: -560, b: -40, cls: 'general', name: 'ファリンドン・ロード' },
    { v: 260, a: -1400, b: -30, cls: 'arterial', name: 'ビショップスゲート' },
    { v: 440, a: -1400, b: 20, cls: 'general', name: 'コマーシャル・ロード' },
    { v: 700, a: -1400, b: 200, cls: 'general', name: 'ウェスト・フェリー・ロード' },
    { v: 960, a: -1400, b: -120, cls: 'general', name: '東部の幹線' },
    /* crossing the Thames */
    { v: -330, a: -100, b: 700, cls: 'general', name: 'ホワイトホール〜ウェストミンスター橋' },
    { v: -160, a: -20, b: 700, cls: 'general', name: 'ウォータールー橋の通り' },
    { v: 120, a: -30, b: 700, cls: 'arterial', name: 'ロンドン橋〜バラ・ハイ・ストリート' },
    { v: 330, a: -60, b: 420, cls: 'general', name: 'タワーブリッジの通り' },
    /* south bank */
    { h: 300, a: -1400, b: 520, cls: 'general', name: 'ケニントン〜オールド・ケント・ロード' },
    { h: 480, a: -1400, b: 1100, cls: 'general', name: '南の環状道路' },
  ],
  /* the Strand / Fleet Street along the north bank, and the Embankment-side road of the south bank */
  curves: [
    { name: 'ストランド〜フリート街', cls: 'general', pts: [[-330, -40], [-220, -28], [-120, -24], [-40, -40]] },
    { name: 'サウスバンクの通り', cls: 'local', pts: [[-300, 170], [-200, 130], [-60, 124], [100, 130], [260, 126], [400, 150]] },
  ],
  /* the City's streets: an irregular graph with T-junctions (no grid), joined to the arterials at its edges */
  roadGraph: {
    nodes: [[-40, -200], [30, -180], [100, -150], [180, -170], [260, -190], [60, -90], [130, -80], [210, -100], [-40, -60], [40, -36], [150, -34], [260, -44], [100, -240], [200, -250]],
    edges: [[0, 1, 'general', [[0, -196]]], [1, 2, 'general', [[70, -166]]], [2, 3, 'general'], [3, 4, 'general', [[222, -184]]], [2, 5, 'local', [[80, -120]]], [5, 6, 'local'],
      [6, 7, 'local', [[170, -96]]], [7, 11, 'local', [[240, -70]]], [2, 6, 'general', [[118, -112]]], [6, 10, 'local', [[142, -56]]], [8, 5, 'local', [[14, -80]]], [8, 9, 'local'],
      [9, 10, 'general', [[96, -28]]], [10, 11, 'general', [[206, -38]]], [1, 12, 'local', [[62, -216]]], [12, 13, 'local', [[150, -252]]], [13, 3, 'local']],
    names: ['ホルボーン高架橋', 'チープサイド', 'コーンヒル', 'リーデンホール街', 'クイーン・ヴィクトリア街', 'シティの小路', 'ライム街', 'セント・メアリー・アックス',
      'キング・ウィリアム街', 'シティの坂道', 'ウォトリング街', 'シティの路地', 'キャノン街', 'イーストチープ', 'ロンドン・ウォール', 'ムーアゲート', 'オールド・ブロード街'],
  },
  parks: [
    { name: 'ハイド・パーク', rect: [-880, -300, -600, 40], trees: 1.2, pond: [-740, -120, 22], lawn: true },
    { name: 'リージェンツ・パーク', rect: [-480, -700, -260, -470], trees: 1.1, lawn: true },
    { name: 'セント・ジェームズ・パーク', rect: [-480, -40, -360, 40], trees: 1.0, pond: [-420, 0, 12] },
    { name: 'ラッセル・スクエア', rect: [-196, -400, -156, -364], trees: 1.0 },
    { name: 'ベッドフォード・スクエア', rect: [-250, -330, -220, -306], trees: 1.0 },
    { name: 'グリニッジ・パーク', rect: [600, 360, 760, 460], trees: 1.0, lawn: true },
    { name: 'バタシー・パーク', rect: [-640, 240, -500, 300], trees: 1.0, lawn: true },
  ],
  plazas: [{ name: 'トラファルガー広場', rect: [-326, -76, -296, -50] }],
  ports: [],
  rails: [],
  expressway: null,
  bridge: null,
  landmarks: [],
  entities: [
    { id: 'ent.player', name: 'あなたの会社', rel: 'self', logo: '#c9a227', mark: 'キ' },
    { id: 'ent.player.person', name: 'あなた（個人）', rel: 'self-person' },
    { id: 'ent.rival.thames', name: 'テムズ・ホールディングス', rel: 'rival', logo: '#c0392b', mark: 'T' },
    { id: 'ent.bank.capitalia', name: 'キャピタリア中央銀行', rel: 'partner', logo: '#1f5fa8', mark: '銀' },
    { id: 'ent.exchange.ldn', name: 'ロンドン 証券取引所', rel: 'market' },
    { id: 'ent.ib.city', name: 'シティ・キャピタル', rel: 'partner', logo: '#6c3fa0', mark: 'C' },
    { id: 'ent.re.mayfair', name: 'メイフェア・エステート', rel: 'partner', logo: '#1e8c6b', mark: 'M' },
    { id: 'ent.media', name: 'キャピタリア経済新聞', rel: 'media', logo: '#8a6d1f', mark: '経' },
  ],
  /* the game's buildings in London (default placement only; the game's own state decides where a facility is) */
  facilities: [
    { id: 'hq', name: '自社 ロンドン拠点', sub: 'キャピタリア・ホールディングス ロンドン', cat: 'own', type: 'hq', at: [175, -130], min: [34, 34], entity: 'ent.player', fn: ['企業経営', '財務', '人事'] },
    { id: 'bank', name: '銀行', sub: 'キャピタリア中央銀行 ロンドン支店', cat: 'bank', type: 'bank', at: [80, -120], min: [24, 24], entity: 'ent.bank.capitalia', fn: ['融資', '借入金の管理'] },
    { id: 'exchange', name: '証券取引所', sub: 'ロンドン 証券取引所', cat: 'exchange', type: 'exchange', at: [20, -110], min: [28, 28], entity: 'ent.exchange.ldn', fn: ['株式売買', '信用取引', '空売り'] },
    { id: 'ib', name: '投資銀行', sub: 'シティ・キャピタル', cat: 'ib', type: 'tower', at: [660, 120], min: [32, 32], entity: 'ent.ib.city', fn: ['M&A', 'IPO', '資金調達'] },
    { id: 're', name: '不動産会社', sub: 'メイフェア・エステート', cat: 're', type: 'office', at: [-430, -150], min: [16, 16], entity: 'ent.re.mayfair', fn: ['不動産投資', '物件管理'] },
    { id: 'rival1', name: '他社本社', sub: 'テムズ・ホールディングス', cat: 'rival', type: 'tower', at: [760, 140], min: [32, 32], entity: 'ent.rival.thames', fn: ['企業情報', '買収'] },
    { id: 'factory', name: '工場', sub: 'イースト・ロンドン工場', cat: 'factory', type: 'factory', at: [860, -300], min: [34, 30], entity: 'ent.player', fn: ['生産', '設備投資'] },
    { id: 'station', name: '空港・駅', sub: 'ロンドンのターミナル駅', cat: 'station', type: 'public', at: [200, -235], min: [30, 26], entity: null, fn: ['都市間移動', '出張'] },
    { id: 'news', name: '新聞社', sub: 'キャピタリア経済新聞 ロンドン', cat: 'news', type: 'public', at: [-100, -70], min: [28, 24], entity: 'ent.media', fn: ['経済ニュース'] },
  ],
};

/* =====================================================================
   City generation profile: DUBAI (Phase 7, isolated prototype)
   Data only. Districts live in districts-dubai.js; the courtyard-house and villa types in assets-gulf.js; Burj Khalifa and the
   Emirates Towers in assets-dubai.js. A compressed, re-composed central Dubai (docs/PHASE7.md §2; no exact layout is claimed):
   - the Gulf coast is drawn as the generator's WEST shore (in life it faces north-west and the city runs along it to the south-west);
   - Dubai Creek is the one river, drawn west-east near the north edge: Deira (the souks, the older commercial city) on its north side,
     Bur Dubai with the Al Fahidi historic quarter (wind-tower houses) on its south side;
   - Sheikh Zayed Road is drawn as a north-south boulevard (in life it runs south-west, parallel to the coast), lined with towers from
     the Trade Centre to Downtown, where Burj Khalifa stands; Business Bay east of Downtown; villas of Jumeirah between the road and
     the beach; the Al Quoz industrial area inland to the south. Jebel Ali (the port and the free zone, far to the south-west) is not
     drawn.
   The generator also needs an EAST shore: it is put far outside the plan (the desert in life; not seen).
   Distances between districts are compressed (like the other cities); lots are not. Coordinates in metres: +x east, +z south. Traffic keeps right.
   ===================================================================== */
'use strict';
CE.PROFILES = CE.PROFILES || {};
CE.PROFILES.dubai = {
  id: 'dubai', name: 'ドバイ', seed: 1833, layoutVersion: 'dubai-L1.0', schema: 2,
  gameCityId: 'dxb', /* rev85 CITIES id (explicit mapping, never guessed) */
  style: { regional: 'gulf', drive: 'right' },
  vacantSites: [],
  /* future sites outside the plan (the outskirts grid): 14 industrial, 12 commercial, 20 residential (like the other cities) */
  reserveSites: [
    { id: 'r01', cell: [12, 22], front: 'S', zone: 'ind', look: 'yard', name: 'アル・クオズ・物流予備地 A' },
    { id: 'r02', cell: [13, 22], front: 'S', zone: 'ind', look: 'yard', name: 'アル・クオズ・物流予備地 B' },
    { id: 'r03', cell: [14, 22], front: 'S', zone: 'ind', look: 'yard', name: 'アル・クオズ・物流予備地 C' },
    { id: 'r04', cell: [15, 22], front: 'S', zone: 'ind', look: 'yard', name: 'アル・クオズ・物流予備地 D' },
    { id: 'r05', cell: [21, 22], front: 'S', zone: 'ind', look: 'yard', name: 'アル・クオズ・物流予備地 E' },
    { id: 'r06', cell: [17, 22], front: 'S', zone: 'ind', look: 'yard', name: 'アル・クオズ・物流予備地 F' },
    { id: 'r07', cell: [19, 22], front: 'S', zone: 'ind', look: 'yard', name: 'アル・クオズ・物流予備地 G' },
    { id: 'r08', cell: [22, 22], front: 'S', zone: 'ind', look: 'yard', name: 'アル・クオズ・物流予備地 H' },
    { id: 'r09', cell: [12, 23], front: 'S', zone: 'ind', look: 'yard', name: 'アル・クオズ・物流予備地 I' },
    { id: 'r10', cell: [13, 23], front: 'S', zone: 'ind', look: 'yard', name: 'アル・クオズ・物流予備地 J' },
    { id: 'r11', cell: [14, 23], front: 'S', zone: 'ind', look: 'yard', name: 'アル・クオズ・物流予備地 K' },
    { id: 'r12', cell: [15, 23], front: 'S', zone: 'ind', look: 'yard', name: 'アル・クオズ・物流予備地 L' },
    { id: 'r13', cell: [16, 23], front: 'S', zone: 'ind', look: 'yard', name: 'アル・クオズ・物流予備地 M' },
    { id: 'r14', cell: [17, 23], front: 'S', zone: 'ind', look: 'yard', name: 'アル・クオズ・物流予備地 N' },
    { id: 'r15', cell: [16, 3], front: 'S', zone: 'com', look: 'parking', name: 'デイラ北・業務予備地 A' },
    { id: 'r16', cell: [17, 3], front: 'S', zone: 'com', look: 'parking', name: 'デイラ北・業務予備地 B' },
    { id: 'r17', cell: [18, 3], front: 'S', zone: 'com', look: 'parking', name: 'デイラ北・業務予備地 C' },
    { id: 'r18', cell: [22, 3], front: 'S', zone: 'com', look: 'parking', name: 'デイラ北・業務予備地 D' },
    { id: 'r19', cell: [20, 3], front: 'S', zone: 'com', look: 'parking', name: 'デイラ北・業務予備地 E' },
    { id: 'r20', cell: [21, 3], front: 'S', zone: 'com', look: 'parking', name: 'デイラ北・業務予備地 F' },
    { id: 'r21', cell: [16, 4], front: 'S', zone: 'com', look: 'parking', name: 'デイラ北・業務予備地 G' },
    { id: 'r22', cell: [17, 4], front: 'S', zone: 'com', look: 'parking', name: 'デイラ北・業務予備地 H' },
    { id: 'r23', cell: [18, 4], front: 'S', zone: 'com', look: 'parking', name: 'デイラ北・業務予備地 I' },
    { id: 'r24', cell: [19, 4], front: 'S', zone: 'com', look: 'parking', name: 'デイラ北・業務予備地 J' },
    { id: 'r25', cell: [20, 4], front: 'S', zone: 'com', look: 'parking', name: 'デイラ北・業務予備地 K' },
    { id: 'r26', cell: [21, 4], front: 'S', zone: 'com', look: 'parking', name: 'デイラ北・業務予備地 L' },
    { id: 'r27', cell: [4, 22], front: 'S', zone: 'res', look: 'construction', name: 'ジュメイラの住宅予備地 A' },
    { id: 'r28', cell: [4, 23], front: 'S', zone: 'res', look: 'construction', name: 'ジュメイラの住宅予備地 B' },
    { id: 'r29', cell: [4, 27], front: 'S', zone: 'res', look: 'construction', name: 'ジュメイラの住宅予備地 C' },
    { id: 'r30', cell: [4, 25], front: 'S', zone: 'res', look: 'construction', name: 'ジュメイラの住宅予備地 D' },
    { id: 'r31', cell: [4, 28], front: 'S', zone: 'res', look: 'construction', name: 'ジュメイラの住宅予備地 E' },
    { id: 'r32', cell: [5, 22], front: 'S', zone: 'res', look: 'construction', name: 'ジュメイラの住宅予備地 F' },
    { id: 'r33', cell: [5, 23], front: 'S', zone: 'res', look: 'construction', name: 'ジュメイラの住宅予備地 G' },
    { id: 'r34', cell: [5, 24], front: 'S', zone: 'res', look: 'construction', name: 'ジュメイラの住宅予備地 H' },
    { id: 'r35', cell: [5, 25], front: 'S', zone: 'res', look: 'construction', name: 'ジュメイラの住宅予備地 I' },
    { id: 'r36', cell: [5, 27], front: 'S', zone: 'res', look: 'construction', name: 'ジュメイラの住宅予備地 J' },
    { id: 'r37', cell: [5, 28], front: 'S', zone: 'res', look: 'construction', name: 'ジュメイラの住宅予備地 K' },
    { id: 'r38', cell: [7, 23], front: 'S', zone: 'res', look: 'construction', name: 'ジュメイラの住宅予備地 L' },
    { id: 'r39', cell: [7, 24], front: 'S', zone: 'res', look: 'construction', name: 'ジュメイラの住宅予備地 M' },
    { id: 'r40', cell: [7, 25], front: 'S', zone: 'res', look: 'construction', name: 'ジュメイラの住宅予備地 N' },
    { id: 'r41', cell: [7, 26], front: 'S', zone: 'res', look: 'construction', name: 'ジュメイラの住宅予備地 O' },
    { id: 'r42', cell: [7, 27], front: 'S', zone: 'res', look: 'construction', name: 'ジュメイラの住宅予備地 P' },
    { id: 'r43', cell: [9, 23], front: 'S', zone: 'res', look: 'construction', name: 'ジュメイラの住宅予備地 Q' },
    { id: 'r44', cell: [9, 24], front: 'S', zone: 'res', look: 'construction', name: 'ジュメイラの住宅予備地 R' },
    { id: 'r45', cell: [9, 25], front: 'S', zone: 'res', look: 'construction', name: 'ジュメイラの住宅予備地 S' },
    { id: 'r46', cell: [9, 26], front: 'S', zone: 'res', look: 'construction', name: 'ジュメイラの住宅予備地 T' },
  ],
  view: { x0: -820, x1: 860, z0: -660, z1: 520 },
  /* the fixed test cameras (window.__city.view('mid' / 'max')) look at Sheikh Zayed Road */
  benchViews: { mid: { tx: -260, tz: 0, span: 260 }, max: { tx: -260, tz: -20, span: 60 } },
  core: { x0: -800, x1: 840, z0: -660, z1: 500 },
  plan: { x0: -900, x1: 940, z0: -820, z1: 640 },
  /* the Gulf: [z, x], water lies WEST of it */
  coastW: [[-2400, -1150], [-900, -1060], [-300, -1010], [300, -1000], [900, -1040], [2400, -1100]],
  /* the generator's east shore: far outside the plan (see the header) */
  coast: [[-2400, 1500], [0, 1460], [2400, 1500]],
  /* Dubai Creek: [x, z] centre line */
  river: { pts: [[-2000, -650], [-900, -652], [-400, -636], [0, -610], [500, -580], [900, -560], [2000, -520]], w: 110, promenade: 8 },
  islands: [],
  canals: [],
  terrain: null,
  roads: [
    { v: -300, a: -560, b: 1400, cls: 'arterial', name: 'シェイク・ザーイド・ロード', boulevard: true },
    { v: -760, a: -560, b: 1400, cls: 'general', name: 'ジュメイラ・ロード' },
    { v: -560, a: -560, b: 1400, cls: 'general', name: 'アル・ワスル・ロード' },
    { v: 340, a: -560, b: 1400, cls: 'general', name: 'アル・ハイル・ロード' },
    { v: 60, a: -2000, b: -700, cls: 'general', name: 'デイラの南北の通り' },
    { h: -460, a: -900, b: 940, cls: 'general', name: 'アル・ファヒディ通り' },
    { h: -300, a: -900, b: 940, cls: 'general', name: '12 月 2 日通り' },
    { h: 60, a: -900, b: 940, cls: 'general', name: 'ファイナンシャル・センター・ロード' },
    { h: 400, a: -900, b: 940, cls: 'general', name: 'ムハンマド・ビン・ラーシド大通り' },
    { h: -760, a: -900, b: 940, cls: 'general', name: 'デイラの東西の通り' },
  ],
  curves: [],
  roadGraph: null,
  parks: [
    { name: 'ザビール・パーク', rect: [-180, -260, 0, -120], trees: 0.8, lawn: true },
    { name: 'ブルジュ・パーク', rect: [160, 470, 260, 540], trees: 0.6, lawn: true },
    { name: 'サファ・パーク', rect: [-720, 180, -600, 320], trees: 0.9, lawn: true },
    { name: 'クリーク沿いの公園', rect: [400, -540, 760, -515], trees: 0.7 },
  ],
  plazas: [],
  ports: [],
  rails: [],
  expressway: null,
  bridge: null,
  landmarks: [
    { id: 'burjKhalifa', name: 'ブルジュ・ハリファ', fn: 'burjKhalifa', at: [100, 470], rect: [60, 430, 140, 510], lodFeature: 3 },
    { id: 'emiratesTowers', name: 'エミレーツ・タワーズ', fn: 'emiratesTowers', at: [-370, -180], rect: [-410, -210, -330, -150], lodFeature: 3 },
  ],
  entities: [
    { id: 'ent.player', name: 'あなたの会社', rel: 'self', logo: '#c9a227', mark: 'キ' },
    { id: 'ent.player.person', name: 'あなた（個人）', rel: 'self-person' },
    { id: 'ent.rival.creek', name: 'クリーク・ホールディングス', rel: 'rival', logo: '#c0392b', mark: 'C' },
    { id: 'ent.bank.capitalia', name: 'キャピタリア中央銀行', rel: 'partner', logo: '#1f5fa8', mark: '銀' },
    { id: 'ent.exchange.dxb', name: 'ドバイ 証券取引所', rel: 'market' },
    { id: 'ent.ib.zabeel', name: 'ザビール・キャピタル', rel: 'partner', logo: '#6c3fa0', mark: 'Z' },
    { id: 'ent.re.jumeirah', name: 'ジュメイラ不動産', rel: 'partner', logo: '#1e8c6b', mark: 'J' },
    { id: 'ent.media', name: 'キャピタリア経済新聞', rel: 'media', logo: '#8a6d1f', mark: '経' },
  ],
  facilities: [
    { id: 'hq', name: '自社 ドバイ拠点', sub: 'キャピタリア・ホールディングス ドバイ', cat: 'own', type: 'hq', at: [-220, 0], min: [34, 34], entity: 'ent.player', fn: ['企業経営', '財務', '人事'] },
    { id: 'bank', name: '銀行', sub: 'キャピタリア中央銀行 ドバイ支店', cat: 'bank', type: 'bank', at: [-200, -360], min: [24, 24], entity: 'ent.bank.capitalia', fn: ['融資', '借入金の管理'] },
    { id: 'exchange', name: '証券取引所', sub: 'ドバイ 証券取引所', cat: 'exchange', type: 'exchange', at: [-200, 160], min: [28, 28], entity: 'ent.exchange.dxb', fn: ['株式売買', '信用取引', '空売り'] },
    { id: 'ib', name: '投資銀行', sub: 'ザビール・キャピタル', cat: 'ib', type: 'tower', at: [-380, 100], min: [32, 32], entity: 'ent.ib.zabeel', fn: ['M&A', 'IPO', '資金調達'] },
    { id: 're', name: '不動産会社', sub: 'ジュメイラ不動産', cat: 're', type: 'office', at: [-640, -100], min: [16, 16], entity: 'ent.re.jumeirah', fn: ['不動産投資', '物件管理'] },
    { id: 'rival1', name: '他社本社', sub: 'クリーク・ホールディングス', cat: 'rival', type: 'tower', at: [560, 300], min: [32, 32], entity: 'ent.rival.creek', fn: ['企業情報', '買収'] },
    { id: 'factory', name: '工場', sub: 'アル・クオズの工場', cat: 'factory', type: 'factory', at: [-100, 600], min: [34, 30], entity: 'ent.player', fn: ['生産', '設備投資'] },
    { id: 'station', name: '空港・駅', sub: 'デイラの駅', cat: 'station', type: 'public', at: [300, -760], min: [30, 26], entity: null, fn: ['都市間移動', '出張'] },
    { id: 'news', name: '新聞社', sub: 'キャピタリア経済新聞 ドバイ', cat: 'news', type: 'public', at: [400, -380], min: [28, 24], entity: 'ent.media', fn: ['経済ニュース'] },
  ],
};

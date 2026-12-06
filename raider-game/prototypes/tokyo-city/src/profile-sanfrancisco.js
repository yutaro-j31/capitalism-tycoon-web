/* =====================================================================
   City generation profile: SAN FRANCISCO (Phase 7, isolated prototype)
   Data only. Districts live in districts-sanfrancisco.js; the row-house types in assets-sf.js; the Transamerica Pyramid and the Ferry
   Building in assets-sanfrancisco.js. A compressed, re-composed north-east San Francisco (docs/PHASE7.md §2; no exact layout is claimed):
   - San Francisco Bay lies to the EAST (the generator's east shore): the Embarcadero runs along it, the Ferry Building at the foot of
     Market Street; the Pacific (about 10 km west in life) is not drawn;
   - Market Street runs diagonally from the Ferry Building to the south-west; the Financial District (the towers, the Transamerica
     Pyramid) north of it by the bay, South of Market (offices, old warehouses turned into lofts, newer towers) south of it;
   - Chinatown and North Beach north-west of the Financial District, Union Square and Civic Center further west, the Victorian row
     houses of the Western Addition and the Haight west of Van Ness Avenue, the Mission to the south, Pacific Heights and the Marina to
     the north-west, the stucco row houses of the western avenues beyond, old industry by the bay in the south-east (Dogpatch).
   San Francisco has no river through its centre: the generator's one river is put far outside the plan (not seen). The hills are
   not modelled (flat ground, like the other cities).
   Distances between districts are compressed (like the other cities); lots are not. Coordinates in metres: +x east, +z south. Traffic keeps right.
   ===================================================================== */
'use strict';
CE.PROFILES = CE.PROFILES || {};
CE.PROFILES.sanfrancisco = {
  id: 'sanfrancisco', name: 'サンフランシスコ', seed: 1776, layoutVersion: 'sanfrancisco-L1.0', schema: 2,
  gameCityId: 'sfo', /* rev85 CITIES id (explicit mapping, never guessed) */
  style: { regional: 'usa', drive: 'right' },
  vacantSites: [],
  /* future sites outside the plan (the outskirts grid): 14 industrial, 12 commercial, 20 residential (like the other cities) */
  reserveSites: [
    { id: 'r01', cell: [18, 22], front: 'S', zone: 'ind', look: 'yard', name: 'ドッグパッチ・物流予備地 A' },
    { id: 'r02', cell: [19, 22], front: 'S', zone: 'ind', look: 'yard', name: 'ドッグパッチ・物流予備地 B' },
    { id: 'r03', cell: [20, 22], front: 'S', zone: 'ind', look: 'yard', name: 'ドッグパッチ・物流予備地 C' },
    { id: 'r04', cell: [21, 22], front: 'S', zone: 'ind', look: 'yard', name: 'ドッグパッチ・物流予備地 D' },
    { id: 'r05', cell: [22, 22], front: 'S', zone: 'ind', look: 'yard', name: 'ドッグパッチ・物流予備地 E' },
    { id: 'r06', cell: [23, 22], front: 'S', zone: 'ind', look: 'yard', name: 'ドッグパッチ・物流予備地 F' },
    { id: 'r07', cell: [24, 22], front: 'S', zone: 'ind', look: 'yard', name: 'ドッグパッチ・物流予備地 G' },
    { id: 'r08', cell: [18, 23], front: 'S', zone: 'ind', look: 'yard', name: 'ドッグパッチ・物流予備地 H' },
    { id: 'r09', cell: [19, 23], front: 'S', zone: 'ind', look: 'yard', name: 'ドッグパッチ・物流予備地 I' },
    { id: 'r10', cell: [20, 23], front: 'S', zone: 'ind', look: 'yard', name: 'ドッグパッチ・物流予備地 J' },
    { id: 'r11', cell: [21, 23], front: 'S', zone: 'ind', look: 'yard', name: 'ドッグパッチ・物流予備地 K' },
    { id: 'r12', cell: [22, 23], front: 'S', zone: 'ind', look: 'yard', name: 'ドッグパッチ・物流予備地 L' },
    { id: 'r13', cell: [23, 23], front: 'S', zone: 'ind', look: 'yard', name: 'ドッグパッチ・物流予備地 M' },
    { id: 'r14', cell: [24, 23], front: 'S', zone: 'ind', look: 'yard', name: 'ドッグパッチ・物流予備地 N' },
    { id: 'r15', cell: [16, 3], front: 'S', zone: 'com', look: 'parking', name: 'フィッシャーマンズ・ワーフ・業務予備地 A' },
    { id: 'r16', cell: [17, 3], front: 'S', zone: 'com', look: 'parking', name: 'フィッシャーマンズ・ワーフ・業務予備地 B' },
    { id: 'r17', cell: [18, 3], front: 'S', zone: 'com', look: 'parking', name: 'フィッシャーマンズ・ワーフ・業務予備地 C' },
    { id: 'r18', cell: [19, 3], front: 'S', zone: 'com', look: 'parking', name: 'フィッシャーマンズ・ワーフ・業務予備地 D' },
    { id: 'r19', cell: [22, 3], front: 'S', zone: 'com', look: 'parking', name: 'フィッシャーマンズ・ワーフ・業務予備地 E' },
    { id: 'r20', cell: [21, 3], front: 'S', zone: 'com', look: 'parking', name: 'フィッシャーマンズ・ワーフ・業務予備地 F' },
    { id: 'r21', cell: [16, 4], front: 'S', zone: 'com', look: 'parking', name: 'フィッシャーマンズ・ワーフ・業務予備地 G' },
    { id: 'r22', cell: [17, 4], front: 'S', zone: 'com', look: 'parking', name: 'フィッシャーマンズ・ワーフ・業務予備地 H' },
    { id: 'r23', cell: [18, 4], front: 'S', zone: 'com', look: 'parking', name: 'フィッシャーマンズ・ワーフ・業務予備地 I' },
    { id: 'r24', cell: [19, 4], front: 'S', zone: 'com', look: 'parking', name: 'フィッシャーマンズ・ワーフ・業務予備地 J' },
    { id: 'r25', cell: [20, 4], front: 'S', zone: 'com', look: 'parking', name: 'フィッシャーマンズ・ワーフ・業務予備地 K' },
    { id: 'r26', cell: [21, 4], front: 'S', zone: 'com', look: 'parking', name: 'フィッシャーマンズ・ワーフ・業務予備地 L' },
    { id: 'r27', cell: [5, 22], front: 'S', zone: 'res', look: 'construction', name: '南と西の住宅予備地 A' },
    { id: 'r28', cell: [3, 18], front: 'S', zone: 'res', look: 'construction', name: '南と西の住宅予備地 B' },
    { id: 'r29', cell: [7, 22], front: 'S', zone: 'res', look: 'construction', name: '南と西の住宅予備地 C' },
    { id: 'r30', cell: [8, 22], front: 'S', zone: 'res', look: 'construction', name: '南と西の住宅予備地 D' },
    { id: 'r31', cell: [9, 22], front: 'S', zone: 'res', look: 'construction', name: '南と西の住宅予備地 E' },
    { id: 'r32', cell: [10, 22], front: 'S', zone: 'res', look: 'construction', name: '南と西の住宅予備地 F' },
    { id: 'r33', cell: [11, 22], front: 'S', zone: 'res', look: 'construction', name: '南と西の住宅予備地 G' },
    { id: 'r34', cell: [12, 22], front: 'S', zone: 'res', look: 'construction', name: '南と西の住宅予備地 H' },
    { id: 'r35', cell: [13, 22], front: 'S', zone: 'res', look: 'construction', name: '南と西の住宅予備地 I' },
    { id: 'r36', cell: [14, 22], front: 'S', zone: 'res', look: 'construction', name: '南と西の住宅予備地 J' },
    { id: 'r37', cell: [15, 22], front: 'S', zone: 'res', look: 'construction', name: '南と西の住宅予備地 K' },
    { id: 'r38', cell: [16, 22], front: 'S', zone: 'res', look: 'construction', name: '南と西の住宅予備地 L' },
    { id: 'r39', cell: [17, 22], front: 'S', zone: 'res', look: 'construction', name: '南と西の住宅予備地 M' },
    { id: 'r40', cell: [4, 9], front: 'S', zone: 'res', look: 'construction', name: '南と西の住宅予備地 N' },
    { id: 'r41', cell: [4, 10], front: 'S', zone: 'res', look: 'construction', name: '南と西の住宅予備地 O' },
    { id: 'r42', cell: [3, 16], front: 'S', zone: 'res', look: 'construction', name: '南と西の住宅予備地 P' },
    { id: 'r43', cell: [3, 17], front: 'S', zone: 'res', look: 'construction', name: '南と西の住宅予備地 Q' },
    { id: 'r44', cell: [4, 13], front: 'S', zone: 'res', look: 'construction', name: '南と西の住宅予備地 R' },
    { id: 'r45', cell: [4, 14], front: 'S', zone: 'res', look: 'construction', name: '南と西の住宅予備地 S' },
    { id: 'r46', cell: [4, 15], front: 'S', zone: 'res', look: 'construction', name: '南と西の住宅予備地 T' },
  ],
  view: { x0: -820, x1: 860, z0: -660, z1: 520 },
  /* the fixed test cameras (window.__city.view('mid' / 'max')) look at the Financial District */
  benchViews: { mid: { tx: 600, tz: -300, span: 260 }, max: { tx: 600, tz: -320, span: 60 } },
  core: { x0: -800, x1: 840, z0: -660, z1: 500 },
  plan: { x0: -900, x1: 940, z0: -820, z1: 640 },
  /* San Francisco Bay: [z, x], water lies EAST of it */
  coast: [[-2400, 1010], [-800, 990], [-250, 985], [300, 995], [900, 1020], [2400, 1060]],
  /* the generator's one river: far south of the plan and the outskirts (see the header) */
  river: { pts: [[-2000, 2700], [0, 2700], [2000, 2700]], w: 40, promenade: 4 },
  islands: [],
  canals: [],
  terrain: null,
  roads: [
    { v: 860, a: -900, b: 640, cls: 'arterial', name: 'エンバカデロ' },
    { v: -200, a: -1200, b: 900, cls: 'arterial', name: 'ヴァンネス・アベニュー', boulevard: true },
    { v: -600, a: -1200, b: 900, cls: 'general', name: 'ディビザデロ通り' },
    { v: 480, a: -900, b: -150, cls: 'general', name: 'モンゴメリー通り' },
    { h: -560, a: -900, b: 860, cls: 'general', name: 'ブロードウェイ' },
    { h: -400, a: -1200, b: 860, cls: 'general', name: 'カリフォルニア通り' },
    { h: -250, a: -1400, b: 480, cls: 'general', name: 'ギアリー通り' },
    { h: 560, a: -900, b: 860, cls: 'general', name: '24 番通り' },
  ],
  curves: [
    { name: 'マーケット通り', cls: 'arterial', pts: [[860, -260], [560, -20], [250, 220], [-60, 460], [-420, 760]] },
  ],
  roadGraph: null,
  parks: [
    { name: 'パンハンドル（ゴールデンゲート・パークへの細長い公園）', rect: [-900, -130, -620, -100], trees: 1.0 },
    { name: 'アラモ・スクエア', rect: [-560, -300, -490, -230], trees: 0.8, lawn: true },
    { name: 'ドロレス・パーク', rect: [-150, 380, -50, 470], trees: 0.7, lawn: true },
    { name: 'ヤーバ・ブエナ・ガーデンズ', rect: [420, 40, 490, 100], trees: 0.7, lawn: true },
    { name: 'ワシントン・スクエア', rect: [280, -720, 340, -660], trees: 0.8, lawn: true },
  ],
  plazas: [],
  ports: [],
  rails: [],
  expressway: null,
  bridge: null,
  landmarks: [
    { id: 'transamerica', name: 'トランスアメリカ・ピラミッド', fn: 'transamerica', at: [560, -460], rect: [535, -485, 585, -435], lodFeature: 3 },
    { id: 'ferryBuilding', name: 'フェリー・ビルディング', fn: 'ferryBuilding', at: [910, -260], rect: [890, -370, 935, -150], lodFeature: 3 },
  ],
  entities: [
    { id: 'ent.player', name: 'あなたの会社', rel: 'self', logo: '#c9a227', mark: 'キ' },
    { id: 'ent.player.person', name: 'あなた（個人）', rel: 'self-person' },
    { id: 'ent.rival.baygate', name: 'ベイゲート・ホールディングス', rel: 'rival', logo: '#c0392b', mark: 'B' },
    { id: 'ent.bank.capitalia', name: 'キャピタリア中央銀行', rel: 'partner', logo: '#1f5fa8', mark: '銀' },
    { id: 'ent.exchange.sfo', name: 'サンフランシスコ 証券取引所', rel: 'market' },
    { id: 'ent.ib.montgomery', name: 'モンゴメリー・キャピタル', rel: 'partner', logo: '#6c3fa0', mark: 'M' },
    { id: 'ent.re.mission', name: 'ミッション不動産', rel: 'partner', logo: '#1e8c6b', mark: 'R' },
    { id: 'ent.media', name: 'キャピタリア経済新聞', rel: 'media', logo: '#8a6d1f', mark: '経' },
  ],
  facilities: [
    { id: 'hq', name: '自社 サンフランシスコ拠点', sub: 'キャピタリア・ホールディングス サンフランシスコ', cat: 'own', type: 'hq', at: [660, -330], min: [34, 34], entity: 'ent.player', fn: ['企業経営', '財務', '人事'] },
    { id: 'bank', name: '銀行', sub: 'キャピタリア中央銀行 サンフランシスコ支店', cat: 'bank', type: 'bank', at: [420, -330], min: [24, 24], entity: 'ent.bank.capitalia', fn: ['融資', '借入金の管理'] },
    { id: 'exchange', name: '証券取引所', sub: 'サンフランシスコ 証券取引所', cat: 'exchange', type: 'exchange', at: [560, -300], min: [28, 28], entity: 'ent.exchange.sfo', fn: ['株式売買', '信用取引', '空売り'] },
    { id: 'ib', name: '投資銀行', sub: 'モンゴメリー・キャピタル', cat: 'ib', type: 'tower', at: [740, -200], min: [32, 32], entity: 'ent.ib.montgomery', fn: ['M&A', 'IPO', '資金調達'] },
    { id: 're', name: '不動産会社', sub: 'ミッション不動産', cat: 're', type: 'office', at: [40, 320], min: [16, 16], entity: 'ent.re.mission', fn: ['不動産投資', '物件管理'] },
    { id: 'rival1', name: '他社本社', sub: 'ベイゲート・ホールディングス', cat: 'rival', type: 'tower', at: [700, -60], min: [32, 32], entity: 'ent.rival.baygate', fn: ['企業情報', '買収'] },
    { id: 'factory', name: '工場', sub: 'ドッグパッチの工場', cat: 'factory', type: 'factory', at: [720, 590], min: [34, 30], entity: 'ent.player', fn: ['生産', '設備投資'] },
    { id: 'station', name: '空港・駅', sub: '4 番通り・キング通りの駅', cat: 'station', type: 'public', at: [620, 420], min: [30, 26], entity: null, fn: ['都市間移動', '出張'] },
    { id: 'news', name: '新聞社', sub: 'キャピタリア経済新聞 サンフランシスコ', cat: 'news', type: 'public', at: [60, -40], min: [28, 24], entity: 'ent.media', fn: ['経済ニュース'] },
  ],
};

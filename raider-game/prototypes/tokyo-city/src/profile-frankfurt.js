/* =====================================================================
   City generation profile: FRANKFURT (Phase 7, isolated prototype)
   Data only. Districts live in districts-frankfurt.js; the town-house and apartment types in assets-de.js; the Römer and the cathedral in
   assets-frankfurt.js. A compressed, re-composed central Frankfurt (docs/PHASE7.md §2; no exact layout is claimed):
   - the Main runs west-east through the city; the old town (Altstadt, Römerberg, the cathedral) on its north bank, Sachsenhausen
     (the museum embankment, the apple-wine quarter) on the south bank;
   - the Wallanlagen: the green belt on the line of the old walls (landscaped 1804-1812, about 5 km) around the inner city, drawn as three
     narrow parks; the banking district (Bankenviertel) on both sides of its western part (the Taunusanlage), where the towers stand;
   - the Innenstadt round the old town to the north and east, Westend north-west, the trade fair (Messe) further west, Nordend and Bornheim
     (Gründerzeit flats) north and east, the east harbour industry east along the river.
   No sea: the generator needs an EAST shore, put far outside the plan (not seen).
   Distances between districts are compressed (like the other cities); lots are not. Coordinates in metres: +x east, +z south. Traffic keeps right.
   ===================================================================== */
'use strict';
CE.PROFILES = CE.PROFILES || {};
CE.PROFILES.frankfurt = {
  id: 'frankfurt', name: 'フランクフルト', seed: 1372, layoutVersion: 'frankfurt-L1.0', schema: 2,
  gameCityId: 'fra', /* rev85 CITIES id (explicit mapping, never guessed) */
  style: { regional: 'de', drive: 'right' },
  vacantSites: [],
  /* future sites outside the plan (the outskirts grid): 14 industrial, 12 commercial, 20 residential (like the other cities) */
  reserveSites: [
    { id: 'r01', cell: [23, 0], front: 'S', zone: 'ind', look: 'yard', name: '東港・物流予備地 A' },
    { id: 'r02', cell: [23, 1], front: 'S', zone: 'ind', look: 'yard', name: '東港・物流予備地 B' },
    { id: 'r03', cell: [23, 2], front: 'S', zone: 'ind', look: 'yard', name: '東港・物流予備地 C' },
    { id: 'r04', cell: [23, 3], front: 'S', zone: 'ind', look: 'yard', name: '東港・物流予備地 D' },
    { id: 'r05', cell: [23, 4], front: 'S', zone: 'ind', look: 'yard', name: '東港・物流予備地 E' },
    { id: 'r06', cell: [23, 5], front: 'S', zone: 'ind', look: 'yard', name: '東港・物流予備地 F' },
    { id: 'r07', cell: [24, 0], front: 'S', zone: 'ind', look: 'yard', name: '東港・物流予備地 G' },
    { id: 'r08', cell: [24, 1], front: 'S', zone: 'ind', look: 'yard', name: '東港・物流予備地 H' },
    { id: 'r09', cell: [24, 2], front: 'S', zone: 'ind', look: 'yard', name: '東港・物流予備地 I' },
    { id: 'r10', cell: [24, 3], front: 'S', zone: 'ind', look: 'yard', name: '東港・物流予備地 J' },
    { id: 'r11', cell: [24, 4], half: 'w', front: 'S', zone: 'ind', look: 'yard', name: '東港・物流予備地 K' },
    { id: 'r12', cell: [24, 4], half: 'e', front: 'S', zone: 'ind', look: 'yard', name: '東港・物流予備地 L' },
    { id: 'r13', cell: [24, 5], half: 'w', front: 'S', zone: 'ind', look: 'yard', name: '東港・物流予備地 M' },
    { id: 'r14', cell: [24, 5], half: 'e', front: 'S', zone: 'ind', look: 'yard', name: '東港・物流予備地 N' },
    { id: 'r15', cell: [1, 10], front: 'S', zone: 'com', look: 'parking', name: 'メッセ西・商業予備地 A' },
    { id: 'r16', cell: [1, 11], front: 'S', zone: 'com', look: 'parking', name: 'メッセ西・商業予備地 B' },
    { id: 'r17', cell: [1, 13], front: 'S', zone: 'com', look: 'parking', name: 'メッセ西・商業予備地 C' },
    { id: 'r18', cell: [2, 10], front: 'S', zone: 'com', look: 'parking', name: 'メッセ西・商業予備地 D' },
    { id: 'r19', cell: [2, 11], front: 'S', zone: 'com', look: 'parking', name: 'メッセ西・商業予備地 E' },
    { id: 'r20', cell: [2, 12], front: 'S', zone: 'com', look: 'parking', name: 'メッセ西・商業予備地 F' },
    { id: 'r21', cell: [3, 10], front: 'S', zone: 'com', look: 'parking', name: 'メッセ西・商業予備地 G' },
    { id: 'r22', cell: [3, 11], front: 'S', zone: 'com', look: 'parking', name: 'メッセ西・商業予備地 H' },
    { id: 'r23', cell: [3, 12], front: 'S', zone: 'com', look: 'parking', name: 'メッセ西・商業予備地 I' },
    { id: 'r24', cell: [4, 10], front: 'S', zone: 'com', look: 'parking', name: 'メッセ西・商業予備地 J' },
    { id: 'r25', cell: [4, 11], front: 'S', zone: 'com', look: 'parking', name: 'メッセ西・商業予備地 K' },
    { id: 'r26', cell: [4, 12], front: 'S', zone: 'com', look: 'parking', name: 'メッセ西・商業予備地 L' },
    { id: 'r27', cell: [2, 6], front: 'S', zone: 'res', look: 'construction', name: 'ヴェストエンド・住宅予備地 A' },
    { id: 'r28', cell: [2, 7], front: 'S', zone: 'res', look: 'construction', name: 'ヴェストエンド・住宅予備地 B' },
    { id: 'r29', cell: [2, 8], front: 'S', zone: 'res', look: 'construction', name: 'ヴェストエンド・住宅予備地 C' },
    { id: 'r30', cell: [3, 6], front: 'S', zone: 'res', look: 'construction', name: 'ヴェストエンド・住宅予備地 D' },
    { id: 'r31', cell: [3, 7], front: 'S', zone: 'res', look: 'construction', name: 'ヴェストエンド・住宅予備地 E' },
    { id: 'r32', cell: [3, 8], front: 'S', zone: 'res', look: 'construction', name: 'ヴェストエンド・住宅予備地 F' },
    { id: 'r33', cell: [4, 6], front: 'S', zone: 'res', look: 'construction', name: 'ヴェストエンド・住宅予備地 G' },
    { id: 'r34', cell: [4, 7], front: 'S', zone: 'res', look: 'construction', name: 'ヴェストエンド・住宅予備地 H' },
    { id: 'r35', cell: [12, 4], front: 'S', zone: 'res', look: 'construction', name: 'ノルトエント・住宅予備地 A' },
    { id: 'r36', cell: [12, 5], front: 'S', zone: 'res', look: 'construction', name: 'ノルトエント・住宅予備地 B' },
    { id: 'r37', cell: [13, 4], front: 'S', zone: 'res', look: 'construction', name: 'ノルトエント・住宅予備地 C' },
    { id: 'r38', cell: [13, 5], front: 'S', zone: 'res', look: 'construction', name: 'ノルトエント・住宅予備地 D' },
    { id: 'r39', cell: [16, 4], front: 'S', zone: 'res', look: 'construction', name: 'ノルトエント・住宅予備地 E' },
    { id: 'r40', cell: [14, 5], front: 'S', zone: 'res', look: 'construction', name: 'ノルトエント・住宅予備地 F' },
    { id: 'r41', cell: [15, 4], front: 'S', zone: 'res', look: 'construction', name: 'ノルトエント・住宅予備地 G' },
    { id: 'r42', cell: [15, 5], front: 'S', zone: 'res', look: 'construction', name: 'ノルトエント・住宅予備地 H' },
    { id: 'r43', cell: [2, 18], front: 'S', zone: 'res', look: 'construction', name: 'ザクセンハウゼン・住宅予備地 A' },
    { id: 'r44', cell: [2, 19], front: 'S', zone: 'res', look: 'construction', name: 'ザクセンハウゼン・住宅予備地 B' },
    { id: 'r45', cell: [3, 18], front: 'S', zone: 'res', look: 'construction', name: 'ザクセンハウゼン・住宅予備地 C' },
    { id: 'r46', cell: [3, 19], front: 'S', zone: 'res', look: 'construction', name: 'ザクセンハウゼン・住宅予備地 D' },
  ],
  view: { x0: -820, x1: 860, z0: -660, z1: 520 },
  /* the fixed test cameras (window.__city.view('mid' / 'max')) look at the banking district */
  benchViews: { mid: { tx: -420, tz: -180, span: 260 }, max: { tx: -420, tz: -200, span: 60 } },
  core: { x0: -800, x1: 840, z0: -660, z1: 500 },
  plan: { x0: -900, x1: 940, z0: -820, z1: 640 },
  coast: [[-2400, 1500], [0, 1460], [2400, 1500]],
  /* the Main: [x, z] centre line, east to west in life (drawn west-east) */
  river: { pts: [[-2000, 230], [-1000, 200], [-500, 170], [0, 140], [400, 120], [800, 140], [1200, 190], [2000, 240]], w: 90, promenade: 8 },
  islands: [],
  canals: [],
  terrain: null,
  roads: [
    { h: -250, a: -900, b: 900, cls: 'general', name: 'ツァイル' },
    { h: -60, a: -1000, b: 1200, cls: 'general', name: 'ベルリナー通り' },
    { h: 60, a: -1200, b: 1400, cls: 'arterial', name: 'マインカイ（北岸）' },
    { h: 230, a: -1200, b: 1400, cls: 'general', name: 'シャウマインカイ（南岸）' },
    { v: -300, a: -1000, b: 60, cls: 'general', name: 'ノイエ・マインツァー通り' },
    { v: 300, a: -1200, b: 900, cls: 'arterial', name: 'クルト・シューマッハー通り' },
    { v: 0, a: 230, b: 1200, cls: 'general', name: 'シュバイツァー通り' },
    { v: -520, a: -1200, b: 60, cls: 'general', name: '西の環状' },
    { h: -480, a: -900, b: 900, cls: 'general', name: '北の環状' },
    { v: 700, a: -1200, b: 60, cls: 'general', name: '東の環状' },
  ],
  curves: [],
  roadGraph: null,
  parks: [
    { name: 'タウヌスアンラーゲ（緑地帯・西）', rect: [-480, -440, -430, 30], trees: 0.9 },
    { name: 'エッシェンハイマーアンラーゲ（緑地帯・北）', rect: [-430, -470, 660, -430], trees: 0.9 },
    { name: 'オーバーマインアンラーゲ（緑地帯・東）', rect: [620, -430, 670, 30], trees: 0.9 },
    { name: 'パルメンガルテン', rect: [-860, -760, -720, -640], trees: 1.0 },
    { name: 'マイン川岸の緑地（南岸）', rect: [-500, 200, 500, 225], trees: 0.6 },
  ],
  plazas: [],
  ports: [],
  rails: [],
  expressway: null,
  bridge: null,
  landmarks: [
    { id: 'roemer', name: 'レーマー（市庁舎）', fn: 'roemer', at: [40, -10], rect: [20, -30, 60, 10], lodFeature: 3 },
    { id: 'kaiserdom', name: '大聖堂', fn: 'kaiserdom', at: [200, -20], rect: [170, -50, 230, 10], lodFeature: 3 },
  ],
  entities: [
    { id: 'ent.player', name: 'あなたの会社', rel: 'self', logo: '#c9a227', mark: 'キ' },
    { id: 'ent.player.person', name: 'あなた（個人）', rel: 'self-person' },
    { id: 'ent.rival.mainland', name: 'マインラント・ホールディング', rel: 'rival', logo: '#c0392b', mark: 'M' },
    { id: 'ent.bank.capitalia', name: 'キャピタリア中央銀行', rel: 'partner', logo: '#1f5fa8', mark: '銀' },
    { id: 'ent.exchange.fra', name: 'フランクフルト 証券取引所', rel: 'market' },
    { id: 'ent.ib.taunus', name: 'タウヌス・キャピタル', rel: 'partner', logo: '#6c3fa0', mark: 'T' },
    { id: 'ent.re.westend', name: 'ヴェストエンド不動産', rel: 'partner', logo: '#1e8c6b', mark: 'W' },
    { id: 'ent.media', name: 'キャピタリア経済新聞', rel: 'media', logo: '#8a6d1f', mark: '経' },
  ],
  facilities: [
    { id: 'hq', name: '自社 フランクフルト拠点', sub: 'キャピタリア・ホールディングス フランクフルト', cat: 'own', type: 'hq', at: [-380, -300], min: [34, 34], entity: 'ent.player', fn: ['企業経営', '財務', '人事'] },
    { id: 'bank', name: '銀行', sub: 'キャピタリア中央銀行 フランクフルト支店', cat: 'bank', type: 'bank', at: [-360, -100], min: [24, 24], entity: 'ent.bank.capitalia', fn: ['融資', '借入金の管理'] },
    { id: 'exchange', name: '証券取引所', sub: 'フランクフルト 証券取引所', cat: 'exchange', type: 'exchange', at: [60, -320], min: [28, 28], entity: 'ent.exchange.fra', fn: ['株式売買', '信用取引', '空売り'] },
    { id: 'ib', name: '投資銀行', sub: 'タウヌス・キャピタル', cat: 'ib', type: 'tower', at: [-600, -200], min: [32, 32], entity: 'ent.ib.taunus', fn: ['M&A', 'IPO', '資金調達'] },
    { id: 're', name: '不動産会社', sub: 'ヴェストエンド不動産', cat: 're', type: 'office', at: [-700, -560], min: [16, 16], entity: 'ent.re.westend', fn: ['不動産投資', '物件管理'] },
    { id: 'rival1', name: '他社本社', sub: 'マインラント・ホールディング', cat: 'rival', type: 'tower', at: [-640, -380], min: [32, 32], entity: 'ent.rival.mainland', fn: ['企業情報', '買収'] },
    { id: 'factory', name: '工場', sub: '東港の工場', cat: 'factory', type: 'factory', at: [860, -60], min: [34, 30], entity: 'ent.player', fn: ['生産', '設備投資'] },
    { id: 'station', name: '空港・駅', sub: '中央駅', cat: 'station', type: 'public', at: [-760, -40], min: [30, 26], entity: null, fn: ['都市間移動', '出張'] },
    { id: 'news', name: '新聞社', sub: 'キャピタリア経済新聞 フランクフルト', cat: 'news', type: 'public', at: [200, -300], min: [28, 24], entity: 'ent.media', fn: ['経済ニュース'] },
  ],
};

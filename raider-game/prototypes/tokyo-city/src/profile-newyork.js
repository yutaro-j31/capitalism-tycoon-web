/* =====================================================================
   City generation profile: NEW YORK (Phase 6A, isolated prototype)
   Data only. Districts live in districts-newyork.js, landmarks in assets-newyork.js.
   The plan is a compressed, re-composed Manhattan + the Brooklyn / Queens waterfront (docs/PHASE6A.md §2):
   - the island's long axis is laid along the screen's z axis (north = -z). Real Manhattan's street grid runs ~29° east of
     true north; here the whole island is turned by that angle, so the avenues stay parallel to the shores as they do on site.
   - real block proportions are kept (streets every ~80 m, avenues ~180-270 m apart) but only part of the avenues are drawn:
     like Tokyo, distances between districts are compressed, lots are not.
   Coordinates in metres: +x east, +z south.
   ===================================================================== */
'use strict';
CE.PROFILES = CE.PROFILES || {};
CE.PROFILES.newyork = {
  id: 'newyork', name: 'ニューヨーク', seed: 1811, layoutVersion: 'newyork-L1.0', schema: 2,
  gameCityId: 'nyc', /* rev85 CITIES id (explicit mapping, never guessed) */
  style: { regional: 'usa', drive: 'right' },
  vacantSites: [],
  /* tier 3 (Phase 5E mechanism): whole outskirts blocks for rev85's large New York sites (1,500-7,500 m²). Cells were enumerated
     with the generator's own check (dry land, no through road / rail, outside the plan); none fits north Manhattan (avenues every block).
     r04 / r17 / r35 / r38 / r44 were moved off blocks that the outskirts pass makes a park (found by tests/qa6a.js N01). */
  reserveSites: [
    /* industrial (ind): Long Island City / Queens, along the creek-side industrial belt (rev85 zoning: 1 in 4 sites) */
    { id: 'r01', cell: [20, 8], front: 'S', zone: 'ind', look: 'yard', name: 'クイーンズ・物流予備地 A' },
    { id: 'r02', cell: [22, 8], front: 'S', zone: 'ind', look: 'yard', name: 'クイーンズ・物流予備地 B' },
    { id: 'r03', cell: [23, 8], front: 'S', zone: 'ind', look: 'yard', name: 'クイーンズ・物流予備地 C' },
    { id: 'r04', cell: [23, 4], front: 'S', zone: 'ind', look: 'yard', name: 'クイーンズ・物流予備地 D' },
    { id: 'r05', cell: [22, 7], front: 'S', zone: 'ind', look: 'yard', name: 'クイーンズ・物流予備地 E' },
    { id: 'r06', cell: [23, 7], front: 'S', zone: 'ind', look: 'yard', name: 'クイーンズ・物流予備地 F' },
    { id: 'r07', cell: [20, 6], front: 'S', zone: 'ind', look: 'yard', name: 'クイーンズ・物流予備地 G' },
    { id: 'r08', cell: [22, 6], front: 'S', zone: 'ind', look: 'yard', name: 'クイーンズ・物流予備地 H' },
    { id: 'r09', cell: [23, 6], front: 'S', zone: 'ind', look: 'yard', name: 'クイーンズ・物流予備地 I' },
    { id: 'r10', cell: [24, 8], front: 'S', zone: 'ind', look: 'yard', name: 'クイーンズ・物流予備地 J' },
    { id: 'r11', cell: [24, 9], front: 'S', zone: 'ind', look: 'yard', name: 'クイーンズ・物流予備地 K' },
    { id: 'r12', cell: [24, 10], front: 'S', zone: 'ind', look: 'yard', name: 'クイーンズ・物流予備地 L' },
    { id: 'r13', cell: [20, 5], front: 'S', zone: 'ind', look: 'yard', name: 'クイーンズ・物流予備地 M' },
    { id: 'r14', cell: [22, 5], front: 'S', zone: 'ind', look: 'yard', name: 'クイーンズ・物流予備地 N' },
    /* commercial (com): Queens Plaza side and Downtown Brooklyn side */
    { id: 'r15', cell: [23, 5], front: 'S', zone: 'com', look: 'parking', name: 'クイーンズ・商業予備地 A' },
    { id: 'r16', cell: [24, 7], front: 'S', zone: 'com', look: 'parking', name: 'クイーンズ・商業予備地 B' },
    { id: 'r17', cell: [24, 4], front: 'S', zone: 'com', look: 'parking', name: 'クイーンズ・商業予備地 C' },
    { id: 'r18', cell: [24, 5], front: 'S', zone: 'com', look: 'parking', name: 'クイーンズ・商業予備地 D' },
    { id: 'r19', cell: [20, 4], front: 'S', zone: 'com', look: 'parking', name: 'クイーンズ・商業予備地 E' },
    { id: 'r20', cell: [22, 4], front: 'S', zone: 'com', look: 'parking', name: 'クイーンズ・商業予備地 F' },
    { id: 'r21', cell: [24, 14], front: 'S', zone: 'com', look: 'parking', name: 'ブルックリン・商業予備地 A' },
    { id: 'r22', cell: [24, 15], front: 'S', zone: 'com', look: 'parking', name: 'ブルックリン・商業予備地 B' },
    { id: 'r23', cell: [24, 17], front: 'S', zone: 'com', look: 'parking', name: 'ブルックリン・商業予備地 C' },
    { id: 'r24', cell: [24, 18], front: 'S', zone: 'com', look: 'parking', name: 'ブルックリン・商業予備地 D' },
    { id: 'r25', cell: [24, 19], front: 'S', zone: 'com', look: 'parking', name: 'ブルックリン・商業予備地 E' },
    { id: 'r26', cell: [23, 20], front: 'S', zone: 'com', look: 'parking', name: 'ブルックリン・商業予備地 F' },
    /* residential (res): brownstone Brooklyn, south of the plan (rev85 zoning: 2 in 4 sites) */
    { id: 'r27', cell: [20, 20], front: 'S', zone: 'res', look: 'construction', name: 'ブルックリン・住宅予備地 A' },
    { id: 'r28', cell: [20, 21], front: 'S', zone: 'res', look: 'construction', name: 'ブルックリン・住宅予備地 B' },
    { id: 'r29', cell: [20, 22], front: 'S', zone: 'res', look: 'construction', name: 'ブルックリン・住宅予備地 C' },
    { id: 'r30', cell: [22, 20], front: 'S', zone: 'res', look: 'construction', name: 'ブルックリン・住宅予備地 D' },
    { id: 'r31', cell: [22, 21], front: 'S', zone: 'res', look: 'construction', name: 'ブルックリン・住宅予備地 E' },
    { id: 'r32', cell: [22, 22], front: 'S', zone: 'res', look: 'construction', name: 'ブルックリン・住宅予備地 F' },
    { id: 'r33', cell: [20, 23], front: 'S', zone: 'res', look: 'construction', name: 'ブルックリン・住宅予備地 G' },
    { id: 'r34', cell: [22, 23], front: 'S', zone: 'res', look: 'construction', name: 'ブルックリン・住宅予備地 H' },
    { id: 'r35', cell: [24, 23], front: 'S', zone: 'res', look: 'construction', name: 'ブルックリン・住宅予備地 I' },
    { id: 'r36', cell: [23, 22], front: 'S', zone: 'res', look: 'construction', name: 'ブルックリン・住宅予備地 J' },
    { id: 'r37', cell: [23, 23], front: 'S', zone: 'res', look: 'construction', name: 'ブルックリン・住宅予備地 K' },
    { id: 'r38', cell: [24, 24], front: 'S', zone: 'res', look: 'construction', name: 'ブルックリン・住宅予備地 L' },
    { id: 'r39', cell: [22, 24], front: 'S', zone: 'res', look: 'construction', name: 'ブルックリン・住宅予備地 M' },
    { id: 'r40', cell: [23, 24], front: 'S', zone: 'res', look: 'construction', name: 'ブルックリン・住宅予備地 N' },
    { id: 'r41', cell: [24, 20], front: 'S', zone: 'res', look: 'construction', name: 'ブルックリン・住宅予備地 O' },
    { id: 'r42', cell: [24, 21], front: 'S', zone: 'res', look: 'construction', name: 'ブルックリン・住宅予備地 P' },
    { id: 'r43', cell: [24, 22], front: 'S', zone: 'res', look: 'construction', name: 'ブルックリン・住宅予備地 Q' },
    { id: 'r44', cell: [22, 26], front: 'S', zone: 'res', look: 'construction', name: 'ブルックリン・住宅予備地 R' },
    { id: 'r45', cell: [22, 25], front: 'S', zone: 'res', look: 'construction', name: 'ブルックリン・住宅予備地 S' },
    { id: 'r46', cell: [23, 25], front: 'S', zone: 'res', look: 'construction', name: 'ブルックリン・住宅予備地 T' },
  ],
  view: { x0: -420, x1: 640, z0: -400, z1: 420 },
  core: { x0: -380, x1: 520, z0: -330, z1: 400 },
  plan: { x0: -520, x1: 820, z0: -440, z1: 470 },
  /* East River / Upper Bay shore of Manhattan: [z, x], water lies EAST of it (Brooklyn and Queens are islands in that water) */
  coast: [[-2000, 190], [-420, 190], [-300, 186], [-150, 178], [0, 168], [120, 160], [220, 146], [300, 118], [360, 70], [410, 10], [450, -60], [2000, -60]],
  /* Hudson shore: [z, x], water lies WEST of it (generator: coastW) */
  coastW: [[-2000, -400], [-420, -400], [-250, -396], [-60, -392], [100, -386], [220, -372], [300, -350], [360, -310], [410, -240], [450, -150], [2000, -60]],
  /* Harlem River: north of the drawn plan (the generator needs one cross river; it stays off the map) */
  river: { pts: [[-2000, -1300], [2000, -1300]], w: 30, promenade: 7 },
  islands: [
    { id: 'brooklyn', name: 'ブルックリン', x0: 340, x1: 1600, z0: -130, z1: 1600 },
    { id: 'queens', name: 'クイーンズ（ロングアイランドシティ）', x0: 340, x1: 1600, z0: -1600, z1: -175 },
  ],
  canals: [],
  terrain: null,
  /* arterial skeleton. v = an avenue (north-south), h = a crosstown street. The island's own street grid comes from the districts' local roads. */
  roads: [
    { v: -350, a: -2000, b: 330, cls: 'arterial', name: 'ウエストサイド・ハイウェイ' },
    { v: -270, a: -2000, b: 380, cls: 'general', name: '10番街' },
    { v: -190, a: -2000, b: 400, cls: 'general', name: '8番街' },
    { v: -112, a: -130, b: 420, cls: 'arterial', name: '6番街' },
    { v: -40, a: -2000, b: 420, cls: 'arterial', name: '5番街' },
    { v: 40, a: -2000, b: 360, cls: 'general', name: 'パーク街' },
    { v: 110, a: -2000, b: 260, cls: 'general', name: '3番街' },
    { h: -330, a: 'coastW', b: 'coast', cls: 'general', name: '86丁目' },
    { h: -230, a: 'coastW', b: 'coast', cls: 'general', name: '72丁目' },
    { h: -125, a: 'coastW', b: 'coast', cls: 'arterial', name: '57丁目' },
    { h: -20, a: 'coastW', b: 'coast', cls: 'arterial', name: '42丁目' },
    { h: 45, a: 'coastW', b: 'coast', cls: 'general', name: '34丁目' },
    { h: 110, a: 'coastW', b: 'coast', cls: 'general', name: '23丁目' },
    { h: 165, a: 'coastW', b: 'coast', cls: 'arterial', name: '14丁目' },
    { h: 235, a: 'coastW', b: 'coast', cls: 'general', name: 'ハウストン通り' },
    { h: 300, a: 'coastW', b: 'coast', cls: 'local', name: 'キャナル通り' },
    /* Brooklyn and Queens */
    { v: 470, a: -2000, b: 2000, cls: 'general', name: 'ブルックリン・クイーンズ大通り' },
    { v: 640, a: -2000, b: 2000, cls: 'general', name: 'フラットブッシュ街' },
    { h: 160, a: 360, b: 2000, cls: 'general', name: 'アトランティック街' },
    { h: -320, a: 360, b: 2000, cls: 'general', name: 'クイーンズ大通り' },
  ],
  /* Broadway: the old diagonal across the grid (Bowling Green -> Flatiron at 5th Ave -> Herald Sq at 6th -> Times Sq at 7th -> Columbus Circle at 8th) */
  curves: [
    { name: 'ブロードウェイ', cls: 'general', pts: [[-60, 430], [-70, 330], [-58, 200], [-40, 110], [-112, 45], [-150, -20], [-190, -125], [-240, -240], [-280, -440]] },
    { name: 'ウォール街', cls: 'local', pts: [[-64, 385], [-10, 392], [30, 380]] },
  ],
  parks: [
    { name: 'セントラルパーク', rect: [-178, -440, -52, -142], trees: 1.5, pond: [-112, -300, 16], lawn: true },
    { name: 'ワシントン・スクエア', rect: [-82, 196, -50, 222], fountain: [-66, 209] },
    { name: 'バッテリー・パーク', rect: [-150, 404, -60, 440], trees: 0.8, lawn: true },
    { name: 'ブライアント・パーク', rect: [-104, -14, -60, 10], trees: 1 },
    { name: 'ブルックリン・ブリッジ・パーク', rect: [348, 280, 380, 420], trees: 0.7, lawn: true },
  ],
  plazas: [{ name: 'タイムズスクエア', rect: [-160, -40, -142, -22] }],
  ports: [
    { edge: 'island', island: 'brooklyn', z0: 180, z1: 260, n: 3, dir: -1 },
  ],
  rails: [],
  expressway: null,
  bridge: null,
  landmarks: [],
  entities: [
    { id: 'ent.player', name: 'あなたの会社', rel: 'self', logo: '#c9a227', mark: 'キ' },
    { id: 'ent.player.person', name: 'あなた（個人）', rel: 'self-person' },
    { id: 'ent.rival.hudson', name: 'ハドソン・ホールディングス', rel: 'rival', logo: '#c0392b', mark: 'H' },
    { id: 'ent.bank.capitalia', name: 'キャピタリア中央銀行', rel: 'partner', logo: '#1f5fa8', mark: '銀' },
    { id: 'ent.exchange.ny', name: 'NY 証券取引所', rel: 'market' },
    { id: 'ent.ib.wall', name: 'ウォール街キャピタル', rel: 'partner', logo: '#6c3fa0', mark: 'W' },
    { id: 'ent.re.brooklyn', name: 'ブルックリン・エステート', rel: 'partner', logo: '#1e8c6b', mark: 'B' },
    { id: 'ent.media', name: 'キャピタリア経済新聞', rel: 'media', logo: '#8a6d1f', mark: '経' },
  ],
  /* the game's buildings in New York (default placement only; the game's own state decides where a facility is) */
  facilities: [
    { id: 'hq', name: '自社 NY 拠点', sub: 'キャピタリア・ホールディングス NY', cat: 'own', type: 'hq', at: [-75, -60], min: [36, 36], entity: 'ent.player', fn: ['企業経営', '財務', '人事'] },
    { id: 'bank', name: '銀行', sub: 'キャピタリア中央銀行 NY 支店', cat: 'bank', type: 'bank', at: [0, 80], min: [24, 24], entity: 'ent.bank.capitalia', fn: ['融資', '借入金の管理'] },
    { id: 'exchange', name: '証券取引所', sub: 'NY 証券取引所', cat: 'exchange', type: 'exchange', at: [-20, 370], min: [30, 30], entity: 'ent.exchange.ny', fn: ['株式売買', '信用取引', '空売り'] },
    { id: 'ib', name: '投資銀行', sub: 'ウォール街キャピタル', cat: 'ib', type: 'tower', at: [-110, 350], min: [32, 32], entity: 'ent.ib.wall', fn: ['M&A', 'IPO', '資金調達'] },
    { id: 're', name: '不動産会社', sub: 'ブルックリン・エステート', cat: 're', type: 'office', at: [420, 120], min: [16, 16], entity: 'ent.re.brooklyn', fn: ['不動産投資', '物件管理'] },
    { id: 'rival1', name: '他社本社', sub: 'ハドソン・ホールディングス', cat: 'rival', type: 'tower', at: [-230, 0], min: [34, 34], entity: 'ent.rival.hudson', fn: ['企業情報', '買収'] },
    { id: 'factory', name: '工場', sub: 'ブルックリン工場', cat: 'factory', type: 'factory', at: [560, 330], min: [34, 30], entity: 'ent.player', fn: ['生産', '設備投資'] },
    { id: 'station', name: '空港・駅', sub: 'グランド・セントラル駅', cat: 'station', type: 'public', at: [40, -40], min: [30, 26], entity: null, fn: ['都市間移動', '出張'] },
    { id: 'news', name: '新聞社', sub: 'キャピタリア経済新聞 NY', cat: 'news', type: 'public', at: [-150, -70], min: [28, 26], entity: 'ent.media', fn: ['経済ニュース'] },
  ],
};

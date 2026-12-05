/* =====================================================================
   City generation profile: SAPPORO (Phase 7, isolated prototype)
   Data only. Districts live in districts-sapporo.js; the TV tower and the clock tower in assets-sapporo.js; ordinary buildings are the
   shared Japanese kit. A compressed, re-composed central Sapporo (docs/PHASE7.md §2; no exact layout is claimed):
   - the 1871 grid: addresses north / south of Odori Park and east / west of the Sosei River; the centre is a regular grid of square blocks;
   - Odori Park: the long green strip across the centre (east-west), the TV tower at its east end; the Sosei River (a man-made channel,
     north-south) is drawn as a boulevard with a green median: the generator has one river, and that is the Toyohira;
   - the Toyohira River runs from the south-west to the north-east, south-east of the centre; Nakajima Park on its west bank;
   - Sapporo Station with its towers (JR Tower, ONE Sapporo Station Tower) north of Odori, Susukino (the entertainment district) south;
   - housing to the west (Maruyama), the north (around Hokkaido University) and the south; older industry east of the Sosei.
   The sea (Ishikari Bay) is far to the north in life; the generator needs an EAST shore: it is put far outside the plan (not seen).
   Distances between districts are compressed (like the other cities); lots are not. Coordinates in metres: +x east, +z south. Traffic keeps left.
   ===================================================================== */
'use strict';
CE.PROFILES = CE.PROFILES || {};
CE.PROFILES.sapporo = {
  id: 'sapporo', name: '札幌', seed: 1871, layoutVersion: 'sapporo-L1.0', schema: 2,
  gameCityId: 'spk', /* rev85 CITIES id (explicit mapping, never guessed) */
  style: { regional: 'japan', drive: 'left' },
  vacantSites: [],
  /* 46 large reserve sites (ind 14 at Naebo, com 12 in the south, res 20 in the north), chosen with the generator's checks */
  reserveSites: [
    { id: 'r01', cell: [19, 0], front: 'S', zone: 'ind', look: 'yard', name: '苗穂・物流予備地 A' },
    { id: 'r02', cell: [19, 1], front: 'S', zone: 'ind', look: 'yard', name: '苗穂・物流予備地 B' },
    { id: 'r03', cell: [19, 2], front: 'S', zone: 'ind', look: 'yard', name: '苗穂・物流予備地 C' },
    { id: 'r04', cell: [19, 3], front: 'S', zone: 'ind', look: 'yard', name: '苗穂・物流予備地 D' },
    { id: 'r05', cell: [21, 2], front: 'S', zone: 'ind', look: 'yard', name: '苗穂・物流予備地 E' },
    { id: 'r06', cell: [19, 5], front: 'S', zone: 'ind', look: 'yard', name: '苗穂・物流予備地 F' },
    { id: 'r07', cell: [21, 0], front: 'S', zone: 'ind', look: 'yard', name: '苗穂・物流予備地 G' },
    { id: 'r08', cell: [21, 3], front: 'S', zone: 'ind', look: 'yard', name: '苗穂・物流予備地 H' },
    { id: 'r09', cell: [20, 1], front: 'S', zone: 'ind', look: 'yard', name: '苗穂・物流予備地 I' },
    { id: 'r10', cell: [20, 2], front: 'S', zone: 'ind', look: 'yard', name: '苗穂・物流予備地 J' },
    { id: 'r11', cell: [20, 3], front: 'S', zone: 'ind', look: 'yard', name: '苗穂・物流予備地 K' },
    { id: 'r12', cell: [20, 4], front: 'S', zone: 'ind', look: 'yard', name: '苗穂・物流予備地 L' },
    { id: 'r13', cell: [20, 5], front: 'S', zone: 'ind', look: 'yard', name: '苗穂・物流予備地 M' },
    { id: 'r14', cell: [21, 1], front: 'S', zone: 'ind', look: 'yard', name: '苗穂・物流予備地 N' },
    { id: 'r15', cell: [11, 25], front: 'S', zone: 'com', look: 'parking', name: '南・商業予備地 A' },
    { id: 'r16', cell: [11, 26], front: 'S', zone: 'com', look: 'parking', name: '南・商業予備地 B' },
    { id: 'r17', cell: [15, 25], front: 'S', zone: 'com', look: 'parking', name: '南・商業予備地 C' },
    { id: 'r18', cell: [12, 25], front: 'S', zone: 'com', look: 'parking', name: '南・商業予備地 D' },
    { id: 'r19', cell: [12, 26], front: 'S', zone: 'com', look: 'parking', name: '南・商業予備地 E' },
    { id: 'r20', cell: [12, 27], front: 'S', zone: 'com', look: 'parking', name: '南・商業予備地 F' },
    { id: 'r21', cell: [13, 25], front: 'S', zone: 'com', look: 'parking', name: '南・商業予備地 G' },
    { id: 'r22', cell: [13, 26], front: 'S', zone: 'com', look: 'parking', name: '南・商業予備地 H' },
    { id: 'r23', cell: [13, 27], front: 'S', zone: 'com', look: 'parking', name: '南・商業予備地 I' },
    { id: 'r24', cell: [14, 25], front: 'S', zone: 'com', look: 'parking', name: '南・商業予備地 J' },
    { id: 'r25', cell: [14, 26], front: 'S', zone: 'com', look: 'parking', name: '南・商業予備地 K' },
    { id: 'r26', cell: [14, 27], front: 'S', zone: 'com', look: 'parking', name: '南・商業予備地 L' },
    { id: 'r27', cell: [0, 0], front: 'S', zone: 'res', look: 'construction', name: '北・住宅予備地 A' },
    { id: 'r28', cell: [0, 1], front: 'S', zone: 'res', look: 'construction', name: '北・住宅予備地 B' },
    { id: 'r29', cell: [0, 2], front: 'S', zone: 'res', look: 'construction', name: '北・住宅予備地 C' },
    { id: 'r30', cell: [0, 3], front: 'S', zone: 'res', look: 'construction', name: '北・住宅予備地 D' },
    { id: 'r31', cell: [1, 0], front: 'S', zone: 'res', look: 'construction', name: '北・住宅予備地 E' },
    { id: 'r32', cell: [1, 1], front: 'S', zone: 'res', look: 'construction', name: '北・住宅予備地 F' },
    { id: 'r33', cell: [1, 2], front: 'S', zone: 'res', look: 'construction', name: '北・住宅予備地 G' },
    { id: 'r34', cell: [1, 3], front: 'S', zone: 'res', look: 'construction', name: '北・住宅予備地 H' },
    { id: 'r35', cell: [2, 0], front: 'S', zone: 'res', look: 'construction', name: '北・住宅予備地 I' },
    { id: 'r36', cell: [5, 0], front: 'S', zone: 'res', look: 'construction', name: '北・住宅予備地 J' },
    { id: 'r37', cell: [2, 2], front: 'S', zone: 'res', look: 'construction', name: '北・住宅予備地 K' },
    { id: 'r38', cell: [2, 3], front: 'S', zone: 'res', look: 'construction', name: '北・住宅予備地 L' },
    { id: 'r39', cell: [3, 0], front: 'S', zone: 'res', look: 'construction', name: '北・住宅予備地 M' },
    { id: 'r40', cell: [3, 1], front: 'S', zone: 'res', look: 'construction', name: '北・住宅予備地 N' },
    { id: 'r41', cell: [3, 2], front: 'S', zone: 'res', look: 'construction', name: '北・住宅予備地 O' },
    { id: 'r42', cell: [3, 3], front: 'S', zone: 'res', look: 'construction', name: '北・住宅予備地 P' },
    { id: 'r43', cell: [4, 0], front: 'S', zone: 'res', look: 'construction', name: '北・住宅予備地 Q' },
    { id: 'r44', cell: [4, 1], front: 'S', zone: 'res', look: 'construction', name: '北・住宅予備地 R' },
    { id: 'r45', cell: [4, 2], front: 'S', zone: 'res', look: 'construction', name: '北・住宅予備地 S' },
    { id: 'r46', cell: [4, 3], front: 'S', zone: 'res', look: 'construction', name: '北・住宅予備地 T' },
  ],
  view: { x0: -820, x1: 860, z0: -660, z1: 520 },
  /* the fixed test cameras (window.__city.view('mid' / 'max')) look at the station towers */
  benchViews: { mid: { tx: -40, tz: -540, span: 260 }, max: { tx: -60, tz: -580, span: 60 } },
  core: { x0: -800, x1: 840, z0: -660, z1: 500 },
  plan: { x0: -900, x1: 940, z0: -820, z1: 640 },
  /* the generator's east shore: far outside the plan (see the header) */
  coast: [[-2400, 1500], [0, 1460], [2400, 1500]],
  /* the Toyohira River: [x, z] centre line, south-west to north-east */
  river: { pts: [[-2000, 1400], [-900, 1080], [-400, 880], [0, 700], [300, 520], [560, 260], [760, 20], [980, -260], [1300, -640], [2000, -1300]], w: 70, promenade: 8 },
  islands: [],
  canals: [],
  terrain: null,
  roads: [
    { v: 0, a: -1400, b: 900, cls: 'arterial', name: '創成川通', boulevard: true },
    { v: -200, a: -1400, b: 900, cls: 'arterial', name: '札幌駅前通' },
    { v: -420, a: -1400, b: 900, cls: 'general', name: '西 7 丁目通' },
    { v: -640, a: -1400, b: 900, cls: 'general', name: '西 11 丁目通' },
    { v: 260, a: -1400, b: 700, cls: 'general', name: '東 4 丁目通' },
    { h: -34, a: -900, b: 900, cls: 'general', name: '大通（北）' },
    { h: 34, a: -900, b: 900, cls: 'general', name: '大通（南）' },
    { h: -480, a: -900, b: 1000, cls: 'general', name: '北 5 条通' },
    { h: 250, a: -900, b: 600, cls: 'general', name: '南 4 条通' },
    { h: -760, a: -900, b: 1200, cls: 'general', name: '北 8 条通' },
  ],
  curves: [],
  roadGraph: null,
  parks: [
    { name: '大通公園', rect: [-760, -22, -10, 22], trees: 0.8, lawn: true },
    { name: '中島公園', rect: [-340, 560, -160, 730], trees: 0.9, pond: [-250, 640, 18] },
    { name: '北大植物園', rect: [-560, -420, -460, -320], trees: 1.0 },
    { name: '円山公園', rect: [-1000, -200, -860, -60], trees: 1.0 },
  ],
  plazas: [],
  ports: [],
  rails: [],
  expressway: null,
  bridge: null,
  landmarks: [
    { id: 'sapporoTvTower', name: 'さっぽろテレビ塔', fn: 'sapporoTvTower', at: [-40, 0], rect: [-56, -16, -24, 16], lodFeature: 3 },
    { id: 'sapporoClockTower', name: '札幌市時計台', fn: 'sapporoClockTower', at: [-170, -180], rect: [-184, -192, -156, -168], lodFeature: 3 },
  ],
  entities: [
    { id: 'ent.player', name: 'あなたの会社', rel: 'self', logo: '#c9a227', mark: 'キ' },
    { id: 'ent.player.person', name: 'あなた（個人）', rel: 'self-person' },
    { id: 'ent.rival.hokuyo', name: '北陽ホールディングス', rel: 'rival', logo: '#c0392b', mark: '北' },
    { id: 'ent.bank.capitalia', name: 'キャピタリア中央銀行', rel: 'partner', logo: '#1f5fa8', mark: '銀' },
    { id: 'ent.exchange.spk', name: '札幌 証券取引所', rel: 'market' },
    { id: 'ent.ib.odori', name: '大通キャピタル', rel: 'partner', logo: '#6c3fa0', mark: '大' },
    { id: 'ent.re.sosei', name: '創成不動産', rel: 'partner', logo: '#1e8c6b', mark: '創' },
    { id: 'ent.media', name: 'キャピタリア経済新聞', rel: 'media', logo: '#8a6d1f', mark: '経' },
  ],
  facilities: [
    { id: 'hq', name: '自社 札幌拠点', sub: 'キャピタリア・ホールディングス 札幌', cat: 'own', type: 'hq', at: [-120, -380], min: [34, 34], entity: 'ent.player', fn: ['企業経営', '財務', '人事'] },
    { id: 'bank', name: '銀行', sub: 'キャピタリア中央銀行 札幌支店', cat: 'bank', type: 'bank', at: [-300, -200], min: [24, 24], entity: 'ent.bank.capitalia', fn: ['融資', '借入金の管理'] },
    { id: 'exchange', name: '証券取引所', sub: '札幌 証券取引所', cat: 'exchange', type: 'exchange', at: [-300, 80], min: [28, 28], entity: 'ent.exchange.spk', fn: ['株式売買', '信用取引', '空売り'] },
    { id: 'ib', name: '投資銀行', sub: '大通キャピタル', cat: 'ib', type: 'tower', at: [-120, -120], min: [32, 32], entity: 'ent.ib.odori', fn: ['M&A', 'IPO', '資金調達'] },
    { id: 're', name: '不動産会社', sub: '創成不動産', cat: 're', type: 'office', at: [120, -300], min: [16, 16], entity: 'ent.re.sosei', fn: ['不動産投資', '物件管理'] },
    { id: 'rival1', name: '他社本社', sub: '北陽ホールディングス', cat: 'rival', type: 'tower', at: [120, -600], min: [32, 32], entity: 'ent.rival.hokuyo', fn: ['企業情報', '買収'] },
    { id: 'factory', name: '工場', sub: '東の工場', cat: 'factory', type: 'factory', at: [500, -500], min: [34, 30], entity: 'ent.player', fn: ['生産', '設備投資'] },
    { id: 'station', name: '空港・駅', sub: '札幌駅', cat: 'station', type: 'public', at: [-80, -600], min: [30, 26], entity: null, fn: ['都市間移動', '出張'] },
    { id: 'news', name: '新聞社', sub: 'キャピタリア経済新聞 札幌', cat: 'news', type: 'public', at: [-460, -200], min: [28, 24], entity: 'ent.media', fn: ['経済ニュース'] },
  ],
};

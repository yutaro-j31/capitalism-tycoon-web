/* =====================================================================
   City generation profile: OSAKA (Phase 7, isolated prototype)
   Data only. Districts live in districts-osaka.js; the castle keep in assets-osaka.js; ordinary buildings are the shared Japanese kit.
   A compressed, re-composed central Osaka (docs/PHASE7.md §2; no exact layout is claimed):
   - Osaka Bay lies to the WEST (the generator's west shore, coastW); the bay area is about 8 km west of Kita in life, compressed here;
   - the Dojima / Okawa river crosses the centre from east to west; Nakanoshima (city hall, the old rice exchange, offices) is drawn as
     the river's south bank (the generator has one river, so the island's second arm, the Tosabori, is not drawn);
   - Kita (Umeda: the business and transport hub) lies north of the river, Minami (Shinsaibashi, Namba) at the south end of Midosuji,
     the Semba business quarter (Yodoyabashi, Hommachi) between them; Midosuji is drawn as a tree-lined boulevard;
   - the Uemachi plateau with the castle park to the east; the old port and industry by the bay; housing to the north and south.
   The generator also needs an EAST shore: it is put far outside the plan (no sea east of Osaka in life: it is not seen in the views).
   Distances between districts are compressed (like the other cities); lots are not.
   Coordinates in metres: +x east, +z south. Traffic keeps left.
   ===================================================================== */
'use strict';
CE.PROFILES = CE.PROFILES || {};
CE.PROFILES.osaka = {
  id: 'osaka', name: '大阪', seed: 1583, layoutVersion: 'osaka-L1.0', schema: 2,
  gameCityId: 'osa', /* rev85 CITIES id (explicit mapping, never guessed) */
  style: { regional: 'japan', drive: 'left' },
  vacantSites: [],
  /* 46 large reserve sites (ind 14 by the bay, com 12 in Abeno, res 20 in the north), chosen with the generator's checks */
  reserveSites: [
    { id: 'r01', cell: [5, 22], front: 'S', zone: 'ind', look: 'yard', name: '湾岸・物流予備地 A' },
    { id: 'r02', cell: [5, 23], front: 'S', zone: 'ind', look: 'yard', name: '湾岸・物流予備地 B' },
    { id: 'r03', cell: [5, 24], front: 'S', zone: 'ind', look: 'yard', name: '湾岸・物流予備地 C' },
    { id: 'r04', cell: [5, 25], front: 'S', zone: 'ind', look: 'yard', name: '湾岸・物流予備地 D' },
    { id: 'r05', cell: [5, 26], front: 'S', zone: 'ind', look: 'yard', name: '湾岸・物流予備地 E' },
    { id: 'r06', cell: [5, 27], front: 'S', zone: 'ind', look: 'yard', name: '湾岸・物流予備地 F' },
    { id: 'r07', cell: [5, 28], front: 'S', zone: 'ind', look: 'yard', name: '湾岸・物流予備地 G' },
    { id: 'r08', cell: [6, 22], front: 'S', zone: 'ind', look: 'yard', name: '湾岸・物流予備地 H' },
    { id: 'r09', cell: [6, 23], front: 'S', zone: 'ind', look: 'yard', name: '湾岸・物流予備地 I' },
    { id: 'r10', cell: [6, 24], front: 'S', zone: 'ind', look: 'yard', name: '湾岸・物流予備地 J' },
    { id: 'r11', cell: [7, 22], front: 'S', zone: 'ind', look: 'yard', name: '湾岸・物流予備地 K' },
    { id: 'r12', cell: [6, 26], front: 'S', zone: 'ind', look: 'yard', name: '湾岸・物流予備地 L' },
    { id: 'r13', cell: [6, 27], front: 'S', zone: 'ind', look: 'yard', name: '湾岸・物流予備地 M' },
    { id: 'r14', cell: [6, 28], front: 'S', zone: 'ind', look: 'yard', name: '湾岸・物流予備地 N' },
    { id: 'r15', cell: [14, 24], front: 'S', zone: 'com', look: 'parking', name: '阿倍野・商業予備地 A' },
    { id: 'r16', cell: [14, 25], front: 'S', zone: 'com', look: 'parking', name: '阿倍野・商業予備地 B' },
    { id: 'r17', cell: [14, 26], front: 'S', zone: 'com', look: 'parking', name: '阿倍野・商業予備地 C' },
    { id: 'r18', cell: [15, 24], front: 'S', zone: 'com', look: 'parking', name: '阿倍野・商業予備地 D' },
    { id: 'r19', cell: [15, 25], front: 'S', zone: 'com', look: 'parking', name: '阿倍野・商業予備地 E' },
    { id: 'r20', cell: [15, 26], front: 'S', zone: 'com', look: 'parking', name: '阿倍野・商業予備地 F' },
    { id: 'r21', cell: [16, 24], front: 'S', zone: 'com', look: 'parking', name: '阿倍野・商業予備地 G' },
    { id: 'r22', cell: [13, 25], front: 'S', zone: 'com', look: 'parking', name: '阿倍野・商業予備地 H' },
    { id: 'r23', cell: [16, 26], front: 'S', zone: 'com', look: 'parking', name: '阿倍野・商業予備地 I' },
    { id: 'r24', cell: [17, 24], front: 'S', zone: 'com', look: 'parking', name: '阿倍野・商業予備地 J' },
    { id: 'r25', cell: [17, 25], front: 'S', zone: 'com', look: 'parking', name: '阿倍野・商業予備地 K' },
    { id: 'r26', cell: [17, 26], front: 'S', zone: 'com', look: 'parking', name: '阿倍野・商業予備地 L' },
    { id: 'r27', cell: [5, 0], front: 'S', zone: 'res', look: 'construction', name: '北の住宅予備地 A' },
    { id: 'r28', cell: [5, 1], front: 'S', zone: 'res', look: 'construction', name: '北の住宅予備地 B' },
    { id: 'r29', cell: [5, 2], front: 'S', zone: 'res', look: 'construction', name: '北の住宅予備地 C' },
    { id: 'r30', cell: [5, 3], front: 'S', zone: 'res', look: 'construction', name: '北の住宅予備地 D' },
    { id: 'r31', cell: [6, 0], front: 'S', zone: 'res', look: 'construction', name: '北の住宅予備地 E' },
    { id: 'r32', cell: [10, 0], front: 'S', zone: 'res', look: 'construction', name: '北の住宅予備地 F' },
    { id: 'r33', cell: [6, 2], front: 'S', zone: 'res', look: 'construction', name: '北の住宅予備地 G' },
    { id: 'r34', cell: [6, 3], front: 'S', zone: 'res', look: 'construction', name: '北の住宅予備地 H' },
    { id: 'r35', cell: [7, 0], front: 'S', zone: 'res', look: 'construction', name: '北の住宅予備地 I' },
    { id: 'r36', cell: [7, 1], front: 'S', zone: 'res', look: 'construction', name: '北の住宅予備地 J' },
    { id: 'r37', cell: [7, 2], front: 'S', zone: 'res', look: 'construction', name: '北の住宅予備地 K' },
    { id: 'r38', cell: [7, 3], front: 'S', zone: 'res', look: 'construction', name: '北の住宅予備地 L' },
    { id: 'r39', cell: [8, 0], front: 'S', zone: 'res', look: 'construction', name: '北の住宅予備地 M' },
    { id: 'r40', cell: [8, 1], front: 'S', zone: 'res', look: 'construction', name: '北の住宅予備地 N' },
    { id: 'r41', cell: [8, 2], front: 'S', zone: 'res', look: 'construction', name: '北の住宅予備地 O' },
    { id: 'r42', cell: [8, 3], front: 'S', zone: 'res', look: 'construction', name: '北の住宅予備地 P' },
    { id: 'r43', cell: [9, 0], front: 'S', zone: 'res', look: 'construction', name: '北の住宅予備地 Q' },
    { id: 'r44', cell: [9, 1], front: 'S', zone: 'res', look: 'construction', name: '北の住宅予備地 R' },
    { id: 'r45', cell: [9, 2], front: 'S', zone: 'res', look: 'construction', name: '北の住宅予備地 S' },
    { id: 'r46', cell: [9, 3], front: 'S', zone: 'res', look: 'construction', name: '北の住宅予備地 T' },
  ],
  view: { x0: -820, x1: 860, z0: -660, z1: 520 },
  /* the fixed test cameras (window.__city.view('mid' / 'max')) look at Umeda */
  benchViews: { mid: { tx: 40, tz: -420, span: 260 }, max: { tx: 40, tz: -440, span: 60 } },
  core: { x0: -800, x1: 840, z0: -660, z1: 500 },
  plan: { x0: -900, x1: 940, z0: -820, z1: 640 },
  /* Osaka Bay: [z, x], water lies WEST of it */
  coastW: [[-2400, -1060], [-900, -980], [-300, -940], [300, -950], [900, -990], [2400, -1080]],
  /* the generator's east shore: far outside the plan (see the header) */
  coast: [[-2400, 1500], [0, 1460], [2400, 1500]],
  /* the Dojima / Okawa river: [x, z] centre line */
  river: { pts: [[-2000, -170], [-900, -180], [-600, -196], [-300, -205], [0, -200], [260, -212], [460, -240], [640, -290], [820, -330], [1200, -360], [2000, -380]], w: 56, promenade: 6 },
  islands: [],
  canals: [],
  terrain: null,
  roads: [
    { v: 60, a: -1400, b: 900, cls: 'arterial', name: '御堂筋', boulevard: true },
    { v: -90, a: -1400, b: 900, cls: 'general', name: '四つ橋筋' },
    { v: 220, a: -1400, b: 900, cls: 'general', name: '堺筋' },
    { v: 460, a: -1400, b: 900, cls: 'general', name: '谷町筋' },
    { v: -300, a: -1400, b: 900, cls: 'general', name: 'なにわ筋' },
    { h: -150, a: -900, b: 900, cls: 'general', name: '土佐堀通' },
    { h: 60, a: -900, b: 1400, cls: 'arterial', name: '中央大通' },
    { h: 240, a: -900, b: 1400, cls: 'general', name: '長堀通' },
    { h: 420, a: -900, b: 1400, cls: 'general', name: '千日前通' },
    { h: -560, a: -900, b: 1400, cls: 'general', name: '国道 2 号' },
  ],
  curves: [],
  roadGraph: null,
  parks: [
    { name: '大阪城公園', rect: [600, -150, 800, 40], trees: 0.85, lawn: true },
    { name: '中之島公園', rect: [330, -190, 450, -160], trees: 0.9 },
    { name: '靱公園', rect: [-230, -60, -130, -10], trees: 0.9 },
    { name: '天王寺公園', rect: [500, 470, 640, 590], trees: 0.9, pond: [570, 530, 12] },
    { name: '扇町公園', rect: [260, -520, 330, -470], trees: 0.9 },
  ],
  plazas: [],
  ports: [],
  rails: [],
  expressway: null,
  bridge: null,
  landmarks: [
    { id: 'osakaCastle', name: '大阪城', fn: 'osakaCastle', at: [700, -60], rect: [660, -100, 740, -20], lodFeature: 3 },
  ],
  entities: [
    { id: 'ent.player', name: 'あなたの会社', rel: 'self', logo: '#c9a227', mark: 'キ' },
    { id: 'ent.player.person', name: 'あなた（個人）', rel: 'self-person' },
    { id: 'ent.rival.naniwa', name: 'なにわホールディングス', rel: 'rival', logo: '#c0392b', mark: 'な' },
    { id: 'ent.bank.capitalia', name: 'キャピタリア中央銀行', rel: 'partner', logo: '#1f5fa8', mark: '銀' },
    { id: 'ent.exchange.osa', name: '大阪 証券取引所', rel: 'market' },
    { id: 'ent.ib.yodoyabashi', name: '淀屋橋キャピタル', rel: 'partner', logo: '#6c3fa0', mark: '淀' },
    { id: 'ent.re.semba', name: '船場不動産', rel: 'partner', logo: '#1e8c6b', mark: '船' },
    { id: 'ent.media', name: 'キャピタリア経済新聞', rel: 'media', logo: '#8a6d1f', mark: '経' },
  ],
  facilities: [
    { id: 'hq', name: '自社 大阪拠点', sub: 'キャピタリア・ホールディングス 大阪', cat: 'own', type: 'hq', at: [120, -420], min: [34, 34], entity: 'ent.player', fn: ['企業経営', '財務', '人事'] },
    { id: 'bank', name: '銀行', sub: 'キャピタリア中央銀行 大阪支店', cat: 'bank', type: 'bank', at: [120, -130], min: [24, 24], entity: 'ent.bank.capitalia', fn: ['融資', '借入金の管理'] },
    { id: 'exchange', name: '証券取引所', sub: '大阪 証券取引所', cat: 'exchange', type: 'exchange', at: [300, -120], min: [28, 28], entity: 'ent.exchange.osa', fn: ['株式売買', '信用取引', '空売り'] },
    { id: 'ib', name: '投資銀行', sub: '淀屋橋キャピタル', cat: 'ib', type: 'tower', at: [0, -100], min: [32, 32], entity: 'ent.ib.yodoyabashi', fn: ['M&A', 'IPO', '資金調達'] },
    { id: 're', name: '不動産会社', sub: '船場不動産', cat: 're', type: 'office', at: [140, 120], min: [16, 16], entity: 'ent.re.semba', fn: ['不動産投資', '物件管理'] },
    { id: 'rival1', name: '他社本社', sub: 'なにわホールディングス', cat: 'rival', type: 'tower', at: [-60, -480], min: [32, 32], entity: 'ent.rival.naniwa', fn: ['企業情報', '買収'] },
    { id: 'factory', name: '工場', sub: '湾岸の工場', cat: 'factory', type: 'factory', at: [-640, 300], min: [34, 30], entity: 'ent.player', fn: ['生産', '設備投資'] },
    { id: 'station', name: '空港・駅', sub: '梅田のターミナル駅', cat: 'station', type: 'public', at: [20, -380], min: [30, 26], entity: null, fn: ['都市間移動', '出張'] },
    { id: 'news', name: '新聞社', sub: 'キャピタリア経済新聞 大阪', cat: 'news', type: 'public', at: [-160, -130], min: [28, 24], entity: 'ent.media', fn: ['経済ニュース'] },
  ],
};

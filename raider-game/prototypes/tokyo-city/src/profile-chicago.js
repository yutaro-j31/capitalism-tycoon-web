/* =====================================================================
   City generation profile: CHICAGO (Phase 7, isolated prototype)
   Data only. Districts live in districts-chicago.js, the regional kits in assets-usa.js and assets-chicago.js.
   A compressed, re-composed central Chicago (docs/PHASE7.md §2-3; no exact layout is claimed):
   - Lake Michigan lies east (the generator's east "coast"); Grant Park is the lakefront strip east of the Loop;
   - the Main Branch of the Chicago River runs east to the lake north of the Loop; west of the Loop it is joined by the
     North Branch, drawn here as the river's upper course coming in from the north-west. The South Branch (running south
     along the Loop's west side) cannot be drawn by the generator's cross river and is left out;
   - the street plan is a near-perfect grid (the 1830 plat), crossed only by the river and by diagonal avenues that follow
     former trails (Milwaukee Avenue to the north-west, Archer Avenue to the south-west);
   - the Loop and River North / North Michigan Avenue are the tower core; greystone two-flats line the inner neighbourhoods,
     bungalows the outer belt; industry runs south-west along the old river and canal corridor.
   Distances between districts are compressed (like the other cities); lots are not.
   Coordinates in metres: +x east, +z south. Traffic keeps right.
   ===================================================================== */
'use strict';
CE.PROFILES = CE.PROFILES || {};
CE.PROFILES.chicago = {
  id: 'chicago', name: 'シカゴ', seed: 1830, layoutVersion: 'chicago-L1.0', schema: 2,
  gameCityId: 'chi', /* rev85 CITIES id (explicit mapping, never guessed) */
  style: { regional: 'usa', drive: 'right' },
  vacantSites: [],
  /* tier 3 (Phase 5E mechanism): whole outskirts blocks for rev85's large Chicago sites, chosen with the generator's own check
     (dry land, no through road / rail, outside the plan). Same split as Hong Kong and London: 14 ind, 12 com, 20 res. */
  reserveSites: [
    { id: 'r01', cell: [0, 18], front: 'S', zone: 'ind', look: 'yard', name: '南西・物流予備地 A' },
    { id: 'r02', cell: [0, 19], front: 'S', zone: 'ind', look: 'yard', name: '南西・物流予備地 B' },
    { id: 'r03', cell: [0, 20], front: 'S', zone: 'ind', look: 'yard', name: '南西・物流予備地 C' },
    { id: 'r04', cell: [0, 21], front: 'S', zone: 'ind', look: 'yard', name: '南西・物流予備地 D' },
    { id: 'r05', cell: [0, 22], front: 'S', zone: 'ind', look: 'yard', name: '南西・物流予備地 E' },
    { id: 'r06', cell: [0, 23], front: 'S', zone: 'ind', look: 'yard', name: '南西・物流予備地 F' },
    { id: 'r07', cell: [0, 24], front: 'S', zone: 'ind', look: 'yard', name: '南西・物流予備地 G' },
    { id: 'r08', cell: [1, 18], front: 'S', zone: 'ind', look: 'yard', name: '南西・物流予備地 H' },
    { id: 'r09', cell: [1, 19], front: 'S', zone: 'ind', look: 'yard', name: '南西・物流予備地 I' },
    { id: 'r10', cell: [1, 20], front: 'S', zone: 'ind', look: 'yard', name: '南西・物流予備地 J' },
    { id: 'r11', cell: [1, 21], front: 'S', zone: 'ind', look: 'yard', name: '南西・物流予備地 K' },
    { id: 'r12', cell: [1, 22], front: 'S', zone: 'ind', look: 'yard', name: '南西・物流予備地 L' },
    { id: 'r13', cell: [1, 23], front: 'S', zone: 'ind', look: 'yard', name: '南西・物流予備地 M' },
    { id: 'r14', cell: [1, 24], front: 'S', zone: 'ind', look: 'yard', name: '南西・物流予備地 N' },
    { id: 'r15', cell: [10, 22], front: 'S', zone: 'com', look: 'parking', name: 'サウス・ループ・商業予備地 A' },
    { id: 'r16', cell: [10, 23], front: 'S', zone: 'com', look: 'parking', name: 'サウス・ループ・商業予備地 B' },
    { id: 'r17', cell: [11, 22], front: 'S', zone: 'com', look: 'parking', name: 'サウス・ループ・商業予備地 C' },
    { id: 'r18', cell: [11, 23], front: 'S', zone: 'com', look: 'parking', name: 'サウス・ループ・商業予備地 D' },
    { id: 'r19', cell: [18, 22], front: 'S', zone: 'com', look: 'parking', name: 'サウス・ループ・商業予備地 E' },
    { id: 'r20', cell: [12, 23], front: 'S', zone: 'com', look: 'parking', name: 'サウス・ループ・商業予備地 F' },
    { id: 'r21', cell: [14, 22], front: 'S', zone: 'com', look: 'parking', name: 'サウス・ループ・商業予備地 G' },
    { id: 'r22', cell: [14, 23], front: 'S', zone: 'com', look: 'parking', name: 'サウス・ループ・商業予備地 H' },
    { id: 'r23', cell: [15, 22], front: 'S', zone: 'com', look: 'parking', name: 'サウス・ループ・商業予備地 I' },
    { id: 'r24', cell: [15, 23], front: 'S', zone: 'com', look: 'parking', name: 'サウス・ループ・商業予備地 J' },
    { id: 'r25', cell: [17, 22], front: 'S', zone: 'com', look: 'parking', name: 'サウス・ループ・商業予備地 K' },
    { id: 'r26', cell: [17, 23], front: 'S', zone: 'com', look: 'parking', name: 'サウス・ループ・商業予備地 L' },
    { id: 'r27', cell: [0, 0], front: 'S', zone: 'res', look: 'construction', name: '北のバンガロー・ベルト・住宅予備地 A' },
    { id: 'r28', cell: [0, 1], front: 'S', zone: 'res', look: 'construction', name: '北のバンガロー・ベルト・住宅予備地 B' },
    { id: 'r29', cell: [1, 0], front: 'S', zone: 'res', look: 'construction', name: '北のバンガロー・ベルト・住宅予備地 C' },
    { id: 'r30', cell: [1, 1], front: 'S', zone: 'res', look: 'construction', name: '北のバンガロー・ベルト・住宅予備地 D' },
    { id: 'r31', cell: [2, 0], front: 'S', zone: 'res', look: 'construction', name: '北のバンガロー・ベルト・住宅予備地 E' },
    { id: 'r32', cell: [2, 1], front: 'S', zone: 'res', look: 'construction', name: '北のバンガロー・ベルト・住宅予備地 F' },
    { id: 'r33', cell: [3, 0], front: 'S', zone: 'res', look: 'construction', name: '北のバンガロー・ベルト・住宅予備地 G' },
    { id: 'r34', cell: [3, 1], front: 'S', zone: 'res', look: 'construction', name: '北のバンガロー・ベルト・住宅予備地 H' },
    { id: 'r35', cell: [5, 0], front: 'S', zone: 'res', look: 'construction', name: '北のバンガロー・ベルト・住宅予備地 I' },
    { id: 'r36', cell: [5, 1], front: 'S', zone: 'res', look: 'construction', name: '北のバンガロー・ベルト・住宅予備地 J' },
    { id: 'r37', cell: [6, 0], front: 'S', zone: 'res', look: 'construction', name: '北のバンガロー・ベルト・住宅予備地 K' },
    { id: 'r38', cell: [6, 1], front: 'S', zone: 'res', look: 'construction', name: '北のバンガロー・ベルト・住宅予備地 L' },
    { id: 'r39', cell: [8, 0], front: 'S', zone: 'res', look: 'construction', name: '北のバンガロー・ベルト・住宅予備地 M' },
    { id: 'r40', cell: [8, 1], front: 'S', zone: 'res', look: 'construction', name: '北のバンガロー・ベルト・住宅予備地 N' },
    { id: 'r41', cell: [9, 0], front: 'S', zone: 'res', look: 'construction', name: '北のバンガロー・ベルト・住宅予備地 O' },
    { id: 'r42', cell: [9, 1], front: 'S', zone: 'res', look: 'construction', name: '北のバンガロー・ベルト・住宅予備地 P' },
    { id: 'r43', cell: [10, 0], front: 'S', zone: 'res', look: 'construction', name: '北のバンガロー・ベルト・住宅予備地 Q' },
    { id: 'r44', cell: [10, 1], front: 'S', zone: 'res', look: 'construction', name: '北のバンガロー・ベルト・住宅予備地 R' },
    { id: 'r45', cell: [11, 0], front: 'S', zone: 'res', look: 'construction', name: '北のバンガロー・ベルト・住宅予備地 S' },
    { id: 'r46', cell: [14, 0], front: 'S', zone: 'res', look: 'construction', name: '北のバンガロー・ベルト・住宅予備地 T' },
  ],
  view: { x0: -900, x1: 900, z0: -620, z1: 480 },
  /* the fixed test cameras (window.__city.view('mid' / 'max')) look at the Loop */
  benchViews: { mid: { tx: 40, tz: 0, span: 260 }, max: { tx: 60, tz: -20, span: 60 } },
  core: { x0: -880, x1: 860, z0: -620, z1: 480 },
  plan: { x0: -1060, x1: 880, z0: -820, z1: 660 },
  /* the lakefront: [z, x], water lies EAST of it. The shore runs north-north-west north of the river; Grant Park and the
     museum campus are on made land that pushes the shore east south of it. */
  coast: [[-2400, 420], [-1600, 600], [-1000, 760], [-600, 800], [-260, 820], [0, 860], [400, 880], [800, 960], [1200, 1000], [2400, 1080]],
  /* the river: [x, z] centre line. The North Branch comes in from the north-west, turns east at the forks west of the Loop
     and runs as the Main Branch, straight, to the lake. */
  river: { pts: [[-2000, -1500], [-1200, -1000], [-760, -600], [-560, -400], [-440, -290], [-360, -262], [0, -260], [400, -256], [700, -258], [900, -262], [2000, -262]], w: 46, promenade: 8 },
  islands: [],
  canals: [],
  terrain: null,
  /* the grid's arterials (every ~0.5-1 mile in the real plan, compressed) and the two diagonals */
  roads: [
    { h: 0, a: -1400, b: 520, cls: 'arterial', name: 'マディソン・ストリート' },
    { h: -140, a: -1400, b: 520, cls: 'general', name: 'レイク・ストリート' },
    { h: 160, a: -1400, b: 'coast', cls: 'general', name: 'ジャクソン・ブールバード' },
    { h: 300, a: -1400, b: 'coast', cls: 'arterial', name: 'コングレス・パークウェイ' },
    { h: 620, a: -1400, b: 'coast', cls: 'general', name: 'ルーズベルト・ロード' },
    { h: -480, a: -1400, b: 'coast', cls: 'general', name: 'シカゴ・アベニュー' },
    { h: -760, a: -1400, b: 'coast', cls: 'general', name: 'ノース・アベニュー' },
    { v: 520, a: -1400, b: 900, cls: 'arterial', name: 'ミシガン・アベニュー' },
    { v: 180, a: -1400, b: 900, cls: 'general', name: 'ステート・ストリート' },
    { v: -120, a: -1400, b: 900, cls: 'general', name: 'ラサール・ストリート' },
    { v: -440, a: -240, b: 900, cls: 'general', name: 'キャナル・ストリート' },
    { v: -700, a: -1400, b: 900, cls: 'general', name: 'ハルステッド・ストリート' },
    { v: -1000, a: -1400, b: 900, cls: 'general', name: 'アッシュランド・アベニュー' },
  ],
  /* the diagonals (former trails) and Lake Shore Drive along the lakefront */
  curves: [
    { name: 'ミルウォーキー・アベニュー', cls: 'general', pts: [[-440, -150], [-700, -420], [-960, -700], [-1300, -1060]] },
    { name: 'アーチャー・アベニュー', cls: 'general', pts: [[-120, 620], [-420, 760], [-760, 900], [-1200, 1100]] },
    { name: 'レイク・ショア・ドライブ', cls: 'arterial', pts: [[700, -900], [760, -600], [790, -300], [830, 0], [850, 400], [880, 700]] },
  ],
  roadGraph: null,
  parks: [
    { name: 'グラント・パーク', rect: [540, -230, 830, 600], trees: 1.0, pond: [700, 220, 16], lawn: true },
    { name: 'ミレニアム・パーク', rect: [530, -230, 640, -20], trees: 0.8, lawn: true },
    { name: 'リンカーン・パーク', rect: [420, -1200, 780, -780], trees: 1.2, pond: [600, -980, 20], lawn: true },
    { name: 'ユニオン・パーク', rect: [-860, -100, -800, -30], trees: 1.0 },
    { name: 'ワシントン・スクエア', rect: [160, -600, 210, -560], trees: 1.0 },
    { name: 'フンボルト・パーク', rect: [-1300, -760, -1120, -560], trees: 1.2, lawn: true },
  ],
  plazas: [{ name: 'デイリー・プラザ', rect: [20, -40, 60, -4] }],
  ports: [],
  rails: [],
  expressway: null,
  bridge: null,
  landmarks: [],
  entities: [
    { id: 'ent.player', name: 'あなたの会社', rel: 'self', logo: '#c9a227', mark: 'キ' },
    { id: 'ent.player.person', name: 'あなた（個人）', rel: 'self-person' },
    { id: 'ent.rival.lakeshore', name: 'レイクショア・ホールディングス', rel: 'rival', logo: '#c0392b', mark: 'L' },
    { id: 'ent.bank.capitalia', name: 'キャピタリア中央銀行', rel: 'partner', logo: '#1f5fa8', mark: '銀' },
    { id: 'ent.exchange.chi', name: 'シカゴ 取引所', rel: 'market' },
    { id: 'ent.ib.loop', name: 'ループ・キャピタル', rel: 'partner', logo: '#6c3fa0', mark: 'L' },
    { id: 'ent.re.prairie', name: 'プレーリー不動産', rel: 'partner', logo: '#1e8c6b', mark: 'P' },
    { id: 'ent.media', name: 'キャピタリア経済新聞', rel: 'media', logo: '#8a6d1f', mark: '経' },
  ],
  /* the game's buildings in Chicago (default placement only; the game's own state decides where a facility is) */
  facilities: [
    { id: 'hq', name: '自社 シカゴ拠点', sub: 'キャピタリア・ホールディングス シカゴ', cat: 'own', type: 'hq', at: [90, -70], min: [34, 34], entity: 'ent.player', fn: ['企業経営', '財務', '人事'] },
    { id: 'bank', name: '銀行', sub: 'キャピタリア中央銀行 シカゴ支店', cat: 'bank', type: 'bank', at: [-40, 70], min: [24, 24], entity: 'ent.bank.capitalia', fn: ['融資', '借入金の管理'] },
    { id: 'exchange', name: '証券取引所', sub: 'シカゴ 取引所', cat: 'exchange', type: 'exchange', at: [-100, 220], min: [28, 28], entity: 'ent.exchange.chi', fn: ['株式売買', '信用取引', '空売り'] },
    { id: 'ib', name: '投資銀行', sub: 'ループ・キャピタル', cat: 'ib', type: 'tower', at: [300, 100], min: [32, 32], entity: 'ent.ib.loop', fn: ['M&A', 'IPO', '資金調達'] },
    { id: 're', name: '不動産会社', sub: 'プレーリー不動産', cat: 're', type: 'office', at: [-180, -380], min: [16, 16], entity: 'ent.re.prairie', fn: ['不動産投資', '物件管理'] },
    { id: 'rival1', name: '他社本社', sub: 'レイクショア・ホールディングス', cat: 'rival', type: 'tower', at: [380, -380], min: [32, 32], entity: 'ent.rival.lakeshore', fn: ['企業情報', '買収'] },
    { id: 'factory', name: '工場', sub: 'サウスウエスト工場', cat: 'factory', type: 'factory', at: [-760, 520], min: [34, 30], entity: 'ent.player', fn: ['生産', '設備投資'] },
    { id: 'station', name: '空港・駅', sub: 'シカゴのターミナル駅', cat: 'station', type: 'public', at: [-520, 120], min: [30, 26], entity: null, fn: ['都市間移動', '出張'] },
    { id: 'news', name: '新聞社', sub: 'キャピタリア経済新聞 シカゴ', cat: 'news', type: 'public', at: [420, -330], min: [28, 24], entity: 'ent.media', fn: ['経済ニュース'] },
  ],
};

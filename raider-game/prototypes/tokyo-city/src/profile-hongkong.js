/* =====================================================================
   City generation profile: HONG KONG (Phase 6B, isolated prototype)
   Data only. Districts live in districts-hongkong.js, the regional kit in assets-hk.js.
   A compressed, re-composed Victoria Harbour (docs/PHASE6B.md §2-3; no exact layout is claimed):
   - the harbour runs east-west across the middle of the map (the generator's cross "river", made wide);
     Kowloon lies north of it (-z), the north shore of Hong Kong Island south of it (+z);
   - the island's built-up land is a narrow strip of reclaimed flat land along the shore with a steep hillside behind it:
     terraced lots (Mid-Levels) and then a steep green slope (the Peak) off the south edge of the plan;
   - the sea closes the map on the west (the harbour's western entrance) and on the east.
   Distances between districts are compressed (like Tokyo and New York); lots are not.
   Coordinates in metres: +x east, +z south. Traffic keeps left.
   ===================================================================== */
'use strict';
CE.PROFILES = CE.PROFILES || {};
CE.PROFILES.hongkong = {
  id: 'hongkong', name: '香港', seed: 1842, layoutVersion: 'hongkong-L1.0', schema: 2,
  gameCityId: 'hkg', /* rev85 CITIES id (explicit mapping, never guessed) */
  style: { regional: 'hk', drive: 'left' },
  vacantSites: [],
  /* tier 3 (Phase 5E mechanism): whole outskirts blocks north of Kowloon for rev85's large Hong Kong sites. Cells were enumerated
     with the generator's own check (dry land, no through road / rail, outside the plan); the island's side is the wooded Peak (forest cells),
     so none is there. Next to an arterial that ends at z = -1000 only the rows north of its end are used (docs/PHASE6B.md §3). */
  reserveSites: [
    /* industrial (ind): the western and eastern waterfront belts beyond the plan (rev85 zoning: 1 in 4 sites) */
    { id: 'r01', cell: [10, 0], front: 'S', zone: 'ind', look: 'yard', name: '西九龍・物流予備地 A' },
    { id: 'r02', cell: [10, 1], front: 'S', zone: 'ind', look: 'yard', name: '西九龍・物流予備地 B' },
    { id: 'r03', cell: [10, 2], front: 'S', zone: 'ind', look: 'yard', name: '西九龍・物流予備地 C' },
    { id: 'r04', cell: [10, 3], front: 'S', zone: 'ind', look: 'yard', name: '西九龍・物流予備地 D' },
    { id: 'r05', cell: [11, 0], front: 'S', zone: 'ind', look: 'yard', name: '西九龍・物流予備地 E' },
    { id: 'r06', cell: [11, 1], front: 'S', zone: 'ind', look: 'yard', name: '西九龍・物流予備地 F' },
    { id: 'r07', cell: [11, 2], front: 'S', zone: 'ind', look: 'yard', name: '西九龍・物流予備地 G' },
    { id: 'r08', cell: [11, 3], front: 'S', zone: 'ind', look: 'yard', name: '西九龍・物流予備地 H' },
    { id: 'r09', cell: [11, 4], front: 'S', zone: 'ind', look: 'yard', name: '西九龍・物流予備地 I' },
    { id: 'r10', cell: [11, 5], front: 'S', zone: 'ind', look: 'yard', name: '西九龍・物流予備地 J' },
    { id: 'r11', cell: [20, 0], front: 'S', zone: 'ind', look: 'yard', name: '九龍湾・物流予備地 A' },
    { id: 'r12', cell: [20, 1], front: 'S', zone: 'ind', look: 'yard', name: '九龍湾・物流予備地 B' },
    { id: 'r13', cell: [20, 2], front: 'S', zone: 'ind', look: 'yard', name: '九龍湾・物流予備地 C' },
    { id: 'r14', cell: [20, 3], front: 'S', zone: 'ind', look: 'yard', name: '九龍湾・物流予備地 D' },
    /* commercial (com): beyond Mong Kok */
    { id: 'r15', cell: [12, 0], front: 'S', zone: 'com', look: 'parking', name: '九龍・商業予備地 A' },
    { id: 'r16', cell: [12, 1], front: 'S', zone: 'com', look: 'parking', name: '九龍・商業予備地 B' },
    { id: 'r17', cell: [12, 2], front: 'S', zone: 'com', look: 'parking', name: '九龍・商業予備地 C' },
    { id: 'r18', cell: [12, 3], front: 'S', zone: 'com', look: 'parking', name: '九龍・商業予備地 D' },
    { id: 'r19', cell: [13, 0], front: 'S', zone: 'com', look: 'parking', name: '九龍・商業予備地 E' },
    { id: 'r20', cell: [13, 1], front: 'S', zone: 'com', look: 'parking', name: '九龍・商業予備地 F' },
    { id: 'r21', cell: [13, 2], front: 'S', zone: 'com', look: 'parking', name: '九龍・商業予備地 G' },
    { id: 'r22', cell: [13, 3], front: 'S', zone: 'com', look: 'parking', name: '九龍・商業予備地 H' },
    { id: 'r23', cell: [13, 4], front: 'S', zone: 'com', look: 'parking', name: '九龍・商業予備地 I' },
    { id: 'r24', cell: [13, 5], front: 'S', zone: 'com', look: 'parking', name: '九龍・商業予備地 J' },
    { id: 'r25', cell: [19, 0], front: 'S', zone: 'com', look: 'parking', name: '九龍・商業予備地 K' },
    { id: 'r26', cell: [19, 1], front: 'S', zone: 'com', look: 'parking', name: '九龍・商業予備地 L' },
    /* residential (res): beyond the housing estates (rev85 zoning: 2 in 4 sites) */
    { id: 'r27', cell: [16, 0], front: 'S', zone: 'res', look: 'construction', name: '九龍・住宅予備地 A' },
    { id: 'r28', cell: [16, 1], front: 'S', zone: 'res', look: 'construction', name: '九龍・住宅予備地 B' },
    { id: 'r29', cell: [16, 2], front: 'S', zone: 'res', look: 'construction', name: '九龍・住宅予備地 C' },
    { id: 'r30', cell: [14, 0], front: 'S', zone: 'res', look: 'construction', name: '九龍・住宅予備地 D' },
    { id: 'r31', cell: [16, 4], front: 'S', zone: 'res', look: 'construction', name: '九龍・住宅予備地 E' },
    { id: 'r32', cell: [16, 5], front: 'S', zone: 'res', look: 'construction', name: '九龍・住宅予備地 F' },
    { id: 'r33', cell: [17, 0], front: 'S', zone: 'res', look: 'construction', name: '九龍・住宅予備地 G' },
    { id: 'r34', cell: [15, 0], front: 'S', zone: 'res', look: 'construction', name: '九龍・住宅予備地 H' },
    { id: 'r35', cell: [17, 2], front: 'S', zone: 'res', look: 'construction', name: '九龍・住宅予備地 I' },
    { id: 'r36', cell: [17, 3], front: 'S', zone: 'res', look: 'construction', name: '九龍・住宅予備地 J' },
    { id: 'r37', cell: [18, 0], front: 'S', zone: 'res', look: 'construction', name: '九龍・住宅予備地 K' },
    { id: 'r38', cell: [18, 1], front: 'S', zone: 'res', look: 'construction', name: '九龍・住宅予備地 L' },
    { id: 'r39', cell: [18, 2], front: 'S', zone: 'res', look: 'construction', name: '九龍・住宅予備地 M' },
    { id: 'r40', cell: [18, 3], front: 'S', zone: 'res', look: 'construction', name: '九龍・住宅予備地 N' },
    { id: 'r41', cell: [18, 4], front: 'S', zone: 'res', look: 'construction', name: '九龍・住宅予備地 O' },
    { id: 'r42', cell: [18, 5], front: 'S', zone: 'res', look: 'construction', name: '九龍・住宅予備地 P' },
    { id: 'r43', cell: [19, 2], front: 'S', zone: 'res', look: 'construction', name: '九龍・住宅予備地 Q' },
    { id: 'r44', cell: [19, 3], front: 'S', zone: 'res', look: 'construction', name: '九龍・住宅予備地 R' },
    { id: 'r45', cell: [19, 4], front: 'S', zone: 'res', look: 'construction', name: '九龍・住宅予備地 S' },
    { id: 'r46', cell: [19, 5], front: 'S', zone: 'res', look: 'construction', name: '九龍・住宅予備地 T' },
  ],
  view: { x0: -460, x1: 620, z0: -460, z1: 430 },
  /* the fixed test cameras (window.__city.view('mid' / 'max')) look at Central; Tokyo's defaults would sit over the harbour */
  benchViews: { mid: { tx: -220, tz: 170, span: 260 }, max: { tx: -240, tz: 165, span: 60 } },
  core: { x0: -440, x1: 600, z0: -440, z1: 400 },
  plan: { x0: -600, x1: 760, z0: -800, z1: 560 },
  /* east shore: [z, x], water lies EAST of it (Kowloon Bay / the harbour's eastern side) */
  coast: [[-2000, 700], [-600, 700], [-300, 690], [-100, 706], [0, 720], [120, 712], [300, 700], [600, 704], [2000, 704]],
  /* west shore: [z, x], water lies WEST of it (the harbour's western entrance) */
  coastW: [[-2000, -500], [-600, -500], [-300, -494], [-100, -486], [0, -470], [120, -486], [300, -500], [600, -506], [2000, -506]],
  /* Victoria Harbour: the cross water of the generator, wide; a waterfront promenade on both shores */
  river: { pts: [[-2000, 6], [-480, 6], [-240, -2], [0, -6], [240, 2], [480, 8], [900, 8]], w: 160, promenade: 10 },
  /* the backdrop beyond the plan: the hillside south of the island is wooded (forest cells), the rest is dense high-rise (no low houses) */
  outskirts: { forest: [[-2000, 540, 2000, 2000]], dense: true },
  islands: [],
  canals: [],
  /* the island's hillside: terraced lots (Mid-Levels) rising south from the foot of the hill, then a steep slope (the Peak)
     whose top lies beyond the plan. The terrace's top (h) is the slope's base, and their feathers overlap, so the sum is continuous. */
  terrain: {
    rect: [-620, 220, 780, 1440], step: 8,
    features: [
      { type: 'terrace', name: 'ミッドレベルの段地', h: 24, step: 6, dir: [0, 1], rect: [-560, 236, 720, 420], feather: [60, 40] },
      { type: 'slope', name: 'ビクトリア・ピークの急斜面', base: 24, h: 140, dir: [0, 1], rect: [-600, 380, 760, 1420], feather: [60, 60] },
    ],
  },
  /* arterial skeleton. The harbour has no road crossing (the cross-harbour tunnels are not drawn). */
  roads: [
    /* Hong Kong Island: the shore roads on reclaimed land and the streets climbing the hill */
    { h: 118, a: 'coastW', b: 'coast', cls: 'arterial', name: '干諾道・告士打道' },
    { h: 196, a: 'coastW', b: 'coast', cls: 'general', name: '德輔道・軒尼詩道' },
    { v: -330, a: 94, b: 420, cls: 'local', name: '砵典乍街' },
    { v: -150, a: 94, b: 470, cls: 'general', name: '花園道' },
    { v: 60, a: 94, b: 380, cls: 'general', name: '灣仔の坂道' },
    { v: 330, a: 94, b: 360, cls: 'general', name: '堅拿道' },
    { v: 560, a: 94, b: 340, cls: 'local', name: '銅鑼灣の通り' },
    /* Kowloon */
    { v: 60, a: -1000, b: -92, cls: 'arterial', name: '彌敦道' },
    { v: -200, a: -1000, b: -92, cls: 'general', name: '廣東道' },
    { v: 300, a: -1000, b: -92, cls: 'general', name: '漆咸道' },
    { v: -400, a: -1000, b: -92, cls: 'general', name: '西九龍の幹線' },
    { v: 540, a: -1000, b: -92, cls: 'general', name: '九龍湾の幹線' },
    { h: -116, a: 'coastW', b: 'coast', cls: 'general', name: '梳士巴利道' },
    { h: -270, a: 'coastW', b: 'coast', cls: 'arterial', name: '佐敦道' },
    { h: -430, a: 'coastW', b: 'coast', cls: 'general', name: '亞皆老街' },
    { h: -570, a: 'coastW', b: 'coast', cls: 'general', name: '界限街' },
  ],
  /* Queen's Road: the old shore road, now along the foot of the hill (the shore moved north with reclamation) */
  curves: [
    { name: '皇后大道', cls: 'general', pts: [[-480, 252], [-330, 250], [-150, 236], [0, 250], [150, 262], [330, 280], [520, 300], [700, 308]] },
    { name: '上海街', cls: 'local', pts: [[-90, -110], [-96, -270], [-92, -430], [-100, -600]] },
  ],
  parks: [
    { name: 'ビクトリア・ピークの緑地', rect: [-600, 430, 760, 560], trees: 1.1 },
    { name: '香港公園', rect: [-120, 280, -40, 340], trees: 1.2 },
    { name: '九龍公園', rect: [-60, -230, 30, -150], trees: 1.2, pond: [-15, -190, 10] },
    { name: 'ビクトリア公園', rect: [440, 130, 540, 186], trees: 0.8, lawn: true },
  ],
  plazas: [{ name: '中環の広場', rect: [-290, 130, -250, 160] }],
  ports: [],
  rails: [],
  expressway: null,
  bridge: null,
  landmarks: [],
  entities: [
    { id: 'ent.player', name: 'あなたの会社', rel: 'self', logo: '#c9a227', mark: 'キ' },
    { id: 'ent.player.person', name: 'あなた（個人）', rel: 'self-person' },
    { id: 'ent.rival.harbour', name: 'ハーバー・ホールディングス', rel: 'rival', logo: '#c0392b', mark: 'H' },
    { id: 'ent.bank.capitalia', name: 'キャピタリア中央銀行', rel: 'partner', logo: '#1f5fa8', mark: '銀' },
    { id: 'ent.exchange.hk', name: '香港 証券取引所', rel: 'market' },
    { id: 'ent.ib.central', name: 'セントラル・キャピタル', rel: 'partner', logo: '#6c3fa0', mark: 'C' },
    { id: 'ent.re.kowloon', name: '九龍エステート', rel: 'partner', logo: '#1e8c6b', mark: '九' },
    { id: 'ent.media', name: 'キャピタリア経済新聞', rel: 'media', logo: '#8a6d1f', mark: '経' },
  ],
  /* the game's buildings in Hong Kong (default placement only; the game's own state decides where a facility is) */
  facilities: [
    { id: 'hq', name: '自社 香港拠点', sub: 'キャピタリア・ホールディングス 香港', cat: 'own', type: 'hq', at: [-260, 170], min: [34, 34], entity: 'ent.player', fn: ['企業経営', '財務', '人事'] },
    { id: 'bank', name: '銀行', sub: 'キャピタリア中央銀行 香港支店', cat: 'bank', type: 'bank', at: [-180, 160], min: [24, 24], entity: 'ent.bank.capitalia', fn: ['融資', '借入金の管理'] },
    { id: 'exchange', name: '証券取引所', sub: '香港 証券取引所', cat: 'exchange', type: 'exchange', at: [-370, 150], min: [30, 30], entity: 'ent.exchange.hk', fn: ['株式売買', '信用取引', '空売り'] },
    { id: 'ib', name: '投資銀行', sub: 'セントラル・キャピタル', cat: 'ib', type: 'tower', at: [-320, 220], min: [30, 30], entity: 'ent.ib.central', fn: ['M&A', 'IPO', '資金調達'] },
    { id: 're', name: '不動産会社', sub: '九龍エステート', cat: 're', type: 'office', at: [180, -180], min: [16, 16], entity: 'ent.re.kowloon', fn: ['不動産投資', '物件管理'] },
    { id: 'rival1', name: '他社本社', sub: 'ハーバー・ホールディングス', cat: 'rival', type: 'tower', at: [-60, 170], min: [32, 32], entity: 'ent.rival.harbour', fn: ['企業情報', '買収'] },
    { id: 'factory', name: '工場', sub: '西九龍工場', cat: 'factory', type: 'factory', at: [-450, -330], min: [34, 30], entity: 'ent.player', fn: ['生産', '設備投資'] },
    { id: 'station', name: '空港・駅', sub: '九龍の駅', cat: 'station', type: 'public', at: [380, -200], min: [30, 26], entity: null, fn: ['都市間移動', '出張'] },
    { id: 'news', name: '新聞社', sub: 'キャピタリア経済新聞 香港', cat: 'news', type: 'public', at: [200, 160], min: [28, 26], entity: 'ent.media', fn: ['経済ニュース'] },
  ],
};

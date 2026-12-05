/* =====================================================================
   City generation profile: SYDNEY (Phase 7, isolated prototype)
   Data only. Districts live in districts-sydney.js, the regional kit in assets-au.js.
   A compressed, re-composed central Sydney (docs/PHASE7.md §2-3; no exact layout is claimed):
   - Port Jackson (Sydney Harbour, with the Parramatta River as its western arm) cuts the city in two from west to east and opens to
     the Pacific (the generator's cross "river" and its east "coast");
   - the CBD lies on the south shore: George Street runs north-south to Circular Quay and The Rocks; a chain of parkland (Hyde Park,
     The Domain, the Royal Botanic Garden) borders it on the east; Darling Harbour on the west is not drawn as water (the generator
     has no inland basins): its western edge is Pyrmont / Ultimo;
   - North Sydney's towers stand across the harbour bridge; Victorian "Filigree" terraces fill Paddington and Surry Hills; houses
     cover the north shore and the western suburbs; industry lies to the south.
   Distances between districts are compressed (like the other cities); lots are not.
   Coordinates in metres: +x east, +z south. Traffic keeps left.
   ===================================================================== */
'use strict';
CE.PROFILES = CE.PROFILES || {};
CE.PROFILES.sydney = {
  id: 'sydney', name: 'シドニー', seed: 1788, layoutVersion: 'sydney-L1.0', schema: 2,
  gameCityId: 'syd', /* rev85 CITIES id (explicit mapping, never guessed) */
  style: { regional: 'au', drive: 'left' },
  vacantSites: [],
  /* tier 3 (Phase 5E mechanism): chosen with the generator's own check (dry land, no through road / rail, outside the plan).
     Same split as the other cities: 14 ind, 12 com, 20 res. */
  reserveSites: [
    { id: 'r01', cell: [0, 22], front: 'S', zone: 'ind', look: 'yard', name: '南部・物流予備地 A' },
    { id: 'r02', cell: [0, 23], front: 'S', zone: 'ind', look: 'yard', name: '南部・物流予備地 B' },
    { id: 'r03', cell: [0, 24], front: 'S', zone: 'ind', look: 'yard', name: '南部・物流予備地 C' },
    { id: 'r04', cell: [0, 25], front: 'S', zone: 'ind', look: 'yard', name: '南部・物流予備地 D' },
    { id: 'r05', cell: [0, 26], front: 'S', zone: 'ind', look: 'yard', name: '南部・物流予備地 E' },
    { id: 'r06', cell: [0, 27], front: 'S', zone: 'ind', look: 'yard', name: '南部・物流予備地 F' },
    { id: 'r07', cell: [0, 28], front: 'S', zone: 'ind', look: 'yard', name: '南部・物流予備地 G' },
    { id: 'r08', cell: [1, 22], front: 'S', zone: 'ind', look: 'yard', name: '南部・物流予備地 H' },
    { id: 'r09', cell: [1, 23], front: 'S', zone: 'ind', look: 'yard', name: '南部・物流予備地 I' },
    { id: 'r10', cell: [1, 24], front: 'S', zone: 'ind', look: 'yard', name: '南部・物流予備地 J' },
    { id: 'r11', cell: [2, 22], front: 'S', zone: 'ind', look: 'yard', name: '南部・物流予備地 K' },
    { id: 'r12', cell: [1, 26], front: 'S', zone: 'ind', look: 'yard', name: '南部・物流予備地 L' },
    { id: 'r13', cell: [2, 23], front: 'S', zone: 'ind', look: 'yard', name: '南部・物流予備地 M' },
    { id: 'r14', cell: [1, 28], front: 'S', zone: 'ind', look: 'yard', name: '南部・物流予備地 N' },
    { id: 'r15', cell: [13, 24], front: 'S', zone: 'com', look: 'parking', name: '南部・商業予備地 A' },
    { id: 'r16', cell: [13, 25], front: 'S', zone: 'com', look: 'parking', name: '南部・商業予備地 B' },
    { id: 'r17', cell: [13, 26], front: 'S', zone: 'com', look: 'parking', name: '南部・商業予備地 C' },
    { id: 'r18', cell: [14, 24], front: 'S', zone: 'com', look: 'parking', name: '南部・商業予備地 D' },
    { id: 'r19', cell: [14, 25], front: 'S', zone: 'com', look: 'parking', name: '南部・商業予備地 E' },
    { id: 'r20', cell: [14, 26], front: 'S', zone: 'com', look: 'parking', name: '南部・商業予備地 F' },
    { id: 'r21', cell: [15, 24], front: 'S', zone: 'com', look: 'parking', name: '南部・商業予備地 G' },
    { id: 'r22', cell: [15, 25], front: 'S', zone: 'com', look: 'parking', name: '南部・商業予備地 H' },
    { id: 'r23', cell: [15, 26], front: 'S', zone: 'com', look: 'parking', name: '南部・商業予備地 I' },
    { id: 'r24', cell: [12, 24], front: 'S', zone: 'com', look: 'parking', name: '南部・商業予備地 J' },
    { id: 'r25', cell: [16, 25], front: 'S', zone: 'com', look: 'parking', name: '南部・商業予備地 K' },
    { id: 'r26', cell: [16, 26], front: 'S', zone: 'com', look: 'parking', name: '南部・商業予備地 L' },
    { id: 'r27', cell: [0, 0], front: 'S', zone: 'res', look: 'construction', name: 'ノース・ショア・住宅予備地 A' },
    { id: 'r28', cell: [0, 1], front: 'S', zone: 'res', look: 'construction', name: 'ノース・ショア・住宅予備地 B' },
    { id: 'r29', cell: [0, 2], front: 'S', zone: 'res', look: 'construction', name: 'ノース・ショア・住宅予備地 C' },
    { id: 'r30', cell: [0, 3], front: 'S', zone: 'res', look: 'construction', name: 'ノース・ショア・住宅予備地 D' },
    { id: 'r31', cell: [1, 0], front: 'S', zone: 'res', look: 'construction', name: 'ノース・ショア・住宅予備地 E' },
    { id: 'r32', cell: [1, 1], front: 'S', zone: 'res', look: 'construction', name: 'ノース・ショア・住宅予備地 F' },
    { id: 'r33', cell: [1, 2], front: 'S', zone: 'res', look: 'construction', name: 'ノース・ショア・住宅予備地 G' },
    { id: 'r34', cell: [1, 3], front: 'S', zone: 'res', look: 'construction', name: 'ノース・ショア・住宅予備地 H' },
    { id: 'r35', cell: [2, 0], front: 'S', zone: 'res', look: 'construction', name: 'ノース・ショア・住宅予備地 I' },
    { id: 'r36', cell: [2, 1], front: 'S', zone: 'res', look: 'construction', name: 'ノース・ショア・住宅予備地 J' },
    { id: 'r37', cell: [2, 2], front: 'S', zone: 'res', look: 'construction', name: 'ノース・ショア・住宅予備地 K' },
    { id: 'r38', cell: [2, 3], front: 'S', zone: 'res', look: 'construction', name: 'ノース・ショア・住宅予備地 L' },
    { id: 'r39', cell: [3, 0], front: 'S', zone: 'res', look: 'construction', name: 'ノース・ショア・住宅予備地 M' },
    { id: 'r40', cell: [3, 1], front: 'S', zone: 'res', look: 'construction', name: 'ノース・ショア・住宅予備地 N' },
    { id: 'r41', cell: [3, 2], front: 'S', zone: 'res', look: 'construction', name: 'ノース・ショア・住宅予備地 O' },
    { id: 'r42', cell: [3, 3], front: 'S', zone: 'res', look: 'construction', name: 'ノース・ショア・住宅予備地 P' },
    { id: 'r43', cell: [4, 0], front: 'S', zone: 'res', look: 'construction', name: 'ノース・ショア・住宅予備地 Q' },
    { id: 'r44', cell: [4, 1], front: 'S', zone: 'res', look: 'construction', name: 'ノース・ショア・住宅予備地 R' },
    { id: 'r45', cell: [4, 2], front: 'S', zone: 'res', look: 'construction', name: 'ノース・ショア・住宅予備地 S' },
    { id: 'r46', cell: [4, 3], front: 'S', zone: 'res', look: 'construction', name: 'ノース・ショア・住宅予備地 T' },
  ],
  view: { x0: -820, x1: 860, z0: -660, z1: 520 },
  /* the fixed test cameras (window.__city.view('mid' / 'max')) look at the CBD */
  benchViews: { mid: { tx: 60, tz: -100, span: 260 }, max: { tx: 70, tz: -120, span: 60 } },
  core: { x0: -800, x1: 840, z0: -660, z1: 500 },
  plan: { x0: -1000, x1: 940, z0: -820, z1: 640 },
  /* the Pacific shore: [z, x], water lies EAST of it; the harbour meets it at the Heads */
  coast: [[-2400, 1300], [-1000, 1150], [-600, 980], [-380, 880], [-300, 840], [-220, 900], [0, 1000], [600, 1120], [2400, 1300]],
  /* Port Jackson: [x, z] centre line (wide: a harbour), the Parramatta River to the west */
  river: { pts: [[-2000, -260], [-1200, -280], [-800, -330], [-500, -350], [-260, -330], [-80, -320], [80, -340], [260, -330], [460, -360], [640, -330], [760, -300], [900, -300], [2000, -300]], w: 110, promenade: 6 },
  islands: [],
  canals: [],
  terrain: null,
  roads: [
    { v: 40, a: -1400, b: 900, cls: 'arterial', name: 'ハーバー・ブリッジ〜ジョージ・ストリート' },
    { v: 160, a: -280, b: 900, cls: 'general', name: 'ピット・ストリート〜エリザベス・ストリート' },
    { v: -120, a: -270, b: 900, cls: 'general', name: 'サセックス・ストリート' },
    { v: -420, a: -1400, b: 900, cls: 'general', name: 'ピアモントの通り' },
    { v: 520, a: -260, b: 900, cls: 'general', name: 'イースタン・サバーブスの通り' },
    { h: -180, a: -1400, b: 760, cls: 'general', name: 'カンバーランド通り〜ブリッジ・ストリート' },
    { h: 40, a: -1400, b: 900, cls: 'arterial', name: 'パーク・ストリート〜オックスフォード・ストリート' },
    { h: 260, a: -1400, b: 900, cls: 'general', name: 'クリーブランド・ストリート' },
    { h: 480, a: -1400, b: 1000, cls: 'general', name: '南の幹線' },
    { h: -560, a: -1400, b: 900, cls: 'general', name: 'パシフィック・ハイウェイ' },
    { v: 300, a: -1400, b: -400, cls: 'general', name: 'ミリタリー・ロード' },
  ],
  curves: [
    { name: 'ザ・ロックスの坂道', cls: 'local', pts: [[-110, -250], [-60, -230], [-10, -244], [30, -262]] },
    { name: 'パラマタ・ロード', cls: 'general', pts: [[-1000, 120], [-760, 90], [-560, 60], [-420, 40]] },
  ],
  roadGraph: null,
  parks: [
    { name: 'ロイヤル植物園とドメイン', rect: [220, -270, 420, -40], trees: 1.0, lawn: true },
    { name: 'ハイド・パーク', rect: [170, 40, 260, 160], trees: 0.9 },
    { name: 'ムーア・パーク', rect: [520, 300, 700, 460], trees: 0.8, lawn: true },
    { name: 'ビクトリア・パーク', rect: [-300, 300, -200, 380], trees: 0.8, pond: [-250, 340, 10] },
    { name: 'ブラッドフィールド・パーク', rect: [-20, -470, 90, -410], trees: 0.9 },
  ],
  plazas: [{ name: 'マーティン・プレイス', rect: [60, -60, 150, -40] }],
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
    { id: 'ent.exchange.syd', name: 'シドニー 証券取引所', rel: 'market' },
    { id: 'ent.ib.quay', name: 'キー・キャピタル', rel: 'partner', logo: '#6c3fa0', mark: 'Q' },
    { id: 'ent.re.paddington', name: 'パディントン不動産', rel: 'partner', logo: '#1e8c6b', mark: 'P' },
    { id: 'ent.media', name: 'キャピタリア経済新聞', rel: 'media', logo: '#8a6d1f', mark: '経' },
  ],
  facilities: [
    { id: 'hq', name: '自社 シドニー拠点', sub: 'キャピタリア・ホールディングス シドニー', cat: 'own', type: 'hq', at: [100, -120], min: [34, 34], entity: 'ent.player', fn: ['企業経営', '財務', '人事'] },
    { id: 'bank', name: '銀行', sub: 'キャピタリア中央銀行 シドニー支店', cat: 'bank', type: 'bank', at: [100, -20], min: [24, 24], entity: 'ent.bank.capitalia', fn: ['融資', '借入金の管理'] },
    { id: 'exchange', name: '証券取引所', sub: 'シドニー 証券取引所', cat: 'exchange', type: 'exchange', at: [0, -90], min: [28, 28], entity: 'ent.exchange.syd', fn: ['株式売買', '信用取引', '空売り'] },
    { id: 'ib', name: '投資銀行', sub: 'キー・キャピタル', cat: 'ib', type: 'tower', at: [120, -520], min: [32, 32], entity: 'ent.ib.quay', fn: ['M&A', 'IPO', '資金調達'] },
    { id: 're', name: '不動産会社', sub: 'パディントン不動産', cat: 're', type: 'office', at: [460, 120], min: [16, 16], entity: 'ent.re.paddington', fn: ['不動産投資', '物件管理'] },
    { id: 'rival1', name: '他社本社', sub: 'ハーバー・ホールディングス', cat: 'rival', type: 'tower', at: [-60, -160], min: [32, 32], entity: 'ent.rival.harbour', fn: ['企業情報', '買収'] },
    { id: 'factory', name: '工場', sub: 'アレクサンドリア工場', cat: 'factory', type: 'factory', at: [-200, 560], min: [34, 30], entity: 'ent.player', fn: ['生産', '設備投資'] },
    { id: 'station', name: '空港・駅', sub: 'シドニーのターミナル駅（セントラル）', cat: 'station', type: 'public', at: [40, 220], min: [30, 26], entity: null, fn: ['都市間移動', '出張'] },
    { id: 'news', name: '新聞社', sub: 'キャピタリア経済新聞 シドニー', cat: 'news', type: 'public', at: [-240, -60], min: [28, 24], entity: 'ent.media', fn: ['経済ニュース'] },
  ],
};

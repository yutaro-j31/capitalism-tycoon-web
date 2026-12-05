/* =====================================================================
   City generation profile: PARIS (Phase 7, isolated prototype)
   Data only. Districts live in districts-paris.js; the Haussmann blocks and older town houses in assets-fr.js; the Eiffel Tower and
   Notre-Dame in assets-paris.js. A compressed, re-composed central Paris (docs/PHASE7.md §2; no exact layout is claimed):
   - the Seine crosses the city from the south-east to the west, bending south-west past the Eiffel Tower;
   - the Right Bank (north): the Louvre and the Tuileries, the Opéra and the grands boulevards, the Marais to the east; the Left Bank
     (south): the Latin Quarter and Saint-Germain, the Luxembourg garden, the 7th arrondissement with the Champ de Mars;
   - Île de la Cité and Notre-Dame are drawn as the river's south bank (the generator draws one river and no small islands here);
   - the city keeps an old height limit (about 37 m in the current plan), so the centre is low and even; the towers stand at
     La Défense to the west, drawn here at the plan's west edge (in life it lies outside the city, beyond the Arc de Triomphe);
   - the axis of the Champs-Élysées runs from the Tuileries towards La Défense.
   No sea: the generator needs an EAST shore, put far outside the plan (not seen).
   Distances between districts are compressed (like the other cities); lots are not. Coordinates in metres: +x east, +z south. Traffic keeps right.
   ===================================================================== */
'use strict';
CE.PROFILES = CE.PROFILES || {};
CE.PROFILES.paris = {
  id: 'paris', name: 'パリ', seed: 1853, layoutVersion: 'paris-L1.0', schema: 2,
  gameCityId: 'par', /* rev85 CITIES id (explicit mapping, never guessed) */
  style: { regional: 'fr', drive: 'right' },
  vacantSites: [],
  reserveSites: [
    { id: 'r01', cell: [22, 4], front: 'S', zone: 'ind', look: 'yard', name: 'プレーヌ・サン＝ドニ・物流予備地 A' },
    { id: 'r02', cell: [16, 4], front: 'S', zone: 'ind', look: 'yard', name: 'プレーヌ・サン＝ドニ・物流予備地 B' },
    { id: 'r03', cell: [17, 4], front: 'S', zone: 'ind', look: 'yard', name: 'プレーヌ・サン＝ドニ・物流予備地 C' },
    { id: 'r04', cell: [18, 4], front: 'S', zone: 'ind', look: 'yard', name: 'プレーヌ・サン＝ドニ・物流予備地 D' },
    { id: 'r05', cell: [19, 4], front: 'S', zone: 'ind', look: 'yard', name: 'プレーヌ・サン＝ドニ・物流予備地 E' },
    { id: 'r06', cell: [20, 4], front: 'S', zone: 'ind', look: 'yard', name: 'プレーヌ・サン＝ドニ・物流予備地 F' },
    { id: 'r07', cell: [21, 4], front: 'S', zone: 'ind', look: 'yard', name: 'プレーヌ・サン＝ドニ・物流予備地 G' },
    { id: 'r08', cell: [15, 5], front: 'S', zone: 'ind', look: 'yard', name: 'プレーヌ・サン＝ドニ・物流予備地 H' },
    { id: 'r09', cell: [16, 5], front: 'S', zone: 'ind', look: 'yard', name: 'プレーヌ・サン＝ドニ・物流予備地 I' },
    { id: 'r10', cell: [17, 5], front: 'S', zone: 'ind', look: 'yard', name: 'プレーヌ・サン＝ドニ・物流予備地 J' },
    { id: 'r11', cell: [18, 5], front: 'S', zone: 'ind', look: 'yard', name: 'プレーヌ・サン＝ドニ・物流予備地 K' },
    { id: 'r12', cell: [19, 5], front: 'S', zone: 'ind', look: 'yard', name: 'プレーヌ・サン＝ドニ・物流予備地 L' },
    { id: 'r13', cell: [20, 5], front: 'S', zone: 'ind', look: 'yard', name: 'プレーヌ・サン＝ドニ・物流予備地 M' },
    { id: 'r14', cell: [21, 5], front: 'S', zone: 'ind', look: 'yard', name: 'プレーヌ・サン＝ドニ・物流予備地 N' },
    { id: 'r15', cell: [2, 12], front: 'S', zone: 'com', look: 'parking', name: 'ラ・デファンス西・業務予備地 A' },
    { id: 'r16', cell: [2, 16], front: 'S', zone: 'com', look: 'parking', name: 'ラ・デファンス西・業務予備地 B' },
    { id: 'r17', cell: [3, 16], front: 'S', zone: 'com', look: 'parking', name: 'ラ・デファンス西・業務予備地 C' },
    { id: 'r18', cell: [2, 13], front: 'S', zone: 'com', look: 'parking', name: 'ラ・デファンス西・業務予備地 D' },
    { id: 'r19', cell: [3, 13], front: 'S', zone: 'com', look: 'parking', name: 'ラ・デファンス西・業務予備地 E' },
    { id: 'r20', cell: [4, 13], front: 'S', zone: 'com', look: 'parking', name: 'ラ・デファンス西・業務予備地 F' },
    { id: 'r21', cell: [2, 14], front: 'S', zone: 'com', look: 'parking', name: 'ラ・デファンス西・業務予備地 G' },
    { id: 'r22', cell: [3, 14], front: 'S', zone: 'com', look: 'parking', name: 'ラ・デファンス西・業務予備地 H' },
    { id: 'r23', cell: [4, 14], front: 'S', zone: 'com', look: 'parking', name: 'ラ・デファンス西・業務予備地 I' },
    { id: 'r24', cell: [2, 15], front: 'S', zone: 'com', look: 'parking', name: 'ラ・デファンス西・業務予備地 J' },
    { id: 'r25', cell: [3, 15], front: 'S', zone: 'com', look: 'parking', name: 'ラ・デファンス西・業務予備地 K' },
    { id: 'r26', cell: [4, 15], front: 'S', zone: 'com', look: 'parking', name: 'ラ・デファンス西・業務予備地 L' },
    { id: 'r27', cell: [16, 22], front: 'S', zone: 'res', look: 'construction', name: '南の住宅予備地 A' },
    { id: 'r28', cell: [7, 22], front: 'S', zone: 'res', look: 'construction', name: '南の住宅予備地 B' },
    { id: 'r29', cell: [17, 22], front: 'S', zone: 'res', look: 'construction', name: '南の住宅予備地 C' },
    { id: 'r30', cell: [9, 22], front: 'S', zone: 'res', look: 'construction', name: '南の住宅予備地 D' },
    { id: 'r31', cell: [10, 22], front: 'S', zone: 'res', look: 'construction', name: '南の住宅予備地 E' },
    { id: 'r32', cell: [11, 22], front: 'S', zone: 'res', look: 'construction', name: '南の住宅予備地 F' },
    { id: 'r33', cell: [12, 22], front: 'S', zone: 'res', look: 'construction', name: '南の住宅予備地 G' },
    { id: 'r34', cell: [13, 22], front: 'S', zone: 'res', look: 'construction', name: '南の住宅予備地 H' },
    { id: 'r35', cell: [14, 22], front: 'S', zone: 'res', look: 'construction', name: '南の住宅予備地 I' },
    { id: 'r36', cell: [15, 22], front: 'S', zone: 'res', look: 'construction', name: '南の住宅予備地 J' },
    { id: 'r37', cell: [6, 23], front: 'S', zone: 'res', look: 'construction', name: '南の住宅予備地 K' },
    { id: 'r38', cell: [7, 23], front: 'S', zone: 'res', look: 'construction', name: '南の住宅予備地 L' },
    { id: 'r39', cell: [8, 23], front: 'S', zone: 'res', look: 'construction', name: '南の住宅予備地 M' },
    { id: 'r40', cell: [9, 23], front: 'S', zone: 'res', look: 'construction', name: '南の住宅予備地 N' },
    { id: 'r41', cell: [10, 23], front: 'S', zone: 'res', look: 'construction', name: '南の住宅予備地 O' },
    { id: 'r42', cell: [11, 23], front: 'S', zone: 'res', look: 'construction', name: '南の住宅予備地 P' },
    { id: 'r43', cell: [12, 23], front: 'S', zone: 'res', look: 'construction', name: '南の住宅予備地 Q' },
    { id: 'r44', cell: [13, 23], front: 'S', zone: 'res', look: 'construction', name: '南の住宅予備地 R' },
    { id: 'r45', cell: [16, 23], front: 'S', zone: 'res', look: 'construction', name: '南の住宅予備地 S' },
    { id: 'r46', cell: [15, 23], front: 'S', zone: 'res', look: 'construction', name: '南の住宅予備地 T' },
  ],
  view: { x0: -820, x1: 860, z0: -660, z1: 520 },
  /* the fixed test cameras (window.__city.view('mid' / 'max')) look at the Opéra quarter */
  benchViews: { mid: { tx: -200, tz: -320, span: 260 }, max: { tx: -200, tz: -330, span: 60 } },
  core: { x0: -800, x1: 840, z0: -660, z1: 500 },
  plan: { x0: -900, x1: 940, z0: -820, z1: 640 },
  coast: [[-2400, 1500], [0, 1460], [2400, 1500]],
  /* the Seine: [x, z] centre line */
  river: { pts: [[-2000, 520], [-1000, 400], [-700, 300], [-450, 170], [-200, 80], [0, 40], [300, 50], [600, 110], [1000, 200], [2000, 300]], w: 80, promenade: 8 },
  islands: [],
  canals: [],
  terrain: null,
  roads: [
    { h: -280, a: -1400, b: -330, cls: 'arterial', name: 'シャンゼリゼ通り', boulevard: true },
    { h: -120, a: -330, b: 800, cls: 'general', name: 'リヴォリ通り' },
    { h: -400, a: -700, b: 600, cls: 'general', name: 'オスマン大通り' },
    { h: -560, a: -900, b: 1200, cls: 'general', name: 'グラン・ブールヴァール' },
    { h: 230, a: -450, b: 700, cls: 'general', name: 'サン・ジェルマン大通り' },
    { v: 300, a: -1200, b: 60, cls: 'arterial', name: 'セバストポル大通り' },
    { v: 40, a: 100, b: 1000, cls: 'general', name: 'サン・ミシェル大通り' },
    { v: -220, a: 140, b: 1000, cls: 'general', name: 'ラスパイユ大通り' },
    { v: -500, a: -1200, b: 230, cls: 'general', name: 'マルソー大通り' },
    { v: 700, a: -1200, b: 160, cls: 'general', name: 'ボーマルシェ大通り' },
    { h: 640, a: -900, b: 1200, cls: 'general', name: 'モンパルナス大通り' },
    { v: 1000, a: -820, b: 640, cls: 'general', name: '東の南北の通り' },
  ],
  curves: [],
  roadGraph: null,
  parks: [
    { name: 'チュイルリー庭園', rect: [-320, -100, -120, -40], trees: 0.9, lawn: true },
    { name: 'リュクサンブール公園', rect: [-120, 330, 20, 430], trees: 1.0, lawn: true },
    { name: 'シャン・ド・マルス公園', rect: [-700, 430, -590, 620], trees: 0.8, lawn: true },
    { name: 'モンソー公園', rect: [-560, -520, -480, -450], trees: 1.1 },
    { name: 'ヴォージュ広場', rect: [480, -80, 530, -30], trees: 0.8, lawn: true },
  ],
  plazas: [],
  ports: [],
  rails: [],
  expressway: null,
  bridge: null,
  landmarks: [
    { id: 'eiffelTower', name: 'エッフェル塔', fn: 'eiffelTower', at: [-645, 370], rect: [-690, 325, -600, 415], lodFeature: 3 },
    { id: 'notreDame', name: 'ノートルダム大聖堂', fn: 'notreDame', at: [130, 125], rect: [95, 108, 165, 142], lodFeature: 3 },
  ],
  entities: [
    { id: 'ent.player', name: 'あなたの会社', rel: 'self', logo: '#c9a227', mark: 'キ' },
    { id: 'ent.player.person', name: 'あなた（個人）', rel: 'self-person' },
    { id: 'ent.rival.seine', name: 'セーヌ・ホールディング', rel: 'rival', logo: '#c0392b', mark: 'S' },
    { id: 'ent.bank.capitalia', name: 'キャピタリア中央銀行', rel: 'partner', logo: '#1f5fa8', mark: '銀' },
    { id: 'ent.exchange.par', name: 'パリ 証券取引所', rel: 'market' },
    { id: 'ent.ib.defense', name: 'デファンス・キャピタル', rel: 'partner', logo: '#6c3fa0', mark: 'D' },
    { id: 'ent.re.marais', name: 'マレ不動産', rel: 'partner', logo: '#1e8c6b', mark: 'M' },
    { id: 'ent.media', name: 'キャピタリア経済新聞', rel: 'media', logo: '#8a6d1f', mark: '経' },
  ],
  facilities: [
    { id: 'hq', name: '自社 パリ拠点', sub: 'キャピタリア・ホールディングス パリ', cat: 'own', type: 'hq', at: [-760, -120], min: [34, 34], entity: 'ent.player', fn: ['企業経営', '財務', '人事'] },
    { id: 'bank', name: '銀行', sub: 'キャピタリア中央銀行 パリ支店', cat: 'bank', type: 'bank', at: [-120, -330], min: [24, 24], entity: 'ent.bank.capitalia', fn: ['融資', '借入金の管理'] },
    { id: 'exchange', name: '証券取引所', sub: 'パリ 証券取引所', cat: 'exchange', type: 'exchange', at: [60, -330], min: [28, 28], entity: 'ent.exchange.par', fn: ['株式売買', '信用取引', '空売り'] },
    { id: 'ib', name: '投資銀行', sub: 'デファンス・キャピタル', cat: 'ib', type: 'tower', at: [-820, -300], min: [32, 32], entity: 'ent.ib.defense', fn: ['M&A', 'IPO', '資金調達'] },
    { id: 're', name: '不動産会社', sub: 'マレ不動産', cat: 're', type: 'office', at: [450, -250], min: [16, 16], entity: 'ent.re.marais', fn: ['不動産投資', '物件管理'] },
    { id: 'rival1', name: '他社本社', sub: 'セーヌ・ホールディング', cat: 'rival', type: 'tower', at: [-780, 20], min: [32, 32], entity: 'ent.rival.seine', fn: ['企業情報', '買収'] },
    { id: 'factory', name: '工場', sub: '北の工場', cat: 'factory', type: 'factory', at: [500, -760], min: [34, 30], entity: 'ent.player', fn: ['生産', '設備投資'] },
    { id: 'station', name: '空港・駅', sub: '北駅', cat: 'station', type: 'public', at: [250, -650], min: [30, 26], entity: null, fn: ['都市間移動', '出張'] },
    { id: 'news', name: '新聞社', sub: 'キャピタリア経済新聞 パリ', cat: 'news', type: 'public', at: [-60, -460], min: [28, 24], entity: 'ent.media', fn: ['経済ニュース'] },
  ],
};

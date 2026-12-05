/* =====================================================================
   City generation profile: BUENOS AIRES (Phase 7, isolated prototype)
   Data only. Districts live in districts-buenosaires.js, the regional kit in assets-latam.js.
   A compressed, re-composed central Buenos Aires (docs/PHASE7.md §2-3; no exact layout is claimed):
   - the Río de la Plata lies east (the generator's east "coast"); the Riachuelo runs east along the south edge of the city and
     enters the Río de la Plata at La Boca (the generator's cross river);
   - the street plan is the "damero" grid of square blocks, broken by the diagonal avenues of the founding centre and by the
     very wide Avenida 9 de Julio; the Plaza de Mayo is the centre's square;
   - the Microcentro and Puerto Madero hold the towers; French-academic apartment blocks line Recoleta and the avenues; the old
     southern neighbourhoods (San Telmo, Barracas) keep single-storey "casas chorizo"; industry lies along the Riachuelo.
   The docks of Puerto Madero are not drawn (the generator has no inland basins): the district is a tower quarter on the shore.
   Distances between districts are compressed (like the other cities); lots are not.
   Coordinates in metres: +x east, +z south. Traffic keeps right.
   ===================================================================== */
'use strict';
CE.PROFILES = CE.PROFILES || {};
CE.PROFILES.buenosaires = {
  id: 'buenosaires', name: 'ブエノスアイレス', seed: 1580, layoutVersion: 'buenosaires-L1.0', schema: 2,
  gameCityId: 'bue', /* rev85 CITIES id (explicit mapping, never guessed) */
  style: { regional: 'latam', drive: 'right' },
  vacantSites: [],
  /* tier 3 (Phase 5E mechanism): chosen with the generator's own check (dry land, no through road / rail, outside the plan).
     Same split as the other cities: 14 ind, 12 com, 20 res. */
  reserveSites: [
    { id: 'r01', cell: [0, 19], front: 'S', zone: 'ind', look: 'yard', name: 'バラカス・物流予備地 A' },
    { id: 'r02', cell: [0, 20], front: 'S', zone: 'ind', look: 'yard', name: 'バラカス・物流予備地 B' },
    { id: 'r03', cell: [0, 21], front: 'S', zone: 'ind', look: 'yard', name: 'バラカス・物流予備地 C' },
    { id: 'r04', cell: [0, 22], front: 'S', zone: 'ind', look: 'yard', name: 'バラカス・物流予備地 D' },
    { id: 'r05', cell: [1, 19], front: 'S', zone: 'ind', look: 'yard', name: 'バラカス・物流予備地 E' },
    { id: 'r06', cell: [1, 20], front: 'S', zone: 'ind', look: 'yard', name: 'バラカス・物流予備地 F' },
    { id: 'r07', cell: [1, 21], front: 'S', zone: 'ind', look: 'yard', name: 'バラカス・物流予備地 G' },
    { id: 'r08', cell: [1, 22], front: 'S', zone: 'ind', look: 'yard', name: 'バラカス・物流予備地 H' },
    { id: 'r09', cell: [2, 19], front: 'S', zone: 'ind', look: 'yard', name: 'バラカス・物流予備地 I' },
    { id: 'r10', cell: [2, 20], front: 'S', zone: 'ind', look: 'yard', name: 'バラカス・物流予備地 J' },
    { id: 'r11', cell: [2, 21], front: 'S', zone: 'ind', look: 'yard', name: 'バラカス・物流予備地 K' },
    { id: 'r12', cell: [2, 22], front: 'S', zone: 'ind', look: 'yard', name: 'バラカス・物流予備地 L' },
    { id: 'r13', cell: [9, 23], front: 'S', zone: 'ind', look: 'yard', name: 'バラカス・物流予備地 M' },
    { id: 'r14', cell: [4, 22], front: 'S', zone: 'ind', look: 'yard', name: 'バラカス・物流予備地 N' },
    { id: 'r15', cell: [0, 10], front: 'S', zone: 'com', look: 'parking', name: '西部・商業予備地 A' },
    { id: 'r16', cell: [0, 11], front: 'S', zone: 'com', look: 'parking', name: '西部・商業予備地 B' },
    { id: 'r17', cell: [0, 12], front: 'S', zone: 'com', look: 'parking', name: '西部・商業予備地 C' },
    { id: 'r18', cell: [0, 13], front: 'S', zone: 'com', look: 'parking', name: '西部・商業予備地 D' },
    { id: 'r19', cell: [0, 15], front: 'S', zone: 'com', look: 'parking', name: '西部・商業予備地 E' },
    { id: 'r20', cell: [0, 16], front: 'S', zone: 'com', look: 'parking', name: '西部・商業予備地 F' },
    { id: 'r21', cell: [2, 10], front: 'S', zone: 'com', look: 'parking', name: '西部・商業予備地 G' },
    { id: 'r22', cell: [1, 11], front: 'S', zone: 'com', look: 'parking', name: '西部・商業予備地 H' },
    { id: 'r23', cell: [1, 12], front: 'S', zone: 'com', look: 'parking', name: '西部・商業予備地 I' },
    { id: 'r24', cell: [1, 13], front: 'S', zone: 'com', look: 'parking', name: '西部・商業予備地 J' },
    { id: 'r25', cell: [1, 15], front: 'S', zone: 'com', look: 'parking', name: '西部・商業予備地 K' },
    { id: 'r26', cell: [1, 16], front: 'S', zone: 'com', look: 'parking', name: '西部・商業予備地 L' },
    { id: 'r27', cell: [0, 0], front: 'S', zone: 'res', look: 'construction', name: 'パレルモ北部・住宅予備地 A' },
    { id: 'r28', cell: [0, 1], front: 'S', zone: 'res', look: 'construction', name: 'パレルモ北部・住宅予備地 B' },
    { id: 'r29', cell: [0, 2], front: 'S', zone: 'res', look: 'construction', name: 'パレルモ北部・住宅予備地 C' },
    { id: 'r30', cell: [0, 3], front: 'S', zone: 'res', look: 'construction', name: 'パレルモ北部・住宅予備地 D' },
    { id: 'r31', cell: [0, 4], front: 'S', zone: 'res', look: 'construction', name: 'パレルモ北部・住宅予備地 E' },
    { id: 'r32', cell: [1, 0], front: 'S', zone: 'res', look: 'construction', name: 'パレルモ北部・住宅予備地 F' },
    { id: 'r33', cell: [1, 1], front: 'S', zone: 'res', look: 'construction', name: 'パレルモ北部・住宅予備地 G' },
    { id: 'r34', cell: [1, 2], front: 'S', zone: 'res', look: 'construction', name: 'パレルモ北部・住宅予備地 H' },
    { id: 'r35', cell: [1, 3], front: 'S', zone: 'res', look: 'construction', name: 'パレルモ北部・住宅予備地 I' },
    { id: 'r36', cell: [1, 4], front: 'S', zone: 'res', look: 'construction', name: 'パレルモ北部・住宅予備地 J' },
    { id: 'r37', cell: [4, 0], front: 'S', zone: 'res', look: 'construction', name: 'パレルモ北部・住宅予備地 K' },
    { id: 'r38', cell: [4, 1], front: 'S', zone: 'res', look: 'construction', name: 'パレルモ北部・住宅予備地 L' },
    { id: 'r39', cell: [2, 2], front: 'S', zone: 'res', look: 'construction', name: 'パレルモ北部・住宅予備地 M' },
    { id: 'r40', cell: [2, 3], front: 'S', zone: 'res', look: 'construction', name: 'パレルモ北部・住宅予備地 N' },
    { id: 'r41', cell: [2, 4], front: 'S', zone: 'res', look: 'construction', name: 'パレルモ北部・住宅予備地 O' },
    { id: 'r42', cell: [3, 0], front: 'S', zone: 'res', look: 'construction', name: 'パレルモ北部・住宅予備地 P' },
    { id: 'r43', cell: [3, 1], front: 'S', zone: 'res', look: 'construction', name: 'パレルモ北部・住宅予備地 Q' },
    { id: 'r44', cell: [5, 0], front: 'S', zone: 'res', look: 'construction', name: 'パレルモ北部・住宅予備地 R' },
    { id: 'r45', cell: [3, 3], front: 'S', zone: 'res', look: 'construction', name: 'パレルモ北部・住宅予備地 S' },
    { id: 'r46', cell: [3, 4], front: 'S', zone: 'res', look: 'construction', name: 'パレルモ北部・住宅予備地 T' },
  ],
  view: { x0: -900, x1: 760, z0: -640, z1: 600 },
  /* the fixed test cameras (window.__city.view('mid' / 'max')) look at the Microcentro */
  benchViews: { mid: { tx: 260, tz: -100, span: 260 }, max: { tx: 280, tz: -100, span: 60 } },
  core: { x0: -880, x1: 720, z0: -640, z1: 600 },
  plan: { x0: -1060, x1: 740, z0: -820, z1: 680 },
  /* the shore of the Río de la Plata: [z, x], water lies EAST of it */
  coast: [[-2400, 980], [-1400, 860], [-800, 760], [-400, 700], [0, 690], [400, 700], [700, 720], [1000, 800], [2400, 960]],
  /* the Riachuelo: [x, z] centre line, meandering east to its mouth at La Boca */
  river: { pts: [[-2000, 980], [-1200, 900], [-800, 820], [-500, 760], [-200, 740], [100, 700], [300, 660], [480, 640], [620, 650], [760, 660], [2000, 660]], w: 44, promenade: 6 },
  islands: [],
  canals: [],
  terrain: null,
  /* the grid's avenues (compressed) */
  roads: [
    { v: 60, a: -1400, b: 640, cls: 'arterial', name: '7月9日大通り' },
    { h: 0, a: -1400, b: 380, cls: 'arterial', name: '5月大通り〜リバダビア' },
    { h: -200, a: -1400, b: 'coast', cls: 'general', name: 'コリエンテス通り' },
    { h: -400, a: -1400, b: 'coast', cls: 'general', name: 'コルドバ通り' },
    { h: 220, a: -1400, b: 'coast', cls: 'general', name: 'インデペンデンシア通り' },
    { h: 440, a: -1400, b: 'coast', cls: 'general', name: 'サン・フアン通り' },
    { h: -700, a: -1400, b: 'coast', cls: 'general', name: 'サンタ・フェ通り' },
    { v: 480, a: -1400, b: 640, cls: 'general', name: 'レアンドロ・アレム通り〜パセオ・コロン' },
    { v: -300, a: -1400, b: 700, cls: 'general', name: 'カジャオ〜エントレ・リオス通り' },
    { v: -700, a: -1400, b: 700, cls: 'general', name: 'プエイレドン〜ハフハイ通り' },
    { v: 300, a: 620, b: 1400, cls: 'general', name: 'リアチュエロを渡る橋の通り' },
  ],
  /* the diagonals of the founding centre, and the shore road */
  curves: [
    { name: '北の斜めの大通り', cls: 'general', pts: [[380, -10], [260, -110], [150, -190], [60, -260]] },
    { name: '南の斜めの大通り', cls: 'general', pts: [[380, 10], [280, 90], [180, 160], [100, 220]] },
    { name: '海岸通り', cls: 'general', pts: [[640, -800], [660, -400], [650, 0], [660, 400], [680, 620]] },
  ],
  roadGraph: null,
  parks: [
    { name: 'パレルモの森', rect: [-200, -1300, 600, -900], trees: 1.2, pond: [200, -1100, 26], lawn: true },
    { name: 'レサマ公園', rect: [440, 360, 540, 440], trees: 1.1 },
    { name: 'サン・マルティン広場', rect: [360, -470, 440, -400], trees: 1.0 },
    { name: '議会前広場', rect: [-220, -30, -140, 30], trees: 0.8 },
    { name: '南の自然保護区', rect: [560, -200, 680, 300], trees: 1.0, lawn: true },
  ],
  plazas: [{ name: '5月広場', rect: [370, -24, 420, 24] }],
  ports: [],
  rails: [],
  expressway: null,
  bridge: null,
  landmarks: [],
  entities: [
    { id: 'ent.player', name: 'あなたの会社', rel: 'self', logo: '#c9a227', mark: 'キ' },
    { id: 'ent.player.person', name: 'あなた（個人）', rel: 'self-person' },
    { id: 'ent.rival.plata', name: 'プラタ・ホールディングス', rel: 'rival', logo: '#c0392b', mark: 'P' },
    { id: 'ent.bank.capitalia', name: 'キャピタリア中央銀行', rel: 'partner', logo: '#1f5fa8', mark: '銀' },
    { id: 'ent.exchange.bue', name: 'ブエノスアイレス 証券取引所', rel: 'market' },
    { id: 'ent.ib.madero', name: 'マデロ・キャピタル', rel: 'partner', logo: '#6c3fa0', mark: 'M' },
    { id: 'ent.re.recoleta', name: 'レコレタ不動産', rel: 'partner', logo: '#1e8c6b', mark: 'R' },
    { id: 'ent.media', name: 'キャピタリア経済新聞', rel: 'media', logo: '#8a6d1f', mark: '経' },
  ],
  /* the game's buildings in Buenos Aires (default placement only; the game's own state decides where a facility is) */
  facilities: [
    { id: 'hq', name: '自社 ブエノスアイレス拠点', sub: 'キャピタリア・ホールディングス ブエノスアイレス', cat: 'own', type: 'hq', at: [260, -120], min: [34, 34], entity: 'ent.player', fn: ['企業経営', '財務', '人事'] },
    { id: 'bank', name: '銀行', sub: 'キャピタリア中央銀行 ブエノスアイレス支店', cat: 'bank', type: 'bank', at: [320, -60], min: [24, 24], entity: 'ent.bank.capitalia', fn: ['融資', '借入金の管理'] },
    { id: 'exchange', name: '証券取引所', sub: 'ブエノスアイレス 証券取引所', cat: 'exchange', type: 'exchange', at: [200, -60], min: [28, 28], entity: 'ent.exchange.bue', fn: ['株式売買', '信用取引', '空売り'] },
    { id: 'ib', name: '投資銀行', sub: 'マデロ・キャピタル', cat: 'ib', type: 'tower', at: [540, -320], min: [32, 32], entity: 'ent.ib.madero', fn: ['M&A', 'IPO', '資金調達'] },
    { id: 're', name: '不動産会社', sub: 'レコレタ不動産', cat: 're', type: 'office', at: [0, -500], min: [16, 16], entity: 'ent.re.recoleta', fn: ['不動産投資', '物件管理'] },
    { id: 'rival1', name: '他社本社', sub: 'プラタ・ホールディングス', cat: 'rival', type: 'tower', at: [540, -440], min: [32, 32], entity: 'ent.rival.plata', fn: ['企業情報', '買収'] },
    { id: 'factory', name: '工場', sub: 'バラカス工場', cat: 'factory', type: 'factory', at: [-300, 560], min: [34, 30], entity: 'ent.player', fn: ['生産', '設備投資'] },
    { id: 'station', name: '空港・駅', sub: 'ブエノスアイレスのターミナル駅', cat: 'station', type: 'public', at: [380, -560], min: [30, 26], entity: null, fn: ['都市間移動', '出張'] },
    { id: 'news', name: '新聞社', sub: 'キャピタリア経済新聞 ブエノスアイレス', cat: 'news', type: 'public', at: [-60, -60], min: [28, 24], entity: 'ent.media', fn: ['経済ニュース'] },
  ],
};

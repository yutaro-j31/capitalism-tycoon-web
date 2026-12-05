/* =====================================================================
   District profiles: FRANKFURT (Phase 7). Same fields as districts-tokyo.js. The first district whose area holds a point wins, so the
   narrow ones come first; the last one is the fallback. Character as generally described (docs/PHASE7.md §2; densities are not from
   measured data): the towers of the banking district by the Taunusanlage, the reconstructed half-timbered old town by the Römerberg,
   shops and offices in the Innenstadt (the Zeil), villas, flats and some towers in the Westend, the trade fair and new towers to the west,
   Gründerzeit flats in Nordend, Bornheim and Sachsenhausen, the apple-wine quarter in Alt-Sachsenhausen, the east harbour's industry.
   Building types: the shared kit, the UK kit's slim tower and the German kit (assets-de.js).
   ===================================================================== */
'use strict';
CE.PROFILES.frankfurt.districts = [
  /* ---------- the centre ---------- */
  { id: 'fraaltstadt', core: true, fallback: ['fachwerk', 'historic', 'restaurant', 'parking'], name: '旧市街（レーマーベルク）', role: '再建された木骨組みの町家・教会', area: [-150, -120, 300, 60],
    mix: { fachwerk: 3, historic: 1.6, restaurant: 1.2, commercial: 0.6, hotel: 0.3 }, lot: [8, 18],
    setback: { front: [0, 0], side: [0, 0], rear: [0.5, 1.5] }, yard: 'none',
    height: { mul: 0.6, cap: 30 }, roads: { local: { spacing: 36, jitter: 5, drop: 0.15 } }, green: { street: 'street', density: 0.3 }, blend: 12 },
  { id: 'frabanken', core: true, fallback: ['office', 'bank', 'tower', 'parking'], name: '銀行街（バンケンフィアテル）', role: '超高層の銀行・保険会社', area: [-760, -470, -150, 110],
    mix: { tower: 3, slimtower: 1.2, office: 2, bank: 1.4, hotel: 0.6, curved: 0.5, twin: 0.3, gruenderzeit: 0.4 }, lot: [26, 56],
    setback: { front: [2, 5], side: [1, 3], rear: [1, 3] }, yard: 'plaza',
    height: { mul: 1.4, cap: 240, focus: { x: -420, z: -200, r: 160, k: 1.4 } }, roads: { local: { spacing: 56, jitter: 3, drop: 0.1 } }, green: { street: 'street', density: 0.6 }, blend: 16 },
  { id: 'frainnen', core: true, fallback: ['commercial', 'office', 'gruenderzeit', 'parking'], name: 'インネンシュタット（ツァイル）', role: '商店街・百貨店・オフィス', area: [-150, -470, 620, 100],
    mix: { commercial: 2.4, dept: 1, office: 2, gruenderzeit: 1, restaurant: 0.8, hotel: 0.6, historic: 0.4 }, lot: [14, 36],
    setback: { front: [0, 1], side: [0, 0.5], rear: [1, 2] }, yard: 'none',
    height: { mul: 0.9, cap: 80 }, roads: { local: { spacing: 48, jitter: 3, drop: 0.1 } }, green: { street: 'street', density: 0.5 }, blend: 16 },
  { id: 'frawestend', core: true, fallback: ['gruenderzeit', 'office', 'house', 'parking'], name: 'ヴェストエンド', role: '邸宅と集合住宅、オフィスの高層', area: [-2000, -2000, -400, -470],
    mix: { gruenderzeit: 2.4, house: 1, office: 1.2, tower: 0.4, apartment: 0.6, condo: 0.4 }, lot: [14, 34], res: true,
    setback: { front: [3, 5], side: [1, 2], rear: [2, 4] }, yard: 'none',
    height: { mul: 0.75, cap: 60 }, roads: { local: { spacing: 52, jitter: 4, drop: 0.1 } }, green: { street: 'street', density: 0.6 }, blend: 20 },
  { id: 'framesse', core: true, fallback: ['office', 'apartment', 'tower', 'parking'], name: 'メッセ・ヨーロッパ地区', role: '見本市と新しい高層', area: [-2000, -470, -760, 200],
    mix: { office: 2, tower: 0.8, apartment: 1.4, condo: 0.8, complex: 0.6, hotel: 0.5, warehouse: 0.4 }, lot: [24, 56],
    setback: { front: [3, 6], side: [1, 3], rear: [1, 3] }, yard: 'plaza',
    height: { mul: 0.9, cap: 120 }, roads: { local: { spacing: 60, jitter: 2, drop: 0.15 } }, green: { street: 'street', density: 0.5 }, blend: 16 },
  { id: 'fraosthafen', core: true, fallback: ['warehouse', 'factory', 'yard', 'parking'], name: '東港・フェッヒェンハイム', role: '港と北東の工業・倉庫', area: [780, -2000, 2000, 200],
    mix: { warehouse: 2.6, factory: 1.2, yard: 1, office: 0.5, parking: 0.5 }, lot: [26, 64],
    setback: { front: [3, 6], side: [2, 4], rear: [1, 3] }, yard: 'parking',
    height: { mul: 0.75, cap: 40 }, roads: { local: { spacing: 60, jitter: 3, drop: 0.2 } }, green: { street: 'street', density: 0.3 }, blend: 16 },
  { id: 'fraaltsachs', core: true, fallback: ['fachwerk', 'restaurant', 'gruenderzeit', 'parking'], name: 'アルト・ザクセンハウゼン', role: 'りんご酒の酒場と町家', area: [100, 200, 600, 420],
    mix: { fachwerk: 2, restaurant: 2, gruenderzeit: 1.2, commercial: 0.5 }, lot: [8, 20],
    setback: { front: [0, 0.5], side: [0, 0], rear: [0.5, 1.5] }, yard: 'none',
    height: { mul: 0.6, cap: 25 }, roads: { local: { spacing: 40, jitter: 5, drop: 0.1 } }, green: { street: 'street', density: 0.4 }, blend: 12 },
  /* ---------- the outer city ---------- */
  { id: 'franordend', core: true, fallback: ['gruenderzeit', 'apartment', 'restaurant', 'parking'], name: 'ノルトエント・ボルンハイム', role: 'グリュンダーツァイトの集合住宅', area: [-400, -2000, 2000, -300],
    mix: { gruenderzeit: 4, apartment: 0.8, restaurant: 0.6, commercial: 0.5, school: 0.3 }, lot: [12, 30], res: true,
    setback: { front: [1, 3], side: [0, 0], rear: [2, 4] }, yard: 'none',
    height: { mul: 0.7, cap: 30 }, roads: { local: { spacing: 52, jitter: 3, drop: 0.08 } }, green: { street: 'street', density: 0.6 }, blend: 20 },
  { id: 'fraostend', core: true, fallback: ['gruenderzeit', 'office', 'apartment', 'parking'], name: 'オストエント', role: '集合住宅とオフィス', area: [620, -470, 780, 200],
    mix: { gruenderzeit: 2, office: 1.4, apartment: 1, tower: 0.3, warehouse: 0.4 }, lot: [14, 34], res: true,
    setback: { front: [1, 2], side: [0, 0.5], rear: [1, 3] }, yard: 'none',
    height: { mul: 0.75, cap: 60 }, roads: { local: { spacing: 52, jitter: 3, drop: 0.1 } }, green: { street: 'street', density: 0.5 }, blend: 20 },
  { id: 'frasachsen', core: true, fallback: ['gruenderzeit', 'house', 'apartment', 'parking'], name: 'ザクセンハウゼン（南岸）', role: '集合住宅と戸建て、博物館の並ぶ岸', area: [-2000, 200, 2000, 2000],
    mix: { gruenderzeit: 2.6, house: 1.4, apartment: 1, historic: 0.4, restaurant: 0.5, school: 0.3 }, lot: [12, 30], res: true,
    setback: { front: [2, 4], side: [0.5, 1], rear: [2, 4] }, yard: 'none',
    height: { mul: 0.65, cap: 30 }, roads: { local: { spacing: 52, jitter: 4, drop: 0.1 } }, green: { street: 'street', density: 0.6 }, blend: 20 },
];

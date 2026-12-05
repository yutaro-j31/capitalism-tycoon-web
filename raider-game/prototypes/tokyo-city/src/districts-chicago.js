/* =====================================================================
   District profiles: CHICAGO (Phase 7). Same fields as districts-tokyo.js. The first district whose area holds a point
   wins, so the narrow ones come first; the last one is the fallback. Character as generally described (docs/PHASE7.md §2;
   densities are not from measured data): the Loop and River North are the tower core on the grid, Streeterville and the
   Gold Coast are high-rise flats by the lake with greystones and row houses behind, the West Loop is old warehouses turned
   into offices and restaurants, greystone two-flats fill the inner neighbourhoods and bungalows the outer belt, industry
   lies south-west along the old river and canal corridor.
   Building types: the shared kit plus the USA kit (assets-usa.js) and the Chicago kit (assets-chicago.js).
   ===================================================================== */
'use strict';
CE.PROFILES.chicago.districts = [
  /* ---------- the core ---------- */
  { id: 'loop', core: true, fallback: ['commercial', 'office', 'restaurant', 'parking'], name: 'ループ', role: '超高層のオフィス街（格子の街区）', area: [-400, -250, 530, 300],
    mix: { tower: 3, deco: 1.2, castiron: 0.6, office: 1.6, bank: 1, historic: 0.8, curved: 0.6, twin: 0.5, hotel: 0.6, dept: 0.4, complex: 0.4 }, lot: [26, 56],
    setback: { front: [0, 2], side: [0, 1], rear: [0.5, 1.5] }, yard: 'plaza',
    height: { mul: 1.6, cap: 320, focus: { x: -60, z: 120, r: 200, k: 1.5 } }, roads: { local: { spacing: 44, axis: 'h', jitter: 1, drop: 0.05 } }, green: { street: 'street', density: 0.5 }, blend: 20 },
  { id: 'rivernorth', core: true, fallback: ['commercial', 'office', 'restaurant', 'parking'], name: 'リバー・ノース', role: 'ホテル・商業・高層住宅（北ミシガン通り）', area: [-440, -720, 320, -250],
    mix: { hotel: 1.4, condo: 0.8, commercial: 1.4, restaurant: 1, office: 1.2, tower: 1, deco: 0.6, castiron: 0.8, dept: 0.4 }, lot: [20, 48],
    setback: { front: [0, 2], side: [0, 1], rear: [1, 2] }, yard: 'plaza',
    height: { mul: 1.2, cap: 240 }, roads: { local: { spacing: 44, axis: 'h', jitter: 1, drop: 0.05 } }, green: { street: 'street', density: 0.6 }, blend: 20 },
  { id: 'streeterville', core: true, fallback: ['greystone', 'bungalow', 'house', 'apartment', 'parking'], name: 'ストリータービル', role: '湖畔の高層住宅・ホテル・病院', area: [320, -720, 900, -250],
    mix: { condo: 1.2, tower: 1.2, hotel: 1, office: 1, apartment: 0.8, public: 0.6, curved: 0.4 }, lot: [24, 52],
    setback: { front: [1, 3], side: [1, 2], rear: [1, 2] }, yard: 'plaza', res: true,
    height: { mul: 1.4, cap: 260 }, roads: { local: { spacing: 46, axis: 'h', jitter: 1, drop: 0.05 } }, green: { street: 'street', density: 0.7 }, blend: 20 },
  { id: 'goldcoast', core: true, fallback: ['greystone', 'bungalow', 'house', 'apartment', 'parking'], name: 'ゴールド・コースト／リンカーン・パーク', role: '湖畔の高層住宅と石造りの住宅', area: [-200, -1200, 900, -720],
    mix: { greystone: 3.6, brownstone: 1.2, condo: 0.6, apartment: 0.4, restaurant: 0.4 }, lot: [8, 32], res: true,
    setback: { front: [2, 4], side: [0, 0.6], rear: [2, 5] }, yard: 'garden',
    height: { mul: 0.8, cap: 120 }, roads: { local: { spacing: 40, axis: 'h', jitter: 1, drop: 0.05 } }, green: { street: 'street', yard: 'park', density: 1.1 }, blend: 20 },
  { id: 'westloop', core: true, fallback: ['commercial', 'office', 'restaurant', 'parking'], name: 'ウエスト・ループ', role: '倉庫を転用したオフィス・飲食（旧市場の街）', area: [-900, -250, -400, 300],
    mix: { castiron: 1.6, warehouse: 1.4, office: 1.4, restaurant: 1.2, condo: 0.5, commercial: 0.8, parking: 0.4 }, lot: [18, 44],
    setback: { front: [0, 1.5], side: [0, 1], rear: [1, 2] }, yard: 'none',
    height: { mul: 0.9, cap: 120 }, roads: { local: { spacing: 44, axis: 'h', jitter: 1, drop: 0.08 } }, green: { street: 'street', density: 0.5 }, blend: 20 },
  { id: 'southloop', core: true, fallback: ['greystone', 'bungalow', 'house', 'apartment', 'parking'], name: 'サウス・ループ', role: '高層住宅とロフト（旧印刷街）', area: [-400, 300, 900, 900],
    mix: { condo: 0.8, apartment: 2, castiron: 1, office: 0.6, commercial: 0.6, restaurant: 0.5, parking: 0.3 }, lot: [16, 44], res: true,
    setback: { front: [0, 2], side: [0, 1], rear: [1, 3] }, yard: 'none',
    height: { mul: 1.0, cap: 160 }, roads: { local: { spacing: 44, axis: 'h', jitter: 1, drop: 0.06 } }, green: { street: 'street', density: 0.7 }, blend: 20 },
  /* ---------- the inner neighbourhoods and the outer belt ---------- */
  { id: 'northwest', core: true, fallback: ['greystone', 'bungalow', 'house', 'apartment', 'parking'], name: 'ウィッカー・パーク／ローガン・スクエア', role: 'グレーストーンの二世帯住宅と商店街', area: [-700, -1200, -200, -250],
    mix: { greystone: 5, apartment: 0.4, commercial: 0.6, restaurant: 0.5, bungalow: 0.6 }, lot: [8, 32], res: true,
    setback: { front: [2, 4], side: [0, 0.8], rear: [2, 6] }, yard: 'garden',
    height: { mul: 0.6, cap: 30 }, roads: { local: { spacing: 40, axis: 'h', jitter: 1, drop: 0.05 } }, green: { street: 'street', yard: 'park', density: 1.2 }, blend: 20 },
  /* the bungalow belt reaches into the plan on its west edge (the farthest from the Loop in this compressed layout) */
  { id: 'bungalowwest', core: true, fallback: ['bungalow', 'greystone', 'house', 'apartment', 'parking'], name: '西のバンガロー・ベルト', role: 'シカゴ・バンガロー（20 世紀初めの平屋の住宅地）', area: [-2000, -1200, -700, -250],
    mix: { bungalow: 3.2, greystone: 0.8, apartment: 0.4, commercial: 0.4 }, lot: [8, 32], res: true,
    setback: { front: [3, 5], side: [0.8, 1.6], rear: [3, 6] }, yard: 'garden',
    height: { mul: 0.5, cap: 14 }, roads: { local: { spacing: 40, axis: 'h', jitter: 1, drop: 0.05 } }, green: { street: 'street', yard: 'park', density: 1.0 }, blend: 20 },
  { id: 'westside', core: true, fallback: ['greystone', 'bungalow', 'house', 'apartment', 'parking'], name: 'ウエスト・サイド', role: 'グレーストーンの二世帯住宅と集合住宅', area: [-2000, -250, -900, 300],
    mix: { greystone: 4.5, apartment: 0.4, bungalow: 0.8, commercial: 0.4, warehouse: 0.3 }, lot: [8, 32], res: true,
    setback: { front: [2, 4], side: [0, 0.8], rear: [2, 6] }, yard: 'garden',
    height: { mul: 0.55, cap: 28 }, roads: { local: { spacing: 40, axis: 'h', jitter: 1, drop: 0.05 } }, green: { street: 'street', yard: 'park', density: 1.2 }, blend: 20 },
  { id: 'southind', core: true, fallback: ['warehouse', 'yard', 'office', 'parking'], name: '南西の工業地帯', role: '工業・物流（旧運河と川の沿い）', area: [-2000, 300, -400, 1000],
    mix: { warehouse: 2.4, factory: 1.4, yard: 1.6, parking: 0.5, office: 0.3 }, lot: [28, 70],
    setback: { front: [3, 7], side: [2, 4], rear: [1, 3] }, yard: 'parking',
    height: { mul: 1.0, cap: 50 }, roads: { local: { spacing: 64, axis: 'h', jitter: 2, drop: 0.2 } }, green: { street: 'street', density: 0.3 }, blend: 16 },
  { id: 'bungalownorth', core: true, fallback: ['greystone', 'bungalow', 'house', 'apartment', 'parking'], name: '北のバンガロー・ベルト', role: 'バンガローと二世帯住宅の住宅地', area: [-2000, -2000, 2000, -1200],
    mix: { bungalow: 3, greystone: 1.4, apartment: 0.6, commercial: 0.4 }, lot: [8, 22], res: true,
    setback: { front: [3, 5], side: [0.6, 1.2], rear: [3, 7] }, yard: 'garden',
    height: { mul: 0.45, cap: 22 }, roads: { local: { spacing: 40, axis: 'h', jitter: 1, drop: 0.05 } }, green: { street: 'street', yard: 'park', density: 1.3 }, blend: 20 },
  { id: 'bungalowsouth', core: true, fallback: ['greystone', 'bungalow', 'house', 'apartment', 'parking'], name: '南のバンガロー・ベルト', role: 'バンガローと二世帯住宅の住宅地', area: [-2000, 900, 2000, 2000],
    mix: { bungalow: 3, greystone: 1.4, apartment: 0.6, commercial: 0.4, warehouse: 0.2 }, lot: [8, 22], res: true,
    setback: { front: [3, 5], side: [0.6, 1.2], rear: [3, 7] }, yard: 'garden',
    height: { mul: 0.45, cap: 22 }, roads: { local: { spacing: 40, axis: 'h', jitter: 1, drop: 0.05 } }, green: { street: 'street', yard: 'park', density: 1.3 }, blend: 20 },
];

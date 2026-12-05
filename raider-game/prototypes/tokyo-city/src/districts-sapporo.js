/* =====================================================================
   District profiles: SAPPORO (Phase 7). Same fields as districts-tokyo.js. The first district whose area holds a point wins, so the
   narrow ones come first; the last one is the fallback. Character as generally described (docs/PHASE7.md §2; densities are not from
   measured data): towers at the station, offices, banks and hotels along Odori and the station avenue, the shopping arcade
   (Tanukikoji) between Odori and Susukino, the entertainment district at Susukino, housing west, north and south, older industry and
   new flats east of the Sosei. A regular grid (square blocks, few dropped roads). Building types: the shared Japanese kit.
   ===================================================================== */
'use strict';
CE.PROFILES.sapporo.districts = [
  /* ---------- the centre ---------- */
  { id: 'sapekimae', core: true, fallback: ['office', 'commercial', 'hotel', 'parking'], name: '札幌駅前', role: '駅の超高層と百貨店', area: [-360, -720, 260, -470],
    mix: { tower: 2.2, twin: 0.4, office: 2, dept: 1.2, hotel: 1, commercial: 1, complex: 0.4, restaurant: 0.4 }, lot: [26, 60],
    setback: { front: [3, 8], side: [1, 3], rear: [1, 3] }, yard: 'plaza',
    height: { mul: 1.1, cap: 180, focus: { x: -80, z: -600, r: 120, k: 1.4 } }, roads: { local: { spacing: 60, jitter: 0, drop: 0.05 } }, green: { street: 'street', density: 0.6 }, blend: 16 },
  { id: 'sapodori', core: true, fallback: ['office', 'bank', 'hotel', 'parking'], name: '大通・駅前通', role: 'オフィス・銀行・ホテル（大通公園の両側）', area: [-760, -720, 0, -30],
    mix: { office: 3, bank: 1, hotel: 1, tower: 0.6, commercial: 0.8, restaurant: 0.6, historic: 0.3, apartment: 0.3 }, lot: [22, 50],
    setback: { front: [1, 3], side: [0.5, 1.5], rear: [1, 2] }, yard: 'none',
    height: { mul: 0.9, cap: 120 }, roads: { local: { spacing: 60, jitter: 0, drop: 0.03 } }, green: { street: 'street', density: 0.6 }, blend: 16 },
  { id: 'saptanuki', core: true, fallback: ['commercial', 'restaurant', 'zakkyo', 'parking'], name: '狸小路・南 1〜3 条', role: '商店街と百貨店', area: [-560, -30, 40, 240],
    mix: { commercial: 3, dept: 0.8, restaurant: 1.6, zakkyo: 1.2, office: 0.8, hotel: 0.6, konbini: 0.4 }, lot: [10, 26],
    setback: { front: [0, 0.5], side: [0, 0], rear: [0, 1] }, yard: 'none',
    height: { mul: 0.8, cap: 80 }, roads: { local: { spacing: 60, jitter: 0, drop: 0.02 }, alley: { spacing: 30, w: 3.6, prob: 0.3 } }, green: { street: 'street', density: 0.4 }, blend: 16 },
  { id: 'susukino', core: true, fallback: ['zakkyo', 'restaurant', 'hotel', 'parking'], name: 'すすきの', role: '飲食店と雑居ビルの歓楽街', area: [-560, 240, 80, 480],
    mix: { zakkyo: 3, restaurant: 2.4, hotel: 1, commercial: 1.2, konbini: 0.6, apartment: 0.4 }, lot: [10, 24],
    setback: { front: [0, 0], side: [0, 0], rear: [0, 0.8] }, yard: 'none',
    height: { mul: 0.8, cap: 80 }, roads: { local: { spacing: 60, jitter: 0, drop: 0.02 }, alley: { spacing: 30, w: 3.4, prob: 0.4 } }, green: { street: 'street', density: 0.3 }, blend: 16 },
  { id: 'saphigashi', core: true, fallback: ['apartment', 'warehouse', 'office', 'parking'], name: '創成イースト', role: '古い工場・倉庫と新しい集合住宅', area: [0, -720, 2000, 480],
    mix: { apartment: 2.2, condo: 1, warehouse: 1, office: 1, factory: 0.4, restaurant: 0.5, konbini: 0.5, house: 0.6 }, lot: [14, 34], res: true,
    setback: { front: [1, 2], side: [0.5, 1], rear: [1, 2] }, yard: 'none',
    height: { mul: 0.75, cap: 60 }, roads: { local: { spacing: 60, jitter: 1, drop: 0.05 } }, green: { street: 'street', density: 0.5 }, utility: true, blend: 20 },
  /* ---------- the outer city ---------- */
  { id: 'maruyama', core: true, fallback: ['apartment', 'house', 'condo', 'parking'], name: '円山・西の住宅地', role: '集合住宅と戸建て', area: [-2000, -720, -560, 2000],
    mix: { apartment: 2.4, condo: 1.2, house: 1.6, konbini: 0.6, restaurant: 0.5, school: 0.4, shrine: 0.2 }, lot: [12, 28], res: true,
    setback: { front: [1, 2], side: [0.5, 1], rear: [1, 2] }, yard: 'none',
    height: { mul: 0.65, cap: 50 }, roads: { local: { spacing: 60, jitter: 1, drop: 0.05 } }, green: { street: 'street', density: 0.5 }, utility: true, blend: 20 },
  { id: 'sapnaebo', core: true, fallback: ['warehouse', 'factory', 'yard', 'parking'], name: '苗穂・東の工業地帯', role: '鉄道の工場・倉庫・物流', area: [300, -2000, 2000, -720],
    mix: { warehouse: 2.6, factory: 1.2, yard: 1, apartment: 0.6, parking: 0.5, office: 0.4 }, lot: [26, 64],
    setback: { front: [3, 6], side: [2, 4], rear: [1, 3] }, yard: 'parking',
    height: { mul: 0.7, cap: 36 }, roads: { local: { spacing: 60, jitter: 2, drop: 0.15 } }, green: { street: 'street', density: 0.3 }, blend: 16 },
  { id: 'sapkita', core: true, fallback: ['house', 'apartment', 'school', 'parking'], name: '北の住宅地（北大の周り）', role: '戸建てと集合住宅、大学', area: [-2000, -2000, 2000, -720],
    mix: { house: 3, apartment: 2, school: 0.8, konbini: 0.6, restaurant: 0.4, condo: 0.4 }, lot: [12, 28], res: true,
    setback: { front: [1, 3], side: [0.5, 1], rear: [1, 2] }, yard: 'none',
    height: { mul: 0.55, cap: 40 }, roads: { local: { spacing: 60, jitter: 1, drop: 0.05 } }, green: { street: 'street', density: 0.5 }, utility: true, blend: 20 },
  { id: 'nakajima', core: true, fallback: ['condo', 'apartment', 'house', 'parking'], name: '中島公園・南の住宅地', role: '高層の集合住宅と戸建て', area: [-2000, 480, 2000, 2000],
    mix: { condo: 1.6, apartment: 2.2, house: 1.6, hotel: 0.3, konbini: 0.6, restaurant: 0.4 }, lot: [12, 28], res: true,
    setback: { front: [1, 2], side: [0.5, 1], rear: [1, 2] }, yard: 'none',
    height: { mul: 0.7, cap: 60 }, roads: { local: { spacing: 60, jitter: 1, drop: 0.05 } }, green: { street: 'street', density: 0.5 }, utility: true, blend: 20 },
];

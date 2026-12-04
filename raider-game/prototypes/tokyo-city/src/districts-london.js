/* =====================================================================
   District profiles: LONDON (Phase 6C). Same fields as districts-tokyo.js. The first district whose area holds a point
   wins, so the narrow ones come first; the last one is the fallback. Character as generally described (docs/PHASE6C.md §2;
   densities are not from measured data): the City is an office core on an irregular street pattern with a tower cluster,
   the West End / Mayfair / Bloomsbury are Georgian streets and squares, the inner suburbs are Victorian terraces,
   Canary Wharf is a tower cluster on the former docks, and industry and logistics lie east along the river.
   Building types: the shared kit plus the UK kit (assets-uk.js).
   ===================================================================== */
'use strict';
CE.PROFILES.london.districts = [
  /* ---------- core districts: north bank ---------- */
  { id: 'canarywharf', core: true, fallback: ['office', 'commercial', 'historic', 'restaurant', 'parking'], name: 'カナリー・ワーフ', role: '旧ドック跡の超高層オフィス街', area: [560, -20, 900, 280],
    mix: { tower: 3, slimtower: 1.6, curved: 1, twin: 0.6, office: 1.2, hotel: 0.4, condo: 0.6, complex: 0.6 }, lot: [34, 70],
    setback: { front: [2, 5], side: [1, 3], rear: [1, 3] }, yard: 'plaza',
    height: { mul: 1.7, cap: 240, focus: { x: 700, z: 120, r: 120, k: 1.4 } }, roads: { local: { spacing: 60, jitter: 4, drop: 0.2 } }, green: { street: 'street', density: 0.6 }, blend: 20 },
  { id: 'city', core: true, fallback: ['office', 'commercial', 'historic', 'restaurant', 'parking'], name: 'シティ', role: '金融街（中世の不規則な街路と超高層）', area: [-40, -300, 300, 40],
    mix: { slimtower: 2.6, tower: 1.2, curved: 1, office: 2, bank: 1, historic: 1, twin: 0.3, complex: 0.4 }, lot: [24, 56],
    setback: { front: [0, 1], side: [0, 0.5], rear: [0.5, 2] }, yard: 'plaza',
    height: { mul: 1.4, cap: 300, focus: { x: 150, z: -130, r: 110, k: 1.4 } }, roads: { local: { spacing: 64, jitter: 7, drop: 0.4 } }, green: { street: 'street', density: 0.3 }, blend: 16 },
  { id: 'westend', core: true, fallback: ['commercial', 'office', 'georgian', 'restaurant', 'parking'], name: 'ウエスト・エンド', role: '商業・劇場・飲食（ジョージアン期の街並み）', area: [-300, -300, -40, 40],
    mix: { commercial: 2, restaurant: 1.6, georgian: 1.6, hotel: 1, office: 0.8, dept: 0.4 }, lot: [10, 24],
    setback: { front: [0, 0.5], side: [0, 0], rear: [0.5, 2] }, yard: 'none',
    height: { mul: 0.6, cap: 40 }, roads: { local: { spacing: 30, jitter: 5, drop: 0.15 }, alley: { spacing: 26, w: 3.2, prob: 0.6 } }, green: { street: 'street', density: 0.4 }, blend: 16 },
  { id: 'mayfair', core: true, fallback: ['commercial', 'office', 'georgian', 'restaurant', 'parking'], name: 'メイフェア', role: '高級ホテル・オフィス・タウンハウス', area: [-600, -300, -300, 40],
    mix: { georgian: 2.4, hotel: 1.4, office: 1, mansion: 0.8, commercial: 0.6 }, lot: [10, 24],
    setback: { front: [0, 1], side: [0, 0], rear: [1, 3] }, yard: 'none',
    height: { mul: 0.55, cap: 35 }, roads: { local: { spacing: 36, jitter: 4, drop: 0.15 } }, green: { street: 'street', density: 0.6 }, blend: 16 },
  { id: 'bloomsbury', core: true, fallback: ['victorian', 'georgian', 'house', 'apartment', 'parking'], name: 'ブルームズベリー', role: 'スクエアを囲むタウンハウス・大学・博物館', area: [-300, -560, 120, -300],
    mix: { georgian: 3, public: 0.6, office: 0.6, hotel: 0.4, mansion: 0.6 }, lot: [10, 24], res: true,
    setback: { front: [0, 1], side: [0, 0], rear: [1, 3] }, yard: 'none',
    height: { mul: 0.5, cap: 30 }, roads: { local: { spacing: 38, jitter: 3, drop: 0.15 } }, green: { street: 'street', density: 0.7 }, blend: 16 },
  { id: 'eastend', core: true, fallback: ['victorian', 'georgian', 'house', 'apartment', 'parking'], name: 'イースト・エンド', role: '連棟住宅・倉庫を転用した商業', area: [300, -560, 700, -20],
    mix: { victorian: 2.4, warehouse: 1.2, commercial: 1, apartment: 1, restaurant: 0.8, office: 0.6, mansion: 0.4 }, lot: [14, 32], res: true,
    setback: { front: [0, 2], side: [0, 0], rear: [1, 3] }, yard: 'none',
    height: { mul: 0.7, cap: 60 }, roads: { local: { spacing: 32, jitter: 4, drop: 0.15 }, alley: { spacing: 28, w: 3.2, prob: 0.4 } }, green: { street: 'street', density: 0.5 }, blend: 16 },
  { id: 'docklands', core: true, fallback: ['victorian', 'georgian', 'house', 'apartment', 'parking'], name: 'ドックランズ', role: '旧ドック周辺の集合住宅とオフィス', area: [300, -20, 1000, 400],
    mix: { condo: 2, apartment: 1.6, office: 1, warehouse: 0.6, victorian: 0.6 }, lot: [20, 50], res: true,
    setback: { front: [2, 5], side: [1, 3], rear: [1, 3] }, yard: 'garden',
    height: { mul: 0.9, cap: 90 }, roads: { local: { spacing: 50, jitter: 5, drop: 0.2 } }, green: { street: 'street', yard: 'park', density: 0.9 }, blend: 16 },
  /* ---------- south bank ---------- */
  { id: 'southbank', core: true, fallback: ['commercial', 'office', 'georgian', 'restaurant', 'parking'], name: 'サウスバンク', role: '川沿いの文化施設・オフィス・住宅', area: [-560, 40, 300, 300],
    mix: { office: 1.4, apartment: 1.4, public: 0.8, commercial: 1, victorian: 1.2, hotel: 0.4, condo: 0.2, restaurant: 0.6 }, lot: [10, 40],
    setback: { front: [0, 2], side: [0, 1], rear: [1, 3] }, yard: 'none',
    height: { mul: 0.7, cap: 80 }, roads: { local: { spacing: 40, jitter: 5, drop: 0.2 } }, green: { street: 'street', density: 0.6 }, blend: 16 },
  /* ---------- outer districts ---------- */
  { id: 'eastind', core: true, fallback: ['warehouse', 'yard', 'office', 'parking'], name: '東ロンドンの工業地帯', role: '工業・物流（川沿い）', area: [700, -2000, 2000, -20],
    mix: { warehouse: 2.8, factory: 1.2, yard: 0.6, parking: 0.6, office: 0.4 }, lot: [28, 70],
    setback: { front: [3, 7], side: [2, 4], rear: [1, 3] }, yard: 'parking',
    height: { mul: 1.0, cap: 60 }, roads: { local: { spacing: 60, jitter: 6, drop: 0.25 } }, green: { street: 'street', density: 0.3 }, blend: 16 },
  { id: 'westres', core: true, fallback: ['victorian', 'georgian', 'house', 'apartment', 'parking'], name: 'ケンジントン・チェルシー', role: '邸宅街（タウンハウス・マンション・ブロック）', area: [-2000, -560, -600, 2000],
    mix: { mansion: 2, georgian: 1.6, victorian: 1.6, apartment: 0.6, commercial: 0.4 }, lot: [14, 32], res: true,
    setback: { front: [0, 2], side: [0, 0], rear: [1, 3] }, yard: 'garden',
    height: { mul: 0.6, cap: 35 }, roads: { local: { spacing: 36, jitter: 4, drop: 0.15 } }, green: { street: 'street', yard: 'park', density: 0.75 }, blend: 16 },
  { id: 'northres', core: true, fallback: ['victorian', 'georgian', 'house', 'apartment', 'parking'], name: '北ロンドンの住宅地', role: 'ヴィクトリア朝の連棟住宅の街', area: [-2000, -2000, 2000, -560],
    mix: { victorian: 3, mansion: 0.8, apartment: 1, commercial: 0.5, public: 0.2 }, lot: [14, 32], res: true,
    setback: { front: [1, 3], side: [0, 0], rear: [2, 5] }, yard: 'garden',
    height: { mul: 0.5, cap: 30 }, roads: { local: { spacing: 34, jitter: 4, drop: 0.15 } }, green: { street: 'street', yard: 'park', density: 0.75 }, blend: 16 },
  { id: 'southres', core: true, fallback: ['victorian', 'georgian', 'house', 'apartment', 'parking'], name: '南ロンドンの住宅地', role: '連棟住宅と集合住宅', area: [-2000, 300, 2000, 2000],
    mix: { victorian: 2.6, apartment: 1.2, condo: 0.4, commercial: 0.5, warehouse: 0.3 }, lot: [14, 32], res: true,
    setback: { front: [1, 3], side: [0, 0], rear: [2, 5] }, yard: 'garden',
    height: { mul: 0.55, cap: 40 }, roads: { local: { spacing: 36, jitter: 4, drop: 0.15 } }, green: { street: 'street', yard: 'park', density: 0.75 }, blend: 16 },
];

/* =====================================================================
   District profiles: HONG KONG (Phase 6B). Same fields as districts-tokyo.js. The first district whose area holds a
   point wins, so the narrow ones come first. Character as generally described (docs/PHASE6B.md §2; densities are not
   from measured data): the island's shore strip is the business core, the hillside behind it is high-rise housing,
   Kowloon mixes hotels and shops by the harbour with dense shop-houses (唐樓) further in, housing estates beyond, and
   logistics / industry on the western and eastern waterfronts. Building types: the shared kit plus the HK kit (assets-hk.js).
   ===================================================================== */
'use strict';
CE.PROFILES.hongkong.districts = [
  /* ---------- sub-areas ---------- */
  { id: 'yaumatei', parent: 'mongkok', name: '油麻地', role: '唐樓の街並み（細い間口の店舗併用住宅）', area: [-200, -430, 60, -270],
    mix: { tonglau: 6, restaurant: 1, commercial: 0.6 }, lot: [8, 20],
    setback: { front: [0, 0], side: [0, 0], rear: [0.5, 1.5] }, yard: 'none', res: true,
    height: { mul: 0.8, cap: 30 }, roads: { local: { spacing: 30, jitter: 2, drop: 0.1 }, alley: { spacing: 24, w: 3, prob: 0.8, axis: 'h' } }, green: { street: 'street', density: 0.2 }, blend: 8 },

  /* ---------- core districts: Hong Kong Island ---------- */
  { id: 'central', core: true, name: '中環', role: '超高層の金融街', area: [-2000, 90, -110, 236],
    mix: { tower: 3.4, curved: 1, twin: 0.8, bank: 1, office: 1.2, hotel: 0.6, complex: 0.6, historic: 0.3 }, lot: [30, 64],
    setback: { front: [1, 3], side: [0.5, 1.5], rear: [1, 2] }, yard: 'plaza',
    height: { mul: 1.6, cap: 320, focus: { x: -260, z: 170, r: 160, k: 1.5 } }, roads: { local: { spacing: 40, jitter: 3, drop: 0.15 } }, green: { street: 'street', yard: 'palm', density: 0.5 }, blend: 20 },
  { id: 'admiralty', core: true, name: '金鐘', role: '官庁・ホテル・オフィス', area: [-110, 90, 40, 236],
    mix: { tower: 2, hotel: 1.6, curved: 0.8, office: 1, public: 0.4, complex: 0.6 }, lot: [26, 54],
    setback: { front: [2, 4], side: [1, 2], rear: [1, 2] }, yard: 'plaza',
    height: { mul: 1.4, cap: 260 }, roads: { local: { spacing: 46, jitter: 3, drop: 0.2 } }, green: { street: 'street', yard: 'palm', density: 0.6 }, blend: 20 },
  { id: 'wanchai', core: true, name: '灣仔', role: '住商混在の高層', area: [40, 90, 380, 300],
    mix: { pencil: 2.2, office: 1.6, commercial: 1.2, restaurant: 1, tonglau: 1, hotel: 0.6, condo: 0.6 }, lot: [10, 28],
    setback: { front: [0, 1], side: [0, 0.5], rear: [0.5, 2] }, yard: 'none',
    height: { mul: 1.1, cap: 180 }, roads: { local: { spacing: 32, jitter: 2, drop: 0.1 }, alley: { spacing: 28, w: 3.4, prob: 0.6 } }, green: { street: 'street', density: 0.4 }, blend: 20 },
  { id: 'causewaybay', core: true, name: '銅鑼灣', role: '商業・百貨店', area: [380, 90, 2000, 300],
    mix: { dept: 1.6, commercial: 2.4, pencil: 1.4, hotel: 0.8, restaurant: 1.2, complex: 0.6 }, lot: [12, 34],
    setback: { front: [0, 1], side: [0, 0.5], rear: [0.5, 2] }, yard: 'none',
    height: { mul: 1.1, cap: 170 }, roads: { local: { spacing: 34, jitter: 2, drop: 0.1 }, alley: { spacing: 30, w: 3.6, prob: 0.6 } }, green: { street: 'street', density: 0.5 }, blend: 20 },
  { id: 'midlevels', core: true, name: 'ミッドレベル', role: '斜面の高層住宅', area: [-2000, 236, 2000, 2000],
    mix: { pencil: 3.4, condo: 2, apartment: 0.8, court: 0.4 }, lot: [16, 30],
    setback: { front: [1, 3], side: [1, 2], rear: [1, 3] }, yard: 'garden', res: true,
    height: { mul: 1.0, cap: 180 }, roads: { local: { spacing: 48, jitter: 6, drop: 0.3 } }, green: { street: 'street', yard: 'park', density: 1.4 }, blend: 20 },

  /* ---------- core districts: Kowloon ---------- */
  { id: 'tst', core: true, name: '尖沙咀', role: '商業・ホテル（港沿い）', area: [-250, -270, 420, -80],
    mix: { hotel: 2, commercial: 2, complex: 1, tower: 1, dept: 0.8, restaurant: 1, curved: 0.4 }, lot: [16, 40],
    setback: { front: [0, 2], side: [0, 1], rear: [1, 2] }, yard: 'plaza',
    height: { mul: 1.2, cap: 220 }, roads: { local: { spacing: 36, jitter: 3, drop: 0.12 }, alley: { spacing: 30, w: 4, prob: 0.7 } }, green: { street: 'street', yard: 'palm', density: 0.5 }, blend: 20 },
  { id: 'mongkok', core: true, name: '旺角', role: '唐樓と商業の密集地', area: [-250, -540, 420, -270],
    mix: { tonglau: 3, commercial: 2, pencil: 1.4, restaurant: 1.4, office: 0.4 }, lot: [7, 20],
    setback: { front: [0, 0], side: [0, 0], rear: [0.5, 1.5] }, yard: 'none', res: true,
    height: { mul: 1.0, cap: 140 }, roads: { local: { spacing: 30, jitter: 2, drop: 0.1 }, alley: { spacing: 26, w: 3.4, prob: 0.8 } }, green: { street: 'street', density: 0.3 }, blend: 20 },
  { id: 'estates', core: true, name: '九龍の住宅団地', role: '高層の住宅団地', area: [-250, -2000, 540, -540],
    mix: { estate: 3, pencil: 0.8, apartment: 0.6, commercial: 0.3, parking: 0.3 }, lot: [36, 70],
    setback: { front: [4, 8], side: [3, 6], rear: [3, 6] }, yard: 'garden', res: true,
    height: { mul: 1.0, cap: 140 }, roads: { local: { spacing: 80, jitter: 6, drop: 0.25 } }, green: { street: 'street', yard: 'park', density: 1.4 }, blend: 20 },
  { id: 'kowloonbay', core: true, name: '九龍湾', role: '工業・物流と新しいオフィス', area: [420, -2000, 2000, -80],
    mix: { warehouse: 2.2, factory: 1, yard: 1, office: 1.4, tower: 0.4, parking: 0.5 }, lot: [26, 60],
    setback: { front: [3, 7], side: [2, 4], rear: [1, 3] }, yard: 'parking',
    height: { mul: 1.0, cap: 160 }, roads: { local: { spacing: 48, jitter: 6, drop: 0.2 } }, green: { street: 'street', density: 0.4 }, blend: 16 },
  { id: 'westkowloon', core: true, name: '西九龍', role: '物流・工業（港沿い）', area: [-2000, -2000, -250, -80],
    mix: { warehouse: 3, yard: 2, factory: 1, parking: 0.5, condo: 0.4 }, lot: [28, 70],
    setback: { front: [4, 9], side: [2, 4], rear: [1, 3] }, yard: 'parking',
    height: { mul: 1.0, cap: 120 }, roads: { local: { spacing: 80, jitter: 8, drop: 0.3 } }, green: { street: 'street', density: 0.4 }, blend: 16 },
];

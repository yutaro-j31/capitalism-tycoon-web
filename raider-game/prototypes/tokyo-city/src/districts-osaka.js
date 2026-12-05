/* =====================================================================
   District profiles: OSAKA (Phase 7). Same fields as districts-tokyo.js. The first district whose area holds a point wins, so the
   narrow ones come first; the last one is the fallback. Character as generally described (docs/PHASE7.md §2; densities are not from
   measured data): towers at Umeda (Kita), offices and the civic buildings on Nakanoshima and in Semba, dense shops and small mixed
   buildings in Minami (Shinsaibashi, Namba), the old downtown and the Tenjinbashi shopping street at Tenma, temples and housing on the
   Uemachi plateau, the port and industry by the bay. Building types: the shared Japanese kit (the same kit as Tokyo).
   ===================================================================== */
'use strict';
CE.PROFILES.osaka.districts = [
  /* ---------- the centre ---------- */
  { id: 'nakanoshima', core: true, fallback: ['office', 'public', 'historic', 'parking'], name: '中之島・北浜', role: '市役所・古典様式の建物・オフィス（川の南岸）', area: [-320, -200, 520, -110],
    mix: { office: 2.2, historic: 1.4, public: 1, bank: 1, tower: 0.8, hotel: 0.4 }, lot: [24, 52],
    setback: { front: [1, 3], side: [0.5, 1.5], rear: [1, 2] }, yard: 'plaza',
    height: { mul: 1.1, cap: 200 }, roads: { local: { spacing: 60, jitter: 2, drop: 0.2 } }, green: { street: 'ginkgo', density: 0.7 }, blend: 16 },
  { id: 'umeda', core: true, fallback: ['office', 'commercial', 'hotel', 'parking'], name: '梅田（キタ）', role: '超高層のオフィスと駅・百貨店', area: [-260, -700, 300, -200],
    mix: { tower: 2.6, twin: 0.8, curved: 0.8, office: 1.8, dept: 1, hotel: 1, commercial: 1.2, complex: 0.6, restaurant: 0.6 }, lot: [26, 60],
    setback: { front: [3, 8], side: [1, 3], rear: [1, 3] }, yard: 'plaza',
    height: { mul: 1.3, cap: 240, focus: { x: 20, z: -440, r: 160, k: 1.3 } }, roads: { local: { spacing: 60, jitter: 3, drop: 0.2 } }, green: { street: 'zelkova', density: 0.7 }, blend: 20 },
  { id: 'semba', core: true, fallback: ['office', 'zakkyo', 'restaurant', 'parking'], name: '船場・淀屋橋・本町', role: 'オフィス街（御堂筋）と問屋街', area: [-320, -110, 520, 260],
    mix: { office: 3, tower: 0.8, bank: 0.8, zakkyo: 1.2, commercial: 0.6, restaurant: 0.8, historic: 0.4, apartment: 0.4 }, lot: [14, 40],
    setback: { front: [0, 1.5], side: [0, 0.6], rear: [0.5, 1.5] }, yard: 'none',
    height: { mul: 1.0, cap: 120 }, roads: { local: { spacing: 44, jitter: 1, drop: 0.05 }, alley: { spacing: 30, w: 3.6, prob: 0.4 } }, green: { street: 'ginkgo', density: 0.6 }, blend: 20 },
  { id: 'minami', core: true, fallback: ['commercial', 'zakkyo', 'restaurant', 'parking'], name: 'ミナミ（心斎橋・難波）', role: '商店街・飲食店・雑居ビル', area: [-320, 260, 460, 640],
    mix: { commercial: 3, zakkyo: 3, restaurant: 2.4, dept: 0.8, hotel: 0.8, konbini: 0.6, office: 0.6, tower: 0.3 }, lot: [10, 24],
    setback: { front: [0, 0], side: [0, 0], rear: [0, 0.8] }, yard: 'none',
    height: { mul: 0.9, cap: 120, focus: { x: 40, z: 520, r: 120, k: 1.4 } }, roads: { local: { spacing: 40, jitter: 2, drop: 0.05 }, alley: { spacing: 26, w: 3.4, prob: 0.6 } }, green: { street: 'street', density: 0.4 }, blend: 20 },
  { id: 'tenma', core: true, fallback: ['apartment', 'restaurant', 'zakkyo', 'parking'], name: '天満・天神橋', role: '下町と長い商店街', area: [300, -700, 2000, -200],
    mix: { apartment: 2.4, house: 1.6, restaurant: 1.6, zakkyo: 1, konbini: 0.8, commercial: 0.8, shrine: 0.3, condo: 0.6 }, lot: [11, 24], res: true,
    setback: { front: [0, 1], side: [0, 0.5], rear: [0.5, 1.5] }, yard: 'none',
    height: { mul: 0.65, cap: 50 }, roads: { alley: { spacing: 26, w: 3.4, prob: 0.6 } }, green: { street: 'street', density: 0.4 }, utility: true, blend: 24 },
  /* ---------- the outer city ---------- */
  { id: 'uemachi', core: true, fallback: ['apartment', 'house', 'shrine', 'parking'], name: '上町台地・天王寺', role: '寺社と住宅、城の公園', area: [520, -200, 2000, 2000],
    mix: { apartment: 2, house: 2, condo: 1, shrine: 0.6, school: 0.6, konbini: 0.6, office: 0.6, restaurant: 0.6 }, lot: [12, 28], res: true,
    setback: { front: [1, 3], side: [0.5, 1], rear: [1, 2] }, yard: 'none',
    height: { mul: 0.75, cap: 60 }, roads: { local: { spacing: 46, jitter: 3, drop: 0.15 } }, green: { street: 'cherry', yard: 'park', density: 0.7 }, utility: true, blend: 24 },
  { id: 'bayside', core: true, fallback: ['warehouse', 'yard', 'factory', 'parking'], name: '湾岸（港・大正）', role: '港と工業・倉庫', area: [-2000, -200, -320, 2000],
    mix: { warehouse: 2.6, factory: 1.2, yard: 1.2, apartment: 0.6, parking: 0.5, office: 0.4 }, lot: [26, 64],
    setback: { front: [3, 6], side: [2, 4], rear: [1, 3] }, yard: 'parking',
    height: { mul: 0.8, cap: 40 }, roads: { local: { spacing: 60, jitter: 4, drop: 0.2 } }, green: { street: 'street', density: 0.3 }, blend: 16 },
  { id: 'fukushima', core: true, fallback: ['apartment', 'office', 'restaurant', 'parking'], name: '福島・野田', role: '集合住宅と飲食店、川沿いのオフィス', area: [-2000, -700, -260, -200],
    mix: { apartment: 2.4, condo: 1, office: 1, restaurant: 1, house: 1, konbini: 0.6, warehouse: 0.4 }, lot: [14, 32], res: true,
    setback: { front: [0, 1], side: [0, 0.5], rear: [0.5, 1.5] }, yard: 'none',
    height: { mul: 0.75, cap: 60 }, roads: { local: { spacing: 44, jitter: 3, drop: 0.1 } }, green: { street: 'street', density: 0.5 }, utility: true, blend: 20 },
  { id: 'abeno', core: true, fallback: ['apartment', 'house', 'commercial', 'parking'], name: '南の住宅地（阿倍野・住吉）', role: '集合住宅と戸建て、駅前の商業', area: [-320, 640, 520, 2000],
    mix: { apartment: 2.6, house: 2, condo: 1, commercial: 0.8, konbini: 0.6, restaurant: 0.6, school: 0.5, shrine: 0.2 }, lot: [10, 24], res: true,
    setback: { front: [1, 2], side: [0.5, 1], rear: [1, 2] }, yard: 'none',
    height: { mul: 0.65, cap: 50 }, roads: { local: { spacing: 46, jitter: 4, drop: 0.15 } }, green: { street: 'street', density: 0.6 }, utility: true, blend: 24 },
  { id: 'kitaku', core: true, fallback: ['house', 'apartment', 'konbini', 'parking'], name: '北の住宅地（十三・淀川の南）', role: '戸建てと集合住宅', area: [-2000, -2000, 2000, -700],
    mix: { house: 4, apartment: 2.2, konbini: 0.6, restaurant: 0.5, school: 0.6, parking: 0.5, shrine: 0.2 }, lot: [12, 26], res: true,
    setback: { front: [1, 3], side: [0.5, 1], rear: [1, 2] }, yard: 'none',
    height: { mul: 0.6, cap: 40 }, roads: { local: { spacing: 46, jitter: 5, drop: 0.2 } }, green: { street: 'street', yard: 'park', density: 0.5 }, utility: true, blend: 24 },
];

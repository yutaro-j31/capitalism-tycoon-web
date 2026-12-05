/* =====================================================================
   District profiles: SYDNEY (Phase 7). Same fields as districts-tokyo.js. The first district whose area holds a point wins, so the
   narrow ones come first; the last one is the fallback. Character as generally described (docs/PHASE7.md §2; densities are not from
   measured data): towers in the CBD and North Sydney, the old sandstone town at The Rocks, Victorian Filigree terraces in Paddington
   and Surry Hills, apartments and old warehouses in Pyrmont / Ultimo, houses on the north shore and in the west, industry to the south.
   Building types: the shared kit, the UK kit's slim tower, and the Australian kit (assets-au.js).
   ===================================================================== */
'use strict';
CE.PROFILES.sydney.districts = [
  /* ---------- the centre ---------- */
  { id: 'therocks', core: true, fallback: ['historic', 'restaurant', 'commercial', 'parking'], name: 'ザ・ロックス', role: '最初の街（砂岩の古い建物・店）', area: [-140, -290, 40, -180],
    mix: { historic: 2.4, restaurant: 1.4, hotel: 0.6, commercial: 0.8, filigree: 0.6 }, lot: [10, 26],
    setback: { front: [0, 0.5], side: [0, 0], rear: [0.5, 2] }, yard: 'none',
    height: { mul: 0.6, cap: 30 }, roads: { local: { spacing: 40, jitter: 4, drop: 0.15 } }, green: { street: 'street', density: 0.5 }, blend: 12 },
  { id: 'sydcbd', core: true, fallback: ['office', 'commercial', 'restaurant', 'parking'], name: 'CBD（中心業務地区）', role: '超高層のオフィス街（ジョージ・ストリート）', area: [-140, -290, 220, 200],
    mix: { tower: 2.6, slimtower: 1.2, office: 2, bank: 0.8, historic: 0.6, hotel: 0.6, dept: 0.4, curved: 0.4, commercial: 0.8 }, lot: [24, 52],
    setback: { front: [0, 1], side: [0, 0.5], rear: [0.5, 2] }, yard: 'plaza',
    height: { mul: 1.4, cap: 240, focus: { x: 60, z: -120, r: 180, k: 1.3 } }, roads: { local: { spacing: 48, jitter: 1, drop: 0.05 } }, green: { street: 'street', density: 0.5 }, blend: 16 },
  { id: 'northsydney', core: true, fallback: ['office', 'commercial', 'apartment', 'parking'], name: 'ノース・シドニー', role: '橋の北の高層オフィス', area: [-200, -700, 360, -380],
    mix: { tower: 1.8, office: 2, condo: 0.6, apartment: 1, commercial: 0.8, restaurant: 0.5 }, lot: [20, 48],
    setback: { front: [1, 3], side: [0, 1], rear: [1, 3] }, yard: 'plaza',
    height: { mul: 1.1, cap: 160, focus: { x: 100, z: -520, r: 120, k: 1.2 } }, roads: { local: { spacing: 48, jitter: 3, drop: 0.1 } }, green: { street: 'street', density: 0.8 }, blend: 16 },
  { id: 'pyrmont', core: true, fallback: ['apartment', 'warehouse', 'office', 'parking'], name: 'ピアモント・アルティモ', role: '集合住宅と古い倉庫（ダーリング・ハーバーの西）', area: [-600, -290, -140, 200],
    mix: { apartment: 2, condo: 0.8, warehouse: 1.2, office: 1, castiron: 0.6, restaurant: 0.5 }, lot: [16, 40],
    setback: { front: [0, 1], side: [0, 0.5], rear: [1, 3] }, yard: 'none',
    height: { mul: 0.8, cap: 60 }, roads: { local: { spacing: 44, jitter: 2, drop: 0.1 } }, green: { street: 'street', density: 0.6 }, blend: 16 },
  { id: 'paddington', core: true, fallback: ['filigree', 'apartment', 'restaurant', 'parking'], name: 'パディントン・サリー・ヒルズ', role: 'フィリグリー様式のテラスハウス（鉄のレース）', area: [220, 160, 2000, 640],
    mix: { filigree: 4, apartment: 0.6, restaurant: 0.6, commercial: 0.5 }, lot: [10, 28], res: true,
    setback: { front: [2, 3.5], side: [0, 0], rear: [2, 5] }, yard: 'garden',
    height: { mul: 0.6, cap: 20 }, roads: { local: { spacing: 40, axis: 'h', jitter: 2, drop: 0.05 } }, green: { street: 'street', density: 0.9 }, blend: 20 },
  { id: 'eastsub', core: true, fallback: ['filigree', 'house', 'apartment', 'parking'], name: '東部の住宅地（ウーララ）', role: 'テラスハウスと集合住宅', area: [420, -280, 2000, 160],
    mix: { filigree: 2.4, apartment: 1.4, condo: 0.6, house: 0.6, restaurant: 0.4 }, lot: [10, 30], res: true,
    setback: { front: [2, 4], side: [0, 1], rear: [2, 5] }, yard: 'garden',
    height: { mul: 0.6, cap: 30 }, roads: { local: { spacing: 44, jitter: 3, drop: 0.1 } }, green: { street: 'street', yard: 'park', density: 1.0 }, blend: 20 },
  /* ---------- the outer city ---------- */
  { id: 'sydsouth', core: true, fallback: ['warehouse', 'yard', 'office', 'parking'], name: '南の工業地帯（アレクサンドリア）', role: '工業・倉庫', area: [-2000, 200, 220, 2000],
    mix: { warehouse: 2.6, factory: 1.2, yard: 0.6, parking: 0.6, office: 0.5 }, lot: [26, 64],
    setback: { front: [3, 6], side: [2, 4], rear: [1, 3] }, yard: 'parking',
    height: { mul: 0.8, cap: 40 }, roads: { local: { spacing: 56, jitter: 4, drop: 0.2 } }, green: { street: 'street', density: 0.3 }, blend: 16 },
  { id: 'innerwest', core: true, fallback: ['house', 'filigree', 'apartment', 'parking'], name: 'インナー・ウエスト', role: '戸建てとテラスハウス', area: [-2000, -290, -600, 200],
    mix: { house: 2.4, filigree: 1.4, apartment: 0.8, commercial: 0.4 }, lot: [10, 30], res: true,
    setback: { front: [3, 5], side: [0.5, 1.5], rear: [3, 6] }, yard: 'garden',
    height: { mul: 0.5, cap: 18 }, roads: { local: { spacing: 44, jitter: 3, drop: 0.1 } }, green: { street: 'street', yard: 'park', density: 1.1 }, blend: 20 },
  { id: 'northshore', core: true, fallback: ['house', 'apartment', 'parking'], name: 'ノース・ショア', role: '戸建ての住宅地', area: [-2000, -2000, 2000, -290],
    mix: { house: 3, apartment: 0.8, commercial: 0.3 }, lot: [12, 32], res: true,
    setback: { front: [4, 7], side: [1, 2], rear: [4, 8] }, yard: 'garden',
    height: { mul: 0.5, cap: 16 }, roads: { local: { spacing: 48, jitter: 6, drop: 0.15 } }, green: { street: 'street', yard: 'park', density: 1.3 }, blend: 20 },
];

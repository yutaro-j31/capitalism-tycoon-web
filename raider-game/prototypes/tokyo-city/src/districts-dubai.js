/* =====================================================================
   District profiles: DUBAI (Phase 7). Same fields as districts-tokyo.js. The areas do not overlap: the generator blends the character
   of every district whose area holds a point, so an overlap would mix the centre with the fallback. A point in no area takes the last
   district (the fallback). Character as generally described (docs/PHASE7.md §2; densities are not from measured data): the souks and
   older mid-rise commercial streets of Deira, wind-tower courtyard houses in Al Fahidi, mid-rise flats in Bur Dubai and Satwa, the
   towers along Sheikh Zayed Road, Downtown and Business Bay, walled villas in Jumeirah, industry and warehouses in Al Quoz.
   Building types: the shared kit and the Gulf kit (assets-gulf.js).
   ===================================================================== */
'use strict';
CE.PROFILES.dubai.districts = [
  /* ---------- the centre ---------- */
  { id: 'dxbfahidi', core: true, fallback: ['windtower', 'commercial', 'restaurant', 'parking'], name: 'アル・ファヒディ（バスタキヤ）', role: '風の塔のある古い家と布の市場', area: [-300, -620, 100, -300],
    mix: { windtower: 3.4, commercial: 1, restaurant: 0.8, historic: 0.6 }, lot: [12, 26],
    setback: { front: [0, 0.5], side: [0, 0], rear: [0.5, 1] }, yard: 'none',
    height: { mul: 0.55, cap: 18 }, roads: { local: { spacing: 40, jitter: 5, drop: 0.12 }, alley: { spacing: 28, w: 3.4, prob: 0.5 } }, green: { street: 'street', density: 0.2 }, blend: 12 },
  { id: 'dxbszr', core: true, fallback: ['tower', 'office', 'hotel', 'parking'], name: 'シェイク・ザーイド・ロード', role: '幹線道路沿いの超高層（オフィス・ホテル・住宅）', area: [-450, -300, -150, 640],
    mix: { tower: 3.4, office: 1.6, hotel: 1, condo: 0.8, curved: 0.4, twin: 0.3 }, lot: [26, 56],
    setback: { front: [4, 10], side: [2, 4], rear: [2, 4] }, yard: 'plaza',
    height: { mul: 1.5, cap: 260, focus: { x: -300, z: 60, r: 220, k: 1.2 } }, roads: { local: { spacing: 64, jitter: 2, drop: 0.15 } }, green: { street: 'street', density: 0.4 }, blend: 16 },
  { id: 'dxbdowntown', core: true, fallback: ['tower', 'condo', 'commercial', 'parking'], name: 'ダウンタウン・ドバイ', role: 'ブルジュ・ハリファと大きな商業施設、高層住宅', area: [-150, -300, 350, 640],
    mix: { tower: 2.4, condo: 1.6, complex: 0.8, dept: 0.6, hotel: 0.8, office: 1, commercial: 0.6 }, lot: [26, 60],
    setback: { front: [4, 10], side: [2, 4], rear: [2, 4] }, yard: 'plaza',
    height: { mul: 1.3, cap: 230, focus: { x: 100, z: 400, r: 200, k: 1.2 } }, roads: { local: { spacing: 64, jitter: 3, drop: 0.15 } }, green: { street: 'street', density: 0.5 }, blend: 16 },
  { id: 'dxbbizbay', core: true, fallback: ['tower', 'office', 'condo', 'parking'], name: 'ビジネス・ベイ', role: '運河沿いの超高層オフィスと住宅', area: [350, -300, 2000, 640],
    mix: { tower: 2.6, office: 1.8, condo: 1.2, hotel: 0.6, curved: 0.4 }, lot: [26, 56],
    setback: { front: [4, 8], side: [2, 4], rear: [2, 4] }, yard: 'plaza',
    height: { mul: 1.2, cap: 220, focus: { x: 560, z: 200, r: 200, k: 1.2 } }, roads: { local: { spacing: 64, jitter: 3, drop: 0.15 } }, green: { street: 'street', density: 0.4 }, blend: 16 },
  { id: 'dxbburdubai', core: true, fallback: ['apartment', 'commercial', 'restaurant', 'parking'], name: 'ブル・ドバイ・カラマ', role: '中層の集合住宅と商店街', area: [100, -620, 2000, -300],
    mix: { apartment: 2.6, commercial: 1.4, restaurant: 1, office: 0.6, hotel: 0.4 }, lot: [14, 34], res: true,
    setback: { front: [1, 3], side: [0, 1], rear: [1, 2] }, yard: 'none',
    height: { mul: 0.8, cap: 50 }, roads: { local: { spacing: 48, jitter: 3, drop: 0.1 } }, green: { street: 'street', density: 0.3 }, blend: 16 },
  { id: 'dxbdeira', core: true, fallback: ['commercial', 'apartment', 'restaurant', 'parking'], name: 'デイラ', role: '市場（スーク）と古い商業地', area: [-2000, -2000, 2000, -620],
    mix: { commercial: 2.4, apartment: 1.6, restaurant: 1, hotel: 0.6, office: 0.6, warehouse: 0.3 }, lot: [12, 30],
    setback: { front: [0, 1], side: [0, 0.5], rear: [1, 2] }, yard: 'none',
    height: { mul: 0.8, cap: 60 }, roads: { local: { spacing: 44, jitter: 4, drop: 0.1 }, alley: { spacing: 30, w: 3.6, prob: 0.4 } }, green: { street: 'street', density: 0.2 }, blend: 16 },
  /* ---------- the outer city ---------- */
  { id: 'dxbsatwa', core: true, fallback: ['apartment', 'gulfvilla', 'restaurant', 'parking'], name: 'サトワ・ジャフィリヤ', role: '中低層の集合住宅と商店', area: [-2000, -620, -300, -300],
    mix: { apartment: 2.2, gulfvilla: 1, commercial: 0.8, restaurant: 0.8 }, lot: [14, 32], res: true,
    setback: { front: [1, 3], side: [0, 1], rear: [1, 2] }, yard: 'none',
    height: { mul: 0.6, cap: 30 }, roads: { local: { spacing: 48, jitter: 3, drop: 0.1 } }, green: { street: 'street', density: 0.3 }, utility: true, blend: 16 },
  { id: 'dxbjumeirah', core: true, fallback: ['gulfvilla', 'apartment', 'school', 'parking'], name: 'ジュメイラ', role: '塀に囲まれた戸建ての邸宅（海岸と幹線道路のあいだ）', area: [-2000, -300, -450, 2000],
    mix: { gulfvilla: 4, apartment: 0.4, school: 0.3, restaurant: 0.3 }, lot: [20, 40], res: true,
    setback: { front: [3, 5], side: [2, 3], rear: [2, 4] }, yard: 'garden',
    height: { mul: 0.5, cap: 14 }, roads: { local: { spacing: 56, jitter: 3, drop: 0.08 } }, green: { street: 'palm', density: 0.5 }, utility: true, blend: 20 },
  { id: 'dxbalquoz', core: true, fallback: ['warehouse', 'factory', 'yard', 'parking'], name: 'アル・クオズ（工業地）', role: '倉庫・工場・物流', area: [-450, 640, 2000, 2000],
    mix: { warehouse: 2.6, factory: 1.2, yard: 1, office: 0.4, parking: 0.5 }, lot: [26, 64],
    setback: { front: [3, 6], side: [2, 4], rear: [1, 3] }, yard: 'parking',
    height: { mul: 0.75, cap: 30 }, roads: { local: { spacing: 60, jitter: 3, drop: 0.2 } }, green: { street: 'street', density: 0.2 }, blend: 16 },
];

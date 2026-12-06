/* =====================================================================
   District profiles: SAN FRANCISCO (Phase 7). Same fields as districts-tokyo.js. The areas do not overlap: the generator blends the
   character of every district whose area holds a point, so an overlap would mix the centre with the fallback. A point in no area takes
   the last district (the fallback). Character as generally described (docs/PHASE7.md §2; densities are not from measured data): towers
   in the Financial District and round the newer towers south of Market, lofts in old warehouses in South of Market, dense shop-houses
   in Chinatown, cafés and flats in North Beach, hotels and shops at Union Square, the civic buildings at Civic Center, wooden Victorian
   row houses in the Western Addition, the Haight and the Mission, stucco row houses in the western avenues, old industry in Dogpatch.
   Building types: the shared kit, the USA kit (castiron), the Hong Kong kit's shop-house for Chinatown (tonglau) and the San Francisco
   kit (assets-sf.js).
   ===================================================================== */
'use strict';
CE.PROFILES.sanfrancisco.districts = [
  /* ---------- the centre ---------- */
  { id: 'sffidi', core: true, fallback: ['office', 'tower', 'bank', 'parking'], name: 'フィナンシャル・ディストリクト', role: '超高層のオフィス街（湾のそば）', area: [300, -560, 2000, -150],
    mix: { tower: 3, office: 2.2, bank: 0.8, curved: 0.4, twin: 0.3, hotel: 0.4, historic: 0.4 }, lot: [24, 52],
    setback: { front: [0, 3], side: [0, 1], rear: [1, 2] }, yard: 'plaza',
    height: { mul: 1.3, cap: 230, focus: { x: 620, z: -330, r: 160, k: 1.3 } }, roads: { local: { spacing: 52, jitter: 2, drop: 0.1 } }, green: { street: 'street', density: 0.3 }, blend: 16 },
  { id: 'sfsoma', core: true, fallback: ['castiron', 'office', 'warehouse', 'parking'], name: 'サウス・オブ・マーケット', role: '倉庫を改装したロフトとオフィス、新しい超高層', area: [300, -150, 2000, 640],
    mix: { castiron: 2.4, office: 1.8, tower: 0.6, condo: 0.8, warehouse: 0.6, restaurant: 0.5, hotel: 0.4 }, lot: [22, 52],
    setback: { front: [0, 1], side: [0, 0.5], rear: [1, 2] }, yard: 'none',
    height: { mul: 1.0, cap: 200, focus: { x: 700, z: -100, r: 140, k: 1.3 } }, roads: { local: { spacing: 56, jitter: 3, drop: 0.1 } }, green: { street: 'street', density: 0.25 }, blend: 16 },
  { id: 'sfchinatown', core: true, fallback: ['tonglau', 'restaurant', 'commercial', 'parking'], name: 'チャイナタウン', role: '店舗併用住宅と飲食店の密集した街', area: [100, -560, 300, -150],
    mix: { tonglau: 4, restaurant: 1.4, commercial: 1 }, lot: [8, 20],
    setback: { front: [0, 0], side: [0, 0], rear: [0.5, 1] }, yard: 'none',
    height: { mul: 0.7, cap: 30 }, roads: { local: { spacing: 40, jitter: 3, drop: 0.08 }, alley: { spacing: 28, w: 3.6, prob: 0.5 } }, green: { street: 'street', density: 0.2 }, blend: 12 },
  { id: 'sfunionsq', core: true, fallback: ['commercial', 'hotel', 'apartment', 'parking'], name: 'ユニオン・スクエア', role: '百貨店・ホテル・劇場', area: [-200, -560, 100, -150],
    mix: { commercial: 2, hotel: 1.6, dept: 0.8, apartment: 1.4, restaurant: 0.8, office: 0.6 }, lot: [16, 38],
    setback: { front: [0, 0], side: [0, 0], rear: [1, 2] }, yard: 'none',
    height: { mul: 0.9, cap: 90 }, roads: { local: { spacing: 48, jitter: 2, drop: 0.08 } }, green: { street: 'street', density: 0.25 }, blend: 16 },
  { id: 'sfcivic', core: true, fallback: ['public', 'office', 'apartment', 'parking'], name: 'シビック・センター', role: '市庁舎・官庁・劇場', area: [-200, -150, 300, 200],
    mix: { public: 1.4, historic: 1, office: 1.4, apartment: 1.2, school: 0.4, hotel: 0.3 }, lot: [24, 50],
    setback: { front: [2, 6], side: [1, 2], rear: [1, 2] }, yard: 'plaza',
    height: { mul: 0.85, cap: 70 }, roads: { local: { spacing: 60, jitter: 2, drop: 0.1 } }, green: { street: 'street', density: 0.4 }, blend: 16 },
  { id: 'sfnorthbeach', core: true, fallback: ['sfvictorian', 'restaurant', 'apartment', 'parking'], name: 'ノースビーチ・テレグラフ・ヒル', role: 'カフェ・飲食店と集合住宅', area: [100, -2000, 2000, -560],
    mix: { apartment: 1.8, sfvictorian: 1.4, restaurant: 1.4, commercial: 0.6 }, lot: [14, 30], res: true,
    setback: { front: [0, 0.5], side: [0, 0], rear: [1, 2] }, yard: 'none',
    height: { mul: 0.7, cap: 30 }, roads: { local: { spacing: 54, jitter: 3, drop: 0.1 } }, green: { street: 'street', density: 0.2 }, blend: 16 },
  /* ---------- the outer city ---------- */
  { id: 'sfwestadd', core: true, fallback: ['sfvictorian', 'apartment', 'restaurant', 'parking'], name: 'ウェスタン・アディション・ヘイト', role: 'ヴィクトリアン様式の木造連棟住宅', area: [-700, -560, -200, 640],
    mix: { sfvictorian: 4, apartment: 1, restaurant: 0.5, commercial: 0.4, school: 0.2 }, lot: [14, 26], res: true,
    setback: { front: [1, 2], side: [0, 0], rear: [2, 4] }, yard: 'none',
    height: { mul: 0.6, cap: 20 }, roads: { local: { spacing: 64, jitter: 2, drop: 0.08 } }, green: { street: 'street', density: 0.2 }, blend: 20 },
  { id: 'sfmission', core: true, fallback: ['sfvictorian', 'restaurant', 'commercial', 'parking'], name: 'ミッション', role: '連棟住宅・飲食店・商店街', area: [-200, 200, 300, 2000],
    mix: { sfvictorian: 2.6, apartment: 1.2, restaurant: 1.4, commercial: 1, school: 0.2 }, lot: [12, 24], res: true,
    setback: { front: [0, 1.5], side: [0, 0], rear: [2, 4] }, yard: 'none',
    height: { mul: 0.6, cap: 24 }, roads: { local: { spacing: 60, jitter: 2, drop: 0.08 } }, green: { street: 'street', density: 0.2 }, blend: 20 },
  { id: 'sfdogpatch', core: true, fallback: ['warehouse', 'factory', 'yard', 'parking'], name: 'ドッグパッチ（湾岸の工業）', role: '倉庫・工場・造船所の跡', area: [300, 640, 2000, 2000],
    mix: { warehouse: 2.4, factory: 1.2, yard: 1, castiron: 0.4, parking: 0.5 }, lot: [26, 64],
    setback: { front: [3, 6], side: [2, 4], rear: [1, 3] }, yard: 'parking',
    height: { mul: 0.75, cap: 40 }, roads: { local: { spacing: 60, jitter: 3, drop: 0.2 } }, green: { street: 'street', density: 0.3 }, blend: 16 },
  { id: 'sfmarina', core: true, fallback: ['sfvictorian', 'condo', 'apartment', 'parking'], name: 'パシフィック・ハイツ・マリーナ', role: '邸宅と集合住宅', area: [-2000, -2000, 100, -560],
    mix: { sfvictorian: 2, condo: 1.2, apartment: 1.6, restaurant: 0.4 }, lot: [12, 28], res: true,
    setback: { front: [1, 3], side: [0, 1], rear: [2, 4] }, yard: 'none',
    height: { mul: 0.65, cap: 30 }, roads: { local: { spacing: 60, jitter: 2, drop: 0.08 } }, green: { street: 'street', density: 0.2 }, blend: 20 },
  { id: 'sfsunset', core: true, fallback: ['stucco', 'apartment', 'restaurant', 'parking'], name: '西の住宅地（サンセット・リッチモンド）', role: '漆喰の連棟住宅', area: [-2000, -560, -700, 2000],
    mix: { stucco: 4, apartment: 0.8, restaurant: 0.4, school: 0.2 }, lot: [12, 24], res: true,
    setback: { front: [3, 5], side: [0, 0], rear: [3, 6] }, yard: 'none',
    height: { mul: 0.5, cap: 14 }, roads: { local: { spacing: 64, jitter: 1, drop: 0.05 } }, green: { street: 'street', density: 0.15 }, blend: 20 },
  { id: 'sfsouth', core: true, fallback: ['sfvictorian', 'stucco', 'apartment', 'parking'], name: '南の住宅地（ノエ・ヴァレー）', role: '連棟住宅', area: [-900, 640, -200, 2000],
    mix: { sfvictorian: 2, stucco: 2, apartment: 0.8, school: 0.2 }, lot: [9, 20], res: true,
    setback: { front: [2, 4], side: [0, 0], rear: [3, 5] }, yard: 'none',
    height: { mul: 0.55, cap: 18 }, roads: { local: { spacing: 48, jitter: 2, drop: 0.08 } }, green: { street: 'street', density: 0.2 }, blend: 20 },
];

/* =====================================================================
   District profiles: PARIS (Phase 7). Same fields as districts-tokyo.js. The areas do not overlap: the generator
   blends the character of every district whose area holds a point, so an overlap would mix the centre with the fallback. A point in
   no area takes the last district (the fallback). Character as generally described (docs/PHASE7.md §2; densities are not from
   measured data): an even, low centre of Haussmann apartment blocks under the old height limit, shops and offices round the Opéra,
   older narrow houses in the Marais and the Latin Quarter, the towers of La Défense at the west edge, industry to the north.
   Building types: the shared kit and the French kit (assets-fr.js).
   ===================================================================== */
'use strict';
CE.PROFILES.paris.districts = [
  /* ---------- the centre ---------- */
  { id: 'pardefense', core: true, fallback: ['office', 'tower', 'hotel', 'parking'], name: 'ラ・デファンス', role: '超高層のオフィス街（市の西の外）', area: [-2000, -560, -700, 200],
    mix: { tower: 4.5, curved: 0.8, twin: 0.4, office: 1.4, hotel: 0.4, complex: 0.4, condo: 0.3 }, lot: [26, 56],
    setback: { front: [3, 8], side: [1, 3], rear: [1, 3] }, yard: 'plaza',
    height: { mul: 1.4, cap: 230, focus: { x: -820, z: -160, r: 160, k: 1.3 } }, roads: { local: { spacing: 60, jitter: 2, drop: 0.2 } }, green: { street: 'street', density: 0.5 }, blend: 16 },
  { id: 'paropera', core: true, fallback: ['haussmann', 'commercial', 'office', 'parking'], name: 'オペラ・ルーヴル', role: 'オスマン様式の街並み、百貨店・オフィス', area: [-500, -560, 300, 100],
    mix: { haussmann: 4, commercial: 1.2, dept: 0.8, office: 1, bank: 0.6, hotel: 0.6, historic: 0.6, restaurant: 0.6 }, lot: [16, 38],
    setback: { front: [0, 0], side: [0, 0], rear: [1, 2] }, yard: 'none',
    height: { mul: 0.8, cap: 37 }, roads: { local: { spacing: 52, jitter: 3, drop: 0.08 } }, green: { street: 'street', density: 0.6 }, blend: 16 },
  { id: 'parmarais', core: true, fallback: ['parisold', 'haussmann', 'restaurant', 'parking'], name: 'マレ', role: '古い町家と邸宅、店と飲食店', area: [300, -560, 900, 100],
    mix: { parisold: 3, haussmann: 2, restaurant: 1.4, commercial: 0.8, historic: 0.8 }, lot: [10, 24],
    setback: { front: [0, 0], side: [0, 0], rear: [0.5, 1.5] }, yard: 'none',
    height: { mul: 0.65, cap: 30 }, roads: { local: { spacing: 40, jitter: 5, drop: 0.12 } }, green: { street: 'street', density: 0.4 }, blend: 12 },
  { id: 'parlatin', core: true, fallback: ['parisold', 'haussmann', 'school', 'parking'], name: 'カルチェ・ラタン・サン・ジェルマン', role: '大学と古い町家、オスマン様式の大通り', area: [-300, 100, 650, 560],
    mix: { haussmann: 3, parisold: 2, school: 0.6, restaurant: 1.2, commercial: 0.6, historic: 0.8 }, lot: [12, 30],
    setback: { front: [0, 0], side: [0, 0], rear: [0.5, 2] }, yard: 'none',
    height: { mul: 0.7, cap: 37 }, roads: { local: { spacing: 44, jitter: 4, drop: 0.1 } }, green: { street: 'street', density: 0.6 }, blend: 16 },
  { id: 'parseptieme', core: true, fallback: ['haussmann', 'historic', 'office', 'parking'], name: '7 区（エッフェル塔・アンヴァリッド）', role: 'オスマン様式の集合住宅と官庁', area: [-700, 100, -300, 700],
    mix: { haussmann: 4, historic: 0.8, office: 0.8, hotel: 0.4, public: 0.4 }, lot: [16, 36],
    setback: { front: [0, 1], side: [0, 0], rear: [1, 2] }, yard: 'none',
    height: { mul: 0.75, cap: 37 }, roads: { local: { spacing: 56, jitter: 2, drop: 0.08 } }, green: { street: 'street', density: 0.7 }, blend: 16 },
  { id: 'parseizieme', core: true, fallback: ['haussmann', 'condo', 'apartment', 'parking'], name: '16 区・17 区', role: 'オスマン様式の集合住宅（西の住宅地）', area: [-700, -560, -500, 100],
    mix: { haussmann: 4, condo: 0.8, apartment: 0.6, school: 0.2 }, lot: [16, 36], res: true,
    setback: { front: [0, 2], side: [0, 0], rear: [1, 3] }, yard: 'none',
    height: { mul: 0.75, cap: 37 }, roads: { local: { spacing: 56, jitter: 3, drop: 0.08 } }, green: { street: 'street', density: 0.7 }, blend: 20 },
  /* ---------- the outer city ---------- */
  { id: 'parplaine', core: true, fallback: ['warehouse', 'factory', 'yard', 'parking'], name: 'プレーヌ・サン・ドニ（北の工業）', role: '工業・倉庫・物流', area: [-2000, -2000, 2000, -820],
    mix: { warehouse: 2.6, factory: 1.2, yard: 1, office: 0.5, parking: 0.5 }, lot: [26, 64],
    setback: { front: [3, 6], side: [2, 4], rear: [1, 3] }, yard: 'parking',
    height: { mul: 0.75, cap: 40 }, roads: { local: { spacing: 60, jitter: 3, drop: 0.2 } }, green: { street: 'street', density: 0.3 }, blend: 16 },
  { id: 'parnord', core: true, fallback: ['haussmann', 'apartment', 'restaurant', 'parking'], name: '北の住宅地（9 区・10 区・18 区）', role: 'オスマン様式と集合住宅、駅', area: [-2000, -820, 2000, -560],
    mix: { haussmann: 3, apartment: 1.6, restaurant: 0.8, commercial: 0.6, parisold: 0.6, school: 0.3 }, lot: [14, 32], res: true,
    setback: { front: [0, 1], side: [0, 0], rear: [1, 3] }, yard: 'none',
    height: { mul: 0.7, cap: 37 }, roads: { local: { spacing: 50, jitter: 3, drop: 0.1 } }, green: { street: 'street', density: 0.6 }, blend: 20 },
  { id: 'parest', core: true, fallback: ['haussmann', 'apartment', 'restaurant', 'parking'], name: '東の住宅地（11 区・12 区・20 区）', role: '集合住宅と飲食店', area: [900, -560, 2000, 560],
    mix: { haussmann: 2.4, apartment: 2, restaurant: 0.8, parisold: 0.8, commercial: 0.5 }, lot: [12, 30], res: true,
    setback: { front: [0, 1], side: [0, 0], rear: [1, 3] }, yard: 'none',
    height: { mul: 0.7, cap: 37 }, roads: { local: { spacing: 42, jitter: 3, drop: 0.1 } }, green: { street: 'street', density: 0.6 }, blend: 20 },
  { id: 'parsud', core: true, fallback: ['haussmann', 'apartment', 'condo', 'parking'], name: '南の住宅地（13 区・14 区・15 区）', role: '集合住宅、新しい中高層', area: [-2000, 560, 2000, 2000],
    mix: { haussmann: 2.4, apartment: 2, condo: 1, office: 0.6, school: 0.4, restaurant: 0.5 }, lot: [12, 32], res: true,
    setback: { front: [1, 3], side: [0, 1], rear: [1, 3] }, yard: 'none',
    height: { mul: 0.7, cap: 50 }, roads: { local: { spacing: 44, jitter: 3, drop: 0.1 } }, green: { street: 'street', density: 0.6 }, blend: 20 },
];

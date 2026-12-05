/* =====================================================================
   District profiles: BUENOS AIRES (Phase 7). Same fields as districts-tokyo.js. The first district whose area holds a point
   wins, so the narrow ones come first; the last one is the fallback. Character as generally described (docs/PHASE7.md §2;
   densities are not from measured data): towers in the Microcentro and Puerto Madero, French-academic apartment blocks in
   Recoleta and along the avenues, mid-rise flats in the western neighbourhoods, single-storey casas chorizo in the old south,
   industry along the Riachuelo. The damero's blocks are square: the local streets run both ways at the same spacing.
   Building types: the shared kit plus the Río de la Plata kit (assets-latam.js).
   ===================================================================== */
'use strict';
CE.PROFILES.buenosaires.districts = [
  /* ---------- the centre ---------- */
  { id: 'puertomadero', core: true, fallback: ['office', 'commercial', 'restaurant', 'parking'], name: 'プエルト・マデロ', role: '旧港の超高層（オフィス・住宅・ホテル）', area: [480, -600, 720, 300],
    mix: { tower: 2.4, condo: 2, curved: 1, twin: 0.6, hotel: 0.8, office: 1, restaurant: 0.6 }, lot: [30, 60],
    setback: { front: [2, 5], side: [1, 3], rear: [1, 3] }, yard: 'plaza',
    height: { mul: 1.6, cap: 220, focus: { x: 560, z: -200, r: 200, k: 1.3 } }, roads: { local: { spacing: 56, jitter: 1, drop: 0.1 } }, green: { street: 'street', density: 0.7 }, blend: 16 },
  { id: 'microcentro', core: true, fallback: ['office', 'commercial', 'beauxarts', 'restaurant', 'parking'], name: 'ミクロセントロ', role: '金融街（古典様式の銀行と高層オフィス）', area: [60, -400, 480, 60],
    mix: { office: 2, tower: 1.4, beauxarts: 1.6, bank: 1.2, historic: 1, commercial: 1, hotel: 0.5, dept: 0.3 }, lot: [14, 40],
    setback: { front: [0, 0.5], side: [0, 0], rear: [0.5, 2] }, yard: 'none',
    height: { mul: 1.2, cap: 160, focus: { x: 280, z: -150, r: 140, k: 1.3 } }, roads: { local: { spacing: 40, jitter: 1, drop: 0.05 } }, green: { street: 'street', density: 0.4 }, blend: 16 },
  { id: 'recoleta', core: true, fallback: ['beauxarts', 'apartment', 'condo', 'restaurant', 'parking'], name: 'レコレタ', role: '古典様式の集合住宅とホテル', area: [-400, -900, 480, -400],
    mix: { beauxarts: 3, apartment: 1.4, condo: 1, hotel: 0.6, embassy: 0.4, restaurant: 0.6, commercial: 0.4 }, lot: [12, 30], res: true,
    setback: { front: [0, 0.5], side: [0, 0], rear: [1, 3] }, yard: 'none',
    height: { mul: 0.9, cap: 60 }, roads: { local: { spacing: 40, jitter: 1, drop: 0.05 } }, green: { street: 'street', density: 0.9 }, blend: 16 },
  { id: 'monserrat', core: true, fallback: ['beauxarts', 'commercial', 'office', 'restaurant', 'parking'], name: 'モンセラート・議会', role: '官庁と古典様式の建物', area: [-400, -400, 60, 60],
    mix: { beauxarts: 2.4, office: 1.2, public: 0.8, historic: 0.8, commercial: 1, apartment: 1, restaurant: 0.6 }, lot: [10, 30],
    setback: { front: [0, 0.5], side: [0, 0], rear: [1, 3] }, yard: 'none',
    height: { mul: 0.9, cap: 70 }, roads: { local: { spacing: 40, jitter: 1, drop: 0.05 } }, green: { street: 'street', density: 0.6 }, blend: 16 },
  { id: 'santelmo', core: true, fallback: ['casachorizo', 'apartment', 'restaurant', 'parking'], name: 'サン・テルモ', role: '古い街並み（カサ・チョリソ）と骨董の店', area: [-100, 60, 600, 400],
    mix: { casachorizo: 2.6, historic: 0.8, beauxarts: 1, apartment: 1, restaurant: 1, commercial: 0.6 }, lot: [8, 30], res: true,
    setback: { front: [0, 0], side: [0, 0], rear: [0.5, 2] }, yard: 'none',
    height: { mul: 0.6, cap: 30 }, roads: { local: { spacing: 40, jitter: 1, drop: 0.05 } }, green: { street: 'street', density: 0.5 }, blend: 16 },
  { id: 'laboca', core: true, fallback: ['casachorizo', 'apartment', 'warehouse', 'parking'], name: 'ラ・ボカ', role: '川口の港町（住宅と倉庫）', area: [100, 400, 720, 660],
    mix: { casachorizo: 1.6, apartment: 1.2, warehouse: 1.2, restaurant: 0.6, commercial: 0.4, yard: 0.4 }, lot: [8, 34], res: true,
    setback: { front: [0, 0.5], side: [0, 0], rear: [0.5, 2] }, yard: 'none',
    height: { mul: 0.6, cap: 30 }, roads: { local: { spacing: 40, jitter: 2, drop: 0.1 } }, green: { street: 'street', density: 0.5 }, blend: 16 },
  /* ---------- the neighbourhoods and the outer city ---------- */
  { id: 'barracas', core: true, fallback: ['warehouse', 'yard', 'office', 'parking'], name: 'バラカス', role: '工業・倉庫（リアチュエロ沿い）', area: [-2000, 400, 100, 900],
    mix: { warehouse: 2.4, factory: 1.2, yard: 1.4, casachorizo: 0.6, parking: 0.4 }, lot: [24, 64],
    setback: { front: [2, 5], side: [1, 3], rear: [1, 3] }, yard: 'parking',
    height: { mul: 1.0, cap: 40 }, roads: { local: { spacing: 56, jitter: 2, drop: 0.15 } }, green: { street: 'street', density: 0.3 }, blend: 16 },
  { id: 'balvanera', core: true, fallback: ['apartment', 'commercial', 'casachorizo', 'restaurant', 'parking'], name: 'バルバネラ・アルマグロ', role: '中層の集合住宅と商店街', area: [-2000, -400, -400, 400],
    mix: { apartment: 2.4, beauxarts: 1, casachorizo: 1.2, commercial: 1, restaurant: 0.5, condo: 0.4 }, lot: [10, 30], res: true,
    setback: { front: [0, 0.5], side: [0, 0], rear: [1, 3] }, yard: 'none',
    height: { mul: 0.75, cap: 45 }, roads: { local: { spacing: 40, jitter: 1, drop: 0.05 } }, green: { street: 'street', density: 0.7 }, blend: 16 },
  { id: 'palermo', core: true, fallback: ['apartment', 'casachorizo', 'beauxarts', 'restaurant', 'parking'], name: 'パレルモ', role: '集合住宅とカサ・チョリソを改装した店', area: [-2000, -2000, 2000, -900],
    mix: { apartment: 2, casachorizo: 1.6, condo: 1, beauxarts: 0.8, restaurant: 1, commercial: 0.6 }, lot: [8, 26], res: true,
    setback: { front: [0, 1], side: [0, 0], rear: [1, 3] }, yard: 'none',
    height: { mul: 0.75, cap: 50 }, roads: { local: { spacing: 40, jitter: 1, drop: 0.05 } }, green: { street: 'street', density: 1.0 }, blend: 16 },
  { id: 'westba', core: true, fallback: ['casachorizo', 'apartment', 'house', 'parking'], name: '西部の住宅地', role: 'カサ・チョリソと集合住宅', area: [-2000, -900, -400, -400],
    mix: { casachorizo: 2.2, apartment: 1.6, commercial: 0.5, beauxarts: 0.4 }, lot: [10, 30], res: true,
    setback: { front: [0, 0.5], side: [0, 0], rear: [1, 3] }, yard: 'none',
    height: { mul: 0.6, cap: 35 }, roads: { local: { spacing: 40, jitter: 1, drop: 0.05 } }, green: { street: 'street', density: 0.9 }, blend: 16 },
  { id: 'avellaneda', core: true, fallback: ['warehouse', 'yard', 'casachorizo', 'parking'], name: 'リアチュエロの南（アベジャネーダ）', role: '工業と住宅', area: [-2000, 900, 2000, 2000],
    mix: { warehouse: 1.6, factory: 0.8, yard: 1, casachorizo: 1.6, apartment: 0.6 }, lot: [10, 50],
    setback: { front: [1, 3], side: [0, 1], rear: [1, 3] }, yard: 'parking',
    height: { mul: 0.7, cap: 35 }, roads: { local: { spacing: 48, jitter: 2, drop: 0.1 } }, green: { street: 'street', density: 0.5 }, blend: 16 },
];

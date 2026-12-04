/* =====================================================================
   District profiles: NEW YORK (Phase 6A). Same fields as districts-tokyo.js.
   Manhattan's blocks are long east-west and short north-south (the 1811 grid: streets ~80 m apart centre to centre, avenues ~190-280 m);
   here the crosstown streets are grown every ~36 m between avenues drawn 70-80 m apart (compressed ~0.45 and ~0.3, not by one factor),
   so a block stays longer east-west than north-south, though less so than the real one (docs/PHASE6A.md §2). Building types: the shared kit plus the USA kit (assets-usa.js).
   ===================================================================== */
'use strict';
CE.PROFILES.newyork.districts = [
  /* ---------- sub-areas ---------- */
  { id: 'soho', parent: 'village', name: 'ソーホー', role: '鋳鉄建築の中層街区', area: [-330, 235, -80, 300],
    mix: { castiron: 4, commercial: 1, restaurant: 0.6, apartment: 0.6 }, lot: [12, 24],
    setback: { front: [0, 0], side: [0, 0], rear: [0.5, 1.5] }, yard: 'none',
    height: { mul: 0.8, cap: 34 }, roads: { local: { spacing: 34, axis: 'h', jitter: 2, drop: 0.1 } }, green: { street: 'street', density: 0.4 }, blend: 10 },
  { id: 'brooklyn-heights', parent: 'brooklyn', name: 'ブルックリン・ハイツ', role: '褐色砂岩の連棟住宅', area: [380, 140, 620, 420],
    mix: { brownstone: 6, apartment: 1, restaurant: 0.4 }, lot: [7, 11],
    setback: { front: [2, 3], side: [0, 0], rear: [3, 6] }, yard: 'garden', res: true,
    height: { mul: 0.7, cap: 22 }, roads: { local: { spacing: 40, jitter: 2, drop: 0.1 } }, green: { street: 'street', yard: 'park', density: 1.2 }, blend: 12 },

  /* ---------- core districts ---------- */
  { id: 'midtown', core: true, name: 'ミッドタウン', role: '超高層のオフィス街', area: [-2000, -142, 190, 100],
    mix: { deco: 2.6, tower: 3, twin: 0.8, curved: 0.8, hotel: 1.2, office: 1.2, dept: 0.4, complex: 0.6, construction: 0.25 }, lot: [26, 56],
    setback: { front: [1, 4], side: [0.5, 2], rear: [1, 2] }, yard: 'plaza',
    height: { mul: 1.5, cap: 300, focus: { x: -60, z: -30, r: 180, k: 1.5 } }, roads: { local: { spacing: 36, axis: 'h', jitter: 1, drop: 0.05 } }, green: { street: 'street', yard: 'zelkova', density: 0.6 }, blend: 24 },
  { id: 'downtown', core: true, name: 'ダウンタウン・金融街', role: '金融街（不規則な街路と超高層）', area: [-2000, 300, 190, 2000],
    mix: { tower: 3, deco: 1.6, bank: 1.2, historic: 1, office: 1.2, curved: 0.6, complex: 0.4 }, lot: [22, 48],
    setback: { front: [0, 2], side: [0, 1], rear: [0.5, 1.5] }, yard: 'plaza',
    height: { mul: 1.4, cap: 280, focus: { x: -40, z: 370, r: 120, k: 1.4 } }, roads: { local: { spacing: 30, jitter: 6, drop: 0.25 } }, green: { street: 'street', density: 0.5 }, blend: 20 },
  { id: 'village', core: true, name: 'ヴィレッジ・チェルシー', role: '中低層の住商混在', area: [-2000, 100, 190, 300],
    mix: { brownstone: 2.4, apartment: 2.4, castiron: 0.8, restaurant: 1.2, commercial: 1, condo: 0.6, terrace: 0.6, parking: 0.2 }, lot: [9, 20],
    setback: { front: [0, 1.5], side: [0, 0.4], rear: [1, 3] }, yard: 'none', res: true,
    height: { mul: 0.75, cap: 60 }, roads: { local: { spacing: 36, axis: 'h', jitter: 2, drop: 0.1 } }, green: { street: 'street', density: 0.9 }, blend: 24 },
  { id: 'uws', core: true, name: 'アッパー・ウエスト', role: '住宅（中層の集合住宅・連棟）', area: [-2000, -2000, -178, -142],
    mix: { apartment: 3, brownstone: 2.2, condo: 1, court: 0.6, restaurant: 0.4 }, lot: [10, 24],
    setback: { front: [0, 2], side: [0, 0.5], rear: [1, 3] }, yard: 'none', res: true,
    height: { mul: 0.9, cap: 80 }, roads: { local: { spacing: 36, axis: 'h', jitter: 1, drop: 0.05 } }, green: { street: 'street', density: 1.1 }, blend: 20 },
  { id: 'ues', core: true, name: 'アッパー・イースト', role: '住宅（高級集合住宅）', area: [-52, -2000, 340, -142],
    mix: { apartment: 2.6, condo: 1.6, brownstone: 1.6, court: 0.6, embassy: 0.4, restaurant: 0.4 }, lot: [12, 26],
    setback: { front: [0, 2], side: [0, 0.5], rear: [1, 3] }, yard: 'none', res: true,
    height: { mul: 0.95, cap: 110 }, roads: { local: { spacing: 36, axis: 'h', jitter: 1, drop: 0.05 } }, green: { street: 'street', density: 1.1 }, blend: 20 },
  { id: 'waterfront', core: true, name: 'ブルックリン湾岸', role: '工業・物流（倉庫と港）', area: [340, -130, 520, 2000],
    mix: { warehouse: 3, yard: 1.8, factory: 1, condo: 0.6, parking: 0.5, construction: 0.4 }, lot: [28, 70],
    setback: { front: [4, 9], side: [2, 4], rear: [1, 3] }, yard: 'parking',
    height: { mul: 1.0, cap: 90 }, roads: { local: { spacing: 80, jitter: 8, drop: 0.3 } }, green: { street: 'street', density: 0.4 }, blend: 16 },
  { id: 'brooklyn', core: true, name: 'ブルックリン', role: '住宅（連棟・集合住宅）', area: [520, -130, 2000, 2000],
    mix: { brownstone: 4, apartment: 2, restaurant: 0.6, commercial: 0.5, parking: 0.4 }, lot: [8, 18],
    setback: { front: [2, 3], side: [0, 0.4], rear: [2, 5] }, yard: 'garden', res: true,
    height: { mul: 0.7, cap: 40 }, roads: { local: { spacing: 44, jitter: 3, drop: 0.15 } }, green: { street: 'street', yard: 'park', density: 1.2 }, blend: 20 },
  { id: 'lic', core: true, name: 'ロングアイランドシティ', role: '物流・工業と新しい高層住宅', area: [340, -2000, 2000, -130],
    mix: { warehouse: 2.4, yard: 1.4, factory: 0.8, condo: 1.4, construction: 0.5, parking: 0.5 }, lot: [26, 64],
    setback: { front: [4, 8], side: [2, 4], rear: [1, 3] }, yard: 'parking',
    height: { mul: 1.0, cap: 150 }, roads: { local: { spacing: 70, jitter: 8, drop: 0.3 } }, green: { street: 'street', density: 0.5 }, blend: 16 },
];

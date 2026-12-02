/* =====================================================================
   District profiles: TOKYO
   Seven core districts, each an independent profile, plus connecting
   fabric between them. The common generator reads only these fields:
     area [x0,z0,x1,z1]      where it applies (the most specific wins)
     parent                  a sub-area (横丁, 豊洲...) belongs to a core district
     mix {type: weight}      building types for street-facing lots
     lot [min, max]          lot size the blocks are cut into (m)
     setback {front, side, rear}: [min, max] m  -> building coverage (建ぺい率)
     yard                    what fills the setback: plaza | garden | parking | none
     height {mul, cap, focus:{x,z,r,k}}  floors multiplier, height cap (m),
                             a peak that raises heights near a centre (駅・超高層街区)
     roads {local:{spacing, jitter, drop}, alley:{spacing, w, prob, near}}
                             local streets and alleys grown inside the district
     green {street, yard, density}  tree species and how much planting
     utility                 overhead wires (電柱) on local streets
     blend                   width of the transition band to neighbours (m)
   ===================================================================== */
'use strict';
CE.PROFILES.tokyo.districts = [
  /* ---------- sub-areas (checked first) ---------- */
  { id: 'shinjuku-yokocho', parent: 'shinjuku', name: '新宿・思い出横丁', role: '駅前の飲み屋横丁', area: [-224, -168, -203, -62],
    mix: { restaurant: 3, zakkyo: 1.6 }, lot: [6, 13], setback: { front: [0, 0], side: [0, 0], rear: [0, 0.5] }, yard: 'none',
    height: { mul: 0.8, cap: 24 }, roads: { alley: { spacing: 11, w: 3, prob: 1, axis: 'h' } }, green: { street: 'street', density: 0.2 }, blend: 6 },
  { id: 'bay-odaiba', parent: 'bay', name: 'お台場', role: '臨海副都心', area: [434, 110, 2000, 2000],
    mix: { hotel: 1.2, commercial: 1.4, office: 1.1, condo: 1.2, complex: 0.6 }, lot: [32, 64], setback: { front: [6, 10], side: [3, 5], rear: [2, 3] }, yard: 'plaza',
    height: { mul: 0.95, cap: 140 }, roads: { local: { spacing: 95, jitter: 8, drop: 0.3 } }, green: { street: 'palm', density: 1 }, blend: 0 },
  { id: 'bay-toyosu', parent: 'bay', name: '豊洲・有明', role: '再開発と物流の埋立地', area: [434, -2000, 2000, 110],
    mix: { condo: 2.6, warehouse: 1.4, yard: 1.1, office: 0.8, complex: 0.4, construction: 0.6, parking: 0.3 }, lot: [30, 66], setback: { front: [5, 9], side: [3, 5], rear: [2, 3] }, yard: 'parking',
    height: { mul: 1.0, cap: 180 }, roads: { local: { spacing: 80, jitter: 8, drop: 0.25 } }, green: { street: 'street', density: 0.8 }, blend: 0 },

  /* ---------- the seven core districts ---------- */
  { id: 'marunouchi', core: true, name: '丸の内・大手町', role: '大規模金融街', area: [-188, -190, 8, 160],
    mix: { tower: 3, hq: 1, historic: 0.6, curved: 0.7, court: 0.6, office: 0.8, bank: 0.6, public: 0.3, complex: 0.4, construction: 0.25 }, lot: [30, 64],
    setback: { front: [5, 9], side: [1.5, 3], rear: [1, 2] }, yard: 'plaza',
    height: { mul: 1.3, cap: 200 }, roads: {}, green: { street: 'ginkgo', yard: 'zelkova', density: 1.1 }, blend: 30 },
  { id: 'nihonbashi', core: true, name: '日本橋・兜町', role: '歴史的金融街', area: [8, -190, 236, 10],
    mix: { office: 2.6, bank: 1.6, historic: 1.6, commercial: 1.0, zakkyo: 0.9, tower: 0.6, restaurant: 0.9, dept: 0.5, court: 0.5 }, lot: [14, 40],
    setback: { front: [0, 1.5], side: [0, 0.6], rear: [0.5, 1.5] }, yard: 'none',
    height: { mul: 0.9, cap: 120 }, roads: { alley: { spacing: 34, w: 4, prob: 0.55 } }, green: { street: 'street', density: 0.7 }, blend: 30 },
  { id: 'ginza', core: true, name: '銀座', role: '高密度商業街', area: [8, 10, 236, 160],
    mix: { commercial: 4, dept: 1.4, zakkyo: 2.6, restaurant: 0.7, historic: 0.6, office: 0.8, hotel: 0.4 }, lot: [7, 18],
    setback: { front: [0, 0], side: [0, 0], rear: [0, 0.8] }, yard: 'none',
    height: { mul: 1.0, cap: 56 }, roads: { alley: { spacing: 30, w: 3.6, prob: 0.7 } }, green: { street: 'willow', density: 0.8 }, blend: 24 },
  { id: 'shibuya', core: true, name: '渋谷', role: '駅中心型の商業街（谷地形）', area: [-470, 110, -188, 2000],
    mix: { commercial: 3, zakkyo: 2.4, office: 2, restaurant: 2, tower: 0.6, curved: 0.4, terrace: 0.7, hotel: 0.3, konbini: 0.6, apartment: 0.6 }, lot: [10, 30],
    setback: { front: [0, 1], side: [0, 0.6], rear: [0.5, 1.5] }, yard: 'none',
    height: { mul: 0.85, cap: 230, focus: { x: -205, z: 195, r: 120, k: 2.1 } },
    roads: { local: { spacing: 52, jitter: 8, drop: 0.3 }, alley: { spacing: 26, w: 4, prob: 0.5, near: { x: -230, z: 210, r: 150 } } }, green: { street: 'zelkova', density: 0.6 }, blend: 36 },
  { id: 'shinjuku', core: true, name: '新宿', role: '超高層ビル群', area: [-470, -190, -188, 110],
    mix: { tower: 3, twin: 1.1, curved: 1, hotel: 1.4, commercial: 0.8, office: 1.0, complex: 0.7, construction: 0.3 }, lot: [34, 70],
    setback: { front: [8, 14], side: [3, 5], rear: [2, 4] }, yard: 'plaza',
    height: { mul: 1.35, cap: 260, focus: { x: -330, z: -40, r: 170, k: 1.25 } }, roads: {}, green: { street: 'zelkova', yard: 'zelkova', density: 1.1 }, blend: 36 },
  { id: 'bay', core: true, name: '湾岸', role: '再開発・物流地区（運河と港湾）', area: [236, -2000, 2000, 2000],
    mix: { warehouse: 3, yard: 1.8, condo: 2.2, factory: 0.7, office: 0.7, complex: 0.4, construction: 0.4, parking: 0.4 }, lot: [28, 72],
    setback: { front: [4, 9], side: [2, 4], rear: [1, 3] }, yard: 'parking',
    height: { mul: 1.0, cap: 180 }, roads: { local: { spacing: 85, jitter: 8, drop: 0.35 } }, green: { street: 'street', density: 0.6 }, blend: 20 },
  { id: 'tama', core: true, name: '多摩', role: '住宅・郊外（丘陵地）', area: [-2000, -2000, -470, 2000],
    mix: { house: 7, apartment: 2.2, court: 0.5, condo: 0.35, konbini: 0.5, restaurant: 0.5, shrine: 0.25, parking: 0.6, public: 0.25, commercial: 0.2, school: 1.2 }, lot: [10, 22],
    setback: { front: [2, 4], side: [0.8, 1.5], rear: [1, 2.5] }, yard: 'garden', res: true,
    height: { mul: 0.75, cap: 45 }, roads: { local: { spacing: 46, jitter: 6, drop: 0.25 } }, green: { street: 'cherry', yard: 'park', density: 1.4 }, utility: true, blend: 40 },

  /* ---------- connecting fabric (not one of the seven; keeps the map continuous) ---------- */
  { id: 'shitamachi', name: '神田・下町', role: '接続地区：下町の住商混在', area: [-470, -2000, 160, -190],
    mix: { house: 5, apartment: 3, restaurant: 2.2, konbini: 0.9, office: 1.2, zakkyo: 0.5, shrine: 0.35, parking: 0.6, construction: 0.15 }, lot: [9, 17],
    setback: { front: [0, 1], side: [0, 0.5], rear: [0.5, 1.5] }, yard: 'none', res: true,
    height: { mul: 0.62, cap: 45 }, roads: { alley: { spacing: 24, w: 3.4, prob: 0.6 } }, green: { street: 'street', density: 0.6 }, utility: true, blend: 30 },
  { id: 'oshiage', name: '押上', role: '接続地区：スカイツリーの足元', area: [160, -2000, 236, -190],
    mix: { apartment: 3, condo: 0.8, office: 1, house: 2, konbini: 0.8, restaurant: 1, parking: 0.4 }, lot: [12, 24],
    setback: { front: [0, 1.5], side: [0, 0.8], rear: [0.5, 1.5] }, yard: 'none', res: true,
    height: { mul: 0.8, cap: 80 }, roads: { alley: { spacing: 30, w: 3.6, prob: 0.4 } }, green: { street: 'street', density: 0.7 }, utility: true, blend: 24 },
  { id: 'minato', name: '芝・港区', role: '接続地区：住宅とオフィス', area: [-188, 160, 236, 2000],
    mix: { condo: 1.6, embassy: 1, office: 1.6, apartment: 1.6, house: 1.4, court: 1, terrace: 0.8, tower: 0.6, hotel: 0.4, complex: 0.5, construction: 0.4 }, lot: [16, 40],
    setback: { front: [1, 4], side: [0.5, 2], rear: [1, 2] }, yard: 'plaza', res: true,
    height: { mul: 1.0, cap: 180 }, roads: { local: { spacing: 62, jitter: 8, drop: 0.4 } }, green: { street: 'street', density: 0.9 }, blend: 30 },
];

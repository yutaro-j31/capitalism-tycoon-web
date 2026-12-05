/* =====================================================================
   District profiles: SEOUL (Phase 7). Same fields as districts-tokyo.js. The areas do not overlap: the generator
   blends the character of every district whose area holds a point, so an overlap would mix the centre with the fallback. A point in
   no area takes the last district (the fallback). Character as generally described (docs/PHASE7.md §2; densities are not from
   measured data): offices and the old core in Jongno, hanok in Bukchon, shops and hotels in Myeongdong, towers in Yeouido and Gangnam,
   apartment complexes on both sides of the river, industry to the south-west.
   Building types: the shared kit and the Korean kit (assets-kr.js).
   ===================================================================== */
'use strict';
CE.PROFILES.seoul.districts = [
  /* ---------- the centre ---------- */
  { id: 'seljongno', core: true, fallback: ['office', 'commercial', 'historic', 'parking'], name: '鍾路・光化門', role: '朝鮮王朝の中心、官庁とオフィス', area: [-450, -560, 400, -320],
    mix: { office: 2.6, tower: 1, historic: 0.8, commercial: 1, restaurant: 0.8, hotel: 0.5, public: 0.4, bank: 0.5 }, lot: [16, 44],
    setback: { front: [1, 3], side: [0, 1], rear: [1, 2] }, yard: 'plaza',
    height: { mul: 1.0, cap: 120 }, roads: { local: { spacing: 52, jitter: 3, drop: 0.1 } }, green: { street: 'ginkgo', density: 0.8 }, blend: 16 },
  { id: 'selbukchon', core: true, fallback: ['hanok', 'restaurant', 'house', 'parking'], name: '北村・城北', role: '韓屋の街（宮殿のあいだ）と北の丘の住宅地', area: [-450, -2000, 400, -560],
    mix: { hanok: 4, restaurant: 0.6, commercial: 0.4, historic: 0.4 }, lot: [10, 22], res: true,
    setback: { front: [0, 0.5], side: [0, 0.5], rear: [0.5, 1] }, yard: 'none',
    height: { mul: 0.5, cap: 14 }, roads: { local: { spacing: 36, jitter: 6, drop: 0.15 } }, green: { street: 'street', density: 0.3 }, blend: 12 },
  { id: 'selmyeong', core: true, fallback: ['commercial', 'hotel', 'restaurant', 'parking'], name: '明洞・中区', role: '商店街・百貨店・ホテル', area: [-450, -320, 400, -130],
    mix: { commercial: 2.6, dept: 1, hotel: 1, office: 1.4, restaurant: 1.4, tower: 0.6 }, lot: [12, 34],
    setback: { front: [0, 1], side: [0, 0.5], rear: [0.5, 1.5] }, yard: 'none',
    height: { mul: 0.95, cap: 110 }, roads: { local: { spacing: 44, jitter: 3, drop: 0.08 } }, green: { street: 'ginkgo', density: 0.6 }, blend: 16 },
  { id: 'selyongsan', core: true, fallback: ['kapt', 'apartment', 'office', 'parking'], name: '龍山・南山のふもと', role: '集合住宅とオフィス', area: [-450, -130, 400, 110],
    mix: { kapt: 1.6, apartment: 2, office: 1, condo: 0.8, restaurant: 0.6 }, lot: [14, 40], res: true,
    setback: { front: [1, 3], side: [1, 2], rear: [1, 3] }, yard: 'none',
    height: { mul: 0.85, cap: 90 }, roads: { local: { spacing: 52, jitter: 4, drop: 0.12 } }, green: { street: 'street', density: 0.7 }, blend: 16 },
  { id: 'selyeouido', core: true, fallback: ['office', 'tower', 'kapt', 'parking'], name: '汝矣島', role: '金融・政治・放送の中心（超高層）', area: [-1000, 200, -400, 700],
    mix: { tower: 2.6, office: 2, curved: 0.6, twin: 0.4, kapt: 1, hotel: 0.4, public: 0.3 }, lot: [26, 56],
    setback: { front: [3, 8], side: [1, 3], rear: [1, 3] }, yard: 'plaza',
    height: { mul: 1.3, cap: 230, focus: { x: -640, z: 440, r: 150, k: 1.3 } }, roads: { local: { spacing: 60, jitter: 2, drop: 0.15 } }, green: { street: 'street', density: 0.7 }, blend: 16 },
  { id: 'selgangnam', core: true, fallback: ['office', 'kapt', 'commercial', 'parking'], name: '江南', role: '超高層のオフィスと団地', area: [250, 250, 1100, 700],
    mix: { tower: 2, office: 2, kapt: 2.4, commercial: 1, restaurant: 0.6, hotel: 0.4, curved: 0.4 }, lot: [24, 60],
    setback: { front: [3, 8], side: [2, 4], rear: [2, 4] }, yard: 'plaza',
    height: { mul: 1.2, cap: 220, focus: { x: 560, z: 440, r: 160, k: 1.2 } }, roads: { local: { spacing: 64, jitter: 2, drop: 0.12 } }, green: { street: 'ginkgo', density: 0.8 }, blend: 16 },
  /* ---------- the outer city ---------- */
  { id: 'selguro', core: true, fallback: ['warehouse', 'factory', 'yard', 'parking'], name: '九老・衿川（南西の工業）', role: '工業団地と倉庫', area: [-2000, 200, -1000, 2000],
    mix: { warehouse: 2.4, factory: 1.4, yard: 1, office: 0.6, parking: 0.5 }, lot: [26, 64],
    setback: { front: [3, 6], side: [2, 4], rear: [1, 3] }, yard: 'parking',
    height: { mul: 0.75, cap: 40 }, roads: { local: { spacing: 60, jitter: 3, drop: 0.2 } }, green: { street: 'street', density: 0.3 }, blend: 16 },
  { id: 'selmapo', core: true, fallback: ['apartment', 'kapt', 'restaurant', 'parking'], name: '麻浦・西大門', role: '集合住宅と飲食店', area: [-2000, -2000, -450, 200],
    mix: { apartment: 2.4, kapt: 1.6, restaurant: 1, commercial: 0.8, office: 0.5 }, lot: [12, 36], res: true,
    setback: { front: [1, 2], side: [0.5, 1], rear: [1, 3] }, yard: 'none',
    height: { mul: 0.8, cap: 70 }, roads: { local: { spacing: 48, jitter: 4, drop: 0.12 } }, green: { street: 'street', density: 0.6 }, blend: 20 },
  { id: 'selgangbuk', core: true, fallback: ['apartment', 'kapt', 'restaurant', 'parking'], name: '江北の住宅地', role: '集合住宅と団地', area: [400, -2000, 2000, 200],
    mix: { apartment: 2.6, kapt: 2, restaurant: 0.8, commercial: 0.6, school: 0.4, hanok: 0.2 }, lot: [12, 40], res: true,
    setback: { front: [1, 3], side: [0.5, 1.5], rear: [1, 3] }, yard: 'none',
    height: { mul: 0.8, cap: 70 }, roads: { local: { spacing: 50, jitter: 4, drop: 0.12 } }, green: { street: 'street', density: 0.6 }, blend: 20 },
  { id: 'selsouth', core: true, fallback: ['kapt', 'apartment', 'office', 'parking'], name: '南の住宅地（銅雀・瑞草）', role: '団地と集合住宅', area: [-1000, 700, 2000, 2000],
    mix: { kapt: 3, apartment: 2, office: 0.6, school: 0.4, commercial: 0.5 }, lot: [16, 50], res: true,
    setback: { front: [2, 4], side: [1, 3], rear: [2, 4] }, yard: 'none',
    height: { mul: 0.85, cap: 80 }, roads: { local: { spacing: 56, jitter: 3, drop: 0.12 } }, green: { street: 'street', density: 0.7 }, blend: 20 },
];

/* =====================================================================
   Styles — three art directions over the same city plan.
   Each one changes geometry detail, materials and light, not only colour.
   ===================================================================== */
'use strict';
CE.STYLES = {
  /* A: architectural model — matte card and plaster, frosted glass, soft studio light */
  A: {
    id: 'A', name: '建築模型', lambert: false, flat: false,
    detail: { mullStep: 1, bandEvery: 1, sills: true, roofKit: 1, signs: 0.35, people: 0.55, cars: 0.55, ginkgo: 0, markings: 0.55, tree: 'model', car: 'model' },
    mat: { wallR: 0.96, wallEnv: 0, glassR: 0.55, glassM: 0, glassEnv: 0, metalR: 0.7, metalM: 0, metalEnv: 0 },
    pal: {
      ground: '#e7e4dc', site: '#dedad0', plaza: '#ebe8e1', asphalt: '#cfccc4', asphalt2: '#c8c5bd', walk: '#e9e6df', curb: '#f4f2ed', mark: '#f8f8f5', markY: '#efe9d6',
      grass: '#ccd5bd', park: '#c6d1b5', path: '#e6e1d4', water: '#b4c3cb', waterDeep: '#a6b7c0', bank: '#dcd8cf',
      walls: ['#f2f0ea', '#ebe7de', '#e2ddd2', '#f5f3ef', '#dad5ca'], stone: ['#e6e0d2', '#ddd6c6'], brick: ['#dcc6b8'], tile: ['#e8e2d6'],
      glass: ['#c4ccd0', '#bac4ca', '#cdd3d5'], frame: '#b4b2ab', frameDark: '#9d9b95', roof: '#d9d5cc', roofHouse: ['#c9c4ba', '#bdb8ae', '#d1ccc2'],
      metal: '#c6c4bd', accent: ['#d6cbb8', '#cfc6b6'], sign: ['#d2c9b8', '#c9c1b2', '#ddd4c4'], signLit: ['#fff2d8'],
      tree: ['#b5c4a1', '#abbb97', '#bdcaa8'], ginkgo: '#d9cfa4', trunk: '#c2b8a6', hedge: '#bcc8aa',
      car: ['#f4f4f1', '#e4e3df', '#d4d3ce'], taxi: '#ece9e1', bus: '#efeee9', people: ['#f1f0ec', '#dcdad4', '#cfccc5'],
      towerOrange: '#e0a58f', towerWhite: '#f3f1ec', skytree: '#eef0f0', train: '#efefeb', trainBand: '#c9d3c0', trainBand2: '#dccbb7',
      sky: '#efeee9', fog: '#efeee9', lit: '#ffe6bd',
    },
    light: {
      day: { exposure: 1.02, sun: ['#fff6ea', 1.55], hemi: ['#ffffff', '#d8d3c9', 1.55], amb: 0.12, sunDir: [-0.55, 1.0, 0.42], bg: '#efeee9', fog: '#efeee9' },
      dusk: { exposure: 0.95, sun: ['#ffcf9e', 1.2], hemi: ['#f3e3d6', '#b9b0a6', 1.15], amb: 0.1, sunDir: [-0.9, 0.42, 0.25], bg: '#eadfd6', fog: '#eadfd6', night: 0.35 },
      night: { exposure: 1.0, sun: ['#c9d4ff', 0.25], hemi: ['#5f6780', '#33363f', 0.7], amb: 0.06, sunDir: [-0.4, 1.0, 0.5], bg: '#2a2d36', fog: '#2a2d36', night: 1 },
    },
    shadow: { size: 4096, radius: 4, bias: -0.0004 },
    vignette: 'radial-gradient(ellipse at 50% 46%, rgba(0,0,0,0) 58%, rgba(60,55,45,.16) 100%)',
  },
  /* B: semi-real isometric — real-world materials, reflective glass, natural colour */
  B: {
    id: 'B', name: 'セミリアル', lambert: false, flat: false,
    detail: { mullStep: 1, bandEvery: 1, sills: true, roofKit: 1, signs: 1, people: 1, cars: 1, ginkgo: 0.35, markings: 1, tree: 'natural', car: 'real' },
    mat: { wallR: 0.86, wallEnv: 0.15, glassR: 0.1, glassM: 0.35, glassEnv: 1.15, metalR: 0.38, metalM: 0.65, metalEnv: 0.9 },
    pal: {
      ground: '#a3a09a', site: '#aeaaa2', plaza: '#bcb6aa', asphalt: '#4b4d51', asphalt2: '#55575b', walk: '#b8b3a8', curb: '#cfcbc2', mark: '#efefec', markY: '#e3b532',
      grass: '#6f8c4f', park: '#78924f', path: '#c7bba3', water: '#3d6473', waterDeep: '#33586a', bank: '#9a968e',
      walls: ['#c9c4b8', '#b8b2a5', '#d8d3c7', '#a1a5a7', '#e2ded4', '#aaa092', '#c2b6a3', '#8f9396'], stone: ['#cfc1a1', '#c2b393', '#d8cfba'], brick: ['#9a4a35', '#8c4331', '#a5573e'], tile: ['#d9d3c4', '#c5bcab', '#e3ded2'],
      glass: ['#5c7a8b', '#47677a', '#6e8a94', '#3b5867', '#7b96a0', '#526f76'], frame: '#5b6064', frameDark: '#3b3f43', roof: '#8d8b86', roofHouse: ['#4c5157', '#6b4b3e', '#3e4a5a', '#7a6e64'],
      metal: '#8f9397', accent: ['#c9b48a', '#a2b5bd'], sign: ['#d24a3d', '#2f6fb3', '#e6b330', '#3a9a5b', '#ece8de', '#e57a2f'], signLit: ['#fff1d6', '#ffd2a0', '#bfe3ff'],
      tree: ['#4f6b34', '#5c7a3c', '#46632f', '#61803f'], ginkgo: '#d9aa2b', trunk: '#5a4636', hedge: '#4f6a36',
      car: ['#f1f1f0', '#1d1e20', '#a8aaad', '#5e6770', '#7f1d1d', '#26344b', '#c7c2b8'], taxi: '#d4b21f', bus: '#e9ece8', people: ['#2b2d33', '#565b63', '#e7e3d9', '#8a2f2f', '#2e4a6b', '#c9b48a'],
      towerOrange: '#df4a2a', towerWhite: '#f2f0ea', skytree: '#dfe7ee', train: '#c9ccd0', trainBand: '#3f9a4b', trainBand2: '#e27b2b',
      sky: '#c9d6df', fog: '#cdd7de', lit: '#ffd9a1',
    },
    light: {
      day: { exposure: 1.0, sun: ['#fff3e2', 2.7], hemi: ['#d7e6f2', '#6d675e', 0.95], amb: 0.08, sunDir: [-0.55, 1.0, 0.42], bg: '#c9d6df', fog: '#cdd7de' },
      dusk: { exposure: 0.95, sun: ['#ffb070', 2.1], hemi: ['#c9b6c8', '#4d4440', 0.75], amb: 0.06, sunDir: [-0.9, 0.36, 0.2], bg: '#d7b9a8', fog: '#cfb3a6', night: 0.45 },
      night: { exposure: 1.05, sun: ['#9fb4ff', 0.28], hemi: ['#2c3552', '#15161c', 0.6], amb: 0.04, sunDir: [-0.4, 1.0, 0.5], bg: '#121827', fog: '#141a29', night: 1 },
    },
    shadow: { size: 4096, radius: 2, bias: -0.0004 },
    vignette: 'radial-gradient(ellipse at 50% 46%, rgba(0,0,0,0) 62%, rgba(20,30,40,.14) 100%)',
  },
  /* C: stylized — chunky, readable, coloured by district, lighter on the GPU */
  C: {
    id: 'C', name: 'スタイライズド', lambert: true, flat: true,
    detail: { mullStep: 2, bandEvery: 2, sills: false, roofKit: 0.6, signs: 1, people: 0.7, cars: 0.8, ginkgo: 0.2, markings: 1, tree: 'stylized', car: 'toy' },
    mat: { wallR: 1, wallEnv: 0, glassR: 1, glassM: 0, glassEnv: 0, metalR: 1, metalM: 0, metalEnv: 0 },
    pal: {
      ground: '#d5dccd', site: '#e2e5da', plaza: '#efe9da', asphalt: '#6d7482', asphalt2: '#777e8b', walk: '#ebe4d3', curb: '#f7f3e8', mark: '#ffffff', markY: '#ffd34d',
      grass: '#9ccb68', park: '#8fc25e', path: '#f1e3c3', water: '#5db4d8', waterDeep: '#4aa3c9', bank: '#d9d4c5',
      walls: ['#f4efe3', '#e9dfcf', '#dfe6ee', '#f2dcc2', '#e6eef2', '#f6e7d6'], stone: ['#f0e2c6', '#e6d3b0'], brick: ['#d8836a', '#cf7660'], tile: ['#f3ead8'],
      glass: ['#4d8fc2', '#3f80b2', '#69a8d3', '#5a9cc9'], frame: '#40506a', frameDark: '#323e52', roof: '#bcc3cd', roofHouse: ['#d9735f', '#5f8fbf', '#7bab6a', '#8a8f9a'],
      metal: '#a7b0bd', accent: ['#ffb347', '#7fc8a9', '#f27c6b'], sign: ['#ff6b5b', '#3d8bfd', '#ffc93c', '#3cc48d', '#ffffff', '#ff9f43'], signLit: ['#fff3d1', '#ffd6a5', '#c8e8ff'],
      tree: ['#5fae4a', '#6cbb53', '#4f9e44', '#7cc35a'], ginkgo: '#f2c230', trunk: '#8a6a4f', hedge: '#57a24a',
      car: ['#ff6b5b', '#3d8bfd', '#ffffff', '#ffc93c', '#3cc48d', '#9b7bd8'], taxi: '#ffc93c', bus: '#3cc48d', people: ['#ff6b5b', '#3d8bfd', '#ffc93c', '#3cc48d', '#ffffff', '#40506a'],
      towerOrange: '#ff5b36', towerWhite: '#ffffff', skytree: '#e6f2ff', train: '#eef2f6', trainBand: '#3cc48d', trainBand2: '#ff9f43',
      sky: '#bfe1f2', fog: '#c6e4f2', lit: '#ffe2a8',
    },
    light: {
      day: { exposure: 1.0, sun: ['#fff8ee', 2.1], hemi: ['#e8f5ff', '#b7b0a0', 1.25], amb: 0.12, sunDir: [-0.55, 1.0, 0.42], bg: '#bfe1f2', fog: '#c6e4f2' },
      dusk: { exposure: 0.95, sun: ['#ffb36b', 1.8], hemi: ['#f5c9d6', '#7a6a6a', 1.0], amb: 0.1, sunDir: [-0.9, 0.38, 0.2], bg: '#f3c3b5', fog: '#f0c2b6', night: 0.45 },
      night: { exposure: 1.0, sun: ['#a9b8ff', 0.35], hemi: ['#3a4675', '#1b1d2b', 0.8], amb: 0.06, sunDir: [-0.4, 1.0, 0.5], bg: '#1b2140', fog: '#1d2444', night: 1 },
    },
    shadow: { size: 2048, radius: 3, bias: -0.0006 },
    vignette: 'none',
  },
};

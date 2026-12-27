// 路邊小物：每座島一套主題。位置與大小類別由 tools/build_data.py 決定（geo.js 的 props），這裡決定放什麼、長什麼樣。
// 每件 300 面以內，正面朝 +z，原點在腳底。門高約 1，人大概 0.9，以此為比例。遠景整種不畫（far.userData.none）。
import * as THREE from 'three';
import { TAU } from './kit.js';
import { P } from './parts.js';
import { bloom, canopy } from './nature.js';

const WOOD = '#c98a55', WOOD2 = '#a8613a', LEAF = '#4cbb58', LEAF2 = '#9be670', IRON = '#5b6b86', CREAM = '#fff3dc';
const box = (k, c, x, y, z, w, h, d, r = 0.04, o) => k.box(c, x, y, z, w, h, d, r, o);
const posts = (k, c, list, h, r = 0.045) => list.forEach(([x, z]) => k.cyl(c, x, 0, z, r, r, h, 5));
/** 小盆：上寬下窄 */
const pot = (k, c, x, z, r, h, c2 = CREAM) => k.cyl(c, x, 0, z, r * 0.75, r, h, 9, { c2 });

/** 傘面：八片，一深一淺；下緣微微下垂 */
function parasol(k, y, r, c, c2 = CREAM, x = 0, z = 0) {
  k.cyl(WOOD, x, 0, z, 0.04, 0.04, y + 0.3, 5);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU, b = ((i + 1) / 8) * TAU, e = q => [x + Math.sin(q) * r, y, z + Math.cos(q) * r];
    k.at(0, 0, 0, t => t.add(wedge([x, y + r * 0.42, z], e(a), e(b)), i % 2 ? c : c2));
  }
  k.bud(P.gold, x, y + r * 0.46, z, 0.07);
}
/** 一片傘布：正反兩面各一個三角形，加一條垂邊 */
function wedge(t, a, b) {
  const d = 0.12, A = [a[0], a[1] - d, a[2]], B = [b[0], b[1] - d, b[2]], g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([t, a, b, a, A, b, b, A, B, t, b, a].flat(), 3));
  g.computeVertexNormals();
  return g;
}
/** 市集攤：檯面、條紋雨棚、貨物。cs＝[棚, 檯, 貨物色…] */
function stall(k, [roof, body, ...goods]) {
  box(k, body, 0, 0, 0.1, 1.7, 0.62, 0.8, 0.06, { c2: CREAM });
  box(k, WOOD, 0, 0.6, 0.12, 1.86, 0.08, 0.96, 0.03);
  posts(k, WOOD, [[-0.82, -0.32], [0.82, -0.32], [-0.82, 0.5], [0.82, 0.5]], 1.62);
  for (let i = 0; i < 5; i++) k.brick(i % 2 ? CREAM : roof, -0.74 + i * 0.37, 1.6, 0.06, 0.37, 0.07, 1.16, { rx: 0.2 });
  for (let i = 0; i < 5; i++) k.arch(i % 2 ? CREAM : roof, -0.74 + i * 0.37, 1.52, 0.64, 0.37, 0.17, 0.04, 0, 3, { rz: Math.PI });
  for (let i = 0; i < 6; i++) k.bud(goods[i % goods.length], -0.62 + (i % 6) * 0.25, 0.76, 0.2 + (i % 2) * 0.16, 0.13);
}
/** 小圓桌加兩張凳子 */
function table(k, c, stool) {
  k.cyl(c, 0, 0.5, 0, 0.44, 0.46, 0.07, 12);
  k.cyl(CREAM, 0, 0.57, 0, 0.09, 0.07, 0.13, 6);
  for (const s of [-1, 1]) {
    k.cyl(stool, s * 0.74, 0, 0.12, 0.13, 0.18, 0.3, 7);
    k.cyl(CREAM, s * 0.74, 0.3, 0.12, 0.2, 0.18, 0.07, 8);
  }
}
const wheel = (k, x, y, z, r, c = IRON) => {
  k.tor(c, x, y, z, r, 0.045, { q: 3, seg: 9 });
  for (let i = 0; i < 2; i++) k.brick(CREAM, x, y - r, z, 0.03, r * 2, 0.03, { rz: i * 1.57 });
};

const KIND = {
  // ───────── 共用
  lamp: k => {
    k.cyl(IRON, 0, 0, 0, 0.17, 0.1, 0.16, 7);
    k.cyl(IRON, 0, 0.1, 0, 0.05, 0.04, 1.5, 6);
    k.frus('#ffe9a8', 0, 1.6, 0, 0.18, 0.18, 0.32, 0.32, 0.34, { c2: '#fff8dc' });
    k.cone(IRON, 0, 1.94, 0, 0.28, 0.22, 6);
    k.bud(P.gold, 0, 2.18, 0, 0.06);
    for (const s of [-1, 1]) {
      k.rod(IRON, [0, 1.2, 0], [s * 0.3, 1.26, 0], 0.022, 4);
      k.bud(LEAF, s * 0.32, 1.12, 0, 0.16);
      k.bud('#ff9dbd', s * 0.34, 1.14, 0.12, 0.08);
    }
  },
  bench: k => {
    for (const s of [-1, 1]) box(k, IRON, s * 0.48, 0, 0, 0.09, 0.3, 0.4, 0.02);
    for (let i = 0; i < 3; i++) k.brick(WOOD, 0, 0.3, -0.13 + i * 0.14, 1.2, 0.06, 0.12);
    for (let i = 0; i < 2; i++) k.brick(WOOD, 0, 0.44 + i * 0.15, -0.24, 1.2, 0.11, 0.05, { rx: -0.16 });
  },
  crates: k => {
    const crate = (x, y, z, s, c) => {
      box(k, c, x, y, z, s, s * 0.7, s, 0.03, { c2: '#ffd9a0' });
      k.brick(WOOD2, x, y + s * 0.3, z + s * 0.5, s, 0.05, 0.02);
    };
    crate(-0.24, 0, 0, 0.52, WOOD);
    crate(0.32, 0, 0.1, 0.46, '#e0a068');
    crate(0, 0.36, 0, 0.44, '#d99a5c');
    for (const [x, y, z, c] of [[-0.08, 0.7, 0.06, '#ff7f5a'], [0.1, 0.72, -0.04, '#ffc23d'], [0.3, 0.36, 0.2, '#7fd15a'], [0.4, 0.36, 0.02, '#ff7f5a']])
      k.bud(c, x, y, z, 0.12);
  },
  planter: k => {
    box(k, '#e9a866', 0, 0, 0, 1.15, 0.3, 0.46, 0.05, { c2: '#ffd9a0' });
    box(k, LEAF, 0, 0.26, 0, 1.02, 0.2, 0.36, 0.08, { c2: LEAF2 });
    ['#ff8fbb', '#ffffff', '#ffd257'].forEach((c, i) => bloom(k, -0.34 + i * 0.34, 0.52, 0.12, 0.19, c, i === 2 ? '#ff9d4d' : P.gold, 0.8));
  },
  topiary: k => {
    pot(k, '#ee9f58', 0, 0, 0.27, 0.32, '#ffc98a');
    k.rod(WOOD2, [0, 0.3, 0], [0, 0.6, 0], 0.045, 5);
    k.ball('#7fd15a', 0, 0.88, 0, 0.38, { q: 10, c2: '#b9ee7a' });
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05;
      k.bud('#ff9dbd', Math.sin(a) * 0.36, 0.78 + (i % 3) * 0.13, Math.cos(a) * 0.36, 0.07);
    }
  },
  sign: k => {
    k.cyl(WOOD, 0, 0, 0, 0.07, 0.05, 1.5, 6);
    k.bud(P.gold, 0, 1.52, 0, 0.09);
    [['#ff8f6b', 1.18, 1], ['#5fb8c9', 0.88, -1], ['#ffc23d', 0.58, 1]].forEach(([c, y, s]) =>
      k.slab(c, s * 0.2, y, 0.05, [[-0.4, 0], [0.28, 0], [0.44, 0.11], [0.28, 0.22], [-0.4, 0.22]], 0.06, 0.01, { ry: s < 0 ? Math.PI : 0 }),
    );
  },
  // ───────── 母島
  boba: k => {
    box(k, '#8fd6c0', 0, 0.22, 0, 1.5, 0.62, 0.8, 0.08, { c2: '#d6f5ea' });
    wheel(k, -0.45, 0.22, 0.44, 0.2);
    wheel(k, 0.45, 0.22, 0.44, 0.2);
    posts(k, WOOD, [[-0.66, 0], [0.66, 0]], 1.6);
    for (let i = 0; i < 6; i++) {
      const c = i % 2 ? CREAM : '#ff8fb4', x = -0.67 + i * 0.268;
      k.brick(c, x, 1.66, 0.12, 0.268, 0.06, 0.95, { rx: 0.22 });
      k.arch(c, x, 1.6, 0.6, 0.268, 0.14, 0.04, 0, 3, { rz: Math.PI, face: 0 });
    }
    k.cyl('#c98a55', 0, 0.84, 0.1, 0.2, 0.27, 0.62, 10, { c2: '#ffe2bd' });
    k.cyl(CREAM, 0, 1.45, 0.1, 0.29, 0.29, 0.06, 10);
    k.rod('#ff7f9f', [0.05, 1.4, 0.1], [0.16, 1.92, 0.1], 0.04, 5);
    for (let i = 0; i < 5; i++) k.bud('#5b3a2e', -0.14 + i * 0.07, 0.94 + (i % 2) * 0.08, 0.33, 0.045);
  },
  skylantern: k => {
    for (const [x, y, z, c, s] of [[0, 1.5, 0, '#ff9d5a', 1], [0.55, 2.2, -0.2, '#ff7f8f', 0.8], [-0.5, 1.95, 0.1, '#ffd257', 0.7]])
      k.at(x, y, z, t => {
        t.cyl(c, 0, 0, 0, 0.2, 0.3, 0.5, 8, { c2: '#fff0c4' });
        t.dome('#fff0c4', 0, 0.5, 0, 0.3, { sy: 0.4, q: 8 });
      }, 0, s);
    k.rod('#e9d2b0', [0, 0, 0], [0, 1.5, 0], 0.015, 3);
    k.bud(WOOD, 0, 0.05, 0, 0.12);
  },
  bike: k => {
    const c = '#ff8f6b';
    for (const x of [-0.42, 0.42]) wheel(k, x, 0.3, 0, 0.27);
    for (const [a, b] of [
      [[-0.42, 0.3], [-0.12, 0.66]], [[-0.12, 0.66], [0.3, 0.66]], [[0.3, 0.66], [0, 0.28]], [[0, 0.28], [-0.12, 0.66]], [[-0.42, 0.3], [0, 0.28]],
      [[0.42, 0.3], [0.28, 0.86]],
    ])
      k.rod(c, [...a, 0], [...b, 0], 0.035, 5);
    box(k, WOOD2, -0.14, 0.7, 0, 0.26, 0.07, 0.13, 0.03);
    k.rod(IRON, [0.28, 0.86, -0.2], [0.28, 0.86, 0.2], 0.028, 4);
    box(k, '#ffd9a0', 0.46, 0.62, 0, 0.26, 0.2, 0.3, 0.03);
    k.bud('#ff9dbd', 0.44, 0.86, 0.05, 0.1);
    k.bud('#ffffff', 0.5, 0.86, -0.07, 0.09);
  },
  // ───────── 日本
  chochin: k => {
    for (const x of [-0.55, 0.55]) k.cyl('#e8584a', x, 0, 0, 0.055, 0.055, 1.6, 6);
    k.box('#e8584a', 0, 1.55, 0, 1.5, 0.1, 0.12, 0.03);
    k.slab('#6f7fb8', 0, 1.66, 0, [[-0.85, 0], [0.85, 0], [0.7, 0.16], [-0.7, 0.16]], 0.4, 0.03);
    for (const x of [-0.3, 0.05, 0.4]) {
      const X = x - 0.05;
      k.lathe('#ff6f5a', X, 0.98, 0, [[0.09, 0], [0.18, 0.1], [0.2, 0.22], [0.18, 0.36], [0.09, 0.46]], 9, { c2: '#ffb08a' });
      k.cyl('#4a4460', X, 1.43, 0, 0.09, 0.09, 0.05, 7);
      k.rod('#4a4460', [X, 1.46, 0], [X, 1.56, 0], 0.015, 3);
    }
  },
  koi: k => {
    k.cyl(CREAM, 0, 0, 0, 0.06, 0.04, 2.7, 6);
    k.bud(P.gold, 0, 2.74, 0, 0.1);
    [['#4f86d8', 2.3, 1], ['#ff6f6a', 1.85, 0.85], ['#5cc8a4', 1.45, 0.7]].forEach(([c, y, s]) =>
      k.at(0.08, y, 0, t => {
        t.lathe(c, 0, 0, 0, [[0.15, 0], [0.17, 0.3], [0.13, 0.7], [0.06, 0.86], [0.17, 1.08]], 7, { rz: -1.45, c2: '#fff3dc' });
        for (const z of [-1, 1]) t.bud('#ffffff', 0.12, 0.02, z * 0.14, 0.06);
      }, 0.25, s),
    );
  },
  teaseat: k => {
    box(k, '#e8584a', -0.1, 0.26, 0.1, 1.4, 0.12, 0.7, 0.03);
    posts(k, WOOD2, [[-0.68, -0.14], [0.48, -0.14], [-0.68, 0.34], [0.48, 0.34]], 0.28);
    parasol(k, 1.62, 0.95, '#f0503f', '#ff7a62', 0.62, -0.25);
    k.cyl('#7fc26a', -0.4, 0.38, 0.1, 0.08, 0.1, 0.13, 7);
    box(k, CREAM, -0.02, 0.38, 0.1, 0.36, 0.04, 0.2, 0.01);
    ['#ff9dbd', '#ffffff', '#9ddc7a'].forEach((c, i) => k.bud(c, -0.12 + i * 0.1, 0.46, 0.1, 0.06));
  },
  // ───────── 韓國
  jars: k => {
    box(k, '#e2c7b8', 0, 0, 0, 1.4, 0.14, 0.9, 0.04, { c2: '#f6e4d6' });
    for (const [x, z, s] of [[-0.42, -0.12, 1], [0.08, -0.18, 1.15], [0.48, 0.02, 0.82], [-0.16, 0.24, 0.7]])
      k.at(x, 0.13, z, t => {
        t.lathe('#8a5a4a', 0, 0, 0, [[0.14, 0], [0.24, 0.16], [0.24, 0.3], [0.15, 0.42]], 9, { c2: '#c58a6c' });
        t.cone('#7a4c40', 0, 0.42, 0, 0.21, 0.1, 9);
        t.bud('#7a4c40', 0, 0.53, 0, 0.04);
      }, 0, s);
  },
  stonelamp: k => {
    const G = '#cbbccb', G2 = '#efe3ea';
    k.cyl(G, 0, 0, 0, 0.3, 0.26, 0.16, 8, { c2: G2 });
    k.cyl(G, 0, 0.14, 0, 0.11, 0.11, 0.6, 7, { c2: G2 });
    k.cyl(G, 0, 0.72, 0, 0.16, 0.28, 0.12, 8, { c2: G2 });
    k.box('#ffe9a8', 0, 0.84, 0, 0.3, 0.3, 0.3, 0.03);
    for (const x of [-0.16, 0.16]) for (const z of [-0.16, 0.16]) k.brick(G, x, 0.84, z, 0.07, 0.3, 0.07);
    k.frus(G, 0, 1.12, 0, 0.7, 0.7, 0.16, 0.16, 0.26, { c2: G2 });
    k.bud(G2, 0, 1.42, 0, 0.1);
  },
  hangukstall: k => stall(k, ['#b98aea', '#f7c9d6', '#ff8f6b', '#ffd257', '#ff6f6a']),
  // ───────── 東南亞
  boatstall: k => {
    k.slab('#b9713f', 0, 0.02, 0, [[-1.15, 0.5], [-0.85, 0.1], [0.85, 0.1], [1.15, 0.5], [0.95, 0.42], [-0.95, 0.42]], 0.7, 0.05, { c2: '#e9a866' });
    const F = [['#ffc23d', -0.55], ['#ff7f5a', -0.22], ['#7fd15a', 0.1], ['#ff8fbb', 0.42]];
    for (const [c, x] of F) {
      k.cyl('#ffd9a0', x, 0.4, 0, 0.13, 0.17, 0.12, 7);
      k.bud(c, x, 0.56, 0, 0.14);
    }
    k.at(0.72, 0.36, -0.05, t => parasol(t, 1.0, 0.62, '#2fb5a8'));
  },
  fruits: k => {
    k.lathe('#d99a5c', 0, 0, 0, [[0.3, 0], [0.44, 0.2], [0.46, 0.28], [0.38, 0.28]], 10, { c2: '#ffd9a0' });
    [
      ['#ffc23d', 0, 0.42, 0, 0.2], ['#ff7f5a', 0.22, 0.34, 0.12, 0.15], ['#7fd15a', -0.22, 0.34, 0.1, 0.16], ['#ff8fbb', 0.05, 0.34, 0.26, 0.13],
      ['#c77fe0', -0.05, 0.34, -0.24, 0.14],
    ].forEach(([c, x, y, z, r]) => k.ball(c, x, y, z, r, { q: 7 }));
    for (let i = 0; i < 4; i++) k.cone(LEAF, 0, 0.56, 0, 0.05, 0.24, 4, { rz: (i - 1.5) * 0.4 });
  },
  parasolset: k => {
    table(k, '#ffd9a0', '#2fb5a8');
    parasol(k, 1.55, 0.95, '#2fc4b0');
  },
  // ───────── 北美
  bus: k => {
    box(k, '#ffc02e', 0, 0.2, 0, 2.1, 0.72, 0.86, 0.12, { c2: '#ffd95e' });
    box(k, '#ffcf4a', 0.98, 0.2, 0, 0.5, 0.42, 0.78, 0.1);
    box(k, '#fff3dc', -0.05, 0.88, 0, 1.96, 0.08, 0.8, 0.03);
    for (let i = 0; i < 4; i++) k.brick('#a9def5', -0.78 + i * 0.44, 0.56, 0.44, 0.34, 0.26, 0.02, { c2: '#dff6ff' });
    k.brick('#4a4460', 0, 0.42, 0.435, 2.04, 0.05, 0.02);
    for (const x of [-0.62, 0.72])
      for (const z of [-0.4, 0.4]) {
        k.cyl('#4a4460', x, 0.1, z, 0.21, 0.21, 0.12, 9, { rx: 1.5708 });
      }
    k.bud('#fff3b0', 1.24, 0.42, 0.24, 0.08);
    k.bud('#fff3b0', 1.24, 0.42, -0.24, 0.08);
  },
  tent: k => {
    k.slab('#ff9d4d', 0, 0, 0, [[-0.85, 0], [0.85, 0], [0, 1.15]], 1.3, 0.03, { c2: '#ffcf7a' });
    k.slab('#a85a3c', 0, 0, 0.66, [[-0.34, 0], [0.34, 0], [0, 0.86]], 0.02, 0, { face: 1 });
    for (const s of [-1, 1])
      k.slab('#fff3dc', s * 0.3, 0, 0.7, [[-0.1, 0], [0.16 * s + 0.02, 0], [-s * 0.26, 0.8]], 0.02, 0);
    for (let i = 0; i < 3; i++) k.rod(WOOD2, [0.95 + Math.sin(i * 2.1) * 0.2, 0.05, 0.75 + Math.cos(i * 2.1) * 0.2], [0.95, 0.16, 0.75], 0.05, 4);
    k.cone('#ff8f3d', 0.95, 0.1, 0.75, 0.13, 0.36, 5, { c2: '#ffe07a' });
  },
  postbox: k => {
    k.cyl(WOOD, 0, 0, 0, 0.06, 0.06, 0.62, 5);
    k.box('#e8584a', 0, 0.6, 0, 0.36, 0.22, 0.58, 0.04);
    k.cyl('#e8584a', 0, 0.53, 0, 0.18, 0.18, 0.58, 10, { rx: 1.5708, c2: '#ff8f7a' });
    k.brick('#ffd257', 0.21, 0.78, 0.1, 0.03, 0.24, 0.06);
    k.bud('#ff9dbd', -0.12, 0.06, 0.16, 0.1);
    k.bud('#ffffff', 0.12, 0.06, 0.18, 0.09);
  },
  pumpkins: k => {
    for (const [x, z, r] of [[-0.24, 0, 0.3], [0.28, 0.08, 0.22], [0.02, 0.3, 0.17]]) {
      canopy(k, 0, r * 1.25, r * 1.5, 5, ['#f07a24', '#ff9a3d', '#ffbe62'], {
        per: 2,
        drop: 0,
        puff: 0.09,
        prof: [[0.6, 0], [1, 0.3], [0.96, 0.66], [0.5, 0.96]],
        x,
        z,
      });
      k.cyl('#6a9a4a', x, r * 1.3, z, 0.05, 0.03, 0.16, 5);
    }
  },
  // ───────── 拉美
  bunting: k => {
    for (const x of [-1, 1]) {
      k.cyl(WOOD, x, 0, 0, 0.06, 0.05, 1.75, 6);
      k.bud(P.gold, x, 1.78, 0, 0.09);
    }
    const c = ['#ff6f8f', '#ffc23d', '#46cdb8', '#ff9d4d', '#b98aea', '#7fd15a'], y = u => 1.66 - Math.sin(u * Math.PI) * 0.34;
    for (let i = 0; i < 6; i++) {
      const u = (i + 0.5) / 6, x = -1 + u * 2;
      k.rod('#8a7f8f', [-1 + (i / 6) * 2, y(i / 6), 0], [-1 + ((i + 1) / 6) * 2, y((i + 1) / 6), 0], 0.018, 3);
      k.brick(c[i], x, y(u) - 0.36, 0, 0.27, 0.34, 0.02);
      k.brick('#ffffff', x, y(u) - 0.24, 0.012, 0.1, 0.1, 0.02, { rz: 0.785 });
    }
  },
  claypots: k => {
    for (const [x, z, s, c] of [[-0.3, -0.06, 1, '#e87850'], [0.26, 0, 0.8, '#f0a04f'], [0, 0.32, 0.6, '#d9604f']])
      k.at(x, 0, z, t => {
        t.lathe(c, 0, 0, 0, [[0.16, 0], [0.32, 0.22], [0.3, 0.4], [0.15, 0.56], [0.2, 0.66]], 10, { c2: '#ffc08a' });
        t.cyl('#fff3dc', 0, 0.26, 0, 0.325, 0.322, 0.06, 10);
      }, 0, s);
    k.ball(LEAF, -0.3, 0.78, -0.06, 0.2, { q: 6, c2: LEAF2 });
    k.bud('#ff6f8f', -0.24, 0.9, 0.06, 0.1);
  },
  fruitcart: k => stall(k, ['#ffb52e', '#ff8f6b', '#ffe07a', '#7fd15a', '#ff6f8f']),
  cactuspot: k => {
    pot(k, '#e87850', 0, 0, 0.3, 0.34, '#ffb48a');
    k.ball('#4cc07a', 0, 0.56, 0, 0.27, { q: 9, sy: 1.15, c2: '#9be79a' });
    for (const s of [-1, 1]) k.ball('#4cc07a', s * 0.26, 0.66, 0.02, 0.13, { q: 6, sy: 1.3, c2: '#9be79a' });
    bloom(k, 0, 0.9, 0.08, 0.17, '#ff8fbb', P.gold, 1);
  },
  // ───────── 西歐
  vines: k => {
    posts(k, WOOD, [[-0.9, -0.3], [0.9, -0.3], [-0.9, 0.3], [0.9, 0.3]], 1.25);
    for (const z of [-0.3, 0, 0.3]) k.brick(WOOD, 0, 1.24, z, 2.1, 0.06, 0.06);
    for (let i = 0; i < 5; i++) k.ball(i % 2 ? LEAF : '#66c95c', -0.8 + i * 0.4, 1.36, (i % 2) * 0.16 - 0.08, 0.3, { q: 6, sy: 0.55, c2: LEAF2 });
    for (let i = 0; i < 4; i++) k.cone('#9a5fd0', -0.66 + i * 0.44, 0.82, 0.28 - (i % 2) * 0.3, 0.13, 0.36, 6, { rx: Math.PI, c2: '#c79bf0' });
  },
  phonebox: k => {
    const R = '#e8484a';
    k.box(R, 0, 0, 0, 0.62, 0.16, 0.62, 0.02);
    for (const x of [-0.26, 0.26]) for (const z of [-0.26, 0.26]) k.brick(R, x, 0.1, z, 0.1, 1.5, 0.1);
    k.brick('#a9def5', 0, 0.16, 0, 0.46, 1.36, 0.46, { c2: '#dff6ff' });
    for (const y of [0.5, 0.82, 1.14]) for (const r of [0, 1]) k.brick(R, 0, y, 0, r ? 0.03 + 0.46 : 0.46, 0.035, r ? 0.46 : 0.5);
    k.box(R, 0, 1.52, 0, 0.66, 0.2, 0.66, 0.03);
    k.brick(CREAM, 0, 1.56, 0.335, 0.46, 0.1, 0.02);
    k.dome(R, 0, 1.7, 0, 0.32, { sy: 0.4, q: 8 });
  },
  cafe: k => {
    table(k, CREAM, '#6a86d8');
    parasol(k, 1.55, 0.95, '#ff8fb4');
  },
  roses: k => {
    pot(k, '#fff3dc', 0, 0, 0.3, 0.36, '#ffd9e6');
    k.ball(LEAF, 0, 0.58, 0, 0.36, { q: 9, c2: LEAF2 });
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05;
      k.bud(i % 2 ? '#ff5f7f' : '#ff9dbd', Math.sin(a) * 0.3, 0.6 + (i % 3) * 0.12, Math.cos(a) * 0.3, 0.12);
    }
  },
  // ───────── 德語區
  barrels: k => {
    const b = (x, y, z, s, o) =>
      k.at(x, y, z, t => {
        t.lathe(WOOD, 0, 0, 0, [[0.24, 0], [0.32, 0.2], [0.32, 0.4], [0.24, 0.6]], 10, { c2: '#e9b27a' });
        for (const h of [0.12, 0.44]) t.cyl('#ffd257', 0, h, 0, 0.312, 0.312, 0.05, 10);
        t.cyl('#ffe2bd', 0, 0.58, 0, 0.235, 0.235, 0.03, 10);
      }, 0, s, ...(o || []));
    b(-0.4, 0, 0, 1);
    b(0.36, 0, 0.1, 1.05);
    for (const x of [-0.42, 0.34]) {
      k.cyl('#ffc23d', x, 0.64, 0.08, 0.09, 0.09, 0.17, 7);
      k.bud('#ffffff', x, 0.84, 0.08, 0.1);
    }
  },
  logs: k => {
    for (const [x, y] of [[-0.3, 0.14], [0, 0.14], [0.3, 0.14], [-0.15, 0.4], [0.15, 0.4], [0, 0.66]]) {
      k.cyl(WOOD2, x, y - 0.4, 0, 0.15, 0.15, 0.8, 7, { rx: 1.5708 });
      k.cyl('#ffe2bd', x, y - 0.01, 0.41, 0.11, 0.11, 0.02, 7, { rx: 1.5708 });
    }
    k.bud('#ff5f5a', 0.5, 0.12, 0.3, 0.12);
    k.cyl(CREAM, 0.5, 0, 0.3, 0.05, 0.04, 0.12, 5);
  },
  germanstall: k => stall(k, ['#e8584a', '#c98a55', '#ffd257', '#b9713f', '#ff8f6b']),
  // ───────── 北歐
  snowman: k => {
    const W = '#ffffff', W2 = '#d6e8ff';
    k.ball(W2, 0, 0.28, 0, 0.34, { q: 10, c2: W });
    k.ball(W2, 0, 0.76, 0, 0.25, { q: 9, c2: W });
    k.cone('#ff9a3d', 0, 0.7, 0.32, 0.05, 0.2, 5, { rx: 1.5708 });
    for (const x of [-0.08, 0.08]) k.bud('#4a4460', x, 0.84, 0.21, 0.035);
    k.cyl('#ff6f6a', 0, 0.52, 0, 0.2, 0.2, 0.09, 9);
    k.box('#ff6f6a', 0.13, 0.32, 0.27, 0.1, 0.24, 0.05, 0.02);
    k.cyl('#4f86d8', 0, 0.94, 0, 0.2, 0.17, 0.16, 9);
    k.bud(W, 0, 1.16, 0, 0.08);
    for (const s of [-1, 1]) k.rod(WOOD2, [s * 0.22, 0.62, 0], [s * 0.52, 0.82, 0.05], 0.025, 4);
  },
  sled: k => {
    for (const s of [-1, 1]) {
      box(k, '#e8584a', 0, 0.02, s * 0.28, 1.4, 0.07, 0.07, 0.02);
      k.rod('#e8584a', [0.68, 0.05, s * 0.28], [0.9, 0.34, s * 0.28], 0.04, 4);
      for (const x of [-0.4, 0.35]) k.brick(WOOD, x, 0.06, s * 0.28, 0.07, 0.2, 0.07);
    }
    for (let i = 0; i < 3; i++) k.brick(WOOD, 0, 0.25, -0.22 + i * 0.22, 1.3, 0.06, 0.18);
    box(k, '#5aa9e6', -0.25, 0.31, 0, 0.42, 0.34, 0.42, 0.04);
    k.brick('#ffffff', -0.25, 0.31, 0, 0.08, 0.355, 0.44);
    box(k, '#ffd257', 0.25, 0.31, 0.02, 0.34, 0.26, 0.34, 0.04);
    k.brick('#ff6f6a', 0.25, 0.31, 0.02, 0.07, 0.275, 0.36);
  },
  redbox: k => {
    k.cyl(CREAM, 0, 0, 0, 0.06, 0.06, 0.62, 5);
    k.box('#e8584a', 0, 0.6, 0, 0.5, 0.36, 0.42, 0.03);
    k.slab('#ffffff', 0, 0.94, 0, [[-0.36, 0], [0.36, 0], [0, 0.28]], 0.54, 0.03, { c2: '#eaf4ff' });
    k.brick('#ffffff', 0, 0.74, 0.215, 0.26, 0.06, 0.02);
    k.box('#ffffff', 0, 0, 0, 0.5, 0.09, 0.5, 0.03);
  },
  // ───────── 中東歐
  eggs: k => {
    for (const [x, z, s, c, d] of [[-0.3, 0, 1, '#ff8fbb', '#ffffff'], [0.28, 0.04, 0.85, '#8f7fe0', '#ffd257'], [0.02, 0.3, 0.65, '#ffb52e', '#ff6f6a']])
      k.at(x, 0, z, t => {
        t.lathe(c, 0, 0, 0, [[0.1, 0], [0.26, 0.16], [0.28, 0.32], [0.18, 0.56], [0, 0.66]], 10, { c2: '#fff0f6' });
        t.cyl(d, 0, 0.26, 0, 0.284, 0.282, 0.06, 10);
        for (let i = 0; i < 5; i++) t.bud(d, Math.sin(i * 1.26) * 0.23, 0.44, Math.cos(i * 1.26) * 0.23, 0.045);
      }, 0, s);
  },
  fountainette: k => {
    k.lathe('#d9b48f', 0, 0, 0, [[0.8, 0], [0.84, 0.24], [0.74, 0.3], [0.7, 0.16]], 14, { c2: '#ffe9cb' });
    k.cyl('#7fdcf0', 0, 0.12, 0, 0.72, 0.72, 0.05, 14);
    k.cyl('#ffe9cb', 0, 0.1, 0, 0.12, 0.09, 0.6, 7);
    k.lathe('#e0bd98', 0, 0.66, 0, [[0.08, 0], [0.38, 0.14], [0.32, 0.15]], 10, { c2: '#fff3dc' });
    k.lathe('#dff8ff', 0, 0.74, 0, [[0.1, 0], [0.06, 0.24], [0.12, 0.36], [0, 0.42]], 6);
  },
  marketstall: k => stall(k, ['#9a6fd8', '#e87850', '#ffd257', '#ff8fbb', '#8fe0bd']),
  // ───────── 地中海
  olivejar: k => {
    for (const [x, z, s] of [[-0.22, 0, 1], [0.34, 0.12, 0.72]])
      k.at(x, 0, z, t => {
        t.lathe('#e8a06c', 0, 0, 0, [[0.13, 0], [0.32, 0.34], [0.33, 0.56], [0.17, 0.8], [0.22, 0.9]], 10, { c2: '#ffd2a4' });
        for (const a of [-1, 1]) t.rod('#e8a06c', [a * 0.2, 0.8, 0], [a * 0.36, 0.58, 0], 0.035, 4);
      }, 0, s);
    for (let i = 0; i < 4; i++)
      k.ball('#8fae5a', -0.22 + Math.sin(i * 1.6) * 0.16, 1.02 + (i % 2) * 0.1, Math.cos(i * 1.6) * 0.16, 0.15, { q: 6, c2: '#c6dc8a' });
  },
  lemontree: k => {
    pot(k, '#3f86d8', 0, 0, 0.31, 0.38, '#a9d2ff');
    k.cyl(WOOD2, 0, 0.34, 0, 0.06, 0.05, 0.5, 5);
    canopy(k, 0.72, 0.52, 0.72, 5, ['#3fae58', '#66c95c', '#a5e87a'], { per: 3, drop: 0.08 });
    for (const [a, y] of [[0.2, 0.86], [1.3, 1.04], [-1.1, 1.0], [-0.3, 1.16], [2.6, 0.95]])
      k.bud('#ffd83d', Math.sin(a) * 0.5, y, Math.cos(a) * 0.5, 0.1, { sy: 1.25 });
  },
  bluetable: k => {
    table(k, '#ffffff', '#4f9be6');
    parasol(k, 1.55, 0.95, '#3f8fe0', '#ffffff');
  },
};

/** 各島的小物：[細高, 大件（市集）, 矮件]。同一處市集只用一種大件 */
const THEME = {
  home: ['skylantern lamp', 'boba', 'planter bench topiary bike'],
  japan: ['chochin koi lamp', 'teaseat', 'planter topiary bench crates roses'],
  korea: ['stonelamp lamp', 'hangukstall', 'jars planter topiary bench roses'],
  seasia: ['lamp', 'boatstall parasolset', 'fruits planter topiary bench crates'],
  namerica: ['lamp sign', 'tent bus', 'pumpkins postbox planter bench topiary logs'],
  latam: ['lamp', 'fruitcart bunting', 'claypots cactuspot fruits bench'],
  weurope: ['lamp phonebox', 'vines cafe', 'roses planter bench topiary crates'],
  german: ['lamp sign', 'germanstall', 'barrels planter logs bench topiary roses'],
  nordic: ['lamp', 'sled', 'snowman redbox logs crates'],
  ceurope: ['lamp', 'marketstall fountainette', 'eggs planter bench topiary barrels'],
  med: ['lamp', 'bluetable', 'olivejar lemontree crates bench roses'],
};
for (const k in THEME) THEME[k] = THEME[k].map(s => s.split(' '));

export const PROPS = KIND;
const none = new THREE.BufferGeometry();
none.setAttribute('position', new THREE.Float32BufferAttribute([], 3));
none.userData.none = true;
none.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1);
export const NOTHING = none; // 遠景用的空幾何

const VIEW = 24,
  SAME = 3; // 同一個畫面（半徑約 24 單位）裡，同一款最多 3 件
/** 決定一座島每件小物放什麼：挑附近最少見的那款，都滿了就不放。回傳 [[款式, x, z, 朝向, 層], …] */
export function furnish(R) {
  const list = R.props || [], out = [];
  let big = 0;
  for (let i = 0; i < list.length; i += 4) {
    const [x, z, a, kind] = list.slice(i, i + 4), size = Math.floor(kind / 10), all = THEME[R.k][size];
    let name;
    if (size === 1) name = all[Math.floor(big++ / 3) % all.length];
    else {
      const near = s => out.filter(o => o[0] === s && Math.hypot(o[1] - x, o[2] - z) < VIEW).length;
      name = [...all].sort((p, q) => near(p) - near(q))[0]; // 一樣少的時候照清單順序
      if (near(name) >= SAME) continue;
    }
    out.push([name, x, z, a, kind % 10]);
  }
  return out;
}

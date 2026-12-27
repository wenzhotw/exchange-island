// 迎賓佈置：選到某所學校時，才出現在它周圍的派對小群組，離開就收起。擺在哪裡由 app 決定，這裡只管長相。
// welcomeSets(島代號) 回傳 [{ name, geometry, material, r, half, h, w }, …]，第一次用到才蓋，之後共用同一份。
//   r 最外緣的半徑、half [半寬, 半深]、h 高度；正面朝 +z，原點在地面中心，轉到面向鏡頭即可
//   w 適合放哪裡：'side' 比較高，放主角左右；'front' 矮，放前景兩側；'any' 都可以
// 順序就是優先順序：只放得下 3 組時取前 3 個，高矮都會有。每組 700 面以內，整套 4,000 面以內。
import * as THREE from 'three';
import { Kit, TAU } from './kit.js';
import { P } from './parts.js';
import { bloom } from './nature.js';
import { toy } from '../world/materials.js';

const WOOD = '#d99a5f', WOOD2 = '#b56f42', CREAM = '#fff3dc', MILK = '#fffaf0', LEAF = '#3fae58', LEAF2 = '#9be670', GOLD = P.gold;

// ───────── 小零件
/** 同色調亮一點，做往上的漸層；直接漸到白會把顏色洗掉 */
const soft = (c, t = 0.4) => '#' + new THREE.Color(c).lerp(new THREE.Color('#ffffff'), t).getHexString();
/** 一朵花；s＝大小（1 約 0.44 寬），花心顏色 ctr */
const flower = (k, x, y, z, s, c, ctr = GOLD, tilt = 0.75, turn = 0) => k.at(x, y, z, q => bloom(q, 0, 0, 0, 0.22, c, ctr, tilt, turn), 0, s);
/** 胖蝴蝶結：兩個圓鼓鼓的耳朵、中間的結、兩條垂帶 */
const bow = (k, x, y, z, s, c) =>
  k.at(x, y, z, q => {
    for (const d of [-1, 1]) {
      q.ball(c, d * 0.21, 0.02, 0, 0.2, { sx: 1.1, sy: 0.92, sz: 0.55, rz: d * 0.4, q: 7, c2: soft(c) });
      q.slab(
        c, d * 0.13, -0.24, -0.02, [[-0.08, 0.2], [0.08, 0.2], [0.13 * (1 + d * 0.4), -0.16], [0, -0.08], [-0.13 * (1 - d * 0.4), -0.16]], 0.05, 0,
        { rz: d * 0.2, back: false },
      );
    }
    q.bud(soft(c, 0.2), 0, 0.01, 0.06, 0.11);
  }, 0, s);
/** 胖胖的葉叢 */
const bushy = (k, x, y, z, r, o = {}) => k.ball(LEAF, x, y, z, r, { q: 9, c2: LEAF2, ...o });
/** 圓潤的花盆：腰身鼓起，盆口一圈厚邊 */
const pot = (k, x, z, r, h, c, rim = soft(c, 0.6)) => {
  k.lathe(c, x, 0, z, [[r * 0.62, 0], [r * 0.95, h * 0.45], [r * 0.9, h * 0.86]], 9, { c2: soft(c, 0.3) });
  k.cyl(rim, x, h * 0.82, z, r * 1.08, r * 1.08, h * 0.2, 9);
};
/** 柱子：兩色相間，頂上一顆圓球 */
const pole = (k, x, z, h, a, r = 0.075) => {
  for (let i = 0; i < 5; i++) k.rod(i % 2 ? MILK : a, [x, (i * h) / 5, z], [x, ((i + 1) * h) / 5, z], r, 6);
  k.ball(GOLD, x, h + 0.07, z, 0.13, { q: 7 });
};
/** 氣球：水滴形、底下一個小結、一條線接到 to */
const balloon = (k, x, y, z, r, c, to) => {
  k.ball(c, x, y, z, r, { sy: 1.18, q: r > 0.375 ? 10 : 9, c2: soft(c, 0.05) });
  k.bud('#ffffff', x - r * 0.34, y + r * 0.5, z + r * 0.8, r * 0.13, { sz: 0.4 });
  k.cone(c, x, y - r * 1.32, z, r * 0.2, r * 0.22, 5);
  if (to) k.rod(CREAM, [x, y - r * 1.25, z], to, 0.014, 3);
};
/** 條紋雨棚：一條一條往前斜，下緣是圓弧 */
const awn = (k, y, w, d, cs, n = 5) => {
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (w * (i + 0.5)) / n, c = cs[i % cs.length];
    k.brick(c, x, y, 0, w / n, 0.09, d * 1.06, { rx: 0.26 });
    k.arch(c, x, y - d * 0.13 + 0.07, d / 2 + 0.03, w / n, 0.2, 0.05, 0, 3, { rz: Math.PI, face: 1 });
  }
};
const wheel = (k, x, y, z, r, c) => {
  k.tor(c, x, y, z, r, 0.06, { q: 3, seg: 12 });
  for (let i = 0; i < 2; i++) k.brick(CREAM, x, y - r, z, 0.05, r * 2, 0.04, { rz: i * 1.57, face: 1 });
  k.bud(GOLD, x, y, z + 0.04, 0.08);
};
/** 兩點之間垂下來的繩子上第 t 處（0 到 1） */
const sag = (w, h, dip, t) => [(t - 0.5) * w, h - Math.sin(t * Math.PI) * dip, 0];
const rope = (k, w, h, dip, c = CREAM) => {
  for (let i = 0; i < 6; i++) k.rod(c, sag(w, h, dip, i / 6), sag(w, h, dip, (i + 1) / 6), 0.022, 3);
};

// ───────── 各島都有的幾種，配色由主題 t 決定
/** 花圃：寬口的矮花缽、鼓鼓的葉叢、高低兩排花，前面打一個蝴蝶結 */
const bed = t => k => {
  k.lathe(t.a, 0, 0, 0, [[0.62, 0], [0.88, 0.12], [0.96, 0.34]], 14, { sz: 0.72, c2: soft(t.a, 0.25) });
  k.lathe(t.a2, 0, 0.3, 0, [[0.94, 0], [1.04, 0.05], [1.02, 0.15], [0.9, 0.17]], 14, { sz: 0.72 });
  bushy(k, 0, 0.42, 0, 0.9, { sy: 0.36, sz: 0.62, q: 9 });
  const [p, q, s] = t.flowers;
  for (const [x, y, z, r, c] of [
    [-0.5, 0.88, -0.1, 1.45, p], [0.04, 1.06, -0.16, 1.65, q], [0.56, 0.86, -0.08, 1.45, s], [-0.76, 0.64, 0.26, 1.1, q], [0.78, 0.64, 0.24, 1.1, p],
  ])
    flower(k, x, y, z, r, c, c === GOLD ? '#ff9d4d' : GOLD);
  flower(k, -0.32, 0.68, 0.44, 1.1, s);
  flower(k, 0.36, 0.68, 0.44, 1.1, q);
  bow(k, 0, 0.34, 0.76, 1.1, t.b);
};
/** 旗串：兩根彩柱之間掛一串三角旗，柱腳各一盆花 */
const flags = t => k => {
  const W = 2.7;
  for (const s of [-1, 1]) {
    pole(k, (s * W) / 2, 0, 1.95, t.a);
    bushy(k, (s * W) / 2 - s * 0.26, 0.16, 0.18, 0.26, { q: 6 });
    flower(k, (s * W) / 2 - s * 0.3, 0.36, 0.32, 0.95, t.flowers[s > 0 ? 0 : 1]);
  }
  rope(k, W, 1.95, 0.42);
  for (let i = 0; i < 7; i++) {
    const [x, y] = sag(W, 1.93, 0.42, (i + 0.8) / 7.6), c = t.flags[i % t.flags.length];
    t.square
      ? k.box(c, x, y - 0.42, 0, 0.29, 0.42, 0.045, 0.02)
      : k.slab(c, x, y, 0, [[-0.19, 0], [0.19, 0], [0, -0.5]], 0.05, 0);
  }
};
/** 攤車：兩個大輪子、圓角車身、條紋棚，檯面上的貨物由各島決定 */
const cart = t => k => {
  k.box(t.a, 0, 0.36, 0, 1.75, 0.62, 0.86, 0.16, { c2: t.a2 });
  k.box(CREAM, 0, 0.94, 0.02, 1.9, 0.1, 1.0, 0.05);
  for (const s of [-1, 1]) {
    wheel(k, s * 0.56, 0.34, 0.5, 0.31, WOOD2);
    k.rod(MILK, [s * 0.82, 1.0, 0.36], [s * 0.82, 1.78, 0.36], 0.045, 5);
    k.rod(MILK, [s * 0.82, 1.0, -0.36], [s * 0.82, 2.0, -0.36], 0.045, 5);
  }
  awn(k, 1.84, 2.0, 1.04, [t.roof || t.a, MILK]);
  t.goods(k, 1.04);
  for (const [x, c] of [[-0.3, 0], [0.3, 2], [0, 1]])
    flower(k, x, 0.72 - Math.abs(x) * 0.12, 0.45, 0.8, t.flowers[c], GOLD, 0);
};
/** 盆栽三盆：圓球樹、一叢大花、矮花球 */
const pots = t => k => {
  pot(k, -0.82, 0, 0.32, 0.44, t.pots[0]);
  k.rod(WOOD2, [-0.82, 0.4, 0], [-0.82, 0.86, 0], 0.05, 5);
  bushy(k, -0.82, 1.12, 0, 0.4);
  for (const [a, y] of [[0.5, 1.2], [-0.5, 1.02], [0.1, 1.36]])
    flower(k, -0.82 + Math.sin(a) * 0.38, y, Math.cos(a) * 0.38, 0.6, t.flowers[0], GOLD, 0.2, a);
  pot(k, 0, 0.12, 0.38, 0.46, t.pots[1]);
  bushy(k, 0, 0.52, 0.12, 0.36, { sy: 0.7, q: 7 });
  for (const [x, y, z, c] of [[-0.26, 0.84, 0.1, 1], [0.26, 0.8, 0.12, 2], [0, 1.06, 0.02, 0], [0.02, 0.68, 0.42, 1]])
    flower(k, x, y, z, 1.15, t.flowers[c]);
  pot(k, 0.82, 0, 0.32, 0.38, t.pots[2]);
  bushy(k, 0.82, 0.52, 0, 0.36, { sy: 0.85, q: 7 });
  for (const [a, y] of [[0, 0.72], [0.8, 0.54], [-0.8, 0.54]])
    flower(k, 0.82 + Math.sin(a) * 0.34, y, 0.05 + Math.cos(a) * 0.3, 0.72, t.flowers[2], GOLD, 0.4, a);
};
/** 氣球束：彩柱上綁一把氣球和蝴蝶結，柱腳一圈花 */
const balloons = t => k => {
  for (let i = 0; i < 3; i++) k.rod(i % 2 ? MILK : t.a, [0, i * 0.5, 0], [0, (i + 1) * 0.5, 0], 0.07, 6);
  const top = [0, 1.5, 0];
  t.balloons.forEach((c, i) => {
    const [x, y, z, r] = [[-0.42, 2.34, 0.04, 0.37], [0.44, 2.4, 0, 0.38], [0.02, 2.92, -0.08, 0.41], [0.02, 2.2, 0.34, 0.32]][i];
    balloon(k, x, y, z, r, c, top);
  });
  bow(k, 0, 1.36, 0.1, 1, t.b);
  bushy(k, 0, 0.1, 0.02, 0.5, { sy: 0.5, q: 6 });
  for (const [x, c] of [[-0.24, 0], [0.24, 1]])
    flower(k, x, 0.34, 0.36, 1.15, t.flowers[c], GOLD, 0.55, x);
};
/** 禮物堆：三個圓角禮盒，緞帶、蝴蝶結，旁邊一朵花 */
const gifts = t => k => {
  const gift = (x, y, z, w, h, c, rb, ry, s) =>
    k.at(x, y, z, q => {
      q.box(c, 0, 0, 0, w, h * 0.78, w, 0.07);
      q.box(c, 0, h * 0.72, 0, w * 1.1, h * 0.28, w * 1.1, 0.06, { c2: soft(c, t.lid) });
      q.brick(rb, 0, 0, 0, w * 0.2, h * 1.02, w * 1.12);
      q.brick(rb, 0, 0, 0, w * 1.12, h * 1.02, w * 0.2);
      s ? bow(q, 0, h * 1.14, 0.02, s, rb) : flower(q, 0, h * 1.06, 0.02, 0.9, rb, GOLD, 1.2);
    }, ry);
  gift(-0.42, 0, 0, 0.82, 0.72, t.a, t.a2, 0.2, 1.05);
  gift(0.46, 0, 0.12, 0.62, 0.52, t.b, t.tie || t.a, -0.25, 0.85);
  gift(0.02, 0, 0.62, 0.42, 0.36, GOLD, t.flowers[1], 0.1, 0);
  flower(k, -0.86, 0.24, 0.52, 1, t.flowers[1]);
  flower(k, 0.86, 0.22, 0.6, 0.9, t.flowers[0]);
};

// ───────── 各島專屬
/** 日本：野點傘下的紅毯長椅，旁邊一支糰子和茶碗 */
const teaParty = k => {
  k.cyl(WOOD2, 0.55, 0, -0.3, 0.05, 0.05, 2.0, 6);
  k.lathe('#f2604f', 0.55, 1.62, -0.3, [[1.02, 0], [0.98, 0.09], [0.5, 0.38], [0, 0.5]], 14, { c2: '#ff9c86' });
  k.lathe(MILK, 0.55, 1.6, -0.3, [[1.05, 0], [1.0, 0.07]], 14);
  k.bud(GOLD, 0.55, 2.16, -0.3, 0.1);
  k.box('#f2604f', -0.2, 0.3, 0.05, 1.7, 0.16, 0.7, 0.06, { c2: '#ff8f7c' });
  for (const x of [-0.85, 0.45]) k.box(WOOD2, x, 0, 0.05, 0.14, 0.32, 0.56, 0.03);
  k.lathe('#46b39a', -0.02, 0.46, 0.14, [[0.08, 0], [0.16, 0.08], [0.17, 0.2]], 9, { c2: '#9be3cf' });
  k.box(MILK, -0.62, 0.46, 0.12, 0.44, 0.05, 0.34, 0.02);
  for (let i = 0; i < 3; i++) k.ball(['#ffa9cb', MILK, '#a6dd7c'][i], -0.76 + i * 0.15, 0.6, 0.14, 0.1, { q: 8 });
  k.rod(WOOD, [-0.9, 0.6, 0.14], [-0.28, 0.6, 0.14], 0.015, 3);
};
/** 日本：一排圓燈籠掛在兩根朱紅柱子之間 */
const lanterns = k => {
  for (const x of [-1.15, 1.15]) {
    k.cyl('#5b6a8f', x, 0, 0, 0.17, 0.14, 0.18, 7);
    k.cyl('#f2604f', x, 0.1, 0, 0.08, 0.07, 1.8, 7, { c2: '#ff8a72' });
  }
  k.box('#f2604f', 0, 1.82, 0, 2.75, 0.13, 0.16, 0.05);
  k.box('#5b6a8f', 0, 1.94, 0, 2.95, 0.1, 0.3, 0.04);
  [['#ff7f9f', -0.72], ['#fff0d0', 0], ['#ff7f9f', 0.72]].forEach(([c, x]) => {
    k.ball(c, x, 1.38, 0, 0.33, { sy: 1.05, q: 9, c2: soft(c, 0.3) });
    for (const y of [1.02, 1.68]) k.cyl('#5b4a55', x, y, 0, 0.13, 0.13, 0.08, 6);
    k.rod(GOLD, [x, 1.02, 0], [x, 0.8, 0], 0.035, 4);
    flower(k, x, 1.38, 0.33, 0.6, c === '#fff0d0' ? '#ff8fb4' : '#fff3dc', GOLD, 0);
  });
};
/** 西歐：爬滿玫瑰的拱門 */
const roseArch = k => {
  const R = 0.92, H = 1.15;
  for (const s of [-1, 1]) k.rod(MILK, [s * R, 0, 0], [s * R, H, 0], 0.07, 5);
  k.tor(MILK, 0, H, 0, R, 0.07, { q: 4, seg: 14 }, Math.PI);
  for (let i = 0; i < 9; i++) {
    const a = (i / 8) * Math.PI, x = Math.cos(a) * R, y = H + Math.sin(a) * R;
    if (i % 2) k.ball(LEAF, x, y, 0, 0.27, { q: 6, c2: LEAF2 });
    if (i !== 4) flower(k, x, y + 0.02, i % 2 ? 0.26 : 0.12, i % 2 ? 0.85 : 1.1, ['#ff7fa6', '#fff0f4', '#f25f86'][i % 3], GOLD, 0.15);
  }
  for (const s of [-1, 1]) {
    bushy(k, s * R, 0.2, 0.04, 0.32, { q: 5 });
    flower(k, s * R, 0.44, 0.28, 1.05, s > 0 ? '#ff7fa6' : '#fff0f4');
  }
  bow(k, 0, H + R, 0.16, 1.15, '#a98bf0');
};
/** 西歐：野餐圓桌，三層點心架與茶壺 */
const teaTable = k => {
  k.cyl(MILK, 0, 0, 0, 0.3, 0.12, 0.12, 9);
  k.cyl(MILK, 0, 0.1, 0, 0.07, 0.07, 0.6, 6);
  k.lathe('#ffb3cd', 0, 0.36, 0, [[0.84, 0], [0.76, 0.32], [0, 0.34]], 16, { c2: '#fff0f4' });
  for (let i = 0; i < 3; i++) k.cyl(MILK, 0.05, 0.74 + i * 0.26, -0.1, 0.36 - i * 0.09, 0.36 - i * 0.09, 0.05, 11);
  k.rod(GOLD, [0.05, 0.7, -0.1], [0.05, 1.56, -0.1], 0.025, 4);
  k.bud(GOLD, 0.05, 1.6, -0.1, 0.08);
  [
    [0.24, 0.84, 0.12, '#ff8fb4'], [-0.16, 0.84, 0.1, '#e9b26a'], [0.1, 0.84, 0.18, '#a98bf0'], [0.18, 1.1, 0.06, '#e9b26a'], [-0.06, 1.1, 0.08, '#ff8fb4'],
    [0.05, 1.36, 0.02, '#f2604f'],
  ].forEach(([x, y, z, c]) => k.bud(c, x, y, z, 0.095));
  k.ball('#8fb4f5', -0.46, 0.86, 0.26, 0.17, { q: 8, c2: MILK });
  k.rod('#8fb4f5', [-0.6, 0.84, 0.3], [-0.76, 0.96, 0.34], 0.04, 5, 0.025);
  k.bud(GOLD, -0.46, 1.04, 0.26, 0.045);
  for (const s of [-1, 1]) {
    k.cyl(MILK, s * 1.1, 0, 0.18, 0.2, 0.24, 0.42, 9);
    k.ball(s > 0 ? '#b79af2' : '#ff8fb4', s * 1.1, 0.45, 0.18, 0.28, { q: 8, sy: 0.4 });
  }
};
/** 韓國：青紗燈籠，上紅下藍，掛在彎彎的架子上 */
const silkLamps = k => {
  for (const s of [-1, 1]) {
    const x = s * 0.62;
    k.cyl('#8a7bc8', x, 0, 0, 0.22, 0.16, 0.16, 8);
    k.rod(WOOD2, [x, 0.1, 0], [x, 2.0, 0], 0.055, 6);
    k.rod(WOOD2, [x, 2.0, 0], [x + s * 0.5, 2.1, 0.1], 0.045, 5);
    k.ball(GOLD, x, 2.05, 0, 0.1, { q: 6 });
    const X = x + s * 0.46;
    k.cyl('#4f8be0', X, 1.2, 0.1, 0.24, 0.29, 0.32, 9);
    k.cyl('#f0605a', X, 1.52, 0.1, 0.29, 0.24, 0.32, 9);
    k.cyl(GOLD, X, 1.84, 0.1, 0.15, 0.12, 0.07, 7);
    k.rod(GOLD, [X, 1.2, 0.1], [X, 0.9, 0.1], 0.045, 5);
    flower(k, X, 1.52, 0.4, 0.62, MILK, GOLD, 0);
  }
  bushy(k, 0, 0.14, 0.05, 0.5, { sy: 0.55, q: 8 });
  for (const [x, c] of [[-0.3, '#f7a6c8'], [0.3, '#c9b0ff'], [0, '#fff0f4']])
    flower(k, x, 0.38, 0.3 - Math.abs(x) * 0.3, 0.95, c);
};
/** 韓國：大小醬缸，蓋子上插花 */
const jars = k => {
  k.cyl('#e9d2b4', 0, 0, 0, 1.2, 1.14, 0.12, 16);
  for (const [x, z, r, c] of [[-0.5, -0.1, 0.44, '#c56f4a'], [0.42, -0.2, 0.36, '#b5623f'], [0.02, 0.46, 0.28, '#d58a5c']]) {
    k.lathe(c, x, 0.1, z, [[r * 0.62, 0], [r, r * 0.95], [r * 0.95, r * 1.35], [r * 0.7, r * 1.75]], 11, { c2: soft(c, 0.35) });
    k.lathe(c, x, 0.1 + r * 1.72, z, [[r * 0.86, 0], [r * 0.7, r * 0.22], [0, r * 0.34]], 10, { c2: soft(c, 0.45) });
    k.bud(c, x, 0.1 + r * 2.12, z, r * 0.2);
  }
  bow(k, -0.5, 0.86, 0.34, 0.95, '#a98bf0');
  for (const [x, z, c] of [[0.72, 0.5, '#f7a6c8'], [-0.72, 0.62, '#fff0f4'], [0.48, 0.74, '#c9b0ff'], [-0.42, 0.82, '#f7a6c8']])
    flower(k, x, 0.3, z, 0.95, c);
};
/** 東南亞：三把流蘇花傘，高低錯開 */
const parasols = k => {
  for (const [x, z, h, r, c, d] of [
    [-0.62, 0, 1.75, 0.62, '#ff8f5a', '#ffd257'],
    [0.62, -0.05, 2.0, 0.66, '#25bfa8', '#ffe08a'],
    [0, 0.35, 1.25, 0.52, '#ff7fa6', '#fff0d2'],
  ]) {
    k.rod(GOLD, [x, 0, z], [x, h + 0.3, z], 0.035, 5);
    k.lathe(c, x, h, z, [[r, 0], [r * 0.62, r * 0.32], [0, r * 0.5]], 11, { c2: soft(c, 0.3) });
    k.lathe(d, x, h - 0.12, z, [[r * 1.0, 0], [r * 1.02, 0.14]], 11);
    k.lathe(d, x, h + r * 0.42, z, [[r * 0.42, 0], [0, r * 0.3]], 9);
    k.bud(GOLD, x, h + r * 0.78, z, 0.09);
  }
  bushy(k, 0, 0.1, 0.05, 0.85, { sy: 0.38, sz: 0.6 });
  for (const [x, z, c] of [[-0.6, 0.34, '#ffd257'], [0.6, 0.34, '#ff7fa6'], [0, 0.52, '#fffaf0'], [-0.3, 0.46, '#ff8f5a']])
    flower(k, x, 0.38, z, 0.95, c, c === '#ffd257' ? '#ff9d4d' : GOLD);
};
/** 東南亞：大竹籃裡的鳳梨、椰子、芒果、火龍果 */
const fruit = k => {
  k.lathe('#d99a5f', 0, 0, 0, [[0.62, 0], [0.92, 0.32], [0.98, 0.42]], 13, { c2: '#f7cf8e' });
  k.tor('#f0b873', 0, 0.42, 0, 0.96, 0.07, { rx: Math.PI / 2, q: 4, seg: 13 });
  k.ball('#ffb43a', -0.3, 0.86, -0.1, 0.32, { sy: 1.4, q: 8, c2: '#ffdb70' });
  for (let i = 0; i < 6; i++) k.at(-0.3, 1.24, -0.1, q => q.cone('#2f9d57', 0, 0, 0.09, 0.1, 0.44, 4, { rx: 0.5, c2: LEAF2 }), i * 1.047);
  k.ball('#9a6a48', 0.4, 0.72, -0.16, 0.36, { q: 8, c2: '#c99068' });
  k.cyl(MILK, 0.4, 0.98, -0.16, 0.24, 0.24, 0.06, 9);
  for (const [x, z, c, c2] of [
    [0.1, 0.46, '#ff9a3c', '#ffd257'], [-0.5, 0.42, '#f2508a', '#ff9cc0'], [0.6, 0.36, '#f2508a', '#ff9cc0'], [-0.14, 0.62, '#7ccf5a', '#c8f08a'],
  ])
    k.ball(c, x, 0.58, z, 0.23, { sy: 1.1, q: 6, c2 });
  bow(k, 0, 0.26, 0.98, 1, '#25bfa8');
  flower(k, 0.86, 0.62, 0.26, 1, '#fffaf0');
  flower(k, -0.88, 0.6, 0.16, 1, '#ff7fa6');
};
/** 一顆南瓜：六瓣，矮胖 */
const pumpkin = (k, x, y, z, r, c) => {
  for (let i = 0; i < 6; i++) k.at(x, y + r * 0.72, z, q => q.ball(c, 0, 0, r * 0.42, r * 0.62, { sx: 0.8, sy: 1.15, q: 5, c2: soft(c, 0.3) }), i * 1.047);
  k.rod('#5c9a4a', [x, y + r * 1.3, z], [x + r * 0.16, y + r * 1.78, z], r * 0.13, 5, r * 0.09);
};
/** 北美：南瓜堆與楓葉色的花 */
const pumpkins = k => {
  k.cyl('#f3cf8c', 0, 0, 0, 1.2, 1.1, 0.12, 12, { c2: '#ffe6b0' });
  pumpkin(k, -0.42, 0.08, -0.06, 0.52, '#ff8a2f');
  pumpkin(k, 0.52, 0.08, 0.06, 0.4, '#ffa63d');
  bow(k, -0.42, 0.52, 0.52, 0.95, '#4f9bd8');
  for (const [x, z, c] of [[0.08, 0.72, '#ff6f4d'], [0.9, 0.5, '#ffd257'], [-0.88, 0.62, '#ffd257'], [0.46, 0.7, '#fffaf0'], [-0.36, 0.86, '#ff6f4d']])
    flower(k, x, 0.32, z, 1, c, c === '#ffd257' ? '#ff9d4d' : GOLD);
};
/** 北美：小帳篷、營火與烤棉花糖 */
const camp = k => {
  for (const s of [-1, 1])
    k.slab(
      s > 0 ? '#ffd38a' : '#ffb45e', -0.35 + s * 0.4, 0.62, -0.25, [[-0.62, -0.72], [-0.62, 0.72], [0.62, 0.72], [0.62, -0.72]], 0.07, 0,
      { ry: Math.PI / 2, rx: 0, rz: s * 0.56 },
    );
  k.slab('#fff3dc', -0.35, 0.02, 0.2, [[-0.78, 0], [0.78, 0], [0, 1.22]], 0.05, 0, { back: false });
  k.slab('#8a5a48', -0.35, 0.02, 0.26, [[-0.34, 0], [0.34, 0], [0, 0.8]], 0.04, 0, { face: 1 });
  bow(k, -0.35, 1.2, 0.32, 0.8, '#f0654a');
  for (let i = 0; i < 3; i++) k.at(0.95, 0.12, 0.35, q => q.rod(WOOD2, [-0.32, 0, 0], [0.32, 0, 0], 0.08, 6), i * 1.047);
  k.cone('#ff8a3c', 0.95, 0.16, 0.35, 0.24, 0.62, 8, { c2: '#ffd257' });
  k.cone('#ffd257', 0.98, 0.16, 0.44, 0.14, 0.38, 6, { c2: MILK });
  for (const s of [-1, 1]) {
    k.rod(WOOD, [0.95 + s * 0.62, 0, 0.5], [0.95 + s * 0.2, 0.78, 0.38], 0.025, 4);
    k.box(MILK, 0.95 + s * 0.2, 0.74, 0.38, 0.17, 0.17, 0.17, 0.05);
  }
  for (const [x, z, c] of [[-1.16, 0.34, '#ffd257'], [-0.98, 0.6, '#fffaf0'], [0.36, 0.6, '#ff6f4d']])
    flower(k, x, 0.28, z, 0.95, c, c === '#ffd257' ? '#ff9d4d' : GOLD);
};
/** 拉美：掛在彩柱上的星形紙偶 */
const pinata = k => {
  pole(k, -0.72, 0, 2.3, '#f25f86');
  k.rod(WOOD2, [-0.72, 2.2, 0], [0.5, 2.36, 0], 0.05, 5);
  k.rod(CREAM, [0.36, 2.32, 0], [0.36, 1.85, 0], 0.02, 3);
  const C = ['#ff6f4d', '#ffc02e', '#25bfa8', '#f25f86', '#8f7be8'];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU, d = [Math.sin(a), Math.cos(a)];
    k.at(0.36 + d[0] * 0.26, 1.42 + d[1] * 0.26, 0, q => q.cone(C[i], 0, 0, 0, 0.2, 0.52, 7, { c2: soft(C[i]) }), 0, 1, 0, -a);
    k.rod(C[(i + 2) % 5], [0.36 + d[0] * 0.74, 1.42 + d[1] * 0.74, 0], [0.36 + d[0] * 0.8, 1.1 + d[1] * 0.74, 0], 0.03, 4, 0.06);
  }
  k.ball('#ffc02e', 0.36, 1.42, 0, 0.34, { q: 9, c2: '#ffe077' });
  flower(k, 0.36, 1.42, 0.32, 1, MILK, '#ff6f4d', 0);
  bushy(k, -0.6, 0.14, 0.1, 0.42, { q: 7, sy: 0.7 });
  for (const [x, z, c] of [[-0.86, 0.34, '#ff6f4d'], [-0.4, 0.4, '#ffc02e'], [0.2, 0.3, '#f25f86']])
    flower(k, x, 0.36, z, 1, c, c === '#ffc02e' ? '#ff9d4d' : GOLD);
};
/** 拉美：彩繪陶盆裡的胖仙人掌，頂上開花 */
const cacti = k => {
  for (const [x, z, r, h, c, f] of [
    [-0.68, 0, 0.34, 0.42, '#25bfa8', '#ff7fa6'],
    [0.05, 0.1, 0.4, 0.46, '#ff7f50', '#ffd257'],
    [0.78, 0, 0.32, 0.38, '#f25f86', '#fffaf0'],
  ]) {
    pot(k, x, z, r, h, c);
    const tall = x < 0 ? 1.7 : x > 0.5 ? 1.0 : 1.35;
    k.ball('#4cb86c', x, h + r * 0.7 * tall, z, r * 0.78, { sy: tall, q: 8, c2: '#a8e88a' });
    flower(k, x, h + r * 1.5 * tall - 0.02, z + 0.1, 0.9, f, f === '#ffd257' ? '#ff9d4d' : GOLD, 0.9);
  }
  for (const s of [-1, 1]) k.ball('#4cb86c', -0.68 + s * 0.3, 1.02 + s * 0.08, 0.02, 0.14, { sy: 1.5, q: 5, c2: '#a8e88a' });
  bow(k, 0.05, 0.3, 0.46, 0.85, '#ffc02e');

  flower(k, 0.46, 0.24, 0.5, 0.9, '#fffaf0');
};
/** 德語區：薑餅心招牌，糖霜花邊，緞帶掛在木架上 */
const gingerbread = k => {
  for (const s of [-1, 1]) k.rod(WOOD2, [s * 0.95, 0, 0], [s * 0.86, 2.0, 0], 0.07, 6);
  k.box(WOOD, 0, 1.94, 0, 2.1, 0.14, 0.18, 0.05);
  const heart = r =>
    Array.from({ length: 18 }, (_, i) => {
      const a = (i / 18) * TAU;
      return [(r * 16 * Math.sin(a) ** 3) / 16, (r * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))) / 16];
    });
  for (const s of [-1, 1]) k.rod('#f0605a', [s * 0.3, 1.52, 0.02], [s * 0.12, 1.96, 0.02], 0.035, 4);
  k.slab('#b5683c', 0, 1.12, 0, heart(0.7), 0.2, 0.05, { c2: '#d58c58' });
  k.slab(MILK, 0, 1.12, 0.11, heart(0.56), 0.05, 0, { face: 1 });
  k.slab('#c87a4a', 0, 1.12, 0.12, heart(0.49), 0.05, 0, { face: 1 });
  for (const [x, y, c] of [[-0.24, 1.26, '#ff7fa6'], [0.24, 1.26, '#8fb4f5'], [0, 0.94, '#ffd257']])
    flower(k, x, y, 0.16, 0.72, c, c === '#ffd257' ? '#ff9d4d' : GOLD, 0);
  for (const s of [-1, 1]) {
    bushy(k, s * 0.92, 0.18, 0.06, 0.32, { q: 7 });
    flower(k, s * 0.92, 0.42, 0.3, 1, s > 0 ? '#f0605a' : '#fffaf0');
  }
};
/** 德語區：木桶裡滿出來的花 */
const barrels = k => {
  for (const [x, z, r, c] of [[-0.62, 0, 0.46, ['#f0605a', '#fffaf0', '#ffd257']], [0.56, 0.12, 0.4, ['#fffaf0', '#8fb4f5', '#f0605a']]]) {
    k.lathe('#c98a55', x, 0, z, [[r * 0.8, 0], [r, r * 0.65], [r * 0.86, r * 1.3]], 11, { c2: '#e8b27c' });
    for (const y of [0.24, 0.98])
      k.lathe('#8f7a6a', x, r * y, z, [[r * 0.95, 0], [r * 0.95, 0.07]], 11);
    bushy(k, x, r * 1.3, z, r * 0.92, { sy: 0.6, q: 8 });
    for (const [dx, dy, dz, i] of [[-0.6, 1.75, 0.3, 0], [0.62, 1.7, 0.28, 1], [0, 2.1, -0.1, 2], [0.02, 1.55, 0.85, 0]])
      flower(k, x + dx * r, dy * r, z + dz * r, r * 2.5, c[i], c[i] === '#ffd257' ? '#ff9d4d' : GOLD);
  }
  bow(k, -0.62, 0.32, 0.48, 1, '#f0605a');
};
/** 北歐：掛滿彩球的冷杉，頂上一顆星 */
const fir = k => {
  k.rod(WOOD2, [0, 0, 0], [0, 0.5, 0], 0.13, 6);
  [[0.95, 0.95, 0.32], [0.76, 0.85, 0.92], [0.54, 0.75, 1.46]].forEach(([r, h, y], i) => {
    k.lathe('#22ad78', 0, y, 0, [[r * 0.6, -0.04], [r, 0], [r * 0.52, h * 0.5], [0.05, h]], 11, { c2: ['#5fd39a', '#7fe0ae', '#d8f8ea'][i] });
  });
  const C = ['#ff7f7a', '#ffd257', '#8fc4ff', '#fffaf0', '#c9b0ff'];
  for (let i = 0; i < 6; i++) {
    const row = i < 3 ? 0 : i < 5 ? 1 : 2, n = [3, 2, 1][row], a = ((i - [0, 3, 5][row] + 0.5) / n - 0.5) * 2;
    k.ball(C[i % 5], Math.sin(a) * [0.9, 0.7, 0.48][row], [0.42, 1.0, 1.56][row], Math.cos(a) * [0.9, 0.7, 0.48][row], 0.16, { q: 6 });
  }
  const star = Array.from({ length: 10 }, (_, i) => [Math.sin((i / 10) * TAU) * (i % 2 ? 0.13 : 0.3), Math.cos((i / 10) * TAU) * (i % 2 ? 0.13 : 0.3)]);
  k.slab(GOLD, 0, 2.42, 0, star, 0.14, 0.04, { c2: '#fff0a8' });
  bow(k, 0, 0.36, 1.0, 1, '#4f9be8');
};
/** 北歐：戴派對帽的雪人與小禮物 */
const snowpal = k => {
  k.lathe('#ffffff', 0, -0.02, 0, [[1.15, 0], [0.9, 0.12], [0, 0.2]], 12, { c2: '#e6f3ff' });
  k.ball('#eaf4ff', 0, 0.56, 0, 0.52, { q: 10, sy: 0.92, c2: '#ffffff' });
  k.ball('#eef7ff', 0, 1.24, 0.02, 0.38, { q: 9, c2: '#ffffff' });
  for (const s of [-1, 1]) {
    k.bud('#4a4558', s * 0.14, 1.32, 0.36, 0.045);
    k.bud('#ffb3cd', s * 0.24, 1.2, 0.32, 0.07, { sz: 0.4 });
    k.rod(WOOD2, [s * 0.44, 0.72, 0.05], [s * 0.86, 1.02, 0.12], 0.035, 4);
  }
  k.cone('#ff9a4a', 0, 1.18, 0.46, 0.06, 0.24, 6, { rx: Math.PI / 2 });
  k.tor('#4f9be8', 0, 0.96, 0.02, 0.3, 0.09, { rx: Math.PI / 2, q: 5, seg: 11 });
  k.cone('#a98bf0', 0, 1.54, 0, 0.24, 0.5, 9, { c2: '#ffc4d8' });
  k.bud(GOLD, 0, 2.06, 0, 0.09);
  for (const [x, z, w, c, b] of [[-0.8, 0.44, 0.42, '#ff7f7a', MILK], [0.78, 0.5, 0.36, '#ffd257', '#4f9be8']]) {
    k.box(c, x, 0.08, z, w, w * 0.85, w, 0.06, { c2: soft(c, 0.3) });
    k.brick(b, x, 0.08, z, w * 0.2, w * 0.88, w * 1.03);
    flower(k, x, 0.12 + w * 0.88, z, 0.72, b, GOLD, 1.1);
  }
};
/** 中東歐：彩帶花柱，頂上花圈、飄著六條彩帶 */
const ribbons = t => k => {
  pole(k, 0, 0, 2.5, '#8350d2');
  k.tor(LEAF, 0, 2.1, 0, 0.5, 0.1, { rx: Math.PI / 2, q: 5, seg: 12, c2: LEAF2 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.3;
    if (Math.cos(a) > -0.6) flower(k, Math.sin(a) * 0.54, 2.12, Math.cos(a) * 0.54, 0.85, t.flowers[i % 3], GOLD, 0.2, a);
  }
  // 彩帶：從花圈垂下，往外飄、尾端翹起不碰地，順著同一個方向轉
  const wave = [[0, 2.08], [0.02, 1.55], [0.2, 1.0], [0.56, 0.62], [0.62, 0.66], [0.26, 1.06], [0.08, 1.57], [0.06, 2.08]];
  for (let i = 0; i < 6; i++) {
    const c = t.flags[i % t.flags.length];
    k.at(0, 0, 0, q => q.at(0.47, 0, 0, u => u.slab(c, 0, 0, 0, wave, 0.24, 0, { c2: soft(c, 0.2), back: false }), -0.55), ((i + 0.5) / 6) * TAU);
  }
  bushy(k, 0, 0.08, 0, 0.45, { sy: 0.5, q: 7 });
  for (const a of [-0.7, 0.1, 0.9]) flower(k, Math.sin(a) * 0.4, 0.3, Math.cos(a) * 0.36, 0.9, t.flowers[a < 0 ? 0 : a > 0.5 ? 2 : 1], GOLD, 0.6, a);
};
/** 中東歐：草窩裡的大彩蛋，一圈圈花紋 */
const eggs = k => {
  k.lathe('#e0b060', 0, 0, 0, [[0.8, 0], [1.12, 0.2], [0.95, 0.34], [0.6, 0.18]], 13, { c2: '#ffe09a' });
  for (const [x, y, z, r, c, d] of [
    [-0.42, 0.68, -0.05, 0.42, '#ff7f9f', MILK],
    [0.44, 0.64, 0, 0.38, '#5cc4e0', '#ffd257'],
    [0.02, 0.5, 0.48, 0.32, '#a98bf0', '#ffc4d8'],
  ]) {
    k.ball(c, x, y, z, r, { sy: 1.28, q: 9, c2: soft(c, 0.12) });
    k.tor(d, x, y, z, r * 1.0, 0.03, { rx: Math.PI / 2, q: 3, seg: 9 });
    flower(k, x, y + r * 0.5, z + r * 0.86, r * 1.3, d, GOLD, 0.35);
  }
  for (const [x, z, c] of [[0.86, 0.5, '#fffaf0']]) flower(k, x, 0.38, z, 0.95, c, c === '#ffd257' ? '#ff9d4d' : GOLD);
  bow(k, 0, 0.2, 1.06, 0.9, '#8350d2');
};
/** 地中海：兩盆檸檬樹 */
const lemons = k => {
  for (const [x, s, c] of [[-0.62, 1, '#3f8fe8'], [0.62, 0.86, '#fffaf0']]) {
    k.at(x, 0, 0, q => {
      pot(q, 0, 0, 0.38, 0.5, c, c === '#fffaf0' ? '#3f8fe8' : MILK);
      q.rod(WOOD2, [0, 0.45, 0], [0, 1.1, 0], 0.07, 5);
      bushy(q, 0, 1.52, 0, 0.6, { q: 9, sy: 0.95 });
      for (const [a, y] of [[-0.75, 1.4], [0.15, 1.8], [0.5, 1.28]])
        q.ball('#ffd23a', Math.sin(a) * 0.54, y, Math.cos(a) * 0.52, 0.17, { sy: 1.2, q: 6, c2: '#ffef9a' });
    }, 0, s);
  }
  bow(k, -0.62, 0.36, 0.42, 0.8, '#ffc02e');
  for (const [x, z, c] of [[0.0, 0.5, '#f25f96'], [0.3, 0.58, '#fffaf0']])
    flower(k, x, 0.28, z, 0.95, c);
};
/** 地中海：白底藍紋的大陶甕，插滿九重葛色的花 */
const amphora = k => {
  for (const [x, z, s] of [[-0.44, -0.05, 1], [0.6, 0.1, 0.76]]) {
    k.at(x, 0, z, q => {
      q.lathe(MILK, 0, 0, 0, [[0.2, 0], [0.24, 0.06], [0.48, 0.5], [0.42, 0.82], [0.22, 0.98], [0.3, 1.08]], 9, { c2: '#ffffff' });
      for (const y of [0.42, 0.62])
        q.lathe('#3f8fe8', 0, y, 0, [[0.485, 0], [0.495, 0.08]], 9);
      for (const d of [-1, 1]) q.tor('#3f8fe8', d * 0.38, 0.84, 0, 0.16, 0.04, { q: 3, seg: 6 });
      bushy(q, 0, 1.16, 0, 0.3, { sy: 0.7, q: 6 });
      for (const [dx, y, dz, c] of [[-0.28, 1.32, 0.1, '#f25f96'], [0.28, 1.28, 0.12, '#ff8fbb'], [0, 1.5, 0, '#fffaf0']])
        flower(q, dx, y, dz, 1.2, c);
    }, 0, s);
  }
  for (const [x, z, c] of [[0.12, 0.52, '#c49bf5'], [-0.8, 0.48, '#ffd257']])
    flower(k, x, 0.26, z, 0.95, c, c === '#ffd257' ? '#ff9d4d' : GOLD);
};
/** 檯面上的貨物：前排四個、後排兩個 */
const heap =
  (cs, r = 0.19, o = {}) =>
  (k, y) => {
    for (let i = 0; i < 6; i++) {
      const back = i > 3;
      k.ball(cs[i % cs.length], back ? -0.35 + (i - 4) * 0.7 : -0.6 + i * 0.4, y + r * 0.7 + (back ? 0.12 : 0), back ? -0.12 : 0.22, r, { q: back ? 5 : 7, ...o });
    }
  };
// 各島主題：a 主色、a2 淺主色、b 配色（蝴蝶結、第二個禮盒）、roof 攤車棚色、goods 攤車上的東西
const T = {
  japan: {
    a: '#ff7fa6',
    a2: '#ffd0de',
    b: '#6f9ff0',
    roof: '#f2604f',
    flowers: ['#ff8fb4', '#fff0f4', '#b79af2'],
    pots: ['#6f9ff0', '#ff8fb4', '#f7b84a'],
    balloons: ['#ff8fb4', '#a98bf0', '#ffc4d8', '#7cc8f0'],
    goods: heap(['#ff9cc0', '#fff3dc', '#9ad66c']),
  },
  korea: {
    a: '#a98bf0',
    a2: '#dccdff',
    b: '#ff8fb4',
    roof: '#7f9cf0',
    flowers: ['#f7a6c8', '#fff0f4', '#c9b0ff'],
    balloons: ['#a98bf0', '#ff9cba', '#7cc8f0', '#ffd257'],
    goods: heap(['#fff3dc', '#f7a6c8', '#a6dd7c', '#ffd98a'], 0.2, { sy: 0.7 }),
  },
  seasia: {
    a: '#25bfa8',
    a2: '#a5eedd',
    b: '#ff8f5a',
    flowers: ['#ffd257', '#fffaf0', '#ff7fa6'],
    balloons: ['#25bfa8', '#ffb43a', '#ff7fa6', '#ffe08a'],
    goods: heap(['#ff9a3c', '#f2508a', '#7ccf5a', '#ffd257']),
  },
  namerica: {
    a: '#f0654a',
    a2: '#ffc9a8',
    b: '#4f9bd8',
    flowers: ['#ff6f4d', '#fffaf0', '#ffd257'],
    flags: ['#f0654a', '#fff3dc', '#4f9bd8', '#ffc53d'],
    balloons: ['#f0654a', '#4f9bd8', '#ffc53d', '#fff0d2'],
    goods: heap(['#fff3dc', '#ffe08a', '#fffaf0'], 0.21),
  },
  latam: {
    a: '#ff7f50',
    a2: '#ffd9a0',
    b: '#25bfa8',
    flowers: ['#f25f86', '#ffc02e', '#fffaf0'],
    flags: ['#f25f86', '#ffc02e', '#25bfa8', '#8f7be8', '#ff7f50'],
    square: 1,
    balloons: ['#ffc02e', '#f25f86', '#25bfa8', '#ff7f50'],
    goods: heap(['#ff9a3c', '#7ccf5a', '#f2604f', '#ffd257']),
  },
  weurope: {
    a: '#e85c86',
    a2: '#ffc4d4',
    b: '#a98bf0',
    flowers: ['#ff7fa6', '#fff0f4', '#b79af2'],
    pots: ['#a98bf0', '#ff8fb4', '#6f9ff0'],
    balloons: ['#ff7fa6', '#a98bf0', '#ffb6cb', '#7cb0f5'],
  },
  german: {
    a: '#2fb457',
    a2: '#fff3dc',
    b: '#f0605a',
    tie: '#ffd257', // 第二個禮盒的緞帶；綠色蝴蝶結在草地上會發灰
    lid: 0.08, // 盒蓋提亮多少，省略是 0.4
    flowers: ['#f0605a', '#fffaf0', '#ffd257'],
    flags: ['#f0605a', '#fff3dc', '#2fb457', '#ffc53d'],
    balloons: ['#f0605a', '#35bd5f', '#ffc53d', '#8fc4ff'],
    goods: heap(['#c87a4a', '#e0a060', '#b5683c'], 0.2, { sx: 1.15, sy: 0.75 }),
  },
  nordic: {
    a: '#4f9be8',
    a2: '#cfe9ff',
    b: '#ff7f7a',
    flowers: ['#8fc4ff', '#fffaf0', '#ffd257'],
    pots: ['#4f9be8', '#ff7f7a', '#8fd0e8'],
    balloons: ['#4f9be8', '#fffaf0', '#ff7f7a', '#ffd257'],
    goods: heap(['#d99a5f', '#f0c48a', '#c98250'], 0.2, { sy: 0.7 }),
  },
  ceurope: {
    a: '#8350d2',
    a2: '#dcc6ff',
    b: '#ff7f5a',
    flowers: ['#ff7f9f', '#fffaf0', '#b48bf2'],
    flags: ['#8350d2', '#ff7f9f', '#fff3dc', '#ffc53d'],
    balloons: ['#8f5fe0', '#ff7f9f', '#ffc53d', '#5cc4e0'],
    goods: heap(['#e0a060', '#ff7f9f', '#5cc4e0', '#ffd257']),
  },
  med: {
    a: '#3f8fe8',
    a2: '#cfe6ff',
    b: '#ffc02e',
    flowers: ['#f25f96', '#fffaf0', '#c49bf5'],
    flags: ['#3f8fe8', '#fffaf0', '#ffc02e', '#7cc8f0'],
    balloons: ['#3f8fe8', '#fffaf0', '#ffd23a', '#f25f96'],
    goods: heap(['#ffd23a', '#ff9a3c', '#ffe98a']),
  },
};
// 每座島六組：[名稱, 畫法, 適合的位置]
const SET = {
  japan: t => [
    ['balloons', balloons(t), 'side'], ['bed', bed(t), 'front'], ['lanterns', lanterns, 'side'], ['tea', teaParty, 'any'], ['gifts', gifts(t), 'front'],
    ['cart', cart(t), 'any'],
  ],
  korea: t => [
    ['lamps', silkLamps, 'side'], ['jars', jars, 'front'], ['balloons', balloons(t), 'side'], ['cart', cart(t), 'any'], ['gifts', gifts(t), 'front'],
    ['bed', bed(t), 'front'],
  ],
  seasia: t => [
    ['parasols', parasols, 'side'], ['fruit', fruit, 'front'], ['balloons', balloons(t), 'side'], ['cart', cart(t), 'any'], ['bed', bed(t), 'front'],
    ['gifts', gifts(t), 'front'],
  ],
  namerica: t => [
    ['balloons', balloons(t), 'side'], ['pumpkins', pumpkins, 'front'], ['flags', flags(t), 'side'], ['camp', camp, 'any'], ['gifts', gifts(t), 'front'],
    ['cart', cart(t), 'any'],
  ],
  latam: t => [
    ['pinata', pinata, 'side'], ['cacti', cacti, 'front'], ['flags', flags(t), 'side'], ['cart', cart(t), 'any'], ['bed', bed(t), 'front'],
    ['balloons', balloons(t), 'side'],
  ],
  weurope: t => [
    ['arch', roseArch, 'side'], ['bed', bed(t), 'front'], ['balloons', balloons(t), 'side'], ['table', teaTable, 'any'], ['pots', pots(t), 'front'],
    ['gifts', gifts(t), 'front'],
  ],
  german: t => [
    ['heart', gingerbread, 'side'], ['barrels', barrels, 'front'], ['balloons', balloons(t), 'side'], ['cart', cart(t), 'any'], ['gifts', gifts(t), 'front'],
    ['flags', flags(t), 'side'],
  ],
  nordic: t => [
    ['fir', fir, 'side'], ['snowpal', snowpal, 'front'], ['balloons', balloons(t), 'side'], ['cart', cart(t), 'any'], ['pots', pots(t), 'front'],
    ['gifts', gifts(t), 'front'],
  ],
  ceurope: t => [
    ['ribbons', ribbons(t), 'side'], ['eggs', eggs, 'front'], ['balloons', balloons(t), 'side'], ['cart', cart(t), 'any'], ['bed', bed(t), 'front'],
    ['flags', flags(t), 'side'],
  ],
  med: t => [
    ['lemons', lemons, 'side'], ['amphora', amphora, 'front'], ['balloons', balloons(t), 'side'], ['cart', cart(t), 'any'], ['bed', bed(t), 'front'],
    ['flags', flags(t), 'side'],
  ],
};

const ready = {};
/** 蓋一組：量出高度、最外緣的半徑、半寬與半深 */
function make([name, draw, w]) {
  const k = new Kit();
  draw(k);
  const geometry = k.geometry(), A = geometry.attributes.position, half = [0, 0];
  let r = 0, h = 0;
  for (let i = 0; i < A.count; i++) {
    const [x, y, z] = [A.getX(i), A.getY(i), A.getZ(i)];
    h = Math.max(h, y);
    r = Math.max(r, Math.hypot(x, z));
    half[0] = Math.max(half[0], Math.abs(x));
    half[1] = Math.max(half[1], Math.abs(z));
  }
  return { name, geometry, material: toy, r, half, h, w };
}
/** 一座島的迎賓佈置；沒有學校的島（母島）回傳空陣列 */
export const welcomeSets = region => (SET[region] ? (ready[region] ||= SET[region](T[region]).map(make)) : []);

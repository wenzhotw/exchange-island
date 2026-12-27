// 東亞的小校舍，以及各地都市會用到的現代教學樓。k 畫筆、c 屋瓦四色、w 牆色、a 門與點綴色。
// 尺寸：底座半徑 1.95 以內、高 3 到 4，正面朝 +z，每棟 2,500 個三角形以內。
import { P, win, door, awning, gable, hip, topiary } from '../parts.js';
import { base, plinth, pot } from './util.js';

export const EAST = {
  // ───── 東亞：大屋簷、翹角、格子窗
  eastHall(k, c, w, a) {
    base(k, 3.3, 2.5);
    plinth(k, 2.6, 1.2, 1.6, w);
    for (const x of [-0.86, 0.86]) win(k, x, 0.56, 0.81, 0.46, 0.44, { sq: 1, frame: a });
    door(k, 0, 0.8, a, { w: 0.62, h: 0.9 });
    for (const x of [-1.3, -0.46, 0.46, 1.3]) k.cyl(a, x, 0.1, 1.02, 0.055, 0.055, 1.14, 6);
    hip(k, 0, 1.24, 0, 2.6, 1.7, 0.62, c, { ridge: 1.7, rows: 3, up: 0.2, sag: 0.05, over: 0.36 });
    k.box(w, 0, 1.62, 0, 1.5, 0.62, 0.86, 0.08);
    win(k, 0, 1.86, 0.44, 0.4, 0.2, { sq: 1, nosill: 1, frame: a });
    gable(k, 0, 2.2, 0, 1.5, 0.9, 0.5, c, { rows: 3, over: 0.24, wall: w, barge: P.white });
    topiary(k, -1.5, 1.1, 0.7);
    pot(k, 1.5, 1.12, '#ff9cc4');
  },
  eastShop(k, c, w, a) {
    base(k, 3, 2.5);
    plinth(k, 2.3, 1.95, 1.7, w);
    door(k, -0.55, 0.86, a, { h: 0.92 });
    win(k, 0.5, 0.5, 0.86, 0.66, 0.5, { sq: 1, frame: a, box: 1 });
    awning(k, 0, 1.24, 0.86, 2.5, c[0], 0.4);
    for (const x of [-0.6, 0.6]) win(k, x, 1.42, 0.86, 0.34, 0.4, { sq: 1, frame: a, nosill: 1 });
    gable(k, 0, 2.0, 0, 2.3, 1.8, 0.82, c, { rows: 4, wall: w, hot: 0.07, over: 0.32 });
    for (const x of [-1.02, 1.02]) {
      k.ball('#ff6f61', x, 1.02, 1.22, 0.13, { sy: 1.15 });
      k.brick('#ffd257', x, 1.17, 1.22, 0.1, 0.04, 0.1);
    }
    k.at(1.32, 0, 0.5, t => {
      t.cyl(a, 0, 0.1, 0, 0.05, 0.05, 1.0, 6);
      t.box(P.white, 0, 0.66, 0.06, 0.5, 0.36, 0.07, 0.04);
    });
  },
  eastTower(k, c, w, a) {
    base(k, 3.2, 2.4);
    plinth(k, 2.5, 1.0, 1.5, w, 0);
    for (const x of [-0.95, 0.95]) win(k, x, 0.5, 0.76, 0.34, 0.44, { frame: a, box: 1 });
    hip(k, 0, 1.06, 0, 2.5, 1.6, 0.5, c, { ridge: 1.5, rows: 3, up: 0.14, over: 0.3 });
    k.box(w, 0, 0.1, 0.22, 1.12, 2.1, 1.12, 0.1, { c2: '#fffaf0' });
    door(k, 0, 0.78, a, { h: 0.86 });
    win(k, 0, 1.52, 0.78, 0.38, 0.44, { sq: 1, frame: a });
    hip(k, 0, 2.2, 0.22, 1.12, 1.12, 0.78, c, { ridge: 0, rows: 4, up: 0.16, over: 0.3, fin: P.gold });
    pot(k, 1.46, 0.98, '#ff9cc4');
  },

  // 韓國、日本都市與香港、新加坡：現代教學樓，兩個錯開的方塊、整片玻璃、屋頂花園
  campus(k, c, w, a) {
    base(k, 3.5, 2.5, '#ecd3b8');
    k.box(w, -0.3, 0.1, -0.15, 2.5, 1.15, 1.6, 0.08, { c2: '#fffaf0' });
    k.box('#fffaf0', 0.3, 1.24, -0.2, 2.6, 1.1, 1.5, 0.08);
    k.box(a, 0.3, 2.3, -0.2, 2.72, 0.14, 1.62, 0.05);
    for (let i = 0; i < 5; i++) k.brick('#8fd3ee', -0.68 + i * 0.49, 1.5, 0.56, 0.4, 0.6, 0.03, { c2: '#dcf5ff', face: 1 });
    for (let i = 0; i < 4; i++) k.box(i % 2 ? c[0] : c[2], -0.43 + i * 0.49, 1.42, 0.6, 0.07, 0.78, 0.12, 0.02);
    k.brick('#8fd3ee', -0.72, 0.3, 0.66, 1.3, 0.62, 0.03, { c2: '#dcf5ff', face: 1 });
    for (const x of [-1.15, -0.72, -0.29]) k.brick('#ffffff', x, 0.28, 0.68, 0.05, 0.66, 0.03, { face: 1 });
    door(k, 0.42, 0.66, a, { w: 0.5, h: 0.82 });
    for (const x of [1.15, 1.48]) k.cyl('#fffaf0', x, 0.1, 0.42, 0.07, 0.07, 1.16, 7);
    for (const [x, r] of [[-0.6, 0.26], [0.05, 0.2], [1.25, 0.24]])
      k.ball('#54bf5b', x, 2.56, -0.2, r, { sy: 0.85, q: 7, c2: '#a2e67c' });
    k.box('#fffaf0', 0.68, 2.42, -0.45, 0.6, 0.34, 0.5, 0.05);
    pot(k, -1.5, 1.05, '#ff9cc4');
  },
};

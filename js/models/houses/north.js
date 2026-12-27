// 德語區、中東歐、北歐的小校舍。k 畫筆、c 屋瓦四色、w 牆色、a 門與點綴色。
// 尺寸：底座半徑 1.95 以內、高 3 到 4，正面朝 +z，每棟 2,500 個三角形以內。
import { P, win, door, gable, chimney, clock, topiary } from '../parts.js';
import { base, plinth } from './util.js';

export const NORTH = {
  // ───── 德語區、中東歐：木框架、洋蔥頂
  timber(k, c, w, a) {
    const T = '#a8683f';
    base(k, 3.2, 2.5);
    plinth(k, 2.4, 0.98, 1.6, '#ffe3c4');
    k.box(w, 0, 1.0, 0.04, 2.62, 0.95, 1.8, 0.07);
    door(k, 0, 0.82, a, { h: 0.84 });
    for (const x of [-0.8, 0.8]) {
      win(k, x, 0.46, 0.82, 0.36, 0.36, {});
      win(k, x, 1.3, 0.95, 0.36, 0.4, { box: 1 });
    }
    for (const x of [-1.26, -0.42, 0.42, 1.26]) k.brick(T, x, 1.02, 0.95, 0.09, 0.92, 0.04);
    for (const y of [1.0, 1.86]) k.brick(T, 0, y, 0.95, 2.6, 0.09, 0.05);
    for (const s of [-1, 1]) k.brick(T, s * 0.2, 1.1, 0.95, 0.07, 0.8, 0.035, { rz: s * 0.42 });
    k.at(0, 0, 0.02, t => {
      gable(t, 0, 1.95, 0, 1.8, 2.62, 1.45, c, { rows: 6, over: 0.2, wall: w, barge: T });
    }, Math.PI / 2);
    win(k, 0, 2.34, 0.95, 0.34, 0.42, { box: 1 });
    chimney(k, 0.72, 2.35, -0.3, 0.6);
    topiary(k, 1.52, 0.92, 0.66);
  },
  onion(k, c, w, a) {
    base(k, 3.3, 2.4);
    plinth(k, 2.7, 1.2, 1.5, w, -0.1, 0.2);
    for (const x of [0.42, 1.12]) win(k, x, 0.5, 0.66, 0.34, 0.52, { box: 1 });
    k.at(0.2, 0, 0, t => gable(t, 0, 1.28, -0.1, 2.7, 1.5, 0.85, c, { rows: 4, wall: w }));
    k.box(w, -0.78, 0.08, 0.2, 1.02, 2.15, 1.05, 0.12, { c2: '#fffaf0' });
    door(k, -0.78, 0.73, a, { h: 0.86, w: 0.5 });
    clock(k, -0.78, 1.72, 0.73, 0.24, { rim: a });
    k.box(P.white, -0.78, 2.2, 0.2, 1.18, 0.12, 1.2, 0.05);
    k.lathe(c[0], -0.78, 2.3, 0.2, [[0.5, 0], [0.36, 0.1], [0.56, 0.4], [0.5, 0.64], [0.2, 0.86], [0.1, 1.0], [0.05, 1.3]], 12, { c2: c[2] });
    k.ball(P.gold, -0.78, 3.66, 0.2, 0.1);
    topiary(k, 1.6, 0.9, 0.66);
  },
  // ───── 北歐：紅木屋、彩色船屋
  redwood(k, c, w, a) {
    const R = a;
    base(k, 3.2, 2.4, '#d8d3ea');
    k.box(R, 0.2, 0.08, 0, 2.5, 1.25, 1.6, 0.06, { c2: '#ff9f86' });
    for (let i = 0; i < 9; i++) k.brick('#e07463', -0.95 + i * 0.28, 0.2, 0.81, 0.03, 1.1, 0.02);
    for (const x of [-1.03, 1.43]) k.brick(P.white, x, 0.08, 0.8, 0.1, 1.24, 0.1);
    door(k, 0.2, 0.82, '#5aa9e6', { frame: P.white, h: 0.88 });
    for (const x of [-0.55, 0.95]) win(k, x, 0.52, 0.81, 0.36, 0.42, { sq: 1, box: '#fffdf6' });
    k.at(0.2, 0, 0, t => {
      gable(t, 0, 1.3, 0, 2.5, 1.6, 0.95, c, { rows: 4, wall: R, barge: P.white });
      t.at(0, 1.52, 0.5, d => {
        d.box(R, 0, 0, 0, 0.74, 0.5, 0.6, 0.04);
        win(d, 0, 0.1, 0.3, 0.32, 0.3, { sq: 1, nosill: 1 });
        d.at(0, 0, 0, e => gable(e, 0, 0.5, 0, 0.74, 0.74, 0.34, c, { rows: 2, over: 0.1, side: 0.06, wall: R }), Math.PI / 2);
      });
      chimney(t, -0.8, 1.75, -0.4, 0.6);
    });
    k.cyl('#d9a06c', -1.42, 0.02, 0.7, 0.24, 0.24, 0.3, 8);
    k.cyl('#fff0d2', -1.42, 0.3, 0.7, 0.2, 0.2, 0.04, 8);
    topiary(k, -1.4, -0.2, 0.7);
  },
  boathouse(k, c, w, a) {
    base(k, 3.5, 2.3, '#d8d3ea');
    [['#ff9f7a', '#ffd9b8'], ['#ffd97a', '#fff0c4'], ['#8fd0f5', '#d8f0ff']].forEach(([q, q2], i) => {
      const x = (i - 1) * 1.1, H = [1.55, 1.85, 1.4][i];
      k.box(q, x, 0.08, 0, 1.06, H, 1.6, 0.05, { c2: q2 });
      k.at(
        x, 0, 0, t => gable(t, 0, H + 0.06, 0, 1.6, 1.06, 0.72, i === 1 ? c : [c[3], c[1], c[0], c[2]], { rows: 3, over: 0.1, side: 0.1, wall: q2 }),
        Math.PI / 2,
      );
      win(k, x, H - 0.45, 0.8, 0.34, 0.38, { sq: 1, nosill: 1 });
      win(k, x, H + 0.16, 0.8, 0.2, 0.24, { nosill: 1, bare: 1 });
      i === 1 ? door(k, x, 0.8, a, { h: 0.84, frame: P.white }) : win(k, x, 0.38, 0.8, 0.5, 0.4, { sq: 1, box: '#fffdf6' });
    });
  },
};

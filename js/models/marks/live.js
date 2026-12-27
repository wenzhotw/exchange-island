// 地標上會動的零件：獨立網格，不投影子（省得每幀重算）。每筆＝[Kit, x, y, z, 動畫(m, t), 倍率]
import { Kit, Mesher, rgb, mix, TAU } from '../kit.js';
import { HOME_LIVE } from './home.js';
import { MANCHA } from './europe.js';

const sails = (n, L, w, frame, cloth) => {
  const k = new Kit();
  for (let i = 0; i < n; i++)
    k.at(0, 0, 0, t => {
      t.box(frame, 0, 0, 0, 0.09, L, 0.08, 0.02);
      t.slab(cloth, w * 0.5 + 0.04, L * 0.24, 0.02, [[-w / 2, 0], [w / 2, 0.06], [w / 2, L * 0.7], [-w / 2, L * 0.74]], 0.05, 0.01, { c2: '#ffffff' });
      for (let j = 0; j < 4; j++) t.brick(frame, w * 0.5, L * (0.32 + j * 0.17), 0.055, w, 0.03, 0.02);
    }, 0, 1, 0, (i / n) * TAU);
  k.ball('#ffd257', 0, 0, 0.06, 0.14);
  return k;
};
const balloon = cs => {
  const k = new Kit(), m = new Mesher(), n = 12,
    pr = [[0.18, 0], [0.62, 0.5], [0.95, 1.1], [1.0, 1.6], [0.82, 2.08], [0.44, 2.4], [0, 2.5]].map(([r, y]) => [r, y + 0.7]);
  for (let i = 0; i < n; i++) {
    const c = rgb(cs[i % cs.length]),
      c2 = mix(c, [1, 1, 1], 0.25),
      a = (i / n) * TAU,
      b = ((i + 1) / n) * TAU,
      q = (t, j) => [Math.cos(t) * pr[j][0], pr[j][1], Math.sin(t) * pr[j][0]],
      N = (t, j) => {
        const y = (pr[j][1] - 2.2) / 1.4;
        return [Math.cos(t) * Math.sqrt(Math.max(0.05, 1 - y * y)), y, Math.sin(t) * Math.sqrt(Math.max(0.05, 1 - y * y))];
      };
    for (let j = 0; j < 6; j++) m.quad(q(a, j), q(b, j), q(b, j + 1), q(a, j + 1), N(a, j), N(b, j), N(b, j + 1), N(a, j + 1), c, c, c2, c2);
  }
  k.add(m.geometry(), null);
  k.box('#c98a55', 0, 0, 0, 0.4, 0.32, 0.4, 0.06);
  k.box('#fff0d2', 0, 0.28, 0, 0.46, 0.07, 0.46, 0.03);
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.rod('#a8613a', [x * 0.17, 0.3, z * 0.17], [x * 0.13, 0.78, z * 0.13], 0.018, 3);
  return k;
};
export const LIVE = {
  ...HOME_LIVE,
  windmill: () => [
    [
      sails(4, 2.5, 0.6, '#a8613a', '#fff0d2'),
      0,
      3.62,
      0.98,
      (m, t) => {
        m.rotation.z = -t * 0.5;
      },
    ],
  ],
  mancha: () =>
    MANCHA.map(([x, z, s], i) => [
      sails(4, 1.35, 0.34, '#a8613a', '#ffffff'),
      x,
      0.5 + 1.6 * s,
      z + 0.72 * s,
      (m, t) => {
        m.rotation.z = -t * 0.6 - i;
      },
    ]),
  balloons: () =>
    [
      [['#ff6f61', '#ffd257', '#fffaf0'], -1.5, 4.4, 0.2, 1.15],
      [['#5aa9e6', '#ffffff'], 0.9, 6.2, -0.8, 1.3],
      [['#b98aea', '#ff9dc4', '#fffaf0'], 2.2, 4.0, 0.9, 1.0],
    ].map(([c, x, y, z, s], i) => [
      balloon(c),
      x,
      y,
      z,
      (m, t) => {
        m.position.y = y + Math.sin(t * 0.6 + i * 2) * 0.35;
        m.rotation.y = t * 0.15 + i;
      },
      s,
    ]),
};

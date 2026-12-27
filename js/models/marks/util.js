// 地標共用的零件：岩石、小島、松樹、山峰、船、塔簷、高腳屋。
import { Mesher, rgb, mix, TAU } from '../kit.js';
import { P, win, door, gable } from '../parts.js';
import { canopy } from '../nature.js';

export const S = { sq: 1, nosill: 1, bare: 1 }, A = { nosill: 1, bare: 1 };
export const ring = (n, f, a0 = 0) => {
  for (let i = 0; i < n; i++) f(a0 + (i / n) * TAU, i);
};
export const rock = (k, x, y, z, r, c = '#cfa58c', c2 = '#efd3b4', o = {}) =>
  k.lathe(c, x, y, z, [[r, 0], [r * 1.04, r * 0.3], [r * 0.78, r * 0.62], [r * 0.36, r * 0.74], [0, r * 0.76]], 8, { c2, ry: x * 3 + z, ...o });
/** 海上地標的小島座：沙灘＋草皮 */
export const islet = (k, r, h = 0.9) => {
  k.lathe('#ffd9b0', 0, -0.4, 0, [[r * 1.16, 0], [r * 1.1, h * 0.55], [r * 0.98, h * 0.75]], 18, { c2: '#ffe9c8' });
  k.lathe('#62cf6a', 0, h * 0.3, 0, [[r * 1.0, 0], [r * 0.96, h * 0.2], [r * 0.7, h * 0.3], [0, h * 0.32]], 18, { c2: '#93e27a' });
};
export const pine = (k, x, z, s = 1, y = 0) =>
  k.at(x, y, z, t => {
    t.cyl('#a5684a', 0, 0, 0, 0.09, 0.07, 0.3, 5);
    t.cone('#2f9d68', 0, 0.2, 0, 0.42, 0.6, 7, { c2: '#5cc27f' });
    t.cone('#37a870', 0, 0.56, 0, 0.32, 0.56, 7, { c2: '#86dc98' });
  }, 0, s);
export const shrub = (k, x, z, r = 0.24, y = 0) => k.ball('#54bf5b', x, y + r * 0.6, z, r, { sy: 0.85, c2: '#a2e67c' });
/** 積雪的山：peak＝[半徑, 高]，雪線以上白色、邊緣有一片片垂下的雪 */
export function peak(k, x, y, z, r, h, cs, { snow = 0.58, seg = 12, lobes = 6, pow = 1.35, flat = 0, per } = {}) {
  const R = t => r * Math.pow(Math.max(0.02, 1 - t * (1 - flat)), pow), p = [];
  for (let i = 0; i <= 6; i++) p.push([R(i / 6) + 0.001, (h * i) / 6]);
  if (flat) p.push([0, h * 0.97]);
  k.lathe(cs[0], x, y, z, p, seg, { c2: cs[1] });
  const t0 = snow;
  k.at(x, y, z, q =>
    canopy(q, h * t0, R(t0) * 1.05, h * (1 - t0) * 1.03, lobes, ['#dbe6ff', '#f6f9ff', '#ffffff'], {
      per,
      prof: [[1, 0], [(R(t0 + 0.1) / R(t0)) * 1.08, 0.24], [(R(t0 + 0.24) / R(t0)) * 1.1, 0.58], [Math.max(0.12, (R(t0 + 0.36) / R(t0)) * 1.12), 0.88]],
    }),
  );
}

/**
 * 有稜線的山：n 條山脊往下張開，中途有肩膀，雪線是鋸齒狀。cs＝[山腳, 山腰]
 * r 半徑、h 高、snow 雪線高度（0 到 1）、turn 轉個角度讓兩座山不一樣
 */
export function mountain(k, x, y, z, r, h, cs, { n = 5, snow = 0.5, turn = 0, lean = 0.1 } = {}) {
  const m = new Mesher(), seg = n * (k.lite ? 4 : 6), rows = k.lite ? 5 : 9, [a, b] = cs.map(rgb), W = ['#ffffff', '#e3ecff'].map(rgb);
  const ridge = q => Math.abs(Math.cos((q * n) / 2)),
    P = (i, j) => {
      const q = (i / seg) * TAU,
        t = j / rows,
        sh = 0.1 * Math.sin(t * 9.5 + Math.sin(q + turn) * 1.6) * (1 - t); // sh：山肩
      const R = r * ((1 - t) ** 1.12 + sh) * (1 + (ridge(q) - 0.6) * 0.42 * (1 - t * 0.5)) + 0.02;
      return [Math.cos(q + turn) * R + lean * r * t, h * t, Math.sin(q + turn) * R];
    };
  const sub = (u, v) => u.map((c, i) => c - v[i]), cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const N = (i, j) => {
    const v = cross(sub(P(i, Math.min(rows, j + 1)), P(i, Math.max(0, j - 1))), sub(P(i + 1, j), P(i - 1, j))), l = Math.hypot(...v) || 1;
    return j === rows ? [0, 1, 0] : v.map(c => c / l);
  };
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < seg; i++) {
      const line = snow + 0.12 * (1 - ridge(((i + 0.5) / seg) * TAU) * 2) + (i % 2) * 0.05, white = (j + 0.5) / rows > line, low = mix(a, b, j / rows),
        up = mix(a, b, (j + 1) / rows);
      const [c0, c1] = white ? [W[1], W[0]] : [low, up];
      m.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), N(i, j), N(i + 1, j), N(i + 1, j + 1), N(i, j + 1), c0, c0, c1, c1);
    }
  k.at(x, y, z, q => {
    q.add(m.geometry(), null);
    q.lathe('#58c063', 0, -0.02, 0, [[r * 1.32, 0], [r * 1.16, 0.2], [r * 0.9, 0.34]], 18, { c2: '#8bdd74' }); // 山腳草坡
    for (let i = 0; i < 7; i++) {
      const w = i * 0.9 + turn;
      q.ball('#4cbb58', Math.cos(w) * r * 1.1, 0.24, Math.sin(w) * r * 1.1, 0.2 + (i % 3) * 0.06, { q: 6, sy: 0.8, c2: '#9be670' });
    }
  });
}

/** 船身：往兩端翹起。dragon＝船頭換成龍頭 */
export function boat(k, c, c2, dragon = 0) {
  const m = new Mesher(),
    n = 10,
    a = rgb(c),
    b = rgb(c2),
    L = 2.1,
    sec = i => {
      const u = (i / n) * 2 - 1, w = 0.66 * Math.pow(1 - u * u * 0.97, 0.55), up = Math.pow(Math.abs(u), 3) * (dragon ? 0.95 : 0.6);
      return [[u * L, -0.35 + up * 0.4, 0], [u * L, 0.02 + up * 0.7, w * 0.8], [u * L * 1.02, 0.62 + up, w], [u * L, 0.56 + up, w * 0.84]];
    };
  for (let i = 0; i < n; i++) {
    const p = sec(i), q = sec(i + 1);
    for (let j = 0; j < 3; j++)
      for (const s of [1, -1]) {
        const f = v => [v[0], v[1], v[2] * s], N = [[0, -0.5, 0.8 * s], [0, 0, s], [0, 0.7, 0.4 * s], [0, 1, 0]], C = [a, a, b, mix(b, [1, 1, 1], 0.35)];
        m.quad(f(p[j]), f(q[j]), f(q[j + 1]), f(p[j + 1]), N[j], N[j], N[j + 1], N[j + 1], C[j], C[j], C[j + 1], C[j + 1]);
      }
    m.quad(
      [p[3][0], 0.42, p[3][2]], [q[3][0], 0.42, q[3][2]], [q[3][0], 0.42, -q[3][2]], [p[3][0], 0.42, -p[3][2]], ...[0, 0, 0, 0].map(() => [0, 1, 0]), b, b, b,
      b,
    );
  }
  k.add(m.geometry(), null);
  if (dragon) {
    for (const s of [-1, 1]) {
      k.rod(c2, [s * 2.02, 1.3, 0], [s * 2.35, 2.0, 0], 0.17, 6, 0.12);
      if (s > 0) {
        k.ball(c2, 2.5, 2.12, 0, 0.2, { sx: 1.4 });
        k.bud('#fffaf0', 2.54, 2.24, 0.16, 0.05);
        for (const z of [-0.08, 0.08]) k.cone('#ffd257', 2.36, 2.22, z, 0.05, 0.24, 4, { rz: 0.4 });
      } else k.ball(c2, -2.36, 2.08, 0, 0.16);
    }
  } else k.box('#c4774a', -1.35, 0.5, 0, 0.9, 0.5, 0.7, 0.05);
}
/** 塔的一層屋簷：平順的斜面、四角翹起、圓瓦當收邊 */
export function eave(k, y, w, ov) {
  const W = w / 2 + ov, c = P.slate;
  k.frus(c[0], 0, y + 0.1, 0, W * 2, W * 2, w * 0.72, w * 0.72, 0.36, { c2: c[2] });
  k.box(c[3], 0, y + 0.02, 0, W * 2 + 0.04, 0.1, W * 2 + 0.04, 0.04);
  k.box('#fff3de', 0, y - 0.04, 0, W * 1.7, 0.08, W * 1.7, 0.02);
  for (let q = 0; q < 4; q++)
    k.at(0, 0, 0, t => {
      t.rod(c[1], [w * 0.34, y + 0.46, w * 0.34], [W * 0.96, y + 0.14, W * 0.96], 0.055, 5);
      t.rod(c[1], [W * 0.96, y + 0.14, W * 0.96], [W * 1.1, y + 0.28, W * 1.1], 0.06, 5, 0.03);
      for (let i = -2; i <= 2; i++) t.rod(c[2], [i * W * 0.32 * 0.5, y + 0.42, w * 0.37], [i * W * 0.32, y + 0.13, W * 0.99], 0.035, 4);
    }, (q * Math.PI) / 2);
}
/** 高腳草屋 */
export function hut(k, roof, wall) {
  for (const x of [-0.8, 0.8]) for (const z of [-0.6, 0.6]) k.cyl('#b9713f', x, 0, z, 0.08, 0.08, 0.6, 6);
  k.box('#e9a866', 0, 0.54, 0, 2.2, 0.12, 1.8, 0.04);
  k.box(wall, 0, 0.64, -0.05, 1.7, 0.8, 1.2, 0.06, { c2: '#fff3de' });
  door(k, 0, 0.55, '#c98a55', { y: 0.64, w: 0.4, h: 0.62 });
  for (const x of [-0.56, 0.56]) win(k, x, 0.86, 0.56, 0.24, 0.3, S);
  gable(k, 0, 1.46, -0.05, 1.7, 1.2, 1.05, roof, { rows: 4, over: 0.34, side: 0.26, wall, barge: '#c98a55', hot: 0.1 });
}

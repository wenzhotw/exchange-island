// 代表建築共用的小零件。底座半徑 2，正面朝 +z，高度以 3.5 到 5 為宜。
import { TAU, Mesher, rgb, mix } from '../kit.js';
import { P } from '../parts.js';

export const SL = ['#7f9cd6', '#6f8cc9', '#96b0e4', '#6480be']; // 石板瓦：偏藍，不要灰
/** 小樹 */
export const tree = (k, x, z, s = 1) => {
  k.rod('#a8613a', [x, 0.1, z], [x, 0.5 * s, z], 0.045, 5);
  k.ball('#46b956', x, 0.66 * s, z, 0.32 * s, { sy: 0.95, c2: '#9be670' });
};
export const LEAF = '#4cbb58';

/** 底座鋪面 */
export const base = (k, w, d, c = '#f3c9a0', z = 0) => k.box(c, 0, -0.02, z, w, 0.15, d, 0.06);
/** 橫條木板牆 */
export const siding = (k, x, y, z, w, h, c, step = 0.2) => {
  for (let t = step; t < h - 0.04; t += step) k.brick(c, x, y + t, z, w, 0.022, 0.02);
};
/** 城垛 */
export const crenel = (k, c, x, y, z, w, n, s = 0.12) => {
  for (let i = 0; i < n; i++) k.brick(c, x - w / 2 + (w * (i + 0.5)) / n, y, z, (w / n) * 0.55, s, 0.14);
};
/** 方窗的選項：方形、不要窗台 */
export const S = { sq: 1, nosill: 1 };
/** 尖拱板（哥德窗）：底邊在 y */
export const ogive = (k, c, x, y, z, w, h, d = 0.05, o) =>
  k.slab(
    c, x, y, z, [[-w / 2, 0], [w / 2, 0], [w / 2, h - w * 0.8], [w * 0.27, h - w * 0.27], [0, h], [-w * 0.27, h - w * 0.27], [-w / 2, h - w * 0.8]], d, 0, o,
  );
/** 尖拱窗：外框、玻璃、中柱 */
export const lancet = (k, x, y, z, w, h, frame, glass = P.glass) => {
  ogive(k, frame, x, y - 0.04, z, w + 0.1, h + 0.1, 0.08, { back: false });
  ogive(k, glass, x, y, z + 0.035, w, h, 0.04, { c2: P.glass2, face: 1 });
  k.brick(frame, x, y, z + 0.06, 0.03, h * 0.86, 0.02, { face: 1 });
};
/** 石欄杆：一排小柱加扶手 */
export const rail = (k, c, x, y, z, w, n, h = 0.16) => {
  if (k.lite) return k.brick(c, x, y, z, w, h + 0.04, 0.08);
  k.brick(c, x, y + h, z, w, 0.045, 0.08);
  for (let i = 0; i < n; i++) k.brick(c, x - w / 2 + (w * (i + 0.5)) / n, y, z, 0.045, h, 0.05);
};
/** 台階：由上往下一階一階往前 */
export const stairs = (k, c, x, z, w, h, n, run = 0.13, c2) => {
  for (let i = 0; i < n; i++) k.box(i % 2 ? c2 || c : c, x, 0, z + (i * run) / 2, w + i * 0.08, (h * (n - i)) / n, i * run + run, 0.02);
};
/** 小人像剪影（屋頂或欄杆上的雕像） */
export const statue = (k, c, x, y, z, s = 1) => {
  k.brick(c, x, y, z, 0.09 * s, 0.06 * s, 0.09 * s);
  k.cyl(c, x, y + 0.05 * s, z, 0.045 * s, 0.03 * s, 0.17 * s, 5);
  k.bud(c, x, y + 0.25 * s, z, 0.036 * s);
};
/** 四面都放同一個東西 */
export const four = (k, fn, x = 0, z = 0) => {
  for (let i = 0; i < 4; i++) k.at(x, 0, z, fn, (i * TAU) / 4);
};
/** 平面多面體：faces=[[點,點,點…],…]，每面一個平的顏色；mid 是內部的一點，用來決定朝外的方向 */
export const facets = (k, hex, faces, mid = [0, 0, 0]) => {
  const m = new Mesher();
  for (const f of faces) {
    const [a, b, c] = f, u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]);
    let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    if (n.reduce((s, v, i) => s + v * (a[i] - mid[i]), 0) < 0) n = n.map(v => -v);
    const l = Math.hypot(...n), N = n.map(v => v / l);
    for (let i = 1; i < f.length - 1; i++) m.tri(a, f[i], f[i + 1], N, N, N);
  }
  k.add(m.geometry(), hex);
};
/** 曲面：F(u, v) 回傳點，nu×nv 格，v 由下往上漸變成 c2；out 是朝外的大略方向 */
export const skin = (k, c, c2, F, nu, nv, out) => {
  const m = new Mesher(), e = 1e-3, lo = rgb(c), hi = rgb(c2);
  const at = (u, v) => {
    const p = F(u, v), a = F(Math.min(1, u + e), v).map((x, i) => x - F(Math.max(0, u - e), v)[i]),
      b = F(u, Math.min(1, v + e)).map((x, i) => x - F(u, Math.max(0, v - e))[i]);
    let n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const l = Math.hypot(...n) * (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0 ? -1 : 1) || 1;
    return [p, n.map(x => x / l), mix(lo, hi, v)];
  };
  for (let i = 0; i < nu; i++)
    for (let j = 0; j < nv; j++) {
      const q = [at(i / nu, j / nv), at((i + 1) / nu, j / nv), at((i + 1) / nu, (j + 1) / nv), at(i / nu, (j + 1) / nv)];
      m.quad(...q.map(t => t[0]), ...q.map(t => t[1]), ...q.map(t => t[2]));
    }
  k.add(m.geometry(), null);
};
/** 方尖碑：方座加尖柱 */
export const obelisk = (k, c, x, y, z, h) => {
  k.brick(c, x, y, z, h * 0.32, h * 0.2, h * 0.32);
  k.frus(c, x, y + h * 0.2, z, h * 0.22, h * 0.22, h * 0.06, h * 0.06, h * 0.8);
};
/** 街燈 */
export const lamp = (k, x, z, h = 0.8, c = '#4f8f86') => {
  k.rod(c, [x, 0.1, z], [x, h, z], 0.022, 5);
  k.ball('#fff3c4', x, h + 0.05, z, 0.07);
};

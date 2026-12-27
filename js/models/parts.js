// 建築零件：門、窗、瓦屋頂、煙囪、旗子、花台……。小校舍、代表建築、地標共用。
import { TAU } from './kit.js';

export const P = {
  cream: '#fff0d2',
  butter: '#ffe7ae',
  peach: '#ffd9b8',
  blush: '#ffd6d9',
  milk: '#fffaf0',
  sky: '#dff1ff',
  mintw: '#dff6e6',
  trim: '#f2a45c',
  trimDark: '#d9813f',
  white: '#fffdf6',
  glass: '#6cc4ee',
  glass2: '#c4f0ff',
  gold: '#ffd257',
  step: '#f0c79a',
  brickA: '#f3a08f',
  brickB: '#ef8f86',
  coral: ['#f0705a', '#ea6152', '#f58a68', '#e85a55'],
  mint: ['#46cdb8', '#38bfae', '#62dcc4', '#2fb5a8'],
  lav: ['#c79bf0', '#b98aea', '#d8b0f7', '#ab80e2'],
  blue: ['#6aa8f2', '#5b98ea', '#83bbf8', '#4f8be0'],
  orange: ['#ffa04f', '#f79243', '#ffb469', '#f0853c'],
  rose: ['#ff8fb4', '#fb7ea8', '#ffa8c5', '#f2719c'],
  slate: ['#8fa6d8', '#8096cc', '#a6bae8', '#7389c2'],
  green: ['#6cc56f', '#5cb664', '#84d580', '#50a95c'],
  straw: ['#f2c46e', '#eab75d', '#f8d388', '#e0a94f'],
  terra: ['#f0875f', '#e87850', '#f79b74', '#df6c4c'],
};
const F = { back: false }; // 貼牆的薄板省掉背面
const FL = ['#ff8fbb', '#ffffff', '#ffd257', '#ffb3d1', '#ff7f7a'];

/** 圓拱窗：白框、藍玻璃、十字窗格、窗台。o.box＝窗下花台、o.shut＝百葉窗顏色、o.sq＝方窗、o.rim＝方窗外框比玻璃寬多少 */
export function win(k, x, y, z, w = 0.34, h = 0.52, o = {}) {
  const f = o.frame || P.white, g = o.glass || P.glass, e = o.rim ?? 0.14;
  if (o.sq) {
    k.box(f, x, y - e * 0.43, z, w + e, h + e * 0.93, 0.1, 0.04);
    k.brick(g, x, y, z + 0.035, w, h, 0.05, { c2: P.glass2, face: 1 });
  } else {
    k.arch(f, x, y - 0.06, z, w + 0.14, h + 0.14, 0.1, 0, 6, F);
    k.arch(g, x, y, z + 0.035, w, h, 0.05, 0, 5, { c2: P.glass2, face: 1 });
  }
  if (!o.bare && !k.lite) {
    k.brick(f, x, y, z + 0.06, 0.035, h * (o.sq ? 1 : 0.94), 0.03, { face: 1 });
    k.brick(f, x, y + h * 0.46, z + 0.06, w, 0.035, 0.03, { face: 1 });
  }
  if (o.shut) for (const s of [-1, 1]) k.brick(o.shut, x + s * (w / 2 + 0.15), y - 0.03, z + 0.02, 0.17, h * 0.92, 0.06);
  if (o.box) {
    k.box(typeof o.box === 'string' ? o.box : P.trim, x, y - 0.2, z + 0.12, w + 0.22, 0.15, 0.2, 0.05);
    k.brick('#5cc861', x, y - 0.09, z + 0.13, w + 0.12, 0.1, 0.15);
    if (k.lite) return void k.brick(FL[Math.round(x * 7 + 9) % 5], x, y, z + 0.16, w * 1.1, 0.09, 0.08);
    for (let i = 0; i < 4; i++) {
      k.bud(FL[(i + Math.round(x * 7) + 9) % 5], x + (i - 1.5) * w * 0.32, y + 0.03, z + 0.16, 0.078);
    }
  } else if (!o.nosill && !k.lite) k.brick(f, x, y - 0.11, z + 0.03, w + 0.2, 0.08, 0.15);
}
/** 圓拱門：外框、門板、窗洞、金門把、台階。o.awn＝小雨遮 */
export function door(k, x, z, c, o = {}) {
  const w = o.w || 0.56, h = o.h || 0.96, y = o.y || 0;
  k.arch(o.frame || P.trim, x, y, z, w + 0.24, h + 0.14, 0.16, 0.03, 7, F);
  k.arch(c, x, y, z + 0.05, w, h, 0.14, 0, 7, F);
  k.arch(P.glass, x, y + h * 0.52, z + 0.13, w * 0.5, h * 0.3, 0.03, 0, 5, { c2: P.glass2, face: 1 });
  if (k.lite) return;
  k.brick(o.frame || P.trim, x, y + 0.04, z + 0.125, 0.03, h * 0.42, 0.02);
  k.bud(P.gold, x + w * 0.3, y + h * 0.4, z + 0.15, 0.045);
  k.box(P.step, x, y - 0.02, z + 0.18, w + 0.42, 0.1, 0.34, 0.04);
  if (o.awn) awning(k, x, y + h + 0.1, z + 0.1, w + 0.5, o.awn);
}
/** 條紋雨遮，下緣一片片圓弧 */
export function awning(k, x, y, z, w, c, d = 0.42) {
  const n = Math.max(3, Math.round(w / 0.19)), s = w / n;
  for (let i = 0; i < n; i++) {
    const X = x - w / 2 + s * (i + 0.5), q = i % 2 ? P.white : c;
    k.brick(q, X, y - 0.02, z + d / 2, s, 0.05, d * 1.12, { rx: 0.5 });
    k.arch(q, X, y - 0.06, z + d - 0.02, s, 0.12, 0.045, 0, 3, { rz: Math.PI });
  }
}
/** 雙斜瓦頂：屋脊沿 x；w 長、d 深、h 高、over 出簷。wall＝山牆顏色 */
export function gable(k, x, y, z, w, d, h, c, o = {}) {
  const ov = o.over ?? 0.22, ew = w / 2 + (o.side ?? 0.14), ed = d / 2 + ov, drop = (h * ov) / (d / 2), hot = o.hot || 0;
  const rows = o.rows || 4, cols = o.cols || Math.round((ew * 2) / 0.38), th = 0.1;
  k.slab(o.wall || P.cream, x, y, z, [[-d / 2, -0.02], [d / 2, -0.02], [0, h]], w - 0.02, 0, { ry: Math.PI / 2 });
  for (const s of [1, -1]) {
    const F = (u, v) => {
      const q = Math.sin(v * Math.PI) * -hot;
      return [x + (u * 2 - 1) * ew * s, y - drop + (h + drop) * v + q + 0.05, z + s * ed * (1 - v)];
    };
    k.at(x, 0, z, kk => {
      const L = Math.hypot(ed, h + drop), a = Math.atan2(h + drop, ed);
      kk.brick(c[1], 0, y + (h - drop) / 2 - 0.03 - hot * 0.6, (s * ed) / 2, ew * 2 - 0.06, th * 0.7, L, { rx: s * a });
    });
    s > 0 ? k.tiles(c, F, cols, rows, { over: 0.45 }) : k.tiles(c, F, cols * 0.6, Math.max(2, rows - 2), { over: 0.3 }); // 背面少看到，瓦片放大省面數
    if (o.barge !== 0)
      for (const e of [-1, 1]) {
        const L = Math.hypot(ed, h + drop) + 0.06, a = Math.atan2(h + drop, ed);
        k.brick(o.barge || P.white, x + e * ew, y + (h - drop) / 2 - 0.04, z + (s * ed) / 2, 0.1, 0.16, L, { rx: s * a });
      }
  }
  k.rod(c[2], [x - ew - 0.05, y + h + 0.1, z], [x + ew + 0.05, y + h + 0.1, z], 0.1, 8);
  for (const e of [-1, 1]) k.ball(c[3], x + e * (ew + 0.05), y + h + 0.1, z, 0.125);
}
/** 四坡瓦頂；r＝屋脊長 */
export function hip(k, x, y, z, w, d, h, c, o = {}) {
  const ov = o.over ?? 0.24, W = w / 2 + ov, D = d / 2 + ov, r = (o.ridge ?? Math.max(0, w - d)) / 2 + 0.001, rows = o.rows || 4, up = o.up || 0;
  const curl = (u, v) => up * Math.pow(Math.abs(u * 2 - 1), 3) * (1 - v) ** 2, sag = v => (o.sag || 0) * Math.sin(v * Math.PI);
  for (const s of [1, -1]) {
    k.tiles(c, (u, v) => {
      const a = W + (r - W) * v;
      return [x + (u * 2 - 1) * a * s, y + h * v + curl(u, v) - sag(v), z + s * D * (1 - v)];
    }, v => (W * 2 * (1 - v * (1 - r / W))) / (s > 0 ? 0.37 : 0.62), s > 0 ? rows : Math.max(2, rows - 1), { over: 0.3, flat: 0.9, lift: 0.06 });
    k.tiles(
      c, (u, v) => [x + s * (W + (r - W) * v), y + h * v + curl(u, v) - sag(v), z - (u * 2 - 1) * D * (1 - v) * s], v => (D * 2 * (1 - v)) / 0.5, rows,
      { over: 0.3, out: [x, z], flat: 0.9, lift: 0.045 },
    );
  }
  // 簷口一圈厚邊：封住瓦片和屋身之間的空隙，從側面低角度看也是實的
  const n = up ? 4 : 1, edge = (u, a, b) => [x + a * 0.985, y + up * Math.abs(u * 2 - 1) ** 3 - 0.015, z + b * 0.985];
  for (const s of [-1, 1])
    for (let i = 0; i < n; i++) {
      const u = i / n, v = (i + 1) / n;
      k.rod(c[3], edge(u, (u * 2 - 1) * W, s * D), edge(v, (v * 2 - 1) * W, s * D), 0.075, 5);
      k.rod(c[3], edge(u, s * W, (u * 2 - 1) * D), edge(v, s * W, (v * 2 - 1) * D), 0.075, 5);
    }
  // 屋角的圓脊：蓋住兩面瓦片的接縫，屋角才不會像散開的羽毛
  if (o.rolls !== 0)
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const q = v => [x + sx * (W + (r - W) * v), y + h * v + curl(0, v) - sag(v) + 0.075, z + sz * D * (1 - v)], n = up || o.sag ? 3 : 1;
        for (let i = 0; i < n; i++) k.rod(c[2], q((i / n) * 0.98 - 0.03), q(((i + 1) / n) * 0.98), 0.085, 5);
        k.bud(c[2], ...q(-0.03), 0.1);
      }
  // 屋面底下的實心殼，避免從縫隙看穿
  const m = [[-W, -D], [W, -D], [W, D], [-W, D]].map(([a, b]) => [x + a * 0.97, y - 0.03, z + b * 0.97]),
    t = [[-r, 0], [r, 0]].map(([a]) => [x + a, y + h - 0.06, z]);
  k.at(0, 0, 0, kk => {
    const g = k.shell(m, t);
    kk.add(g, c[1]);
  });
  if (r > 0.05) k.rod(c[2], [x - r - 0.06, y + h + 0.05, z], [x + r + 0.06, y + h + 0.05, z], 0.1, 8);
  for (const e of r > 0.05 ? [-1, 1] : [0]) k.ball(o.fin || c[3], x + e * (r + 0.06), y + h + 0.07, z, 0.13);
}
/** 圓錐瓦頂 */
export function spire(k, x, y, z, r, h, c, o = {}) {
  const rows = o.rows || Math.max(3, Math.round(h / 0.34)), fl = o.flare ?? 0.16, R = v => (r * (1 - v + fl * (1 - v) ** 3)) / (1 + fl);
  k.cone(c[1], x, y, z, r * 0.95, h, 12);
  k.tiles(c, (u, v) => {
    const a = u * TAU;
    return [x + Math.cos(a) * R(v), y + h * v, z + Math.sin(a) * R(v)];
  }, v => Math.max(4, (TAU * r * (1 - v * 0.92)) / 0.46), rows, { closed: true, out: [x, z], over: 0.5 });
  k.ball(o.fin || P.gold, x, y + h + 0.05, z, o.finr || 0.11);
}
export function chimney(k, x, y, z, h = 0.6) {
  k.brick(P.brickA, x, y, z, 0.3, h, 0.3, { c2: '#f7b8a0' });
  k.box(P.white, x, y + h - 0.03, z, 0.4, 0.12, 0.4, 0.05);
  k.cyl(P.brickB, x, y + h + 0.06, z, 0.1, 0.08, 0.14, 6);
}
export function flag(k, x, y, z, c, h = 0.7, s = 1) {
  k.rod(P.white, [x, y, z], [x, y + h, z], 0.03, 5);
  k.bud(P.gold, x, y + h + 0.02, z, 0.055);
  k.slab(c, x + s * 0.24, y + h - 0.18, z, [[-0.22, -0.14], [-0.22, 0.14], [0.24, 0]], 0.04, 0, { ry: s < 0 ? Math.PI : 0 });
}
export function clock(k, x, y, z, r, o = {}) {
  const t = { rx: Math.PI / 2 };
  k.cyl(o.rim || P.trim, x, y - 0.05, z, r, r, 0.1, 12, t);
  k.cyl(P.white, x, y - 0.035, z + 0.035, r * 0.8, r * 0.8, 0.07, 12, t);
  k.brick('#7c5a43', x, y - 0.01, z + 0.08, 0.035, r * 0.6, 0.02);
  k.brick('#7c5a43', x + r * 0.2, y - 0.015, z + 0.08, r * 0.42, 0.035, 0.02);
}
/** 圓球盆栽 */
export function topiary(k, x, z, s = 1, c = '#8fdc5e') {
  k.at(x, 0, z, t => {
    t.lathe('#ee9f58', 0, 0, 0, [[0.13, 0], [0.18, 0.2], [0.21, 0.2], [0.21, 0.27], [0, 0.27]], 7, { c2: '#ffc98a' });
    t.rod('#a8613a', [0, 0.24, 0], [0, 0.42, 0], 0.035, 4);
    t.ball(c, 0, 0.62, 0, 0.25, { q: 8, c2: '#b9ee7a' });
    for (let i = 0; i < 4; i++) {
      const a = i * 2.4, h = 0.5 + (i % 3) * 0.1;
      t.bud('#ff9dbd', Math.cos(a) * 0.235, h, Math.sin(a) * 0.235, 0.045);
    }
  }, 0, s);
}
/** 牆上零星的凸磚 */
export function bricks(k, list, z, c = [P.brickA, '#f7b39c']) {
  list.forEach(([x, y, w = 0.26], i) => k.box(c[i % 2], x, y, z, w, 0.15, 0.06, 0.03));
}
/** 圓柱：柱身、柱頭、柱礎 */
export function column(k, x, y, z, h, r = 0.1, c = P.white) {
  k.cyl(c, x, y, z, r, r * 0.86, h, 8);
  k.brick(c, x, y - 0.01, z, r * 2.7, 0.08, r * 2.7);
  k.brick(c, x, y + h - 0.07, z, r * 2.7, 0.1, r * 2.7);
}
/** 三角楣 */
export function pediment(k, x, y, z, w, h, d, c, c2) {
  k.slab(c2 || P.white, x, y, z, [[-w / 2, 0], [w / 2, 0], [0, h]], d, 0.04);
  k.slab(c, x, y + h * 0.13, z + 0.035, [[-w * 0.36, 0], [w * 0.36, 0], [0, h * 0.62]], d, 0.01);
}

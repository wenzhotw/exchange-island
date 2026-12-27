// 輪廓工具：把 geo.js 的平面輪廓變成草皮、側牆、牆頂收邊、草叢邊
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const TAU = Math.PI * 2;
export const lin = hex => {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
};
export const mix3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const rng = seed => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
export const merge = list => mergeGeometries(list);

/** [x,z,x,z,…] 轉成 [[x,z],…] */
export const pts = r => {
  const o = [];
  for (let i = 0; i < r.length; i += 2) o.push([r[i], r[i + 1]]);
  return o;
};
export const area = p =>
  p.reduce((s, [x, z], i) => {
    const [a, b] = p[(i + 1) % p.length];
    return s + x * b - a * z;
  }, 0) / 2;
export function inside(p, x, z) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [a, b] = p[i],
      [d, e] = p[j];
    if (b > z !== e > z && x < ((d - a) * (z - b)) / (e - b) + a) c = !c;
  }
  return c;
}
/** 點到線段的距離 */
export function toSegment(x, z, [ax, az], [bx, bz]) {
  const dx = bx - ax,
    dz = bz - az,
    t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}

/** 磨掉海岸線上兩三個點的短折彎，大輪廓不縮也不移（Taubin 平滑：一進一退）；每個點最多動 limit */
export function calm(p, limit = 0.35, rounds = 5) {
  const n = p.length;
  let o = p.map(q => [...q]);
  for (let i = 0; i < rounds; i++)
    for (const k of [0.5, -0.53]) o = o.map((q, j) => q.map((v, c) => v + k * ((o[(j + n - 1) % n][c] + o[(j + 1) % n][c]) / 2 - v)));
  return o.map((q, j) => {
    const dx = q[0] - p[j][0],
      dz = q[1] - p[j][1],
      s = Math.min(1, limit / (Math.hypot(dx, dz) || 1));
    return [p[j][0] + dx * s, p[j][1] + dz * s];
  });
}
/** 轉角補點成圓弧、直線段抽掉多餘的點：近看圓、總面數又不增加 */
export function smooth(p) {
  const n = p.length,
    o = [];
  let skipped = false;
  p.forEach((b, i) => {
    const a = p[(i + n - 1) % n],
      c = p[(i + 1) % n],
      u = [a[0] - b[0], a[1] - b[1]],
      v = [c[0] - b[0], c[1] - b[1]];
    const cos = -(u[0] * v[0] + u[1] * v[1]) / ((Math.hypot(...u) || 1) * (Math.hypot(...v) || 1));
    if (cos > 0.9965 && !skipped) {
      skipped = true;
      return;
    }
    skipped = false;
    if (cos > 0.95) return o.push(b);
    const k = 0.34,
      s = [b[0] + u[0] * k, b[1] + u[1] * k],
      e = [b[0] + v[0] * k, b[1] + v[1] * k];
    o.push(s, [(s[0] + e[0]) / 4 + b[0] / 2, (s[1] + e[1]) / 4 + b[1] / 2], e);
  });
  return o;
}
/** 等距重新取樣，草叢邊要均勻的點才會一球一球的 */
export function resample(p, step) {
  const o = [],
    n = p.length;
  let L = 0;
  for (let i = 0; i < n; i++) L += Math.hypot(p[(i + 1) % n][0] - p[i][0], p[(i + 1) % n][1] - p[i][1]);
  const m = Math.max(8, Math.round(L / step)),
    d = L / m;
  let at = 0,
    next = 0;
  for (let i = 0; i < n; i++) {
    const a = p[i],
      b = p[(i + 1) % n],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6;
    while (next < at + l - 1e-6 && o.length < m) {
      const t = (next - at) / l;
      o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      next += d;
    }
    at += l;
  }
  return o;
}

/**
 * 輪廓線：每點有位置 x z、朝外法線 nx nz、沿線長度 u。
 * hole＝這圈是洞。呼叫端可以在點上標 off，表示這裡不蓋牆和收邊（國界、樓梯口）
 */
export function outline(p, hole = false) {
  const n = p.length,
    s = (area(p) > 0 ? 1 : -1) * (hole ? -1 : 1);
  let u = 0;
  const list = p.map(([x, z], i) => {
    const [ax, az] = p[(i + n - 1) % n],
      [bx, bz] = p[(i + 1) % n],
      l = Math.hypot(bx - ax, bz - az) || 1;
    const q = { x, z, nx: ((bz - az) / l) * s, nz: (-(bx - ax) / l) * s, u };
    u += Math.hypot(bx - x, bz - z);
    return q;
  });
  return { cw: s > 0, p: list, length: u };
}

export function mesh(pos, nor, col, uv, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** 沿輪廓放一串剖面。row(q, i) 回傳 [[往外, y, 法線往外, 法線往上, 顏色, v], …]；兩端都標 off 的那段略過 */
export function sweep({ p, cw }, row) {
  const pos = [],
    nor = [],
    col = [],
    uv = [],
    idx = [],
    n = p.length;
  let m = 0,
    edge = []; // 上下兩排位置相同＝硬稜線，中間不用補面
  p.forEach((q, i) => {
    const r = row(q, i);
    m = r.length;
    if (!i) edge = r.map((a, k) => k + 1 < m && a[0] === r[k + 1][0] && a[1] === r[k + 1][1]);
    for (const [o, y, no, ny, c, v] of r) {
      pos.push(q.x + q.nx * o, y, q.z + q.nz * o);
      nor.push(q.nx * no, ny, q.nz * no);
      col.push(...c);
      uv.push(q.u, v);
    }
  });
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    if (p[i].off && p[j].off) continue;
    for (let k = 0; k < m - 1; k++) {
      if (edge[k]) continue;
      const a = i * m + k,
        c = j * m + k;
      cw ? idx.push(a, c, a + 1, c, c + 1, a + 1) : idx.push(a, a + 1, c, c, a + 1, c + 1);
    }
  }
  return idx.length ? mesh(pos, nor, col, uv, idx) : null;
}

/** 草皮。rings＝[外圈, 洞, …]，每圈是 [[x,z],…] */
export function lid(rings, y, tint) {
  const v = r => r.map(([x, z]) => new THREE.Vector2(x, -z)),
    sh = new THREE.Shape(v(rings[0]));
  sh.holes = rings.slice(1).map(h => new THREE.Path(v(h)));
  const g = new THREE.ShapeGeometry(sh);
  g.rotateX(-Math.PI / 2);
  g.translate(0, y, 0);
  g.setAttribute(
    'color',
    new THREE.Float32BufferAttribute(
      Array.from({ length: g.attributes.position.count * 3 }, (_, i) => tint[i % 3]),
      3,
    ),
  );
  return g;
}
/** 灰泥側牆：由上到下三圈，底部稍微往外撇。uv.y＝離頂端的距離 */
export function skirt(line, y0, y1, slope, colors) {
  const c = colors.map(lin),
    h = y1 - y0;
  return sweep(line, () => [
    [0, y1, 1, 0.22, c[0], 0],
    [slope * 0.3, y1 - h * 0.45, 1, 0.22, c[1], h * 0.45],
    [slope, y0, 1, 0.22, c[2], h],
  ]);
}
/** 陸塊有多寬（面積 ÷ 周長 × 2）。收邊的粗細跟著它走，小島才不會只剩一圈邊 */
export function breadth(p) {
  let L = 0;
  for (let i = 0; i < p.length; i++) L += Math.hypot(p[(i + 1) % p.length][0] - p[i][0], p[(i + 1) % p.length][1] - p[i][1]);
  return (2 * Math.abs(area(p))) / (L || 1);
}

/**
    return SLAB.map(([o, h, no, ny, v]) => {
      const color = v > 0.7 ? side : v > 0.5 ? mix3(side, top, 0.45) : top;
      return [o * (o < 0 ? inner : outer), y + h * tall, no * grow, ny * grow, color, v];
    });
 * uv.y：0–.5 頂面、.5–.7 轉角、.7–1 側面（1＝下緣）
 */
const SLAB = [
  [-0.78, -0.02, -0.3, 0.95, 0],
  [-0.6, 0.24, -0.12, 0.99, 0.12],
  [-0.05, 0.38, 0.08, 1, 0.3],
  [0.5, 0.28, 0.34, 0.94, 0.48],
  [0.84, 0.05, 0.62, 0.78, 0.6],
  [0.84, 0.05, 0.95, 0.3, 0.72],
  [0.86, -0.34, 1, -0.05, 0.82],
  [0.64, -1.05, 0.95, -0.35, 1],
];
const SLAB_FAR = [SLAB[0], SLAB[4], SLAB[7]];
/**
 * 急彎的地方收邊能往外、往內伸多遠才不會自己折疊：相鄰兩點的法線在多遠處相交，就只能伸到那之前。
 * 結果寫在每個點的 out（往外）、into（往內）
 */
function reach({ p }) {
  const n = p.length,
    raw = p.map(() => [9, 9]);
  for (let i = 0; i < n; i++)
    for (let k = 1; k <= 4; k++) {
      const a = p[i],
        b = p[(i + k) % n],
        dx = b.x - a.x,
        dz = b.z - a.z,
        d = Math.hypot(dx, dz) || 1e-6,
        turn = ((b.nx - a.nx) * dx + (b.nz - a.nz) * dz) / d;
      if (Math.abs(turn) < 1e-4) continue;
      const side = turn < 0 ? 0 : 1; // 0＝往外會相交，1＝往內
      for (let j = 0; j <= k; j++) raw[(i + j) % n][side] = Math.min(raw[(i + j) % n][side], (d / Math.abs(turn)) * 0.9);
    }
  const soft = (i, s) => Math.min(raw[i][s], (raw[(i + n - 1) % n][s] + raw[i][s] + raw[(i + 1) % n][s]) / 3);
  p.forEach((q, i) => ((q.out = soft(i, 0)), (q.into = soft(i, 1))));
}
/** far＝遠景版，剖面只留 3 排，面數約三分之一 */
export function coping(line, y, r, [deep, light], seed, grow = 1, far = false) {
  const a = lin(deep),
    b = lin(light),
    ph = rng(seed * 131 + 7)() * 6,
    red = [1, 0.8, 0.84]; // 側面比頂面深一階、偏紅，兩個面一眼就分得開
  if (line.p[0].out === undefined) reach(line);
  return sweep(line, q => {
    const wave = (f, p) => Math.sin(q.u * f + ph * p),
      t = 0.62 + 0.26 * wave(0.31, 1) + 0.14 * wave(0.87, 2),
      top = mix3(a, b, Math.max(0, Math.min(1, t))),
      side = mix3(a, b, 0.1 + 0.16 * wave(0.43, 3) ** 2).map((v, i) => v * red[i]);
    // 內緣、外緣、高度各自慢慢變化，像一塊塊手工疊的石頭
    const inner = r * (1 + 0.1 * wave(0.52, 1.7) + 0.06 * wave(1.27, 2.9)),
      outer = r * (1 + 0.08 * wave(0.41, 4.1) + 0.05 * wave(1.05, 5.3)),
      tall = r * (1 + 0.07 * wave(0.66, 3.3));
    return (far ? SLAB_FAR : SLAB).map(([o, h, no, ny, v]) => [
      o < 0 ? Math.max(o * inner, -q.into) : Math.min(o * outer, q.out),
      y + h * tall,
      no * grow,
      ny * grow,
      v > 0.7 ? side : v > 0.5 ? mix3(side, top, 0.45) : top,
      v,
    ]);
  });
}

/** 高地牆頂的草垂邊。這裡只放一條平滑的帶子，一個一個的半圓由 materials.js 的 lip 剪出來。uv＝(沿邊長度, 離牆頂往下多少) */
export function overhang(line, y, tint) {
  const c = (hex, k = 1) => lin(hex).map((v, i) => v * tint[i] * k),
    top = c('#7fdc6a'),
    front = c('#8fe56c'),
    low = c('#54c062');
  return sweep(line, () => [
    [-0.7, y + 0.012, 0, 1, top, -0.6],
    [0.02, y + 0.07, 0.1, 1, top, -0.1],
    [0.3, y - 0.04, 0.8, 0.7, front, 0.08],
    [0.36, y - 0.36, 1, 0.1, front, 0.4],
    [0.3, y - 0.78, 1, -0.2, low, 0.82],
  ]);
}

/** 沿一串點 [[x,y,z],…] 的圓管，轉折處連續不斷開。回傳沒有 uv 的幾何，可以直接丟進 Kit */
export function tube(p, r, seg = 6) {
  const pos = [],
    nor = [],
    idx = [],
    T = new THREE.Vector3(),
    A = new THREE.Vector3(),
    B = new THREE.Vector3(),
    up = new THREE.Vector3(0, 1, 0);
  p.forEach((q, i) => {
    const a = p[Math.max(0, i - 1)],
      b = p[Math.min(p.length - 1, i + 1)];
    T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    A.crossVectors(T, up).normalize();
    B.crossVectors(A, T);
    for (let k = 0; k < seg; k++) {
      const c = Math.cos((k / seg) * TAU),
        s = Math.sin((k / seg) * TAU),
        n = [A.x * c + B.x * s, A.y * c + B.y * s, A.z * c + B.z * s];
      pos.push(q[0] + n[0] * r, q[1] + n[1] * r, q[2] + n[2] * r);
      nor.push(...n);
      if (i === p.length - 1) continue;
      const j = i * seg + k,
        m = i * seg + ((k + 1) % seg);
      idx.push(j, j + seg, m, m, j + seg, m + seg);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

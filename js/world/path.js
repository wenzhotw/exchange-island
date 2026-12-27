// 走的路：步道與踏石、拱橋、浮標、木階梯
import * as THREE from 'three';
import { C } from './palette.js';
import { TAU, lin, mesh, tube } from './shape.js';

const dist = (a, b) => Math.hypot(b[0] - a[0], b[2] - a[2]);
const length = q => q.reduce((t, a, k) => (k ? t + dist(q[k - 1], a) : 0), 0);

/** 踏石：略不規則的扁圓石，邊緣磨斜。兩種形狀輪流用 */
function pebble(seed) {
  const N = 14,
    r = i => 1 + 0.06 * Math.sin((i / N) * TAU * 2 + seed) + 0.04 * Math.sin((i / N) * TAU * 3 + seed * 2),
    pos = [],
    idx = [];
  for (const [k, y] of [
    [1, 0],
    [0.97, 0.7],
    [0.82, 1],
  ])
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU;
      pos.push(Math.cos(a) * r(i) * k, y, Math.sin(a) * r(i) * k);
    }
  pos.push(0, 1.05, 0);
  const c = N * 3;
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    for (let q = 0; q < 2; q++) idx.push(q * N + i, (q + 1) * N + i, q * N + j, q * N + j, (q + 1) * N + i, (q + 1) * N + j);
    idx.push(2 * N + i, c, 2 * N + j);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const STONE = [pebble(1), pebble(4)];
const stone = (kit, x, y, z, ry, k) =>
  kit.add(STONE[k % 2], C.stone, x, y, z, { ry, sx: 0.66 + (k % 3) * 0.07, sz: 0.47 + (k % 4) * 0.035, sy: 0.13, c2: C.stoneLight });

/**
 * 路面：近看只有踏石旁一圈被踩淡的草，遠看變成奶油色的路（見 materials.js 的 trail）。
 * uv＝(離最近一端的距離 ÷ 半寬, 離中線 -1..1)，兩端由著色器磨成圓頭；兩頭各延長一點，伸進圓盤和樓梯底下
 */
function ribbon(line, w) {
  const stretch = (a, b, d) => {
    const l = dist(a, b) || 1;
    return [a[0] + ((a[0] - b[0]) / l) * d, a[1], a[2] + ((a[2] - b[2]) / l) * d];
  };
  const p = [stretch(line[0], line[1], 1), ...line, stretch(line.at(-1), line.at(-2), 1)],
    total = length(p);
  const pos = [],
    nor = [],
    col = [],
    uv = [],
    idx = [],
    c = lin(C.path),
    n = p.length;
  let u = 0;
  p.forEach(([x, y, z], i) => {
    const a = p[Math.max(0, i - 1)],
      b = p[Math.min(n - 1, i + 1)],
      l = dist(a, b) || 1,
      nx = (((b[2] - a[2]) / l) * w) / 2,
      nz = ((-(b[0] - a[0]) / l) * w) / 2;
    if (i) u += dist(p[i - 1], p[i]);
    pos.push(x + nx, y, z + nz, x - nx, y, z - nz);
    nor.push(0, 1, 0, 0, 1, 0);
    col.push(...c, ...c);
    const end = Math.min(u, total - u) / (w / 2);
    uv.push(end, 1, end, -1);
    if (i < n - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  });
  return mesh(pos, nor, col, uv, idx);
}
/** 沿路擺踏石，左右微微錯開；busy(x, z) 為真的地方（圓盤底下）不擺 */
function stones(kit, p, seed, busy, laid) {
  let u = 0,
    next = 0.5,
    k = seed;
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1],
      b = p[i],
      dx = b[0] - a[0],
      dz = b[2] - a[2],
      l = Math.hypot(dx, dz) || 1;
    for (; next <= u + l; next += 1.62) {
      const t = (next - u) / l,
        s = k++ % 2 ? 0.22 : -0.22,
        x = a[0] + dx * t - (dz / l) * s,
        z = a[2] + dz * t + (dx / l) * s;
      if (busy(x, z) || laid.some(o => Math.hypot(o[0] - x, o[1] - z) < 1.15)) continue; // 兩段路重疊的地方不重複擺
      laid.push([x, z]);
      stone(kit, x, a[1] - 0.02, z, -Math.atan2(dz, dx) + ((k % 5) - 2) * 0.1, k);
    }
    u += l;
  }
}

/** 低矮的木拱橋：橋身細、欄杆矮，不搶後面建築的戲 */
const POST = new THREE.CylinderGeometry(0.06, 0.06, 0.42, 5, 1, true).translate(0, 0.21, 0);
function bridge(kit, q, H, [railA, railB]) {
  const n = q.length - 1,
    L = length(q),
    rise = Math.min(0.95, 0.34 + L * 0.035),
    W = 1.35;
  const arc = q.map((a, k) => [a[0], H + 0.06 + Math.sin((k / n) * Math.PI) ** 0.7 * rise, a[2]]);
  // 每個點的左右方向，轉角取平均，兩側欄杆才連得起來
  const side = arc.map((_, k) => {
    const a = arc[Math.max(0, k - 1)],
      b = arc[Math.min(n, k + 1)],
      l = dist(a, b) || 1;
    return [-(b[2] - a[2]) / l, (b[0] - a[0]) / l];
  });
  arc.forEach((a, k) => {
    if (k === n) return;
    const b = arc[k + 1],
      dx = b[0] - a[0],
      dy = b[1] - a[1],
      dz = b[2] - a[2],
      f = Math.hypot(dx, dz),
      l = Math.hypot(f, dy);
    const ry = -Math.atan2(dz, dx),
      rz = Math.atan2(dy, f),
      N = Math.max(2, Math.round(l / 0.42));
    for (let u = 0; u < N; u++) {
      const t = (u + 0.5) / N;
      kit.brick((u + k) % 2 ? '#f2ab64' : '#ffc583', a[0] + dx * t, a[1] + dy * t - 0.06, a[2] + dz * t, (l / N) * 0.9, 0.12, W, { ry, rz });
    }
  });
  for (const d of [-W / 2, W / 2]) {
    const line = arc.map((a, k) => [a[0] + side[k][0] * d, a[1] + 0.42, a[2] + side[k][1] * d]);
    kit.add(tube(line, 0.055), railA);
    line.forEach(([x, y, z], k) => {
      const end = k === 0 || k === n;
      if (end) {
        kit.cyl(railB, x, y - 0.52, z, 0.1, 0.09, 0.56, 7);
        kit.ball(railA, x, y + 0.1, z, 0.13);
      } else if (k % 2 === 0 && k < n - 1) kit.add(POST, railB, x, y - 0.42, z);
    });
  }
}

/** 所有步道。kit＝踏石、span＝橋與浮標、rail＝欄杆的兩個顏色；回傳路面幾何 */
export function trails(kit, span, segs, H, busy, rail) {
  const land = [],
    laid = [];
  let buoy = 0;
  for (const s of segs) {
    const p = [];
    for (let i = 0; i < s.length; i += 3) p.push([s[i], H + 0.04, s[i + 1], s[i + 2]]);
    for (let i = 0; i < p.length;) {
      let j = i;
      while (j + 1 < p.length && p[j + 1][3] === p[i][3]) j++; // 同一種地面（陸 0／海 1）連成一段
      if (!p[i][3]) {
        const q = p.slice(i, j + 1);
        if (q.length > 1) {
          land.push(ribbon(q, 1.9));
          stones(kit, q, i, busy, laid);
        }
      } else {
        const q = p.slice(Math.max(0, i - 2), Math.min(p.length, j + 3));
        if (length(q) < 22) bridge(span, q, H, rail);
        else for (let k = 1; k < q.length - 1; k += 2) span.ball(buoy++ % 2 ? '#fff' : C.coral, q[k][0], 0.12, q[k][2], 0.5, { sy: 0.75 });
      }
      i = j + 1;
    }
  }
  return land;
}

/**
 * 木階梯：五階寬木板，往下微微外張，腳下的踏石由步道接手。
 * x, z＝平台邊緣上的點；a＝下樓方向（0 朝南）；y0、y1＝下層與上層地面高度
 */
export function stairs(kit, x, z, a, y0, y1) {
  const n = 5,
    h = (y1 - y0) / n,
    run = 0.46,
    tone = ['#ffbc78', '#ffc98a'];
  kit.at(
    x,
    0,
    z,
    k => {
      for (let i = 0; i < n; i++) {
        const w = 2.25 + i * 0.13,
          top = y1 + 0.06 - i * h,
          zc = -0.32 + run * (i + 0.5);
        k.box('#ee9450', 0, y0 - 0.05, zc, w - 0.16, top - y0 - 0.06, run + 0.02, 0.04);
        k.box(tone[i % 2], 0, top - 0.13, zc + 0.05, w, 0.15, run + 0.16, 0.06);
        for (const s of [-0.33, 0.33]) k.brick('#dc8646', s * w, top + 0.012, zc + 0.05, 0.03, 0.012, run + 0.06); // 木板接縫
      }
    },
    a,
  );
}

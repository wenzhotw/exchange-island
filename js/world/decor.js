// 牆面裝飾：飽滿的星星、寶石、花。亮面由 materials.js 的 shine 加上
import * as THREE from 'three';
import { C } from './palette.js';
import { lin, mix3 } from './shape.js';

/** 平的一面貼牆、中間鼓起來的形狀。radius(角度) 決定輪廓 */
function puffy(radius, seg, bulge) {
  const pos = [0, 0, bulge],
    idx = [],
    rings = [
      [0.52, 0.94],
      [0.88, 0.62],
      [1, 0],
    ];
  for (const [k, z] of rings)
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2,
        r = radius(a) * k;
      pos.push(Math.cos(a + Math.PI / 2) * r, Math.sin(a + Math.PI / 2) * r, bulge * z);
    }
  for (let i = 0; i < seg; i++) {
    const j = (i + 1) % seg;
    idx.push(0, 1 + i, 1 + j);
    for (let q = 0; q < rings.length - 1; q++) {
      const a = 1 + q * seg + i,
        b = 1 + q * seg + j;
      idx.push(a, a + seg, b, b, a + seg, b + seg);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** 切面寶石：桌面最亮，六個冠面和六個底面深淺相間，稜線留一條淺邊 */
function jewel([deep, light]) {
  const a = lin(deep),
    b = lin(light),
    pos = [],
    col = [],
    N = 6,
    at = (r, y, i, off = 0) => {
      const t = ((i + off) / N) * Math.PI * 2;
      return [Math.cos(t) * r, y, Math.sin(t) * r * 0.62];
    };
  const tri = (p, c) => p.forEach((v, i) => (pos.push(...v), col.push(...(Array.isArray(c[0]) ? c[i] : c))));
  for (let i = 0; i < N; i++) {
    const tone = 0.08 + 0.42 * (((i * 5) % 3) / 2),
      crown = mix3(a, b, tone),
      edge = mix3(crown, [1, 1, 1], 0.38),
      base = mix3(a, b, tone * 0.45).map((v, k) => v * [1, 0.86, 0.92][k]);
    tri([[0, 0.52, 0], at(0.58, 0.5, i + 1), at(0.58, 0.5, i)], b);
    tri([at(0.58, 0.5, i), at(0.58, 0.5, i + 1), at(1, 0.12, i)], [edge, edge, crown]);
    tri([at(0.58, 0.5, i + 1), at(1, 0.12, i + 1), at(1, 0.12, i)], [edge, crown, crown]);
    tri([at(1, 0.12, i), at(1, 0.12, i + 1), [0, -0.86, 0]], [edge, base, base]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
const SHAPE = {
  star: puffy(a => 0.62 + 0.38 * ((1 + Math.cos(a * 5)) / 2) ** 1.15, 30, 0.38),
  flower: puffy(a => 0.62 + 0.38 * Math.abs(Math.cos(a * 2.5)) ** 0.7, 30, 0.34),
};

/** 沿著一圈牆，每隔 gap 挑一處夠直、面向鏡頭的牆面放一顆；裝飾保持平面朝外，不跟著牆彎 */
export function jewels(kit, line, y, size, { gem: kind, jewel: tones }, gap, seed, skip = () => false) {
  const { p } = line,
    n = p.length,
    stones = tones.map(jewel);
  let last = -gap * 0.6,
    k = seed;
  p.forEach((q, i) => {
    if (q.off || q.u - last < gap || q.nz < 0.58 || skip(q.x, q.z)) return;
    const near = [-3, -2, -1, 1, 2, 3].map(d => p[(i + d + n) % n]);
    if (near.some(o => o.off || (Math.hypot(o.x - q.x, o.z - q.z) < 2.2 && o.nx * q.nx + o.nz * q.nz < 0.93))) return;
    last = q.u;
    k++;
    const s = size * (0.92 + (k % 3) * 0.08),
      o = { ry: Math.atan2(q.nx, q.nz), sx: s, sy: s, sz: s },
      at = [q.x + q.nx * 0.3, y, q.z + q.nz * 0.3],
      [deep, light] = tones[k % tones.length];
    if (kind === 'gem') kit.add(stones[k % stones.length], null, ...at, { ...o, rz: ((k % 3) - 1) * 0.12 });
    else kit.add(SHAPE[kind], deep, ...at, { ...o, c2: light, rz: ((k % 3) - 1) * 0.14 });
    if (kind === 'flower') kit.ball(C.yellow, at[0] + q.nx * s * 0.3, y, at[2] + q.nz * s * 0.3, s * 0.26);
  });
}

// 高地後方的灌木叢：兩三叢大小不一的圓丘，不圍一圈。每座島一個 InstancedMesh，遠近換面數。
import * as THREE from 'three';
import { bush } from './materials.js';
import { lin, rng } from './shape.js';

/** 圓丘：表面有柔和的起伏，頂點色由下往上變亮 */
function mound(w, h) {
  const g = new THREE.SphereGeometry(1, w, h, 0, Math.PI * 2, 0, 1.95),
    p = g.attributes.position,
    col = [],
    a = lin('#3bb064'),
    b = lin('#8be274');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      k = 1 + 0.05 * Math.sin(Math.atan2(z, x) * 5) * (1 - y * y) + 0.03 * Math.sin(y * 7);
    p.setXYZ(i, x * k, y, z * k);
    const t = Math.min(1, Math.max(0, y * 0.75 + 0.25)) ** 1.2;
    col.push(...a.map((v, q) => v + (b[q] - v) * t));
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
const LOD = [mound(14, 8), mound(9, 5), mound(6, 3)];
const all = [];

/** list＝[[x, y, z, 半徑, 高度比例, 亮度], …]，tint＝這座島的草色 */
export function hedge(group, list, tint) {
  if (!list.length) return;
  const m = new THREE.InstancedMesh(LOD[1], bush, list.length),
    M = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    c = new THREE.Color();
  list.forEach(([x, y, z, r, tall, k], i) => {
    M.compose(new THREE.Vector3(x, y, z), Q.setFromAxisAngle(up, i * 2.4), new THREE.Vector3(r, r * tall, r * 0.92));
    m.setMatrixAt(i, M);
    m.setColorAt(i, c.setRGB(...tint.map(v => (0.6 + 0.4 * v) * k))); // 灌木比草皮深、偏冷，只帶一點島的草色
  });
  m.receiveShadow = true;
  m.matrixAutoUpdate = false;
  m.computeBoundingSphere();
  group.add(m);
  all.push(m);
}
/** 高地後緣堆兩三叢灌木，每叢中間大、兩側小；其他地方留給草垂邊。free(x, z, r) 為假的地方跳過 */
export function clumps(line, y, seed, free) {
  const rand = rng(seed * 57 + 11),
    back = line.p.filter(q => !q.off && q.nz < -0.1),
    out = [];
  const count = Math.min(3, Math.max(1, Math.round(line.length / 34)));
  for (let c = 0; c < count && back.length; c++) {
    const mid = back[Math.floor(((c + 0.25 + rand() * 0.5) / count) * back.length)],
      half = 2 + rand() * 1.6;
    for (let u = -half; u <= half;) {
      const t = 1 - Math.abs(u) / (half + 0.8), // 越靠中間越大
        r = 0.55 + t * (0.75 + rand() * 0.45),
        q = line.p.find(o => o.u >= (((mid.u + u) % line.length) + line.length) % line.length) || mid,
        x = q.x - q.nx * r * (0.5 + rand() * 0.4),
        z = q.z - q.nz * r * (0.5 + rand() * 0.4);
      if (!q.off && free(x, z, r)) out.push([x, y - 0.1, z, r, 0.78 + rand() * 0.25, 0.92 + rand() * 0.16]);
      u += r * 1.15;
    }
  }
  return out;
}

/** 依鏡頭距離換面數。eye＝鏡頭位置 */
export function tickHedges(eye, d) {
  for (const m of all) {
    const s = m.boundingSphere,
      far = Math.max(0, Math.hypot(eye.x - m.matrixWorld.elements[12] - s.center.x, eye.y, eye.z - m.matrixWorld.elements[14] - s.center.z) - s.radius);
    const g = LOD[d > 330 || far > 170 ? 2 : far < 45 ? 0 : 1];
    if (m.geometry !== g) m.geometry = g;
  }
}

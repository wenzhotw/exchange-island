// 海上的小東西：帆船和海豚。只在空的海面上，數量很少；拉遠時放大一點才看得到。
import * as THREE from 'three';
import { toy } from './materials.js';
import { TAU, lin } from './shape.js';
import { Kit } from '../models/kit.js';

/** 帆船。帆吃實例色，船身用頂點色 +2 避開（見 materials.js） */
function sailboat() {
  const k = new Kit();
  k.add(new THREE.SphereGeometry(1, 12, 5, 0, TAU, Math.PI * 0.5, Math.PI * 0.4), '#ff8a6b', 0, 0.42, 0, { sx: 1.5, sy: 0.62, sz: 0.62, c2: '#ffd9b8' });
  k.add(new THREE.CylinderGeometry(1, 1, 0.12, 12), '#fff6e4', 0, 0.42, 0, { sx: 1.52, sz: 0.64 });
  k.cyl('#c98a55', 0.1, 0.4, 0, 0.05, 0.04, 2.7, 5);
  k.ball('#ffd257', 0.1, 3.15, 0, 0.12, { q: 6 });
  const fixed = k.geometry(),
    c = fixed.attributes.color;
  for (let i = 0; i < c.count; i++) c.setX(i, c.getX(i) + 2);
  const cloth = new Kit();
  cloth.slab(
    '#ffffff',
    0,
    0,
    0,
    [
      [0, 0.72],
      [0, 2.95],
      [-0.62, 1.85],
      [-1.3, 0.8],
    ],
    0.14,
    0.05,
  );
  cloth.slab(
    '#ffffff',
    0,
    0,
    0,
    [
      [0.2, 0.72],
      [1.25, 0.74],
      [0.85, 1.55],
      [0.2, 2.5],
    ],
    0.14,
    0.05,
  );
  const g = new Kit();
  g.add(fixed, null).add(cloth.geometry(), null);
  return g.geometry();
}

/** 海豚：沿一段弧線掃出來的身體，背藍肚白 */
function dolphin() {
  const pos = [],
    col = [],
    idx = [],
    N = 9,
    S = 8,
    back = lin('#5fa6ea'),
    belly = lin('#f4fbff'),
    fat = [0.02, 0.13, 0.27, 0.36, 0.37, 0.31, 0.22, 0.12, 0.06];
  for (let i = 0; i < N; i++) {
    const a = -0.95 + (i / (N - 1)) * 1.9,
      cx = -Math.sin(a) * 1.5,
      cy = Math.cos(a) * 1.5 - 1.5;
    for (let j = 0; j < S; j++) {
      const t = (j / S) * TAU,
        up = Math.sin(t) * fat[i];
      pos.push(cx - Math.sin(a) * up, cy + Math.cos(a) * up, Math.cos(t) * fat[i] * 0.85);
      col.push(...(Math.sin(t) < -0.35 ? belly : back));
      if (i < N - 1) {
        const p = i * S + j,
          q = i * S + ((j + 1) % S);
        idx.push(p, q, p + S, q, q + S, p + S);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const k = new Kit();
  k.add(g, null);
  k.cone('#4f97e0', -0.12, 0.26, 0, 0.17, 0.42, 6, { rz: 0.5, sz: 0.4 });
  for (const s of [-1, 1]) {
    k.ball('#4f97e0', 0.45, -0.32, s * 0.36, 0.2, { q: 7, sx: 0.9, sy: 0.3, sz: 1.2, rz: 0.6, rx: s * 0.5 });
    k.ball('#4f97e0', -1.26, -0.68, s * 0.2, 0.2, { q: 7, sx: 0.8, sy: 0.3, sz: 1.3 });
    k.ball('#3a3350', 0.92, -0.24, s * 0.2, 0.045, { q: 6 });
  }
  return k.geometry();
}

const CYCLE = 7; // 海豚每隔幾秒跳一次
/** boats、pods＝海面上的點 [[x, z], …] */
export function buildSealife(scene, boats, pods) {
  const M = new THREE.Matrix4(),
    P = new THREE.Vector3(),
    Q = new THREE.Quaternion(),
    E = new THREE.Euler(0, 0, 0, 'YXZ'),
    S = new THREE.Vector3();
  const swarm = (geo, n) => {
    const m = new THREE.InstancedMesh(geo, toy, n);
    m.frustumCulled = false;
    m.receiveShadow = false;
    scene.add(m);
    return m;
  };
  const ships = swarm(sailboat(), boats.length),
    jumpers = swarm(dolphin(), pods.length * 2);
  boats.forEach((_, i) => ships.setColorAt(i, new THREE.Color(['#ffffff', '#ffe08a', '#ffc3da', '#bfe9ff', '#d3f5c6'][i % 5])));
  return (t, d) => {
    const big = Math.min(4.4, Math.max(1.15, d / 105)),
      lean = Math.min(0.72, Math.max(0, (d - 90) / 330));
    boats.forEach(([x, z], i) => {
      const a = t * 0.035 + i * 2.1,
        left = i % 2;
      P.set(x + Math.cos(a) * 3, Math.sin(t * 0.9 + i) * 0.06 * big - 0.12 * big, z + Math.sin(a) * 1.6);
      // 全景是俯視：把船身往鏡頭側傾，帆永遠斜斜地面向鏡頭。朝左的船轉了半圈，所以傾的方向相反
      Q.setFromEuler(E.set(Math.sin(t * 0.8 + i) * 0.04 + (left ? -lean : lean), left ? 0.25 : Math.PI - 0.25, Math.sin(t * 0.7 + i * 2) * 0.05));
      ships.setMatrixAt(i, M.compose(P, Q, S.setScalar(big)));
    });
    pods.forEach(([x, z], i) => {
      for (const j of [0, 1]) {
        const w = ((t + i * 2.3 + j * 0.45 + 0.75) % CYCLE) / 2.1,
          up = w < 1 ? Math.sin(w * Math.PI) : -1, // 一次跳 2.1 秒，其他時間在水裡
          s = big * (j ? 1 : 1.35);
        P.set(x + (w - 0.5) * 3.4 * s + j * 1.4 * s, (up * 1.25 - 0.25) * s - (up < 0 ? 9 : 0), z + j * 1.7 * s);
        Q.setFromEuler(E.set(0, 0, 0.95 - w * 1.9));
        jumpers.setMatrixAt(i * 2 + j, M.compose(P, Q, S.setScalar(s)));
      }
    });
    ships.instanceMatrix.needsUpdate = jumpers.instanceMatrix.needsUpdate = true;
  };
}

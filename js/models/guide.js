// 導覽員：台灣藍鵲（原創造型）。會跳到被點選的學校旁邊。
// 辨識重點：頭到胸全黑、寶藍身體、紅喙紅腳、黃眼，尾巴比身體長，藍底、黑帶、白尾端，兩側的尾羽一節一節變短。
// 身體朝左前方、頭轉向鏡頭，長尾巴甩在右後上方。站在學校左邊時，把 scale.x 乘 -1 就會鏡射。
import * as THREE from 'three';
import { Kit, rgb, mix } from './kit.js';
import { P } from './parts.js';

const BLUE = '#2f7bea', BLUE2 = '#6fb2ff', DEEP = '#2560c4', INK = '#2b3350', INK2 = '#4b5680', RED = '#f8483f', RED2 = '#ff8064';

/** 身體：沿著軸線的水滴形，胸前黑、背上寶藍、肚子淺藍，顏色直接畫在頂點上，邊界是柔的 */
function body() {
  const pr = [[0, 0], [0.16, 0.05], [0.33, 0.2], [0.47, 0.45], [0.55, 0.75], [0.56, 1], [0.5, 1.25], [0.37, 1.45], [0.21, 1.56], [0, 1.6]];
  const g = new THREE.LatheGeometry(pr.map(p => new THREE.Vector2(...p)), 26), A = g.attributes.position, col = [];
  const [ink, blue, blue2, pale] = [INK, BLUE, BLUE2, '#bfe0ff'].map(rgb),
    soft = (a, b, v) => {
      const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
      return t * t * (3 - 2 * t);
    };
  for (let i = 0; i < A.count; i++) {
    const y = A.getY(i), z = A.getZ(i), under = soft(-0.05, 0.38, z), chest = soft(1.0, 1.16, y + z * 0.32);
    col.push(...mix(mix(mix(blue, blue2, (1 - y / 1.6) * 0.35), pale, under), ink, chest));
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
/** 一根尾羽：藍、黑帶、白尾端，微微往上彎 */
function feather(k, len, w, blue) {
  const parts = [[0, len * 0.5, blue], [len * 0.5, len * 0.8, blue], [len * 0.8, len * 0.88, INK], [len * 0.88, len, '#ffffff']];
  for (const [a, b, c] of parts) {
    const m = (a + b) / 2, lift = v => (v / 2.4) ** 2 * 0.34, slope = Math.atan2(lift(b) - lift(a), b - a), wide = w * (0.75 + (0.35 * m) / len);
    k.box(c, 0, lift(m) - 0.035, -m, wide, 0.075, b - a + 0.03, 0.034, { rx: slope });
  }
  k.ball('#ffffff', 0, (len / 2.4) ** 2 * 0.34, -len, w * 0.54, { sy: 0.34, sz: 0.7, q: 8 });
}

export function makeGuide() {
  const all = new Kit();
  all.at(0, 0, 0, k => {
    // 腳：紅色，看得見一截腿
    for (const s of [-1, 1]) {
      k.rod(RED, [s * 0.17, 0.02, 0.04], [s * 0.15, 0.46, -0.04], 0.055, 7);
      for (const a of [-0.55, 0, 0.55]) k.ball(RED, s * 0.17 + Math.sin(a) * 0.13, 0.04, 0.06 + Math.cos(a) * 0.13, 0.055, { sy: 0.7, sz: 1.7, ry: a, q: 7 });
    }
    k.at(0, 0.48, -0.42, t => t.add(body(), null), 0, 1, 0.74); // 身體往前上方斜
    // 尾巴：中間兩根最長，兩側一節一節變短
    k.at(0, 0.66, -0.42, t => {
      for (const [i, len] of [[-2, 1.15], [2, 1.15], [-1, 1.65], [1, 1.65], [0, 2.25]]) {
        t.at(i * 0.07, -Math.abs(i) * 0.035, 0, f => feather(f, len, 0.23, i % 2 ? BLUE2 : BLUE), -i * 0.17);
      }
    }, 0, 1, 0.42);
    // 收著的翅膀：深藍羽片，邊緣白
    k.at(0.5, 1.0, 0.0, w => {
      w.ball(BLUE, 0, 0, 0, 0.42, { sx: 0.3, sy: 0.68, sz: 1.15, q: 14, c2: BLUE2 });
      w.ball(DEEP, 0.02, -0.12, -0.36, 0.3, { sx: 0.26, sy: 0.42, sz: 1.35, q: 10 });
      w.ball('#ffffff', 0.015, -0.2, -0.72, 0.12, { sx: 0.4, sy: 0.5, sz: 1, q: 8 });
    }, 0.12, 1, 0.5, 0.16);
    // 舉起來的翅膀，拿著導覽旗
    k.at(-0.42, 1.18, 0.12, w => {
      w.ball(BLUE, -0.26, 0.16, 0, 0.38, { sx: 1.15, sy: 0.42, sz: 0.68, q: 14, rz: -0.7, c2: BLUE2 });
      w.ball(DEEP, -0.5, 0.42, -0.02, 0.24, { sx: 1.2, sy: 0.34, sz: 0.62, q: 10, rz: -0.9 });
      w.ball('#ffffff', -0.63, 0.62, -0.02, 0.1, { sy: 1.2, sz: 0.8, q: 8 });
      w.rod('#d98a4e', [-0.6, 0.2, 0.1], [-0.72, 1.32, 0.1], 0.032, 6);
      w.ball(P.gold, -0.72, 1.34, 0.1, 0.06, { q: 7 });
      w.slab('#ff8a4a', -0.98, 1.1, 0.1, [[0.24, -0.16], [0.27, 0.17], [-0.26, 0.02]], 0.05, 0.01, { c2: '#ffb066' });
    });
    // 頭：全黑，轉向鏡頭
    k.at(0, 1.62, 0.42, h => {
      h.ball(INK, 0, 0, 0, 0.56, { sy: 0.92, q: 24, c2: INK2 });
      h.ball(INK, 0, -0.3, -0.1, 0.4, { sy: 0.8, q: 14 });
      for (const [x, r, l] of [[0, 0, 0.2], [-0.07, 0.4, 0.15], [0.07, -0.4, 0.15]])
        h.cone(INK, x, 0.4, -0.1, 0.05, l, 6, { rz: r, rx: -0.7 });
      for (const s of [-1, 1])
        h.at(s * 0.275, 0.05, 0.455, e => {
          e.ball('#ffd23f', 0, 0, 0, 0.175, { sz: 0.5, q: 16 });
          e.ball('#241f33', 0, 0, 0.035, 0.135, { sz: 0.6, q: 14 });
          e.ball('#ffffff', 0.045, 0.06, 0.1, 0.046, { sz: 0.5, q: 7 });
          e.bud('#ffffff', -0.04, -0.05, 0.11, 0.02);
        }, s * 0.54, 1, -0.06);
      for (const s of [-1, 1]) h.ball('#ff9db8', s * 0.4, -0.15, 0.37, 0.09, { sz: 0.4, sy: 0.7, ry: s * 0.8, q: 9 });
      // 喙：長而厚，尖端往下彎
      h.lathe(RED, 0, -0.07, 0.47, [[0.15, 0], [0.145, 0.12], [0.1, 0.32], [0.045, 0.47], [0, 0.52]], 10, { rx: Math.PI / 2 + 0.16, sz: 0.84, c2: RED2 });
      h.lathe('#d93a33', 0, -0.17, 0.46, [[0.1, 0], [0.085, 0.14], [0.03, 0.32], [0, 0.36]], 9, { rx: Math.PI / 2 + 0.3, sz: 0.7 });
    }, 0.62, 1, -0.04);
  }, -0.82, 0.84);
  return all.mesh();
}

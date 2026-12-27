// 自動產生低面數版本：把頂點依格子大小歸併（頂點叢集法）。
// 模型只要交一份完整造型，中景與遠景版本由這裡算出來，不必人工再做一次。
import * as THREE from 'three';

/** 朝六個方向的哪一個 */
const dir6 = (x, y, z) => {
  const a = Math.abs(x), b = Math.abs(y), c = Math.abs(z);
  if (a > b && a > c) return x > 0 ? 0 : 1;
  return b > c ? (y > 0 ? 2 : 3) : z > 0 ? 4 : 5;
};
const interleave = (array, n) => new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(array, 4), n, 0, true);
const vertexIndex = g => (g.index ? i => g.index.getX(i) : i => i);
const indexCount = g => (g.index ? g.index.count : g.attributes.position.count);

/** 幾何有幾個三角形 */
export const tris = g => indexCount(g) / 3;

/** 頂點色大於 1 代表美術端夾帶了記號（例如圓盤），不能壓成 8 位元 */
export const coded = array => array.some(v => v > 1.02);

/**
 * 歸併頂點。cell：格子大小（世界單位），越大越粗。
 * keep：哪些分界要留著。'edge'＝朝向和顏色都留（房子，稜角清楚）；'hue'＝只分樹幹和樹葉這種大色塊，
 * 其餘法線平均，表面圓滑（植物）；''＝都不留（遠到只剩色塊時）。
 */
export function simplify(geo, cell, keep = 'edge') {
  const { position: P, normal: N, color: K } = geo.attributes, n = P.count, at = vertexIndex(geo);
  const cellOf = new Map(), cellSum = [], cellCount = [];
  const vertOf = new Map(), vertCell = [], normal = [], color = [], vertCount = [], ids = new Uint32Array(n);
  const q = v => Math.round(v / cell) + 512;
  for (let i = 0; i < n; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i);
    const r = K ? K.getX(i) : 1, g = K ? K.getY(i) : 1, b = K ? K.getZ(i) : 1;
    const cellKey = q(x) + q(y) * 1024 + q(z) * 1048576;
    let c = cellOf.get(cellKey);
    if (c === undefined) {
      c = cellCount.length;
      cellOf.set(cellKey, c);
      cellCount.push(0);
      cellSum.push(0, 0, 0);
    }
    cellSum[c * 3] += x;
    cellSum[c * 3 + 1] += y;
    cellSum[c * 3 + 2] += z;
    cellCount[c]++;
    const tone = Math.round(r * 7) * 64 + Math.round(g * 7) * 8 + Math.round(b * 7);
    const hue = g > r * 1.08 && g > b ? 1 : r > b * 1.5 ? 2 : 0;
    const vertKey = keep === 'edge' ? c * 4096 + dir6(nx, ny, nz) * 512 + tone : keep === 'hue' ? c * 4 + hue : c;
    let v = vertOf.get(vertKey);
    if (v === undefined) {
      v = vertCount.length;
      vertOf.set(vertKey, v);
      vertCell.push(c);
      vertCount.push(0);
      normal.push(0, 0, 0);
      color.push(0, 0, 0);
    }
    [nx, ny, nz].forEach((k, j) => (normal[v * 3 + j] += k));
    [r, g, b].forEach((k, j) => (color[v * 3 + j] += k));
    vertCount[v]++;
    ids[i] = v;
  }
  const index = [];
  for (let i = 0, m = indexCount(geo); i < m; i += 3) {
    const a = ids[at(i)], b = ids[at(i + 1)], c = ids[at(i + 2)], A = vertCell[a], B = vertCell[b], D = vertCell[c];
    if (A !== B && B !== D && A !== D) index.push(a, b, c);
  }
  const V = vertCount.length, pos = new Float32Array(V * 3);
  for (let v = 0; v < V; v++)
    for (let k = 0; k < 3; k++) {
      pos[v * 3 + k] = cellSum[vertCell[v] * 3 + k] / cellCount[vertCell[v]];
      color[v * 3 + k] /= vertCount[v];
    }
  fixNormals(pos, normal, vertCount, index);
  const g = pack(pos, normal, color, index);
  if (geo.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(meanUv(geo.attributes.uv, ids, vertCount), 2));
  return g;
}
/** 歸併後的貼圖座標取平均 */
function meanUv(uv, ids, count) {
  const out = new Float32Array(count.length * 2);
  ids.forEach((v, i) => {
    out[v * 2] += uv.getX(i) / count[v];
    out[v * 2 + 1] += uv.getY(i) / count[v];
  });
  return out;
}

/** 薄片的正反面併在一起時，法線會互相抵銷成 0，畫出來是黑斑。這種頂點改用所屬三角形的面法線 */
function fixNormals(pos, normal, count, index) {
  const face = new Float32Array(normal.length), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < index.length; i += 3) {
    a.fromArray(pos, index[i] * 3);
    b.fromArray(pos, index[i + 1] * 3).sub(a);
    c.fromArray(pos, index[i + 2] * 3).sub(a);
    b.cross(c);
    for (let k = 0; k < 3; k++) {
      const v = index[i + k] * 3;
      face[v] += b.x;
      face[v + 1] += b.y;
      face[v + 2] += b.z;
    }
  }
  for (let v = 0; v < count.length; v++) {
    a.fromArray(normal, v * 3);
    if (a.length() / count[v] < 0.4) {
      a.fromArray(face, v * 3);
      if (a.length() < 1e-5) a.set(0, 1, 0);
    }
    a.normalize().toArray(normal, v * 3);
  }
}

/** 合併重複頂點並壓縮（法線、顏色 8 位元），完整版模型留在記憶體時省約八成 */
export function weld(geo) {
  const { position: P, normal: N, color: K } = geo.attributes, n = P.count, at = vertexIndex(geo), map = new Map();
  const pos = [], nor = [], col = [], ids = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i);
    const r = K ? K.getX(i) : 1, g = K ? K.getY(i) : 1, b = K ? K.getZ(i) : 1, u = v => Math.round(v * 500) + 8192;
    const key = u(x) + u(y) * 16384 + u(z) * 268435456;
    const look = [nx, ny, nz].reduce((s, v) => s * 31 + Math.round(v * 15) + 15, 0) * 32768 + Math.round(r * 31) * 1024 + Math.round(g * 31) * 32 + Math.round(b * 31);
    let same = map.get(key);
    if (!same) map.set(key, (same = new Map()));
    let v = same.get(look);
    if (v === undefined) {
      v = pos.length / 3;
      same.set(look, v);
      pos.push(x, y, z);
      nor.push(nx, ny, nz);
      col.push(r, g, b);
    }
    ids[i] = v;
  }
  const index = Array.from({ length: indexCount(geo) }, (_, i) => ids[at(i)]);
  return pack(new Float32Array(pos), nor, col, index);
}

/** 做成 BufferGeometry：位置 32 位元，法線與顏色壓成 8 位元 */
export function pack(pos, nor, col, index) {
  const g = new THREE.BufferGeometry(), V = pos.length / 3, n8 = new Int8Array(V * 4), c8 = new Uint8Array(V * 4);
  for (let v = 0; v < V; v++)
    for (let k = 0; k < 3; k++) {
      n8[v * 4 + k] = Math.round(nor[v * 3 + k] * 127);
      c8[v * 4 + k] = Math.round(Math.min(1, Math.max(0, col[v * 3 + k])) * 255);
    }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', interleave(n8, 3));
  g.setAttribute('color', coded(col) ? new THREE.BufferAttribute(new Float32Array(col), 3) : interleave(c8, 3));
  g.setIndex(new THREE.BufferAttribute(V > 65535 ? new Uint32Array(index) : new Uint16Array(index), 1));
  g.computeBoundingSphere();
  return g;
}

/** 把一個物件底下所有網格攤平成一份幾何（材質顏色乘進頂點色） */
export function bake(obj) {
  obj.updateMatrixWorld(true);
  const inverse = obj.matrixWorld.clone().invert(), m = new THREE.Matrix4(), nm = new THREE.Matrix3(), v = new THREE.Vector3(), parts = [];
  obj.traverse(o => o.isMesh && o.visible && o.material.visible !== false && parts.push(o));
  if (parts.length === 1 && parts[0] === obj && obj.geometry.attributes.color) return obj.geometry;
  const pos = [], nor = [], col = [];
  for (const o of parts) {
    const { position: P, normal: N, color: K } = o.geometry.attributes, at = vertexIndex(o.geometry), c = o.material.color || { r: 1, g: 1, b: 1 };
    const tint = K && o.material.vertexColors;
    m.multiplyMatrices(inverse, o.matrixWorld);
    nm.getNormalMatrix(m);
    for (let i = 0, n = indexCount(o.geometry); i < n; i++) {
      const j = at(i);
      pos.push(...v.fromBufferAttribute(P, j).applyMatrix4(m));
      nor.push(...v.fromBufferAttribute(N, j).applyMatrix3(nm).normalize());
      col.push(c.r * (tint ? K.getX(j) : 1), c.g * (tint ? K.getY(j) : 1), c.b * (tint ? K.getZ(j) : 1));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

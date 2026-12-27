// 距離分級：依物件在畫面上的大小（像素）決定用完整、中景或遠景版本，畫面外的不畫。
//   Pool    植物、圓盤等「同一個造型放很多份」的東西：全部島共用，一種造型只要一到三次繪製
//   Campus  193 棟學校建築：近的才用完整模型，其餘每座島合併成一個網格
//   Props   地標等單一物件，以及島的地形
//   Shade   遠處植物與校舍的影子：用同一種簡單圓塊代替，省下大半的陰影面數
// 模型端不用配合也能運作；想自己做遠景版本，見 README「距離分級」。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { simplify, weld, bake, tris, coded, pack } from './simplify.js';

const M4 = new THREE.Matrix4(), V = new THREE.Vector3(), SPHERE = new THREE.Sphere(), FRUSTUM = new THREE.Frustum(), COLOR = new THREE.Color();
const FULL = 0, MID = 1, FAR = 2, OFF = 3;
const EDGE = 5; // 畫面外多留一圈，免得影子突然消失

// 畫面上多大（像素）以上才用完整版、中景版
const SIZE = { plant: [78, 27], school: [140, 28], around: [140, 20], prop: [40, 16], land: [15, 6] }; // land 是每單位幾個像素
const BUDGET = { tree: 460, plant: 210, school: 620 }; // 中景版本的面數上限
const levelOf = (px, [full, mid]) => (px > full ? FULL : px > mid ? MID : FAR);

/** 一次一次放大格子，直到面數低於上限 */
function shrink(geo, cell, max, keep) {
  let g = simplify(geo, cell, keep);
  while (tris(g) > max && cell < 9) {
    cell *= Math.max(1.12, Math.sqrt(tris(g) / max) * 0.96); // 面數大約跟格子大小的平方成反比，少試幾次
    g.dispose();
    g = simplify(geo, cell, keep);
  }
  return g;
}

/** 每次鏡頭移動後的共用資訊 */
export class Eye {
  constructor() {
    this.px = 1; // 距離 1 的地方，1 單位佔幾個像素
    this.pos = new THREE.Vector3();
    this.block = null; // (x, y, z, r) => true 表示擋到主角，先收起來
    this.off = []; // 先不畫的島
    this.bare = []; // 圓盤也先收起來的位置 [{x, z}]
    this.thrift = 1; // 大於 1 就提早換成簡化版（精簡模式）
  }
  set(cam, height) {
    this.px = height / (2 * Math.tan((cam.fov * Math.PI) / 360)) / this.thrift;
    this.pos.setFromMatrixPosition(cam.matrixWorld);
    FRUSTUM.setFromProjectionMatrix(M4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  }
  /** 這個點是不是在先不畫的島上 */
  skip(x, z) {
    return this.off.some(({ pos: [a, b], box }) => x > a + box[0] && x < a + box[2] && z > b + box[1] && z < b + box[3]);
  }
  /** 半徑 r 的球在畫面上的直徑（像素）；看不到回傳 0 */
  size(x, y, z, r) {
    SPHERE.center.set(x, y, z);
    SPHERE.radius = r + EDGE;
    return FRUSTUM.intersectsSphere(SPHERE) ? (2 * r * this.px) / Math.max(1, SPHERE.center.distanceTo(this.pos)) : 0;
  }
}

// ───────── 影子代替品
export class Shade {
  constructor(scene, max = 1600) {
    const mat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    const m = (this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), mat, max));
    m.castShadow = true;
    m.frustumCulled = false;
    m.matrixAutoUpdate = false;
    this.max = max;
    this.n = 0;
    // 只在算影子時出現，畫主畫面時數量歸零，不花力氣
    m.onBeforeShadow = () => (m.count = this.n);
    m.onBeforeRender = () => (m.count = 0);
    scene.add(m);
  }
  begin() {
    this.n = 0;
  }
  add(x, y, z, r, h) {
    if (this.n < this.max) this.mesh.instanceMatrix.array.set([r, 0, 0, 0, 0, h, 0, 0, 0, 0, r, 0, x, y, z, 1], this.n++ * 16);
  }
  end() {
    upload(this.mesh.instanceMatrix, this.n * 16);
    this.mesh.count = this.n;
  }
}
const upload = (attr, count) => {
  attr.clearUpdateRanges();
  attr.addUpdateRange(0, count);
  attr.needsUpdate = true;
};
const grown = (array, size) => {
  const a = new Float32Array(size);
  a.set(array);
  return a;
};

// ───────── 同一造型的大量複本
export class Pool {
  constructor(scene, shade) {
    this.scene = scene;
    this.shade = shade;
    this.kinds = new Map();
    this.now = 0;
  }
  /** 收走 InstancedMesh；far＝模型端自備的遠景幾何（可省略） */
  take(im, far) {
    const key = im.geometry.uuid + im.material.uuid;
    let k = this.kinds.get(key);
    if (!k) this.kinds.set(key, (k = this.kind(im, far)));
    const total = k.n + im.count;
    if (total > k.m.length / 16) {
      const cap = Math.ceil(total * 1.6);
      k.m = grown(k.m, cap * 16);
      if (k.c) k.c = grown(k.c, cap * 3);
    }
    im.updateMatrixWorld(true);
    for (let i = 0; i < im.count; i++) {
      im.getMatrixAt(i, M4);
      M4.premultiply(im.matrixWorld).toArray(k.m, (k.n + i) * 16);
      if (k.c) {
        im.getColorAt(i, COLOR);
        COLOR.toArray(k.c, (k.n + i) * 3);
      }
      k.born.push(this.now);
    }
    k.n = total;
    im.removeFromParent();
    im.dispose?.();
  }
  kind(im, far) {
    const g = im.geometry, full = tris(g), marked = g.attributes.color && coded(g.attributes.color.array);
    if (!g.boundingSphere) g.computeBoundingSphere();
    const { radius: r, center } = g.boundingSphere, small = full > 40 && !marked;
    const own = g.userData.mid, mid = own || (full > BUDGET.plant && !marked ? shrink(g, r * 0.1, r > 0.9 ? BUDGET.tree : BUDGET.plant, 'hue') : g);
    const away = far || im.userData.far || g.userData.far; // userData.none＝遠到這一級就不畫
    if (!g.boundingBox) g.computeBoundingBox();
    const size = g.boundingBox.getSize(V);
    return {
      r, w: Math.max(size.x, size.z) / 2, cy: center.y, mat: im.material, shadow: im.castShadow, flat: !!marked,
      geos: [g, mid, away || (small ? blob(g, r) : g)], skip: !!away?.userData.none,
      n: 0, m: new Float32Array(1024), c: im.instanceColor ? new Float32Array(192) : null, born: [], mesh: [null, null, null],
    };
  }
  /** 附近的樹與小物 [{x, y, z, r＝外接球半徑, w＝水平半徑}]，不含圓盤 */
  around(x, z, far) {
    const out = [];
    for (const k of this.kinds.values()) {
      if (k.flat) continue;
      for (let o = 0; o < k.n * 16; o += 16) {
        const m = k.m;
        if (Math.abs(m[o + 12] - x) > far || Math.abs(m[o + 14] - z) > far) continue;
        const s = Math.hypot(m[o], m[o + 1], m[o + 2]);
        out.push({ x: m[o + 12], y: m[o + 13] + k.cy * s, z: m[o + 14], r: k.r * s, w: k.w * s });
      }
    }
    return out;
  }
  /** 某一級的網格；容量不夠就換大的 */
  mesh(k, level, need) {
    let im = k.mesh[level];
    if (im && im.instanceMatrix.count >= need) return im;
    im?.removeFromParent();
    im?.dispose();
    im = k.mesh[level] = new THREE.InstancedMesh(k.geos[level], k.mat, Math.max(16, Math.min(k.n, need * 2)));
    im.frustumCulled = im.matrixAutoUpdate = false;
    im.castShadow = k.shadow && !k.flat && level === FULL; // 其餘的影子交給 Shade
    im.receiveShadow = true;
    if (k.c) im.setColorAt(0, COLOR.set('#fff'));
    this.scene.add(im);
    return im;
  }
  /** 重新分級。回傳 true＝還有東西正在長出來，下一幀要再來 */
  update(eye, now, reveal) {
    this.now = now;
    let growing = false;
    for (const k of this.kinds.values()) {
      const pick = [[], [], []], m = k.m;
      for (let i = 0; i < k.n; i++) {
        const o = i * 16, s = Math.hypot(m[o], m[o + 1], m[o + 2]), x = m[o + 12], y = m[o + 13] + k.cy * s, z = m[o + 14], r = k.r * s;
        const px = eye.size(x, y, z, r);
        if (!px || (!k.flat && eye.block?.(x, y, z, r)) || (eye.off.length && eye.skip(x, z)) || (k.flat && eye.bare.some(o => Math.hypot(o.x - x, o.z - z) < 1))) continue;
        const level = levelOf(px, SIZE.plant);
        if (level === FAR && k.skip) continue;
        pick[level].push(i);
        if (level !== FULL && k.shadow && !k.flat) this.shade.add(x, y, z, r * 0.72, r * 0.8);
      }
      pick.forEach((list, level) => {
        if (list.length) growing = this.fill(k, level, list, now, reveal) || growing;
        else if (k.mesh[level]) k.mesh[level].visible = false;
      });
    }
    return growing;
  }
  fill(k, level, list, now, reveal) {
    const im = this.mesh(k, level, list.length), A = im.instanceMatrix.array;
    let growing = false;
    im.count = list.length;
    im.visible = true;
    list.forEach((i, j) => {
      A.set(k.m.subarray(i * 16, i * 16 + 16), j * 16);
      if (k.c) im.instanceColor.array.set(k.c.subarray(i * 3, i * 3 + 3), j * 3);
      const age = reveal ? (now - k.born[i]) * 2.2 - (i % 7) * 0.08 : 1;
      if (age >= 1) return;
      growing = true;
      const e = age <= 0 ? 0.001 : 1 + 2.7 * (age - 1) ** 3 + 1.7 * (age - 1) ** 2;
      for (const q of [0, 1, 2, 4, 5, 6, 8, 9, 10]) A[j * 16 + q] *= e;
    });
    upload(im.instanceMatrix, list.length * 16);
    if (k.c) im.instanceColor.needsUpdate = true;
    return growing;
  }
}

/** 遠景版本：先試頂點叢集，塌掉就換小一點的格子；太細碎的（像小花）最後改用同色小圓塊 */
function blob(geo, r) {
  for (const cell of r > 0.5 ? [0.62, 0.46, 0.34] : [0.62]) {
    const g = simplify(geo, r * cell, '');
    if (tris(g) >= 14) return g;
    g.dispose();
  }
  geo.computeBoundingBox();
  const c = geo.boundingBox.getCenter(new THREE.Vector3()), s = geo.boundingBox.getSize(new THREE.Vector3());
  const { color: K, position: P } = geo.attributes, ico = new THREE.IcosahedronGeometry(0.4, 0).scale(s.x, s.y, s.z).translate(c.x, c.y, c.z);
  const Q = ico.attributes.position, col = [];
  for (let i = 0; i < Q.count; i++) {
    let best = 1e9, w = 0;
    for (let j = 0; j < P.count; j += 3) {
      const d = (P.getX(j) - Q.getX(i)) ** 2 + (P.getY(j) - Q.getY(i)) ** 2 + (P.getZ(j) - Q.getZ(i)) ** 2;
      if (d < best) [best, w] = [d, j];
    }
    col.push(...(K ? [K.getX(w), K.getY(w), K.getZ(w)] : [1, 1, 1]));
  }
  ico.deleteAttribute('uv');
  ico.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  ico.computeBoundingSphere();
  return ico;
}

// ───────── 學校建築
const BEACON = [1.5, 1.55, 1.5]; // 全景時學校放大，才看得出哪裡有學校

export class Campus {
  constructor(scene, mat, shade) {
    this.scene = scene;
    this.shade = shade; // 中景的校舍用代替品投影，遠景小到看不出影子
    this.mat = mat;
    this.items = [];
    this.byId = {};
    this.isles = {};
    this.hidden = new Set(); // 擋到主角的鄰居，縮到圓盤底下
  }
  /** 一次加一棟；整座島加完後呼叫 seal */
  add(isle, id, node, x, y, z) {
    // 模型端有自備中景版就用它，門窗才不會被簡化掉
    const live = node.userData.live, raw = bake(node), own = node.userData.mid, mid = own ? weld(own) : shrink(raw, 0.2, BUDGET.school);
    raw.computeBoundingBox();
    const item = {
      id, isle, x, y, z, top: raw.boundingBox.max.y, node: live ? node : null, geo: live ? null : weld(raw),
      mid, far: beacon(simplify(mid, 0.85, '')), mesh: null, level: -1, scale: 1,
    };
    if (!live) node.traverse(o => o.isMesh && o.geometry.dispose());
    this.items.push(item);
    this.byId[id] = item;
    (this.isles[isle] ||= { list: [], mesh: null, born: 0 }).list.push(item);
  }
  /** 把整座島的中景、遠景版本放進同一個網格，用索引切換 */
  seal(isle, now) {
    const I = this.isles[isle];
    if (!I) return;
    const pos = [], nor = [], col = [];
    let total = 0;
    for (const t of I.list)
      for (const key of ['mid', 'far']) {
        const g = t[key], { position: P, normal: N, color: K } = g.attributes, base = pos.length / 3;
        for (let i = 0; i < P.count; i++) {
          pos.push(P.getX(i) + t.x, P.getY(i) + t.y, P.getZ(i) + t.z);
          nor.push(N.getX(i), N.getY(i), N.getZ(i));
          col.push(K.getX(i), K.getY(i), K.getZ(i));
        }
        t[key] = Uint32Array.from(g.index.array, v => v + base);
        total += t[key].length;
        g.dispose();
      }
    const g = pack(new Float32Array(pos), nor, col, []);
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(total), 1));
    I.mesh = new THREE.Mesh(g, this.mat);
    I.mesh.receiveShadow = true;
    I.born = now;
    this.scene.add(I.mesh);
  }
  /** 完整模型，第一次用到才放進場景 */
  near(t) {
    if (!t.mesh) {
      t.mesh = t.node || new THREE.Mesh(t.geo, this.mat);
      t.mesh.traverse(o => o.isMesh && (o.castShadow = o.receiveShadow = true));
      t.mesh.position.set(t.x, t.y, t.z);
      this.scene.add(t.mesh);
    }
    t.mesh.visible = t.scale > 0.02;
    const s = Math.max(0.02, t.scale), q = t.squash || 0;
    t.mesh.scale.set(s * (1 - q * 0.5), s * (1 + q), s * (1 - q * 0.5));
  }
  /** focus：選到或滑鼠指到的學校，一律用完整模型。here：正在看整座島時的島代號，校舍至少用中景版 */
  update(eye, focus, here) {
    for (const [k, I] of Object.entries(this.isles)) {
      if (!I.mesh) continue;
      let dirty = false;
      if (eye.off.some(r => r.k === k)) {
        I.mesh.visible = false;
        for (const t of I.list) {
          t.level = -1;
          if (t.mesh) t.mesh.visible = false;
        }
        continue;
      }
      for (const t of I.list) {
        const px = eye.size(t.x, t.y + 1.8, t.z, 2.4), own = focus.includes(t.id) || this.hidden.has(t.id) || t.scale < 0.98;
        const level = own ? FULL : !px ? OFF : k === here ? Math.min(MID, levelOf(px, SIZE.school)) : levelOf(px, here ? SIZE.around : SIZE.school); // 不在畫面裡就不畫
        if (level === FULL) this.near(t);
        else if (t.mesh) t.mesh.visible = false;
        if (px && level === MID) this.shade.add(t.x, t.y + 1.3, t.z, 1.7, 1.7);
        if (level !== t.level) [t.level, dirty] = [level, true];
      }
      if (dirty) this.pickIndex(I);
    }
  }
  pickIndex(I) {
    const index = I.mesh.geometry.index;
    let n = 0;
    for (const t of I.list) {
      if (t.level === FULL || t.level === OFF) continue;
      const part = t.level === MID ? t.mid : t.far;
      index.array.set(part, n);
      n += part.length;
    }
    upload(index, n);
    I.mesh.geometry.setDrawRange(0, n);
    I.mesh.visible = n > 0;
  }
  /** 目標大小：選到的放大一點，擋路的縮到不見 */
  goal(t, focus) {
    return this.hidden.has(t.id) ? 0 : focus.includes(t.id) ? 1.06 : 1;
  }
  busy(focus) {
    return !!this.jelly || this.items.some(t => Math.abs(t.scale - this.goal(t, focus)) > 0.002);
  }
  /** 選到時像果凍一樣彈一下 */
  bounce(id, now) {
    if (this.byId[id]) this.jelly = { t: this.byId[id], now };
  }
  wobble(now) {
    const { t, now: from } = this.jelly, a = now - from;
    t.squash = a < 1 ? 0.16 * Math.exp(-4.6 * a) * Math.sin(a * 15) : 0;
    if (t.level === FULL) this.near(t);
    if (a >= 1) this.jelly = null;
  }
  /** 彈跳與剛蓋好時長出來。回傳 true＝還在動 */
  animate(dt, now, focus, smooth) {
    let moving = !!this.jelly;
    if (moving) this.wobble(now);
    for (const t of this.items) {
      const goal = this.goal(t, focus), gap = goal - t.scale;
      if (!gap) continue;
      t.scale = smooth && Math.abs(gap) > 0.002 ? t.scale + gap * Math.min(1, dt * 9) : goal;
      if (t.level === FULL) this.near(t);
      moving = true;
    }
    if (smooth) for (const I of Object.values(this.isles)) moving = this.rise(I, now) || moving;
    return moving;
  }
  rise(I, now) {
    if (!I.mesh || I.done) return false;
    const a = Math.min(1, (now - I.born) * 1.8), e = a <= 0 ? 0.001 : 1 + 2.2 * (a - 1) ** 3 + 1.2 * (a - 1) ** 2;
    I.done = a >= 1;
    I.mesh.scale.y = I.done ? 1 : e;
    I.mesh.position.y = I.done ? 0 : I.list[0].y * (1 - e);
    return true;
  }
}
/** 遠景的學校放大一點、顏色飽和一點 */
function beacon(g) {
  const c = g.attributes.color.data.array;
  g.scale(...BEACON);
  for (let i = 0; i < c.length; i += 4) {
    const mean = (c[i] + c[i + 1] + c[i + 2]) / 3;
    for (let k = 0; k < 3; k++) c[i + k] = Math.max(0, Math.min(255, (mean + (c[i + k] - mean) * 1.6) * 0.97));
  }
  g.computeBoundingSphere();
  return g;
}

// ───────── 地標、小物與地形
export class Props {
  constructor() {
    this.list = [];
    this.lands = [];
  }
  take(m) {
    if (m.userData.noLod || !m.geometry.attributes.color || tris(m.geometry) < 420) return;
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
    const r = m.geometry.boundingSphere.radius, near = weld(m.geometry);
    this.list.push({ m, r, level: FULL, geos: [near, simplify(near, r * 0.04), simplify(near, r * 0.08)] });
    m.geometry.dispose();
    m.geometry = near;
    return true; // 做了簡化，比較花時間
  }
  /** 島的地形：圓邊和小零件面數最多，遠看換成粗的。貼圖座標全是 0 的是橋板，太薄不能簡化 */
  land(m, cell) {
    const { color, uv } = m.geometry.attributes, thin = uv && uv.array.every(v => v === 0);
    if (m.userData.noLod || thin || !color || tris(m.geometry) < 900) return;
    const far = simplify(m.geometry, cell, '');
    if (tris(far) > tris(m.geometry) * 0.75) return !far.dispose();
    m.geometry.computeBoundingSphere();
    this.lands.push({ m, geos: [m.geometry, simplify(m.geometry, cell * 0.5, ''), far] });
    return true;
  }
  /** near：島代號 → 這座島在畫面上最近的地方離鏡頭多遠；here＝正在看的島，其他島的地形提早換粗的 */
  update(eye, near, here) {
    for (const t of this.lands) {
      const k = t.m.parent.name, geo = t.geos[levelOf((eye.px / Math.max(1, near[k] || 1)) * (k === here ? 1 : 0.6), SIZE.land)];
      if (t.m.geometry !== geo) t.m.geometry = geo;
    }
    for (const t of this.list) {
      const b = t.geos[0].boundingSphere, s = t.m.matrixWorld.getMaxScaleOnAxis();
      V.copy(b.center).applyMatrix4(t.m.matrixWorld);
      const level = levelOf(eye.size(V.x, V.y, V.z, t.r * s), SIZE.prop);
      if (level !== t.level) t.m.geometry = t.geos[(t.level = level)];
    }
  }
}

/** 把一座島裡材質相同的固定網格併成一個，減少繪製次數 */
export function mergeStatic(group) {
  const bag = new Map();
  for (const m of [...group.children]) {
    if (!m.isMesh || m.isInstancedMesh || m.children.length || m.userData.live || Array.isArray(m.material)) continue;
    const key = [m.material.uuid, m.renderOrder, m.castShadow, m.receiveShadow, !!m.userData.noLod, !!m.geometry.index, Object.keys(m.geometry.attributes).sort()].join();
    bag.has(key) ? bag.get(key).push(m) : bag.set(key, [m]);
  }
  for (const list of bag.values()) {
    if (list.length < 2) continue;
    const [a] = list, g = mergeGeometries(list.map(m => (m.updateMatrix(), m.geometry.clone().applyMatrix4(m.matrix))));
    if (!g) continue;
    const merged = Object.assign(new THREE.Mesh(g, a.material), { castShadow: a.castShadow, receiveShadow: a.receiveShadow, renderOrder: a.renderOrder });
    merged.matrixAutoUpdate = false;
    merged.userData.noLod = a.userData.noLod;
    for (const m of list) {
      m.removeFromParent();
      m.geometry.dispose();
    }
    group.add(merged);
  }
}

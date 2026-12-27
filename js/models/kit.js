// 造型工具：把圓角基本形合併成一個帶頂點色的網格。一棟建築＝一次繪製。
// 省面數的原則：倒角只切一刀，靠法線讓光影看起來是圓的；小東西自動用比較少的面。
//
// 參數順序（顏色在前，接著是位置 x, y, z，再來是尺寸；y 是底部，球是球心）
//   k.box(顏色, x, y, z, 寬, 高, 深, 圓角, 選項)          圓角方塊
//   k.brick(顏色, x, y, z, 寬, 高, 深, 選項)              直角小方塊，最省面
//   k.cyl(顏色, x, y, z, 底半徑, 頂半徑, 高, 邊數, 選項)  圓柱、圓台
//   k.cone(顏色, x, y, z, 半徑, 高, 邊數, 選項)           圓錐
//   k.ball / k.bud / k.dome(顏色, x, y, z, 半徑, 選項)    球、小圓粒、半球
//   k.tor(顏色, x, y, z, 圈半徑, 管半徑, 選項, 弧長)      圓環
//   k.lathe(顏色, x, y, z, 剖面[[半徑, 高]…], 邊數, 選項) 繞著 y 軸轉一圈
//   k.slab(顏色, x, y, z, 輪廓[[x, y]…], 厚, 倒角, 選項)  平面輪廓往前後擠出
//   k.arch(顏色, x, y, z, 寬, 高, 厚, 倒角, 圓弧段數, 選項) 上圓下方的拱板
//   k.rod(顏色, 起點, 終點, 半徑, 邊數, 終點半徑)         兩點之間的圓桿
//   k.frus(顏色, x, y, z, 底寬, 底深, 頂寬, 頂深, 高, 選項) 四角錐台
//   k.at(x, y, z, 畫的函式, 繞 y 轉, 縮放, 繞 x 轉, 繞 z 轉) 換到子座標系裡畫
// 選項：rx、ry、rz 旋轉，sx、sy、sz 縮放，c2 往上漸變的第二個顏色，
//       face:1 只留正面（玻璃、窗格），back:false 省掉背面（貼牆的薄板）。
// 中景版：lite(() => 造型函式()) 會用省面的畫法再做一次同一件造型（直角方塊、少邊數、屋瓦變色塊），
// 門窗和顏色都還在。自動簡化會把窗戶吃掉，所以由這裡自己產生。造型裡可以看 k.lite 決定要不要省略細節。
// 排版：每行最寬 160 字；座標陣列寫成一行，不要一個數字一行。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toy } from '../world/materials.js';
import { TAU, rng } from '../world/shape.js';

const col = new THREE.Color(), col2 = new THREE.Color(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(),
  S = new THREE.Vector3();
export { TAU, rng };

/** 逐面蓋網格：頂點自帶法線，三角形方向自動朝法線那一側 */
export class Mesher {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
  }
  tri(a, b, c, na, nb, nc, ca, cb, cc) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], s = na.map((v, i) => v + nb[i] + nc[i]);
    if ((uy * vz - uz * vy) * s[0] + (uz * vx - ux * vz) * s[1] + (ux * vy - uy * vx) * s[2] < 0) {
      [b, c] = [c, b];
      [nb, nc] = [nc, nb];
      [cb, cc] = [cc, cb];
    }
    this.p.push(...a, ...b, ...c);
    this.n.push(...na, ...nb, ...nc);
    if (ca) this.c.push(...ca, ...cb, ...cc);
  }
  quad(a, b, c, d, na, nb, nc, nd, ca, cb, cc, cd) {
    this.tri(a, b, c, na, nb, nc, ca, cb, cc);
    this.tri(a, c, d, na, nc, nd, ca, cc, cd);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    if (this.c.length) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    return g;
  }
}
export const rgb = hex => {
  col.set(hex);
  return [col.r, col.g, col.b];
};
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const unit = v => {
  const l = Math.hypot(...v) || 1;
  return v.map(x => x / l);
};

/** 圓角方塊（44 面） */
const boxCache = new Map();
function softBox(w, h, d, r) {
  const key = [w, h, d, r].map(v => v.toFixed(3)).join();
  if (boxCache.has(key)) return boxCache.get(key);
  const m = new Mesher(), H = [w / 2, h / 2, d / 2], v = (s, f) => [0, 1, 2].map(i => s[i] * (i === f ? H[i] : H[i] - r)),
    ax = i => [0, 1, 2].map(j => +(j === i)), sn = (s, f) => ax(f).map(x => x * s[f]);
  for (let f = 0; f < 3; f++)
    for (const q of [-1, 1]) {
      const [a, b] = [0, 1, 2].filter(i => i !== f),
        k = (x, y) => {
          const s = [];
          s[f] = q;
          s[a] = x;
          s[b] = y;
          return s;
        },
        c = [k(-1, -1), k(1, -1), k(1, 1), k(-1, 1)];
      m.quad(...c.map(s => v(s, f)), ...c.map(s => sn(s, f)));
    }
  for (let e = 0; e < 3; e++) {
    const [a, b] = [0, 1, 2].filter(i => i !== e);
    for (const x of [-1, 1])
      for (const y of [-1, 1]) {
        const k = z => {
          const s = [];
          s[e] = z;
          s[a] = x;
          s[b] = y;
          return s;
        };
        m.quad(v(k(-1), a), v(k(1), a), v(k(1), b), v(k(-1), b), sn(k(0), a), sn(k(0), a), sn(k(0), b), sn(k(0), b));
      }
  }
  for (const x of [-1, 1])
    for (const y of [-1, 1])
      for (const z of [-1, 1]) {
        const s = [x, y, z];
        m.tri(v(s, 0), v(s, 1), v(s, 2), sn(s, 0), sn(s, 1), sn(s, 2));
      }
  const g = m.geometry();
  boxCache.set(key, g);
  return g;
}
const bud = new THREE.SphereGeometry(1, 5, 2).toNonIndexed(); // 花苞、果實等小圓粒（10 面）

/** 只留法線 z 大於 min 的面：貼在牆上的門窗看不到背面；玻璃、窗格只要正面（min=.6） */
function frontOnly(g, min = -0.6) {
  const h = g.index ? g.toNonIndexed() : g, N = h.attributes.normal, P = h.attributes.position, p = [], n = [];
  for (let i = 0; i < N.count; i += 3) {
    if (N.getZ(i) < min) continue;
    for (let j = i; j < i + 3; j++) {
      p.push(P.getX(j), P.getY(j), P.getZ(j));
      n.push(N.getX(j), N.getY(j), N.getZ(j));
    }
  }
  const q = new THREE.BufferGeometry();
  q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  q.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  return q;
}

const LITE = { on: false };
const few = (seg, r) => Math.min(seg, r < 0.1 ? 5 : r < 0.5 ? 8 : 12); // 中景版的邊數
/** 用中景的省面畫法執行 fn（見檔頭說明） */
export function lite(fn) {
  const was = LITE.on;
  LITE.on = true;
  try {
    return fn();
  } finally {
    LITE.on = was;
  }
}
/** 直角方塊，只留看得到的面。薄板（貼牆的）留正面與頂面，其餘不要底面 */
function bareBox(w, h, d, tilt) {
  const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(), keep = tilt ? [0, 1, 2, 3, 4, 5] : d < 0.13 && d < w && d < h ? [2, 4] : [0, 1, 2, 4, 5];
  for (const q of ['position', 'normal']) {
    const a = g.attributes[q].array, out = [];
    for (const f of keep) out.push(...a.subarray(f * 18, f * 18 + 18)); // 面的順序：右左上下前後，每面 6 個點
    g.setAttribute(q, new THREE.Float32BufferAttribute(out, 3));
  }
  return g;
}

export class Kit {
  constructor() {
    this.g = [];
    this.stack = [new THREE.Matrix4()];
  }
  /** 在 (x,y,z) 的子座標系裡畫 */
  at(x, y, z, fn, ry = 0, s = 1, rx = 0, rz = 0) {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
      new THREE.Vector3(s, s, s),
    );
    this.stack.push(this.stack.at(-1).clone().multiply(m));
    fn(this);
    this.stack.pop();
    return this;
  }
  /** geo 加上顏色與位置。o: {rx,ry,rz,sx,sy,sz,c2} c2＝往上漸變的第二色；hex 給 null 表示幾何自帶顏色 */
  add(geo, hex, x = 0, y = 0, z = 0, o = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && !(hex === null && k === 'color')) g.deleteAttribute(k);
    if (hex !== null) {
      g.computeBoundingBox();
      const { min, max } = g.boundingBox, n = g.attributes.position.count, a = new Float32Array(n * 3);
      col.set(hex);
      col2.set(o.c2 || hex);
      for (let i = 0; i < n; i++) {
        const t = o.c2 ? (g.attributes.position.getY(i) - min.y) / (max.y - min.y || 1) : 0;
        a[i * 3] = col.r + (col2.r - col.r) * t;
        a[i * 3 + 1] = col.g + (col2.g - col.g) * t;
        a[i * 3 + 2] = col.b + (col2.b - col.b) * t;
      }
      g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    }
    if (LITE.on && hex !== null) {
      const b = g.boundingBox;
      if (Math.max((b.max.x - b.min.x) * (o.sx || 1), (b.max.y - b.min.y) * (o.sy || 1), (b.max.z - b.min.z) * (o.sz || 1)) < 0.12) return this; // 太小的不畫
    }
    M.compose(P.set(x, y, z), Q.setFromEuler(E.set(o.rx || 0, o.ry || 0, o.rz || 0)), S.set(o.sx || 1, o.sy || 1, o.sz || 1));
    g.applyMatrix4(M).applyMatrix4(this.stack.at(-1));
    this.g.push(g);
    return this;
  }
  /** 現在是不是在畫中景版 */
  get lite() {
    return LITE.on;
  }
  /** 圓角方塊，y 為底部 */
  box(hex, x, y, z, w, h, d, r = 0.12, o) {
    if (LITE.on) return this.add(bareBox(w, h, d, o?.rx || o?.rz), hex, x, y + h / 2, z, o);
    r = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001);
    return this.add(softBox(w, h, d, r), hex, x, y + h / 2, z, o);
  }
  /** 直角小方塊（12 面），窗格、磚塊用 */
  brick(hex, x, y, z, w, h, d, o) {
    const g = LITE.on && !o?.face ? bareBox(w, h, d, o?.rx || o?.rz) : new THREE.BoxGeometry(w, h, d);
    return this.add(o?.face ? frontOnly(g, 0.6) : g, hex, x, y + h / 2, z, o);
  }
  cyl(hex, x, y, z, r0, r1, h, seg = 12, o) {
    if (LITE.on) seg = few(seg, Math.max(r0, r1));
    return this.add(new THREE.CylinderGeometry(r1, r0, h, seg, 1), hex, x, y + h / 2, z, o);
  }
  cone(hex, x, y, z, r, h, seg = 12, o) {
    if (LITE.on) seg = few(seg, r);
    return this.add(new THREE.ConeGeometry(r, h, seg, 1), hex, x, y + h / 2, z, o);
  }
  /** 球；q＝經線數，省略時依大小決定 */
  ball(hex, x, y, z, r, o) {
    const q = LITE.on ? (r < 0.2 ? 5 : 7) : o?.q || (r < 0.1 ? 6 : r < 0.22 ? 7 : r < 0.5 ? 10 : 14);
    return this.add(new THREE.SphereGeometry(r, q, Math.max(LITE.on ? 3 : 4, Math.round(q * 0.6))), hex, x, y, z, o);
  }
  bud(hex, x, y, z, r, o = {}) {
    return this.add(bud, hex, x, y, z, { ...o, sx: r * (o.sx || 1), sy: r * (o.sy || 1), sz: r * (o.sz || 1) });
  }
  dome(hex, x, y, z, r, o) {
    const q = LITE.on ? few(12, r) : o?.q || (r < 0.4 ? 10 : 16);
    return this.add(new THREE.SphereGeometry(r, q, Math.max(3, Math.round(q * 0.4)), 0, TAU, 0, 1.5708), hex, x, y, z, o);
  }
  tor(hex, x, y, z, r, t, o, arc = TAU) {
    if (LITE.on) o = { ...o, q: 3, seg: 9 };
    return this.add(new THREE.TorusGeometry(r, t, o?.q || 6, Math.max(6, Math.round(((o?.seg || 20) * arc) / TAU)), arc), hex, x, y, z, o);
  }
  /** 旋轉成形：pts=[[r,y],…] */
  lathe(hex, x, y, z, pts, seg = 16, o) {
    if (LITE.on) seg = few(seg, Math.max(...pts.map(p => p[0])));
    return this.add(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg), hex, x, y, z, o);
  }
  /** 平面輪廓擠出：pts=[[x,y],…]，厚 d，前後置中 */
  slab(hex, x, y, z, pts, d, b = 0.05, o) {
    const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p)));
    if (LITE.on && (o?.face || o?.back === false)) return this.add(new THREE.ShapeGeometry(s).translate(0, 0, d / 2), hex, x, y, z, o);
    if (LITE.on) b = 0;
    const g = new THREE.ExtrudeGeometry(s, {
      depth: d - 2 * b,
      bevelEnabled: b > 0,
      bevelSize: b,
      bevelThickness: b,
      bevelOffset: -b,
      bevelSegments: 1,
      curveSegments: 6,
    });
    g.translate(0, 0, -d / 2 + b);
    return this.add(o?.face ? frontOnly(g, 0.6) : o?.back === false ? frontOnly(g) : g, hex, x, y, z, o);
  }
  /** 圓拱板：底邊在 y，寬 w、總高 h、厚 d */
  arch(hex, x, y, z, w, h, d, b = 0, seg = 5, o) {
    if (LITE.on) seg = w < 0.6 ? 3 : 5;
    const r = w / 2, c = Math.max(0, h - r), p = [[-r, 0], [r, 0]];
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI;
      p.push([Math.cos(a) * r, c + Math.sin(a) * r * Math.min(1, h / r)]);
    }
    return this.slab(hex, x, y, z, p, d, b, o);
  }
  /** 兩點之間的圓桿 */
  rod(hex, a, b, r, seg = 6, r1 = r) {
    if (LITE.on) seg = r < 0.06 ? 3 : 4;
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(), g = new THREE.CylinderGeometry(r1, r, l, seg, 1, true);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    return this.add(g, hex, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  }
  /**
   * 圓角瓦片：一片一片疊上去，有厚度。
   * F(u,v) 回傳屋面上的點（u 橫向 0..1、v 由屋簷 0 到屋脊 1）；cols 可給函式依高度變窄；closed＝繞一圈
   */
  tiles(hexes, F, cols, rows, { lift = 0.075, th = 0.07, closed = false, out = null, over = 0.5, flat = 0 } = {}) {
    const m = new Mesher(),
      cs = [].concat(hexes).map(rgb),
      e = 0.004,
      rnd = rng(97 + rows * 13),
      at = (u, v) => {
        const p = F(u, v), a = F(u + e, v), b = F(u, v + e), U = unit(a.map((x, i) => x - p[i])), V = unit(b.map((x, i) => x - p[i]));
        let N = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]];
        if (out ? N[0] * (p[0] - out[0]) + N[1] * 0.3 + N[2] * (p[2] - out[1]) < 0 : N[1] < 0) N = N.map(x => -x);
        return { p, U, V, N: unit(N) };
      };
    if (LITE.on) {
      // 中景：整片屋面切成幾格色塊，下緣深一點，遠看還有瓦片的層次
      const w = typeof cols === 'function' ? cols(0) : cols, nu = closed ? 8 : Math.max(2, Math.min(4, Math.round(w / 2.5))), nv = rows > 2 ? 3 : 2;
      for (let j = 0; j < nv; j++)
        for (let i = 0; i < nu; i++) {
          const c = mix(cs[Math.floor(rnd() * cs.length)], [1, 1, 1], rnd() * 0.09), dk = c.map(x => x * 0.86);
          const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => at(a / nu, b ? Math.min(0.995, b / nv) : -0.04)),
            p = q.map(t => t.p.map((x, k) => x + t.N[k] * 0.05));
          m.quad(...p, ...q.map(t => t.N), dk, dk, c, c);
        }
      return this.add(m.geometry(), null);
    }
    const lip = [[-0.5, 0.34], [-0.36, 0.1], [0, 0], [0.36, 0.1], [0.5, 0.34]];
    for (let j = rows - 1; j >= 0; j--) {
      const n = Math.max(3, Math.round(typeof cols === 'function' ? cols(j / rows) : cols)), half = j % 2, list = [];
      if (closed || !half) for (let i = 0; i < n; i++) list.push([(i + (half ? 0.5 : 0)) / n, (i + 1 + (half ? 0.5 : 0)) / n]);
      else for (let i = 0; i <= n; i++) list.push([Math.max(0, i - 0.5) / n, Math.min(n, i + 0.5) / n]);
      for (const [u0, u1] of list) {
        const c = mix(cs[Math.floor(rnd() * cs.length)], [1, 1, 1], rnd() * 0.09), dk = c.map(x => x * 0.72), uc = (u0 + u1) / 2, w = u1 - u0, v0 = j / rows,
          L = 1 / rows;
        const pt = (s, t) => {
          const v = Math.max(-0.12, v0 - over * L * (1 - t) + t * L), q = at(uc + s * w, Math.min(0.995, v)),
            k = lift * (1 - t) * (flat ? 1 - Math.abs(uc * 2 - 1) ** 3 * flat : 1) + 0.012;
          return { p: q.p.map((x, i) => x + q.N[i] * k), n: unit(q.N.map((x, i) => x + q.U[i] * s * 1.15 - q.V[i] * (t < 0.2 ? 0.45 : 0))), q };
        };
        const ring = lip.map(([s, t]) => pt(s, t)), tl = pt(-0.5, 1), tr = pt(0.5, 1), mid = pt(0, 0.55);
        const o = [tl, ...ring, tr];
        for (let i = 0; i < o.length - 1; i++) m.tri(mid.p, o[i].p, o[i + 1].p, mid.n, o[i].n, o[i + 1].n, c, c, c);
        m.tri(mid.p, tr.p, tl.p, mid.n, tr.n, tl.n, c, c, c);
        for (let i = 0; i < 4; i++) {
          const a = ring[i], b = ring[i + 1], f = r => r.p.map((x, k) => x - r.q.N[k] * th),
            g = (r, s) => unit(r.q.V.map((x, k) => -x + r.q.U[k] * s * 1.6 + r.q.N[k] * 0.25)), na = g(a, lip[i][0]), nb = g(b, lip[i + 1][0]);
          m.quad(a.p, b.p, f(b), f(a), na, nb, nb, na, c, c, dk, dk);
        }
      }
    }
    return this.add(m.geometry(), null);
  }
  /** 兩圈點之間的實心殼（四坡屋頂的底）：b 四個角、t 屋脊兩端 */
  shell(b, t) {
    const m = new Mesher(),
      f = (...p) => {
        const u = p[1].map((x, i) => x - p[0][i]), v = p[2].map((x, i) => x - p[0][i]);
        let n = unit([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]);
        if (n[1] < 0) n = n.map(x => -x);
        p.length === 4 ? m.quad(...p, n, n, n, n) : m.tri(...p, n, n, n);
      };
    f(b[0], b[1], t[1], t[0]);
    f(b[3], b[2], t[1], t[0]);
    f(b[0], b[3], t[0]);
    f(b[1], b[2], t[1]);
    return m.geometry();
  }
  /** 四角錐台：下 w0×d0、上 w1×d1、高 h。曼薩爾屋頂、方塔尖頂用 */
  frus(hex, x, y, z, w0, d0, w1, d1, h, o) {
    const m = new Mesher(), b = [[-1, -1], [1, -1], [1, 1], [-1, 1]], B = b.map(([i, j]) => [(i * w0) / 2, 0, (j * d0) / 2]),
      T = b.map(([i, j]) => [(i * w1) / 2, h, (j * d1) / 2]);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4, n = [[0, (d0 - d1) / 2 / h, -1], [1, (w0 - w1) / 2 / h, 0], [0, (d0 - d1) / 2 / h, 1], [-1, (w0 - w1) / 2 / h, 0]][i], u = unit(n),
        e = k => unit(u.map((v, q) => v + (q === 1 ? 0 : (B[k][q] / (q ? d0 : w0)) * 0.5)));
      m.quad(B[i], B[j], T[j], T[i], e(i), e(j), e(j), e(i));
    }
    if (w1 > 0.01) m.quad(...T, [0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]);
    return this.add(m.geometry(), hex, x, y, z, o);
  }
  /** 整件左右鏡射 */
  flip() {
    for (const g of this.g)
      for (const q of ['position', 'normal', 'color']) {
        const A = g.attributes[q], v = A.array;
        if (q !== 'color') for (let i = 0; i < v.length; i += 3) v[i] *= -1;
        for (let i = 0; i < v.length; i += 9) for (let j = 3; j < 6; j++) [v[i + j], v[i + j + 3]] = [v[i + j + 3], v[i + j]]; // 三角形轉向
      }
    return this;
  }
  get tris() {
    return this.g.reduce((s, g) => s + g.attributes.position.count / 3, 0);
  }
  geometry() {
    const g = mergeGeometries(this.g);
    this.g.forEach(x => x.dispose());
    this.g = [];
    g.computeBoundingSphere();
    return g;
  }
  mesh(mat = toy) {
    const m = new THREE.Mesh(this.geometry(), mat);
    m.castShadow = m.receiveShadow = true;
    return m;
  }
}

// 取景：全景、單一座島、單一所學校各要把鏡頭放在哪裡，以及導覽員站哪裡
import { H, T1, T2 } from '../world/level.js';
import { inside as within, pts } from '../world/shape.js';
import * as frame from './frame.js';

const HERO = 2.3; // 學校圓盤的半寬
const YAW = [0, 0.14, -0.14, 0.28, -0.28, 0.4, -0.4, 0.52, -0.52]; // 可以轉的角度，超過 30 度房子會像歪掉
const LAST = 3.4; // 站位的扣分超過這個數，就改成飛的
const PITCH = [0.26, 0.32, 0.4, 0.5, 0.64]; // 可以用的俯角，越低越看得到天空；0.36 以上開始看不到海平線
const NEAR = 40; // 只管主角附近這麼遠的東西
const TALLEST = 3.9; // 佈置在畫面上最高幾單位（主角約 4 到 5）
const SEEN = 0.78; // 佈置至少要看得到幾成才放（這是估的，實際畫面要有六成，check_views.py 會量）

/** 點在不在陸塊裡（陸塊＝外環加上若干個洞，環是 [x,z,x,z…]）。換成點對的結果留著，不用每次重算 */
const pairs = new WeakMap();
const rings = shape => pairs.get(shape) || pairs.set(shape, shape.map(pts)).get(shape);
const inside = (shapes, x, z) => shapes.some(s => {
  const [outer, ...holes] = rings(s);
  return within(outer, x, z) && !holes.some(h => within(h, x, z));
});

/** 方框 a 蓋住方框 b 幾成。方框＝[左, 下, 右, 上] */
function covered(a, b) {
  const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
  return w > 0 && h > 0 ? (w * h) / ((b[2] - b[0]) * (b[3] - b[1])) : 0;
}

export class Shots {
  constructor({ view, regions, spots, campus, blockers, tall }) {
    Object.assign(this, { view, regions, spots, campus, blockers, tall, angles: {} });
    this.spot = Object.fromEntries(spots.map(s => [s.id, s]));
  }
  world(cont, pad = this.view.pad) {
    return frame.world(this.regions, cont, this.tall(), { ...this.view.lens(), pad });
  }
  isle(k) {
    return frame.isle(this.regions[k], this.tall(), this.view.lens());
  }
  near(k) {
    return frame.near(this.regions[k], this.view.lens());
  }

  /** 看一所學校：低角度、看得到立面和遠方的海。前面擋路的鄰居由 hide 收起來 */
  school(id) {
    const { yaw, pitch } = this.angle(id);
    return this.look(id, yaw, pitch);
  }
  look(id, yaw, pitch) {
    const s = this.spot[id], tall = this.tall(), { pad, el } = this.view;
    const top = Math.max(3.4, this.campus.byId[id]?.top || 4), pts = [];
    for (const [x, z] of [[-HERO, 0], [HERO, 0], [0, HERO], [0, -HERO]]) pts.push([s.x + x, H, s.z + z], [s.x + x * 0.7, H + top, s.z + z * 0.7]);
    // 主角放在可視區偏下，上面留給天空和遠島
    const free = el.clientHeight - pad.t - pad.b, low = { ...pad, t: pad.t + free * (tall ? 0.16 : 0.34) };
    return this.view.frame(pts, { yaw, pitch, fov: this.view.fov + 8, fill: tall ? 0.62 : 0.58, min: 9, pad: low, lift: true });
  }
  /** 試不同方位和俯角，挑一個沒被高地、地標擋住的。鄰居可以收起來，所以只算一點點扣分 */
  angle(id) {
    if (this.angles[id]) return this.angles[id];
    const s = this.spot[id], R = this.regions[s.r], tall = this.tall(), close = o => Math.hypot(o.x - s.x, o.z - s.z) < 18 && o !== s;
    const others = this.spots.filter(close).map(o => ({ x: o.x, z: o.z, w: 2.2, h: 3.8, cost: 0.25 }));
    const things = [...others, ...this.blockers().filter(close).map(b => ({ ...b, cost: 1.4 }))];
    let best = null;
    for (const yaw of YAW)
      for (const pitch of PITCH) {
        let cost = Math.abs(yaw) * 0.7 + (pitch - PITCH[0]) * 4 + (pitch > 0.42 ? 1.5 : pitch > 0.36 ? 0.7 : 0) + this.wall(s, R, yaw, pitch);
        for (const t of things) cost += t.cost * this.overlap(s, t, yaw, pitch) + this.behind(s, t, yaw) * 0.9;
        if (!best || cost < best.cost) cost += this.looming(s, R, this.look(id, yaw, pitch)) * 5; // 前景多一片草地沒關係，看得到海平線比較重要
        if (!best || cost < best.cost) best = { yaw, pitch, cost };
      }
    if (this.campus.isles[s.r]?.mesh) this.angles[id] = best;
    return best;
  }
  /** 東西 t 擋住主角多少（0 到 1） */
  overlap(s, t, yaw, pitch) {
    const dx = t.x - s.x, dz = t.z - s.z, c = Math.cos(yaw), n = Math.sin(yaw), front = dx * n + dz * c, side = Math.abs(dx * c - dz * n);
    if (front < 1) return 0;
    const wide = Math.max(0, Math.min(1, (t.w + HERO - side) / HERO));
    const high = Math.max(0, Math.min(1, (t.h * Math.cos(pitch) - front * Math.sin(pitch) + 0.4) / 2.5));
    return wide * high;
  }
  /** 東西 t 緊貼在主角正後方多少（0 到 1）：兩棟會看成一棟 */
  behind(s, t, yaw) {
    const dx = t.x - s.x, dz = t.z - s.z, c = Math.cos(yaw), n = Math.sin(yaw), back = -dx * n - dz * c, side = Math.abs(dx * c - dz * n);
    return back < 2 || back > 13 ? 0 : Math.max(0, 1 - side / 3.2) * Math.min(1, (13 - back) / 6);
  }
  /** 前方高地擋住幾條視線 */
  wall(s, R, yaw, pitch) {
    if (!R.tier1.length) return 0;
    const c = Math.cos(yaw), n = Math.sin(yaw), rise = Math.tan(pitch), X = s.x - R.pos[0], Z = s.z - R.pos[1];
    let cost = 0;
    for (const u of [0, -1.8, 1.8])
      for (const y of [0.4, 1.8])
        for (let f = 2; f < 14; f += 0.7) {
          const x = X + u * c + f * n, z = Z - u * n + f * c;
          if (y + f * rise > T1 + T2 + 1) break;
          const top = inside(R.tier1, x, z) ? (inside(R.tier2, x, z) ? T1 + T2 : T1) : 0;
          if (top && y + f * rise < top + 0.5) {
            cost += 0.6;
            break;
          }
        }
    return cost;
  }

  /** 高地貼在鏡頭前，佔掉可視區多少（0 到 1）。把畫面分成幾直條，各往前找最高的一處 */
  looming(s, R, g) {
    if (!R.tier1.length) return 0;
    const { el } = this.view, unit = this.unit(g), k = (unit * el.clientHeight) / 2;
    const half = ((el.clientWidth - g.pad.l - g.pad.r) / 2) * unit, floor = -k + (g.pad.t - g.pad.b) * 0.5 * unit, all = 2 * k - (g.pad.t + g.pad.b) * unit;
    const c = Math.cos(g.yaw), n = Math.sin(g.yaw), cp = Math.cos(g.p), columns = 9;
    let sum = 0;
    for (let i = 0; i < columns; i++) {
      const u = ((i + 0.5) / columns) * 2 * half - half;
      let peak = floor;
      for (let f = 3; f < g.d * cp - 1.5; f += 1.2) {
        const side = (u * (g.d - f * cp)) / g.d, x = s.x + side * c + f * n, z = s.z - side * n + f * c;
        const top = inside(R.tier1, x - R.pos[0], z - R.pos[1]) ? (inside(R.tier2, x - R.pos[0], z - R.pos[1]) ? T1 + T2 : T1) : 0;
        if (top) peak = Math.max(peak, this.project(s, g, x, top, z).v - (g.y - H) * cp);
      }
      sum += Math.min(all, peak - floor) / all;
    }
    return sum / columns;
  }

  /** 主角的距離上，一個像素等於幾單位 */
  unit(g) {
    return (2 * g.d * Math.tan((g.fov * Math.PI) / 360)) / this.view.el.clientHeight;
  }
  /** 換算到畫面上：東西在主角前面多遠、左右偏多少、上下偏多少、放大幾倍 */
  project(s, g, x, h, z) {
    const c = Math.cos(g.yaw), n = Math.sin(g.yaw), cp = Math.cos(g.p), sp = Math.sin(g.p), dx = x - s.x, dz = z - s.z;
    const front = dx * n + dz * c, lift = g.y - H, depth = g.d - front * cp - (h - lift) * sp, k = g.d / Math.max(0.5, depth);
    return { front, depth, k, u: (dx * c - dz * n) * k, v: ((h - lift) * cp - front * sp + lift * cp) * k };
  }
  /** 擋住主角、貼在鏡頭前又被畫面切到、緊貼在正後方、或會被主角名牌壓到的鄰居校舍。tag＝名牌的 [寬, 高]（像素） */
  hide(id, g, tag) {
    const s = this.spot[id], sp = Math.sin(g.p), out = [], [wide, high] = tag.map(v => v * this.unit(g)), foot = -HERO * sp;
    const half = ((this.view.el.clientWidth - g.pad.l - g.pad.r) / 2) * this.unit(g);
    for (const o of this.spots) {
      if (o === s || Math.hypot(o.x - s.x, o.z - s.z) > NEAR) continue;
      const p = this.project(s, g, o.x, 0, o.z);
      if (this.behind(s, o, g.yaw) > 0.5) out.push(o.id);
      if (p.front < -1.5) continue;
      const top = p.v + 4.4 * p.k, base = p.v - 0.9 * p.k, side = Math.abs(p.u) - 2.2 * p.k;
      const ahead = p.front > 0.8, covers = ahead && side < HERO && top > foot, under = side < wide / 2 && top > foot - high && base < foot;
      const cut = p.k > 1.12 && Math.abs(p.u) + 2.1 * p.k > half;
      if ((ahead && p.depth < g.d * 0.82) || cut || covers || under) out.push(o.id);
    }
    return out;
  }
  /** 站在導覽員前面、把牠遮住的鄰居 */
  veil(id, g, guide) {
    const s = this.spot[id], b = this.project(s, g, guide.x, guide.y, guide.z);
    return this.spots.filter(o => {
      if (o === s || Math.hypot(o.x - guide.x, o.z - guide.z) > 14) return false;
      const p = this.project(s, g, o.x, 0, o.z);
      return p.depth < b.depth - 0.6 && Math.abs(p.u - b.u) < 2.9 * p.k + 0.4 && p.v + 3.8 * p.k > b.v;
    }).map(o => o.id);
  }
  /** 給 Eye.block 用：擋住主角或導覽員的樹先不畫 */
  clear(id, g, guide, party = []) {
    const s = this.spot[id], sp = Math.sin(g.p), cp = Math.cos(g.p), bird = this.project(s, g, guide.x, guide.y, guide.z);
    return (x, y, z, r) => {
      const p = this.project(s, g, x, y - H, z), R = r * p.k, small = r < 1.4;
      // 佈置佔到的地方，樹和小物讓位；小物多讓一點，擋在佈置前面的也收起來
      if (party.some(t => Math.hypot(t.x - x, t.z - z) < t.set.r + r * 0.8 + (small ? 0.4 : 0) || (small && this.before(p, R, t)))) return true;
      if (small && p.depth > bird.depth - 0.1 && p.depth < bird.depth + 4.5 && Math.abs(p.u - bird.u) < 0.7 * bird.k + R && p.v + R > bird.v + 0.7 * bird.k && p.v - R < bird.v + 2.1 * bird.k) return true; // 緊貼在藍鵲頭後
      if ((!guide.fly && Math.hypot(x - guide.x, z - guide.z) < r + 0.8) || this.across(p, bird, r)) return true;
      if (p.front < 0.4) return false;
      if (p.front > 2 && R > 2.3) return true; // 前景的大樹比主角還搶眼
      return p.depth < g.d * 0.7 || (Math.abs(p.u) < HERO + R * 0.8 && p.v + R > -HERO * sp && p.v - R < 3.6 * cp);
    };
  }
  /** 小物（投影 p、畫面上半徑 R）擋在佈置 t 前面 */
  before(p, R, { box: [l, b, r, h], depth }) {
    return p.depth < depth && p.depth > depth - 6 && p.u + R * 0.8 > l && p.u - R * 0.8 < r && p.v + R * 0.8 > b && p.v - R * 0.8 < h;
  }
  /** 樹擋住這棟校舍幾成（看 6 個點），太多就不掛名牌，免得看起來是樹的名字 */
  screened(o, s, g, plants) {
    let n = 0;
    const spot = this.project(s, g, o.x, 0, o.z), pts = [-1.2, 0, 1.2].flatMap(u => [1, 2.6].map(h => [spot.u + u * spot.k, spot.v + h * spot.k]));
    const trees = plants.filter(t => t.r > 0.8).map(t => ({ ...this.project(s, g, t.x, t.y - H, t.z), r: t.r })).filter(p => p.depth < spot.depth - 1 && p.depth > 0.5);
    for (const [u, v] of pts) if (trees.some(p => Math.hypot(p.u - u, p.v - v) < p.r * p.k * 0.8)) n++;
    return n / pts.length;
  }

  /**
   * 迎賓佈置能放哪裡，給 party.js 用。寧可少放：不遮、不疊、不切邊。
   * hidden＝收起來的鄰居（位置空出來了），tag＝主角名牌的 [寬, 高]（像素），marks＝看得到的地標，named＝有掛名牌的鄰居 { 代號: 名牌寬 }，plants＝附近的樹和小物，huds＝按鈕和標誌在畫面上的範圍。
   */
  room(id, g, { hidden, guide, tag, marks, named, plants, huds }) {
    const s = this.spot[id], R = this.regions[s.r], [px, pz] = R.pos, c = Math.cos(g.yaw), n = Math.sin(g.yaw), u1 = this.unit(g);
    const { stairs, bridges, paths } = this.hazards(R), near = this.spots.filter(o => Math.hypot(o.x - s.x, o.z - s.z) < 18 && !hidden.has(o.id));
    const known = new Map(); // 每 0.25 單位記一次地形，不用每個候選位置重算
    const ground = (x, z) => {
      const i = Math.round((x - px) * 4), j = Math.round((z - pz) * 4), key = i * 10000 + j;
      if (!known.has(key)) known.set(key, !R.lands.some(l => inside(l.shapes, i / 4, j / 4)) ? 0 : inside(R.tier1, i / 4, j / 4) ? 2 : 1); // 0 海、1 平地、2 高地
      return known.get(key);
    };
    const flat = (x, z) => ground(x, z) === 1, far = (list, x, z, d) => list.every(([a, b]) => Math.hypot(a - x, b - z) > d);
    const free = (x, z, r) => {
      for (let a = 0; a < 16; a++) {
        const d = a % 2 ? r * 0.7 : r + 0.3; // 外圈和裡面各看一次，才不會蓋住很窄的水道
        if (!flat(x + Math.cos(a * 0.393) * d, z + Math.sin(a * 0.393) * d)) return false;
      }
      if (near.some(o => Math.hypot(o.x - x, o.z - z) < r + 2.35 || (named[o.id] && Math.hypot(o.x + n * 3 - x, o.z + c * 3 - z) < r + 0.8))) return false; // 圓盤和它前面的名牌
      if (marks.some(m => Math.hypot(m.x - x, m.z - z) < r + m.r + 0.6)) return false;
      if (!guide.fly && Math.hypot(guide.x - x, guide.z - z) < r + 1.1) return false;
      if (!far(stairs, x, z, r + 1.5) || !far(bridges, x, z, r + 1.3) || !far(paths, x, z, r + 0.55)) return false;
      const reach = Math.hypot(x - s.x, z - s.z), sea = d => !ground(s.x + ((x - s.x) * d) / reach, s.z + ((z - s.z) * d) / reach);
      for (let d = 2.4; d < reach; d += 0.4) if (sea(d) && sea(d + 0.3)) return false; // 要和主角在同一塊陸地，外海小島的地面比較低
      return true;
    };
    const at = (x, z, h = 0) => this.project(s, g, x, h, z), around = this.spots.filter(o => o !== s && !hidden.has(o.id) && Math.hypot(o.x - s.x, o.z - s.z) < NEAR);
    const bird = at(guide.x, guide.z, guide.y), foot = -HERO * Math.sin(g.p), top = (this.campus.byId[id]?.top || 4) + 0.4;
    const run = Math.cos(g.p) * g.d, eye = [g.x + n * run, g.y - H + Math.sin(g.p) * g.d, g.z + c * run], { clientWidth: W, clientHeight: Hh } = this.view.el;
    /** 在畫面上的範圍 [左, 下, 右, 上]，單位和主角同 */
    const rect = (x, z, r, h) => {
      const p = at(x, z), w = r * p.k;
      return [p.u - w, p.v - r * Math.sin(g.p) * p.k, p.u + w, p.v + h * p.k];
    };
    /** 同一個範圍，單位是像素 [左, 上, 右, 下] */
    const pixels = (x, z, r, h) => {
      const list = [[-r, 0, 0], [r, 0, 0], [-r, h, 0], [r, h, 0], [0, 0, r]].map(([a, y, f]) => frame.project(g, [x + a * c + f * n, H + y, z - a * n + f * c], [W, Hh]));
      return [Math.min(...list.map(p => p[0])), Math.min(...list.map(p => p[1])), Math.max(...list.map(p => p[0])), Math.max(...list.map(p => p[1]))];
    };
    // 不可以蓋到的東西：鄰校的大門和名牌、階梯，都換成 [左, 下, 右, 上, 多遠, 最多蓋住幾成]
    const keep = around.flatMap(o => {
      const p = at(o.x, o.z), q = at(o.x + n * 2.2, o.z + c * 2.2), w = ((named[o.id] || 0) / 2) * u1, door = [p.u - 1.2 * p.k, q.v, p.u + 1.2 * p.k, p.v + 2.5 * p.k, p.depth, 0.08];
      return w ? [door, [q.u - w, q.v - 38 * u1, q.u + w, q.v, p.depth, 0]] : [door];
    });
    stairs.forEach(([x, z], i) => {
      const p = at(x, z, T1 * (1 - (i % 3) / 2));
      if (p.depth > 1) keep.push([p.u - 0.9 * p.k, p.v - 0.4 * p.k, p.u + 0.9 * p.k, p.v + 0.6 * p.k, p.depth + 0.5, 0]);
    });
    // 會擋住佈置的東西：校舍、地標是方的，樹是圓的
    const block = (o, w, h) => ((p, q) => [p.u - w * p.k, q.v, p.u + w * p.k, p.v + h * p.k, p.depth])(at(o.x, o.z), at(o.x + n * 1.8, o.z + c * 1.8));
    const walls = [...[s, ...around].map(o => block(o, 2, this.campus.byId[o.id]?.top || 4)), ...marks.map(m => block(m, m.r * 0.85, m.top))];
    const gone = this.clear(id, g, guide), trees = plants.filter(t => t.r >= 1.4 && !gone(t.x, t.y, t.z, t.r)).map(t => ({ ...at(t.x, t.z, t.y - H), r: t.r }));
    /** 看得到幾成：在佈置的輪廓上取 15 點，看有沒有校舍、樹、高地擋在前面 */
    const seen = (x, z, r, h) => {
      let clear = 0;
      for (const a of [-0.8, -0.4, 0, 0.4, 0.8])
        for (const y of [0.1, 0.45, 0.85]) {
          const X = x + a * r * c, Z = z - a * r * n, p = at(X, Z, y * h);
          if (walls.some(([l, b, e, t, d]) => d < p.depth - 0.5 && p.u > l && p.u < e && p.v > b && p.v < t)) continue;
          if (trees.some(t => t.depth < p.depth - 0.3 && Math.hypot(t.u - p.u, t.v - p.v) < t.r * t.k * 0.9)) continue;
          if (!this.buried(R, [X, y * h, Z], eye)) clear++;
        }
      return clear / 15;
    };
    const ok = (x, z, r, h) => {
      const p = at(x, z), box = rect(x, z, r, h), [left, low, right, high] = box, hits = (a, b, d, e) => right > a && left < b && high > d && low < e;
      if (p.depth < g.d * (h < 1.5 ? 0.62 : 0.72) || h * p.k > TALLEST) return false; // 太靠近鏡頭，或看起來快和主角一樣大
      const [l, t, e, b] = pixels(x, z, r, h), m = 6;
      if (l < g.pad.l + m || e > W - g.pad.r - m || t < m || b > Hh - (this.tall() ? g.pad.b : 0) - m) return false; // 切到邊
      if (huds.some(q => l < q[2] + m && e > q[0] - m && t < q[3] + m && b > q[1] - m)) return false; // 被按鈕、標誌蓋住
      if (p.front > -1 && hits(-HERO - 0.15, HERO + 0.15, foot, top)) return false; // 主角
      if (hits(-tag[0] * u1 * 0.52, tag[0] * u1 * 0.52, foot - tag[1] * u1, foot)) return false; // 主角名牌
      if (hits(bird.u - 1.25 * bird.k, bird.u + 1.25 * bird.k, bird.v - 0.2, bird.v + 2.2 * bird.k)) return false; // 藍鵲：前後都不貼著
      if (keep.some(q => q[4] > p.depth && covered(box, q) > q[5])) return false;
      const trail = paths.filter(([a, d]) => Math.hypot(a - x, d - z) < 5).map(([a, d]) => at(a, d)).filter(q => q.depth > p.depth && q.u > left && q.u < right && q.v > low && q.v < high);
      return trail.length < 2;
    };
    /** 這裡原本有幾樣東西要讓位，越少越好 */
    const crowd = (x, z, r) => plants.filter(t => Math.hypot(t.x - x, t.z - z) < r + t.w + 0.4).length;
    return { s, yaw: g.yaw, free, ok, seen: (x, z, r, h) => seen(x, z, r, h) >= SEEN, rect, crowd, depth: (x, z) => at(x, z).depth };
  }
  /** 從 p 看向鏡頭 eye，中間有沒有高地擋著 */
  buried(R, [x, y, z], eye) {
    if (!R.tier1.length) return false;
    const away = Math.hypot(eye[0] - x, eye[2] - z), dx = (eye[0] - x) / away, dz = (eye[2] - z) / away, rise = (eye[1] - y) / away;
    for (let f = 0.6; f < away; f += 0.6) {
      const h = y + f * rise, X = x + dx * f - R.pos[0], Z = z + dz * f - R.pos[1];
      if (h > T1 + T2 + 0.4) return false;
      if (inside(R.tier1, X, Z) && h < (inside(R.tier2, X, Z) ? T1 + T2 : T1) + 0.25) return true;
    }
    return false;
  }
  /** 走路會卡到的東西：樓梯（上到下都算）和跨海的橋，換算成世界座標的點；paths＝陸地上的步道 */
  hazards(R) {
    const [px, pz] = R.pos, stairs = R.stairs.flatMap(([x, z, a]) => [0, 1.2, 2.4].map(d => [px + x + Math.sin(a) * d, pz + z + Math.cos(a) * d])), bridges = [], paths = [];
    for (const t of R.trail) {
      if (!t[2]) paths.push([px + t[0], pz + t[1]]); // 有的步道只有一塊踏石
      for (let i = 3; i < t.length; i += 3) {
        const list = t[i + 2] || t[i - 1] ? bridges : paths;
        const [x, z, dx, dz] = [t[i - 3], t[i - 2], t[i] - t[i - 3], t[i + 1] - t[i - 2]], n = Math.ceil(Math.hypot(dx, dz));
        for (let j = 0; j <= n; j++) list.push([px + x + (dx * j) / n, pz + z + (dz * j) / n]);
      }
    }
    return { stairs, bridges, paths };
  }
  /**
   * 導覽員站哪裡：圓盤外側一步遠的空地。不踩空、不隔著水、不卡進別棟、樓梯、欄杆，不碰到建築的輪廓，也不走出畫面。
   * plants＝附近的樹和小物 [{x, y, z, r, w}]。真的沒地方站，就飛在主角旁邊的半空中（fly）。
   */
  perch(id, g, hidden, plants = []) {
    const s = this.spot[id], R = this.regions[s.r], c = Math.cos(g.yaw), n = Math.sin(g.yaw), [px, pz] = R.pos;
    const land = (x, z) => R.lands.some(l => inside(l.shapes, x - px, z - pz)) && !inside(R.tier1, x - px, z - pz);
    const near = this.spots.filter(o => o !== s && Math.hypot(o.x - s.x, o.z - s.z) < 12), walls = this.blockers();
    const close = plants.filter(t => Math.hypot(t.x - s.x, t.z - s.z) < 14).map(t => ({ ...t, p: this.project(s, g, t.x, t.y - H, t.z) }));
    const { stairs, bridges } = this.hazards(R), half = ((this.view.el.clientWidth - g.pad.l - g.pad.r) / 2) * this.unit(g);
    const run = Math.cos(g.p) * g.d, eyeX = g.x + n * run, eyeZ = g.z + c * run, eyeY = g.y - H + Math.sin(g.p) * g.d;
    let best = null;
    for (const side of [3.7, 3.3, 4.2, 4.8])
      for (const front of [1.2, 2, 2.8, 0.4, 3.6])
        for (const sign of [1, -1]) {
          const at = d => [s.x + d * side * sign * c + d * front * n, s.z - d * side * sign * n + d * front * c], [x, z] = at(1), p = this.project(s, g, x, 0, z);
          let cost = Math.abs(side - 3.7) * 0.5 + Math.abs(front - 1.2) * 0.3 + (sign < 0 ? 0.1 : 0);
          for (let a = 0; a < 8; a++) cost += land(x + Math.cos(a * 0.785) * 1.25, z + Math.sin(a * 0.785) * 1.25) ? 0 : 1;
          for (let d = 2.5 / Math.hypot(side, front); d < 1; d += 0.05)
            if (!land(...at(d))) {
              cost += 4; // 中間隔著水
              break;
            }
          for (const [a, b] of stairs) cost += Math.max(0, 2.6 - Math.hypot(a - x, b - z)) * 1.5;
          for (const [a, b] of bridges) {
            const q = this.project(s, g, a, 0, b), over = q.depth < p.depth && p.depth - q.depth < 4 && Math.abs(q.u - p.u) < 1.6 * p.k;
            cost += Math.max(0, 2.6 - Math.hypot(a - x, b - z)) * 1.5 + (over ? 0.6 : 0);
          }
          for (const o of near) cost += Math.max(0, (hidden.includes(o.id) ? 2.6 : 3.8) - Math.hypot(o.x - x, o.z - z)) * 2;
          for (const o of walls) cost += Math.max(0, o.w + 1.2 - Math.hypot(o.x - x, o.z - z)) * 2;
          // 腳邊的東西、鏡頭前擋到的東西都會收起來，但能不收就不收
          for (const t of close) {
            if (Math.hypot(t.x - x, t.z - z) < t.w + 0.9) cost += 0.7;
            else if (this.across(t.p, p, t.r)) cost += 0.35;
          }
          cost += this.wall({ x, z }, R, Math.atan2(eyeX - x, eyeZ - z), Math.atan2(eyeY - 0.8, Math.hypot(eyeX - x, eyeZ - z))) * 0.9; // 高地擋在牠和鏡頭之間
          cost += Math.max(0, HERO + 0.5 * p.k - Math.abs(p.u)) * 2 + Math.max(0, Math.abs(p.u) + 1.1 * p.k - half) * 3;
          if (!best || cost < best.cost) best = { x, z, cost, side: sign, y: 0 };
        }
    if (best.cost < LAST) return best;
    const top = this.campus.byId[id]?.top || 4, u = Math.min(HERO + 0.9, half - 1.1);
    const crowd = sign => near.filter(o => !hidden.includes(o.id)).map(o => this.project(s, g, o.x, 0, o.z)).filter(p => Math.abs(p.u - sign * u) < 2.6 * p.k).length;
    const sign = crowd(-1) < crowd(1) ? -1 : 1; // 飛在沒有別棟當背景的那一側，才看得清楚
    return { x: s.x + sign * u * c + 0.6 * n, z: s.z - sign * u * n + 0.6 * c, y: Math.max(1.8, top * 0.55), cost: best.cost, side: sign, fly: true };
  }
  /** 東西（投影 t、半徑 r）是不是擋在導覽員（投影 b）前面 */
  across(t, b, r) {
    const R = r * t.k;
    return t.depth < b.depth - 0.1 && Math.abs(t.u - b.u) < 0.95 * b.k + R * 0.8 && Math.abs(t.v - b.v - 0.7 * b.k) < 0.8 * b.k + R * 0.8;
  }
}

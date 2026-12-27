// 由 geo.js 的真實輪廓蓋出一座島：海岸牆與收邊、草皮、高地與草垂邊、國界花圃、木階梯、步道、橋、小碼頭。
// 配色在 theme.js；淺灘、白浪和島影畫在海面著色器裡（materials.js 的 sea）；接觸陰影印在 shade.js 的俯視圖上。
// 每座島最多 8 次繪製：草地、牆、收邊、草垂邊、灌木丘、步道、踏石、其他小物。
import * as THREE from 'three';
import { REGIONS } from '../data/geo.js';
import { SCHOOLS } from '../data/schools.js';
import { H, T1, T2, levelY } from './level.js';
import { THEME, COUNTRY, CONTINENT, FILLER } from './theme.js';
import { grass, wall, glaze, lip, toy, trail, SHORES } from './materials.js';
import { area, breadth, calm, coping, inside, lid, lin, merge, outline, overhang, pts, resample, skirt, smooth, toSegment } from './shape.js';
import { jewels } from './decor.js';
import { clumps, hedge, tickHedges } from './hedge.js';
import { harbors } from './harbor.js';
import { stairs, trails } from './path.js';
import { DISC, shadeAt } from './shade.js';
import { shoreAt, shoreMap, revealShores } from './textures.js';
import { Kit } from '../models/kit.js';

export { H, T1, T2, levelY };
const SHARE = 0.8,
  NOTCH = 2.2; // 兩國輪廓近到 SHARE 算同一條國界；三國交會的小缺口放寬到 NOTCH

/** 找出每一國輪廓上和鄰國相接的點。*/
function borders(lands) {
  const rings = lands.flatMap((l, i) =>
    l.shapes.map(s => {
      const p = pts(s[0]),
        xs = p.map(q => q[0]),
        zs = p.map(q => q[1]);
      return { i, p, b: [Math.min(...xs) - NOTCH, Math.min(...zs) - NOTCH, Math.max(...xs) + NOTCH, Math.max(...zs) + NOTCH] };
    }),
  );
  const near = (i, x, z) => {
    let best = null;
    for (const r of rings) {
      if (r.i === i || x < r.b[0] || z < r.b[1] || x > r.b[2] || z > r.b[3]) continue;
      for (let k = 0; k < r.p.length; k++) {
        const d = toSegment(x, z, r.p[k], r.p[(k + 1) % r.p.length]);
        if (d < (best ? best.gap : NOTCH)) best = { to: r.i, gap: d };
      }
    }
    return best;
  };
  /** 標記輪廓線 line 上的國界段：q.off = { to: 鄰國編號, gap: 兩國間的縫 } */
  return (i, line) => {
    const p = line.p,
      n = p.length,
      g = p.map(q => near(i, q.x, q.z));
    p.forEach((q, k) => {
      q.off = g[k] && g[k].gap < SHARE ? g[k] : null;
    });
    for (let k = 0; k < n; k++) {
      // 夾在兩段國界中間的小缺口也算國界
      if (!p[k].off || p[(k + 1) % n].off) continue;
      let m = 1;
      while (m < 9 && g[(k + m) % n] && !p[(k + m) % n].off) m++;
      if (p[(k + m) % n].off) for (let j = 1; j < m; j++) p[(k + j) % n].off = g[(k + j) % n];
    }
    return line;
  };
}

/** 牆往國界裡多蓋 n 個點，從海上看不會露出兩國之間的縫 */
function tuck(line, n) {
  const p = line.p,
    m = p.length;
  const deep = i => Array.from({ length: 2 * n + 1 }, (_, k) => p[(i + k - n + m) % m]).every(q => q.off);
  return { ...line, p: p.map((q, i) => ({ ...q, off: q.off && deep(i) ? q.off : null })) };
}

/** 小花：國界的草色交界上隔一小段種一叢，草叢邊上也點幾朵 */
const BLOOM = (() => {
  const pos = [0, 0.16, 0],
    idx = [],
    N = 20;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2,
      r = 0.15 + 0.17 * Math.abs(Math.cos(a * 2.5)) ** 0.6;
    pos.push(Math.cos(a) * r, 0.03, Math.sin(a) * r);
  }
  for (let i = 0; i < N; i++) idx.push(0, 1 + ((i + 1) % N), 1 + i);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
})();
const BLOOM_COLORS = ['#ff9cc4', '#ffffff', '#ffd9e6', '#ffe58f'];
const bloom = (kit, x, y, z, s, k) => kit.add(BLOOM, BLOOM_COLORS[k % 4], x, y, z, { sx: s, sy: s, sz: s, rx: 0.3, ry: k, c2: '#ffcf57' });
function flowerbed(kit, line, y) {
  let last = -9,
    k = 0;
  for (const q of line.p) {
    if (!q.off || q.u - last < 1.9) continue;
    last = q.u;
    const m = q.off.gap / 2;
    for (const [dx, dz, s] of [
      [0, 0, 1],
      [0.42, 0.2, 0.74],
      [-0.3, 0.34, 0.66],
    ])
      bloom(kit, q.x + q.nx * m + dx, y + 0.05, q.z + q.nz * m + dz, s, k++);
  }
}

/** 學校站的圓盤：薄薄的彩色磚圈，裡面是微微隆起的奶油盤面。頂點色的 +2／+4／+6 記號見 materials.js */
export function plateGeometry() {
  const N = 48,
    cream = lin('#fff6e4'),
    warm = lin('#f3d9c4'),
    mark = (c, k) => [c[0] + k, c[1], c[2]],
    BRICK = [mark([0.9, 0.86, 0.92], 6), mark([1, 1, 1], 6)];
  const face = mark(cream, 2),
    tint = mark(cream, 4),
    stitch = i => (i % 4 < 2 ? tint : face); // 一段一段的縫線
  // 每一圈：[外側, 內側]＝[半徑, 高, 法線往外, 法線往上]，顏色（省略＝磚色；函式＝依第幾格）
  const flat = (r, y) => [r, y, 0, 1];
  const bands = [
    [
      [2.1, 0, 1, 0.1],
      [2.1, 0.09, 1, 0.3],
    ],
    [
      [2.1, 0.09, 1, 0.3],
      [2.03, 0.15, 0.2, 1],
    ],
    [flat(2.03, 0.15), flat(1.82, 0.15)],
    [flat(1.82, 0.15), flat(1.74, 0.15), face],
    [flat(1.74, 0.15), flat(1.68, 0.15), stitch],
    [flat(1.68, 0.15), flat(1.58, 0.155), face],
    [flat(1.58, 0.155), flat(1.52, 0.17), tint],
    [flat(1.52, 0.17), [1.1, 0.27, 0.15, 1], face],
    [flat(1.1, 0.27), flat(0, 0.29), mark(warm, 2)],
  ];
  const pos = [],
    nor = [],
    col = [],
    idx = [];
  for (const [outer, inner, color] of bands)
    for (let i = 0; i < N; i++) {
      const b = pos.length / 3;
      for (const [r, y, no, ny] of [outer, inner])
        for (const s of [i, i + 1]) {
          const a = (s / N) * Math.PI * 2;
          pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
          nor.push(Math.cos(a) * no, ny, Math.sin(a) * no);
          col.push(...(typeof color === 'function' ? color(i) : color || BRICK[(i >> 2) % 2]));
        }
      idx.push(b, b + 2, b + 1);
      if (inner[0]) idx.push(b + 1, b + 2, b + 3);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.normalizeNormals();
  return g;
}

const add = (group, geos, mat, cast = false) => {
  const list = geos.filter(Boolean);
  if (!list.length) return;
  const m = new THREE.Mesh(merge(list), mat);
  m.castShadow = cast;
  m.receiveShadow = true;
  m.matrixAutoUpdate = false;
  group.add(m);
  return m;
};
/** Kit 轉成帶 uv 的幾何。uv.x＝高光強弱，0 沒有；uv.y＝1 不畫貼地陰影（見 materials.js 的 toy）。帶 uv 的地形 app/lod.js 不會去簡化，薄木板才不會糊掉 */
function tagged(kit, gloss = 0, bright = 0) {
  if (!kit.g.length) return null;
  const g = kit.geometry(),
    uv = new Float32Array(g.attributes.position.count * 2);
  for (let i = 0; i < uv.length; i += 2) {
    uv[i] = gloss;
    uv[i + 1] = bright;
  }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
const times = (a, b) => a.map((v, i) => v * b[i]);

/** 分段蓋島：每個 yield 都可以先讓畫面更新，最後 return 整座島。用法：const land = yield* islandSteps(R) */
export function* islandSteps(R) {
  const g = new THREE.Group(),
    [px, pz] = R.pos,
    theme = THEME[R.k] || THEME.home;
  g.position.set(px, 0, pz);
  g.name = R.k;
  g.userData.region = R;
  const ground = [],
    walls = [],
    copings = [],
    copingsFar = [],
    lips = [],
    mounds = [],
    kit = new Kit(),
    wood = new Kit(),
    gems = new Kit(),
    caps = new Kit();
  const shared = borders(R.lands),
    schools = SCHOOLS.filter(s => s.r === R.k),
    steps = R.stairs || [], // [[x, z, 下樓方向, 層], …]
    shores = [],
    ends = []; // 收邊的斷口
  const foot = (x, z, r, k, reach) => shadeAt(px + x, pz + z, r, k, reach);
  const clean = shape => shape.map(pts).filter((h, i) => !i || Math.abs(area(h)) > 40); // 小洞直接填平，大洞才留成內海
  let seed = R.k.length;

  // ── 平地：海岸有牆和收邊，國界只有草色交界和花圃
  for (const [i, land] of R.lands.entries()) {
    const y = H + i * 0.012,
      tint = times(theme.grass, land.fill ? FILLER : COUNTRY[i % COUNTRY.length]);
    for (const raw of land.shapes) {
      const rings = clean(raw),
        size = Math.abs(area(rings[0])),
        planted = () => R.deco.some((v, k) => k % 3 === 0 && inside(rings[0], v, R.deco[k + 1]));
      const lines = rings.map((r, h) => shared(i, outline(smooth(calm(r, size > 34 ? 0.35 : 0.18)), h > 0))),
        rock = size < 34 && lines[0].p.every(q => !q.off) && !planted(), // 沒種東西的小離島矮一點，高低才有變化
        top = rock ? 1.3 + Math.min(1.2, size * 0.05) : y,
        wide = Math.min(1, Math.max(0, (breadth(rings[0]) - 1.2) / 6)), // 陸塊越窄，收邊越細
        rim = 0.15 + 0.21 * wide;
      const grown = q => {
        const w = q.off ? q.off.gap / 2 + 0.14 : 0; // 國界往外長一點，把兩國間的縫蓋住
        return [q.x + q.nx * w, q.z + q.nz * w];
      };
      ground.push(
        lid(
          lines.map(l => l.p.map(grown)),
          top,
          tint,
        ),
      );
      lines.forEach((line, h) => {
        walls.push(skirt(tuck(line, 3), -0.5, top, 0.45, theme.wall));
        const slab = [line, top, rim, theme.rim, ++seed, 0.25 + 0.75 * wide];
        (copings[i] ||= []).push(coping(...slab));
        copingsFar.push(coping(...slab, true));
        const n = line.p.length;
        line.p.forEach((q, k) => {
          if (!q.off || (line.p[(k + n - 1) % n].off && line.p[(k + 1) % n].off)) return;
          const x = q.x + q.nx * q.off.gap * 0.5,
            z = q.z + q.nz * q.off.gap * 0.5,
            same = ends.find(e => Math.hypot(e.x - x, e.z - z) < 1.9);
          same ? same.at.push([x, z]) : ends.push({ x, z, at: [[x, z]], top, rim });
        });
        if (!rock && !h && size > 30) shores.push({ line, bare: land.fill });
        const mine = { ...line, p: line.p.map(q => ({ ...q, off: q.off?.to > i ? q.off : null })) };
        if (mine.p.some(q => q.off)) flowerbed(wood, mine, y);
      });
    }
    yield;
  }

  // 收邊在國界斷開的地方蓋一塊同色的圓石。兩國的斷口很近，合成一顆，不要擠成一堆
  for (const { at, top, rim } of ends) {
    const x = at.reduce((t, p) => t + p[0], 0) / at.length,
      z = at.reduce((t, p) => t + p[1], 0) / at.length,
      r = Math.min(0.85, rim * 0.95 + Math.max(...at.map(p => Math.hypot(p[0] - x, p[1] - z))));
    caps.ball(theme.rim[0], x, top - 0.08, z, r * 1.2, { q: 14, sy: (0.16 + rim * 0.62) / (r * 1.2), c2: theme.rim[1] });
  }

  // ── 高地：牆頂是草垂邊，後方堆兩三叢灌木，樓梯口留空
  // 校景的鏡頭在學校南邊，那一帶不放灌木丘和碼頭。half＝左右各避開多寬
  const inFront = (x, z, half) => schools.some(s => z > s.z - 1 && z - s.z < 13 && Math.abs(x - s.x) < half);
  const taken = (x, z, r) =>
    inFront(x, z, 9) || (R.marks || []).some(m => Math.hypot(m.x - x, m.z - z) < m.r + r + 0.4) || steps.some(s => Math.hypot(s[0] - x, s[1] - z) < 2.1 + r);
  for (const [l, shapes, y0, h] of [
    [0, R.tier1, H, T1],
    [1, R.tier2, H + T1, T2],
  ])
    for (const raw of shapes) {
      const y1 = y0 + h,
        tint = times(theme.grass, [1.08, 1.04, 0.95]),
        doors = steps.filter(s => s[3] === l + 1);
      const lines = clean(raw).map((r, k) => outline(resample(r, 0.62), k > 0));
      ground.push(
        lid(
          lines.map(o => o.p.map(q => [q.x, q.z])),
          y1,
          tint,
        ),
      );
      lines.forEach((line, k) => {
        walls.push(skirt(line, y0 - 0.1, y1, 0.26, l ? theme.wall : theme.hill));
        if (!k) jewels(gems, line, y0 + h * 0.36, 0.38, theme, 12, ++seed);
        for (const q of line.p) {
          q.off = doors.some(([x, z]) => Math.hypot(q.x - x, q.z - z) < 1.25);
          foot(q.x + q.nx * 0.45, q.z + q.nz * 0.45, 0.4, 0.75, 1.3);
        }
        lips.push(overhang(line, y1, tint));
        if (!k) mounds.push(...clumps(line, y1, ++seed, (x, z, r) => !taken(x, z, r)));
        line.p.forEach((q, i) => {
          if (i % 11 === 4 && !q.off && q.nz > 0.2) bloom(wood, q.x - q.nx * 0.1, y1 + 0.1, q.z - q.nz * 0.1, 0.85, i);
        });
      });
      yield;
    }
  for (const [x, z, a, l] of steps) {
    stairs(wood, x, z, a, levelY(l - 1), levelY(l));
    foot(x + Math.sin(a) * 1.2, z + Math.cos(a) * 1.2, 1.3, 0.5);
  }
  for (const [x, , z, r] of mounds) foot(x, z, r * 0.7, 0.55, 0.8);

  // ── 步道與橋、海岸的碼頭和牆面裝飾
  const road = trails(kit, wood, R.trail, H, (x, z) => schools.some(s => Math.hypot(s.x - x, s.z - z) < 2.75), [theme.rim[0], theme.rim[1]]);
  yield;
  const crossing = R.trail.flatMap(t => t.flatMap((v, i) => (i % 3 === 2 && v ? [[t[i - 2], t[i - 1]]] : [])));
  const busy = (x, z) => crossing.some(p => Math.hypot(p[0] - x, p[1] - z) < 4) || inFront(x, z, 6);
  const docks = harbors(
    wood,
    shores.map(s => s.line),
    (x, z) => shoreAt(px + x, pz + z),
    theme,
    H,
    3,
    busy,
  );
  for (const { line, bare } of shores)
    if (!bare) jewels(gems, line, H * 0.55, theme.gem === 'gem' ? 0.68 : 0.8, theme, 8, ++seed, (x, z) => docks.some(d => Math.hypot(d.x - x, d.z - z) < 2.8));
  for (const s of schools) foot(s.x, s.z, ...DISC);
  for (const m of R.marks || []) if (!m.sea) foot(m.x, m.z, m.r * 0.85, 0.7);
  yield;

  // ── 合併成少數幾個網格
  add(g, ground, grass);
  add(g, walls, wall, true);
  yield;
  // 收邊是細長的帶子，用頂點歸併簡化會斷成一截一截，所以自己備兩份：遠景版整座島一塊；近景版一國一塊，畫面外的不送。由 tickIslands 切換
  const mark = m => m && Object.assign(m, { userData: { noLod: true, live: true } }); // live＝不要跟別的網格合併
  edges.push({ box: R.box, pos: R.pos, far: mark(add(g, copingsFar, glaze)), near: copings.map(c => mark(add(g, c, glaze))).filter(Boolean) });
  add(g, lips, lip);
  add(g, road, trail);
  hedge(g, mounds, theme.grass);
  if (kit.g.length) {
    const m = kit.mesh();
    m.castShadow = false;
    g.add(m);
  }
  yield;
  add(g, [tagged(wood), tagged(gems, { gem: 0.68, flower: 0.66, star: 1 }[theme.gem]), tagged(caps, 0, 1)], toy, true);
  g.updateMatrixWorld(true);
  built.set(R.k, g);
  return g;
}
const built = new Map(), // 島代號 → group
  edges = []; // 每座島的收邊：遠景版一塊、近景版數塊
let ahead = false;
/** 每座島的淺灘浮現到幾成；換圖或有變化時才重算 */
const lit = REGIONS.map(() => 0);
let litAt = 0,
  litMap = null;
function reveal(map) {
  const now = performance.now(),
    // 和島浮上來差不多快。第一幀就在的島（政大母島）和減少動態時，一開始就是亮的
    step = litMap && !document.body.classList.contains('still') ? Math.min(0.12, (now - litAt) / 900) : 1;
  let moved = map !== litMap;
  litAt = now;
  REGIONS.forEach(({ k }, i) => {
    const to = built.get(k)?.parent ? 1 : 0;
    if (lit[i] === to) return;
    lit[i] = to ? Math.min(1, lit[i] + step) : 0;
    moved = true;
  });
  if (moved) revealShores(map, lit);
  litMap = map;
  SHORES.uShore.value = map.texture;
  SHORES.uShown.value = map.soft;
}
/** 每幀：灌木換面數、通知海面哪些島要畫淺灘和白浪。light.js 的 tick 會呼叫 */
export function tickIslands(view) {
  tickHedges(view.cam.position, view.d);
  const { x, y, z } = view.cam.position;
  for (const { box: b, pos, far, near } of edges) {
    const dx = Math.max(pos[0] + b[0] - x, 0, x - pos[0] - b[2]),
      dz = Math.max(pos[1] + b[1] - z, 0, z - pos[1] - b[3]),
      close = Math.hypot(dx, y, dz) < 85;
    if (far) far.visible = !close;
    for (const m of near) m.visible = close;
  }
  if (view.el.clientHeight <= view.el.clientWidth) return reveal(shoreMap());
  // 直式：畫面上只有一洲的島時，換成那一洲的距離圖
  const seen = Object.keys(CONTINENT).filter(c => CONTINENT[c].some(k => built.get(k)?.visible));
  reveal(shoreMap(seen.length === 1 ? seen[0] : 'all'));
  if (!ahead) Object.keys(CONTINENT).forEach((c, i) => setTimeout(() => shoreMap(c), 4000 + i * 900)); // 其他洲先算好，滑過去才不會頓
  ahead = true;
}
/** 一次蓋完（不需要分段時用） */
export function buildIsland(R) {
  const it = islandSteps(R);
  for (;;) {
    const { done, value } = it.next();
    if (done) return value;
  }
}
